/**
 * フッターのピクセルアニメーション「日本の受験戦争」。
 * 2月25日（国公立大学 前期日程試験日）の東京を1日のタイムラプスで描く 64 秒ループ。
 * 左=予備校ビル・深夜の勉強マンション、奥=始発電車が走る高架、中央=赤門・レンガ校舎・時計台、右=合格発表掲示板と祝祭広場。
 * 描画はすべて時刻 t(秒) の純関数。空の上端色 NIGHT (#0a1230) はフッター背景と同色。
 */

export const LOOP = 64;
const H = 120;
const HORIZON = 66;
export const NIGHT = '#0a1230'; // フッター背景と同色

type Pal = Record<string, string>;
type Sprite = { r: HTMLCanvasElement; l: HTMLCanvasElement; w: number; h: number };

// ---------- math ----------
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (t: number, a: number, b: number) => {
  const p = ramp(t, a, b);
  return p * p * (3 - 2 * p);
};
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// ---------- sprites (右向き基準) ----------
// 受験生（冬コート＋マフラー＋リュック＋一部ハチマキ）
const STUDENT_BODY = [
  '...kkk..',
  '..khhk..',
  '..kffk..',
  '..ssss..',
  '.bcccc..',
  '.bcccc..',
  '..cccc..',
];
const STUDENT_LEGS = [
  ['..t..t..', '.k....k.'],
  ['...tt...', '...kk...'],
];
// バンザイ受験生（合格発表で両手を上げる）
const BANZAI_BODY = [
  '.f.kk.f.',
  '.c.hh.c.',
  '..cffc..',
  '...ss...',
  '..cccc..',
  '..cccc..',
  '...tt...',
  '..k..k..',
];
// 応援団・予備校講師（必勝旗を掲げる）
const CHEER_BODY = [
  '...kk...',
  '..khhk..',
  '..kffk..',
  '..ccccf.',
  '..cccc..',
  '..cccc..',
  '..t..t..',
  '..k..k..',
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
  [0, '#0f1b45', '#1e2f63', 0.38],   // 00:30 深夜の追い込み
  [10, '#182b60', '#3d4f82', 0.52],  // 04:30 夜明け前
  [17, '#34589c', '#f2b885', 0.85],  // 06:40 冬の朝焼け
  [25, '#2b5eb2', '#c8dff0', 1.0],   // 08:30 試験会場の朝
  [41, '#3165ba', '#d7e6f2', 1.0],   // 14:30 試験本番の冬晴れ
  [48, '#53458a', '#f29559', 0.86],  // 17:00 夕焼けの帰り道
  [54, '#242458', '#6e3f6e', 0.55],  // 18:40 夕暮れ
  [59, '#121b44', '#222c5c', 0.42],  // 20:30 合格発表の夜
  [64, '#0f1b45', '#1e2f63', 0.38],  // 23:30 静かな夜へループ
];

// 24時間時計（分単位: 30=00:30 〜 1410=23:30）
const CLOCK: [number, number][] = [
  [0, 30],     // 00:30 深夜勉強
  [12, 330],   // 05:30 始発準備
  [24, 510],   // 08:30 開門・入場
  [36, 750],   // 12:30 試験中
  [46, 990],   // 16:30 試験終了
  [53, 1140],  // 19:00 合格発表
  [64, 1410],  // 23:30 深夜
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
  const g = canvas.getContext('2d')!;

  // 受験生バリエーション（紺コート・チャコール・黒学ラン＋赤/青/白マフラー＋一部白ハチマキ）
  const studentVariants = [
    { k: '#181a26', h: '#f4f4f5', f: '#ecc09c', s: '#d63b3b', c: '#1f2942', b: '#374151', t: '#1e2538' }, // 白ハチマキ＋赤マフラー
    { k: '#181a26', h: '#181a26', f: '#ecc09c', s: '#2f65d6', c: '#272a36', b: '#4b5563', t: '#1c1f2b' }, // 青マフラー
    { k: '#181a26', h: '#f4f4f5', f: '#e6b48c', s: '#e5e7eb', c: '#1b2030', b: '#1e3a8a', t: '#161a26' }, // 白ハチマキ＋白マフラー
    { k: '#181a26', h: '#181a26', f: '#ecc09c', s: '#d97706', c: '#322b38', b: '#27272a', t: '#221f29' }, // からし色マフラー
  ].map((pal) => ({
    walk: STUDENT_LEGS.map((legs) => makeSprite([...STUDENT_BODY, ...legs], pal)),
    banzai: makeSprite(BANZAI_BODY, pal),
  }));

  const cheerSprite = makeSprite(CHEER_BODY, {
    k: '#181a26',
    h: '#ffffff',
    f: '#ecc09c',
    c: '#0f2966',
    t: '#181a26',
  });

  let W = 0;
  let backdrop = document.createElement('canvas');
  let backdropKey = '';

  const px = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  const put = (s: Sprite, x: number, y: number, right: boolean) =>
    g.drawImage(right ? s.r : s.l, Math.round(x - s.w / 2), Math.round(y - s.h));

  /** 空・遠景の東京スカイライン・校庭の舗装（0.5秒キャッシュ） */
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

    const SKYLINE = lit('#2c3a5e');
    const SKYLINE2 = lit('#3c4c73');
    const PAVEMENT = [lit('#7d8594'), lit('#6c7482'), lit('#8f97a6')];
    const ROAD = [lit('#474f5e'), lit('#3b4250')];
    const CURB = lit('#aeb6c4');

    // 遠景ビルの高さプロフィール
    const skylineY = (x: number) => {
      const block = Math.floor(x / 11);
      const h = 4 + Math.floor(rnd(block * 3.7 + 1) * 14);
      return HORIZON - h;
    };

    for (let x = 0; x < W; x++) {
      const sy = skylineY(x);
      for (let y = 0; y < H; y++) {
        const d = bayer(x, y);
        let c: number[];
        if (y < sy) {
          const v = clamp(y / HORIZON) * BANDS;
          const i = Math.floor(v);
          c = bands[Math.min(BANDS, i + (v - i > d ? 1 : 0))];
        } else if (y < HORIZON) {
          c = (Math.floor(x / 11) % 2 === 0 ? SKYLINE : SKYLINE2);
        } else if (y < 76) {
          // 構内アプローチ（石畳）
          const tile = ((Math.floor(x / 5) + Math.floor(y / 3)) & 1) === 0;
          c = PAVEMENT[tile ? 0 : 1];
        } else if (y === 76 || y === 77) {
          c = CURB;
        } else if (y < 104) {
          // キャンパス前の大通り（アスファルト）
          const n = rnd(x * 2.3 + y * 41.7);
          c = ROAD[n < 0.12 ? 0 : 1];
        } else {
          // 手前歩道（点字ブロック風のライン）
          const n = rnd(x * 5.1 + y * 19.3);
          c = PAVEMENT[y === 108 && (x % 4 < 3) ? 2 : n < 0.2 ? 0 : 1];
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

  /** 星と冬の太陽・月 */
  function skyBodies(t: number) {
    // 深夜・夜の星
    const nightVis = Math.max(1 - ramp(t, 10, 18), ramp(t, 52, 58));
    if (nightVis > 0.1) {
      for (let i = 0; i < 24; i++) {
        const sx = Math.floor(rnd(i * 17 + 3) * W);
        const sy = 6 + Math.floor(rnd(i * 29 + 7) * 34);
        const twinkle = Math.sin(t * 2.5 + i * 1.9) > -0.2;
        if (twinkle && rnd(i + 99) < nightVis) {
          px(sx, sy, 1, 1, i % 4 === 0 ? '#9ec5ff' : '#e6eeff');
        }
      }
    }
    // 冬の太陽（朝〜夕方）
    if (t > 15 && t < 51) {
      const p = ramp(t, 15, 51);
      const sx = W * mix(0.84, 0.14, p);
      const sy = 50 - Math.sin(p * Math.PI) * 30;
      const r = 4;
      const col = p > 0.78 || p < 0.12 ? '#ffb973' : '#fff7dc';
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++)
          if (i * i + j * j <= r * r + 1) px(sx + i, sy + j, 1, 1, col);
    }
  }

  /** 高架線と通勤・通学電車（冬の始発〜朝ラッシュ・夕方の帰り） */
  function drawViaductAndTrain(t: number) {
    const vy = HORIZON + 2;
    // 高架橋の桁と橋脚
    px(0, vy, W, 3, '#2d374d');
    px(0, vy + 3, W, 1, '#1d2436');
    for (let x = 14; x < W; x += 28) {
      px(x, vy + 4, 3, 6, '#273145');
    }

    // 電車が走る時間帯（朝の通学ラッシュ t=11..27 と夕方の帰宅 t=44..54）
    const drawTrain = (progress: number, dir: 1 | -1, stripe: string) => {
      const len = 54;
      const startX = dir === 1 ? -len : W + 4;
      const endX = dir === 1 ? W + 4 : -len;
      const tx = Math.round(mix(startX, endX, progress));
      // 3両編成
      for (let car = 0; car < 3; car++) {
        const cx = tx + car * 18;
        px(cx, vy - 5, 16, 5, '#d8dee8');
        px(cx, vy - 2, 16, 1, stripe); // 路線帯（山手グリーン / 中央オレンジ）
        for (let w = 0; w < 4; w++) {
          px(cx + 2 + w * 3, vy - 4, 2, 2, t < 20 || t > 47 ? '#ffe394' : '#4a6b8a');
        }
      }
      // ヘッドライト
      const headX = dir === 1 ? tx + 52 : tx - 2;
      px(headX, vy - 2, 2, 1, '#fff3b0');
    };

    if (t >= 11 && t <= 26) {
      drawTrain(ramp(t, 11, 20), 1, '#4ca64c');
      if (t >= 16) drawTrain(ramp(t, 16, 26), -1, '#e87424');
    }
    if (t >= 44 && t <= 54) {
      drawTrain(ramp(t, 44, 54), -1, '#4ca64c');
    }
  }

  /** 左側: 予備校ビル＆深夜の勉強マンション */
  function drawCramSchool(t: number) {
    const baseX = Math.max(8, Math.round(W * 0.04));
    const groundY = 76;
    const isDark = t < 18 || t > 48;

    // 予備校メインビル（幅 34, 高さ 44）
    const bx = baseX;
    const by = groundY - 44;
    px(bx, by, 34, 44, '#2f3a52');
    px(bx + 1, by + 1, 32, 42, '#3b4863');
    // 屋上看板（青い RYVEKT 調のアクセント帯＋赤い「必勝」サイン）
    px(bx + 3, by - 7, 28, 7, '#0f172a');
    px(bx + 4, by - 6, 26, 5, isDark ? '#0055ff' : '#1d4ed8');
    // 看板の文字風ドットパターン（予備校・特訓）
    for (let k = 0; k < 5; k++) {
      px(bx + 6 + k * 5, by - 5, 3, 3, '#ffffff');
    }

    // 勉強部屋の窓（深夜0〜16秒に黄色く灯り、朝に向けて少しずつ消灯・また夜に点灯）
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 5; col++) {
        const wx = bx + 4 + col * 6;
        const wy = by + 4 + row * 6;
        const seed = rnd(row * 13 + col * 7 + 5);
        // 深夜はほとんど点灯、昼は暗色ガラス、夜は再び点灯
        const litMorning = t < 18 && (seed > ramp(t, 8, 17) * 0.85);
        const litEvening = t > 47 && seed < ramp(t, 47, 55);
        const flicker = Math.sin(t * 1.3 + seed * 20) > -0.85;
        const on = (litMorning || litEvening) && flicker;
        px(wx, wy, 4, 4, on ? '#ffd978' : '#232c40');
        // 机に向かうシルエット
        if (on && seed > 0.35) {
          px(wx + 1, wy + 2, 2, 2, '#6b4c24');
        }
      }
    }

    // 隣の自習室マンション（幅 22, 高さ 30）
    const mx = bx + 38;
    const my = groundY - 30;
    if (mx + 22 < W * 0.34) {
      px(mx, my, 22, 30, '#444e63');
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          const seed = rnd(row * 19 + col * 11 + 31);
          const on = (t < 17 && seed > 0.2) || (t > 49 && seed > 0.3);
          px(mx + 3 + col * 6, my + 3 + row * 6, 4, 4, on ? '#ffe299' : '#262f42');
        }
      }
    }
  }

  /** 中央: 大学レンガ本館・時計台・赤門（試験会場） */
  function drawUniversity(t: number) {
    const cx = Math.round(W * 0.5);
    const gy = 76;
    const examActive = t >= 26 && t <= 45;
    const isNight = t < 17 || t > 50;

    // レンガ本館（左右の翼）
    px(cx - 46, gy - 26, 92, 26, '#8a4638');
    px(cx - 44, gy - 24, 88, 22, '#9e5444');
    // 石造りの水平帯
    px(cx - 46, gy - 26, 92, 2, '#cfc8bc');
    px(cx - 46, gy - 14, 92, 1, '#cfc8bc');

    // 試験会場の窓
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < 4; k++) {
        const wx = cx + side * (16 + k * 7) - 2;
        for (let row = 0; row < 2; row++) {
          const wy = gy - 21 + row * 9;
          const lit = examActive || (isNight && rnd(k * 7 + row * 3) > 0.55);
          px(wx, wy, 4, 6, lit ? '#fff0c2' : '#2c3547');
          // 試験中に机に向かう受験生シルエット
          if (examActive) {
            px(wx + 1, wy + 3, 2, 3, '#3c4352');
          }
        }
      }
    }

    // 中央の時計台（安田講堂 / 大岡山本館風のシンボリックな塔）
    px(cx - 11, gy - 48, 22, 48, '#7a3c30');
    px(cx - 9, gy - 46, 18, 46, '#964e3e');
    px(cx - 12, gy - 49, 24, 2, '#d8d2c7');
    px(cx - 7, gy - 53, 14, 4, '#6b3328');
    px(cx - 1, gy - 58, 2, 5, '#cfc8bc'); // 避雷針

    // 文字盤と動く針
    px(cx - 4, gy - 42, 8, 8, '#f8fafc');
    px(cx - 3, gy - 41, 6, 6, '#ffffff');
    const hourAngle = (t / LOOP) * Math.PI * 4 - Math.PI / 2;
    const minAngle = (t / LOOP) * Math.PI * 24 - Math.PI / 2;
    px(cx + Math.round(Math.cos(hourAngle) * 2), gy - 38 + Math.round(Math.sin(hourAngle) * 2), 1, 1, '#09090b');
    px(cx + Math.round(Math.cos(minAngle) * 3), gy - 38 + Math.round(Math.sin(minAngle) * 3), 1, 1, '#0055ff');
    px(cx, gy - 38, 1, 1, '#09090b');

    // 赤門（正門ゲート・手前に立つ朱色の門）
    const gateY = gy + 2;
    px(cx - 16, gateY - 13, 3, 13, '#b82d25');
    px(cx + 13, gateY - 13, 3, 13, '#b82d25');
    px(cx - 19, gateY - 15, 38, 3, '#c9362c');
    px(cx - 21, gateY - 17, 42, 2, '#242938'); // 瓦屋根
    px(cx - 17, gateY - 19, 34, 2, '#343c52');
    // 試験会場の立て看板（「試験場」）
    px(cx + 19, gateY - 10, 5, 10, '#f4f4f5');
    px(cx + 20, gateY - 9, 3, 7, '#ffffff');
    px(cx + 21, gateY - 8, 1, 5, '#09090b');

    // 試験中の「集中スパーク」（数式・鉛筆のひらめきを表現する極小ピクセル）
    if (examActive) {
      for (let i = 0; i < 8; i++) {
        const phase = (t * 0.9 + i * 0.43) % 2.4;
        if (phase < 1.6) {
          const sx = cx - 34 + ((i * 19) % 68);
          const sy = gy - 28 - phase * 10;
          px(sx, sy, 1, 1, i % 2 === 0 ? '#7cb0ff' : '#fff3b0');
        }
      }
    }
  }

  /** 右側: 合格発表掲示板（照明付き） */
  function drawResultsBoard(t: number) {
    const rx = Math.round(W * 0.82);
    const gy = 76;
    const revealed = t >= 51 && t <= 62.5;

    // 掲示板の支柱とボード本体
    px(rx - 18, gy - 18, 2, 18, '#475569');
    px(rx + 16, gy - 18, 2, 18, '#475569');
    px(rx - 20, gy - 22, 40, 15, '#1e293b');
    px(rx - 19, gy - 21, 38, 13, revealed ? '#f8fafc' : '#cbd5e1');

    // 上部タイトル帯（赤／紺）
    px(rx - 19, gy - 21, 38, 3, revealed ? '#0055ff' : '#475569');

    if (revealed) {
      // 合格番号のドットグリッド（黄金・紺の受験番号がずらり）
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 7; col++) {
          const bx = rx - 16 + col * 5;
          const by = gy - 16 + row * 3;
          px(bx, by, 3, 1, (row + col) % 5 === 0 ? '#0055ff' : '#0f172a');
        }
      }
      // 投光器のスポットライト
      px(rx - 12, gy - 25, 3, 2, '#fff5cc');
      px(rx + 9, gy - 25, 3, 2, '#fff5cc');
      // 柔らかな光のハイライト
      for (let k = -16; k <= 16; k += 4) {
        px(rx + k, gy - 23, 2, 1, 'rgba(255,245,204,0.45)');
      }
    }
  }

  /** 街路樹（冬木立 → 合格発表時にほんのり桜色の蕾） */
  function drawTrees(t: number) {
    const bloom = ramp(t, 52, 57);
    const positions = [0.27, 0.34, 0.66, 0.72, 0.94];
    positions.forEach((u, idx) => {
      const tx = Math.round(W * u);
      const ty = 77;
      // 幹と枝
      px(tx, ty - 14, 2, 14, '#3b2e2a');
      px(tx - 4, ty - 12, 4, 1, '#3b2e2a');
      px(tx + 2, ty - 14, 4, 1, '#3b2e2a');
      px(tx - 3, ty - 17, 3, 1, '#3b2e2a');
      px(tx + 1, ty - 18, 3, 1, '#3b2e2a');
      // 冬の雪化粧 or 桜の蕾
      for (let k = 0; k < 10; k++) {
        const ox = Math.round((rnd(idx * 17 + k) - 0.5) * 12);
        const oy = -11 - Math.round(rnd(idx * 23 + k + 5) * 9);
        if (bloom > 0.2) {
          px(tx + ox, ty + oy, 2, 1, k % 2 === 0 ? '#f9a8d4' : '#fbcfe8');
        } else if (t > 14 && t < 44) {
          px(tx + ox, ty + oy, 1, 1, '#e2e8f0');
        }
      }
    });
  }

  /** 応援旗（必勝バナー） */
  function drawFlag(x: number, y: number, t: number, color: string) {
    px(x, y - 16, 1, 16, '#cbd5e1');
    const wave = Math.round(Math.sin(t * 7 + x) * 1.2);
    px(x + 1, y - 16, 5, 4, color);
    px(x + 6, y - 16 + wave, 4, 4, color);
    // 白い文字ドット（「必勝」）
    px(x + 2, y - 15, 2, 2, '#ffffff');
    px(x + 6, y - 15 + wave, 2, 2, '#ffffff');
  }

  /** 冬の雪 & 合格発表後の桜吹雪 */
  function drawWeather(t: number) {
    // 雪（朝〜試験中）
    const snowIntensity = ramp(t, 8, 16) * (1 - ramp(t, 36, 44));
    if (snowIntensity > 0.05) {
      const count = Math.round(W * 0.22 * snowIntensity);
      for (let i = 0; i < count; i++) {
        const sx = ((rnd(i * 13 + 1) * W + t * (4 + rnd(i) * 5) + Math.sin(t + i) * 3) % W + W) % W;
        const sy = (rnd(i * 29 + 7) * H + t * (7 + rnd(i + 5) * 6)) % H;
        px(sx, sy, 1, 1, i % 3 === 0 ? '#ffffff' : '#cbd5e1');
      }
    }

    // 桜吹雪・紙吹雪（合格発表の祝祭 t=52..63）
    const petalIntensity = ramp(t, 52, 55) * (1 - ramp(t, 61, 63.5));
    if (petalIntensity > 0.05) {
      const count = Math.round(W * 0.26 * petalIntensity);
      for (let i = 0; i < count; i++) {
        const sx = ((rnd(i * 19 + 4) * W + t * (6 + rnd(i + 2) * 5) + Math.sin(t * 2 + i) * 4) % W + W) % W;
        const sy = (rnd(i * 31 + 9) * H + t * (5 + rnd(i + 8) * 5)) % H;
        const col = i % 5 === 0 ? '#93c5fd' : i % 2 === 0 ? '#f9a8d4' : '#fce7f3';
        px(sx, sy, 1, 1, col);
      }
    }
  }

  function render(rawT: number) {
    const t = ((rawT % LOOP) + LOOP) % LOOP;
    drawBackdrop(t);
    g.drawImage(backdrop, 0, 0);

    skyBodies(t);
    drawViaductAndTrain(t);
    drawCramSchool(t);
    drawUniversity(t);
    drawResultsBoard(t);
    drawTrees(t);

    const cx = Math.round(W * 0.5);
    const rx = Math.round(W * 0.82);

    // 道路の白線
    for (let x = 4; x < W; x += 14) {
      px(x, 90, 7, 1, '#94a3b8');
    }

    // Y座標ソート描画キュー
    const queue: { y: number; draw: () => void }[] = [];
    const add = (y: number, draw: () => void) => queue.push({ y, draw });
    const step = (seed: number) => Math.floor(t * 5 + seed) & 1;

    // 1) 朝の応援隊（赤門の左右で必勝旗を振る t=14..28）
    if (t >= 13 && t <= 29) {
      const cheerLeft = cx - 26;
      const cheerRight = cx + 26;
      add(82, () => {
        put(cheerSprite, cheerLeft, 82, true);
        drawFlag(cheerLeft + 3, 82, t, '#dc2626');
      });
      add(82, () => {
        put(cheerSprite, cheerRight, 82, false);
        drawFlag(cheerRight - 5, 82, t + 0.5, '#0055ff');
      });
    }

    // 2) 受験生の行進（朝: 左右から赤門へ入場 t=10..28）
    if (t >= 9 && t <= 29) {
      const count = Math.max(10, Math.round(W / 24));
      for (let i = 0; i < count; i++) {
        const fromLeft = i % 2 === 0;
        const startT = 9.5 + (i / count) * 11;
        const p = ramp(t, startT, startT + 8.5);
        if (p <= 0 || p >= 1) continue;
        const startX = fromLeft ? -8 : W + 8;
        const x = mix(startX, cx + (fromLeft ? -2 : 2), ease(p, 0, 1));
        const laneY = 82 + (i % 4) * 5;
        const v = studentVariants[i % studentVariants.length];
        add(laneY, () => put(v.walk[step(i)], x, laneY, fromLeft));
      }
    }

    // 3) 夕方の帰宅（赤門から左右へ散っていく t=44..52）
    if (t >= 44 && t <= 53) {
      const count = Math.max(8, Math.round(W / 28));
      for (let i = 0; i < count; i++) {
        const goRight = i % 2 === 0;
        const startT = 44 + (i / count) * 4;
        const p = ramp(t, startT, startT + 6.5);
        if (p <= 0 || p >= 1) continue;
        const x = mix(cx, goRight ? rx - 6 : -8, p);
        const laneY = 84 + (i % 3) * 6;
        const v = studentVariants[i % studentVariants.length];
        add(laneY, () => put(v.walk[step(i + 3)], x, laneY, goRight));
      }
    }

    // 4) 合格発表＆バンザイ・胴上げ（右広場 t=51..63）
    if (t >= 51 && t <= 63) {
      const crowd = 7;
      for (let i = 0; i < crowd; i++) {
        const sx = rx - 18 + i * 6;
        const sy = 84 + (i % 2) * 5;
        const v = studentVariants[i % studentVariants.length];
        const jump = Math.abs(Math.sin(t * 6 + i * 1.1)) * 2.5;
        add(sy, () => put(v.banzai, sx, sy - jump, i < 3));
      }
      // 胴上げ（中央の1人が宙に舞う！）
      const toss = Math.abs(Math.sin(t * 3.8)) * 9;
      add(83, () => {
        const tx = rx;
        const ty = 73 - toss;
        // 横向きに宙に浮く受験生シルエット
        px(tx - 4, ty, 8, 3, '#1f2942');
        px(tx - 5, ty, 2, 2, '#ecc09c');
        px(tx - 5, ty, 1, 1, '#ffffff'); // 白ハチマキ
        px(tx + 4, ty + 1, 2, 2, '#181a26');
      });
    }

    queue.sort((a, b) => a.y - b.y).forEach((q) => q.draw());
    drawWeather(t);

    // 深夜のディザ暗転（ループの継ぎ目を NIGHT #0a1230 に溶け込ませる）
    const dark = Math.max(ramp(t, 60.5, 63.8), 1 - ramp(t, 0, 2.0));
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

  resize();
  return { render, resize };
}
