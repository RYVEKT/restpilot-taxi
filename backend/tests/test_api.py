"""HTTP API tests using FastAPI TestClient and an isolated temp SQLite DB per test."""

from __future__ import annotations

from typing import Any, Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.main import create_app
from app.models import Company, Driver, Plan, RestRecord, Vehicle
from app.seed import seed_database
from app.traffic import MockTrafficProvider
from conftest import (
    ALL_AVAILABLE,
    DISPATCHER_HEADERS,
    DRIVER1_HEADERS,
    DRIVER2_HEADERS,
    make_plan_payload,
    make_rest_payload,
)

PLANNER_KEYS = {
    "outcome",
    "service_date",
    "selected_stop",
    "stop_name",
    "stop_minutes_from_start",
    "rest_minutes",
    "departure_time",
    "departure_at",
    "rest_start_time",
    "rest_end_time",
    "rest_start_at",
    "rest_end_at",
    "estimated_arrival_time",
    "estimated_arrival_at",
    "arrival_deadline_at",
    "delay_minutes",
    "delivery_conflict",
    "compliance",
    "reasons",
    "alternatives",
    "message",
}
SAVED_PLAN_KEYS = {
    "id",
    "driver_id",
    "service_date",
    "departure_time",
    "departure_at",
    "selected_stop",
    "stop_name",
    "stop_minutes_from_start",
    "rest_minutes",
    "rest_start_time",
    "rest_end_time",
    "rest_start_at",
    "rest_end_at",
    "estimated_arrival_time",
    "estimated_arrival_at",
    "arrival_deadline_at",
    "delay_minutes",
    "delivery_conflict",
    "compliance",
    "reasons",
    "created_at",
    "vehicle",
    "rest_record",
}
REST_RECORD_KEYS = {
    "id",
    "plan_id",
    "service_date",
    "actual_start_time",
    "actual_end_time",
    "actual_start_at",
    "actual_end_at",
    "rest_minutes",
    "parking_feedback",
    "recorded_via",
    "created_at",
}
FORBIDDEN_KEY_FRAGMENTS = (
    "sleep",
    "health",
    "symptom",
    "fatigue",
    "wellness",
    "condition",
    "medication",
    "stress",
    "mood",
    "drowsy",
    "drowsiness",
)


def _all_keys(obj: Any) -> Iterator[str]:
    if isinstance(obj, dict):
        for key, value in obj.items():
            yield key
            yield from _all_keys(value)
    elif isinstance(obj, list):
        for item in obj:
            yield from _all_keys(item)


def _create_plan(client: TestClient, headers: dict[str, str] = DRIVER1_HEADERS, **overrides: Any) -> dict[str, Any]:
    res = client.post("/api/plans", json=make_plan_payload(**overrides), headers=headers)
    assert res.status_code == 200, res.text
    return res.json()


# ---------------------------------------------------------------------------
# Public endpoints / CORS
# ---------------------------------------------------------------------------


def test_health_and_route(client: TestClient) -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok", "app": "restpilot-api", "traffic_provider": "mock"}

    route = client.get("/api/route")
    assert route.status_code == 200
    assert route.json() == {
        "from": "東京（デモ出発地）",
        "to": "岐阜羽島IC（デモ目的地）",
        "total_free_flow_minutes": 300,
        "stops": [
            {"id": "A", "name": "港北PA（下り・デモ）", "minutes_from_start": 20},
            {"id": "B", "name": "海老名SA（下り・デモ）", "minutes_from_start": 50},
            {"id": "C", "name": "足柄SA（下り・デモ）", "minutes_from_start": 85},
        ],
    }


def test_cors_allows_any_origin_by_default(client: TestClient) -> None:
    res = client.get("/health", headers={"Origin": "http://localhost:8081"})
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "*"

    preflight = client.options(
        "/api/plans",
        headers={
            "Origin": "http://localhost:8081",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-demo-identity",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "*"


def test_cors_respects_env_origins(db_url: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "RESTPILOT_CORS_ORIGINS", "http://localhost:8081, https://app.example.com"
    )
    application = create_app(database_url=db_url, traffic_provider=MockTrafficProvider())
    try:
        with TestClient(application) as tc:
            allowed = tc.get("/health", headers={"Origin": "http://localhost:8081"})
            assert allowed.headers.get("access-control-allow-origin") == "http://localhost:8081"
            denied = tc.get("/health", headers={"Origin": "http://evil.example.com"})
            assert denied.headers.get("access-control-allow-origin") is None
    finally:
        application.state.engine.dispose()


# ---------------------------------------------------------------------------
# Auth & RBAC
# ---------------------------------------------------------------------------

PROTECTED_ENDPOINTS = [
    ("POST", "/api/planner/recommend", make_plan_payload()),
    ("POST", "/api/plans", make_plan_payload()),
    ("POST", "/api/rests", make_rest_payload(1)),
    ("GET", "/api/me/history", None),
    ("GET", "/api/fleet/overview", None),
]


@pytest.mark.parametrize("method,path,body", PROTECTED_ENDPOINTS)
def test_missing_identity_returns_401(client: TestClient, method: str, path: str, body: Any) -> None:
    res = client.request(method, path, json=body)
    assert res.status_code == 401
    assert isinstance(res.json()["detail"], str) and res.json()["detail"]


@pytest.mark.parametrize("method,path,body", PROTECTED_ENDPOINTS)
def test_unknown_identity_returns_401(client: TestClient, method: str, path: str, body: Any) -> None:
    for bad_identity in ("demo-99", "", "DEMO-01", "admin"):
        res = client.request(method, path, json=body, headers={"X-Demo-Identity": bad_identity})
        assert res.status_code == 401, (bad_identity, res.text)


def test_driver_cannot_access_fleet_overview(client: TestClient) -> None:
    for headers in (DRIVER1_HEADERS, DRIVER2_HEADERS):
        res = client.get("/api/fleet/overview", headers=headers)
        assert res.status_code == 403
        assert "配車担当者" in res.json()["detail"]


def test_dispatcher_cannot_use_driver_endpoints(client: TestClient) -> None:
    assert (
        client.post(
            "/api/planner/recommend", json=make_plan_payload(), headers=DISPATCHER_HEADERS
        ).status_code
        == 403
    )
    assert (
        client.post("/api/plans", json=make_plan_payload(), headers=DISPATCHER_HEADERS).status_code
        == 403
    )
    assert client.get("/api/me/history", headers=DISPATCHER_HEADERS).status_code == 403
    assert (
        client.post("/api/rests", json=make_rest_payload(1), headers=DISPATCHER_HEADERS).status_code
        == 403
    )

    # Nothing was persisted by the rejected calls.
    fleet = client.get("/api/fleet/overview", headers=DISPATCHER_HEADERS).json()
    assert fleet["totals"] == {"drivers": 2, "plans": 0, "rests": 0}


# ---------------------------------------------------------------------------
# Planner endpoint
# ---------------------------------------------------------------------------


def test_recommend_returns_expected_shape(client: TestClient) -> None:
    res = client.post("/api/planner/recommend", json=make_plan_payload(), headers=DRIVER1_HEADERS)
    assert res.status_code == 200
    data = res.json()
    assert set(data.keys()) == PLANNER_KEYS
    assert data["outcome"] == "ok"
    assert data["selected_stop"] == "B"
    assert data["rest_start_time"] == "07:50"
    assert data["rest_end_time"] == "08:50"
    assert data["estimated_arrival_time"] == "13:00"
    assert [a["stop_id"] for a in data["alternatives"]] == ["A", "B", "C"]

    assert data["service_date"] == "2026-12-19"
    assert data["departure_at"] == "2026-12-19T07:00"
    assert data["rest_start_at"] == "2026-12-19T07:50"
    assert data["rest_end_at"] == "2026-12-19T08:50"
    assert data["estimated_arrival_at"] == "2026-12-19T13:00"
    assert data["compliance"]["status"] == "exception_required"
    assert data["compliance"]["continuous_driving_minutes"] == 250

    # The same body with optional fields omitted (defaults 0 / null) works too.
    minimal = {
        "service_date": "2026-12-19",
        "departure_time": "07:00",
        "rest_target_minutes": 60,
        "parking": dict(ALL_AVAILABLE),
    }
    minimal_res = client.post("/api/planner/recommend", json=minimal, headers=DRIVER2_HEADERS)
    assert minimal_res.status_code == 200
    assert minimal_res.json() == data


def test_recommend_replan_response(client: TestClient) -> None:
    res = client.post(
        "/api/planner/recommend",
        json=make_plan_payload(advance_minutes=30, traffic_delay_minutes=11),
        headers=DRIVER1_HEADERS,
    )
    assert res.status_code == 200
    data = res.json()
    assert set(data.keys()) == PLANNER_KEYS
    assert data["outcome"] == "replan"
    assert data["selected_stop"] is None
    assert data["rest_minutes"] == 60
    assert "出発時刻を早める" in data["message"]


# ---------------------------------------------------------------------------
# Plans & history
# ---------------------------------------------------------------------------


def test_save_plan_then_history_shows_it_newest_first(client: TestClient) -> None:
    created = client.post("/api/plans", json=make_plan_payload(), headers=DRIVER1_HEADERS)
    assert created.status_code == 200
    plan = created.json()
    assert set(plan.keys()) == SAVED_PLAN_KEYS
    assert isinstance(plan["id"], int)
    assert plan["driver_id"] == "demo-01"
    assert plan["service_date"] == "2026-12-19"
    assert plan["departure_time"] == "07:00"
    assert plan["departure_at"] == "2026-12-19T07:00"
    assert plan["rest_start_at"] == "2026-12-19T07:50"
    assert plan["rest_end_at"] == "2026-12-19T08:50"
    assert plan["estimated_arrival_at"] == "2026-12-19T13:00"
    assert plan["arrival_deadline_at"] is None
    assert plan["compliance"]["status"] == "exception_required"
    assert plan["selected_stop"] == "B"
    assert plan["stop_name"] == "海老名SA（下り・デモ）"
    assert plan["stop_minutes_from_start"] == 50
    assert plan["rest_minutes"] == 60
    assert plan["rest_start_time"] == "07:50"
    assert plan["rest_end_time"] == "08:50"
    assert plan["estimated_arrival_time"] == "13:00"
    assert plan["delay_minutes"] == 0
    assert plan["delivery_conflict"] is False
    assert isinstance(plan["reasons"], list) and len(plan["reasons"]) >= 2
    assert plan["created_at"].endswith("Z")
    assert plan["rest_record"] is None

    history = client.get("/api/me/history", headers=DRIVER1_HEADERS)
    assert history.status_code == 200
    data = history.json()
    assert data["driver"] == {"id": "demo-01", "name": "ドライバー 01", "company_name": "デモ運輸"}
    assert data["plans"] == [plan]

    # demo-02 sees an empty history.
    other = client.get("/api/me/history", headers=DRIVER2_HEADERS).json()
    assert other["driver"] == {"id": "demo-02", "name": "ドライバー 02", "company_name": "デモ運輸"}
    assert other["plans"] == []

    # A second plan appears first (newest first).
    second = client.post(
        "/api/plans", json=make_plan_payload(departure_time="08:00"), headers=DRIVER1_HEADERS
    ).json()
    history2 = client.get("/api/me/history", headers=DRIVER1_HEADERS).json()
    assert [p["id"] for p in history2["plans"]] == [second["id"], plan["id"]]
    assert history2["plans"][0]["departure_time"] == "08:00"
    assert history2["plans"][0]["rest_start_time"] == "08:50"
    assert history2["plans"][0]["estimated_arrival_time"] == "14:00"


def test_save_plan_recomputes_and_rejects_replan(client: TestClient) -> None:
    payload = make_plan_payload(advance_minutes=30, traffic_delay_minutes=11)
    res = client.post("/api/plans", json=payload, headers=DRIVER1_HEADERS)
    assert res.status_code == 422
    assert "出発時刻を早める" in res.json()["detail"]

    # No plan was persisted.
    assert client.get("/api/me/history", headers=DRIVER1_HEADERS).json()["plans"] == []


def test_save_plan_persists_delivery_conflict_and_delay(client: TestClient) -> None:
    payload = make_plan_payload(
        arrival_deadline="10:00",
        traffic_delay_minutes=5,
        parking={"A": "available", "B": "uncertain", "C": "available"},
    )
    res = client.post("/api/plans", json=payload, headers=DRIVER1_HEADERS)
    assert res.status_code == 200
    plan = res.json()
    # threshold = 60 - 0 - 5 = 55 -> A is the only feasible stop (B uncertain).
    assert plan["selected_stop"] == "A"
    assert plan["delay_minutes"] == 5
    assert plan["delivery_conflict"] is True
    assert plan["rest_start_time"] == "07:20"
    assert plan["rest_end_time"] == "08:20"
    assert plan["estimated_arrival_time"] == "13:05"
    assert any("納品期限" in r for r in plan["reasons"])


def test_night_plan_uses_absolute_dates_and_next_day_deadline(client: TestClient) -> None:
    plan = _create_plan(
        client,
        service_date="2026-12-19",
        departure_time="23:30",
        arrival_deadline="02:00",
    )
    assert plan["service_date"] == "2026-12-19"
    assert plan["departure_at"] == "2026-12-19T23:30"
    assert plan["selected_stop"] == "B"
    assert plan["rest_start_time"] == "00:20"
    assert plan["rest_end_time"] == "01:20"
    assert plan["rest_start_at"] == "2026-12-20T00:20"
    assert plan["rest_end_at"] == "2026-12-20T01:20"
    assert plan["estimated_arrival_time"] == "05:30"
    assert plan["estimated_arrival_at"] == "2026-12-20T05:30"
    assert plan["arrival_deadline_at"] == "2026-12-20T02:00"
    assert plan["delivery_conflict"] is True
    assert plan["compliance"]["status"] == "exception_required"

    # The rest start on the next calendar day is inferred when service_date is omitted.
    res = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan["id"], actual_start_time="00:20", actual_end_time="01:20"
        ),
        headers=DRIVER1_HEADERS,
    )
    assert res.status_code == 200, res.text
    record = res.json()["rest_record"]
    assert record["service_date"] == "2026-12-20"
    assert record["actual_start_at"] == "2026-12-20T00:20"
    assert record["actual_end_at"] == "2026-12-20T01:20"
    assert record["rest_minutes"] == 60

    # Arrival exactly at a next-day deadline is on time.
    on_time = _create_plan(
        client,
        service_date="2026-12-19",
        departure_time="23:30",
        arrival_deadline="05:30",
    )
    assert on_time["arrival_deadline_at"] == "2026-12-20T05:30"
    assert on_time["delivery_conflict"] is False


# ---------------------------------------------------------------------------
# Rest records
# ---------------------------------------------------------------------------


def test_record_rest_happy_path(client: TestClient) -> None:
    plan = _create_plan(client)
    res = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan["id"],
            actual_start_time="07:55",
            actual_end_time="08:55",
            parking_feedback="available",
        ),
        headers=DRIVER1_HEADERS,
    )
    assert res.status_code == 200
    updated = res.json()
    assert set(updated.keys()) == SAVED_PLAN_KEYS
    assert updated["id"] == plan["id"]
    assert updated["selected_stop"] == plan["selected_stop"]
    record = updated["rest_record"]
    assert set(record.keys()) == REST_RECORD_KEYS
    assert isinstance(record["id"], int)
    assert record["plan_id"] == plan["id"]
    assert record["service_date"] == "2026-12-19"
    assert record["actual_start_time"] == "07:55"
    assert record["actual_end_time"] == "08:55"
    assert record["actual_start_at"] == "2026-12-19T07:55"
    assert record["actual_end_at"] == "2026-12-19T08:55"
    assert record["rest_minutes"] == 60
    assert record["parking_feedback"] == "available"
    assert record["created_at"].endswith("Z")

    history = client.get("/api/me/history", headers=DRIVER1_HEADERS).json()
    assert history["plans"][0]["rest_record"] == record

    # Fleet overview reflects the recorded rest.
    fleet = client.get("/api/fleet/overview", headers=DISPATCHER_HEADERS).json()
    assert fleet["totals"] == {"drivers": 2, "plans": 1, "rests": 1}
    d1 = fleet["drivers"][0]
    assert d1["plan_count"] == 1 and d1["rest_count"] == 1
    assert d1["latest_plan"]["has_rest"] is True
    assert d1["latest_rest"]["actual_start_time"] == "07:55"
    assert d1["latest_rest"]["actual_end_time"] == "08:55"
    assert d1["latest_rest"]["rest_minutes"] == 60
    assert d1["latest_rest"]["parking_feedback"] == "available"


def test_rest_minutes_computed_from_actual_times(client: TestClient) -> None:
    plan = _create_plan(client)
    res = client.post(
        "/api/rests",
        json=make_rest_payload(plan["id"], actual_start_time="08:05", actual_end_time="08:50"),
        headers=DRIVER1_HEADERS,
    )
    assert res.status_code == 200
    assert res.json()["rest_record"]["rest_minutes"] == 45


def test_rest_across_midnight_and_explicit_service_date(client: TestClient) -> None:
    plan = _create_plan(client, service_date="2026-12-19", departure_time="23:00")
    assert plan["selected_stop"] == "B"
    assert plan["rest_start_at"] == "2026-12-19T23:50"
    assert plan["rest_end_at"] == "2026-12-20T00:50"

    res = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan["id"], actual_start_time="23:50", actual_end_time="00:50"
        ),
        headers=DRIVER1_HEADERS,
    )
    assert res.status_code == 200, res.text
    record = res.json()["rest_record"]
    assert record["service_date"] == "2026-12-19"
    assert record["actual_start_at"] == "2026-12-19T23:50"
    assert record["actual_end_at"] == "2026-12-20T00:50"
    assert record["rest_minutes"] == 60

    # An explicit date on the rest request is honoured for a post-midnight start.
    plan2 = _create_plan(client, service_date="2026-12-21", departure_time="23:30")
    explicit = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan2["id"],
            service_date="2026-12-22",
            actual_start_time="00:20",
            actual_end_time="01:20",
        ),
        headers=DRIVER1_HEADERS,
    )
    assert explicit.status_code == 200, explicit.text
    assert explicit.json()["rest_record"]["service_date"] == "2026-12-22"
    assert explicit.json()["rest_record"]["actual_start_at"] == "2026-12-22T00:20"
    assert explicit.json()["rest_record"]["actual_end_at"] == "2026-12-22T01:20"

    # The same clock time on the service date itself is before departure.
    plan3 = _create_plan(client, service_date="2026-12-23", departure_time="23:30")
    too_early = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan3["id"],
            service_date="2026-12-23",
            actual_start_time="00:20",
            actual_end_time="01:20",
        ),
        headers=DRIVER1_HEADERS,
    )
    assert too_early.status_code == 422
    assert "出発時刻以降" in too_early.json()["detail"]


@pytest.mark.parametrize(
    "overrides",
    [
        {"parked_confirmed": False},
        {"actual_start_time": "08:00", "actual_end_time": "08:00"},
        {"actual_start_time": "08:30", "actual_end_time": "08:00"},
        {"parking_feedback": "great"},
        {"actual_start_time": "7:55"},
        {"actual_end_time": "25:00"},
        {"actual_start_time": "13:30", "actual_end_time": "14:30"},
        {"actual_start_time": "08:00", "actual_end_time": "21:00"},
        {"service_date": "2026-12-18"},
        {"service_date": "2026/12/19"},
        {"service_date": "2026-02-30"},
        {"plan_id": 0},
        {"plan_id": "abc"},
        {"sleep_hours": 7.5},
        {"fatigue_level": 4},
    ],
)
def test_rest_request_validation_errors(
    client: TestClient, overrides: dict[str, Any]
) -> None:
    plan = _create_plan(client)
    payload = make_rest_payload(plan["id"])
    payload.update(overrides)
    res = client.post("/api/rests", json=payload, headers=DRIVER1_HEADERS)
    assert res.status_code == 422, res.text
    # Validation errors must not create a rest record.
    history = client.get("/api/me/history", headers=DRIVER1_HEADERS).json()
    assert history["plans"][0]["rest_record"] is None


def test_parked_confirmed_false_detail_is_japanese(client: TestClient) -> None:
    plan = _create_plan(client)
    res = client.post(
        "/api/rests", json=make_rest_payload(plan["id"], parked_confirmed=False), headers=DRIVER1_HEADERS
    )
    assert res.status_code == 422
    assert "parked_confirmed" in res.text
    assert "駐車" in res.text


def test_rest_plan_not_found_returns_404(client: TestClient) -> None:
    res = client.post("/api/rests", json=make_rest_payload(999), headers=DRIVER1_HEADERS)
    assert res.status_code == 404
    assert "見つかりません" in res.json()["detail"]


def test_rest_on_another_drivers_plan_returns_403(client: TestClient) -> None:
    plan = _create_plan(client, headers=DRIVER1_HEADERS)
    res = client.post("/api/rests", json=make_rest_payload(plan["id"]), headers=DRIVER2_HEADERS)
    assert res.status_code == 403
    assert "他のドライバー" in res.json()["detail"]
    # demo-02's history is still empty and demo-01's plan still has no rest.
    assert client.get("/api/me/history", headers=DRIVER2_HEADERS).json()["plans"] == []
    assert client.get("/api/me/history", headers=DRIVER1_HEADERS).json()["plans"][0]["rest_record"] is None


def test_duplicate_rest_returns_409(client: TestClient) -> None:
    plan = _create_plan(client)
    first = client.post("/api/rests", json=make_rest_payload(plan["id"]), headers=DRIVER1_HEADERS)
    assert first.status_code == 200

    second = client.post(
        "/api/rests",
        json=make_rest_payload(plan["id"], actual_start_time="09:00", actual_end_time="10:00"),
        headers=DRIVER1_HEADERS,
    )
    assert second.status_code == 409
    assert "すでに" in second.json()["detail"]


def test_overlapping_rest_returns_409_and_touching_interval_is_allowed(client: TestClient) -> None:
    # Plan 1 (all available): selects B, rest window 07:50-08:50.
    plan1 = _create_plan(client)
    # Plan 2 (B uncertain): selects A, rest window 07:20-08:20.
    plan2 = _create_plan(
        client, parking={"A": "available", "B": "uncertain", "C": "full"}
    )
    assert plan1["selected_stop"] == "B"
    assert plan2["selected_stop"] == "A"

    first = client.post(
        "/api/rests",
        json=make_rest_payload(plan1["id"], actual_start_time="07:30", actual_end_time="08:30"),
        headers=DRIVER1_HEADERS,
    )
    assert first.status_code == 200

    # [08:00, 09:00) overlaps [07:30, 08:30).
    overlap = client.post(
        "/api/rests",
        json=make_rest_payload(plan2["id"], actual_start_time="08:00", actual_end_time="09:00"),
        headers=DRIVER1_HEADERS,
    )
    assert overlap.status_code == 409
    assert "重複" in overlap.json()["detail"]
    assert "07:30" in overlap.json()["detail"] and "08:30" in overlap.json()["detail"]

    # The rejected request did not persist anything for plan2.
    history = client.get("/api/me/history", headers=DRIVER1_HEADERS).json()
    plan2_in_history = next(p for p in history["plans"] if p["id"] == plan2["id"])
    assert plan2_in_history["rest_record"] is None

    # Also overlapping from the other side: [07:00, 07:45) overlaps [07:30, 08:30).
    overlap_left = client.post(
        "/api/rests",
        json=make_rest_payload(plan2["id"], actual_start_time="07:00", actual_end_time="07:45"),
        headers=DRIVER1_HEADERS,
    )
    assert overlap_left.status_code == 409

    # Touching endpoint [08:30, 09:30) does not overlap [07:30, 08:30).
    touching = client.post(
        "/api/rests",
        json=make_rest_payload(plan2["id"], actual_start_time="08:30", actual_end_time="09:30"),
        headers=DRIVER1_HEADERS,
    )
    assert touching.status_code == 200
    assert touching.json()["rest_record"]["rest_minutes"] == 60


def test_overlap_check_uses_absolute_dates(client: TestClient) -> None:
    plan_day1 = _create_plan(client, service_date="2026-12-18")
    plan_day2 = _create_plan(client, service_date="2026-12-19")
    first = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan_day1["id"], actual_start_time="07:55", actual_end_time="08:55"
        ),
        headers=DRIVER1_HEADERS,
    )
    assert first.status_code == 200

    # Same HH:MM on a different service date does not overlap.
    second = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan_day2["id"], actual_start_time="07:55", actual_end_time="08:55"
        ),
        headers=DRIVER1_HEADERS,
    )
    assert second.status_code == 200, second.text
    assert second.json()["rest_record"]["actual_start_at"] == "2026-12-19T07:55"

    # Cross-midnight rest on the night of 2026-12-20.
    plan_night = _create_plan(client, service_date="2026-12-20", departure_time="23:00")
    night_rest = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan_night["id"], actual_start_time="23:50", actual_end_time="00:50"
        ),
        headers=DRIVER1_HEADERS,
    )
    assert night_rest.status_code == 200, night_rest.text
    record = night_rest.json()["rest_record"]
    assert record["actual_start_at"] == "2026-12-20T23:50"
    assert record["actual_end_at"] == "2026-12-21T00:50"

    # Next calendar day 00:10-01:00 overlaps the absolute interval.
    plan_next = _create_plan(client, service_date="2026-12-21", departure_time="00:00")
    overlap = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan_next["id"], actual_start_time="00:10", actual_end_time="01:00"
        ),
        headers=DRIVER1_HEADERS,
    )
    assert overlap.status_code == 409
    assert "12/20 23:50〜12/21 00:50" in overlap.json()["detail"]

    # Starting exactly at the previous rest's end is not an overlap.
    plan_touch = _create_plan(client, service_date="2026-12-21", departure_time="00:00")
    touching = client.post(
        "/api/rests",
        json=make_rest_payload(
            plan_touch["id"], actual_start_time="00:50", actual_end_time="01:50"
        ),
        headers=DRIVER1_HEADERS,
    )
    assert touching.status_code == 200, touching.text


def test_overlap_check_is_scoped_to_same_driver(client: TestClient) -> None:
    plan1 = _create_plan(client, headers=DRIVER1_HEADERS)
    plan2 = _create_plan(client, headers=DRIVER2_HEADERS)

    r2 = client.post("/api/rests", json=make_rest_payload(plan2["id"]), headers=DRIVER2_HEADERS)
    assert r2.status_code == 200
    # Same interval for demo-01 is fine because overlap is per-driver.
    r1 = client.post("/api/rests", json=make_rest_payload(plan1["id"]), headers=DRIVER1_HEADERS)
    assert r1.status_code == 200


# ---------------------------------------------------------------------------
# Request validation (422, extra="forbid")
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("endpoint", ["/api/planner/recommend", "/api/plans"])
def test_unknown_health_fields_rejected_on_plan_requests(client: TestClient, endpoint: str) -> None:
    for extra in (
        {"sleep_hours": 7.5},
        {"health_score": 80},
        {"fatigue": "high"},
        {"symptom": "none"},
        {"sleepiness_before": 3},
    ):
        payload = make_plan_payload()
        payload.update(extra)
        res = client.post(endpoint, json=payload, headers=DRIVER1_HEADERS)
        assert res.status_code == 422, (extra, res.text)

    nested = make_plan_payload(parking={**ALL_AVAILABLE, "sleepiness": "low"})
    assert client.post(endpoint, json=nested, headers=DRIVER1_HEADERS).status_code == 422

    # Nothing persisted by rejected /api/plans calls.
    if endpoint == "/api/plans":
        assert client.get("/api/me/history", headers=DRIVER1_HEADERS).json()["plans"] == []


@pytest.mark.parametrize(
    "overrides",
    [
        {"rest_target_minutes": 14},
        {"rest_target_minutes": 241},
        {"rest_target_minutes": "sixty"},
        {"advance_minutes": -1},
        {"advance_minutes": 241},
        {"traffic_delay_minutes": -1},
        {"traffic_delay_minutes": 121},
        {"departure_time": "24:00"},
        {"departure_time": "7:00"},
        {"departure_time": "07:60"},
        {"departure_time": "0700"},
        {"service_date": "2026-13-01"},
        {"service_date": "2026/12/19"},
        {"service_date": "2026-02-30"},
        {"arrival_deadline": "25:00"},
        {"arrival_deadline": ""},
        {"parking": {"A": "available", "B": "available"}},
        {"parking": {"A": "available", "B": "available", "C": "maybe"}},
        {"parking": {"A": "available", "B": "available", "C": "available", "D": "full"}},
    ],
)
def test_planner_request_validation_errors(client: TestClient, overrides: dict[str, Any]) -> None:
    res = client.post(
        "/api/planner/recommend", json=make_plan_payload(**overrides), headers=DRIVER1_HEADERS
    )
    assert res.status_code == 422, (overrides, res.text)


def test_missing_required_planner_fields_rejected(client: TestClient) -> None:
    for field in ("departure_time", "rest_target_minutes", "parking"):
        payload = make_plan_payload()
        del payload[field]
        res = client.post("/api/planner/recommend", json=payload, headers=DRIVER1_HEADERS)
        assert res.status_code == 422, field


# ---------------------------------------------------------------------------
# Fleet overview
# ---------------------------------------------------------------------------


def test_fleet_overview_totals_and_no_health_fields(client: TestClient) -> None:
    p1 = _create_plan(client, headers=DRIVER1_HEADERS)
    p2 = _create_plan(client, headers=DRIVER1_HEADERS, departure_time="08:00")
    _create_plan(
        client,
        headers=DRIVER2_HEADERS,
        parking={"A": "available", "B": "uncertain", "C": "full"},
    )
    rest = client.post(
        "/api/rests",
        json=make_rest_payload(
            p2["id"],
            actual_start_time="08:55",
            actual_end_time="09:40",
            parking_feedback="full",
        ),
        headers=DRIVER1_HEADERS,
    )
    assert rest.status_code == 200
    assert p1["id"] != p2["id"]

    res = client.get("/api/fleet/overview", headers=DISPATCHER_HEADERS)
    assert res.status_code == 200
    data = res.json()
    assert data["company"] == {"id": "demo-company", "name": "デモ運輸"}
    assert data["totals"] == {"drivers": 2, "plans": 3, "rests": 1}
    assert [d["id"] for d in data["drivers"]] == ["demo-01", "demo-02"]

    d1, d2 = data["drivers"]
    assert d1["name"] == "ドライバー 01"
    assert d1["plan_count"] == 2 and d1["rest_count"] == 1
    assert set(d1["latest_plan"].keys()) == {
        "id",
        "service_date",
        "selected_stop",
        "stop_name",
        "departure_time",
        "departure_at",
        "rest_start_time",
        "rest_end_time",
        "rest_start_at",
        "rest_end_at",
        "estimated_arrival_time",
        "estimated_arrival_at",
        "created_at",
        "has_rest",
    }
    assert d1["latest_plan"]["service_date"] == "2026-12-19"
    assert d1["latest_plan"]["departure_at"] == "2026-12-19T08:00"
    assert d1["latest_plan"]["rest_start_at"] == "2026-12-19T08:50"
    assert d1["latest_plan"]["rest_end_at"] == "2026-12-19T09:50"
    assert d1["latest_plan"]["estimated_arrival_at"] == "2026-12-19T14:00"
    assert d1["latest_plan"]["id"] == p2["id"]
    assert d1["latest_plan"]["selected_stop"] == "B"
    assert d1["latest_plan"]["departure_time"] == "08:00"
    assert d1["latest_plan"]["rest_start_time"] == "08:50"
    assert d1["latest_plan"]["rest_end_time"] == "09:50"
    assert d1["latest_plan"]["estimated_arrival_time"] == "14:00"
    assert d1["latest_plan"]["has_rest"] is True
    assert set(d1["latest_rest"].keys()) == {
        "service_date",
        "actual_start_time",
        "actual_end_time",
        "actual_start_at",
        "actual_end_at",
        "rest_minutes",
        "parking_feedback",
        "recorded_via",
        "created_at",
    }
    assert d1["latest_rest"]["actual_start_at"] == "2026-12-19T08:55"
    assert d1["latest_rest"]["actual_end_at"] == "2026-12-19T09:40"
    assert d1["latest_rest"]["actual_start_time"] == "08:55"
    assert d1["latest_rest"]["actual_end_time"] == "09:40"
    assert d1["latest_rest"]["rest_minutes"] == 45
    assert d1["latest_rest"]["parking_feedback"] == "full"

    assert d2["name"] == "ドライバー 02"
    assert d2["plan_count"] == 1 and d2["rest_count"] == 0
    assert d2["latest_plan"]["selected_stop"] == "A"
    assert d2["latest_plan"]["has_rest"] is False
    assert d2["latest_rest"] is None

    keys = [key.lower() for key in _all_keys(data)]
    for fragment in FORBIDDEN_KEY_FRAGMENTS:
        assert not any(fragment in key for key in keys), fragment


def test_fleet_overview_empty_state(client: TestClient) -> None:
    data = client.get("/api/fleet/overview", headers=DISPATCHER_HEADERS).json()
    assert data["totals"] == {"drivers": 2, "plans": 0, "rests": 0}
    assert [
        {key: value for key, value in driver.items() if key != "vehicle"}
        for driver in data["drivers"]
    ] == [
        {
            "id": "demo-01",
            "name": "ドライバー 01",
            "plan_count": 0,
            "rest_count": 0,
            "latest_plan": None,
            "latest_rest": None,
        },
        {
            "id": "demo-02",
            "name": "ドライバー 02",
            "plan_count": 0,
            "rest_count": 0,
            "latest_plan": None,
            "latest_rest": None,
        },
    ]
    assert data["drivers"][0]["vehicle"]["id"] == "veh-01"
    assert data["drivers"][0]["vehicle"]["chassis_number"] == "RP2-DEMO-0001"
    assert data["drivers"][0]["vehicle"]["telemetry"]["location_label"] == "海老名SA（下り・デモ）付近"
    assert data["drivers"][1]["vehicle"]["id"] == "veh-02"
    assert data["drivers"][1]["vehicle"]["telemetry"]["rest_detected"]["stop_id"] == "A"


# ---------------------------------------------------------------------------
# Seed data
# ---------------------------------------------------------------------------


def test_seeded_demo02_sample_in_history_and_fleet(seeded_client: TestClient) -> None:
    h2 = seeded_client.get("/api/me/history", headers=DRIVER2_HEADERS)
    assert h2.status_code == 200
    body = h2.json()
    assert body["driver"] == {"id": "demo-02", "name": "ドライバー 02", "company_name": "デモ運輸"}
    assert len(body["plans"]) == 1
    plan = body["plans"][0]
    assert set(plan.keys()) == SAVED_PLAN_KEYS
    assert plan["driver_id"] == "demo-02"
    assert plan["departure_time"] == "07:00"
    assert plan["selected_stop"] == "A"
    assert plan["stop_name"] == "港北PA（下り・デモ）"
    assert plan["stop_minutes_from_start"] == 20
    assert plan["rest_minutes"] == 60
    assert plan["rest_start_time"] == "07:20"
    assert plan["rest_end_time"] == "08:20"
    assert plan["delay_minutes"] == 0
    assert plan["estimated_arrival_time"] == "13:00"
    assert plan["delivery_conflict"] is False
    assert len(plan["reasons"]) >= 2
    record = plan["rest_record"]
    assert set(record.keys()) == REST_RECORD_KEYS
    assert plan["service_date"]
    assert plan["departure_at"] == f"{plan['service_date']}T07:00"
    assert record["service_date"] == plan["service_date"]
    assert record["actual_start_time"] == "07:25"
    assert record["actual_end_time"] == "08:25"
    assert record["actual_start_at"] == f"{plan['service_date']}T07:25"
    assert record["actual_end_at"] == f"{plan['service_date']}T08:25"
    assert record["rest_minutes"] == 60
    assert record["parking_feedback"] == "available"
    assert record["recorded_via"] == "vehicle_sensor"
    assert plan["vehicle"]["id"] == "veh-02"
    assert plan["vehicle"]["chassis_number"] == "RP2-DEMO-0002"
    assert "telemetry" not in plan["vehicle"]

    # demo-01 starts empty.
    h1 = seeded_client.get("/api/me/history", headers=DRIVER1_HEADERS).json()
    assert h1["plans"] == []

    fleet = seeded_client.get("/api/fleet/overview", headers=DISPATCHER_HEADERS).json()
    assert fleet["company"] == {"id": "demo-company", "name": "デモ運輸"}
    assert fleet["totals"] == {"drivers": 2, "plans": 1, "rests": 1}
    d1, d2 = fleet["drivers"]
    assert d1["plan_count"] == 0 and d1["rest_count"] == 0
    assert d1["latest_plan"] is None and d1["latest_rest"] is None
    assert d2["plan_count"] == 1 and d2["rest_count"] == 1
    assert d2["latest_plan"]["has_rest"] is True
    assert d2["latest_plan"]["selected_stop"] == "A"
    assert d2["latest_rest"]["actual_start_time"] == "07:25"
    assert d2["latest_rest"]["actual_end_time"] == "08:25"
    assert d2["latest_rest"]["rest_minutes"] == 60
    assert d2["latest_rest"]["parking_feedback"] == "available"


def test_seed_creates_sample_once_and_is_idempotent(app: Any) -> None:
    factory = app.state.session_factory
    assert seed_database(factory) == {"created_plan": True}
    assert seed_database(factory) == {"created_plan": False}
    assert seed_database(factory) == {"created_plan": False}

    with factory() as session:
        assert session.scalar(select(func.count()).select_from(Company)) == 1
        assert session.scalar(select(func.count()).select_from(Driver)) == 2
        assert session.scalar(select(func.count()).select_from(Vehicle)) == 2
        assert session.scalar(select(func.count()).select_from(Plan)) == 1
        assert session.scalar(select(func.count()).select_from(RestRecord)) == 1


def test_seed_does_not_duplicate_existing_sample(seeded_app: Any) -> None:
    factory = seeded_app.state.session_factory
    assert seed_database(factory) == {"created_plan": False}
    with factory() as session:
        assert session.scalar(select(func.count()).select_from(Company)) == 1
        assert session.scalar(select(func.count()).select_from(Driver)) == 2
        assert session.scalar(select(func.count()).select_from(Vehicle)) == 2
        assert session.scalar(select(func.count()).select_from(Plan)) == 1
        assert session.scalar(select(func.count()).select_from(RestRecord)) == 1


# ---------------------------------------------------------------------------
# Vehicle / chassis linkage
# ---------------------------------------------------------------------------


def test_my_vehicle_returns_chassis_and_operational_telemetry(seeded_client: TestClient) -> None:
    res = seeded_client.get("/api/me/vehicle", headers=DRIVER1_HEADERS)
    assert res.status_code == 200
    data = res.json()
    assert data["id"] == "veh-01"
    assert data["plate_number"] == "品川 100 あ 12-34"
    assert data["chassis_number"] == "RP2-DEMO-0001"
    assert data["vehicle_type"] == "大型ウイングトラック"
    assert data["length_m"] == 8.5
    assert data["height_m"] == 3.4
    assert data["max_payload_kg"] == 10000
    assert data["has_reefer"] is False
    telemetry = data["telemetry"]
    assert telemetry["location_label"] == "海老名SA（下り・デモ）付近"
    assert telemetry["ignition_on"] is False
    assert telemetry["parking_brake"] is True
    assert telemetry["speed_kmh"] == 0
    assert telemetry["parking_observation"] == "available"
    assert telemetry["rest_detected"] == {
        "stop_id": "B",
        "stop_name": "海老名SA（下り・デモ）",
        "start_time": "08:50",
        "end_time": "09:50",
        "parking_feedback": "available",
    }

    keys = [key.lower() for key in _all_keys(data)]
    for fragment in FORBIDDEN_KEY_FRAGMENTS:
        assert not any(fragment in key for key in keys), fragment


def test_my_vehicle_auth_and_role(seeded_client: TestClient) -> None:
    assert seeded_client.get("/api/me/vehicle").status_code == 401
    assert (
        seeded_client.get("/api/me/vehicle", headers=DISPATCHER_HEADERS).status_code == 403
    )


def test_plan_is_linked_to_assigned_vehicle_and_rest_source_is_stored(
    client: TestClient,
) -> None:
    plan = _create_plan(client)
    assert plan["vehicle"]["id"] == "veh-01"
    assert plan["vehicle"]["chassis_number"] == "RP2-DEMO-0001"
    assert plan["vehicle"]["plate_number"] == "品川 100 あ 12-34"

    recorded = client.post(
        "/api/rests",
        json=make_rest_payload(plan["id"], recorded_via="vehicle_sensor"),
        headers=DRIVER1_HEADERS,
    )
    assert recorded.status_code == 200
    assert recorded.json()["rest_record"]["recorded_via"] == "vehicle_sensor"

    history = client.get("/api/me/history", headers=DRIVER1_HEADERS).json()
    assert history["plans"][0]["vehicle"]["id"] == "veh-01"
    assert history["plans"][0]["rest_record"]["recorded_via"] == "vehicle_sensor"


def test_rest_recorded_via_validation(client: TestClient) -> None:
    plan = _create_plan(client)
    res = client.post(
        "/api/rests",
        json=make_rest_payload(plan["id"], recorded_via="satellite"),
        headers=DRIVER1_HEADERS,
    )
    assert res.status_code == 422
