"""Pydantic v2 request and response schemas.

Every request model forbids unknown fields (extra="forbid") so that data such
as sleep or health metrics is rejected with HTTP 422 instead of being stored.
"""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator, model_validator

from .timeutils import parse_hhmm

ParkingStatus = Literal["available", "uncertain", "full"]
ParkingFeedback = Literal["available", "full", "unknown"]
RecordedVia = Literal["manual", "vehicle_sensor"]
Outcome = Literal["ok", "replan"]
AlternativeStatus = Literal["selected", "feasible", "infeasible"]


def _check_hhmm(value: str) -> str:
    parse_hhmm(value)  # raises ValueError with a Japanese message
    return value


# ---------------------------------------------------------------------------
# Requests
# ---------------------------------------------------------------------------


class ParkingInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    A: ParkingStatus
    B: ParkingStatus
    C: ParkingStatus


class PlannerRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    departure_time: str
    rest_target_minutes: int = Field(ge=15, le=240)
    advance_minutes: int = Field(default=0, ge=0, le=240)
    traffic_delay_minutes: int = Field(default=0, ge=0, le=120)
    parking: ParkingInput
    arrival_deadline: Optional[str] = None

    @field_validator("departure_time")
    @classmethod
    def _validate_departure_time(cls, value: str) -> str:
        return _check_hhmm(value)

    @field_validator("arrival_deadline")
    @classmethod
    def _validate_arrival_deadline(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return _check_hhmm(value)


class RestRecordCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    plan_id: int = Field(ge=1)
    parked_confirmed: StrictBool
    actual_start_time: str
    actual_end_time: str
    parking_feedback: ParkingFeedback
    recorded_via: RecordedVia = "manual"

    @field_validator("parked_confirmed")
    @classmethod
    def _validate_parked_confirmed(cls, value: bool) -> bool:
        if not value:
            raise ValueError("駐車を確認できた場合のみ記録できます（parked_confirmed は true にしてください）。")
        return value

    @field_validator("actual_start_time", "actual_end_time")
    @classmethod
    def _validate_times(cls, value: str) -> str:
        return _check_hhmm(value)

    @model_validator(mode="after")
    def _validate_time_order(self) -> "RestRecordCreate":
        if parse_hhmm(self.actual_end_time) <= parse_hhmm(self.actual_start_time):
            raise ValueError("休憩の終了時刻は開始時刻より後にしてください（同日の HH:MM で指定してください）。")
        return self


# ---------------------------------------------------------------------------
# Responses
# ---------------------------------------------------------------------------


class AlternativeOut(BaseModel):
    stop_id: str
    stop_name: str
    status: AlternativeStatus
    reason: str


class PlannerRecommendationOut(BaseModel):
    outcome: Outcome
    selected_stop: Optional[str]
    stop_name: Optional[str]
    stop_minutes_from_start: Optional[int]
    rest_minutes: int
    departure_time: str
    rest_start_time: Optional[str]
    rest_end_time: Optional[str]
    estimated_arrival_time: str
    delay_minutes: int
    delivery_conflict: bool
    reasons: list[str]
    alternatives: list[AlternativeOut]
    message: str


class RestDetectionOut(BaseModel):
    stop_id: str
    stop_name: str
    start_time: str
    end_time: str
    parking_feedback: str


class VehicleTelemetryOut(BaseModel):
    captured_at: str
    location_label: str
    stop_id: Optional[str]
    speed_kmh: int
    ignition_on: bool
    parking_brake: bool
    parked_since: Optional[str]
    odometer_km: int
    reefer_on: bool
    parking_observation: Optional[str]
    rest_detected: Optional[RestDetectionOut]


class VehicleSummaryOut(BaseModel):
    id: str
    plate_number: str
    chassis_number: str
    vehicle_type: str
    length_m: float
    height_m: float
    max_payload_kg: int
    has_reefer: bool
    telematics_source: str


class VehicleInfoOut(VehicleSummaryOut):
    telemetry: VehicleTelemetryOut


class RestRecordOut(BaseModel):
    id: int
    plan_id: int
    actual_start_time: str
    actual_end_time: str
    rest_minutes: int
    parking_feedback: str
    recorded_via: str
    created_at: str


class SavedPlanOut(BaseModel):
    id: int
    driver_id: str
    departure_time: str
    selected_stop: str
    stop_name: str
    stop_minutes_from_start: int
    rest_minutes: int
    rest_start_time: str
    rest_end_time: str
    estimated_arrival_time: str
    delay_minutes: int
    delivery_conflict: bool
    reasons: list[str]
    created_at: str
    vehicle: Optional[VehicleSummaryOut]
    rest_record: Optional[RestRecordOut]


class DriverInfoOut(BaseModel):
    id: str
    name: str
    company_name: str


class HistoryOut(BaseModel):
    driver: DriverInfoOut
    plans: list[SavedPlanOut]


class CompanyOut(BaseModel):
    id: str
    name: str


class FleetTotalsOut(BaseModel):
    drivers: int
    plans: int
    rests: int


class LatestPlanOut(BaseModel):
    id: int
    selected_stop: str
    stop_name: str
    departure_time: str
    rest_start_time: str
    rest_end_time: str
    estimated_arrival_time: str
    created_at: str
    has_rest: bool


class LatestRestOut(BaseModel):
    actual_start_time: str
    actual_end_time: str
    rest_minutes: int
    parking_feedback: str
    recorded_via: str
    created_at: str


class FleetDriverOut(BaseModel):
    id: str
    name: str
    vehicle: Optional[VehicleInfoOut]
    plan_count: int
    rest_count: int
    latest_plan: Optional[LatestPlanOut]
    latest_rest: Optional[LatestRestOut]


class FleetOverviewOut(BaseModel):
    company: CompanyOut
    totals: FleetTotalsOut
    drivers: list[FleetDriverOut]


class TrafficEtaOut(BaseModel):
    provider: str
    is_mock: bool
    free_flow_minutes: int
    traffic_minutes: int
    delay_minutes: int
    captured_at: str
    note: str


class HealthOut(BaseModel):
    status: str
    app: str
    traffic_provider: str
