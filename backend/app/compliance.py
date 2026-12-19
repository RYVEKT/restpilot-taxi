"""改善基準告示（貨物自動車運送事業）の連続運転時間チェック.

This module encodes only the continuous-driving rule that RestPilot can
evaluate from its single-rest demo route. It is not a full labour-compliance
engine: daily/monthly binding hours (拘束時間), rest periods (休息期間),
two-day average driving time and the 4h30 SA/PA exception all require data
this prototype does not collect.

Primary sources
---------------
- 自動車運転者の労働時間等の改善のための基準（平成元年労働省告示第7号）
  第4条第1項第7号・第8号:
  https://www.mhlw.go.jp/web/t_doc?dataId=73028500&dataType=0&pageNo=1
- 基発1223第3号（令和4年12月23日）「自動車運転者の労働時間等の改善の
  ための基準の一部改正等について」:
  https://www.mhlw.go.jp/content/001179482.pdf
- 改善基準告示（令和6年4月1日適用）に関するQ&A 3-10 / 3-11:
  https://www.mhlw.go.jp/content/001082040.pdf
- 厚生労働省 トラック運転者の改善基準告示ポータル:
  https://driver-roudou-jikan.mhlw.go.jp/truck/notice

Rule encoded
------------
連続運転時間（1回がおおむね連続10分以上、かつ合計30分以上の運転の中断を
することなく連続して運転する時間）は4時間を超えない。SA/PA等に駐停車
できないためやむを得ず超える場合に限り4時間30分まで延長できるが、これは
一の連続運転時間につき1回限りで、あらかじめ計画の前提にしてはならない
（Q&A 3-11③、基発1223第3号）。

RestPilot only plans one rest, so ``first_leg_minutes`` and
``second_leg_minutes`` are the driving before and after that rest. The
checker treats the 4h30 case as ``exception_required`` (a warning that needs
an on-the-day, documented reason), never as a normal compliant plan.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

ComplianceStatus = Literal["compliant", "exception_required", "violation"]

RULE_LABEL = "改善基準告示 第4条第1項第7号・第8号（連続運転時間）"
MAX_CONTINUOUS_DRIVING_MINUTES = 240
EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES = 270
MINIMUM_BREAK_TOTAL_MINUTES = 30
MINIMUM_BREAK_PIECE_MINUTES = 10


@dataclass(frozen=True)
class ContinuousDrivingCheck:
    """Result of evaluating one rest against the 4-hour continuous-driving rule."""

    continuous_driving_minutes: int
    rest_minutes: int
    rest_meets_minimum: bool
    status: ComplianceStatus
    note: str

    def as_dict(self) -> dict[str, object]:
        return {
            "rule": RULE_LABEL,
            "max_continuous_driving_minutes": MAX_CONTINUOUS_DRIVING_MINUTES,
            "exception_max_continuous_driving_minutes": (
                EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES
            ),
            "continuous_driving_minutes": self.continuous_driving_minutes,
            "rest_minutes": self.rest_minutes,
            "rest_meets_minimum": self.rest_meets_minimum,
            "status": self.status,
            "note": self.note,
        }


def evaluate_continuous_driving(
    *,
    first_leg_minutes: int,
    second_leg_minutes: int,
    rest_minutes: int,
) -> ContinuousDrivingCheck:
    """Evaluate the longest driving leg around a single rest.

    ``first_leg_minutes`` is driving from departure to the rest,
    ``second_leg_minutes`` is driving from the rest to the destination.
    Both must be non-negative.
    """
    if first_leg_minutes < 0 or second_leg_minutes < 0 or rest_minutes < 0:
        raise ValueError("運転・休憩時間は 0 分以上で指定してください。")

    longest_leg = max(first_leg_minutes, second_leg_minutes)
    rest_meets_minimum = rest_minutes >= MINIMUM_BREAK_TOTAL_MINUTES
    notes: list[str] = []

    if not rest_meets_minimum:
        notes.append(
            f"休憩{rest_minutes}分は、運転の中断に必要な「1回おおむね"
            f"{MINIMUM_BREAK_PIECE_MINUTES}分以上・合計"
            f"{MINIMUM_BREAK_TOTAL_MINUTES}分以上」を満たしません。"
        )

    if longest_leg <= MAX_CONTINUOUS_DRIVING_MINUTES:
        status: ComplianceStatus = "compliant" if rest_meets_minimum else "violation"
        if rest_meets_minimum:
            notes.append(
                f"連続運転時間は最大{longest_leg}分で、4時間以内です。"
            )
    elif longest_leg <= EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES:
        status = "exception_required" if rest_meets_minimum else "violation"
        notes.append(
            f"連続運転時間が最大{longest_leg}分となり、4時間を超えます。"
            "SA・PA等に駐停車できない場合の4時間30分の例外は、一の連続運転時間に"
            "つき1回限りで、あらかじめ計画の前提にはできません。"
        )
    else:
        status = "violation"
        notes.append(
            f"連続運転時間が最大{longest_leg}分となり、4時間30分の例外上限"
            f"（{EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES}分）も超えます。"
        )

    return ContinuousDrivingCheck(
        continuous_driving_minutes=longest_leg,
        rest_minutes=rest_minutes,
        rest_meets_minimum=rest_meets_minimum,
        status=status,
        note="".join(notes),
    )


__all__ = [
    "ComplianceStatus",
    "ContinuousDrivingCheck",
    "EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES",
    "MAX_CONTINUOUS_DRIVING_MINUTES",
    "MINIMUM_BREAK_PIECE_MINUTES",
    "MINIMUM_BREAK_TOTAL_MINUTES",
    "RULE_LABEL",
    "evaluate_continuous_driving",
]
