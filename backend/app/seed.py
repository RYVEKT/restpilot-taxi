"""Idempotent demo data seeding.

Run from the ``backend/`` directory:

    python -m app.seed
"""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from .config import Settings
from .database import init_database, make_engine, make_session_factory
from .models import Company, Driver, Plan, RestRecord, Vehicle
from .planner import recommend
from .schemas import PlannerRequest
from .timeutils import (
    combine_local,
    format_local_datetime,
    parse_service_date,
    utc_now_iso,
)

DEMO_COMPANY_ID = "demo-company"
DEMO_COMPANY_NAME = "デモ運輸"
DISPATCHER_ID = "dispatcher"
DEMO_DRIVERS: tuple[tuple[str, str], ...] = (
    ("demo-01", "ドライバー 01"),
    ("demo-02", "ドライバー 02"),
)

# Mock vehicle masters keyed to the driver demo accounts. Every sensor value
# is synthetic operational data; no sleep or health data lives here.
DEMO_VEHICLE_IDS: dict[str, str] = {"demo-01": "veh-01", "demo-02": "veh-02"}
SAMPLE_VEHICLE_ID = "veh-02"

SAMPLE_DRIVER_ID = "demo-02"
SAMPLE_DEPARTURE_TIME = "07:00"
SAMPLE_REST_TARGET_MINUTES = 60
SAMPLE_PARKING = {"A": "available", "B": "uncertain", "C": "full"}
SAMPLE_ACTUAL_START = "07:25"
SAMPLE_ACTUAL_END = "08:25"
SAMPLE_PARKING_FEEDBACK = "available"
# Arrival matches the planner formula: 07:00 + 300 free-flow + 0 delay + 60 rest = 13:00.


def ensure_base_identities(session: Session) -> None:
    """Create the demo company, drivers and assigned vehicles if missing (no plans)."""
    if session.get(Company, DEMO_COMPANY_ID) is None:
        session.add(Company(id=DEMO_COMPANY_ID, name=DEMO_COMPANY_NAME))
        session.flush()
    for driver_id, driver_name in DEMO_DRIVERS:
        if session.get(Driver, driver_id) is None:
            session.add(Driver(id=driver_id, company_id=DEMO_COMPANY_ID, name=driver_name))
    session.flush()

    now = utc_now_iso()
    vehicles = (
        Vehicle(
            id="veh-01",
            company_id=DEMO_COMPANY_ID,
            driver_id="demo-01",
            plate_number="品川 100 あ 12-34",
            chassis_number="RP2-DEMO-0001",
            vehicle_type="大型ウイングトラック",
            length_m=8.5,
            height_m=3.4,
            max_payload_kg=10000,
            has_reefer=False,
            telematics_source="車載テレマティクス（モック）",
            sensor_captured_at=now,
            sensor_location="海老名SA（下り・デモ）付近",
            sensor_stop_id="B",
            sensor_speed_kmh=0,
            sensor_ignition_on=False,
            sensor_parking_brake=True,
            sensor_parked_since="08:50",
            sensor_odometer_km=48210,
            sensor_reefer_on=False,
            sensor_parking_observation="available",
            rest_detected_stop_id="B",
            rest_detected_start="08:50",
            rest_detected_end="09:50",
            rest_detected_parking_feedback="available",
        ),
        Vehicle(
            id="veh-02",
            company_id=DEMO_COMPANY_ID,
            driver_id="demo-02",
            plate_number="静岡 200 い 56-78",
            chassis_number="RP2-DEMO-0002",
            vehicle_type="中型冷凍トラック",
            length_m=6.2,
            height_m=3.1,
            max_payload_kg=4000,
            has_reefer=True,
            telematics_source="車載テレマティクス（モック）",
            sensor_captured_at=now,
            sensor_location="港北PA（下り・デモ）付近",
            sensor_stop_id="A",
            sensor_speed_kmh=0,
            sensor_ignition_on=False,
            sensor_parking_brake=True,
            sensor_parked_since="07:25",
            sensor_odometer_km=31580,
            sensor_reefer_on=True,
            sensor_parking_observation="available",
            rest_detected_stop_id="A",
            rest_detected_start="07:25",
            rest_detected_end="08:25",
            rest_detected_parking_feedback="available",
        ),
    )
    for vehicle in vehicles:
        if session.get(Vehicle, vehicle.id) is None:
            session.add(vehicle)
    session.flush()


def seed_database(
    session_factory: sessionmaker[Session], *, now: str | None = None
) -> dict[str, bool]:
    """Seed demo data idempotently; returns which sample rows were created."""
    created_plan = False
    with session_factory() as session:
        ensure_base_identities(session)

        existing_plans = (
            session.scalar(
                select(func.count()).select_from(Plan).where(Plan.driver_id == SAMPLE_DRIVER_ID)
            )
            or 0
        )
        if existing_plans == 0:
            timestamp = now or utc_now_iso()
            request = PlannerRequest(
                departure_time=SAMPLE_DEPARTURE_TIME,
                rest_target_minutes=SAMPLE_REST_TARGET_MINUTES,
                advance_minutes=0,
                traffic_delay_minutes=0,
                parking=SAMPLE_PARKING,
                arrival_deadline=None,
            )
            recommendation = recommend(request)
            # With A available and B uncertain, the planner selects A (07:20-08:20).
            plan = Plan(
                company_id=DEMO_COMPANY_ID,
                driver_id=SAMPLE_DRIVER_ID,
                vehicle_id=SAMPLE_VEHICLE_ID,
                service_date=recommendation["service_date"],
                departure_time=recommendation["departure_time"],
                departure_at=recommendation["departure_at"],
                selected_stop=recommendation["selected_stop"],
                stop_name=recommendation["stop_name"],
                stop_minutes_from_start=recommendation["stop_minutes_from_start"],
                rest_minutes=recommendation["rest_minutes"],
                rest_start_time=recommendation["rest_start_time"],
                rest_end_time=recommendation["rest_end_time"],
                rest_start_at=recommendation["rest_start_at"],
                rest_end_at=recommendation["rest_end_at"],
                estimated_arrival_time=recommendation["estimated_arrival_time"],
                estimated_arrival_at=recommendation["estimated_arrival_at"],
                arrival_deadline_at=recommendation["arrival_deadline_at"],
                delay_minutes=recommendation["delay_minutes"],
                delivery_conflict=recommendation["delivery_conflict"],
                compliance=recommendation["compliance"],
                reasons=recommendation["reasons"],
                created_at=timestamp,
            )
            session.add(plan)
            session.flush()
            service_date = parse_service_date(recommendation["service_date"])
            actual_start_at = combine_local(service_date, SAMPLE_ACTUAL_START)
            actual_end_at = combine_local(service_date, SAMPLE_ACTUAL_END)
            session.add(
                RestRecord(
                    plan_id=plan.id,
                    driver_id=SAMPLE_DRIVER_ID,
                    service_date=actual_start_at.date().isoformat(),
                    actual_start_time=SAMPLE_ACTUAL_START,
                    actual_end_time=SAMPLE_ACTUAL_END,
                    actual_start_at=format_local_datetime(actual_start_at),
                    actual_end_at=format_local_datetime(actual_end_at),
                    rest_minutes=60,
                    parking_feedback=SAMPLE_PARKING_FEEDBACK,
                    recorded_via="vehicle_sensor",
                    created_at=timestamp,
                )
            )
            created_plan = True
        session.commit()
    return {"created_plan": created_plan}


def main() -> None:
    settings = Settings.from_env()
    engine = make_engine(settings.database_url)
    init_database(engine)
    session_factory = make_session_factory(engine)
    result = seed_database(session_factory)

    with session_factory() as session:
        companies = session.scalar(select(func.count()).select_from(Company)) or 0
        drivers = session.scalar(select(func.count()).select_from(Driver)) or 0
        plans = session.scalar(select(func.count()).select_from(Plan)) or 0
        rests = session.scalar(select(func.count()).select_from(RestRecord)) or 0

    status_text = "サンプル計画を追加しました" if result["created_plan"] else "既存データを維持しました"
    print(
        f"シード完了（{status_text}）: "
        f"企業={companies} ドライバー={drivers} 計画={plans} 休憩記録={rests}"
    )


if __name__ == "__main__":
    main()
