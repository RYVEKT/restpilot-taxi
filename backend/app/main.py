"""FastAPI application factory and HTTP routes for RestPilot v2."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from . import planner, services
from .config import Settings
from .database import init_database, make_engine, make_session_factory
from .deps import DbSession, DispatcherIdentity, DriverIdentity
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
from .seed import ensure_base_identities
from .traffic import TrafficError, TrafficProvider, build_traffic_provider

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
    return services.create_driver_plan(db, identity, payload)


@router.post("/api/rests", response_model=SavedPlanOut)
def create_rest(payload: RestRecordCreate, identity: DriverIdentity, db: DbSession) -> dict[str, Any]:
    return services.record_driver_rest(db, identity, payload)


@router.get("/api/me/vehicle", response_model=VehicleInfoOut)
def get_my_vehicle(identity: DriverIdentity, db: DbSession) -> dict[str, Any]:
    return services.get_driver_vehicle(db, identity)


@router.get("/api/me/history", response_model=HistoryOut)
def get_my_history(identity: DriverIdentity, db: DbSession) -> dict[str, Any]:
    return services.get_driver_history(db, identity)


@router.get("/api/fleet/overview", response_model=FleetOverviewOut)
def get_fleet_overview(identity: DispatcherIdentity, db: DbSession) -> dict[str, Any]:
    return services.build_fleet_overview(db, identity)


def _resolve_traffic_provider(
    settings: Settings,
    traffic_provider: str | TrafficProvider | None,
) -> TrafficProvider:
    if traffic_provider is None:
        return build_traffic_provider(
            settings.traffic_provider, tomtom_api_key=settings.tomtom_api_key
        )
    if isinstance(traffic_provider, str):
        return build_traffic_provider(traffic_provider, tomtom_api_key=settings.tomtom_api_key)
    return traffic_provider


def create_app(
    database_url: str | None = None,
    traffic_provider: str | TrafficProvider | None = None,
) -> FastAPI:
    settings = Settings.from_env()
    resolved_database_url = database_url or settings.database_url
    provider = _resolve_traffic_provider(settings, traffic_provider)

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
