// Deez Ballz: the board (canvas renderer, animations, aiming, drops and attract mode).
import { W, H, FR, ZONE_H, BUCKET_H, PHYS, PEG_POINTS, roundSpec, buildGrid, rollTypes, rollBuckets, Ball, stepBall } from './engine.js';
import { THEMES, TEAM_COLORS, rr, circle, text, fitText } from './themes.js';
import { ease, clamp, lerp, mulberry32 } from './util.js';

const PAD = 14;
const VX = -FR - PAD;
const VY = -FR - PAD;
const VW = W + 2 * (FR + PAD);
const VH = H + 2 * (FR + PAD) + 10;
const PEG_SPRITE = 30;

export class Board {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.theme = THEMES.classic;
    this.rng = mulberry32((Math.random() * 2 ** 32) >>> 0);
    this.px = 1;
    this.scale = 1;
    this.cssW = 0;
    this.cssH = 0;
    this.static = document.createElement('canvas');
    this.sprites = new Map();
    this.tweens = [];
    this.parts = [];
    this.floaters = [];
    this.pops = [];
    this.balls = [];
    this.sinking = [];
    this.grid = null;
    this.buckets = [];
    this.round = 1;
    this.zones = { on: false, count: 7, hover: -1, a: 0, hot: [] };
    this.counter = { a: 0, value: 0, shown: 0, bump: 0, final: false };
    this.banner = null;
    this.teamBall = null;
    this.lens = null;
    this.shake = 0;
    this.wobbly = false;
    this.attract = false;
    this.attractT = 0;
    this.attractDrops = 0;
    this.paused = false;
    this.hidden = false;
    this.time = 0;
    this.raf = 0;
    this.last = 0;
    this.aimResolve = null;
    this.aimReady = 0;
    this.aimColor = TEAM_COLORS[0];
    this.tick = this.tick.bind(this);
    this.bindPointer();
  }

  sound(name, opts) {
    if (this.attract) return;
    if (this.hooks.sound) this.hooks.sound(name, opts);
  }

  resize(w, h) {
    const k = Math.max(0.1, Math.min(w / VW, h / VH));
    const cssW = Math.floor(VW * k);
    const cssH = Math.floor(VH * k);
    if (cssW === this.cssW && cssH === this.cssH) return;
    this.cssW = cssW;
    this.cssH = cssH;
    this.scale = cssW / VW;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const budget = 2.6e6;
    if (cssW * cssH * dpr * dpr > budget) dpr = Math.sqrt(budget / (cssW * cssH));
    this.px = this.scale * dpr;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.static.width = this.canvas.width;
    this.static.height = this.canvas.height;
    this.sprites.clear();
    this.paintStatic();
    this.draw();
  }

  setTheme(theme) {
    this.theme = theme;
    this.sprites.clear();
    this.paintStatic();
    this.draw();
    this.wake();
  }

  view(g, ox = 0, oy = 0) {
    g.setTransform(this.px, 0, 0, this.px, (-VX + ox) * this.px, (-VY + oy) * this.px);
  }

  paintStatic() {
    if (!this.static.width) return;
    const g = this.static.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.static.width, this.static.height);
    this.view(g);
    const t = this.theme;
    t.drawFrame(g);
    g.save();
    rr(g, 0, 0, W, H, 18);
    g.clip();
    t.drawSurface(g);
    g.fillStyle = t.base;
    g.fillRect(0, H - BUCKET_H, W, BUCKET_H);
    g.restore();
  }

  sprite(key, size, paint) {
    let s = this.sprites.get(key);
    if (s) return s;
    const dim = Math.max(2, Math.ceil(size * this.px));
    const c = document.createElement('canvas');
    c.width = c.height = dim;
    const g = c.getContext('2d');
    g.setTransform(this.px, 0, 0, this.px, dim / 2, dim / 2);
    paint(g);
    s = { c, size: dim / this.px };
    this.sprites.set(key, s);
    return s;
  }

  pegSprite(type) {
    return this.sprite('peg:' + type, PEG_SPRITE, g => this.theme.drawPeg(g, type, 7));
  }

  ballSprite(color, r) {
    return this.sprite(`ball:${color}:${r}`, r * 3, g => this.theme.drawBall(g, color, r));
  }

  blit(g, s, x, y, k = 1) {
    const d = s.size * k;
    g.drawImage(s.c, x - d / 2, y - d / 2, d, d);
  }

  tween(dur, fn, e = ease.linear, delay = 0) {
    return new Promise(res => {
      this.tweens.push({ t: -delay, dur, fn, e, res });
      this.wake();
    });
  }

  wait(sec) {
    return this.tween(sec, () => {});
  }

  wake() {
    if (this.raf || this.paused || this.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  pause() {
    this.paused = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  resume() {
    this.paused = false;
    this.wake();
  }

  setHidden(h) {
    if (this.hidden === h) return;
    this.hidden = h;
    if (h && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (!h) this.wake();
  }

  needsFrame() {
    return (
      this.attract || this.balls.length > 0 || this.tweens.length > 0 || this.parts.length > 0 ||
      this.floaters.length > 0 || this.pops.length > 0 || this.sinking.length > 0 || this.zones.on ||
      this.counter.bump > 0.01 || this.shake > 0.01 || this.wobbly || this.buckets.some(b => b.flash > 0 || b.bump > 0.01)
    );
  }

  tick(now) {
    this.raf = 0;
    if (this.paused || this.hidden) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.update(dt);
    this.draw();
    if (this.needsFrame()) this.raf = requestAnimationFrame(this.tick);
  }

  reset() {
    this.tweens = [];
    this.parts = [];
    this.floaters = [];
    this.pops = [];
    this.balls = [];
    this.sinking = [];
    this.banner = null;
    this.teamBall = null;
    this.lens = null;
    this.zones.on = false;
    this.zones.a = 0;
    this.zones.hover = -1;
    this.aimResolve = null;
    this.counter = { a: 0, value: 0, shown: 0, bump: 0, final: false };
    this.paused = false;
    if (this.grid) {
      for (const p of this.grid.pegs) {
        p.ox = p.oy = 0;
        p.wob = 0;
      }
    }
    this.canvas.style.cursor = '';
    this.wake();
  }

  layoutInstant(round) {
    this.round = round;
    this.grid = buildGrid(roundSpec(round));
    const types = rollTypes(this.grid, round, this.rng);
    this.grid.pegs.forEach((p, i) => (p.type = types[i]));
    this.buckets = rollBuckets(this.grid.spec.buckets, this.theme.buckets.length, this.rng).map(b => ({ ...b, rise: 1, lab: 1, flash: 0, bump: 0 }));
    this.draw();
  }

  update(dt) {
    this.time += dt;

    for (let i = 0; i < this.tweens.length; i++) {
      const tw = this.tweens[i];
      tw.t += dt;
      if (tw.t < 0) continue;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.e(k), k);
      if (k >= 1) {
        this.tweens.splice(i--, 1);
        tw.res();
      }
    }

    if (this.balls.length && this.grid) {
      const ev = [];
      for (const b of this.balls) {
        b.acc += dt;
        while (b.acc >= PHYS.dt && !b.done) {
          stepBall(b, this.grid, this.buckets.length, ev);
          b.acc -= PHYS.dt;
        }
      }
      for (const e of ev) this.handle(e);
      this.balls = this.balls.filter(b => !b.done);
    }

    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.t += dt;
      if (p.t >= p.life) {
        this.parts.splice(i--, 1);
        continue;
      }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (let i = 0; i < this.floaters.length; i++) {
      if ((this.floaters[i].t += dt) > 0.8) this.floaters.splice(i--, 1);
    }
    for (let i = 0; i < this.pops.length; i++) {
      if ((this.pops[i].t += dt) > 0.24) this.pops.splice(i--, 1);
    }
    for (let i = 0; i < this.sinking.length; i++) {
      if ((this.sinking[i].t += dt) > 0.32) this.sinking.splice(i--, 1);
    }

    const z = this.zones;
    if (z.on) {
      for (let i = 0; i < z.count; i++) {
        const target = i === z.hover ? 1 : 0;
        z.hot[i] = lerp(z.hot[i] || 0, target, 1 - Math.exp(-dt * 18));
      }
    }

    const decay = Math.exp(-dt * 9);
    this.counter.bump *= decay;
    this.shake *= Math.exp(-dt * 12);
    for (const b of this.buckets) {
      b.flash = Math.max(0, b.flash - dt * 2.4);
      b.bump *= Math.exp(-dt * 7);
    }
    let wob = false;
    if (this.grid) {
      for (const p of this.grid.pegs) {
        if (p.wob > 0.01) {
          p.wob *= Math.exp(-dt * 10);
          wob = true;
        } else p.wob = 0;
      }
      for (const q of this.grid.bumpers) {
        if (q.wob > 0.01) {
          q.wob *= Math.exp(-dt * 10);
          wob = true;
        } else q.wob = 0;
      }
    }
    this.wobbly = wob;

    if (this.attract) this.updateAttract(dt);
  }

  handle(e) {
    const t = this.theme;
    if (e.kind === 'peg') {
      const p = e.peg;
      if (p.type === 'solid') {
        p.wob = 1;
        this.burst(p.x, p.y, 4, ['#FFFFFF', t.pts.solid], 'spark', 70, 150, 0.25);
        this.sound('solid', { imp: e.imp });
        return;
      }
      const pts = PEG_POINTS[p.type];
      p.s = 0;
      this.pops.push({ x: p.x + p.ox, y: p.y + p.oy, type: p.type, t: 0 });
      this.burst(p.x, p.y, 7, [t.shard[p.type]], 'dot', 60, 170, 0.42);
      this.floaters.push({ x: p.x, y: p.y - 8, str: '+' + pts, color: t.pts[p.type], t: 0 });
      e.ball.pegPts += pts;
      e.ball.hits++;
      if (e.ball.owner) {
        this.counter.value += pts;
        this.counter.shown = this.counter.value;
        this.counter.bump = 1;
      }
      this.sound('peg', { type: p.type, imp: e.imp, hits: e.ball.hits });
    } else if (e.kind === 'bumper') {
      e.bumper.wob = Math.min(1, e.imp / 300);
      this.sound('bumper', { imp: e.imp });
    } else if (e.kind === 'land') {
      this.land(e.ball, e.bucket);
    }
  }

  burst(x, y, n, colors, shape, vmin, vmax, life, up = 0) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = vmin + this.rng() * (vmax - vmin);
      this.parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up,
        g: shape === 'spark' ? 200 : 600, drag: 2.2, life: life * (0.7 + this.rng() * 0.5), t: 0,
        size: shape === 'dot' ? 1.8 + this.rng() * 2 : 3 + this.rng() * 3,
        color: colors[i % colors.length], shape, rot: this.rng() * 6, vr: (this.rng() - 0.5) * 10,
      });
    }
  }

  landFx(cx, top, color, bw) {
    const t = this.theme;
    const pal = [color, ...t.fxColors];
    const rnd = (a, b) => a + this.rng() * (b - a);
    this.parts.push({ x: cx, y: top, vx: 0, vy: 0, g: 0, drag: 0, life: 0.5, t: 0, size: bw * 0.55, color, shape: 'ring', rot: 0, vr: 0 });
    const puff = t.fx === 'snow' ? '#FFFFFF' : color;
    for (let i = 0; i < 9; i++) {
      this.parts.push({
        x: cx + rnd(-bw * 0.32, bw * 0.32), y: top + rnd(-4, 8), vx: rnd(-40, 40), vy: rnd(-260, -120), g: -20, drag: 3.2,
        life: rnd(0.55, 0.85), t: 0, size: rnd(Math.min(16, bw * 0.16), Math.min(26, bw * 0.26)), color: puff, shape: 'puff', rot: 0, vr: 0,
      });
    }
    if (t.fx === 'confetti') {
      for (let i = 0; i < 36; i++) {
        this.parts.push({
          x: cx + rnd(-bw * 0.35, bw * 0.35), y: top, vx: rnd(-190, 190), vy: rnd(-620, -280), g: 950, drag: 1.1,
          life: rnd(0.9, 1.5), t: 0, size: rnd(7, 12), color: pal[i % pal.length], shape: 'rect', rot: rnd(0, 6), vr: rnd(-14, 14),
        });
      }
    } else if (t.fx === 'snow') {
      for (let i = 0; i < 34; i++) {
        this.parts.push({
          x: cx + rnd(-bw * 0.35, bw * 0.35), y: top, vx: rnd(-150, 150), vy: rnd(-420, -160), g: 520, drag: 1.4,
          life: rnd(0.9, 1.5), t: 0, size: rnd(2.5, 5.5), color: '#FFFFFF', shape: 'flake', rot: 0, vr: 0,
        });
      }
      for (let i = 0; i < 12; i++) {
        this.parts.push({
          x: cx + rnd(-bw * 0.3, bw * 0.3), y: top, vx: rnd(-140, 140), vy: rnd(-500, -260), g: 800, drag: 1,
          life: rnd(0.9, 1.4), t: 0, size: rnd(5, 8), color: pal[i % pal.length], shape: i % 3 ? 'rect' : 'star', rot: rnd(0, 6), vr: rnd(-12, 12),
        });
      }
    } else {
      const fy = top - 46;
      for (let i = 0; i < 38; i++) {
        const a = (i / 38) * Math.PI * 2 + rnd(-0.05, 0.05);
        const v = rnd(170, 330);
        this.parts.push({
          x: cx, y: fy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, drag: 1.8,
          life: rnd(0.8, 1.2), t: 0, size: rnd(2, 3), color: pal[i % pal.length], shape: 'spark', rot: 0, vr: 0,
        });
      }
      this.parts.push({ x: cx, y: fy, vx: 0, vy: 0, g: 0, drag: 0, life: 0.35, t: 0, size: 30, color: '#FFFFFF', shape: 'flashstar', rot: 0, vr: 0 });
      for (let i = 0; i < 12; i++) {
        this.parts.push({
          x: cx + rnd(-bw * 0.3, bw * 0.3), y: top, vx: rnd(-120, 120), vy: rnd(-420, -220), g: 700, drag: 1,
          life: rnd(0.9, 1.4), t: 0, size: rnd(5, 8), color: pal[i % pal.length], shape: 'rect', rot: rnd(0, 6), vr: rnd(-12, 12),
        });
      }
    }
  }

  land(b, idx) {
    const bk = this.buckets[idx];
    const bw = W / this.buckets.length;
    const cx = (idx + 0.5) * bw;
    const top = H - BUCKET_H;
    const color = this.theme.buckets[bk.color % this.theme.buckets.length];
    bk.flash = 1;
    bk.bump = 1;
    this.sinking.push({ x: b.x, y: b.y, color: b.color, r: b.r, t: 0 });
    this.landFx(cx, top, color, bw);
    this.shake = Math.max(this.shake, b.attract ? 0.25 : 0.7);
    this.sound('land', { value: bk.value, attract: !!b.attract });
    if (b.attract) {
      this.attractDrops++;
      return;
    }
    const total = b.pegPts + bk.value;
    const c = this.counter;
    const from = c.value;
    c.value += bk.value;
    c.final = true;
    c.bump = 1.3;
    this.tween(0.5, k => (c.shown = Math.round(lerp(from, c.value, k))), ease.outCubic).then(() => {
      c.bump = 1.5;
      this.sound('total', { total: c.value });
    });
    this.wait(1.05).then(() => {
      if (b.resolve) b.resolve({ pegPts: b.pegPts, bucket: bk.value, total, index: idx, hits: b.hits });
    });
  }

  async roundIntro(round) {
    this.round = round;
    const old = this.grid;
    const bn = (this.banner = { text: `ROUND ${round}`, s: 0, a: 1, rot: 0, y: H * 0.43 });
    this.sound('round');
    const bannerIn = this.tween(0.6, k => {
      bn.s = k;
      bn.rot = -0.05 * k;
    }, ease.outBack);
    if (old) {
      const outs = [];
      for (const p of old.pegs) {
        if (p.s <= 0) continue;
        const s0 = p.s;
        outs.push(this.tween(0.2, k => (p.s = s0 * (1 - k)), ease.inBack, 0.02 + p.row * 0.025));
      }
      for (const q of old.bumpers) outs.push(this.tween(0.22, k => (q.s = 1 - k), ease.inCubic));
      this.buckets.forEach((b, i) => outs.push(this.tween(0.26, k => (b.rise = Math.min(b.rise, 1 - k)), ease.inBack, i * 0.04)));
      await Promise.all(outs);
    }
    this.grid = buildGrid(roundSpec(round));
    const types = rollTypes(this.grid, round, this.rng);
    this.grid.pegs.forEach((p, i) => {
      p.type = types[i];
      p.s = 0;
    });
    this.grid.bumpers.forEach(q => (q.s = 0));
    this.buckets = rollBuckets(this.grid.spec.buckets, this.theme.buckets.length, this.rng).map(b => ({ ...b, rise: 0, lab: 0, flash: 0, bump: 0 }));
    const ins = [bannerIn];
    for (const p of this.grid.pegs) {
      ins.push(this.tween(0.34, k => (p.s = k), ease.outBack, 0.05 + p.row * 0.045 + (Math.abs(p.x - W / 2) / W) * 0.15));
    }
    for (const q of this.grid.bumpers) ins.push(this.tween(0.4, k => (q.s = k), ease.outBack, 0.1 + (q.y / H) * 0.3));
    this.buckets.forEach((b, i) => ins.push(this.tween(0.42, k => (b.rise = k), ease.outBack, 0.2 + i * 0.05)));
    await Promise.all(ins);
    await this.wait(0.45);
    await this.tween(0.28, k => {
      bn.a = 1 - k;
      bn.s = 1 + 0.25 * k;
    }, ease.inQuad);
    this.banner = null;
  }

  async turnIntro(team, round) {
    const g = this.grid;
    const types = rollTypes(g, round, this.rng);
    const rolls = rollBuckets(this.buckets.length, this.theme.buckets.length, this.rng);
    const cx = W / 2;
    const cy = (g.y0 + g.y1) / 2;
    const tb = (this.teamBall = { x: cx, y: cy, dx: 0, dy: -(cy + 80), s: 1, sq: 0, r: 60, color: team.color, name: team.name, ring: 0 });
    const lens = (this.lens = { x: cx, y: cy, R: tb.r + 16, L: 0 });
    this.sound('whoosh');
    await this.tween(0.38, k => (tb.dy = -(cy + 80) * (1 - k)), ease.inQuad);
    this.sound('thud');
    tb.ring = 1;
    this.tween(0.55, k => (tb.ring = 1 - k), ease.outCubic);
    this.tween(0.6, k => (tb.sq = 0.2 * Math.sin(k * Math.PI * 3) * (1 - k)));
    this.tween(0.7, k => (lens.L = k), ease.outElastic);

    const jobs = [];
    g.pegs.forEach((p, i) => {
      const nt = types[i];
      if (p.alive && p.type === nt && p.s > 0.99) return;
      const d = Math.hypot(p.x - cx, p.y - cy);
      const delay = 0.06 + d / 1000;
      const s0 = p.alive ? p.s : 0;
      jobs.push(
        this.tween(0.14, k => (p.s = s0 * (1 - k)), ease.inQuad, delay).then(() => {
          p.type = nt;
          p.alive = true;
          return this.tween(0.32, k => (p.s = k), ease.outBack);
        }),
      );
    });
    this.buckets.forEach((b, i) => {
      const l0 = b.lab;
      jobs.push(
        this.tween(0.16, k => (b.lab = l0 * (1 - k)), ease.inQuad, 0.12 + i * 0.06).then(() => {
          b.value = rolls[i].value;
          b.color = rolls[i].color;
          b.flash = Math.max(b.flash, 0.5);
          return this.tween(0.34, k => (b.lab = k), ease.outBack);
        }),
      );
    });
    await Promise.all(jobs);
    await this.wait(0.3);
  }

  async dismissTeamBall() {
    const tb = this.teamBall;
    if (!tb) return;
    const lens = this.lens;
    if (lens) this.tween(0.35, k => (lens.L = 1 - k), ease.inOutCubic).then(() => {
      if (this.lens === lens) this.lens = null;
    });
    await this.tween(0.24, k => (tb.s = 1 - k), ease.inBack);
    if (this.teamBall === tb) this.teamBall = null;
  }

  async missed() {
    const tb = this.teamBall;
    if (tb) await this.tween(0.5, k => (tb.dx = Math.sin(k * Math.PI * 6) * 12 * (1 - k)));
    await this.dismissTeamBall();
  }

  async aim(color) {
    await this.dismissTeamBall();
    const z = this.zones;
    z.count = this.grid.spec.zones;
    z.hot = new Array(z.count).fill(0);
    z.hover = -1;
    z.on = true;
    this.aimColor = color;
    this.tween(0.36, k => (z.a = k), ease.outBack);
    this.aimReady = this.time + 0.28;
    this.canvas.style.cursor = 'pointer';
    this.sound('zones');
    return new Promise(res => (this.aimResolve = res));
  }

  setHover(i) {
    const z = this.zones;
    if (!z.on || !this.aimResolve) return;
    const n = i < 0 ? -1 : clamp(i, 0, z.count - 1);
    if (n !== z.hover && n >= 0) this.sound('tick');
    z.hover = n;
    this.wake();
  }

  moveHover(d) {
    const z = this.zones;
    if (!this.aimResolve) return;
    this.setHover(z.hover < 0 ? Math.floor(z.count / 2) : (z.hover + d + z.count) % z.count);
  }

  pick(i) {
    const z = this.zones;
    if (!this.aimResolve || this.time < this.aimReady || i < 0 || i >= z.count) return false;
    const r = this.aimResolve;
    this.aimResolve = null;
    z.hover = i;
    this.canvas.style.cursor = '';
    this.tween(0.28, k => (z.a = 1 - k), ease.inCubic).then(() => {
      if (!this.aimResolve) z.on = false;
    });
    r(i);
    return true;
  }

  get aiming() {
    return !!this.aimResolve;
  }

  drop(zone, team) {
    const zw = W / this.zones.count;
    const b = new Ball((zone + 0.5) * zw + (this.rng() - 0.5) * 2, ZONE_H / 2, this.rng);
    b.color = team.color;
    b.owner = team;
    this.balls.push(b);
    const c = (this.counter = { a: 0, value: 0, shown: 0, bump: 0, final: false });
    this.tween(0.3, k => (c.a = k), ease.outCubic);
    this.sound('drop');
    this.wake();
    return new Promise(res => (b.resolve = res));
  }

  counterClient() {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: r.left + (W / 2 - VX) * this.scale,
      y: r.top + (ZONE_H / 2 + 3 - VY) * this.scale,
      size: 46 * this.scale,
      text: String(this.counter.shown),
    };
  }

  hideCounter() {
    this.counter.a = 0;
    this.draw();
  }

  startAttract() {
    if (!this.grid || this.round !== 3) this.layoutInstant(3);
    for (const p of this.grid.pegs) {
      p.alive = true;
      p.s = 1;
    }
    this.buckets.forEach(b => {
      b.rise = 1;
      b.lab = 1;
    });
    this.attract = true;
    this.attractT = 0.5;
    this.wake();
  }

  stopAttract() {
    this.attract = false;
    for (const b of this.balls) b.done = true;
    this.balls = [];
  }

  updateAttract(dt) {
    this.attractT -= dt;
    if (this.attractT <= 0 && this.balls.length < 3) {
      const n = this.grid.spec.zones;
      const zone = Math.floor(this.rng() * n);
      const b = new Ball((zone + 0.5) * (W / n) + (this.rng() - 0.5) * 6, ZONE_H / 2, this.rng);
      b.color = TEAM_COLORS[Math.floor(this.rng() * 6)];
      b.attract = true;
      this.balls.push(b);
      this.attractT = 0.9 + this.rng() * 1.3;
    }
    if (this.attractDrops >= 3 && this.balls.length === 0) {
      this.attractDrops = 0;
      const types = rollTypes(this.grid, 3, this.rng);
      this.grid.pegs.forEach((p, i) => {
        if (p.alive && p.type === types[i]) return;
        const s0 = p.alive ? p.s : 0;
        this.tween(0.12, k => (p.s = s0 * (1 - k)), ease.inQuad, i * 0.004).then(() => {
          p.type = types[i];
          p.alive = true;
          return this.tween(0.3, k => (p.s = k), ease.outBack);
        });
      });
      const rolls = rollBuckets(this.buckets.length, this.theme.buckets.length, this.rng);
      this.buckets.forEach((b, i) => {
        this.tween(0.15, k => (b.lab = 1 - k), ease.inQuad, i * 0.05).then(() => {
          b.value = rolls[i].value;
          b.color = rolls[i].color;
          b.flash = 0.5;
          return this.tween(0.3, k => (b.lab = k), ease.outBack);
        });
      });
    }
  }

  bindPointer() {
    const local = e => {
      const r = this.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / this.scale + VX, y: (e.clientY - r.top) / this.scale + VY };
    };
    const zoneAt = p => {
      if (p.x < -4 || p.x > W + 4 || p.y < VY || p.y > H - BUCKET_H) return -1;
      return clamp(Math.floor(p.x / (W / this.zones.count)), 0, this.zones.count - 1);
    };
    this.canvas.addEventListener('pointermove', e => {
      if (!this.aimResolve) return;
      this.setHover(zoneAt(local(e)));
    });
    this.canvas.addEventListener('pointerleave', e => {
      if (this.aimResolve && e.pointerType === 'mouse') this.setHover(-1);
    });
    this.canvas.addEventListener('pointerup', e => {
      if (!this.aimResolve) return;
      const i = zoneAt(local(e));
      if (i < 0) return;
      this.setHover(i);
      this.pick(i);
    });
  }

  lensOffset(p) {
    const L = this.lens;
    if (!L || L.L <= 0.001) return null;
    let dx = p.x - L.x;
    let dy = p.y - L.y;
    let d = Math.hypot(dx, dy);
    if (d < 0.01) {
      dx = 1;
      dy = 0;
      d = 1;
    }
    const target = Math.sqrt(d * d + L.R * L.R);
    const k = ((target - d) * L.L) / d;
    return [dx * k, dy * k];
  }

  draw() {
    const g = this.ctx;
    if (!this.canvas.width || !this.grid) return;
    const t = this.theme;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const sx = this.shake > 0.02 ? Math.sin(this.time * 71) * this.shake * 3 : 0;
    const sy = this.shake > 0.02 ? Math.cos(this.time * 53) * this.shake * 2.5 : 0;
    g.drawImage(this.static, sx * this.px, sy * this.px);
    this.view(g, sx, sy);
    if (t.drawBulbs) t.drawBulbs(g, this.time);

    g.save();
    rr(g, 0, 0, W, H, 18);
    g.clip();

    const z = this.zones;
    if (z.on && z.a > 0.01 && z.hover >= 0) {
      const zw = W / z.count;
      const a = Math.min(1, z.a) * (z.hot[z.hover] || 0);
      g.globalAlpha = a;
      g.fillStyle = t.lane;
      g.fillRect(z.hover * zw, ZONE_H, zw, H - BUCKET_H - ZONE_H);
      g.strokeStyle = t.laneMark;
      g.lineWidth = 3.5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const cx = (z.hover + 0.5) * zw;
      const off = (this.time * 70) % 54;
      g.beginPath();
      for (let y = ZONE_H + 20 + off; y < H - BUCKET_H - 10; y += 54) {
        g.moveTo(cx - 8, y - 5);
        g.lineTo(cx, y + 3);
        g.lineTo(cx + 8, y - 5);
      }
      g.stroke();
      g.globalAlpha = 1;
    }

    for (const q of this.grid.bumpers) {
      if (q.s <= 0.01) continue;
      const k = q.s * (1 + (q.wob || 0) * 0.1);
      t.drawBumper(g, { x: q.x, y: q.y, r: q.r * k, side: q.side });
    }

    this.drawBuckets(g);

    const pegSpr = {};
    for (const p of this.grid.pegs) {
      if (p.s <= 0.01) continue;
      const spr = pegSpr[p.type] || (pegSpr[p.type] = this.pegSprite(p.type));
      const lo = this.lensOffset(p);
      const x = p.x + p.ox + (lo ? lo[0] : 0);
      const y = p.y + p.oy + (lo ? lo[1] : 0);
      this.blit(g, spr, x, y, p.s * (1 + p.wob * 0.35));
    }
    for (const pp of this.pops) {
      const k = pp.t / 0.24;
      g.globalAlpha = 1 - k;
      this.blit(g, pegSpr[pp.type] || this.pegSprite(pp.type), pp.x, pp.y, 1 + k * 0.9);
    }
    g.globalAlpha = 1;

    this.drawParts(g, false);

    for (const s of this.sinking) {
      const k = s.t / 0.32;
      const spr = this.ballSprite(s.color, s.r);
      g.save();
      g.translate(s.x, s.y + k * 16);
      g.scale(1 + k * 0.25, 1 - k * 0.85);
      g.globalAlpha = 1 - k * 0.6;
      this.blit(g, spr, 0, 0, 1);
      g.restore();
    }
    for (const b of this.balls) this.blit(g, this.ballSprite(b.color, b.r), b.x, b.y);

    for (const f of this.floaters) {
      const k = f.t / 0.8;
      const pop = k < 0.18 ? ease.outBack(k / 0.18) : 1;
      g.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      text(g, f.str, f.x, f.y - ease.outCubic(k) * 34, 25 * pop, f.color, t.edge, 6);
    }
    g.globalAlpha = 1;

    this.drawParts(g, true);

    if (z.on && z.a > 0.01) {
      const zw = W / z.count;
      const a = ease.outCubic(Math.min(1, z.a));
      for (let i = 0; i < z.count; i++) {
        const hot = z.hot[i] || 0;
        const y = 8 - hot * 3 - (1 - a) * 64;
        t.drawZoneTab(g, i * zw + 4, y, zw - 8, 40, hot, String(i + 1));
      }
      if (z.hover >= 0 && this.aimResolve) {
        const bob = Math.sin(this.time * 6) * 1.5;
        this.blit(g, this.ballSprite(this.aimColor, 12), (z.hover + 0.5) * zw, 28 + bob - (1 - a) * 64 - 3 * (z.hot[z.hover] || 0));
      }
    }

    const c = this.counter;
    if (c.a > 0.01) {
      const s = 1 + c.bump * 0.26;
      g.globalAlpha = c.a;
      text(g, String(c.shown), W / 2, ZONE_H / 2 + 5, 48 * s, c.final ? t.counterFinal : t.counter, t.edge, 10 * s);
      g.globalAlpha = 1;
    }
    g.restore();

    rr(g, 0, 0, W, H, 18);
    g.strokeStyle = t.innerLine || t.ink;
    g.lineWidth = 4;
    g.stroke();

    const tb = this.teamBall;
    if (tb) {
      if (tb.ring > 0.01) {
        circle(g, tb.x, tb.y, tb.r + (1 - tb.ring) * 130);
        g.strokeStyle = tb.color;
        g.globalAlpha = tb.ring;
        g.lineWidth = 8 * tb.ring;
        g.stroke();
        g.globalAlpha = 1;
      }
      if (tb.s > 0.01) {
        g.save();
        g.translate(tb.x + tb.dx, tb.y + tb.dy);
        g.scale(tb.s * (1 + tb.sq), tb.s * (1 - tb.sq));
        t.drawBall(g, tb.color, tb.r);
        const fs = fitText(g, tb.name, tb.r * 1.62, 30);
        text(g, tb.name, 0, 3, fs, '#FFFFFF', t.edge, Math.max(4, fs * 0.26));
        g.restore();
      }
    }

    const bn = this.banner;
    if (bn && bn.a > 0.01 && bn.s > 0.01) {
      g.save();
      g.translate(W / 2, bn.y);
      g.rotate(bn.rot);
      g.scale(bn.s, bn.s);
      g.globalAlpha = bn.a;
      text(g, bn.text, 0, 9, 96, t.edge, t.edge, 18);
      text(g, bn.text, 0, 0, 96, t.counter, t.edge, 18);
      g.restore();
    }
  }

  drawBuckets(g) {
    const t = this.theme;
    const n = this.buckets.length;
    if (!n) return;
    const bw = W / n;
    this.buckets.forEach((b, i) => {
      if (b.rise <= 0.001) return;
      const x = i * bw;
      const color = t.buckets[b.color % t.buckets.length];
      g.save();
      if (b.bump > 0.01) {
        g.translate(x + bw / 2, H);
        g.scale(1 + b.bump * 0.04, 1 + b.bump * 0.14);
        g.translate(-(x + bw / 2), -H);
      }
      const y = t.drawBucket(g, b, x, bw, color);
      if (b.lab > 0.01) {
        g.translate(x + bw / 2, y + BUCKET_H * 0.46);
        g.scale(1, b.lab);
        t.drawNumber(g, String(b.value), 0, 0, Math.min(36, bw * 0.44));
      }
      g.restore();
    });
  }

  drawParts(g, front) {
    for (const p of this.parts) {
      const isFront = p.shape === 'rect' || p.shape === 'star' || p.shape === 'flake' || p.shape === 'spark' || p.shape === 'flashstar';
      if (isFront !== front) continue;
      const k = p.t / p.life;
      g.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      g.fillStyle = p.color;
      switch (p.shape) {
        case 'dot':
          circle(g, p.x, p.y, p.size * (1 - k * 0.5));
          g.fill();
          break;
        case 'flake':
          circle(g, p.x, p.y, p.size);
          g.fill();
          break;
        case 'puff':
          g.globalAlpha = 0.55 * (1 - k);
          circle(g, p.x, p.y, p.size * (0.7 + k * 0.9));
          g.fill();
          break;
        case 'rect':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.scale(1, Math.cos(p.rot * 1.7));
          g.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
          g.restore();
          break;
        case 'star': {
          const r = p.size;
          g.beginPath();
          g.moveTo(p.x, p.y - r);
          g.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
          g.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
          g.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
          g.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
          g.fill();
          break;
        }
        case 'spark':
          g.strokeStyle = p.color;
          g.lineWidth = p.size;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
          g.stroke();
          break;
        case 'flashstar': {
          const r = p.size * (0.6 + k);
          g.globalAlpha = 1 - k;
          g.beginPath();
          g.moveTo(p.x, p.y - r);
          g.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
          g.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
          g.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
          g.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
          g.fill();
          break;
        }
        case 'ring': {
          g.globalAlpha = 1 - k;
          g.strokeStyle = p.color;
          g.lineWidth = 6 * (1 - k) + 1;
          g.beginPath();
          g.ellipse(p.x, p.y, p.size * (0.5 + k * 1.1), p.size * (0.2 + k * 0.45), 0, 0, Math.PI * 2);
          g.stroke();
          break;
        }
      }
    }
    g.globalAlpha = 1;
  }
}
