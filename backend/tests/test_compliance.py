"""Boundary tests for the continuous-driving rule of the 改善基準告示."""

from __future__ import annotations

import pytest

from app.compliance import (
    EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES,
    MAX_CONTINUOUS_DRIVING_MINUTES,
    MINIMUM_BREAK_TOTAL_MINUTES,
    evaluate_continuous_driving,
)


def test_rule_constants_match_primary_sources() -> None:
    assert MAX_CONTINUOUS_DRIVING_MINUTES == 240
    assert EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES == 270
    assert MINIMUM_BREAK_TOTAL_MINUTES == 30


@pytest.mark.parametrize(
    ("first_leg", "second_leg", "rest", "expected_status", "expected_rest_ok"),
    [
        # 4h boundary: exactly 240 is compliant; 241 enters the SA/PA exception.
        (240, 120, 30, "compliant", True),
        (241, 120, 30, "exception_required", True),
        (270, 120, 30, "exception_required", True),
        # 271 exceeds even the one-off 4h30 exception.
        (271, 120, 30, "violation", True),
        # Break under 30 minutes never resets the continuous-driving clock.
        (240, 120, 29, "violation", False),
        (250, 120, 29, "violation", False),
        (10, 10, 29, "violation", False),
        # Exactly 30 minutes satisfies the total break requirement.
        (240, 120, 30, "compliant", True),
    ],
)
def test_continuous_driving_boundaries(
    first_leg: int,
    second_leg: int,
    rest: int,
    expected_status: str,
    expected_rest_ok: bool,
) -> None:
    result = evaluate_continuous_driving(
        first_leg_minutes=first_leg,
        second_leg_minutes=second_leg,
        rest_minutes=rest,
    )
    assert result.continuous_driving_minutes == max(first_leg, second_leg)
    assert result.rest_meets_minimum is expected_rest_ok
    assert result.status == expected_status
    assert result.note


def test_note_distinguishes_compliant_exception_and_violation() -> None:
    compliant = evaluate_continuous_driving(
        first_leg_minutes=85, second_leg_minutes=215, rest_minutes=60
    )
    assert "4時間以内" in compliant.note

    exception = evaluate_continuous_driving(
        first_leg_minutes=50, second_leg_minutes=250, rest_minutes=60
    )
    assert "4時間を超えます" in exception.note
    assert "1回限り" in exception.note
    assert "あらかじめ計画の前提にはできません" in exception.note

    violation = evaluate_continuous_driving(
        first_leg_minutes=20, second_leg_minutes=280, rest_minutes=60
    )
    assert "4時間30分" in violation.note
    assert "も超えます" in violation.note

    short_break = evaluate_continuous_driving(
        first_leg_minutes=20, second_leg_minutes=20, rest_minutes=20
    )
    assert "30分" in short_break.note


def test_negative_values_are_rejected() -> None:
    with pytest.raises(ValueError):
        evaluate_continuous_driving(first_leg_minutes=-1, second_leg_minutes=10, rest_minutes=30)
    with pytest.raises(ValueError):
        evaluate_continuous_driving(first_leg_minutes=10, second_leg_minutes=-1, rest_minutes=30)
    with pytest.raises(ValueError):
        evaluate_continuous_driving(first_leg_minutes=10, second_leg_minutes=10, rest_minutes=-1)
