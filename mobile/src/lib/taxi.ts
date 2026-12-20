// Illustrative scenarios only. No live dispatch, fitness assessment or validated prediction.
export const modes = ['空車', '実車', '客待ち'] as const;
export const areas = ['調布', '新宿', '八王子'] as const;
export const sleep = ['5時間40分', '6時間40分', '7時間40分'] as const;
export const phases = [
  '営業中',
  '要連絡',
  '休憩中',
  '仮眠中',
  '再開前確認',
  '相談中',
  '手順確認',
  '確認完了',
  '帰庫時刻',
] as const;
type Mode = (typeof modes)[number];
type Phase = (typeof phases)[number];
export const end = 26 * 60;
export const initial = {
  now: 1350,
  last: 1200,
  mode: '空車' as Mode,
  phase: '営業中' as Phase,
  area: 0,
  night: 1,
  waiting: 0,
  trips: 7,
  breaks: 0,
  minutes: 0,
  nap: false,
  log: ['22:30　降車完了・空車', '20:00　前回の休憩終了'],
};
export type Shift = typeof initial;
export function clock(m: number) {
  const n = m % 1440;
  return [Math.floor(n / 60), n % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
}
const samples = [
  [30, 35, 25, 10],
  [18, 27, 30, 25],
  [40, 35, 20, 5],
];
export function plan(s: Shift) {
  const target = [1375, 1390, 1410][s.night];
  const minutes = target - s.now;
  const rows = [10, 20, 35, 60].map((ride, i) => ({
    ride,
    share: samples[s.area][i],
    late: ride + 10 >= minutes,
  }));
  const overlap = rows.reduce((sum, r) => sum + (r.late ? r.share : 0), 0);
  return { rows, overlap, target, minutes, early: overlap >= 30 };
}
export function advice(s: Shift) {
  const { early, target } = plan(s);
  switch (s.phase) {
    case '確認完了':
      return [
        '再開前の確認が完了',
        '今回のデモはここまでです。休憩後の眠気や運転の可否は判定しません。',
      ];
    case '要連絡':
      return [
        '安全な場所で停車を',
        '運転を続けず、乗客の安全を確保し、運行管理者に連絡してください。',
      ];
    case '相談中':
      return [
        '運転を再開せず、管理者に相談',
        '追加の休憩や交代を相談してください。デモでは連絡は送信されません。',
      ];
    case '休憩中':
    case '仮眠中':
      return [
        s.phase,
        '営業は中断中です。' +
          (s.nap
            ? '起床後はすぐに発車せず、覚醒する時間を確保します。'
            : '休憩を終えたら、眠気が残っていないか確認します。'),
      ];
    case '再開前確認':
      return [
        s.nap ? '起床後、まだぼんやりしますか？' : '眠気が残っていますか？',
        '停車したまま確認してください。少しでも不安があれば運転を再開せず、管理者に相談します。',
      ];
    case '手順確認':
      return [
        '会社の再開手順を確認',
        'この画面は運転許可ではありません。再開の判断は会社の手順に従ってください。',
      ];
    case '帰庫時刻':
      return ['帰庫予定時刻です', 'デモを終了します。'];
  }
  if (s.mode === '実車')
    return [
      '降車後に休憩を再検討',
      '走行中の操作は不要です。次の乗客を受ける前に、降車時刻で計算し直します。',
    ];
  if (s.mode === '客待ち')
    return [
      early ? '待機列を離れて休憩を' : '客待ちも勤務時間です',
      '配車を受けられる状態の待機は休憩に含めません。列を離れ、安全に駐車してから休憩します。',
    ];
  return early
    ? [
        '次の配車前に休憩を',
        '次の乗車で休憩が遅れる可能性があります。受付を止め、安全な場所に駐車してください。',
      ]
    : [
        '次の降車時に再確認',
        clock(target) +
          'の注意時間帯を目安に、早めの休憩場所を確認しましょう。',
      ];
}
export type Action =
  | Mode
  | 'reset'
  | 'advance'
  | 'sleepy'
  | 'park'
  | 'nap'
  | 'rest'
  | 'wake'
  | 'more'
  | 'clear'
  | 'resume'
  | { field: 'night' | 'area'; value: number };
export function update(s: Shift, a: Action): Shift {
  if (a === 'reset') return initial;
  function record(changes: Partial<Shift>, text: string, dt = 0): Shift {
    const now = s.now + dt;
    const next = {
      ...s,
      ...changes,
      now,
      log: [clock(now) + '　' + text, ...s.log],
    };
    if (now >= end && next.phase === '営業中') next.phase = '帰庫時刻';
    return next;
  }
  if (a === 'sleepy' && s.phase === '営業中')
    return record({ phase: '要連絡' }, '営業中断・要連絡');
  if (a === 'park' && s.phase === '要連絡')
    return record(
      { phase: '相談中', mode: '空車' },
      '停車・管理者に連絡（想定）',
    );
  if (a === 'more' && (s.phase === '再開前確認' || s.phase === '手順確認'))
    return record({ phase: '相談中' }, '追加休憩の相談');
  if (a === 'clear' && s.phase === '再開前確認')
    return record({ phase: '手順確認' }, '体調の自己確認');
  if (a === 'resume' && s.phase === '手順確認')
    return record({ phase: '確認完了' }, '会社の手順完了（想定）');
  if (a === 'wake' && (s.phase === '休憩中' || s.phase === '仮眠中')) {
    const dt = s.nap ? 20 : 15;
    return record(
      {
        phase: '再開前確認',
        last: s.now + dt,
        minutes: s.minutes + dt,
        breaks: s.breaks + 1,
      },
      s.nap ? '起床・再開前確認' : '休憩終了・再開前確認',
      dt,
    );
  }
  if (
    (a === 'rest' || a === 'nap') &&
    (s.phase === '相談中' || (s.phase === '営業中' && s.mode === '空車'))
  ) {
    const phase = a === 'nap' ? '仮眠中' : '休憩中';
    return record({ phase, nap: a === 'nap' }, '駐車・' + phase);
  }
  if (s.phase !== '営業中') return s;
  if (typeof a === 'object')
    return Number.isInteger(a.value) && a.value >= 0 && a.value < 3
      ? { ...s, [a.field]: a.value }
      : s;
  if (a === 'advance')
    return record(
      { waiting: s.waiting + (s.mode === '客待ち' ? 15 : 0) },
      s.mode + ' 15分経過',
      15,
    );
  if (a === '空車' || a === '実車' || a === '客待ち') {
    if (a === s.mode || (s.mode === '実車' && a !== '空車')) return s;
    const drop = s.mode === '実車';
    return record(
      { mode: a, trips: s.trips + Number(drop) },
      drop ? '降車完了・空車' : a,
      drop ? 20 : 0,
    );
  }
  return s;
}
