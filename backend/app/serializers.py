"""ORM model serializers for HTTP responses."""

from __future__ import annotations

from typing import Any

from . import planner
from .models import Driver, Plan, RestRecord, Vehicle


def serialize_rest(record: RestRecord) -> dict[str, Any]:
    return {
        "id": record.id,
        "plan_id": record.plan_id,
        "service_date": record.service_date,
        "actual_start_time": record.actual_start_time,
        "actual_end_time": record.actual_end_time,
        "actual_start_at": record.actual_start_at,
        "actual_end_at": record.actual_end_at,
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
    return {
        **serialize_vehicle_summary(vehicle),
        "telemetry": serialize_vehicle_telemetry(vehicle),
    }


def serialize_plan(plan: Plan) -> dict[str, Any]:
    record = plan.rest_record
    return {
        "id": plan.id,
        "driver_id": plan.driver_id,
        "service_date": plan.service_date,
        "departure_time": plan.departure_time,
        "departure_at": plan.departure_at,
        "selected_stop": plan.selected_stop,
        "stop_name": plan.stop_name,
        "stop_minutes_from_start": plan.stop_minutes_from_start,
        "rest_minutes": plan.rest_minutes,
        "rest_start_time": plan.rest_start_time,
        "rest_end_time": plan.rest_end_time,
        "rest_start_at": plan.rest_start_at,
        "rest_end_at": plan.rest_end_at,
        "estimated_arrival_time": plan.estimated_arrival_time,
        "estimated_arrival_at": plan.estimated_arrival_at,
        "arrival_deadline_at": plan.arrival_deadline_at,
        "delay_minutes": plan.delay_minutes,
        "delivery_conflict": plan.delivery_conflict,
        "compliance": plan.compliance,
        "reasons": list(plan.reasons or []),
        "created_at": plan.created_at,
        "vehicle": (
            serialize_vehicle_summary(plan.vehicle) if plan.vehicle is not None else None
        ),
        "rest_record": serialize_rest(record) if record is not None else None,
    }


def serialize_latest_plan(plan: Plan) -> dict[str, Any]:
    return {
        "id": plan.id,
        "service_date": plan.service_date,
        "selected_stop": plan.selected_stop,
        "stop_name": plan.stop_name,
        "departure_time": plan.departure_time,
        "departure_at": plan.departure_at,
        "rest_start_time": plan.rest_start_time,
        "rest_end_time": plan.rest_end_time,
        "rest_start_at": plan.rest_start_at,
        "rest_end_at": plan.rest_end_at,
        "estimated_arrival_time": plan.estimated_arrival_time,
        "estimated_arrival_at": plan.estimated_arrival_at,
        "created_at": plan.created_at,
        "has_rest": plan.rest_record is not None,
    }


def serialize_latest_rest(rest: RestRecord) -> dict[str, Any]:
    return {
        "service_date": rest.service_date,
        "actual_start_time": rest.actual_start_time,
        "actual_end_time": rest.actual_end_time,
        "actual_start_at": rest.actual_start_at,
        "actual_end_at": rest.actual_end_at,
        "rest_minutes": rest.rest_minutes,
        "parking_feedback": rest.parking_feedback,
        "recorded_via": rest.recorded_via,
        "created_at": rest.created_at,
    }


def serialize_fleet_driver(
    driver: Driver,
    *,
    vehicle: Vehicle | None,
    plans: list[Plan],
    rests: list[RestRecord],
) -> dict[str, Any]:
    latest_plan = plans[0] if plans else None
    latest_rest = rests[0] if rests else None
    return {
        "id": driver.id,
        "name": driver.name,
        "vehicle": serialize_vehicle_info(vehicle) if vehicle is not None else None,
        "plan_count": len(plans),
        "rest_count": len(rests),
        "latest_plan": serialize_latest_plan(latest_plan) if latest_plan is not None else None,
        "latest_rest": serialize_latest_rest(latest_rest) if latest_rest is not None else None,
    }
