"""Database models: companies, drivers, plans and rest records.

The schema is tenant-ready (every plan belongs to a company and a driver) and
deliberately stores no sleep, symptom or health data.
"""

from __future__ import annotations

from typing import Optional

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)

    drivers: Mapped[list["Driver"]] = relationship(back_populates="company")


class Driver(Base):
    __tablename__ = "drivers"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("companies.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)

    company: Mapped[Company] = relationship(back_populates="drivers")


class Plan(Base):
    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("companies.id"), nullable=False, index=True
    )
    driver_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("drivers.id"), nullable=False, index=True
    )
    departure_time: Mapped[str] = mapped_column(String(5), nullable=False)
    selected_stop: Mapped[str] = mapped_column(String(1), nullable=False)
    stop_name: Mapped[str] = mapped_column(String(100), nullable=False)
    stop_minutes_from_start: Mapped[int] = mapped_column(Integer, nullable=False)
    rest_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    rest_start_time: Mapped[str] = mapped_column(String(5), nullable=False)
    rest_end_time: Mapped[str] = mapped_column(String(5), nullable=False)
    estimated_arrival_time: Mapped[str] = mapped_column(String(5), nullable=False)
    delay_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    delivery_conflict: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    reasons: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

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
    actual_start_time: Mapped[str] = mapped_column(String(5), nullable=False)
    actual_end_time: Mapped[str] = mapped_column(String(5), nullable=False)
    rest_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    parking_feedback: Mapped[str] = mapped_column(String(16), nullable=False)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    plan: Mapped[Plan] = relationship(back_populates="rest_record")
