"""FastAPI application factory and HTTP routes for RestPilot v2."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated, Any, Iterator, Literal, Optional

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from . import planner
from .config import Settings
from .database import init_database, make_engine, make_session_factory
from .models import Company, Driver, Plan, RestRecord, Vehicle
from .schemas import (
    FleetOverviewOut,
    HealthOut,
    HistoryOut,
    PlannerRecommendationOut,
    PlannerRequest,
    RestRecordCreate,
    SavedPlanOut,
    TrafficEtaOut,
    VehicleInfoOut,
)
from .seed import DEMO_COMPANY_ID, DISPATCHER_ID, ensure_base_identities
from .timeutils import parse_hhmm, utc_now_iso
from .traffic import TrafficError, TrafficProvider, build_traffic_provider

# ---------------------------------------------------------------------------
# Dependencies
# ---------------------------------------------------------------------------


def get_db(request: Request) -> Iterator[Session]:
    session_factory = request.app.state.session_factory
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


DbSession = Annotated[Session, Depends(get_db)]


@dataclass(frozen=True)
class Identity:
    id: str
    role: Literal["driver", "dispatcher"]
    company_id: str
    company_name: str
    driver_name: Optional[str] = None


def get_identity(
    db: DbSession,
    x_demo_identity: Annotated[Optional[str], Header(alias="X-Demo-Identity")] = None,
) -> Identity:
    raw = (x_demo_identity or "").strip()
    if not raw:
        raise HTTPException(status_code=401, detail="認証ヘッダー X-Demo-Identity を指定してください。")
    if raw == DISPATCHER_ID:
        company = db.get(Company, DEMO_COMPANY_ID)
        if company is None:
            raise HTTPException(status_code=401, detail="配車担当者のデモ企業が見つかりません。")
        return Identity(
            id=DISPATCHER_ID, role="dispatcher", company_id=company.id, company_name=company.name
        )
    driver = db.get(Driver, raw)
    if driver is None:
        raise HTTPException(status_code=401, detail="不明なデモIDです。X-Demo-Identity を確認してください。")
    company = db.get(Company, driver.company_id)
    return Identity(
        id=driver.id,
        role="driver",
        company_id=driver.company_id,
        company_name=company.name if company is not None else "",
        driver_name=driver.name,
    )


IdentityDep = Annotated[Identity, Depends(get_identity)]


def require_driver(identity: IdentityDep) -> Identity:
    if identity.role != "driver":
        raise HTTPException(status_code=403, detail="この操作はドライバーアカウントでのみ利用できます。")
    return identity


def require_dispatcher(identity: IdentityDep) -> Identity:
    if identity.role != "dispatcher":
        raise HTTPException(status_code=403, detail="この操作は配車担当者（dispatcher）でのみ利用できます。")
    return identity


DriverIdentity = Annotated[Identity, Depends(require_driver)]
DispatcherIdentity = Annotated[Identity, Depends(require_dispatcher)]


# ---------------------------------------------------------------------------
# Serializers
# ---------------------------------------------------------------------------


def serialize_rest(record: RestRecord) -> dict[str, Any]:
    return {
        "id": record.id,
        "plan_id": record.plan_id,
        "actual_start_time": record.actual_start_time,
        "actual_end_time": record.actual_end_time,
        "rest_minutes": record.rest_minutes,
        "parking_feedback": record.parking_feedback,
        "recorded_via": record.recorded_via,
        "created_at": record.created_at,
    }


def serialize_vehicle_summary(vehicle: Vehicle) -> dict[str, Any]:
    return {
        "id": vehicle.id,
        "plate_number": vehicle.plate_number,
        "chassis_number": vehicle.chassis_number,
        "vehicle_type": vehicle.vehicle_type,
        "length_m": vehicle.length_m,
        "height_m": vehicle.height_m,
        "max_payload_kg": vehicle.max_payload_kg,
        "has_reefer": vehicle.has_reefer,
        "telematics_source": vehicle.telematics_source,
    }


def serialize_vehicle_telemetry(vehicle: Vehicle) -> dict[str, Any]:
    rest_detected: dict[str, Any] | None = None
    if (
        vehicle.rest_detected_stop_id
        and vehicle.rest_detected_start
        and vehicle.rest_detected_end
        and vehicle.rest_detected_parking_feedback
    ):
        stop = planner.STOPS_BY_ID.get(vehicle.rest_detected_stop_id)
        rest_detected = {
            "stop_id": vehicle.rest_detected_stop_id,
            "stop_name": stop.name if stop is not None else vehicle.rest_detected_stop_id,
            "start_time": vehicle.rest_detected_start,
            "end_time": vehicle.rest_detected_end,
            "parking_feedback": vehicle.rest_detected_parking_feedback,
        }
    return {
        "captured_at": vehicle.sensor_captured_at,
        "location_label": vehicle.sensor_location,
        "stop_id": vehicle.sensor_stop_id,
        "speed_kmh": vehicle.sensor_speed_kmh,
        "ignition_on": vehicle.sensor_ignition_on,
        "parking_brake": vehicle.sensor_parking_brake,
        "parked_since": vehicle.sensor_parked_since,
        "odometer_km": vehicle.sensor_odometer_km,
        "reefer_on": vehicle.sensor_reefer_on,
        "parking_observation": vehicle.sensor_parking_observation,
        "rest_detected": rest_detected,
    }


def serialize_vehicle_info(vehicle: Vehicle) -> dict[str, Any]:
    data = serialize_vehicle_summary(vehicle)
    data["telemetry"] = serialize_vehicle_telemetry(vehicle)
    return data


def serialize_plan(plan: Plan) -> dict[str, Any]:
    record = plan.rest_record
    return {
        "id": plan.id,
        "driver_id": plan.driver_id,
        "departure_time": plan.departure_time,
        "selected_stop": plan.selected_stop,
        "stop_name": plan.stop_name,
        "stop_minutes_from_start": plan.stop_minutes_from_start,
        "rest_minutes": plan.rest_minutes,
        "rest_start_time": plan.rest_start_time,
        "rest_end_time": plan.rest_end_time,
        "estimated_arrival_time": plan.estimated_arrival_time,
        "delay_minutes": plan.delay_minutes,
        "delivery_conflict": plan.delivery_conflict,
        "reasons": list(plan.reasons or []),
        "created_at": plan.created_at,
        "vehicle": (
            serialize_vehicle_summary(plan.vehicle) if plan.vehicle is not None else None
        ),
        "rest_record": serialize_rest(record) if record is not None else None,
    }


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

router = APIRouter()


@router.get("/health", response_model=HealthOut)
def health(request: Request) -> dict[str, Any]:
    provider: TrafficProvider = request.app.state.traffic_provider
    return {"status": "ok", "app": "restpilot-api", "traffic_provider": provider.name}


@router.get("/api/route")
def get_route() -> dict[str, Any]:
    return planner.route_payload()


@router.get("/api/traffic/eta", response_model=TrafficEtaOut)
def get_traffic_eta(request: Request, scenario_delay: int = Query(default=0)) -> dict[str, Any]:
    provider: TrafficProvider = request.app.state.traffic_provider
    try:
        return provider.get_eta(scenario_delay=scenario_delay)
    except TrafficError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/api/planner/recommend", response_model=PlannerRecommendationOut)
def recommend_rest_plan(payload: PlannerRequest, identity: DriverIdentity) -> dict[str, Any]:
    return planner.recommend(payload)


@router.post("/api/plans", response_model=SavedPlanOut)
def create_plan(payload: PlannerRequest, identity: DriverIdentity, db: DbSession) -> dict[str, Any]:
    # Always recompute server-side; never trust client-side planning results.
    recommendation = planner.recommend(payload)
    if recommendation["outcome"] == "replan":
        raise HTTPException(status_code=422, detail=recommendation["message"])

    vehicle = db.scalar(
        select(Vehicle).where(
            Vehicle.company_id == identity.company_id, Vehicle.driver_id == identity.id
        )
    )
    plan = Plan(
        company_id=identity.company_id,
        driver_id=identity.id,
        vehicle_id=vehicle.id if vehicle is not None else None,
        departure_time=recommendation["departure_time"],
        selected_stop=recommendation["selected_stop"],
        stop_name=recommendation["stop_name"],
        stop_minutes_from_start=recommendation["stop_minutes_from_start"],
        rest_minutes=recommendation["rest_minutes"],
        rest_start_time=recommendation["rest_start_time"],
        rest_end_time=recommendation["rest_end_time"],
        estimated_arrival_time=recommendation["estimated_arrival_time"],
        delay_minutes=recommendation["delay_minutes"],
        delivery_conflict=recommendation["delivery_conflict"],
        reasons=recommendation["reasons"],
        created_at=utc_now_iso(),
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return serialize_plan(plan)


@router.post("/api/rests", response_model=SavedPlanOut)
def create_rest(payload: RestRecordCreate, identity: DriverIdentity, db: DbSession) -> dict[str, Any]:
    plan = db.get(Plan, payload.plan_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="指定された計画が見つかりません。")
    if plan.driver_id != identity.id:
        raise HTTPException(status_code=403, detail="他のドライバーの計画には休憩を記録できません。")

    existing_for_plan = db.scalar(select(RestRecord).where(RestRecord.plan_id == plan.id))
    if existing_for_plan is not None:
        raise HTTPException(status_code=409, detail="この計画にはすでに休憩が記録されています。")

    start_min = parse_hhmm(payload.actual_start_time)
    end_min = parse_hhmm(payload.actual_end_time)
    existing_rests = db.scalars(select(RestRecord).where(RestRecord.driver_id == identity.id)).all()
    for rest in existing_rests:
        other_start = parse_hhmm(rest.actual_start_time)
        other_end = parse_hhmm(rest.actual_end_time)
        # Half-open intervals [start, end): touching endpoints do not overlap.
        if start_min < other_end and other_start < end_min:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"既存の休憩記録（{rest.actual_start_time}〜{rest.actual_end_time}）と"
                    "時間帯が重複しています。"
                ),
            )

    record = RestRecord(
        plan_id=plan.id,
        driver_id=identity.id,
        actual_start_time=payload.actual_start_time,
        actual_end_time=payload.actual_end_time,
        rest_minutes=end_min - start_min,
        parking_feedback=payload.parking_feedback,
        recorded_via=payload.recorded_via,
        created_at=utc_now_iso(),
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="この計画にはすでに休憩が記録されています。") from exc

    db.refresh(plan)
    db.expire(plan, ["rest_record"])
    return serialize_plan(plan)


@router.get("/api/me/vehicle", response_model=VehicleInfoOut)
def get_my_vehicle(identity: DriverIdentity, db: DbSession) -> dict[str, Any]:
    vehicle = db.scalar(
        select(Vehicle).where(
            Vehicle.driver_id == identity.id, Vehicle.company_id == identity.company_id
        )
    )
    if vehicle is None:
        raise HTTPException(status_code=404, detail="このドライバーに紐づく車両がありません。")
    return serialize_vehicle_info(vehicle)


@router.get("/api/me/history", response_model=HistoryOut)
def get_my_history(identity: DriverIdentity, db: DbSession) -> dict[str, Any]:
    plans = db.scalars(
        select(Plan)
        .where(Plan.driver_id == identity.id, Plan.company_id == identity.company_id)
        .options(selectinload(Plan.vehicle), selectinload(Plan.rest_record))
        .order_by(Plan.created_at.desc(), Plan.id.desc())
    ).all()
    return {
        "driver": {
            "id": identity.id,
            "name": identity.driver_name or "",
            "company_name": identity.company_name,
        },
        "plans": [serialize_plan(plan) for plan in plans],
    }


@router.get("/api/fleet/overview", response_model=FleetOverviewOut)
def get_fleet_overview(identity: DispatcherIdentity, db: DbSession) -> dict[str, Any]:
    company_id = identity.company_id
    drivers = db.scalars(
        select(Driver).where(Driver.company_id == company_id).order_by(Driver.id)
    ).all()
    vehicles = db.scalars(
        select(Vehicle).where(Vehicle.company_id == company_id).order_by(Vehicle.id)
    ).all()
    plans = db.scalars(
        select(Plan)
        .where(Plan.company_id == company_id)
        .options(selectinload(Plan.rest_record))
        .order_by(Plan.created_at.desc(), Plan.id.desc())
    ).all()
    rests = db.scalars(
        select(RestRecord)
        .join(Plan, RestRecord.plan_id == Plan.id)
        .where(Plan.company_id == company_id)
        .order_by(RestRecord.created_at.desc(), RestRecord.id.desc())
    ).all()

    vehicles_by_driver = {
        vehicle.driver_id: vehicle for vehicle in vehicles if vehicle.driver_id is not None
    }
    plans_by_driver: dict[str, list[Plan]] = {}
    for plan in plans:
        plans_by_driver.setdefault(plan.driver_id, []).append(plan)
    rests_by_driver: dict[str, list[RestRecord]] = {}
    for rest in rests:
        rests_by_driver.setdefault(rest.driver_id, []).append(rest)

    driver_items: list[dict[str, Any]] = []
    for driver in drivers:
        driver_plans = plans_by_driver.get(driver.id, [])
        driver_rests = rests_by_driver.get(driver.id, [])
        latest_plan = driver_plans[0] if driver_plans else None
        latest_rest = driver_rests[0] if driver_rests else None
        vehicle = vehicles_by_driver.get(driver.id)
        driver_items.append(
            {
                "id": driver.id,
                "name": driver.name,
                "vehicle": serialize_vehicle_info(vehicle) if vehicle is not None else None,
                "plan_count": len(driver_plans),
                "rest_count": len(driver_rests),
                "latest_plan": (
                    None
                    if latest_plan is None
                    else {
                        "id": latest_plan.id,
                        "selected_stop": latest_plan.selected_stop,
                        "stop_name": latest_plan.stop_name,
                        "departure_time": latest_plan.departure_time,
                        "rest_start_time": latest_plan.rest_start_time,
                        "rest_end_time": latest_plan.rest_end_time,
                        "estimated_arrival_time": latest_plan.estimated_arrival_time,
                        "created_at": latest_plan.created_at,
                        "has_rest": latest_plan.rest_record is not None,
                    }
                ),
                "latest_rest": (
                    None
                    if latest_rest is None
                    else {
                        "actual_start_time": latest_rest.actual_start_time,
                        "actual_end_time": latest_rest.actual_end_time,
                        "rest_minutes": latest_rest.rest_minutes,
                        "parking_feedback": latest_rest.parking_feedback,
                        "recorded_via": latest_rest.recorded_via,
                        "created_at": latest_rest.created_at,
                    }
                ),
            }
        )

    return {
        "company": {"id": company_id, "name": identity.company_name},
        "totals": {"drivers": len(drivers), "plans": len(plans), "rests": len(rests)},
        "drivers": driver_items,
    }


# ---------------------------------------------------------------------------
# Application factory
# ---------------------------------------------------------------------------


def create_app(
    database_url: str | None = None,
    traffic_provider: str | TrafficProvider | None = None,
) -> FastAPI:
    settings = Settings.from_env()
    resolved_database_url = database_url or settings.database_url

    provider: TrafficProvider
    if traffic_provider is None:
        provider = build_traffic_provider(
            settings.traffic_provider, tomtom_api_key=settings.tomtom_api_key
        )
    elif isinstance(traffic_provider, str):
        provider = build_traffic_provider(traffic_provider, tomtom_api_key=settings.tomtom_api_key)
    else:
        provider = traffic_provider

    engine = make_engine(resolved_database_url)
    init_database(engine)
    session_factory = make_session_factory(engine)
    with session_factory() as session:
        ensure_base_identities(session)
        session.commit()

    app = FastAPI(title="RestPilot API", version="2.0.0")
    app.state.settings = settings
    app.state.engine = engine
    app.state.session_factory = session_factory
    app.state.traffic_provider = provider

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(router)
    return app


app = create_app()
