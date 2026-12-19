"""Traffic provider tests: mock behaviour and TomTom fail-closed behaviour."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Callable

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.traffic import (
    MOCK_NOTE,
    TOMTOM_WAYPOINTS,
    MockTrafficProvider,
    TomTomTrafficProvider,
    TrafficError,
    build_traffic_provider,
)

ETA_KEYS = {
    "provider",
    "is_mock",
    "free_flow_minutes",
    "traffic_minutes",
    "delay_minutes",
    "captured_at",
    "note",
}


def _assert_utc_iso(value: str) -> None:
    assert value.endswith("Z")
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    assert parsed.tzinfo is not None
    assert parsed.utcoffset().total_seconds() == 0


def _tomtom_handler(
    *,
    traffic_seconds: float = 9060,
    free_flow_seconds: float = 8400,
    status_code: int = 200,
    timeout: bool = False,
    bad_payload: bool = False,
    invalid_json: bool = False,
    captured: list[httpx.Request] | None = None,
) -> Callable[[httpx.Request], httpx.Response]:
    def handler(request: httpx.Request) -> httpx.Response:
        if captured is not None:
            captured.append(request)
        if timeout:
            raise httpx.ConnectTimeout("timed out", request=request)
        if status_code != 200:
            return httpx.Response(status_code, json={"error": "upstream failure"})
        if invalid_json:
            return httpx.Response(
                200, content=b"not-json", headers={"content-type": "application/json"}
            )
        if bad_payload:
            return httpx.Response(200, json={"routes": []})
        is_traffic = request.url.params.get("traffic") == "true"
        seconds = traffic_seconds if is_traffic else free_flow_seconds
        return httpx.Response(
            200,
            json={
                "routes": [
                    {"summary": {"lengthInMeters": 180000, "travelTimeInSeconds": seconds}}
                ]
            },
        )

    return handler


# ---------------------------------------------------------------------------
# Mock provider
# ---------------------------------------------------------------------------


def test_mock_eta_endpoint_default(client: TestClient) -> None:
    res = client.get("/api/traffic/eta")  # no auth header required
    assert res.status_code == 200
    data = res.json()
    assert set(data.keys()) == ETA_KEYS
    assert data["provider"] == "mock"
    assert data["is_mock"] is True
    assert data["free_flow_minutes"] == 300
    assert data["traffic_minutes"] == 300
    assert data["delay_minutes"] == 0
    assert data["note"] == MOCK_NOTE
    assert "合成" in data["note"]
    _assert_utc_iso(data["captured_at"])


@pytest.mark.parametrize(
    "scenario,expected_delay",
    [(11, 11), (0, 0), (60, 60), (61, 60), (999, 60), (-1, 0), (-999, 0)],
)
def test_mock_eta_respects_and_clamps_scenario_delay(
    client: TestClient, scenario: int, expected_delay: int
) -> None:
    res = client.get("/api/traffic/eta", params={"scenario_delay": scenario})
    assert res.status_code == 200
    data = res.json()
    assert data["provider"] == "mock"
    assert data["is_mock"] is True
    assert data["free_flow_minutes"] == 300
    assert data["delay_minutes"] == expected_delay
    assert data["traffic_minutes"] == 300 + expected_delay
    assert data["note"] == MOCK_NOTE


def test_mock_eta_example_11_minutes(client: TestClient) -> None:
    data = client.get("/api/traffic/eta?scenario_delay=11").json()
    assert data["provider"] == "mock"
    assert data["is_mock"] is True
    assert data["free_flow_minutes"] == 300
    assert data["traffic_minutes"] == 311
    assert data["delay_minutes"] == 11
    assert data["note"] == "開発用の合成渋滞データです"


@pytest.mark.parametrize("raw", ["abc", "1.5", ""])
def test_mock_eta_invalid_scenario_delay_returns_422(client: TestClient, raw: str) -> None:
    res = client.get(f"/api/traffic/eta?scenario_delay={raw}")
    assert res.status_code == 422


def test_mock_provider_direct() -> None:
    provider = MockTrafficProvider()
    eta = provider.get_eta(scenario_delay=25)
    assert eta["provider"] == "mock"
    assert eta["is_mock"] is True
    assert eta["delay_minutes"] == 25
    assert eta["traffic_minutes"] == 325
    _assert_utc_iso(eta["captured_at"])


# ---------------------------------------------------------------------------
# TomTom provider
# ---------------------------------------------------------------------------


def test_tomtom_without_key_returns_503_and_never_falls_back(app_factory: Any) -> None:
    application = app_factory(TomTomTrafficProvider(api_key=None))
    with TestClient(application) as tc:
        assert tc.get("/health").json()["traffic_provider"] == "tomtom"
        res = tc.get("/api/traffic/eta", params={"scenario_delay": 11})
        assert res.status_code == 503
        body = res.json()
        assert set(body.keys()) == {"detail"}
        assert "TOMTOM_API_KEY" in body["detail"]
        assert "is_mock" not in body
        assert "合成" not in body["detail"]


def test_tomtom_provider_without_key_raises_traffic_error() -> None:
    with pytest.raises(TrafficError):
        TomTomTrafficProvider(None).get_eta()
    with pytest.raises(TrafficError):
        TomTomTrafficProvider("   ").get_eta()


def test_env_selects_tomtom_without_key_and_fails_closed(
    db_url: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("TRAFFIC_PROVIDER", "tomtom")
    monkeypatch.delenv("TOMTOM_API_KEY", raising=False)
    application = create_app(database_url=db_url)
    try:
        with TestClient(application) as tc:
            assert tc.get("/health").json() == {
                "status": "ok",
                "app": "restpilot-api",
                "traffic_provider": "tomtom",
            }
            res = tc.get("/api/traffic/eta")
            assert res.status_code == 503
            assert "TOMTOM_API_KEY" in res.json()["detail"]
    finally:
        application.state.engine.dispose()


def test_tomtom_with_mocked_transport_returns_live_eta(app_factory: Any) -> None:
    captured: list[httpx.Request] = []
    transport = httpx.MockTransport(
        _tomtom_handler(traffic_seconds=9060, free_flow_seconds=8400, captured=captured)
    )
    provider = TomTomTrafficProvider("test-key", transport=transport)
    application = app_factory(provider)

    with TestClient(application) as tc:
        assert tc.get("/health").json()["traffic_provider"] == "tomtom"
        # scenario_delay is ignored by TomTom.
        res = tc.get("/api/traffic/eta", params={"scenario_delay": 55})
        assert res.status_code == 200
        data = res.json()
        assert set(data.keys()) == ETA_KEYS
        assert data["provider"] == "tomtom"
        assert data["is_mock"] is False
        assert data["free_flow_minutes"] == 140
        assert data["traffic_minutes"] == 151
        assert data["delay_minutes"] == 11
        assert "TomTom" in data["note"]
        assert "合成" not in data["note"]
        _assert_utc_iso(data["captured_at"])

    assert len(captured) == 2
    assert sorted(request.url.params["traffic"] for request in captured) == ["false", "true"]

    expected_locations = ":".join(f"{lat:.4f},{lon:.4f}" for lat, lon in TOMTOM_WAYPOINTS)
    assert expected_locations == (
        "35.6812,139.7671:35.4449,139.3685:35.3160,139.0000:35.1610,138.6300:34.9756,138.3828"
    )
    for request in captured:
        assert request.url.host == "api.tomtom.com"
        assert request.url.path == f"/routing/1/calculateRoute/{expected_locations}/json"
        assert request.url.params["key"] == "test-key"
        assert request.url.params["traffic"] in ("true", "false")


def test_tomtom_rounding_and_non_negative_delay() -> None:
    # 5000s traffic / 4200s free-flow: delay = round(800/60) = 13.
    slower = TomTomTrafficProvider(
        "test-key",
        transport=httpx.MockTransport(
            _tomtom_handler(traffic_seconds=5000, free_flow_seconds=4200)
        ),
    )
    eta = slower.get_eta()
    assert eta["provider"] == "tomtom"
    assert eta["is_mock"] is False
    assert eta["traffic_minutes"] == 83  # round(83.33)
    assert eta["free_flow_minutes"] == 70
    assert eta["delay_minutes"] == 13  # round(13.33)

    # Free-flow slower than live traffic (e.g. odd live data): delay is clamped at 0.
    faster = TomTomTrafficProvider(
        "test-key",
        transport=httpx.MockTransport(
            _tomtom_handler(traffic_seconds=4000, free_flow_seconds=4300)
        ),
    )
    eta2 = faster.get_eta()
    assert eta2["delay_minutes"] == 0
    assert eta2["traffic_minutes"] == 67  # round(66.67)
    assert eta2["free_flow_minutes"] == 72  # round(71.67)


@pytest.mark.parametrize(
    "handler_kwargs,detail_fragment",
    [
        ({"status_code": 500}, "HTTP 500"),
        ({"status_code": 429}, "HTTP 429"),
        ({"timeout": True}, "タイムアウト"),
        ({"bad_payload": True}, "所要時間"),
        ({"invalid_json": True}, "解析"),
    ],
)
def test_tomtom_upstream_errors_return_503_without_fallback(
    app_factory: Any, handler_kwargs: dict[str, Any], detail_fragment: str
) -> None:
    captured: list[httpx.Request] = []
    transport = httpx.MockTransport(_tomtom_handler(captured=captured, **handler_kwargs))
    provider = TomTomTrafficProvider("test-key", transport=transport)
    application = app_factory(provider)

    with TestClient(application) as tc:
        res = tc.get("/api/traffic/eta")
        assert res.status_code == 503
        body = res.json()
        assert set(body.keys()) == {"detail"}
        assert detail_fragment in body["detail"]
        assert "mock" not in body["detail"].lower()
        assert "合成" not in body["detail"]
        assert "is_mock" not in body

    # It failed closed after the first failed call and never requested mock data.
    assert len(captured) == 1


def test_build_traffic_provider_and_invalid_env(monkeypatch: pytest.MonkeyPatch) -> None:
    assert isinstance(build_traffic_provider("mock"), MockTrafficProvider)
    assert isinstance(build_traffic_provider("tomtom", tomtom_api_key="k"), TomTomTrafficProvider)
    with pytest.raises(ValueError):
        build_traffic_provider("unknown")

    monkeypatch.setenv("TRAFFIC_PROVIDER", "unknown")
    with pytest.raises(ValueError):
        Settings.from_env()
