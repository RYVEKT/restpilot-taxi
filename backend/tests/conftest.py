"""Shared pytest fixtures: isolated temp SQLite DB per test and demo clients."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Callable, Iterator

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import create_app  # noqa: E402
from app.seed import seed_database  # noqa: E402
from app.traffic import MockTrafficProvider  # noqa: E402

DRIVER1_HEADERS = {"X-Demo-Identity": "demo-01"}
DRIVER2_HEADERS = {"X-Demo-Identity": "demo-02"}
DISPATCHER_HEADERS = {"X-Demo-Identity": "dispatcher"}

ALL_AVAILABLE = {"A": "available", "B": "available", "C": "available"}


def make_plan_payload(**overrides: Any) -> dict[str, Any]:
    """Valid planner/plan request; keyword arguments override top-level fields."""
    payload: dict[str, Any] = {
        "service_date": "2026-12-19",
        "departure_time": "07:00",
        "rest_target_minutes": 60,
        "advance_minutes": 0,
        "traffic_delay_minutes": 0,
        "parking": dict(ALL_AVAILABLE),
        "arrival_deadline": None,
    }
    parking = overrides.pop("parking", None)
    payload.update(overrides)
    if parking is not None:
        payload["parking"] = parking
    return payload


def make_rest_payload(plan_id: int, **overrides: Any) -> dict[str, Any]:
    """Valid rest-record request; keyword arguments override top-level fields."""
    payload: dict[str, Any] = {
        "plan_id": plan_id,
        "parked_confirmed": True,
        "actual_start_time": "07:55",
        "actual_end_time": "08:55",
        "parking_feedback": "available",
    }
    payload.update(overrides)
    return payload


@pytest.fixture()
def db_url(tmp_path: Path) -> str:
    db_path = tmp_path / "test.db"
    return f"sqlite:///{db_path.as_posix()}"


@pytest.fixture()
def app_factory(db_url: str) -> Iterator[Callable[..., Any]]:
    created: list[Any] = []

    def _make(traffic_provider: Any = None) -> Any:
        provider = traffic_provider if traffic_provider is not None else MockTrafficProvider()
        application = create_app(database_url=db_url, traffic_provider=provider)
        created.append(application)
        return application

    yield _make
    for application in created:
        application.state.engine.dispose()


@pytest.fixture()
def app(app_factory: Callable[..., Any]) -> Any:
    return app_factory()


@pytest.fixture()
def client(app: Any) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def seeded_app(app_factory: Callable[..., Any]) -> Any:
    application = app_factory()
    seed_database(application.state.session_factory)
    return application


@pytest.fixture()
def seeded_client(seeded_app: Any) -> Iterator[TestClient]:
    with TestClient(seeded_app) as test_client:
        yield test_client
