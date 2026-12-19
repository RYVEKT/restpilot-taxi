"""Pure rule-based rest-stop planner.

No I/O, no randomness, deterministic: the same request always produces the
same recommendation. The planner never shortens or extends the requested rest
target; when no stop satisfies the rules it returns outcome="replan".
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from .schemas import ParkingStatus, PlannerRequest
from .timeutils import MINUTES_PER_DAY, format_hhmm, parse_hhmm

ROUTE_FROM = "東京（デモ出発地）"
ROUTE_TO = "岐阜羽島IC（デモ目的地）"
TOTAL_FREE_FLOW_MINUTES = 300


@dataclass(frozen=True)
class Stop:
    id: str
    name: str
    minutes_from_start: int


@dataclass(frozen=True)
class StopEvaluation:
    stop: Stop
    within_threshold: bool
    parking: ParkingStatus

    @property
    def feasible(self) -> bool:
        return self.within_threshold and self.parking == "available"


STOPS: tuple[Stop, ...] = (
    Stop("A", "港北PA（下り・デモ）", 20),
    Stop("B", "海老名SA（下り・デモ）", 50),
    Stop("C", "足柄SA（下り・デモ）", 85),
)
STOPS_BY_ID: dict[str, Stop] = {stop.id: stop for stop in STOPS}

PARKING_LABELS: dict[ParkingStatus, str] = {
    "available": "空きあり",
    "uncertain": "空きが不確実",
    "full": "満車",
}

REPLAN_ADVICE = (
    "目標の休憩時間は自動で延長しません。"
    "出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。"
)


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


def _evaluate_stops(request: PlannerRequest, threshold: int) -> dict[str, StopEvaluation]:
    return {
        stop.id: StopEvaluation(
            stop=stop,
            within_threshold=stop.minutes_from_start <= threshold,
            parking=getattr(request.parking, stop.id),
        )
        for stop in STOPS
    }


def _non_selected_reason(evaluation: StopEvaluation, selected: Stop, threshold: int) -> str:
    """Explain why a stop was not chosen when another stop was selected."""
    stop = evaluation.stop
    if evaluation.feasible:
        return f"{stop.id}地点も条件は満たしますが、より出発から時間が経つ{selected.id}地点を優先しました。"
    if not evaluation.within_threshold:
        return f"{stop.id}地点は目標タイミング（出発後{threshold}分以内）を過ぎるため対象外です。"
    if evaluation.parking == "full":
        return f"{stop.id}地点は目標タイミング（出発後{threshold}分）以内ですが、駐車場が満車のため対象外です。"
    return f"{stop.id}地点は目標タイミング（出発後{threshold}分）以内ですが、駐車場の空きが不確実なため対象外です。"


def _infeasible_alternative_reason(evaluation: StopEvaluation, threshold: int) -> str:
    parking_label = PARKING_LABELS[evaluation.parking]
    if not evaluation.within_threshold and evaluation.parking != "available":
        return f"目標タイミング（出発後{threshold}分以内）を過ぎ、駐車場も{parking_label}のため対象外です。"
    if not evaluation.within_threshold:
        return f"目標タイミング（出発後{threshold}分以内）を過ぎるため対象外です。"
    if evaluation.parking == "full":
        return "目標タイミング内ですが、駐車場が満車のため対象外です。"
    return "目標タイミング内ですが、駐車場の空きが不確実なため対象外です。"


def _build_reasons(
    *,
    request: PlannerRequest,
    evaluations: dict[str, StopEvaluation],
    selected: Stop | None,
    threshold: int,
    estimated_arrival_time: str,
    delivery_conflict: bool,
) -> list[str]:
    target = request.rest_target_minutes
    advance = request.advance_minutes
    delay = request.traffic_delay_minutes
    reasons: list[str] = []

    if selected is not None:
        if advance > 0 or delay > 0:
            reasons.append(
                f"出発から{selected.minutes_from_start}分地点で、目標{target}分の休憩を取れます"
                f"（目標{target}分 − 早め{advance}分 − 遅れ{delay}分 = {threshold}分以内）。"
            )
        else:
            reasons.append(
                f"出発から{selected.minutes_from_start}分地点で、目標{target}分の休憩を取れます。"
            )
        reasons.append(f"{selected.id}地点の駐車場は空きが確認できています。")
        for stop in STOPS:
            if stop.id != selected.id:
                reasons.append(_non_selected_reason(evaluations[stop.id], selected, threshold))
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
                f"{stop.id}地点は{PARKING_LABELS[evaluations[stop.id].parking]}"
                for stop in STOPS
                if evaluations[stop.id].within_threshold
            ]
            reasons.append("、".join(blocked) + "のため、休憩地点を確保できません。")
            reasons.append(REPLAN_ADVICE)

    if delivery_conflict:
        reasons.append(
            f"到着予定時刻 {estimated_arrival_time} が納品期限 {request.arrival_deadline} を過ぎます。"
            "出発時刻を早めることを検討してください。"
        )
    return reasons


def _build_alternatives(
    *,
    evaluations: dict[str, StopEvaluation],
    selected: Stop | None,
    target: int,
    threshold: int,
) -> list[dict[str, str]]:
    alternatives: list[dict[str, str]] = []
    for stop in STOPS:
        evaluation = evaluations[stop.id]
        if selected is not None and stop.id == selected.id:
            alt_status = "selected"
            alt_reason = (
                f"選択しました。出発から{stop.minutes_from_start}分地点で、目標{target}分の休憩が取れます"
                "（駐車場は空き）。"
            )
        elif evaluation.feasible and selected is not None:
            alt_status = "feasible"
            alt_reason = f"条件は満たしますが、より出発から時間が経つ{selected.id}地点を優先しました。"
        else:
            alt_status = "infeasible"
            alt_reason = _infeasible_alternative_reason(evaluation, threshold)

        alternatives.append(
            {
                "stop_id": stop.id,
                "stop_name": stop.name,
                "status": alt_status,
                "reason": alt_reason,
            }
        )
    return alternatives


def _build_summary_message(
    *,
    selected: Stop | None,
    target: int,
    threshold: int,
    rest_start_time: str | None,
    rest_end_time: str | None,
    estimated_arrival_time: str,
    delivery_conflict: bool,
    arrival_deadline: str | None,
) -> str:
    if selected is not None:
        message = (
            f"{selected.name}で{target}分の休憩を取る計画です"
            f"（休憩 {rest_start_time}〜{rest_end_time}、到着予定 {estimated_arrival_time}）。"
        )
        if delivery_conflict:
            message += f"納品期限 {arrival_deadline} を過ぎるため、出発時刻を早めてください。"
        return message

    if threshold < STOPS[0].minutes_from_start:
        return (
            f"出発後{threshold}分以内では最寄りのA地点（{STOPS[0].minutes_from_start}分）に届きません。"
            "出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。"
        )
    return (
        "条件を満たす休憩地点がないため再計画が必要です。"
        "出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。"
    )


def recommend(request: PlannerRequest) -> dict[str, Any]:
    """Compute a rest-stop recommendation for the synthetic corridor."""
    departure = parse_hhmm(request.departure_time)
    target = request.rest_target_minutes
    delay = request.traffic_delay_minutes
    threshold = target - request.advance_minutes - delay
    deadline = (
        parse_hhmm(request.arrival_deadline) if request.arrival_deadline is not None else None
    )

    evaluations = _evaluate_stops(request, threshold)
    feasible_stops = [stop for stop in STOPS if evaluations[stop.id].feasible]
    selected: Stop | None = (
        max(feasible_stops, key=lambda stop: stop.minutes_from_start) if feasible_stops else None
    )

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

    return {
        "outcome": "ok" if selected is not None else "replan",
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
        "reasons": _build_reasons(
            request=request,
            evaluations=evaluations,
            selected=selected,
            threshold=threshold,
            estimated_arrival_time=estimated_arrival_time,
            delivery_conflict=delivery_conflict,
        ),
        "alternatives": _build_alternatives(
            evaluations=evaluations,
            selected=selected,
            target=target,
            threshold=threshold,
        ),
        "message": _build_summary_message(
            selected=selected,
            target=target,
            threshold=threshold,
            rest_start_time=rest_start_time,
            rest_end_time=rest_end_time,
            estimated_arrival_time=estimated_arrival_time,
            delivery_conflict=delivery_conflict,
            arrival_deadline=request.arrival_deadline,
        ),
    }
