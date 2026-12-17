"""Pure rule-based rest-stop planner.

No I/O, no randomness, deterministic: the same request always produces the
same recommendation. The planner never shortens or extends the requested rest
target; when no stop satisfies the rules it returns outcome="replan".
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from .schemas import PlannerRequest
from .timeutils import MINUTES_PER_DAY, format_hhmm, parse_hhmm

ROUTE_FROM = "東京（デモ出発地）"
ROUTE_TO = "静岡（デモ目的地）"
TOTAL_FREE_FLOW_MINUTES = 140


@dataclass(frozen=True)
class Stop:
    id: str
    name: str
    minutes_from_start: int


STOPS: tuple[Stop, ...] = (
    Stop("A", "A地点（デモ）", 20),
    Stop("B", "B地点（デモ）", 50),
    Stop("C", "C地点（デモ）", 85),
)
STOPS_BY_ID: dict[str, Stop] = {stop.id: stop for stop in STOPS}

PARKING_LABELS: dict[str, str] = {
    "available": "空きあり",
    "uncertain": "空きが不確実",
    "full": "満車",
}

REPLAN_ADVICE = "目標の休憩時間は自動で延長しません。出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。"


def route_payload() -> dict[str, Any]:
    """Static description of the synthetic demo corridor."""
    return {
        "from": ROUTE_FROM,
        "to": ROUTE_TO,
        "total_free_flow_minutes": TOTAL_FREE_FLOW_MINUTES,
        "stops": [
            {"id": stop.id, "name": stop.name, "minutes_from_start": stop.minutes_from_start}
            for stop in STOPS
        ],
    }


def _non_selected_reason(stop: Stop, check: dict[str, Any], selected: Stop, threshold: int) -> str:
    """Explain why a stop was not chosen when another stop was selected."""
    if check["feasible"]:
        return f"{stop.id}地点も条件は満たしますが、より出発から時間が経つ{selected.id}地点を優先しました。"
    if not check["within"]:
        return f"{stop.id}地点は目標タイミング（出発後{threshold}分以内）を過ぎるため対象外です。"
    if check["parking"] == "full":
        return f"{stop.id}地点は目標タイミング（出発後{threshold}分）以内ですが、駐車場が満車のため対象外です。"
    return f"{stop.id}地点は目標タイミング（出発後{threshold}分）以内ですが、駐車場の空きが不確実なため対象外です。"


def _infeasible_alternative_reason(stop: Stop, check: dict[str, Any], threshold: int) -> str:
    parking_label = PARKING_LABELS[check["parking"]]
    if not check["within"] and check["parking"] != "available":
        return f"目標タイミング（出発後{threshold}分以内）を過ぎ、駐車場も{parking_label}のため対象外です。"
    if not check["within"]:
        return f"目標タイミング（出発後{threshold}分以内）を過ぎるため対象外です。"
    if check["parking"] == "full":
        return "目標タイミング内ですが、駐車場が満車のため対象外です。"
    return "目標タイミング内ですが、駐車場の空きが不確実なため対象外です。"


def recommend(request: PlannerRequest) -> dict[str, Any]:
    """Compute a rest-stop recommendation for the synthetic corridor."""
    departure = parse_hhmm(request.departure_time)
    target = request.rest_target_minutes
    advance = request.advance_minutes
    delay = request.traffic_delay_minutes
    threshold = target - advance - delay
    deadline = parse_hhmm(request.arrival_deadline) if request.arrival_deadline is not None else None

    checks: dict[str, dict[str, Any]] = {}
    for stop in STOPS:
        parking_status = getattr(request.parking, stop.id)
        within = stop.minutes_from_start <= threshold
        checks[stop.id] = {
            "within": within,
            "parking": parking_status,
            "feasible": within and parking_status == "available",
        }

    feasible_stops = [stop for stop in STOPS if checks[stop.id]["feasible"]]
    # Latest feasible stop along the corridor (largest minutes_from_start).
    selected: Stop | None = (
        max(feasible_stops, key=lambda stop: stop.minutes_from_start) if feasible_stops else None
    )
    outcome = "ok" if selected is not None else "replan"

    arrival_abs = departure + TOTAL_FREE_FLOW_MINUTES + delay + target
    estimated_arrival_time = format_hhmm(arrival_abs)
    delivery_conflict = deadline is not None and (arrival_abs % MINUTES_PER_DAY) > deadline

    if selected is not None:
        rest_start_abs = departure + selected.minutes_from_start
        rest_start_time: str | None = format_hhmm(rest_start_abs)
        rest_end_time: str | None = format_hhmm(rest_start_abs + target)
    else:
        rest_start_time = None
        rest_end_time = None

    reasons: list[str] = []
    if selected is not None:
        if advance > 0 or delay > 0:
            reasons.append(
                f"出発から{selected.minutes_from_start}分地点で、目標{target}分の休憩を取れます"
                f"（目標{target}分 − 早め{advance}分 − 遅れ{delay}分 = {threshold}分以内）。"
            )
        else:
            reasons.append(f"出発から{selected.minutes_from_start}分地点で、目標{target}分の休憩を取れます。")
        reasons.append(f"{selected.id}地点の駐車場は空きが確認できています。")
        for stop in STOPS:
            if stop.id == selected.id:
                continue
            reasons.append(_non_selected_reason(stop, checks[stop.id], selected, threshold))
    else:
        nearest = STOPS[0]
        if threshold < nearest.minutes_from_start:
            reasons.append(
                f"目標{target}分 − 早め{advance}分 − 遅れ{delay}分 = {threshold}分以内の到着が必要ですが、"
                f"最も近いA地点でも{nearest.minutes_from_start}分かかります。"
            )
            if delay > 0:
                reasons.append(f"渋滞による遅れ{delay}分も条件に含めています。")
            reasons.append(REPLAN_ADVICE)
        else:
            reasons.append(
                f"目標{target}分 − 早め{advance}分 − 遅れ{delay}分 = {threshold}分以内が条件ですが、"
                "その範囲に空きが確認できる駐車場がありません。"
            )
            blocked = [
                f"{stop.id}地点は{PARKING_LABELS[checks[stop.id]['parking']]}"
                for stop in STOPS
                if checks[stop.id]["within"]
            ]
            reasons.append("、".join(blocked) + "のため、休憩地点を確保できません。")
            reasons.append(REPLAN_ADVICE)

    if delivery_conflict:
        reasons.append(
            f"到着予定時刻 {estimated_arrival_time} が納品期限 {request.arrival_deadline} を過ぎます。"
            "出発時刻を早めることを検討してください。"
        )

    alternatives: list[dict[str, str]] = []
    for stop in STOPS:
        check = checks[stop.id]
        if selected is not None and stop.id == selected.id:
            alt_status = "selected"
            alt_reason = (
                f"選択しました。出発から{stop.minutes_from_start}分地点で、目標{target}分の休憩が取れます"
                "（駐車場は空き）。"
            )
        elif check["feasible"]:
            alt_status = "feasible"
            alt_reason = f"条件は満たしますが、より出発から時間が経つ{selected.id}地点を優先しました。"
        else:
            alt_status = "infeasible"
            alt_reason = _infeasible_alternative_reason(stop, check, threshold)
        alternatives.append(
            {
                "stop_id": stop.id,
                "stop_name": stop.name,
                "status": alt_status,
                "reason": alt_reason,
            }
        )

    if selected is not None:
        message = (
            f"{selected.name}で{target}分の休憩を取る計画です"
            f"（休憩 {rest_start_time}〜{rest_end_time}、到着予定 {estimated_arrival_time}）。"
        )
        if delivery_conflict:
            message += f"納品期限 {request.arrival_deadline} を過ぎるため、出発時刻を早めてください。"
    elif threshold < STOPS[0].minutes_from_start:
        message = (
            f"出発後{threshold}分以内では最寄りのA地点（{STOPS[0].minutes_from_start}分）に届きません。"
            "出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。"
        )
    else:
        message = (
            "条件を満たす休憩地点がないため再計画が必要です。"
            "出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。"
        )

    return {
        "outcome": outcome,
        "selected_stop": selected.id if selected is not None else None,
        "stop_name": selected.name if selected is not None else None,
        "stop_minutes_from_start": selected.minutes_from_start if selected is not None else None,
        "rest_minutes": target,
        "departure_time": request.departure_time,
        "rest_start_time": rest_start_time,
        "rest_end_time": rest_end_time,
        "estimated_arrival_time": estimated_arrival_time,
        "delay_minutes": delay,
        "delivery_conflict": delivery_conflict,
        "reasons": reasons,
        "alternatives": alternatives,
        "message": message,
    }
