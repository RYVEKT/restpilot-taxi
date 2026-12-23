/**
 * フッターで押したタクシーや建物が、ロケット噴射で月へ飛ぶショー（Web のみ）。
 * 画面に固定したキャンバスを重ねて描き、機体を追ってページ先頭まで自動スクロールする。
 * 先頭では上から月面が降りてきて、機体は宙返りして月面に着陸し、最後は月ごと上へ去る。
 * 座標はフッターのドット単位。縦はフッターシーンの上端を 0 とし、上がマイナス。
 */
import { NIGHT, bayer, clamp, ease, mix, ramp, rnd, type Actor } from './taxiScene';

const SCENE_ROWS = 120;
const POP = 0.45; // ブースターが出る
const LIFT = 1.35; // 離昇
const FLIP = 0.9; // 宙返り
const LAND = 1.7; // 逆噴射で降下
const STAY = 3.4; // 月面にとどまる
const EXIT = 1.2; // 月ごと退場
const FOCUS = 0.62; // 機体を画面の上から何割の高さに保つか

// ---------- flight plan ----------
export type Plan = {
  /** 機体の中心の縦位置：地上・月面手前・月面 */
  ground: number;
  hover: number;
  landed: number;
  fromX: number;
  toX: number;
  climb: number;
};

export function planFlight(o: {
  ground: number;
  fromX: number;
  height: number;
  /** ページ先頭まで戻したときの画面上端 */
  topY: number;
  rows: number;
  width: number;
}): Plan & { surface: number } {
  const surface = Math.round(clamp(o.rows * 0.2, 18, 62));
  const landed = surface + o.height / 2 - 1;
  const hover = Math.max(landed + 12, Math.min(landed + 70, o.rows * (FOCUS - 0.02)));
  return {
    surface,
    ground: o.ground,
    hover: o.topY + hover,
    landed: o.topY + landed,
    fromX: o.fromX,
    toX: Math.round(o.width * (o.width < 240 ? 0.5 : 0.62)),
    climb: clamp((o.ground - o.topY - hover) / 190, 3.6, 7),
  };
}

export const touchdownAt = (p: Plan) => LIFT + p.climb + FLIP + LAND;
export const durationOf = (p: Plan) => touchdownAt(p) + STAY + EXIT;

/** 離昇から s 秒後の位置・向き・噴射の強さ */
export function flightAt(p: Plan, s: number) {
  const top = LIFT + p.climb;
  const touch = touchdownAt(p);
  // 加速 40%・減速 35% の台形速度
  const u = ramp(s, LIFT, top);
  const [acc, dec] = [0.4, 0.35];
  const v = 1 / (1 - (acc + dec) / 2);
  const climbed = u < acc ? (v * u * u) / (2 * acc) : u < 1 - dec ? v * (u - acc / 2) : 1 - (v * (1 - u) ** 2) / (2 * dec);
  const down = 1 - (1 - ramp(s, top + FLIP, touch)) ** 2;
  const y = s < top ? mix(p.ground, p.hover, climbed) : mix(p.hover, p.landed, down);
  const angle = s >= top + FLIP ? Math.PI : Math.PI * ease(s, top, top + FLIP);
  const thrust =
    s < LIFT
      ? 0.55 * ramp(s, POP, LIFT)
      : s < top
        ? 1 - 0.75 * ramp(u, 0.7, 1)
        : s < top + FLIP || s >= touch
          ? 0
          : 0.75 - 0.3 * ramp(s, touch - 0.4, touch);
  return { x: mix(p.fromX, p.toX, ease(u, 0.1, 0.95)), y, angle, thrust };
}

/** 月面の出具合。0=画面の上に隠れている、1=降りきった */
export const moonAt = (p: Plan, s: number) =>
  ease(s, LIFT + p.climb - 1.7, LIFT + p.climb + 0.1) * (1 - ease(s, touchdownAt(p) + STAY, durationOf(p)));

// ---------- drawing ----------
const FLAME = ['#fff7d6', '#fde047', '#f59e0b', '#ea580c'];
const BOOSTER = [
  '..rrr..',
  '.rrrrr.',
  '.wwwws.',
  '.wwwws.',
  '.wwwws.',
  '.rrrrr.',
  '.wwwws.',
  '.wbbws.',
  '.wbbws.',
  '.wwwws.',
  '.wwwws.',
  '.wwwws.',
  '.wwwws.',
  '.rrrrr.',
  '.wwwws.',
  'swwwwss',
  'sskkkss',
  '..kkk..',
];
const NOZZLE = ['.ss.', 'kssk', 'kkkk'];
const PARTS: Record<string, string> = { r: '#ef4444', w: '#f8fafc', s: '#a8b4c8', b: '#0055ff', k: '#1e293b' };
const FLAG = ['pbbbbbbbb', 'pbbwwbbbb', 'pbbwbwbbb', 'pbbwwbbbb', 'pbbwbwbb.', 'pbbbbbb..', 'p........', 'p........', 'p........', 'p........', 'p........'];

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

function dots(g: CanvasRenderingContext2D, rows: string[], x: number, y: number, pal: Record<string, string>) {
  rows.forEach((row, dy) =>
    [...row].forEach((ch, dx) => {
      if (!pal[ch]) return;
      g.fillStyle = pal[ch];
      g.fillRect(x + dx, y + dy, 1, 1);
    })
  );
}

/** 押されたものにブースターを付けた機体。pop=0 で収納、1 で展開 */
function buildCraft(actor: Actor) {
  const { width: w, height: h } = actor.image;
  const taxi = actor.kind === 'taxi';
  const side = taxi ? 1 : 9;
  const [W, H] = [w + side * 2, h + 1 + (taxi ? 4 : 1)];
  // 噴射口：中心からの横位置と炎の太さ
  const engines: [number, number][] = taxi
    ? [[-5, 4], [5, 4]]
    : [[-(w / 2 + 4), 5], [w / 2 + 4, 5], ...(w > 30 ? [-w / 4, 0, w / 4] : [0]).map((x): [number, number] => [x, 7])];

  const compose = (pop: number) => {
    const [body, b] = sheet(W, H);
    if (taxi) {
      for (const [x] of engines) dots(b, NOZZLE, Math.round(W / 2 + x - 2), h - 2 + Math.round(pop * 3), PARTS);
    } else {
      const y = 1 + h - Math.round(BOOSTER.length * pop);
      dots(b, BOOSTER, 1, y, PARTS);
      dots(b, BOOSTER, W - 8, y, PARTS);
      if (pop === 1) {
        // 機体とブースターをつなぐ支柱
        b.fillStyle = PARTS.k;
        for (const dy of [4, 12]) {
          b.fillRect(7, y + dy, 3, 1);
          b.fillRect(W - 10, y + dy, 3, 1);
        }
      }
    }
    b.drawImage(actor.image, side, 1);
    // 白いページの上でも形が読めるよう、紺でふちどる
    const [shade, d] = sheet(W, H);
    d.drawImage(body, 0, 0);
    d.globalCompositeOperation = 'source-in';
    d.fillStyle = '#16213f';
    d.fillRect(0, 0, W, H);
    const [out, o] = sheet(W, H);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) o.drawImage(shade, dx, dy);
    o.drawImage(body, 0, 0);
    return out;
  };
  const cache = new Map<number, HTMLCanvasElement>();
  const image = (pop: number) => {
    const key = Math.round(pop * 18) / 18;
    const hit = cache.get(key) ?? compose(key);
    cache.set(key, hit);
    return hit;
  };
  return { w: W, h: H, taxi, engines, image, x: actor.left + w / 2, y: actor.top - 1 + H / 2 };
}

/** 月の空：上は夜空、下端はディザでページに溶ける */
function buildSpace(W: number, rows: number) {
  const h = Math.round(rows * 0.9);
  const [c, g] = sheet(W, h);
  g.fillStyle = NIGHT;
  const fade = Math.round(h * 0.3);
  g.fillRect(0, 0, W, h - fade);
  for (let y = h - fade; y < h; y++) {
    for (let x = 0; x < W; x++) if (bayer(x, y) > ramp(y, h - fade, h)) g.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < (W * h) / 420; i++) {
    g.fillStyle = i % 5 === 0 ? '#93c5fd' : i % 7 === 0 ? '#fde68a' : '#e2e8f0';
    g.fillRect(Math.floor(rnd(i * 19 + 5) * W), Math.floor(rnd(i * 31 + 11) * (h - fade)), 1, 1);
  }
  return c;
}

/** 天井からせり出す月面。着陸点 cx の両脇 flat ドットは平ら */
function buildMoon(W: number, surface: number, cx: number, flat: number) {
  const [c, g] = sheet(W, surface + 2);
  const dot = (x: number, y: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  };
  const edge = (x: number) => {
    const d = Math.max(0, Math.abs(x - cx) - flat);
    const bump = d > 0 ? Math.floor(rnd(Math.floor(x / 4) * 3.7) * 2.4) : 0;
    return Math.max(6, Math.round(surface - ((d / W) ** 2) * W * 0.24) - bump);
  };
  const TONES = ['#f1f5f9', '#cfd8e6', '#b3bfd2', '#93a1b8', '#74829b'];
  for (let x = 0; x < W; x++) {
    const bottom = edge(x);
    for (let y = 0; y < bottom; y++) {
      const depth = bottom - 1 - y;
      const v = depth < 2 ? 0 : 1 + (depth / surface) * 3.4;
      const i = Math.floor(v);
      dot(x, y, TONES[Math.min(4, i + (v - i > bayer(x, y) ? 1 : 0))]);
    }
  }
  // クレーター（縁の片側だけ光る）
  for (let i = 0; i < Math.round(W / 24); i++) {
    const rx = 4 + Math.floor(rnd(i * 5.1 + 3) * 10);
    const ry = Math.max(2, Math.round(rx * 0.38));
    const x0 = Math.round(((i + 0.2 + rnd(i * 9.7) * 0.6) / Math.round(W / 24)) * W);
    const y0 = Math.round(rnd(i * 13.3 + 1) * (surface - 14));
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const r = (dx / rx) ** 2 + (dy / ry) ** 2;
        const x = x0 + dx;
        if (r > 1 || x < 0 || x >= W || y0 + dy < 0 || y0 + dy > edge(x) - 5) continue;
        dot(x, y0 + dy, r > 0.62 ? (dy > 0 ? '#e8eef6' : '#5f6d86') : '#7b89a2');
      }
    }
  }
  return c;
}

type Puff = { x: number; y: number; vx: number; vy: number; r: number; grow: number; life: number; age: number };

/** スクロールしている要素。React Native Web の ScrollView は window ではなく div が動く */
function scrollerOf(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  }
  return document.documentElement;
}

/** 打ち上げる。戻り値を呼ぶと途中でも片付ける。onEnd は片付け時に一度だけ呼ぶ */
export function launchToMoon(scene: HTMLCanvasElement, actor: Actor, onEnd: () => void): () => void {
  const scroller = scrollerOf(scene);
  const craft = buildCraft(actor);
  const W = scene.width;

  const layer = document.createElement('canvas');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;z-index:50;pointer-events:none;image-rendering:pixelated';
  document.body.append(layer);
  const g = layer.getContext('2d')!;

  /** 重ねるキャンバスを画面とシーンのドットの目に合わせ、シーン上端が何行目かを返す */
  const frame = () => {
    const box = scene.getBoundingClientRect();
    const dot = box.height / SCENE_ROWS;
    const top = (((box.top % dot) + dot) % dot) - dot;
    const rows = Math.ceil((window.innerHeight - top) / dot);
    if (layer.width !== W || layer.height !== rows) {
      layer.width = W;
      layer.height = rows;
    }
    layer.style.left = `${box.left}px`;
    layer.style.top = `${top}px`;
    layer.style.width = `${box.width}px`;
    layer.style.height = `${rows * dot}px`;
    return { dot, rows, sceneY: Math.round((box.top - top) / dot) };
  };

  const first = frame();
  const topY = first.sceneY * -1 - Math.round(scroller.scrollTop / first.dot);
  const plan = planFlight({ ground: craft.y, fromX: craft.x, height: craft.h, topY, rows: first.rows, width: W });
  const space = buildSpace(W, first.rows);
  const moon = buildMoon(W, plan.surface, plan.toX, Math.round(craft.w / 2) + 8);
  const touch = touchdownAt(plan);
  const end = durationOf(plan);
  const puffs: Puff[] = [];

  let s = 0;
  let last = performance.now();
  let raf = 0;
  let trail = 0;
  let landed = false;
  let following = true;

  // 上昇中に触られたら、ページの操作を優先して追いかけるのをやめる
  const letGo = () => {
    if (s > LIFT + 0.3) following = false;
  };
  const GESTURES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
  GESTURES.forEach((type) => window.addEventListener(type, letGo, { passive: true }));

  const puff = (x: number, y: number, vx: number, vy: number, r: number, grow: number, life: number) => {
    if (puffs.length < 320) puffs.push({ x, y, vx, vy, r, grow, life, age: 0 });
  };

  const emit = (dt: number) => {
    const { x, y, angle, thrust } = flightAt(plan, s);
    const base = y + craft.h / 2;
    if (s > POP && s < LIFT + 0.5) {
      // 点火：煙が地面を左右へ広がる
      const ground = plan.ground + craft.h / 2;
      for (const dir of [-1, 1]) {
        if (Math.random() < dt * 34) {
          puff(x + dir * craft.w * 0.3, ground - 1, dir * (14 + Math.random() * (craft.taxi ? 14 : 34)), -3 - Math.random() * 5, 2, 4, 1.1 + Math.random() * 0.8);
        }
      }
    }
    if (angle === 0 && thrust > 0 && s > LIFT) {
      // 上昇：通ったあとに煙を残す
      const [ex, width] = craft.engines[Math.floor(Math.random() * craft.engines.length)];
      trail += Math.abs(flightAt(plan, s - dt).y - y);
      for (; trail > 3; trail -= 3) {
        puff(x + ex + (Math.random() - 0.5) * 4, base + 6 + trail + 14 * thrust, (Math.random() - 0.5) * 6, 8, width * 0.45, 3, 0.9 + Math.random() * 0.8);
      }
    }
    if (s > touch - 0.7 && !landed) {
      // 逆噴射と着地で月の砂が左右へ飛ぶ
      landed = s >= touch;
      const n = landed ? 34 : Math.random() < dt * 40 ? 2 : 0;
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? 1 : -1;
        puff(plan.toX + dir * craft.w * 0.45, plan.landed - craft.h / 2 + 2, dir * (10 + Math.random() * 46), 3 + Math.random() * 13, 1, 1.6, 0.8 + Math.random() * 0.9);
      }
    }
    for (const p of puffs) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-1.8 * dt);
      p.vy *= Math.exp(-1.4 * dt);
      p.r += p.grow * dt;
    }
    for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].age > puffs[i].life) puffs.splice(i, 1);
  };

  const flame = (x: number, y: number, width: number, len: number, dir: 1 | -1, seed: number) => {
    const n = Math.round(len * (0.78 + 0.34 * rnd(Math.floor(s * 26) + seed)));
    for (let i = 0; i < n; i++) {
      const p = i / n;
      const half = (width / 2) * (1 - p * p);
      g.fillStyle = FLAME[p < 0.2 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3];
      g.fillRect(Math.round(x - half), Math.round(y + dir * i), Math.max(1, Math.round(half * 2)), 1);
    }
  };

  const draw = ({ rows, sceneY }: ReturnType<typeof frame>) => {
    g.clearRect(0, 0, W, rows);
    g.imageSmoothingEnabled = false;
    const out = moonAt(plan, s);
    const roof = sceneY + topY;
    const lift = Math.round((1 - out) * (plan.surface + craft.h + 40));
    if (out > 0) {
      g.drawImage(space, 0, roof - Math.round((1 - out) * space.height));
    }
    for (const p of puffs) {
      const fade = p.age / p.life;
      const [cx, cy, r] = [Math.round(p.x), Math.round(p.y) + sceneY, Math.ceil(p.r)];
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > p.r * p.r || bayer(cx + dx, cy + dy) < fade * 1.1 - 0.1) continue;
          g.fillStyle = dx + dy < -p.r * 0.3 ? '#d5ddea' : '#9fadc4';
          g.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }
    if (out > 0) g.drawImage(moon, 0, roof - lift);

    const f = flightAt(plan, s);
    const pop = ease(s, 0, POP);
    const gone = s > touch ? lift : 0;
    const shake = s > POP && s < LIFT + 0.4 ? (Math.floor(s * 30) % 2 ? 1 : 0) : 0;
    const x = Math.round(f.x) + shake;
    // タクシーは噴射口が出るぶんだけ車体が持ち上がる
    const y = Math.round(f.y) + sceneY - gone - (craft.taxi && s < LIFT ? Math.round(pop * 3) : craft.taxi && f.angle === 0 ? 3 : 0);

    if (f.thrust > 0) {
      const dir = f.angle === 0 ? 1 : -1;
      const from = y + dir * Math.floor(craft.h / 2) - (dir < 0 ? 1 : 0);
      const room = dir < 0 ? Math.max(0, from - (roof + plan.surface) + 2) : Infinity;
      craft.engines.forEach(([ex, width], i) => {
        const len = f.thrust * (craft.taxi ? 20 : width > 5 ? 26 : 32);
        flame(x + ex * dir, from, width, Math.min(len, room), dir, i * 7);
      });
    }

    if (s > touch + 0.5) {
      // 旗（月面が天井なので上下さかさまに立つ）
      const fx = Math.min(W - 12, x + Math.round(craft.w / 2) + 6);
      const up = ease(s, touch + 0.5, touch + 0.9);
      g.save();
      g.beginPath();
      g.rect(0, roof + plan.surface - 2 - lift, W, 40);
      g.clip();
      g.translate(fx, roof + plan.surface - 2 - lift - Math.round((1 - up) * FLAG.length));
      g.scale(1, -1);
      dots(g, FLAG, 0, -FLAG.length, { p: '#f8fafc', b: '#0055ff', w: '#ffffff' });
      g.restore();
    }

    g.save();
    g.translate(x, y);
    if (f.angle === Math.PI) g.scale(-1, -1);
    else if (f.angle > 0) g.rotate(f.angle);
    g.drawImage(craft.image(pop), -Math.floor(craft.w / 2), -Math.floor(craft.h / 2));
    g.restore();
  };

  /** 機体が画面の FOCUS より上へ出たぶんだけ、ページを上へ送る */
  const follow = (view: ReturnType<typeof frame>) => {
    if (!following || s < LIFT || scroller.scrollTop <= 0) return view;
    const over = view.rows * FOCUS - (flightAt(plan, s).y + view.sceneY);
    if (over <= 0) return view;
    scroller.scrollTop -= over * view.dot;
    return frame();
  };

  const stop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    GESTURES.forEach((type) => window.removeEventListener(type, letGo));
    layer.remove();
    onEnd();
  };

  const tick = (now: number) => {
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    s += dt;
    if (s >= end || scene.width !== W || !scene.isConnected) {
      stop();
      return;
    }
    raf = requestAnimationFrame(tick);
    emit(dt);
    draw(follow(frame()));
  };
  raf = requestAnimationFrame(tick);
  return stop;
}
