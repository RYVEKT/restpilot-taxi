"""Domain services for plan persistence, rest recording, and fleet overview."""

from __future__ import annotations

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
from .timeutils import parse_hhmm, utc_now_iso


def _find_overlapping_rest(
    existing_rests: list[RestRecord],
    *,
    start_min: int,
    end_min: int,
) -> RestRecord | None:
    """Return the first rest record overlapping half-open interval [start_min, end_min)."""
    for rest in existing_rests:
        other_start = parse_hhmm(rest.actual_start_time)
        other_end = parse_hhmm(rest.actual_end_time)
        if start_min < other_end and other_start < end_min:
            return rest
    return None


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

    start_min = parse_hhmm(payload.actual_start_time)
    end_min = parse_hhmm(payload.actual_end_time)
    existing_rests = list(
        db.scalars(select(RestRecord).where(RestRecord.driver_id == identity.id)).all()
    )
    overlap = _find_overlapping_rest(existing_rests, start_min=start_min, end_min=end_min)
    if overlap is not None:
        raise HTTPException(
            status_code=409,
            detail=(
                f"既存の休憩記録（{overlap.actual_start_time}〜{overlap.actual_end_time}）と"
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
