"""Traffic ETA providers.

The TomTom provider fails CLOSED: a missing API key or any upstream problem
raises TrafficError (mapped to HTTP 503 by the API). It never falls back to
the mock provider.
"""

from __future__ import annotations

from typing import Any, Protocol

import httpx

from .planner import TOTAL_FREE_FLOW_MINUTES
from .timeutils import utc_now_iso

TOMTOM_ROUTE_URL = "https://api.tomtom.com/routing/1/calculateRoute/{locations}/json"
TOMTOM_TIMEOUT_SECONDS = 10.0

# Synthetic corridor waypoints: origin, A, B, C, destination.
TOMTOM_WAYPOINTS: tuple[tuple[float, float], ...] = (
    (35.6812, 139.7671),
    (35.4449, 139.3685),
    (35.3160, 139.0000),
    (35.1610, 138.6300),
    (34.9756, 138.3828),
)

MOCK_NOTE = "開発用の合成渋滞データです"
TOMTOM_NOTE = "TomTom のリアルタイム交通データに基づく推定値です"


class TrafficError(Exception):
    """Live traffic data is unavailable; callers must not substitute mock data."""


class TrafficProvider(Protocol):
    name: str

    def get_eta(self, scenario_delay: int = 0) -> dict[str, Any]: ...


class MockTrafficProvider:
    """Deterministic synthetic provider for development and tests."""

    name = "mock"

    def get_eta(self, scenario_delay: int = 0) -> dict[str, Any]:
        try:
            raw_delay = int(scenario_delay)
        except (TypeError, ValueError):
            raw_delay = 0
        delay = max(0, min(60, raw_delay))
        return {
            "provider": "mock",
            "is_mock": True,
            "free_flow_minutes": TOTAL_FREE_FLOW_MINUTES,
            "traffic_minutes": TOTAL_FREE_FLOW_MINUTES + delay,
            "delay_minutes": delay,
            "captured_at": utc_now_iso(),
            "note": MOCK_NOTE,
        }


class TomTomTrafficProvider:
    """TomTom Routing API v1 provider (live traffic vs free-flow)."""

    name = "tomtom"

    def __init__(
        self,
        api_key: str | None,
        *,
        transport: httpx.BaseTransport | None = None,
        timeout: float = TOMTOM_TIMEOUT_SECONDS,
    ) -> None:
        self._api_key = (api_key or "").strip()
        self._transport = transport
        self._timeout = timeout

    def _fetch_travel_seconds(self, client: httpx.Client, *, traffic: bool) -> float:
        locations = ":".join(f"{lat:.4f},{lon:.4f}" for lat, lon in TOMTOM_WAYPOINTS)
        url = TOMTOM_ROUTE_URL.format(locations=locations)
        params = {
            "key": self._api_key,
            "traffic": "true" if traffic else "false",
            "travelMode": "car",
            "routeType": "fastest",
        }
        try:
            response = client.get(url, params=params, timeout=self._timeout)
            response.raise_for_status()
            payload = response.json()
        except httpx.TimeoutException as exc:
            raise TrafficError("TomTom の交通情報取得がタイムアウトしました。時間をおいて再度お試しください。") from exc
        except httpx.HTTPStatusError as exc:
            raise TrafficError(
                f"TomTom の交通情報取得に失敗しました（HTTP {exc.response.status_code}）。"
            ) from exc
        except httpx.HTTPError as exc:
            raise TrafficError("TomTom の交通情報取得に失敗しました（通信エラー）。") from exc
        except ValueError as exc:
            raise TrafficError("TomTom の応答を解析できませんでした。") from exc
        except Exception as exc:  # fail closed on anything unexpected
            raise TrafficError("TomTom の交通情報取得に失敗しました。") from exc

        try:
            seconds = payload["routes"][0]["summary"]["travelTimeInSeconds"]
            if isinstance(seconds, bool) or not isinstance(seconds, (int, float)):
                raise TypeError("travelTimeInSeconds is not numeric")
            return float(seconds)
        except (KeyError, IndexError, TypeError) as exc:
            raise TrafficError("TomTom の応答に所要時間が含まれていませんでした。") from exc

    def get_eta(self, scenario_delay: int = 0) -> dict[str, Any]:
        # scenario_delay is intentionally ignored: TomTom always uses live data.
        if not self._api_key:
            raise TrafficError("TomTom の API キーが設定されていません（環境変数 TOMTOM_API_KEY）。")

        client = httpx.Client(transport=self._transport, timeout=self._timeout)
        try:
            traffic_seconds = self._fetch_travel_seconds(client, traffic=True)
            free_flow_seconds = self._fetch_travel_seconds(client, traffic=False)
        finally:
            client.close()

        return {
            "provider": "tomtom",
            "is_mock": False,
            "free_flow_minutes": round(free_flow_seconds / 60),
            "traffic_minutes": round(traffic_seconds / 60),
            "delay_minutes": max(0, round((traffic_seconds - free_flow_seconds) / 60)),
            "captured_at": utc_now_iso(),
            "note": TOMTOM_NOTE,
        }


def build_traffic_provider(
    name: str,
    *,
    tomtom_api_key: str | None = None,
    transport: httpx.BaseTransport | None = None,
) -> TrafficProvider:
    normalized = (name or "mock").strip().lower()
    if normalized == "mock":
        return MockTrafficProvider()
    if normalized == "tomtom":
        return TomTomTrafficProvider(tomtom_api_key, transport=transport)
    raise ValueError(f"未対応の交通プロバイダーです: {name!r}")
