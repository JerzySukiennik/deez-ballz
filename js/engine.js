// Deez Ballz: board geometry, peg layouts, bucket rolls and ball physics.
import { shuffle, mulberry32 } from './util.js';

export const W = 640;
export const H = 720;
export const FR = 18;
export const ZONE_H = 56;
export const BUCKET_H = 84;
export const LID_Y = H - BUCKET_H;
export const BALL_R = 13;
export const PEG_R = 7;
export const PEG_POINTS = { normal: 1, silver: 2, gold: 3, solid: 0 };

export const PHYS = {
  dt: 1 / 240,
  g: 950,
  air: 0.1,
  ePeg: 0.6,
  eWedge: 0.55,
  eWall: 0.5,
  eLid: 0.62,
  eFloor: 0.32,
  keepT: 0.95,
  vmax: 720,
};

export function roundSpec(round) {
  const k = Math.max(1, round | 0);
  const cols = Math.min(4 + k, 10);
  return { round: k, cols, rows: cols, buckets: Math.min(k + 2, 7), zones: Math.max(5, 10 - k) };
}

export function buildGrid(spec) {
  const sx = W / spec.cols;
  const sy = sx * 0.84;
  const top = ZONE_H + 46;
  const bottom = LID_Y - 52;
  const rows = Math.min(spec.rows, Math.floor((bottom - top) / sy) + 1);
  const span = (rows - 1) * sy;
  const y0 = top + Math.max(0, (bottom - top - span) / 2);
  const depth = Math.min(sx * 0.42, sx - PEG_R - 2 * BALL_R - 10);
  const pegs = [];
  const wedges = [];
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * sy;
    const odd = r % 2 === 1;
    const n = odd ? spec.cols - 1 : spec.cols;
    for (let i = 0; i < n; i++) {
      pegs.push({
        x: odd ? sx * (i + 1) : sx * (i + 0.5),
        y, r: PEG_R, row: r, type: 'normal', alive: true,
        s: 1, ox: 0, oy: 0, wob: 0,
      });
    }
    if (odd) {
      const hh = sy * 0.56;
      wedges.push({ side: -1, x: 0, y, d: depth, hh, s: 1, wob: 0 }, { side: 1, x: W, y, d: depth, hh, s: 1, wob: 0 });
    }
  }
  return { spec, sx, sy, y0, y1: y0 + span, rows, pegs, wedges };
}

const SOLID = [1, 2, 3, 3, 4, 4, 5, 5, 6, 6];

export function rollTypes(grid, round, rng = Math.random) {
  const pegs = grid.pegs;
  const k = Math.max(1, round | 0);
  const types = pegs.map(() => 'normal');
  const inner = i => pegs[i].row > 0 && pegs[i].x > grid.sx * 0.75 && pegs[i].x < W - grid.sx * 0.75;
  const solidPool = shuffle(pegs.map((_, i) => i).filter(inner), rng).slice(0, SOLID[Math.min(k, SOLID.length) - 1]);
  for (const i of solidPool) types[i] = 'solid';
  const pool = shuffle(pegs.map((_, i) => i).filter(i => types[i] === 'normal'), rng);
  let c = 0;
  const take = (n, t) => {
    for (let i = 0; i < n && c < pool.length; i++) types[pool[c++]] = t;
  };
  if (k >= 3) take(Math.round(pegs.length * 0.14), 'gold');
  if (k >= 2) take(Math.round(pegs.length * 0.2), 'silver');
  return types;
}

export function rollBuckets(count, nColors, rng = Math.random, stars = 0) {
  const values = shuffle(Array.from({ length: count }, (_, i) => (i + 1) * 10), rng);
  const colors = shuffle(Array.from({ length: nColors }, (_, i) => i), rng);
  const out = values.map((value, i) => ({ value, color: colors[i % nColors], stars: 0 }));
  const picks = shuffle(out.map((_, i) => i), rng).slice(0, Math.min(stars, count));
  for (const i of picks) {
    const r = rng();
    out[i].stars = r < 0.5 ? 1 : r < 0.85 ? 2 : 3;
  }
  return out;
}

export function bucketAt(x, n) {
  return Math.max(0, Math.min(n - 1, Math.floor(x / (W / n))));
}

export class Ball {
  constructor(x, y, seed, opts = {}) {
    this.rng = mulberry32(seed >>> 0);
    this.x = x;
    this.y = y;
    this.vx = (this.rng() - 0.5) * 16;
    this.vy = opts.vy || 0;
    this.r0 = opts.r || BALL_R;
    this.r = this.r0;
    this.eMul = 1;
    this.bonk = !!opts.bonk;
    this.grow = !!opts.grow;
    this.cling = opts.cling ?? null;
    this.owner = opts.owner ?? null;
    this.t = 0;
    this.acc = 0;
    this.best = y;
    this.stall = 0;
    this.done = false;
    this.bucket = -1;
    this.inBucket = -1;
    this.rest = 0;
    this.pegPts = 0;
    this.hits = 0;
  }
}

export function collide(b, cx, cy, rr, e) {
  let dx = b.x - cx;
  let dy = b.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return 0;
  let d = Math.sqrt(d2);
  if (d < 1e-4) {
    dx = b.rng() - 0.5;
    dy = -1;
    d = Math.hypot(dx, dy);
  }
  const nx = dx / d;
  const ny = dy / d;
  b.x = cx + nx * rr;
  b.y = cy + ny * rr;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  const tx = -ny;
  const ty = nx;
  const vt = (b.vx * tx + b.vy * ty) * PHYS.keepT;
  const out = -vn * e;
  b.vx = nx * out + tx * vt;
  b.vy = ny * out + ty * vt;
  if (ny < -0.9 && Math.abs(vt) < 40) b.vx += (b.rng() < 0.5 ? -1 : 1) * (40 + b.rng() * 40);
  else b.vx += (b.rng() - 0.5) * 12;
  return -vn;
}

function collideSeg(b, ax, ay, bx, by, thick, e) {
  const vx = bx - ax;
  const vy = by - ay;
  const L2 = vx * vx + vy * vy;
  let t = L2 > 0 ? ((b.x - ax) * vx + (b.y - ay) * vy) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return collide(b, ax + vx * t, ay + vy * t, b.r + thick, e);
}

export function lidBlocks(lid, b) {
  if (!lid) return false;
  if (lid.kind === 'bouncer') return b.owner !== lid.owner;
  return true;
}

export function stepBall(b, world, events) {
  const dt = PHYS.dt;
  const { grid, buckets } = world;
  const n = buckets.length;
  const bw = W / n;
  b.vy += PHYS.g * dt;
  if (b.cling != null && b.inBucket < 0) {
    const tx = (b.cling + 0.5) * bw;
    const pull = Math.max(-280, Math.min(280, (tx - b.x) * 2.4));
    b.vx += pull * dt;
  }
  const damp = 1 - PHYS.air * dt;
  b.vx *= damp;
  b.vy *= damp;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.t += dt;

  if (b.inBucket >= 0) {
    const x0 = b.inBucket * bw + 4 + b.r;
    const x1 = (b.inBucket + 1) * bw - 4 - b.r;
    if (b.x < x0) {
      b.x = x0;
      if (b.vx < 0) b.vx = -b.vx * 0.4;
    } else if (b.x > x1) {
      b.x = x1;
      if (b.vx > 0) b.vx = -b.vx * 0.4;
    }
    const floor = H - 10 - b.r;
    if (b.y > floor) {
      b.y = floor;
      if (b.vy > 60) events.push({ kind: 'thunk', ball: b, imp: b.vy });
      b.vy = b.vy > 0 ? -b.vy * PHYS.eFloor : b.vy;
      b.vx *= 0.9;
    }
    b.rest += dt;
    if (b.rest > 0.85) {
      b.done = true;
      events.push({ kind: 'settled', ball: b });
    }
    return;
  }

  const e = b.eMul;
  const pegs = grid.pegs;
  for (let i = 0; i < pegs.length; i++) {
    const p = pegs[i];
    if (!p.alive) continue;
    const imp = collide(b, p.x, p.y, b.r + p.r, PHYS.ePeg * e);
    if (imp > 0) {
      if (p.type !== 'solid' && !b.soft) p.alive = false;
      if (b.bonk) b.eMul = Math.min(1.45, b.eMul + 0.07);
      if (b.grow && p.type !== 'solid') b.r = Math.min(b.r0 * 2.2, b.r * 1.07);
      events.push({ kind: 'peg', peg: p, ball: b, imp });
    }
  }
  for (const q of grid.wedges) {
    const tip = q.x - q.side * q.d;
    let imp = collideSeg(b, q.x, q.y - q.hh, tip, q.y, 0, PHYS.eWedge * e);
    imp += collideSeg(b, tip, q.y, q.x, q.y + q.hh, 0, PHYS.eWedge * e);
    if (imp > 0) events.push({ kind: 'wedge', wedge: q, ball: b, imp });
  }
  if (b.x < b.r) {
    b.x = b.r;
    if (b.vx < 0) b.vx = -b.vx * PHYS.eWall;
  } else if (b.x > W - b.r) {
    b.x = W - b.r;
    if (b.vx > 0) b.vx = -b.vx * PHYS.eWall;
  }
  if (b.y < b.r - ZONE_H) {
    b.y = b.r - ZONE_H;
    if (b.vy < 0) b.vy = -b.vy * 0.5;
  }

  if (b.y + b.r > LID_Y - 6) {
    for (let i = 1; i < n; i++) {
      const x = i * bw;
      const imp = collideSeg(b, x, LID_Y, x, H, 3, 0.4 * e);
      if (imp > 0) events.push({ kind: 'divider', ball: b, imp });
    }
    for (let i = 0; i < n; i++) {
      const lid = buckets[i].lid;
      if (!lidBlocks(lid, b)) continue;
      const imp = collideSeg(b, i * bw + 4, LID_Y, (i + 1) * bw - 4, LID_Y, 2, PHYS.eLid * e);
      if (imp > 0) events.push({ kind: 'lid', bucket: i, lid, ball: b, imp });
    }
  }

  const vmax = b.bonk ? 900 : PHYS.vmax;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > vmax) {
    const k = vmax / sp;
    b.vx *= k;
    b.vy *= k;
  }
  if (b.y > b.best + 4) {
    b.best = b.y;
    b.stall = 0;
  } else if (sp < 150) {
    b.stall += dt;
    if (b.stall > 1.1) {
      b.vx = Math.sign(W / 2 - b.x || 1) * (110 + b.rng() * 60);
      b.vy = -110;
      b.stall = 0.5;
    }
  }

  const idx = bucketAt(b.x, n);
  if (b.y - b.r * 0.3 > LID_Y && !lidBlocks(buckets[idx].lid, b)) {
    b.inBucket = idx;
    b.bucket = idx;
    events.push({ kind: 'land', ball: b, bucket: idx });
  } else if (b.t > 22) {
    let best = -1;
    for (let i = 0; i < n; i++) {
      if (lidBlocks(buckets[i].lid, b)) continue;
      if (best < 0 || Math.abs((i + 0.5) * bw - b.x) < Math.abs((best + 0.5) * bw - b.x)) best = i;
    }
    if (best < 0) best = idx;
    b.x = (best + 0.5) * bw;
    b.y = LID_Y + b.r;
    b.vx = 0;
    b.vy = 60;
    b.inBucket = best;
    b.bucket = best;
    events.push({ kind: 'land', ball: b, bucket: best });
  }
}

export function predict(grid, buckets, x, seed, opts = {}) {
  const world = {
    grid: { ...grid, pegs: grid.pegs.map(p => ({ ...p })) },
    buckets: buckets.map(b => ({ lid: b.lid ? { ...b.lid } : null })),
  };
  const b = new Ball(x, ZONE_H / 2, seed, opts);
  b.x = x + (b.rng() - 0.5) * 2;
  const ev = [];
  for (let i = 0; i < 240 * 30 && b.inBucket < 0; i++) {
    stepBall(b, world, ev);
    for (const e of ev) {
      if (e.kind === 'lid' && e.lid.kind === 'glass') world.buckets[e.bucket].lid = null;
      if (e.kind === 'peg' && e.peg.type !== 'solid') b.pegPts += PEG_POINTS[e.peg.type];
    }
    ev.length = 0;
  }
  return { bucket: b.bucket, pegPts: b.pegPts };
}
