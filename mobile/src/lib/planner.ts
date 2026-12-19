import type {
  Alternative,
  Compliance,
  ComplianceStatus,
  EtaInfo,
  ParkingStatus,
  PlanRequest,
  Recommendation,
  StopId,
  StopInfo,
} from './types';

export const FREE_FLOW_MINUTES = 300;
export const ROUTE_FROM = '東京（デモ出発地）';
export const ROUTE_TO = '岐阜羽島IC（デモ目的地）';
export const MINUTES_PER_DAY = 24 * 60;

// 改善基準告示（平成元年労働省告示第7号）第4条第1項第7号・第8号
export const COMPLIANCE_RULE_LABEL = '改善基準告示 第4条第1項第7号・第8号（連続運転時間）';
export const MAX_CONTINUOUS_DRIVING_MINUTES = 240;
export const EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES = 270;
export const MINIMUM_BREAK_TOTAL_MINUTES = 30;
export const MINIMUM_BREAK_PIECE_MINUTES = 10;

const HHMM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const SERVICE_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const STOPS: StopInfo[] = [
  { id: 'A', name: '港北PA（下り・デモ）', minutes_from_start: 20 },
  { id: 'B', name: '海老名SA（下り・デモ）', minutes_from_start: 50 },
  { id: 'C', name: '足柄SA（下り・デモ）', minutes_from_start: 85 },
];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function parseClock(value: string): number {
  if (!HHMM_PATTERN.test(value)) throw new Error(`時刻の形式が正しくありません: ${value}`);
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
}

export function formatClock(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function isValidClock(value: string): boolean {
  return HHMM_PATTERN.test(value);
}

export function minutesBetween(start: string, end: string): number {
  return parseClock(end) - parseClock(start);
}

/** Local (device timezone) service date as YYYY-MM-DD. */
export function localTodayServiceDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function isValidServiceDate(value: string): boolean {
  try {
    serviceDateToEpochDay(value);
    return true;
  } catch {
    return false;
  }
}

/** Convert YYYY-MM-DD to a day number since 1970-01-01 (UTC arithmetic only). */
export function serviceDateToEpochDay(value: string): number {
  const match = SERVICE_DATE_PATTERN.exec(value);
  if (!match) throw new Error(`運行日の形式が正しくありません: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`運行日が存在しません: ${value}`);
  }
  return Math.floor(date.getTime() / 86_400_000);
}

export function epochDayToServiceDate(epochDay: number): string {
  const date = new Date(epochDay * 86_400_000);
  return `${String(date.getUTCFullYear()).padStart(4, '0')}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/** Absolute local minutes = epoch day * 1440 + minutes since midnight. */
export function combineLocalDateTime(serviceDate: string, clock: string): number {
  return serviceDateToEpochDay(serviceDate) * MINUTES_PER_DAY + parseClock(clock);
}

export function formatLocalDateTime(absoluteMinutes: number): string {
  const day = Math.floor(absoluteMinutes / MINUTES_PER_DAY);
  const clock = formatClock(absoluteMinutes - day * MINUTES_PER_DAY);
  return `${epochDayToServiceDate(day)}T${clock}`;
}

export function parseLocalDateTime(value: string): number {
  if (value.length !== 16 || value.charAt(10) !== 'T') {
    throw new Error(`日時の形式が正しくありません: ${value}`);
  }
  return combineLocalDateTime(value.slice(0, 10), value.slice(11));
}

/** Display a clock time with M/D prefix only when it is on another day than serviceDate. */
export function formatAbsoluteShort(serviceDate: string, localDateTime: string): string {
  const absolute = parseLocalDateTime(localDateTime);
  const day = Math.floor(absolute / MINUTES_PER_DAY);
  const baseDay = serviceDateToEpochDay(serviceDate);
  const clock = formatClock(absolute);
  if (day === baseDay) return clock;
  const iso = epochDayToServiceDate(day);
  return `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))} ${clock}`;
}

export function formatClockRange(serviceDate: string, startAt: string, endAt: string): string {
  const startAbsolute = parseLocalDateTime(startAt);
  const endAbsolute = parseLocalDateTime(endAt);
  const baseDay = serviceDateToEpochDay(serviceDate);
  const startDay = Math.floor(startAbsolute / MINUTES_PER_DAY);
  const endDay = Math.floor(endAbsolute / MINUTES_PER_DAY);
  if (startDay === endDay) {
    if (startDay === baseDay) {
      return `${formatClock(startAbsolute)}〜${formatClock(endAbsolute)}`;
    }
    const iso = epochDayToServiceDate(startDay);
    return `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))} ${formatClock(startAbsolute)}〜${formatClock(endAbsolute)}`;
  }
  return `${formatAbsoluteShort(serviceDate, startAt)}〜${formatAbsoluteShort(serviceDate, endAt)}`;
}

/** Range label that prefers absolute timestamps and falls back to legacy HH:MM strings. */
export function formatRestWindow(
  serviceDate: string,
  startAt: string | null,
  endAt: string | null,
  startTime: string | null,
  endTime: string | null,
): string {
  if (startAt && endAt) return formatClockRange(serviceDate, startAt, endAt);
  if (startTime && endTime) return `${startTime}〜${endTime}`;
  return '未定';
}

export function evaluateContinuousDriving(params: {
  first_leg_minutes: number;
  second_leg_minutes: number;
  rest_minutes: number;
}): Compliance {
  const { first_leg_minutes, second_leg_minutes, rest_minutes } = params;
  if (first_leg_minutes < 0 || second_leg_minutes < 0 || rest_minutes < 0) {
    throw new Error('運転・休憩時間は 0 分以上で指定してください。');
  }
  const longestLeg = Math.max(first_leg_minutes, second_leg_minutes);
  const restMeetsMinimum = rest_minutes >= MINIMUM_BREAK_TOTAL_MINUTES;
  const notes: string[] = [];

  if (!restMeetsMinimum) {
    notes.push(
      `休憩${rest_minutes}分は、運転の中断に必要な「1回おおむね${MINIMUM_BREAK_PIECE_MINUTES}分以上・合計${MINIMUM_BREAK_TOTAL_MINUTES}分以上」を満たしません。`,
    );
  }

  let status: ComplianceStatus;
  if (longestLeg <= MAX_CONTINUOUS_DRIVING_MINUTES) {
    status = restMeetsMinimum ? 'compliant' : 'violation';
    if (restMeetsMinimum) {
      notes.push(`連続運転時間は最大${longestLeg}分で、4時間以内です。`);
    }
  } else if (longestLeg <= EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES) {
    status = restMeetsMinimum ? 'exception_required' : 'violation';
    notes.push(
      `連続運転時間が最大${longestLeg}分となり、4時間を超えます。SA・PA等に駐停車できない場合の4時間30分の例外は、一の連続運転時間につき1回限りで、あらかじめ計画の前提にはできません。`,
    );
  } else {
    status = 'violation';
    notes.push(
      `連続運転時間が最大${longestLeg}分となり、4時間30分の例外上限（${EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES}分）も超えます。`,
    );
  }

  return {
    rule: COMPLIANCE_RULE_LABEL,
    max_continuous_driving_minutes: MAX_CONTINUOUS_DRIVING_MINUTES,
    exception_max_continuous_driving_minutes: EXCEPTION_MAX_CONTINUOUS_DRIVING_MINUTES,
    continuous_driving_minutes: longestLeg,
    rest_minutes,
    rest_meets_minimum: restMeetsMinimum,
    status,
    note: notes.join(''),
  };
}

const PARKING_LABELS: Record<ParkingStatus, string> = {
  available: '空きあり',
  uncertain: '空きが不確実',
  full: '満車',
};

const REPLAN_ADVICE =
  '目標の休憩時間は自動で延長しません。出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。';

interface StopEvaluation {
  stop: StopInfo;
  within_threshold: boolean;
  parking: ParkingStatus;
}

function isFeasible(evaluation: StopEvaluation): boolean {
  return evaluation.within_threshold && evaluation.parking === 'available';
}

function nonSelectedReason(
  evaluation: StopEvaluation,
  selected: StopInfo,
  threshold: number,
): string {
  const { stop } = evaluation;
  if (isFeasible(evaluation)) {
    return `${stop.id}地点も条件は満たしますが、より出発から時間が経つ${selected.id}地点を優先しました。`;
  }
  if (!evaluation.within_threshold) {
    return `${stop.id}地点は目標タイミング（出発後${threshold}分以内）を過ぎるため対象外です。`;
  }
  if (evaluation.parking === 'full') {
    return `${stop.id}地点は目標タイミング（出発後${threshold}分）以内ですが、駐車場が満車のため対象外です。`;
  }
  return `${stop.id}地点は目標タイミング（出発後${threshold}分）以内ですが、駐車場の空きが不確実なため対象外です。`;
}

function infeasibleAlternativeReason(
  evaluation: StopEvaluation,
  threshold: number,
): string {
  const parkingLabel = PARKING_LABELS[evaluation.parking];
  if (!evaluation.within_threshold && evaluation.parking !== 'available') {
    return `目標タイミング（出発後${threshold}分以内）を過ぎ、駐車場も${parkingLabel}のため対象外です。`;
  }
  if (!evaluation.within_threshold) {
    return `目標タイミング（出発後${threshold}分以内）を過ぎるため対象外です。`;
  }
  if (evaluation.parking === 'full') {
    return '目標タイミング内ですが、駐車場が満車のため対象外です。';
  }
  return '目標タイミング内ですが、駐車場の空きが不確実なため対象外です。';
}

function deadlineDisplay(serviceDate: string, deadlineAbs: number): string {
  const clock = formatClock(deadlineAbs);
  const day = Math.floor(deadlineAbs / MINUTES_PER_DAY);
  return day === serviceDateToEpochDay(serviceDate) ? clock : `${clock}（翌日）`;
}

export function recommendPlan(req: PlanRequest): Recommendation {
  const serviceDate = req.service_date ?? localTodayServiceDate();
  const serviceDay = serviceDateToEpochDay(serviceDate);
  const departure = parseClock(req.departure_time);
  const departureAbs = serviceDay * MINUTES_PER_DAY + departure;
  const target = req.rest_target_minutes;
  const delay = req.traffic_delay_minutes;
  const advance = req.advance_minutes;
  const threshold = target - advance - delay;

  const evaluations: Record<StopId, StopEvaluation> = {
    A: {
      stop: STOPS[0],
      within_threshold: STOPS[0].minutes_from_start <= threshold,
      parking: req.parking.A,
    },
    B: {
      stop: STOPS[1],
      within_threshold: STOPS[1].minutes_from_start <= threshold,
      parking: req.parking.B,
    },
    C: {
      stop: STOPS[2],
      within_threshold: STOPS[2].minutes_from_start <= threshold,
      parking: req.parking.C,
    },
  };
  const feasibleStops = STOPS.filter((stop) => isFeasible(evaluations[stop.id]));
  const selected = feasibleStops.length > 0 ? feasibleStops[feasibleStops.length - 1] : null;

  const arrivalAbs = departureAbs + FREE_FLOW_MINUTES + delay + target;
  const estimatedArrival = formatClock(arrivalAbs);

  let deadlineAbs: number | null = null;
  if (req.arrival_deadline) {
    deadlineAbs = serviceDay * MINUTES_PER_DAY + parseClock(req.arrival_deadline);
    // First occurrence of the deadline clock time at or after departure.
    if (deadlineAbs < departureAbs) deadlineAbs += MINUTES_PER_DAY;
  }
  const deadlineLabel = deadlineAbs === null ? null : deadlineDisplay(serviceDate, deadlineAbs);
  const deliveryConflict = deadlineAbs !== null && arrivalAbs > deadlineAbs;

  const restStartAbs = selected ? departureAbs + selected.minutes_from_start : null;
  const restEndAbs = restStartAbs === null ? null : restStartAbs + target;
  const restStartTime = restStartAbs === null ? null : formatClock(restStartAbs);
  const restEndTime = restEndAbs === null ? null : formatClock(restEndAbs);
  const compliance = selected
    ? evaluateContinuousDriving({
        first_leg_minutes: selected.minutes_from_start,
        second_leg_minutes: FREE_FLOW_MINUTES - selected.minutes_from_start,
        rest_minutes: target,
      })
    : null;

  const alternatives: Alternative[] = STOPS.map((stop) => {
    const evaluation = evaluations[stop.id];
    if (selected && stop.id === selected.id) {
      return {
        stop_id: stop.id,
        stop_name: stop.name,
        status: 'selected',
        reason: `選択しました。出発から${stop.minutes_from_start}分地点で、目標${target}分の休憩が取れます（駐車場は空き）。`,
      };
    }
    if (isFeasible(evaluation) && selected) {
      return {
        stop_id: stop.id,
        stop_name: stop.name,
        status: 'feasible',
        reason: `条件は満たしますが、より出発から時間が経つ${selected.id}地点を優先しました。`,
      };
    }
    return {
      stop_id: stop.id,
      stop_name: stop.name,
      status: 'infeasible',
      reason: infeasibleAlternativeReason(evaluation, threshold),
    };
  });

  const reasons: string[] = [];
  if (selected) {
    if (advance > 0 || delay > 0) {
      reasons.push(
        `出発から${selected.minutes_from_start}分地点で、目標${target}分の休憩を取れます（目標${target}分 − 早め${advance}分 − 遅れ${delay}分 = ${threshold}分以内）。`,
      );
    } else {
      reasons.push(`出発から${selected.minutes_from_start}分地点で、目標${target}分の休憩を取れます。`);
    }
    reasons.push(`${selected.id}地点の駐車場は空きが確認できています。`);
    for (const stop of STOPS) {
      if (stop.id !== selected.id) {
        reasons.push(nonSelectedReason(evaluations[stop.id], selected, threshold));
      }
    }
  } else {
    const nearest = STOPS[0];
    if (threshold < nearest.minutes_from_start) {
      reasons.push(
        `目標${target}分 − 早め${advance}分 − 遅れ${delay}分 = ${threshold}分以内の到着が必要ですが、最も近いA地点でも${nearest.minutes_from_start}分かかります。`,
      );
      if (delay > 0) {
        reasons.push(`渋滞による遅れ${delay}分も条件に含めています。`);
      }
      reasons.push(REPLAN_ADVICE);
    } else {
      reasons.push(
        `目標${target}分 − 早め${advance}分 − 遅れ${delay}分 = ${threshold}分以内が条件ですが、その範囲に空きが確認できる駐車場がありません。`,
      );
      const blocked = STOPS.filter((stop) => evaluations[stop.id].within_threshold).map(
        (stop) => `${stop.id}地点は${PARKING_LABELS[evaluations[stop.id].parking]}`,
      );
      reasons.push(`${blocked.join('、')}のため、休憩地点を確保できません。`);
      reasons.push(REPLAN_ADVICE);
    }
  }
  if (deliveryConflict && deadlineLabel !== null) {
    reasons.push(
      `到着予定時刻 ${estimatedArrival} が納品期限 ${deadlineLabel} を過ぎます。出発時刻を早めることを検討してください。`,
    );
  }

  let message: string;
  if (selected) {
    message = `${selected.name}で${target}分の休憩を取る計画です（休憩 ${restStartTime}〜${restEndTime}、到着予定 ${estimatedArrival}）。`;
    if (compliance && compliance.status !== 'compliant') {
      message += '連続運転時間が4時間を超えるため、休憩地点の確認が必要です。';
    }
    if (deliveryConflict && deadlineLabel !== null) {
      message += `納品期限 ${deadlineLabel} を過ぎるため、出発時刻を早めてください。`;
    }
  } else if (threshold < STOPS[0].minutes_from_start) {
    message =
      `出発後${threshold}分以内では最寄りのA地点（${STOPS[0].minutes_from_start}分）に届きません。` +
      '出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。';
  } else {
    message =
      '条件を満たす休憩地点がないため再計画が必要です。' +
      '出発時刻を早めるか、目標休憩時間や「早め」の設定を見直してください。';
  }

  if (!selected) {
    return {
      outcome: 'replan',
      service_date: serviceDate,
      selected_stop: null,
      stop_name: null,
      stop_minutes_from_start: null,
      rest_minutes: target,
      departure_time: req.departure_time,
      departure_at: formatLocalDateTime(departureAbs),
      rest_start_time: null,
      rest_end_time: null,
      rest_start_at: null,
      rest_end_at: null,
      estimated_arrival_time: estimatedArrival,
      estimated_arrival_at: formatLocalDateTime(arrivalAbs),
      arrival_deadline_at: deadlineAbs === null ? null : formatLocalDateTime(deadlineAbs),
      delay_minutes: delay,
      delivery_conflict: deliveryConflict,
      compliance: null,
      reasons,
      alternatives,
      message,
    };
  }

  return {
    outcome: 'ok',
    service_date: serviceDate,
    selected_stop: selected.id,
    stop_name: selected.name,
    stop_minutes_from_start: selected.minutes_from_start,
    rest_minutes: target,
    departure_time: req.departure_time,
    departure_at: formatLocalDateTime(departureAbs),
    rest_start_time: restStartTime,
    rest_end_time: restEndTime,
    rest_start_at: formatLocalDateTime(restStartAbs!),
    rest_end_at: formatLocalDateTime(restEndAbs!),
    estimated_arrival_time: estimatedArrival,
    estimated_arrival_at: formatLocalDateTime(arrivalAbs),
    arrival_deadline_at: deadlineAbs === null ? null : formatLocalDateTime(deadlineAbs),
    delay_minutes: delay,
    delivery_conflict: deliveryConflict,
    compliance,
    reasons,
    alternatives,
    message,
  };
}

export function mockEta(scenarioDelay: number): EtaInfo {
  const delay = Math.min(60, Math.max(0, Math.round(scenarioDelay)));
  return {
    provider: 'mock',
    is_mock: true,
    free_flow_minutes: FREE_FLOW_MINUTES,
    traffic_minutes: FREE_FLOW_MINUTES + delay,
    delay_minutes: delay,
    captured_at: new Date().toISOString(),
    note: '開発用の合成渋滞データです（オフライン計算）',
  };
}

export function defaultParking(): Record<StopId, ParkingStatus> {
  return { A: 'available', B: 'available', C: 'available' };
}
