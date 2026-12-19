"""Domain services for plan persistence, rest recording, and fleet overview."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from . import planner
from .deps import Identity
from .models import Driver, Plan, RestRecord, Vehicle
from .schemas import PlannerRequest, RestRecordCreate
from .serializers import (
    serialize_fleet_driver,
    serialize_plan,
    serialize_vehicle_info,
)
from .timeutils import (
    combine_local,
    format_local_datetime,
    parse_local_datetime,
    parse_service_date,
    utc_now_iso,
)

# A rest record is a break within one plan, not an overnight daily rest period.
# Reject obvious clock-entry mistakes such as 08:30 -> 08:00 (23.5 hours).
MAX_ACTUAL_REST_MINUTES = 12 * 60


def _find_overlapping_rest(
    existing_rests: list[RestRecord],
    *,
    start_at: datetime,
    end_at: datetime,
) -> RestRecord | None:
    """Return the first rest record overlapping half-open interval [start_at, end_at)."""
    for rest in existing_rests:
        other_start = parse_local_datetime(rest.actual_start_at)
        other_end = parse_local_datetime(rest.actual_end_at)
        if start_at < other_end and other_start < end_at:
            return rest
    return None


def _format_rest_interval(rest: RestRecord) -> str:
    start = parse_local_datetime(rest.actual_start_at)
    end = parse_local_datetime(rest.actual_end_at)
    if start.date() == end.date():
        return f"{start.strftime('%H:%M')}〜{end.strftime('%H:%M')}"
    start_label = f"{start.month}/{start.day} {start.strftime('%H:%M')}"
    end_label = f"{end.month}/{end.day} {end.strftime('%H:%M')}"
    return f"{start_label}〜{end_label}"


def _resolve_actual_rest_times(
    plan: Plan, payload: RestRecordCreate
) -> tuple[datetime, datetime]:
    """Resolve an HH:MM rest entry to absolute datetimes using the service date."""
    plan_departure_at = parse_local_datetime(plan.departure_at)
    plan_arrival_at = parse_local_datetime(plan.estimated_arrival_at)

    if payload.service_date is not None:
        start_at = combine_local(payload.service_date, payload.actual_start_time)
    else:
        start_at = combine_local(
            parse_service_date(plan.service_date), payload.actual_start_time
        )
        # Omitted date: a clock time before departure belongs to the next day.
        if start_at < plan_departure_at:
            start_at += timedelta(days=1)

    if start_at < plan_departure_at:
        raise HTTPException(
            status_code=422,
            detail="休憩開始は計画の出発時刻以降にしてください。",
        )
    if start_at > plan_arrival_at:
        raise HTTPException(
            status_code=422,
            detail="休憩開始が計画の到着予定時刻を過ぎています。",
        )

    end_at = combine_local(start_at.date(), payload.actual_end_time)
    if end_at <= start_at:
        end_at += timedelta(days=1)
    if int((end_at - start_at).total_seconds() // 60) > MAX_ACTUAL_REST_MINUTES:
        raise HTTPException(
            status_code=422,
            detail=(
                "休憩時間が長すぎます。終了時刻は開始時刻と同じ日か翌日"
                f"（最大{MAX_ACTUAL_REST_MINUTES // 60}時間）にしてください。"
            ),
        )
    return start_at, end_at


def create_driver_plan(
    db: Session,
    identity: Identity,
    payload: PlannerRequest,
) -> dict[str, Any]:
    """Recompute recommendation server-side and persist a plan for the driver."""
    recommendation = planner.recommend(payload)
    if recommendation["outcome"] == "replan":
        raise HTTPException(status_code=422, detail=recommendation["message"])

    vehicle = db.scalar(
        select(Vehicle).where(
            Vehicle.company_id == identity.company_id,
            Vehicle.driver_id == identity.id,
        )
    )
    plan = Plan(
        company_id=identity.company_id,
        driver_id=identity.id,
        vehicle_id=vehicle.id if vehicle is not None else None,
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
        created_at=utc_now_iso(),
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return serialize_plan(plan)


def record_driver_rest(
    db: Session,
    identity: Identity,
    payload: RestRecordCreate,
) -> dict[str, Any]:
    """Validate ownership/overlaps and record an actual rest for a saved plan."""
    plan = db.get(Plan, payload.plan_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="指定された計画が見つかりません。")
    if plan.driver_id != identity.id:
        raise HTTPException(status_code=403, detail="他のドライバーの計画には休憩を記録できません。")

    existing_for_plan = db.scalar(select(RestRecord).where(RestRecord.plan_id == plan.id))
    if existing_for_plan is not None:
        raise HTTPException(status_code=409, detail="この計画にはすでに休憩が記録されています。")

    start_at, end_at = _resolve_actual_rest_times(plan, payload)
    existing_rests = list(
        db.scalars(select(RestRecord).where(RestRecord.driver_id == identity.id)).all()
    )
    overlap = _find_overlapping_rest(existing_rests, start_at=start_at, end_at=end_at)
    if overlap is not None:
        raise HTTPException(
            status_code=409,
            detail=(
                f"既存の休憩記録（{_format_rest_interval(overlap)}）と"
                "時間帯が重複しています。"
            ),
        )

    rest_minutes = int((end_at - start_at).total_seconds() // 60)
    record = RestRecord(
        plan_id=plan.id,
        driver_id=identity.id,
        service_date=start_at.date().isoformat(),
        actual_start_time=payload.actual_start_time,
        actual_end_time=payload.actual_end_time,
        actual_start_at=format_local_datetime(start_at),
        actual_end_at=format_local_datetime(end_at),
        rest_minutes=rest_minutes,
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


def get_driver_vehicle(db: Session, identity: Identity) -> dict[str, Any]:
    vehicle = db.scalar(
        select(Vehicle).where(
            Vehicle.driver_id == identity.id,
            Vehicle.company_id == identity.company_id,
        )
    )
    if vehicle is None:
        raise HTTPException(status_code=404, detail="このドライバーに紐づく車両がありません。")
    return serialize_vehicle_info(vehicle)


def get_driver_history(db: Session, identity: Identity) -> dict[str, Any]:
    plans = db.scalars(
        select(Plan)
        .where(Plan.driver_id == identity.id, Plan.company_id == identity.company_id)
        .options(selectinload(Plan.vehicle), selectinload(Plan.rest_record))
        .order_by(Plan.service_date.desc(), Plan.departure_at.desc(), Plan.id.desc())
    ).all()
    return {
        "driver": {
            "id": identity.id,
            "name": identity.driver_name or "",
            "company_name": identity.company_name,
        },
        "plans": [serialize_plan(plan) for plan in plans],
    }


def build_fleet_overview(db: Session, identity: Identity) -> dict[str, Any]:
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
        .order_by(Plan.service_date.desc(), Plan.departure_at.desc(), Plan.id.desc())
    ).all()
    rests = db.scalars(
        select(RestRecord)
        .join(Plan, RestRecord.plan_id == Plan.id)
        .where(Plan.company_id == company_id)
        .order_by(RestRecord.actual_start_at.desc(), RestRecord.id.desc())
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

    driver_items = [
        serialize_fleet_driver(
            driver,
            vehicle=vehicles_by_driver.get(driver.id),
            plans=plans_by_driver.get(driver.id, []),
            rests=rests_by_driver.get(driver.id, []),
        )
        for driver in drivers
    ]

    return {
        "company": {"id": company_id, "name": identity.company_name},
        "totals": {"drivers": len(drivers), "plans": len(plans), "rests": len(rests)},
        "drivers": driver_items,
    }
