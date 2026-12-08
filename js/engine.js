// Deez Ballz: board geometry, peg layouts, bucket rolls and ball physics.
import { shuffle } from './util.js';

export const W = 560;
export const H = 720;
export const FR = 24;
export const ZONE_H = 56;
export const BUCKET_H = 76;
export const BALL_R = 12;
export const PEG_R = 7;
export const PEG_POINTS = { normal: 1, silver: 2, gold: 3, solid: 0 };

export const PHYS = {
  dt: 1 / 240,
  g: 950,
  air: 0.1,
  ePeg: 0.6,
  eBumper: 0.6,
  eWall: 0.5,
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
  const sy = sx * 0.86;
  const top = ZONE_H + 44;
  const bottom = H - BUCKET_H - 46;
  const span = (spec.rows - 1) * sy;
  const y0 = top + Math.max(0, (bottom - top - span) / 2);
  const br = Math.min(sx * 0.42, sx - PEG_R - 2 * BALL_R - 8);
  const pegs = [];
  const bumpers = [];
  for (let r = 0; r < spec.rows; r++) {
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
    if (odd) bumpers.push({ x: 0, y, r: br, side: -1, s: 1 }, { x: W, y, r: br, side: 1, s: 1 });
  }
  return { spec, sx, sy, y0, y1: y0 + span, pegs, bumpers };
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

export function rollBuckets(count, nColors, rng = Math.random) {
  const values = shuffle(Array.from({ length: count }, (_, i) => (i + 1) * 10), rng);
  const colors = shuffle(Array.from({ length: nColors }, (_, i) => i), rng);
  return values.map((value, i) => ({ value, color: colors[i % nColors] }));
}

export class Ball {
  constructor(x, y, rng, opts = {}) {
    this.x = x;
    this.y = y;
    this.vx = (rng() - 0.5) * 16;
    this.vy = 0;
    this.r = opts.r || BALL_R;
    this.e = opts.e || 1;
    this.rng = rng;
    this.t = 0;
    this.acc = 0;
    this.best = y;
    this.stall = 0;
    this.done = false;
    this.bucket = -1;
    this.pegPts = 0;
    this.hits = 0;
  }
}

function collide(b, cx, cy, rr, e) {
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

export function stepBall(b, grid, nBuckets, events) {
  const dt = PHYS.dt;
  b.vy += PHYS.g * dt;
  const damp = 1 - PHYS.air * dt;
  b.vx *= damp;
  b.vy *= damp;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.t += dt;

  const pegs = grid.pegs;
  for (let i = 0; i < pegs.length; i++) {
    const p = pegs[i];
    if (!p.alive) continue;
    const imp = collide(b, p.x, p.y, b.r + p.r, PHYS.ePeg * b.e);
    if (imp > 0) {
      if (p.type !== 'solid') p.alive = false;
      events.push({ kind: 'peg', peg: p, ball: b, imp });
    }
  }
  for (const q of grid.bumpers) {
    const imp = collide(b, q.x, q.y, b.r + q.r, PHYS.eBumper * b.e);
    if (imp > 0) events.push({ kind: 'bumper', bumper: q, ball: b, imp });
  }
  if (b.x < b.r) {
    b.x = b.r;
    if (b.vx < 0) b.vx = -b.vx * PHYS.eWall;
  } else if (b.x > W - b.r) {
    b.x = W - b.r;
    if (b.vx > 0) b.vx = -b.vx * PHYS.eWall;
  }

  const sp = Math.hypot(b.vx, b.vy);
  if (sp > PHYS.vmax) {
    const k = PHYS.vmax / sp;
    b.vx *= k;
    b.vy *= k;
  }
  if (b.y > b.best + 4) {
    b.best = b.y;
    b.stall = 0;
  } else {
    b.stall += dt;
    if (b.stall > 1.1) {
      b.vx = Math.sign(W / 2 - b.x || 1) * (110 + b.rng() * 60);
      b.vy = -110;
      b.stall = 0.5;
    }
  }

  if (b.y + b.r >= H - BUCKET_H || b.t > 25) {
    b.done = true;
    b.y = Math.min(b.y, H - BUCKET_H - b.r);
    b.bucket = Math.max(0, Math.min(nBuckets - 1, Math.floor(b.x / (W / nBuckets))));
    events.push({ kind: 'land', ball: b, bucket: b.bucket });
  }
}
