/**
 * フッターのピクセルアニメーション「東京のタクシー隔日勤務と事前休憩」。
 * 隔日勤務（07:30 出庫 〜 翌02:00 帰庫）の1勤務を 64 秒ループで描く。
 * 左=タクシー営業所（出庫・帰庫）、中央=都心駅前ロータリー・タクシー乗り場（客待ち・実車）、
 * 右=安全なタクシー休憩所（注意時間帯前の事前休憩・自販機・仮眠ベイ）。
 * 描画はすべて時刻 t(秒) の純関数。空の上端色 NIGHT (#0a1230) はフッター背景と同色。
 */

export const LOOP = 64;
const H = 120;
const HORIZON = 66;
export const NIGHT = '#0a1230'; // フッター背景と同色

type Pal = Record<string, string>;
type Sprite = { r: HTMLCanvasElement; l: HTMLCanvasElement; w: number; h: number };

/** 押すと飛ばせるもの。left / top はシーンのドット座標、image はその瞬間の見た目 */
export type Actor = {
  id: string;
  kind: 'taxi' | 'building';
  left: number;
  top: number;
  image: HTMLCanvasElement;
};
type Target = Omit<Actor, 'image'> & { w: number; h: number; draw: () => void };

// ---------- math ----------
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const ease = (t: number, a: number, b: number) => {
  const p = ramp(t, a, b);
  return p * p * (3 - 2 * p);
};
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// ---------- sprites (右向き基準) ----------
// 18x8 日本のタクシー（r=行灯, b=ボディ, s=サイドライン, w=窓, m=スーパーサイン, h=ヘッドライト, t=テール, k=タイヤ, g=ホイール）
const TAXI_ROWS = [
  '.......rr.........',
  '.....bbbbbb.......',
  '....bwwbwwwb......',
  '...bwwwwwwmwb.....',
  '.tbbbbbbbbbbbbbh..',
  '.tsssssssssssssh..',
  '.bbkkbbbbbbbkkbb..',
  '...kg.......kg....',
];

// 乗客（タクシー乗り場で待機）
const PASSENGER_STAND = [
  '..kk..',
  '..ff..',
  '.cccc.',
  '.cccc.',
  '..cc..',
  '..tt..',
  '..kk..',
];

// 手を挙げてタクシーを呼ぶ乗客
const PASSENGER_HAIL = [
  '..kk.f',
  '..ffc.',
  '.cccc.',
  '.ccc..',
  '..cc..',
  '..tt..',
  '..kk..',
];

// 休憩中の乗務員（制帽＋制服＋温かいコーヒー）
const DRIVER_REST = [
  '..hh..',
  '..ff..',
  '.cccc.',
  '.cccp.',
  '..cc..',
  '..tt..',
  '..kk..',
];

function makeSprite(rows: string[], pal: Pal): Sprite {
  const w = Math.max(...rows.map((r) => r.length));
  const build = (flip: boolean) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = rows.length;
    const g = c.getContext('2d')!;
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (!pal[ch]) return;
        g.fillStyle = pal[ch];
        g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
      });
    });
    return c;
  };
  return { r: build(false), l: build(true), w, h: rows.length };
}

// ---------- timeline ----------
/** [t, 中空, 地平線, 地面の明るさ] */
const SKY: [number, string, string, number][] = [
  [0, '#2a569e', '#f2bc8c', 0.84],   // 07:30 出庫の朝焼け
  [8, '#2b61b8', '#cbe2f5', 1.0],    // 09:40 晴れた東京の午前
  [21, '#3167bc', '#d8e8f5', 1.0],   // 15:00 午後の営業
  [28, '#5a4388', '#f08b51', 0.82],  // 17:30 夕暮れの都心
  [34, '#1b2354', '#4d3666', 0.54],  // 19:30 トワイライト〜夜景点灯
  [39, '#0f1b45', '#1d2e62', 0.40],  // 21:40 夜の東京
  [54, '#0c163a', '#16244f', 0.36],  // 00:10 深夜の静かな通り
  [64, '#0f1b45', '#1d2e62', 0.38],  // 02:00 帰庫・夜空へループ
];

// 隔日勤務（07:30 出庫 〜 翌02:00 帰庫）の時計（分単位: 450=07:30 〜 1560=翌02:00）
const CLOCK: [number, number][] = [
  [0, 450],   // 07:30 出庫
  [12, 660],  // 11:00 午前営業
  [22, 930],  // 15:30 午後営業
  [31, 1080], // 18:00 夕暮れラッシュ
  [38, 1290], // 21:30 夜間営業
  [43, 1350], // 22:30 注意時間帯前の事前休憩
  [51, 1410], // 23:30 休憩終了・再開
  [59, 1500], // 01:00 深夜営業
  [64, 1560], // 02:00 帰庫
];

export function clockAt(t: number): string {
  const mLoop = ((t % LOOP) + LOOP) % LOOP;
  const i = Math.max(0, CLOCK.findIndex(([k], n) => mLoop >= k && mLoop < (CLOCK[n + 1]?.[0] ?? Infinity)));
  const [a, b] = [CLOCK[i], CLOCK[i + 1] ?? CLOCK[i]];
  const m = Math.floor(mix(a[1], b[1], ramp(mLoop, a[0], b[0])) / 10) * 10;
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function skyAt(t: number) {
  let i = 0;
  while (i < SKY.length - 2 && t >= SKY[i + 1][0]) i++;
  const [a, b] = [SKY[i], SKY[i + 1]];
  const p = ramp(t, a[0], b[0]);
  const lerp = (x: string, y: string) => rgb(x).map((v, n) => mix(v, rgb(y)[n], p));
  return { mid: lerp(a[1], b[1]), low: lerp(a[2], b[2]), light: mix(a[3], b[3], p) };
}

// ---------- scene ----------
export function createScene(canvas: HTMLCanvasElement) {
  let g = canvas.getContext('2d')!;

  // 主役タクシー（RestPilot 搭載車：白ボディ＋RYVEKT コバルトライン）
  const heroVacant = makeSprite(TAXI_ROWS, {
    r: '#fde047',
    b: '#f1f5f9',
    s: '#0055ff',
    w: '#1e293b',
    m: '#ef4444', // 空車（赤）
    h: '#fef08a',
    t: '#ef4444',
    k: '#0f172a',
    g: '#94a3b8',
  });
  const heroOccupied = makeSprite(TAXI_ROWS, {
    r: '#fde047',
    b: '#f1f5f9',
    s: '#0055ff',
    w: '#1e293b',
    m: '#34d399', // 実車（緑）
    h: '#fef08a',
    t: '#ef4444',
    k: '#0f172a',
    g: '#94a3b8',
  });
  const heroResting = makeSprite(TAXI_ROWS, {
    r: '#475569', // 行灯消灯
    b: '#e2e8f0',
    s: '#0055ff',
    w: '#0f172a',
    m: '#38bdf8', // 休憩・休止（静かな青）
    h: '#cbd5e1', // ライト消灯
    t: '#64748b',
    k: '#0f172a',
    g: '#64748b',
  });

  // 東京の一般タクシー（JPN TAXI 深藍・クラウンイエロー・黒ハイヤー調）
  const fleetTaxis = [
    makeSprite(TAXI_ROWS, {
      r: '#fde047',
      b: '#182447',
      s: '#eab308',
      w: '#334155',
      m: '#ef4444',
      h: '#fef08a',
      t: '#ef4444',
      k: '#09090b',
      g: '#94a3b8',
    }),
    makeSprite(TAXI_ROWS, {
      r: '#fef08a',
      b: '#eab308',
      s: '#dc2626',
      w: '#1e293b',
      m: '#34d399',
      h: '#fef9c3',
      t: '#dc2626',
      k: '#09090b',
      g: '#cbd5e1',
    }),
    makeSprite(TAXI_ROWS, {
      r: '#fde047',
      b: '#1e293b',
      s: '#38bdf8',
      w: '#334155',
      m: '#ef4444',
      h: '#fef08a',
      t: '#ef4444',
      k: '#09090b',
      g: '#94a3b8',
    }),
  ];

  // 乗客バリエーション
  const passengers = [
    { k: '#181a26', f: '#ecc09c', c: '#273046', t: '#1e293b' },
    { k: '#181a26', f: '#e6b48c', c: '#7c2d12', t: '#1f2937' },
    { k: '#181a26', f: '#ecc09c', c: '#334155', t: '#0f172a' },
  ].map((pal) => ({
    stand: makeSprite(PASSENGER_STAND, pal),
    hail: makeSprite(PASSENGER_HAIL, pal),
  }));

  const driverRest = makeSprite(DRIVER_REST, {
    h: '#f8fafc',
    f: '#ecc09c',
    c: '#1e293b',
    p: '#f59e0b', // 温かいコーヒーカップ
    t: '#0f172a',
    k: '#09090b',
  });

  let W = 0;
  let backdrop = document.createElement('canvas');
  let backdropKey = '';
  let targets: Target[] = []; // 直近の描画で画面にいた、押せるもの
  let away: string | null = null; // 飛び立って留守のもの

  const px = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  const put = (s: Sprite, x: number, y: number, right: boolean) =>
    g.drawImage(right ? s.r : s.l, Math.round(x - s.w / 2), Math.round(y - s.h));

  /** 空・遠景の東京スカイライン・歩道と2車線大通り（0.5秒キャッシュ） */
  function drawBackdrop(t: number) {
    const key = `${W}:${Math.floor(t * 2)}`;
    if (key === backdropKey) return;
    backdropKey = key;
    backdrop.width = W;
    backdrop.height = H;
    const b = backdrop.getContext('2d')!;
    const img = b.createImageData(W, H);
    const { mid, low, light } = skyAt(t);
    const top = rgb(NIGHT);
    const BANDS = 9;
    const bands = Array.from({ length: BANDS + 1 }, (_, i) => {
      const p = i / BANDS;
      return top.map((v, n) => (p < 0.5 ? mix(v, mid[n], p * 2) : mix(mid[n], low[n], p * 2 - 1)));
    });
    const lit = (hex: string) => rgb(hex).map((v, n) => mix(top[n], v, light));

    const SKYLINE1 = lit('#243257');
    const SKYLINE2 = lit('#32426b');
    const SIDEWALK = [lit('#7b8394'), lit('#697180'), lit('#959dad')];
    const ROAD = [lit('#363d4d'), lit('#2d3342')];
    const CURB = lit('#aeb6c4');
    const BAY = lit('#465066');

    const bayStart = Math.round(W * 0.74);
    const bayEnd = Math.round(W * 0.94);

    // 遠景ビルの高さプロフィール（新宿高層ビル群風）
    const skylineY = (x: number) => {
      const block = Math.floor(x / 10);
      const h = 6 + Math.floor(rnd(block * 5.3 + 2) * 18);
      return HORIZON - h;
    };

    for (let x = 0; x < W; x++) {
      const sy = skylineY(x);
      const inBay = x >= bayStart && x <= bayEnd;
      for (let y = 0; y < H; y++) {
        const d = bayer(x, y);
        let c: number[];
        if (y < sy) {
          const v = clamp(y / HORIZON) * BANDS;
          const i = Math.floor(v);
          c = bands[Math.min(BANDS, i + (v - i > d ? 1 : 0))];
        } else if (y < HORIZON) {
          c = Math.floor(x / 10) % 2 === 0 ? SKYLINE1 : SKYLINE2;
        } else if (y < 76) {
          if (inBay && y >= 70) {
            // 右側の安全な休憩停車ベイ（くぼみ舗装）
            c = BAY;
          } else {
            const tile = ((Math.floor(x / 5) + Math.floor(y / 3)) & 1) === 0;
            c = SIDEWALK[tile ? 0 : 1];
          }
        } else if (y === 76 || y === 77) {
          c = inBay ? BAY : CURB;
        } else if (y < 105) {
          // 2車線の大通り（アスファルト）
          const n = rnd(x * 2.7 + y * 37.3);
          c = ROAD[n < 0.14 ? 0 : 1];
        } else if (y === 105 || y === 106) {
          c = CURB;
        } else {
          // 手前歩道（点字ブロックライン）
          const n = rnd(x * 4.9 + y * 17.1);
          c = SIDEWALK[y === 110 && x % 4 < 3 ? 2 : n < 0.2 ? 0 : 1];
        }
        const o = (y * W + x) * 4;
        img.data[o] = c[0];
        img.data[o + 1] = c[1];
        img.data[o + 2] = c[2];
        img.data[o + 3] = 255;
      }
    }
    b.putImageData(img, 0, 0);
  }

  /** 星・月・太陽・遠景ランドマーク（都庁ツインタワー・東京タワー） */
  function drawSkyAndLandmarks(t: number) {
    const nightVis = ramp(t, 32, 39);
    // 星空
    if (nightVis > 0.08) {
      for (let i = 0; i < 26; i++) {
        const sx = Math.floor(rnd(i * 19 + 5) * W);
        const sy = 5 + Math.floor(rnd(i * 31 + 11) * 32);
        const twinkle = Math.sin(t * 2.4 + i * 1.7) > -0.25;
        if (twinkle && rnd(i + 77) < nightVis) {
          px(sx, sy, 1, 1, i % 4 === 0 ? '#93c5fd' : '#e2e8f0');
        }
      }
    }
    // 太陽（朝〜夕方）
    if (t < 31) {
      const p = ramp(t, 0, 31);
      const sx = W * mix(0.84, 0.16, p);
      const sy = 48 - Math.sin(p * Math.PI) * 30;
      const r = 4;
      const col = p > 0.78 || p < 0.14 ? '#ffb870' : '#fff6d6';
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r + 1) px(sx + dx, sy + dy, 1, 1, col);
        }
      }
    }
    // 三日月（夜間）
    if (nightVis > 0.2) {
      const mx = Math.round(W * 0.28);
      const my = 18;
      px(mx, my, 3, 5, '#fef3c7');
      px(mx + 1, my + 1, 2, 3, NIGHT);
    }

    // 遠景：都庁風ツインタワー（左寄り奥）
    const tx = Math.round(W * 0.31);
    const towerCol = nightVis > 0.4 ? '#1e2a4a' : '#3a4a70';
    px(tx - 7, HORIZON - 34, 14, 34, towerCol);
    px(tx - 7, HORIZON - 42, 5, 8, towerCol);
    px(tx + 2, HORIZON - 42, 5, 8, towerCol);
    if (nightVis > 0.25) {
      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 3; col++) {
          if (rnd(row * 7 + col * 13) > 0.35) {
            px(tx - 5 + col * 4, HORIZON - 30 + row * 4, 2, 1, '#fde68a');
          }
        }
      }
      // 航空障害灯
      if (Math.sin(t * 4) > 0) {
        px(tx - 5, HORIZON - 43, 1, 1, '#ef4444');
        px(tx + 4, HORIZON - 43, 1, 1, '#ef4444');
      }
    }

    // 遠景ビルの夜景窓
    if (nightVis > 0.2) {
      for (let bx = 6; bx < W - 6; bx += 10) {
        const block = Math.floor(bx / 10);
        const h = 6 + Math.floor(rnd(block * 5.3 + 2) * 18);
        for (let wy = HORIZON - h + 3; wy < HORIZON - 3; wy += 4) {
          if (rnd(bx * 3.1 + wy * 7.7) < nightVis * 0.65) {
            px(bx + 2, wy, 2, 1, rnd(bx + wy) > 0.75 ? '#93c5fd' : '#fde68a');
          }
          if (rnd(bx * 5.7 + wy * 2.9) < nightVis * 0.5) {
            px(bx + 6, wy, 2, 1, '#fef08a');
          }
        }
      }
    }
  }

  /** 遠景：東京タワー風シルエット（右寄り奥） */
  function drawTower(t: number) {
    const nightVis = ramp(t, 32, 39);
    const tt = Math.round(W * 0.71);
    const orange = nightVis > 0.3 ? '#ea580c' : '#c2410c';
    const white = nightVis > 0.3 ? '#f8fafc' : '#cbd5e1';
    px(tt, HORIZON - 40, 1, 10, white);
    px(tt - 1, HORIZON - 30, 3, 7, orange);
    px(tt - 2, HORIZON - 23, 5, 6, white);
    px(tt - 3, HORIZON - 17, 7, 7, orange);
    px(tt - 5, HORIZON - 10, 11, 4, orange);
    // 脚（あいだは抜けて背景が見える）
    px(tt - 5, HORIZON - 6, 3, 6, orange);
    px(tt + 3, HORIZON - 6, 3, 6, orange);
    if (nightVis > 0.3) {
      // 展望台の光＆頂上点滅
      px(tt - 2, HORIZON - 20, 5, 2, '#fef08a');
      if (Math.sin(t * 3.5 + 1) > 0) px(tt, HORIZON - 41, 1, 1, '#ef4444');
    }
  }

  /** 建物が飛び立ったあとの空き地（杭と立入禁止テープ） */
  function drawEmptyLot({ left, top, w, h }: Target) {
    const base = top + h;
    px(left, base - 2, w, 2, '#1b2438');
    for (let x = 0; x < w; x++) px(left + x, base - 5, 1, 1, x % 4 < 2 ? '#facc15' : '#111827');
    for (const x of [0, w - 1]) px(left + x, base - 7, 1, 7, '#94a3b8');
  }

  /** 押せる建物。左上と大きさは各 draw 関数の描画範囲に合わせる */
  const buildings = (t: number): Target[] => [
    { id: 'tower', kind: 'building', left: Math.round(W * 0.71) - 5, top: HORIZON - 41, w: 11, h: 41, draw: () => drawTower(t) },
    { id: 'depot', kind: 'building', left: Math.max(6, Math.round(W * 0.04)), top: 45, w: 36, h: 29, draw: () => drawDepot(t) },
    { id: 'station', kind: 'building', left: Math.round(W * 0.5) - 42, top: 41, w: 84, h: 33, draw: () => drawStationAndStand(t) },
  ];

  /** 左エリア：タクシー営業所（出庫・帰庫ベース） */
  function drawDepot(t: number) {
    const x = Math.max(6, Math.round(W * 0.04));
    const groundY = 74;
    const isNight = t >= 31 || t < 3;

    // 営業所建屋
    px(x, groundY - 26, 36, 26, '#27324a');
    px(x + 1, groundY - 25, 34, 24, '#33415c');
    // 上部サインバー（RYVEKT コバルト）
    px(x, groundY - 29, 36, 4, '#0f172a');
    px(x + 1, groundY - 28, 34, 2, isNight ? '#0055ff' : '#1d4ed8');
    // TAXI ドット文字風ハイライト
    for (let i = 0; i < 4; i++) {
      px(x + 5 + i * 7, groundY - 28, 4, 2, '#f8fafc');
    }
    // 2F 配車室ウィンドウ
    for (let i = 0; i < 4; i++) {
      px(x + 4 + i * 8, groundY - 21, 5, 5, isNight ? '#fde68a' : '#64748b');
    }
    // 1F 車庫シャッター（左）＋乗務員室ドア（右）
    px(x + 3, groundY - 12, 18, 12, '#1e293b');
    px(x + 4, groundY - 11, 16, 2, '#475569');
    px(x + 4, groundY - 8, 16, 2, '#475569');
    if (isNight) {
      // 営業所の温かい灯り
      px(x + 25, groundY - 11, 7, 11, '#fde68a');
      px(x + 26, groundY - 10, 5, 5, '#fef3c7');
    } else {
      px(x + 25, groundY - 11, 7, 11, '#475569');
    }
  }

  /** 中央エリア：都心駅ビル・ネオン看板・タクシー乗り場（TAXI STAND） */
  function drawStationAndStand(t: number) {
    const cx = Math.round(W * 0.5);
    const groundY = 74;
    const isNight = t >= 30;

    // 駅ビル本体
    px(cx - 38, groundY - 32, 76, 32, '#28334d');
    px(cx - 36, groundY - 30, 72, 28, '#364566');
    px(cx - 38, groundY - 33, 76, 2, '#cbd5e1');

    // ガラスファサード窓
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 10; col++) {
        const wx = cx - 32 + col * 6.5;
        const wy = groundY - 27 + row * 6;
        const lit = isNight ? rnd(row * 17 + col * 11 + 3) > 0.28 : false;
        px(wx, wy, 4, 4, lit ? (col % 3 === 0 ? '#bae6fd' : '#fde68a') : '#1e293b');
      }
    }

    // 縦ネオン看板（東京の夜の街並み）
    px(cx - 42, groundY - 30, 4, 18, '#0f172a');
    px(cx - 41, groundY - 29, 2, 16, isNight ? '#0055ff' : '#3b82f6');
    px(cx + 38, groundY - 26, 4, 15, '#0f172a');
    px(cx + 39, groundY - 25, 2, 13, isNight ? '#f59e0b' : '#d97706');

    // 駅エントランス＆タクシー乗り場キャノピー
    px(cx - 24, groundY - 10, 48, 2, '#e2e8f0');
    px(cx - 22, groundY - 8, 2, 8, '#94a3b8');
    px(cx + 20, groundY - 8, 2, 8, '#94a3b8');
    if (isNight) {
      // キャノピー下の明るい照明
      px(cx - 20, groundY - 8, 40, 2, '#fef08a');
    }

    // TAXI のりば標識ポール
    const poleX = cx + 26;
    px(poleX, groundY - 14, 1, 14, '#cbd5e1');
    px(poleX - 3, groundY - 16, 7, 5, '#0055ff');
    px(poleX - 2, groundY - 15, 5, 1, '#ffffff');
    px(poleX - 2, groundY - 13, 5, 1, '#fde047');
  }

  /** 右エリア：RestPilot 安全休憩所（P / REST・自販機・街路樹） */
  function drawRestBay(t: number, isResting: boolean) {
    const rx = Math.round(W * 0.84);
    const groundY = 74;
    const isNight = t >= 30;

    // 背景のポケットパーク低木・生垣
    px(rx - 22, groundY - 7, 44, 7, '#1e3a2f');
    px(rx - 20, groundY - 9, 40, 3, '#285240');

    // 街路樹（イチョウ／ケヤキ）
    const treeX = rx - 20;
    px(treeX, groundY - 16, 2, 16, '#4b3832');
    px(treeX - 5, groundY - 22, 12, 8, isNight ? '#1f4d3a' : '#3a7d5c');
    px(treeX - 3, groundY - 25, 8, 4, isNight ? '#286149' : '#4fa378');

    // P / REST 案内標識（RestPilot 休憩ベイの目印）
    const signX = rx - 11;
    px(signX, groundY - 17, 1, 17, '#cbd5e1');
    px(signX - 3, groundY - 21, 7, 7, isResting ? '#0055ff' : '#1d4ed8');
    // 白い「P」ドット
    px(signX - 1, groundY - 20, 1, 5, '#ffffff');
    px(signX, groundY - 20, 2, 1, '#ffffff');
    px(signX + 1, groundY - 19, 1, 1, '#ffffff');
    px(signX, groundY - 18, 2, 1, '#ffffff');
    // 休憩中は静かな青いインジケーターが脈打つ
    if (isResting && Math.sin(t * 3.2) > -0.2) {
      px(signX - 3, groundY - 23, 7, 1, '#60a5fa');
    }

    // 自販機（日本の夜の休憩所らしい温かい灯り）
    const vmX = rx + 14;
    px(vmX, groundY - 15, 9, 15, '#e2e8f0');
    px(vmX + 1, groundY - 14, 7, 7, isNight ? '#fef3c7' : '#cbd5e1');
    // 飲料のドット列
    px(vmX + 2, groundY - 13, 1, 2, '#ef4444');
    px(vmX + 4, groundY - 13, 1, 2, '#3b82f6');
    px(vmX + 6, groundY - 13, 1, 2, '#22c55e');
    px(vmX + 2, groundY - 10, 1, 2, '#f59e0b');
    px(vmX + 4, groundY - 10, 1, 2, '#0ea5e9');
    px(vmX + 6, groundY - 10, 1, 2, '#ef4444');
    // 下部パネル（青）＋取り出し口
    px(vmX + 1, groundY - 6, 7, 5, '#0055ff');
    px(vmX + 2, groundY - 4, 5, 2, '#0f172a');

    // ベンチ
    px(rx + 2, groundY - 5, 9, 2, '#92400e');
    px(rx + 3, groundY - 3, 1, 3, '#475569');
    px(rx + 9, groundY - 3, 1, 3, '#475569');

    // 停車ベイの白枠ライン（路面上）
    px(rx - 14, 76, 26, 1, '#94a3b8');
  }

  /** 街灯と夜間の光だまり */
  function drawStreetLamps(t: number) {
    const nightAmt = ramp(t, 28, 36);
    const positions = [0.22, 0.40, 0.66, 0.94];
    positions.forEach((ratio) => {
      const lx = Math.round(W * ratio);
      const baseY = 76;
      px(lx, baseY - 22, 1, 22, '#475569');
      px(lx, baseY - 22, 4, 1, '#64748b');
      px(lx + 3, baseY - 21, 2, 1, nightAmt > 0.2 ? '#fef08a' : '#94a3b8');
      if (nightAmt > 0.2) {
        // 路面への柔らかな光の反射
        g.fillStyle = `rgba(254, 240, 138, ${(0.16 * nightAmt).toFixed(2)})`;
        g.fillRect(lx - 4, baseY + 2, 14, 4);
        g.fillStyle = `rgba(254, 240, 138, ${(0.09 * nightAmt).toFixed(2)})`;
        g.fillRect(lx - 8, baseY + 6, 22, 6);
      }
    });
  }

  /** 道路の白線・横断歩道 */
  function drawRoadMarkings() {
    // 中央破線
    for (let x = 4; x < W; x += 14) {
      px(x, 91, 7, 1, '#94a3b8');
    }
    // 駅前の横断歩道
    const crossX = Math.round(W * 0.42);
    for (let y = 79; y <= 103; y += 4) {
      px(crossX, y, 8, 2, '#cbd5e1');
    }
  }

  /** ヘッドライトの光芒（夕方〜夜間） */
  function drawHeadlightBeam(x: number, y: number, right: boolean, nightAmt: number) {
    if (nightAmt <= 0.15) return;
    g.fillStyle = `rgba(254, 249, 195, ${(0.24 * nightAmt).toFixed(2)})`;
    if (right) {
      g.fillRect(Math.round(x + 8), Math.round(y - 4), 12, 3);
      g.fillStyle = `rgba(254, 249, 195, ${(0.11 * nightAmt).toFixed(2)})`;
      g.fillRect(Math.round(x + 18), Math.round(y - 5), 10, 5);
    } else {
      g.fillRect(Math.round(x - 20), Math.round(y - 4), 12, 3);
      g.fillStyle = `rgba(254, 249, 195, ${(0.11 * nightAmt).toFixed(2)})`;
      g.fillRect(Math.round(x - 28), Math.round(y - 5), 10, 5);
    }
  }

  /** RestPilot の事前休憩提案パルス（コバルトブルーの穏やかな波紋） */
  function drawRestPilotPulse(x: number, y: number, t: number) {
    const phase = (t * 2.2) % 1;
    const r = Math.round(4 + phase * 8);
    const alpha = (1 - phase) * 0.85;
    g.fillStyle = `rgba(0, 85, 255, ${alpha.toFixed(2)})`;
    // 上向きの小さな信号アーク（ドット描画）
    px(x - r, y - 10 - Math.round(phase * 3), 2, 1, `rgba(96, 165, 250, ${alpha.toFixed(2)})`);
    px(x + r - 1, y - 10 - Math.round(phase * 3), 2, 1, `rgba(96, 165, 250, ${alpha.toFixed(2)})`);
    px(x - Math.round(r * 0.5), y - 12 - Math.round(phase * 4), Math.max(2, r), 1, `rgba(0, 85, 255, ${alpha.toFixed(2)})`);
    // 頭上の小さなコバルトドット（端末通知のイメージ）
    px(x - 1, y - 11, 3, 2, '#0055ff');
    px(x, y - 11, 1, 1, '#93c5fd');
  }

  /** 休憩中の穏やかな Z / 回復パーティクル */
  function drawRestParticles(x: number, y: number, t: number) {
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.45 + i * 0.33) % 1;
      const py = y - 10 - p * 12;
      const pxPos = x + Math.sin(p * Math.PI * 2 + i) * 3;
      const col = i === 0 ? '#60a5fa' : '#bae6fd';
      if (p < 0.85) {
        px(pxPos, py, 2, 1, col);
        px(pxPos + 1, py + 1, 1, 1, col);
        px(pxPos, py + 2, 2, 1, col);
      }
    }
  }

  /** 主役タクシーの位置・向き・状態を時刻 t から計算 */
  function computeHero(t: number) {
    const depotX = Math.max(22, Math.round(W * 0.11));
    const standX = Math.round(W * 0.52);
    const restX = Math.round(W * 0.82);
    const farLaneY = 85; // 右行き（奥車線）
    const nearLaneY = 98; // 左行き（手前車線）
    const bayY = 78; // 休憩ベイ停車位置

    // 1) 0..7s: 営業所から出庫し、駅前乗り場へ（空車）
    if (t < 7) {
      return {
        x: mix(depotX, standX, ease(t, 0.5, 6.8)),
        y: farLaneY,
        right: true,
        state: 'vacant' as const,
        pulse: false,
      };
    }
    // 2) 7..10.5s: 駅前タクシー乗り場で客待ち・乗車
    if (t < 10.5) {
      return {
        x: standX,
        y: farLaneY,
        right: true,
        state: t < 9.2 ? ('vacant' as const) : ('occupied' as const),
        pulse: false,
      };
    }
    // 3) 10.5..18s: 乗客を乗せて東（右）へ出発（実車）
    if (t < 18) {
      return {
        x: mix(standX, W + 24, ramp(t, 10.5, 18)),
        y: farLaneY,
        right: true,
        state: 'occupied' as const,
        pulse: false,
      };
    }
    // 4) 18..27s: 折り返して西（左）へ流し営業（空車→実車）
    if (t < 27) {
      return {
        x: mix(W + 24, -24, ramp(t, 18, 27)),
        y: nearLaneY,
        right: false,
        state: t < 22 ? ('vacant' as const) : ('occupied' as const),
        pulse: false,
      };
    }
    // 5) 27..35s: 夕暮れ〜夜間、再び駅前へ戻る（実車→降車して空車）
    if (t < 35) {
      return {
        x: mix(-24, standX, ease(t, 27, 34.5)),
        y: farLaneY,
        right: true,
        state: t < 33.8 ? ('occupied' as const) : ('vacant' as const),
        pulse: false,
      };
    }
    // 6) 35..39.5s: 空車状態で注意時間帯前の事前休憩提案（RestPilot パルス）を受信し、休憩所へ移動
    if (t < 39.5) {
      const moveP = ease(t, 36.8, 39.5);
      return {
        x: mix(standX, restX, moveP),
        y: mix(farLaneY, bayY, ease(t, 38.2, 39.5)),
        right: true,
        state: 'vacant' as const,
        pulse: t >= 35.2 && t <= 38.6,
      };
    }
    // 7) 39.5..51.5s: 安全な休憩ベイに駐車して事前休憩・仮眠（22:30〜23:30）
    if (t < 51.5) {
      return {
        x: restX,
        y: bayY,
        right: true,
        state: 'resting' as const,
        pulse: false,
      };
    }
    // 8) 51.5..55.5s: 休憩終了・再開確認後に合流して右端へ
    if (t < 55.5) {
      return {
        x: mix(restX, W + 24, ease(t, 51.5, 55.5)),
        y: mix(bayY, farLaneY, ease(t, 51.5, 52.8)),
        right: true,
        state: 'vacant' as const,
        pulse: false,
      };
    }
    // 9) 55.5..64s: 深夜便を終えて左の営業所へ帰庫
    return {
      x: mix(W + 24, depotX, ease(t, 55.5, 62.5)),
      y: nearLaneY,
      right: false,
      state: 'vacant' as const,
      pulse: false,
    };
  }

  function render(time: number) {
    const t = ((time % LOOP) + LOOP) % LOOP;
    const nightAmt = ramp(t, 28, 36);
    const hero = computeHero(t);
    const isResting = hero.state === 'resting';

    drawBackdrop(t);
    g.drawImage(backdrop, 0, 0);
    drawSkyAndLandmarks(t);
    targets = buildings(t);
    targets.forEach((b) => (b.id === away ? drawEmptyLot(b) : b.draw()));
    drawRestBay(t, isResting);
    drawRoadMarkings();
    drawStreetLamps(t);

    const queue: { y: number; draw: () => void }[] = [];
    const add = (y: number, draw: () => void) => queue.push({ y, draw });

    const standX = Math.round(W * 0.52);
    const restX = Math.round(W * 0.82);

    // 駅前タクシー乗り場の乗客（朝・夕方に手を挙げて乗車）
    if (t >= 3 && t < 9.2) {
      const hailing = t >= 6.0;
      add(77, () => put(hailing ? passengers[0].hail : passengers[0].stand, standX + 10, 77, false));
    }
    if (t >= 24 && t < 39) {
      const hailing = t >= 29 && t < 34;
      add(77, () => put(hailing ? passengers[1].hail : passengers[1].stand, standX + 14, 77, false));
    }
    if (t >= 44 && t < 56) {
      add(77, () => put(passengers[2].stand, standX + 8, 77, false));
    }

    // 休憩中の乗務員（自販機前で一息）
    if (isResting && t >= 41 && t <= 49.5) {
      add(76, () => put(driverRest, restX + 18, 76, true));
    }

    const addTaxi = (id: string, sprite: Sprite, x: number, y: number, right: boolean, draw: () => void) => {
      if (id === away) return;
      const [left, top] = [Math.round(x - sprite.w / 2), Math.round(y - sprite.h)];
      targets.push({ id, kind: 'taxi', left, top, w: sprite.w, h: sprite.h, draw: () => put(sprite, x, y, right) });
      add(y, draw);
    };

    // 主役タクシー（RestPilot 搭載車）
    const sprite =
      hero.state === 'resting' ? heroResting : hero.state === 'occupied' ? heroOccupied : heroVacant;
    addTaxi('hero', sprite, hero.x, hero.y, hero.right, () => {
      if (hero.state !== 'resting') {
        drawHeadlightBeam(hero.x, hero.y, hero.right, nightAmt);
      }
      put(sprite, hero.x, hero.y, hero.right);
      if (hero.pulse) {
        drawRestPilotPulse(hero.x, hero.y, t);
      }
      if (hero.state === 'resting') {
        drawRestParticles(hero.x, hero.y, t);
      }
    });

    // 周囲を走る東京のタクシー群（2車線を自然に循環）
    const ambientCars = [
      { speed: 15, offset: 0.12, lane: 85, right: true, idx: 0 },
      { speed: 13, offset: 0.58, lane: 98, right: false, idx: 1 },
      { speed: 18, offset: 0.81, lane: 98, right: false, idx: 2 },
      { speed: 14, offset: 0.42, lane: 85, right: true, idx: 1 },
    ];
    ambientCars.forEach((car, n) => {
      const span = W + 64;
      const raw = ((t * car.speed + car.offset * span) % span + span) % span;
      const x = car.right ? raw - 32 : W + 32 - raw;
      // 主役タクシーと同一車線で重なりすぎないよう回避
      if (Math.abs(car.lane - hero.y) < 4 && Math.abs(x - hero.x) < 26) return;
      addTaxi(`car${n}`, fleetTaxis[car.idx], x, car.lane, car.right, () => {
        drawHeadlightBeam(x, car.lane, car.right, nightAmt);
        put(fleetTaxis[car.idx], x, car.lane, car.right);
      });
    });

    queue.sort((a, b) => a.y - b.y).forEach((q) => q.draw());

    // ループ境界のディザ暗転（NIGHT #0a1230 に滑らかに溶け込ませる）
    const dark = Math.max(ramp(t, 60.8, 63.8), 1 - ramp(t, 0, 1.8));
    if (dark > 0) {
      g.fillStyle = NIGHT;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (bayer(x, y) < dark) g.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  function resize() {
    const css = canvas.clientWidth || 360;
    const scale = css < 640 ? 2 : css < 1800 ? 3 : 4;
    W = Math.max(140, Math.ceil(css / scale));
    canvas.width = W;
    canvas.height = H;
    canvas.style.height = `${H * scale}px`;
    backdropKey = '';
  }

  /** ドット座標 (x, y) にあるもの。小さいタクシーは slop ドットぶん外側でも拾う */
  function targetAt(x: number, y: number, slop: number): Target | undefined {
    const hit = (pad: number) => (b: Target) =>
      b.id !== away && x >= b.left - pad && x < b.left + b.w + pad && y >= b.top - pad && y < b.top + b.h + pad;
    return (
      [...targets].reverse().find(hit(0)) ??
      targets.filter(hit(slop)).sort((a, b) => Math.abs(a.left + a.w / 2 - x) - Math.abs(b.left + b.w / 2 - x))[0]
    );
  }

  /** 飛ばすものを、いまの見た目のまま切り抜く */
  function cutOut({ id, kind, left, top, w, h, draw }: Target): Actor {
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    const screen = g;
    g = image.getContext('2d')!;
    g.translate(-left, -top);
    draw();
    g = screen;
    return { id, kind, left, top, image };
  }

  const pick = (x: number, y: number, slop: number) => {
    const target = targetAt(x, y, slop);
    return target ? cutOut(target) : null;
  };
  const pickById = (id: string) => {
    const target = targets.find((b) => b.id === id);
    return target ? cutOut(target) : null;
  };

  /** 飛び立ったものをシーンから外す。null で元に戻す */
  const setAway = (id: string | null) => {
    away = id;
  };

  resize();
  return { render, resize, pick, pickById, setAway, canPick: (x: number, y: number, slop: number) => Boolean(targetAt(x, y, slop)) };
}
