"""Small local-clock and UTC timestamp helpers (no timezone-aware scheduling)."""

from __future__ import annotations

import re
from datetime import datetime, timezone

HHMM_PATTERN = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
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


def utc_now_iso() -> str:
    """Current UTC time as an ISO8601 string with a trailing 'Z'."""
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
