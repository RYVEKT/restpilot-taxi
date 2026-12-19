"""Pure planner tests (no I/O)."""

from __future__ import annotations

from typing import Any

from app.planner import recommend, route_payload
from app.schemas import PlannerRequest
from conftest import make_plan_payload


def run(**overrides: Any) -> dict[str, Any]:
    return recommend(PlannerRequest(**make_plan_payload(**overrides)))


def test_standard_all_available_selects_b_with_reasons() -> None:
    rec = run()

    assert rec["outcome"] == "ok"
    assert rec["selected_stop"] == "B"
    assert rec["stop_name"] == "海老名SA（下り・デモ）"
    assert rec["stop_minutes_from_start"] == 50
    assert rec["rest_minutes"] == 60
    assert rec["departure_time"] == "07:00"
    assert rec["rest_start_time"] == "07:50"
    assert rec["rest_end_time"] == "08:50"
    assert rec["estimated_arrival_time"] == "13:00"
    assert rec["delay_minutes"] == 0
    assert rec["delivery_conflict"] is False

    reasons = rec["reasons"]
    assert 2 <= len(reasons) <= 4
    assert "出発から50分地点で、目標60分の休憩を取れます。" in reasons
    assert "B地点の駐車場は空きが確認できています。" in reasons
    assert "C地点は目標タイミング（出発後60分以内）を過ぎるため対象外です。" in reasons

    assert [a["stop_id"] for a in rec["alternatives"]] == ["A", "B", "C"]
    assert [a["status"] for a in rec["alternatives"]] == ["feasible", "selected", "infeasible"]
    assert [a["stop_name"] for a in rec["alternatives"]] == [
        "港北PA（下り・デモ）",
        "海老名SA（下り・デモ）",
        "足柄SA（下り・デモ）",
    ]
    assert all(a["reason"] for a in rec["alternatives"])
    assert "海老名SA（下り・デモ）" in rec["message"]
    assert "60分" in rec["message"]


def test_b_uncertain_with_a_available_selects_a() -> None:
    rec = run(parking={"A": "available", "B": "uncertain", "C": "available"})

    assert rec["outcome"] == "ok"
    assert rec["selected_stop"] == "A"
    assert rec["stop_minutes_from_start"] == 20
    assert rec["rest_minutes"] == 60
    assert rec["rest_start_time"] == "07:20"
    assert rec["rest_end_time"] == "08:20"
    assert rec["estimated_arrival_time"] == "13:00"
    assert [a["status"] for a in rec["alternatives"]] == ["selected", "infeasible", "infeasible"]
    assert any("B地点" in r and "不確実" in r for r in rec["reasons"])
    assert any("C地点" in r and "過ぎる" in r for r in rec["reasons"])
    assert "A地点の駐車場は空きが確認できています。" in rec["reasons"]


def test_b_full_and_a_full_replans_even_if_c_available() -> None:
    rec = run(parking={"A": "full", "B": "full", "C": "available"})

    assert rec["outcome"] == "replan"
    assert rec["selected_stop"] is None
    assert rec["stop_name"] is None
    assert rec["stop_minutes_from_start"] is None
    assert rec["rest_start_time"] is None
    assert rec["rest_end_time"] is None
    assert rec["rest_minutes"] == 60
    assert rec["estimated_arrival_time"] == "13:00"
    assert [a["status"] for a in rec["alternatives"]] == ["infeasible", "infeasible", "infeasible"]
    c_alt = rec["alternatives"][2]
    assert "過ぎる" in c_alt["reason"]
    assert any("満車" in r for r in rec["reasons"])
    assert 2 <= len(rec["reasons"]) <= 4
    assert "出発時刻を早める" in rec["message"]


def test_target_90_c_full_b_uncertain_selects_a() -> None:
    rec = run(rest_target_minutes=90, parking={"A": "available", "B": "uncertain", "C": "full"})

    assert rec["outcome"] == "ok"
    assert rec["selected_stop"] == "A"
    assert rec["rest_minutes"] == 90
    assert rec["rest_start_time"] == "07:20"
    assert rec["rest_end_time"] == "08:50"
    assert rec["estimated_arrival_time"] == "13:30"
    assert [a["status"] for a in rec["alternatives"]] == ["selected", "infeasible", "infeasible"]
    assert any("B地点" in r and "不確実" in r for r in rec["reasons"])
    assert any("C地点" in r and "満車" in r for r in rec["reasons"])


def test_advance_plus_delay_replans_with_math_reason() -> None:
    rec = run(advance_minutes=30, traffic_delay_minutes=11)

    assert rec["outcome"] == "replan"
    assert rec["selected_stop"] is None
    assert rec["rest_minutes"] == 60
    assert rec["delay_minutes"] == 11
    assert rec["estimated_arrival_time"] == "13:11"
    assert (
        "目標60分 − 早め30分 − 遅れ11分 = 19分以内の到着が必要ですが、"
        "最も近いA地点でも20分かかります。" in rec["reasons"]
    )
    assert 2 <= len(rec["reasons"]) <= 4
    assert all(a["status"] == "infeasible" for a in rec["alternatives"])
    assert "出発時刻を早める" in rec["message"]
    # Replan advice never suggests driving longer to reach a later stop.
    for text in [rec["message"], *rec["reasons"]]:
        assert "長く走る" not in text
        assert "走行時間を延ばす" not in text


def test_ok_with_advance_and_delay_uses_reduced_window() -> None:
    # threshold = 60 - 10 - 11 = 39 -> only A (20) fits; B (50) and C (85) are out.
    rec = run(advance_minutes=10, traffic_delay_minutes=11)

    assert rec["outcome"] == "ok"
    assert rec["selected_stop"] == "A"
    assert rec["rest_start_time"] == "07:20"
    assert rec["rest_end_time"] == "08:20"
    assert rec["estimated_arrival_time"] == "13:11"
    assert any("目標60分 − 早め10分 − 遅れ11分 = 39分以内" in r for r in rec["reasons"])
    assert any("B地点は目標タイミング（出発後39分以内）を過ぎる" in r for r in rec["reasons"])


def test_threshold_boundaries_are_inclusive() -> None:
    # threshold == 50: B is feasible and preferred over A.
    at_boundary = run(advance_minutes=10)
    assert at_boundary["outcome"] == "ok"
    assert at_boundary["selected_stop"] == "B"

    # threshold == 49: B is out, A is selected.
    below_boundary = run(advance_minutes=11)
    assert below_boundary["outcome"] == "ok"
    assert below_boundary["selected_stop"] == "A"

    # threshold == 85 with everything available: C is selected.
    wide = run(rest_target_minutes=90)
    assert wide["selected_stop"] == "C"
    assert wide["rest_start_time"] == "08:25"
    assert wide["rest_end_time"] == "09:55"
    assert wide["estimated_arrival_time"] == "13:30"
    assert [a["status"] for a in wide["alternatives"]] == ["feasible", "feasible", "selected"]
    assert 2 <= len(wide["reasons"]) <= 4


def test_delivery_conflict_sets_flag_and_keeps_selection() -> None:
    conflict = run(arrival_deadline="10:00")

    assert conflict["estimated_arrival_time"] == "13:00"
    assert conflict["delivery_conflict"] is True
    assert conflict["outcome"] == "ok"
    assert conflict["selected_stop"] == "B"
    assert conflict["rest_minutes"] == 60
    assert conflict["rest_start_time"] == "07:50"
    assert conflict["rest_end_time"] == "08:50"
    assert [a["status"] for a in conflict["alternatives"]] == ["feasible", "selected", "infeasible"]
    assert any("納品期限 10:00" in r and "出発時刻を早める" in r for r in conflict["reasons"])
    assert "出発時刻を早めてください" in conflict["message"]

    # Arrival exactly at the deadline is not a conflict.
    on_time = run(arrival_deadline="13:00")
    assert on_time["delivery_conflict"] is False
    assert not any("納品期限" in r for r in on_time["reasons"])

    later = run(arrival_deadline="14:00")
    assert later["delivery_conflict"] is False


def test_clock_math_wraps_past_midnight() -> None:
    rec = run(departure_time="23:30")

    assert rec["service_date"] == "2026-12-19"
    assert rec["departure_at"] == "2026-12-19T23:30"
    assert rec["selected_stop"] == "B"
    assert rec["rest_start_time"] == "00:20"
    assert rec["rest_end_time"] == "01:20"
    assert rec["rest_start_at"] == "2026-12-20T00:20"
    assert rec["rest_end_at"] == "2026-12-20T01:20"
    assert rec["estimated_arrival_time"] == "05:30"
    assert rec["estimated_arrival_at"] == "2026-12-20T05:30"
    assert rec["delivery_conflict"] is False

    # A deadline earlier than departure is resolved to the next day.
    conflict = run(departure_time="23:30", arrival_deadline="02:00")
    assert conflict["arrival_deadline_at"] == "2026-12-20T02:00"
    assert conflict["delivery_conflict"] is True

    on_time = run(departure_time="23:30", arrival_deadline="05:30")
    assert on_time["arrival_deadline_at"] == "2026-12-20T05:30"
    assert on_time["delivery_conflict"] is False

    # 18:00 departure + 1:00 deadline -> next day 01:00; arrival 00:00 is on time.
    evening = run(departure_time="18:00", arrival_deadline="01:00")
    assert evening["estimated_arrival_at"] == "2026-12-20T00:00"
    assert evening["arrival_deadline_at"] == "2026-12-20T01:00"
    assert evening["delivery_conflict"] is False

    # 22:30 + 30 delay, threshold = 30 -> A; arrival = 22:30 + 140 + 30 + 60 = 26:20 -> 05:00.
    delayed = run(departure_time="22:30", traffic_delay_minutes=30)
    assert delayed["selected_stop"] == "A"
    assert delayed["rest_start_time"] == "22:50"
    assert delayed["rest_end_time"] == "23:50"
    assert delayed["estimated_arrival_time"] == "05:00"
    assert delayed["rest_start_at"] == "2026-12-19T22:50"
    assert delayed["rest_end_at"] == "2026-12-19T23:50"
    assert delayed["estimated_arrival_at"] == "2026-12-20T05:00"


def test_service_date_rolls_over_year_boundary() -> None:
    rec = run(service_date="2026-12-31", departure_time="23:30")

    assert rec["service_date"] == "2026-12-31"
    assert rec["departure_at"] == "2026-12-31T23:30"
    assert rec["rest_start_at"] == "2027-01-01T00:20"
    assert rec["rest_end_at"] == "2027-01-01T01:20"
    assert rec["estimated_arrival_at"] == "2027-01-01T05:30"


def test_compliance_block_flags_selected_stop() -> None:
    # Default all-available: B (50 min in) -> 250 min after the rest.
    default = run()
    assert default["compliance"]["status"] == "exception_required"
    assert default["compliance"]["continuous_driving_minutes"] == 250
    assert default["compliance"]["rest_minutes"] == 60
    assert default["compliance"]["rest_meets_minimum"] is True
    assert default["compliance"]["max_continuous_driving_minutes"] == 240
    assert default["compliance"]["exception_max_continuous_driving_minutes"] == 270
    assert "4時間" in default["compliance"]["note"]
    assert "4時間" in default["message"]

    # C (85 min in) -> 215 min after the rest, compliant.
    c_selected = run(rest_target_minutes=90)
    assert c_selected["selected_stop"] == "C"
    assert c_selected["compliance"]["status"] == "compliant"
    assert c_selected["compliance"]["continuous_driving_minutes"] == 215
    assert "4時間" not in c_selected["message"]

    # A (20 min in) -> 280 min after the rest, over the 4h30 exception.
    a_selected = run(parking={"A": "available", "B": "uncertain", "C": "full"})
    assert a_selected["selected_stop"] == "A"
    assert a_selected["compliance"]["status"] == "violation"
    assert a_selected["compliance"]["continuous_driving_minutes"] == 280

    # 20-minute rest is below the 30-minute minimum.
    short_rest = run(rest_target_minutes=20)
    assert short_rest["selected_stop"] == "A"
    assert short_rest["compliance"]["rest_minutes"] == 20
    assert short_rest["compliance"]["rest_meets_minimum"] is False
    assert short_rest["compliance"]["status"] == "violation"

    # Replan has no selected rest and therefore no compliance verdict.
    replan = run(advance_minutes=30, traffic_delay_minutes=11)
    assert replan["outcome"] == "replan"
    assert replan["compliance"] is None


def test_rest_target_is_never_shortened_or_extended() -> None:
    for target in (15, 60, 120, 240):
        rec = run(rest_target_minutes=target)
        assert rec["rest_minutes"] == target
    replan = run(rest_target_minutes=240, advance_minutes=240)
    assert replan["outcome"] == "replan"
    assert replan["rest_minutes"] == 240


def test_planner_is_deterministic() -> None:
    first = run(arrival_deadline="10:00", parking={"A": "available", "B": "uncertain", "C": "full"})
    second = run(arrival_deadline="10:00", parking={"A": "available", "B": "uncertain", "C": "full"})
    assert first == second


def test_route_payload() -> None:
    assert route_payload() == {
        "from": "東京（デモ出発地）",
        "to": "岐阜羽島IC（デモ目的地）",
        "total_free_flow_minutes": 300,
        "stops": [
            {"id": "A", "name": "港北PA（下り・デモ）", "minutes_from_start": 20},
            {"id": "B", "name": "海老名SA（下り・デモ）", "minutes_from_start": 50},
            {"id": "C", "name": "足柄SA（下り・デモ）", "minutes_from_start": 85},
        ],
    }
