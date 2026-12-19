"""Database models: companies, drivers, vehicles, plans and rest records.

The schema is tenant-ready (every plan belongs to a company and a driver), ties
each plan to the truck chassis (vehicle) assigned to the driver, and
deliberately stores no sleep, symptom or health data. Incoming vehicle
telemetry is limited to operational data (location, ignition, parking brake,
odometer, reefer status and parking observations).
"""

from __future__ import annotations

from typing import Optional

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)

    drivers: Mapped[list["Driver"]] = relationship(back_populates="company")
    vehicles: Mapped[list["Vehicle"]] = relationship(back_populates="company")


class Driver(Base):
    __tablename__ = "drivers"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("companies.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)

    company: Mapped[Company] = relationship(back_populates="drivers")
    vehicle: Mapped[Optional["Vehicle"]] = relationship(back_populates="driver", uselist=False)


class Vehicle(Base):
    """A truck linked to its chassis (VIN/車台番号) and assigned driver.

    Sensor fields are a mocked snapshot of an in-vehicle telematics unit. They
    never contain driver health or sleep data.
    """

    __tablename__ = "vehicles"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("companies.id"), nullable=False, index=True
    )
    driver_id: Mapped[Optional[str]] = mapped_column(
        String(64), ForeignKey("drivers.id"), nullable=True, unique=True, index=True
    )
    plate_number: Mapped[str] = mapped_column(String(64), nullable=False)
    chassis_number: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    vehicle_type: Mapped[str] = mapped_column(String(100), nullable=False)
    length_m: Mapped[float] = mapped_column(Float, nullable=False)
    height_m: Mapped[float] = mapped_column(Float, nullable=False)
    max_payload_kg: Mapped[int] = mapped_column(Integer, nullable=False)
    has_reefer: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    telematics_source: Mapped[str] = mapped_column(String(100), nullable=False)

    # Latest mocked sensor snapshot (operational data only).
    sensor_captured_at: Mapped[str] = mapped_column(String(40), nullable=False)
    sensor_location: Mapped[str] = mapped_column(String(120), nullable=False)
    sensor_stop_id: Mapped[Optional[str]] = mapped_column(String(1), nullable=True)
    sensor_speed_kmh: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sensor_ignition_on: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sensor_parking_brake: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    sensor_parked_since: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)
    sensor_odometer_km: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sensor_reefer_on: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sensor_parking_observation: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)

    # Latest rest detected from vehicle sensors (geofence + ignition off + parking brake).
    rest_detected_stop_id: Mapped[Optional[str]] = mapped_column(String(1), nullable=True)
    rest_detected_start: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)
    rest_detected_end: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)
    rest_detected_parking_feedback: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)

    company: Mapped[Company] = relationship(back_populates="vehicles")
    driver: Mapped[Optional[Driver]] = relationship(back_populates="vehicle")


class Plan(Base):
    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("companies.id"), nullable=False, index=True
    )
    driver_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("drivers.id"), nullable=False, index=True
    )
    vehicle_id: Mapped[Optional[str]] = mapped_column(
        String(64), ForeignKey("vehicles.id"), nullable=True, index=True
    )
    # 運行日 (YYYY-MM-DD) and absolute local timestamps (YYYY-MM-DDTHH:MM).
    # The HH:MM columns below are retained for display and older clients.
    service_date: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    departure_time: Mapped[str] = mapped_column(String(5), nullable=False)
    departure_at: Mapped[str] = mapped_column(String(16), nullable=False)
    selected_stop: Mapped[str] = mapped_column(String(1), nullable=False)
    stop_name: Mapped[str] = mapped_column(String(100), nullable=False)
    stop_minutes_from_start: Mapped[int] = mapped_column(Integer, nullable=False)
    rest_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    rest_start_time: Mapped[str] = mapped_column(String(5), nullable=False)
    rest_end_time: Mapped[str] = mapped_column(String(5), nullable=False)
    rest_start_at: Mapped[str] = mapped_column(String(16), nullable=False)
    rest_end_at: Mapped[str] = mapped_column(String(16), nullable=False)
    estimated_arrival_time: Mapped[str] = mapped_column(String(5), nullable=False)
    estimated_arrival_at: Mapped[str] = mapped_column(String(16), nullable=False)
    arrival_deadline_at: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    delay_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    delivery_conflict: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    compliance: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    reasons: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    vehicle: Mapped[Optional[Vehicle]] = relationship()
    rest_record: Mapped[Optional["RestRecord"]] = relationship(
        back_populates="plan", uselist=False, cascade="all, delete-orphan"
    )


class RestRecord(Base):
    __tablename__ = "rest_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    plan_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("plans.id"), nullable=False, unique=True
    )
    driver_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("drivers.id"), nullable=False, index=True
    )
    # Date on which this rest starts, plus absolute local timestamps.
    service_date: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    actual_start_time: Mapped[str] = mapped_column(String(5), nullable=False)
    actual_end_time: Mapped[str] = mapped_column(String(5), nullable=False)
    actual_start_at: Mapped[str] = mapped_column(String(16), nullable=False)
    actual_end_at: Mapped[str] = mapped_column(String(16), nullable=False)
    rest_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    parking_feedback: Mapped[str] = mapped_column(String(16), nullable=False)
    recorded_via: Mapped[str] = mapped_column(String(32), nullable=False, default="manual")
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    plan: Mapped[Plan] = relationship(back_populates="rest_record")
