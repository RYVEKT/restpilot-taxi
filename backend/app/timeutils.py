"""Small local-clock, service-date and UTC timestamp helpers.

RestPilot works with *local* wall-clock times. A plan has a service date
(運行日, ``YYYY-MM-DD``) plus absolute local timestamps
(``YYYY-MM-DDTHH:MM``). There is deliberately no timezone handling yet: the
demo assumes one Japanese local timezone.
"""

from __future__ import annotations

import re
from datetime import date, datetime, time, timedelta, timezone

HHMM_PATTERN = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
SERVICE_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
LOCAL_DATETIME_FORMAT = "%Y-%m-%dT%H:%M"
MINUTES_PER_DAY = 24 * 60


def parse_hhmm(value: str) -> int:
    """Parse a strict local 'HH:MM' string into minutes since midnight."""
    if not isinstance(value, str) or not HHMM_PATTERN.fullmatch(value):
        raise ValueError("時刻は HH:MM 形式（00:00〜23:59）で指定してください。")
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)


def format_hhmm(total_minutes: int) -> str:
    """Format minutes since midnight as 'HH:MM', wrapping past midnight."""
    wrapped = total_minutes % MINUTES_PER_DAY
    return f"{wrapped // 60:02d}:{wrapped % 60:02d}"


def parse_service_date(value: str) -> date:
    """Parse a strict 'YYYY-MM-DD' service date (運行日)."""
    if not isinstance(value, str) or not SERVICE_DATE_PATTERN.fullmatch(value):
        raise ValueError("運行日は YYYY-MM-DD 形式で指定してください。")
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise ValueError("運行日は実在する日付（YYYY-MM-DD）で指定してください。") from exc


def combine_local(service_date: date, hhmm: str, day_offset: int = 0) -> datetime:
    """Combine a service date and 'HH:MM' into an absolute local datetime."""
    minutes = parse_hhmm(hhmm)
    return datetime.combine(
        service_date + timedelta(days=day_offset),
        time(hour=minutes // 60, minute=minutes % 60),
    )


def format_local_datetime(value: datetime) -> str:
    """Format an absolute local datetime as 'YYYY-MM-DDTHH:MM'."""
    return value.strftime(LOCAL_DATETIME_FORMAT)


def parse_local_datetime(value: str) -> datetime:
    """Parse an absolute local datetime written as 'YYYY-MM-DDTHH:MM'."""
    try:
        return datetime.strptime(value, LOCAL_DATETIME_FORMAT)
    except (TypeError, ValueError) as exc:
        raise ValueError(
            "日時は YYYY-MM-DDTHH:MM 形式（ローカル時刻）で指定してください。"
        ) from exc


def utc_now_iso() -> str:
    """Current UTC time as an ISO8601 string with a trailing 'Z'."""
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
