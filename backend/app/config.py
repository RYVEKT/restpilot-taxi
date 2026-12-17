"""Application settings loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass

DEFAULT_DATABASE_URL = "sqlite:///./restpilot.db"
DEFAULT_TRAFFIC_PROVIDER = "mock"
DEFAULT_CORS_ORIGINS = "*"

VALID_TRAFFIC_PROVIDERS = ("mock", "tomtom")


def _parse_cors_origins(raw: str | None) -> list[str]:
    if raw is None or not raw.strip():
        return [DEFAULT_CORS_ORIGINS]
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or [DEFAULT_CORS_ORIGINS]


@dataclass(frozen=True)
class Settings:
    database_url: str = DEFAULT_DATABASE_URL
    traffic_provider: str = DEFAULT_TRAFFIC_PROVIDER
    tomtom_api_key: str | None = None
    cors_origins: tuple[str, ...] = (DEFAULT_CORS_ORIGINS,)

    @classmethod
    def from_env(cls) -> "Settings":
        database_url = (os.environ.get("DATABASE_URL") or "").strip() or DEFAULT_DATABASE_URL
        provider = (os.environ.get("TRAFFIC_PROVIDER") or "").strip().lower() or DEFAULT_TRAFFIC_PROVIDER
        if provider not in VALID_TRAFFIC_PROVIDERS:
            raise ValueError(
                f"TRAFFIC_PROVIDER は {', '.join(VALID_TRAFFIC_PROVIDERS)} のいずれかを指定してください: {provider!r}"
            )
        api_key = (os.environ.get("TOMTOM_API_KEY") or "").strip() or None
        cors_origins = tuple(_parse_cors_origins(os.environ.get("RESTPILOT_CORS_ORIGINS")))
        return cls(
            database_url=database_url,
            traffic_provider=provider,
            tomtom_api_key=api_key,
            cors_origins=cors_origins,
        )
