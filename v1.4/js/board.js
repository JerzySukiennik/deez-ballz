// Deez Ballz: the board (canvas renderer, animations, aiming, drops, power-up effects and attract mode).
import { W, H, FR, ZONE_H, BUCKET_H, LID_Y, BALL_R, PHYS, PEG_POINTS, roundSpec, buildGrid, rollTypes, rollBuckets, bucketAt, lidBlocks, Ball, stepBall, predict, collide } from './engine.js';
import { THEMES, TEAM_COLORS, FONT, LIP, rr, circle, text, fitText, sparkle, drawSkin } from './themes.js';
import { ease, clamp, lerp, mulberry32, rgba } from './util.js';

const PAD = 14;
const VX = -FR - PAD;
const VY = -FR - PAD;
const VW = W + 2 * (FR + PAD);
const VH = H + 2 * (FR + PAD) + 10;
const PEG_SPRITE = 30;
const TAU = Math.PI * 2;
const STEER_IMP = 470;
const ROCKET_V = 700;
const HOLE_G = 1.1e7;
const PORTAL_IN = '#3FA9FF';
const PORTAL_OUT = '#FF9F1C';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BULBS = ['#F5C542', '#1F9558', '#2F7BF5', '#FF6FA8', '#8E5BE0', '#14AFA9'];

export const VIEW = { VW, VH };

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
    this.bolts = [];
    this.rockets = [];
    this.grid = null;
    this.buckets = [];
    this.round = 1;
    this.zones = { on: false, count: 7, hover: -1, a: 0, hot: [], locked: [], need: 1 };
    this.counter = { a: 0, value: 0, shown: 0, bump: 0, final: false, badge: '', badgeA: 0 };
    this.banner = null;
    this.teamBall = null;
    this.lens = null;
    this.cam = { z: 1, x: W / 2, y: H / 2, dim: 0 };
    this.sling = null;
    this.frozen = false;
    this.chimneys = [];
    this.holes = [];
    this.sucking = [];
    this.beams = [];
    this.bumpers = [];
    this.portals = null;
    this.flip = null;
    this.rocketArm = null;
    this.sleigh = null;
    this.lights = null;
    this.cane = null;
    this.tree = null;
    this.frost = null;
    this.snowman = null;
    this.prePts = 0;
    this.mac = null;
    this.disco = null;
    this.preds = null;
    this.pick = null;
    this.tap = null;
    this.drops = null;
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

  get world() {
    return { grid: this.grid, buckets: this.buckets };
  }

  get midY() {
    return this.grid ? (this.grid.y0 + this.grid.y1) / 2 : H / 2;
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
    const budget = 2.8e6;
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
    const z = this.cam.z;
    const px = this.px;
    const e = px * (z * (ox - VX) + (1 - z) * (this.cam.x - VX));
    const f = px * (z * (oy - VY) + (1 - z) * (this.cam.y - VY));
    g.setTransform(px * z, 0, 0, px * z, e, f);
  }

  paintStatic() {
    if (!this.static.width) return;
    const g = this.static.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.static.width, this.static.height);
    g.setTransform(this.px, 0, 0, this.px, -VX * this.px, -VY * this.px);
    const t = this.theme;
    t.drawFrame(g);
    g.save();
    rr(g, 0, 0, W, H, 16);
    g.clip();
    t.drawSurface(g);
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

  ballSprite(color, r, skin = '') {
    const rq = Math.max(4, Math.round(r));
    return this.sprite(`ball:${skin}:${color}:${rq}`, rq * 3.2, g => drawSkin(g, skin, color, rq, this.theme));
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
      this.attract || this.balls.length > 0 || this.tweens.length > 0 || this.parts.length > 0 || this.bolts.length > 0 ||
      this.floaters.length > 0 || this.pops.length > 0 || this.rockets.length > 0 || this.zones.on || this.pick || this.tap ||
      this.sling || this.mac || this.chimneys.length || this.counter.bump > 0.01 || this.shake > 0.01 || this.wobbly ||
      this.holes.length > 0 || this.sucking.length > 0 || this.beams.length > 0 || this.bumpers.length > 0 ||
      !!this.portals || !!this.flip || !!this.rocketArm || !!this.sleigh || !!this.lights || !!this.cane ||
      this.buckets.some(b => b.flash > 0 || b.bump > 0.01)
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
    this.bolts = [];
    this.rockets = [];
    this.banner = null;
    this.teamBall = null;
    this.lens = null;
    this.cam = { z: 1, x: W / 2, y: H / 2, dim: 0 };
    this.sling = null;
    this.frozen = false;
    this.chimneys = [];
    this.holes = [];
    this.sucking = [];
    this.beams = [];
    this.bumpers = [];
    this.portals = null;
    this.flip = null;
    this.rocketArm = null;
    this.sleigh = null;
    this.lights = null;
    this.cane = null;
    this.tree = null;
    this.frost = null;
    this.snowman = null;
    this.prePts = 0;
    this.mac = null;
    this.disco = null;
    this.preds = null;
    this.pick = null;
    this.tap = null;
    this.drops = null;
    this.zones.on = false;
    this.zones.a = 0;
    this.zones.hover = -1;
    this.zones.locked = [];
    this.aimResolve = null;
    this.counter = { a: 0, value: 0, shown: 0, bump: 0, final: false, badge: '', badgeA: 0 };
    this.paused = false;
    if (this.grid) {
      for (const p of this.grid.pegs) {
        p.ox = p.oy = 0;
        p.wob = 0;
        p.orn = null;
        if (p.hx != null) {
          p.x = p.hx;
          p.y = p.hy;
        }
      }
    }
    this.canvas.style.cursor = '';
    this.canvas.classList.remove('flipped');
    this.wake();
  }

  newBuckets(round, rise, glass) {
    const spec = roundSpec(round);
    return rollBuckets(spec.buckets, this.theme.buckets.length, this.rng).map(b => ({
      ...b, rise, lab: rise, flash: 0, bump: 0, lid: glass ? { kind: 'glass' } : null, glassA: rise,
      flag: null, disco: 0, call: null, hot: 0, starA: 1,
    }));
  }

  layoutInstant(round) {
    this.round = round;
    this.grid = buildGrid(roundSpec(round));
    const types = rollTypes(this.grid, round, this.rng);
    this.grid.pegs.forEach((p, i) => (p.type = types[i]));
    this.buckets = this.newBuckets(round, 1, true);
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

    if (this.balls.length && this.grid && !this.frozen) {
      const ev = [];
      const world = this.world;
      outer: for (const b of this.balls) {
        if (b.script) continue;
        b.acc += dt;
        while (b.acc >= PHYS.dt && !b.done) {
          const n0 = ev.length;
          this.preStep(b);
          stepBall(b, world, ev);
          b.acc -= PHYS.dt;
          if (this.postStep(b, ev, n0)) {
            b.acc = 0;
            break;
          }
          if (b.steer && !b.steered && b.inBucket < 0 && b.y > this.midY) {
            b.steered = true;
            b.acc = 0;
            this.startSteer(b);
            break outer;
          }
          if (b.chonk && !b.chonked && b.y > this.grid.y0 + this.grid.sy * 0.6) {
            b.chonked = true;
            b.acc = 0;
            this.chonk(b);
            break;
          }
        }
        if (b.tesla && b.inBucket < 0 && !b.done) this.teslaZap(b, dt);
        if (b.upside && !b.flipped && b.inBucket < 0 && !b.done && !b.script && b.y > this.grid.y0 + (this.grid.y1 - this.grid.y0) * 0.5) this.startFlip(b);
      }
      for (const e of ev) this.handle(e);
      this.balls = this.balls.filter(b => !b.done);
    }

    if (this.mac) this.updateMac(dt);
    if (this.rockets.length) this.updateRockets(dt);
    if (this.holes.length || this.sucking.length) this.updateHoles(dt);
    if (this.beams.length) this.updateBeams(dt);
    for (const bp of this.bumpers) bp.flash = Math.max(0, bp.flash - dt * 4);
    if (this.portals) this.portals.spin += dt;
    if (this.rocketArm) this.updateRocketArm(dt);
    for (const b of this.balls) if (b.skin === 'rocket') this.updateRocketBall(b, dt);
    if (this.sleigh) this.updateSleigh(dt);
    if (this.cane) this.updateCane(dt);
    if (this.lights) this.updateLights(dt);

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
      const f = this.floaters[i];
      if ((f.t += dt) > (f.life || 0.8)) this.floaters.splice(i--, 1);
    }
    for (let i = 0; i < this.pops.length; i++) {
      if ((this.pops[i].t += dt) > 0.24) this.pops.splice(i--, 1);
    }
    for (let i = 0; i < this.bolts.length; i++) {
      if ((this.bolts[i].t += dt) > 0.22) this.bolts.splice(i--, 1);
    }

    const z = this.zones;
    if (z.on) {
      for (let i = 0; i < z.count; i++) {
        const target = i === z.hover || z.locked.includes(i) ? 1 : 0;
        z.hot[i] = lerp(z.hot[i] || 0, target, 1 - Math.exp(-dt * 18));
      }
    }
    if (this.pick) {
      this.buckets.forEach((b, i) => {
        const target = i === this.pick.hover ? 1 : 0;
        b.hot = lerp(b.hot || 0, target, 1 - Math.exp(-dt * 16));
      });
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
      for (const q of this.grid.wedges) {
        if (q.wob > 0.01) {
          q.wob *= Math.exp(-dt * 10);
          wob = true;
        } else q.wob = 0;
      }
    }
    for (const b of this.buckets) {
      if (b.lid && b.lid.wob > 0.01) {
        b.lid.wob *= Math.exp(-dt * 8);
        wob = true;
      }
    }
    this.wobbly = wob;

    if (this.attract) this.updateAttract(dt);
  }

  breakPeg(p, b, source = 'hit') {
    const t = this.theme;
    p.alive = false;
    const pts = PEG_POINTS[p.type] * (b && b.frost ? 2 : 1);
    p.s = 0;
    if (b && b.frost) this.burst(p.x, p.y, 6, ['#DFF3FF', '#FFFFFF'], 'spark', 80, 210, 0.35);
    this.pops.push({ x: p.x + p.ox, y: p.y + p.oy, type: p.type, t: 0 });
    this.burst(p.x, p.y, 7, [t.shard[p.type]], 'dot', 60, 170, 0.42);
    this.floaters.push({ x: p.x, y: p.y - 8, str: '+' + pts, color: t.pts[p.type], t: 0 });
    if (b) {
      b.pegPts += pts;
      b.hits++;
      if (b.owner != null && !b.attract) {
        this.counter.value += pts;
        this.counter.shown = this.counter.value;
        this.counter.bump = 1;
      }
    }
    if (source === 'hit') this.sound('peg', { type: p.type, hits: b ? b.hits : 1 });
    return pts;
  }

  handle(e) {
    const t = this.theme;
    if (e.kind === 'peg') {
      const p = e.peg;
      if (e.ball && e.ball.soft) {
        p.wob = 1;
        if (e.imp > 90) this.sound('solid', { imp: e.imp * 0.5 });
        return;
      }
      if (p.type === 'solid') {
        p.wob = 1;
        this.burst(p.x, p.y, 4, ['#FFFFFF', t.pts.solid], 'spark', 70, 150, 0.25);
        this.sound('solid', { imp: e.imp });
        return;
      }
      this.breakPeg(p, e.ball);
      if (e.ball && e.ball.laser && e.ball.lasers < 3 && !e.ball.attract) this.fireLaser(e.ball, p);
    } else if (e.kind === 'wedge') {
      e.wedge.wob = Math.min(1, e.imp / 300);
      this.sound('bumper', { imp: e.imp });
    } else if (e.kind === 'divider') {
      if (e.imp > 120) this.sound('solid', { imp: e.imp * 0.5 });
    } else if (e.kind === 'lid') {
      const bk = this.buckets[e.bucket];
      const lid = e.lid;
      if (bk.lid !== lid) return;
      const bw = W / this.buckets.length;
      const x = e.bucket * bw;
      if (lid.kind === 'glass') {
        bk.lid = null;
        this.shatter(x, bw, e.ball.x);
        this.shake = Math.max(this.shake, 0.14);
        this.sound('glass');
      } else if (lid.kind === 'snow') {
        lid.wob = 1;
        this.burst(e.ball.x, LID_Y - 6, 10, ['#FFFFFF', '#DCEBFA'], 'dot', 60, 160, 0.5, 80);
        this.sound('snow');
      } else {
        lid.wob = 1;
        this.sound('bumper', { imp: e.imp });
      }
    } else if (e.kind === 'land') {
      this.land(e.ball, e.bucket);
    } else if (e.kind === 'thunk') {
      if (!e.ball.attract && e.imp > 160) this.sound('thunk', { imp: e.imp });
    } else if (e.kind === 'settled') {
      this.settled(e.ball);
    }
  }

  burst(x, y, n, colors, shape, vmin, vmax, life, up = 0) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * TAU;
      const v = vmin + this.rng() * (vmax - vmin);
      this.parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up,
        g: shape === 'spark' ? 200 : 600, drag: 2.2, life: life * (0.7 + this.rng() * 0.5), t: 0,
        size: shape === 'dot' ? 1.8 + this.rng() * 2 : 3 + this.rng() * 3,
        color: colors[i % colors.length], shape, rot: this.rng() * 6, vr: (this.rng() - 0.5) * 10,
      });
    }
  }

  shatter(x, bw, ix) {
    const rnd = (a, b) => a + this.rng() * (b - a);
    const x0 = x + 6;
    const x1 = x + bw - 6;
    const y0 = LID_Y - 3;
    const y1 = LID_Y + 3;
    const hx = ix == null ? (x0 + x1) / 2 : clamp(ix, x0, x1);
    const cuts = [x0];
    while (cuts[cuts.length - 1] < x1 - 10) cuts.push(Math.min(x1, cuts[cuts.length - 1] + rnd(6, 14)));
    if (cuts[cuts.length - 1] < x1) cuts.push(x1);
    const sl = cuts.map((_, i) => (i === 0 || i === cuts.length - 1 ? 0 : rnd(-4, 4)));
    const tint = this.theme.glass;
    for (let i = 0; i < cuts.length - 1; i++) {
      const q = [[cuts[i] + sl[i], y0], [cuts[i + 1] + sl[i + 1], y0], [cuts[i + 1] - sl[i + 1], y1], [cuts[i] - sl[i], y1]];
      const polys = this.rng() < 0.5 ? [q] : [[q[0], q[1], q[2]], [q[0], q[2], q[3]]];
      for (const poly of polys) {
        const mx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
        const my = poly.reduce((a, p) => a + p[1], 0) / poly.length;
        const d = (mx - hx) / bw;
        const near = 1 - Math.min(1, Math.abs(d) * 1.7);
        this.parts.push({
          x: mx, y: my, vx: d * rnd(260, 420) + rnd(-25, 25), vy: -rnd(90, 200) * (0.45 + near), g: 1500, drag: 0.5,
          life: rnd(0.5, 0.8), t: 0, size: 1, color: tint, shape: 'glass', rot: 0, vr: rnd(-10, 10) * (0.35 + near),
          pts: poly.map(p => [p[0] - mx, p[1] - my]),
        });
      }
    }
    for (let i = 0; i < 7; i++) {
      this.parts.push({
        x: hx + rnd(-8, 8), y: LID_Y + rnd(-2, 2), vx: rnd(-150, 150), vy: rnd(-260, -90), g: 1300, drag: 1.2,
        life: rnd(0.25, 0.45), t: 0, size: rnd(1, 1.8), color: '#FFFFFF', shape: 'dot', rot: 0, vr: 0,
      });
    }
    this.parts.push({ x: hx, y: LID_Y, vx: 0, vy: 0, g: 0, drag: 0, life: 0.16, t: 0, size: 13, color: '#FFFFFF', shape: 'crack', rot: this.rng() * 6, vr: 0 });
  }

  landFx(cx, top, color, bw) {
    const t = this.theme;
    const pal = [color, ...t.fxColors];
    const rnd = (a, b) => a + this.rng() * (b - a);
    this.parts.push({ x: cx, y: top, vx: 0, vy: 0, g: 0, drag: 0, life: 0.5, t: 0, size: bw * 0.55, color, shape: 'ring', rot: 0, vr: 0 });
    const puff = t.fx === 'snow' ? '#FFFFFF' : color;
    for (let i = 0; i < 8; i++) {
      this.parts.push({
        x: cx + rnd(-bw * 0.32, bw * 0.32), y: top + rnd(-4, 8), vx: rnd(-40, 40), vy: rnd(-240, -110), g: -20, drag: 3.2,
        life: rnd(0.5, 0.8), t: 0, size: rnd(Math.min(14, bw * 0.15), Math.min(24, bw * 0.24)), color: puff, shape: 'puff', rot: 0, vr: 0,
      });
    }
    if (t.fx === 'confetti') {
      for (let i = 0; i < 34; i++) {
        this.parts.push({
          x: cx + rnd(-bw * 0.35, bw * 0.35), y: top, vx: rnd(-190, 190), vy: rnd(-620, -280), g: 950, drag: 1.1,
          life: rnd(0.9, 1.5), t: 0, size: rnd(7, 12), color: pal[i % pal.length], shape: 'rect', rot: rnd(0, 6), vr: rnd(-14, 14),
        });
      }
    } else if (t.fx === 'snow') {
      for (let i = 0; i < 30; i++) {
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
      this.fireworkBurst(cx, top - 46, pal, 38);
      for (let i = 0; i < 12; i++) {
        this.parts.push({
          x: cx + rnd(-bw * 0.3, bw * 0.3), y: top, vx: rnd(-120, 120), vy: rnd(-420, -220), g: 700, drag: 1,
          life: rnd(0.9, 1.4), t: 0, size: rnd(5, 8), color: pal[i % pal.length], shape: 'rect', rot: rnd(0, 6), vr: rnd(-12, 12),
        });
      }
    }
  }

  fireworkBurst(x, y, pal, n) {
    const rnd = (a, b) => a + this.rng() * (b - a);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd(-0.05, 0.05);
      const v = rnd(170, 330);
      this.parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, drag: 1.8,
        life: rnd(0.8, 1.2), t: 0, size: rnd(2, 3), color: pal[i % pal.length], shape: 'spark', rot: 0, vr: 0,
      });
    }
    this.parts.push({ x, y, vx: 0, vy: 0, g: 0, drag: 0, life: 0.35, t: 0, size: 30, color: '#FFFFFF', shape: 'flashstar', rot: 0, vr: 0 });
  }

  land(b, idx) {
    const bk = this.buckets[idx];
    const bw = W / this.buckets.length;
    const cx = (idx + 0.5) * bw;
    const color = this.theme.buckets[bk.color % this.theme.buckets.length];
    bk.flash = 1;
    bk.bump = 1;
    this.landFx(cx, LID_Y, color, bw);
    this.shake = Math.max(this.shake, b.attract ? 0.25 : 0.7);
    this.sound('land', { value: bk.value, attract: !!b.attract });
    if (b.attract) {
      this.attractDrops++;
      return;
    }
    const d = this.drops;
    if (!d || !d.balls.includes(b)) return;
    d.results.push({ pegPts: b.pegPts, bucket: idx, value: bk.value, stars: bk.stars, popped: !!b.popped, ball: b });
    const c = this.counter;
    const from = c.value;
    c.value += bk.value;
    c.bump = 1.3;
    this.tween(0.45, k => (c.shown = Math.round(lerp(from, c.value, k))), ease.outCubic).then(() => {
      c.bump = 1.5;
      this.sound('total', { total: c.value });
    });
    if (b.popoff && !b.popped) {
      d.pending++;
      this.wait(0.45).then(() => this.popOff(b, idx));
    }
  }

  settled(b) {
    const d = this.drops;
    if (!d || !d.balls.includes(b)) return;
    d.pending--;
    if (d.pending <= 0) this.finishDrop();
  }

  finishDrop() {
    const d = this.drops;
    if (!d || d.finished) return;
    d.finished = true;
    this.endEffects();
    this.counter.final = true;
    this.wait(0.35).then(() => {
      if (this.drops !== d) return;
      this.drops = null;
      const pegPts = d.results.reduce((s, r) => s + r.pegPts, 0) + d.extraPegs;
      const bucketPts = d.results.reduce((s, r) => s + r.value, 0);
      d.resolve({ results: d.results, pegPts, bucketPts, total: pegPts + bucketPts });
    });
  }

  popOff(b, idx) {
    const bw = W / this.buckets.length;
    const x = (idx + 0.5) * bw;
    const nb = new Ball(x, LID_Y - BALL_R - 4, (this.rng() * 2 ** 32) >>> 0, { r: b.r0, owner: b.owner });
    nb.vx = (this.rng() - 0.5) * 340;
    nb.vy = -980 - this.rng() * 160;
    nb.color = b.color;
    nb.skin = b.skin;
    nb.popped = true;
    nb.best = LID_Y;
    nb.stall = -1.4;
    this.drops.balls.push(nb);
    this.balls.push(nb);
    this.parts.push({ x, y: LID_Y - 12, vx: 0, vy: 0, g: 0, drag: 0, life: 0.4, t: 0, size: 26, color: '#FFFFFF', shape: 'flashstar', rot: 0, vr: 0 });
    this.parts.push({ x, y: LID_Y - 10, vx: (this.rng() - 0.5) * 120, vy: -700, g: 1300, drag: 0.4, life: 1.1, t: 0, size: 12, color: '#C8925A', shape: 'cork', rot: 0, vr: 14 });
    this.burst(x, LID_Y - 8, 14, ['#FFFFFF', '#FFF2C4'], 'spark', 120, 300, 0.5, 120);
    this.shake = Math.max(this.shake, 0.6);
    this.sound('cork');
    this.wake();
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
      for (const q of old.wedges) outs.push(this.tween(0.22, k => (q.s = 1 - k), ease.inCubic));
      this.buckets.forEach((b, i) => outs.push(this.tween(0.26, k => (b.rise = Math.min(b.rise, 1 - k)), ease.inBack, i * 0.04)));
      await Promise.all(outs);
    }
    this.grid = buildGrid(roundSpec(round));
    const types = rollTypes(this.grid, round, this.rng);
    this.grid.pegs.forEach((p, i) => {
      p.type = types[i];
      p.s = 0;
    });
    this.grid.wedges.forEach(q => (q.s = 0));
    this.buckets = this.newBuckets(round, 0, true);
    const ins = [bannerIn];
    for (const p of this.grid.pegs) {
      ins.push(this.tween(0.34, k => (p.s = k), ease.outBack, 0.05 + p.row * 0.045 + (Math.abs(p.x - W / 2) / W) * 0.15));
    }
    for (const q of this.grid.wedges) ins.push(this.tween(0.4, k => (q.s = k), ease.outBack, 0.1 + (q.y / H) * 0.3));
    this.buckets.forEach((b, i) => {
      ins.push(this.tween(0.42, k => (b.rise = k), ease.outBack, 0.2 + i * 0.05));
      ins.push(this.tween(0.42, k => (b.glassA = k), ease.outCubic, 0.55 + i * 0.07));
    });
    await Promise.all(ins);
    await this.wait(0.45);
    await this.tween(0.28, k => {
      bn.a = 1 - k;
      bn.s = 1 + 0.25 * k;
    }, ease.inQuad);
    this.banner = null;
  }

  async turnIntro(team, round, starBuckets) {
    const g = this.grid;
    const types = rollTypes(g, round, this.rng);
    const rolls = rollBuckets(this.buckets.length, this.theme.buckets.length, this.rng, starBuckets);
    const cx = W / 2;
    const cy = (g.y0 + g.y1) / 2;
    const tb = (this.teamBall = { x: cx, y: cy, dx: 0, dy: -(cy + 80), s: 1, sq: 0, r: 64, color: team.color, name: team.name, ring: 0, hint: 0 });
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
          p.ox = p.oy = 0;
          p.suck = null;
          p.alive = true;
          return this.tween(0.32, k => (p.s = k), ease.outBack);
        }),
      );
    });
    let reglass = false;
    this.buckets.forEach((b, i) => {
      if (!b.lid) {
        b.lid = { kind: 'glass' };
        b.glassA = 0;
        reglass = true;
        jobs.push(this.tween(0.42, k => (b.glassA = k), ease.outCubic, 0.18 + i * 0.07));
      }
      const l0 = b.lab;
      jobs.push(
        this.tween(0.16, k => {
          b.lab = l0 * (1 - k);
          b.starA = 1 - k;
        }, ease.inQuad, 0.12 + i * 0.06).then(() => {
          b.value = rolls[i].value;
          b.color = rolls[i].color;
          b.stars = rolls[i].stars;
          b.disco = 0;
          b.call = null;
          b.flash = Math.max(b.flash, 0.5);
          return this.tween(0.34, k => {
            b.lab = k;
            b.starA = k;
          }, ease.outBack);
        }),
      );
    });
    if (reglass) this.sound('reglass');
    await Promise.all(jobs);
    await this.wait(0.2);
  }

  waitTap() {
    const tb = this.teamBall;
    if (!tb) return Promise.resolve();
    this.canvas.style.cursor = 'pointer';
    this.tween(0.4, k => (tb.hint = k), ease.outCubic);
    return new Promise(res => {
      this.tap = { resolve: res };
      this.wake();
    });
  }

  doTap() {
    if (!this.tap) return false;
    const r = this.tap.resolve;
    this.tap = null;
    this.canvas.style.cursor = '';
    const tb = this.teamBall;
    if (tb) {
      tb.hint = 0;
      this.tween(0.3, k => (tb.sq = -0.16 * Math.sin(k * Math.PI) * (1 - k * 0.5)));
    }
    this.sound('tap');
    r();
    return true;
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

  async aim(color, opts = {}) {
    await this.dismissTeamBall();
    const z = this.zones;
    z.count = this.grid.spec.zones;
    z.hot = new Array(z.count).fill(0);
    z.hover = -1;
    z.locked = [];
    z.need = opts.count || 1;
    z.on = true;
    this.preds = opts.preds || null;
    this.aimColor = color;
    this.tween(0.36, k => (z.a = k), ease.outBack);
    this.aimReady = this.time + 0.28;
    this.canvas.style.cursor = 'pointer';
    this.sound('zones');
    return new Promise(res => (this.aimResolve = res));
  }

  setHover(i) {
    if (this.pick) {
      const n = i < 0 ? -1 : clamp(i, 0, this.buckets.length - 1);
      if (n >= 0 && !this.pick.allowed(n)) return;
      if (n !== this.pick.hover && n >= 0) this.sound('tick');
      this.pick.hover = n;
      this.wake();
      return;
    }
    const z = this.zones;
    if (!z.on || !this.aimResolve) return;
    const n = i < 0 ? -1 : clamp(i, 0, z.count - 1);
    if (n !== z.hover && n >= 0) this.sound('tick');
    z.hover = n;
    this.wake();
  }

  moveHover(d) {
    if (this.pick) {
      const n = this.buckets.length;
      let i = this.pick.hover < 0 ? Math.floor(n / 2) - d : this.pick.hover;
      for (let k = 0; k < n; k++) {
        i = (i + d + n) % n;
        if (this.pick.allowed(i)) break;
      }
      this.setHover(i);
      return;
    }
    const z = this.zones;
    if (!this.aimResolve) return;
    this.setHover(z.hover < 0 ? Math.floor(z.count / 2) : (z.hover + d + z.count) % z.count);
  }

  choose(i) {
    if (this.pick) return this.pickBucketAt(i);
    const z = this.zones;
    if (!this.aimResolve || this.time < this.aimReady || i < 0 || i >= z.count) return false;
    if (z.locked.includes(i) && z.need > 1) return false;
    z.locked.push(i);
    this.sound('click');
    if (z.locked.length < z.need) {
      z.hover = -1;
      return true;
    }
    const r = this.aimResolve;
    this.aimResolve = null;
    z.hover = i;
    this.canvas.style.cursor = '';
    const picked = z.locked.slice();
    this.tween(0.28, k => (z.a = 1 - k), ease.inCubic).then(() => {
      if (!this.aimResolve) {
        z.on = false;
        z.locked = [];
        this.preds = null;
      }
    });
    r(picked);
    return true;
  }

  get aiming() {
    return !!this.aimResolve || !!this.pick;
  }

  pickBucket(color, allowed = () => true) {
    this.pick = { resolve: null, hover: -1, color, allowed, ready: this.time + 0.2 };
    this.canvas.style.cursor = 'pointer';
    this.sound('zones');
    return new Promise(res => {
      this.pick.resolve = res;
      this.wake();
    });
  }

  pickBucketAt(i) {
    const p = this.pick;
    if (!p || this.time < p.ready || i < 0 || i >= this.buckets.length || !p.allowed(i)) return false;
    this.pick = null;
    this.buckets.forEach(b => (b.hot = 0));
    this.canvas.style.cursor = '';
    this.buckets[i].bump = 1;
    this.sound('click');
    p.resolve(i);
    return true;
  }

  cancelPick() {
    if (!this.pick) return;
    const p = this.pick;
    this.pick = null;
    this.canvas.style.cursor = '';
    p.resolve(-1);
  }

  predictions(seeds, opts) {
    const n = this.grid.spec.zones;
    const zw = W / n;
    return Array.from({ length: n }, (_, z) => {
      const r = predict(this.grid, this.buckets, (z + 0.5) * zw, seeds[z], opts);
      return { bucket: r.bucket, value: this.buckets[r.bucket].value + r.pegPts };
    });
  }

  drop(team, zones, mods = {}) {
    const zw = W / this.zones.count;
    const pre = this.prePts;
    this.prePts = 0;
    const c = (this.counter = { a: pre ? 1 : 0, value: pre, shown: pre, bump: 0, final: false, badge: '', badgeA: 0 });
    if (!pre) this.tween(0.3, k => (c.a = k), ease.outCubic);
    return new Promise(resolve => {
      const d = (this.drops = { balls: [], results: [], pending: 0, resolve, extraPegs: pre, finished: false, mods });
      if (mods.bruno) {
        d.pending = 1;
        this.startBruno(team, (zones[0] + 0.5) * zw, d);
        return;
      }
      zones.forEach((zone, k) => {
        const x = (zone + 0.5) * zw;
        const seed = mods.seeds ? mods.seeds[zone] : (this.rng() * 2 ** 32) >>> 0;
        const b = new Ball(x, ZONE_H / 2, seed, { r: mods.smol ? 8 : BALL_R, bonk: mods.bonk, grow: mods.snowball, cling: mods.cling, owner: team.id });
        b.x = x + (b.rng() - 0.5) * 2;
        b.color = team.color;
        b.skin = mods.unboxing ? 'gift' : mods.snowball ? 'snow' : mods.tesla ? 'tesla' : '';
        b.tesla = !!mods.tesla;
        b.zapT = 0.3;
        b.zaps = 0;
        b.steer = !!mods.steer && k === 0;
        b.chonk = !!mods.chonk;
        b.popoff = !!mods.popoff;
        b.laser = !!mods.laser;
        b.lasers = 0;
        b.upside = !!mods.upside;
        b.frost = !!mods.frost;
        if (b.frost) b.eMul = 1.22;
        if (b.laser) b.skin = 'laser';
        if (mods.cane && k === 0) this.hangCane(b);
        if (mods.rocket && k === 0) {
          b.skin = 'rocket';
          b.rot = Math.PI / 2;
          this.rocketArm = { ball: b, t: 0, ang: Math.PI / 2, hint: 0 };
        }
        b.team = team;
        d.balls.push(b);
        d.pending++;
        if (mods.chimney) {
          this.startChimney(b, k * 0.25);
        } else if (k > 0) {
          b.script = true;
          this.wait(0.22 * k).then(() => (b.script = false));
          this.balls.push(b);
        } else this.balls.push(b);
      });
      if (mods.sleigh) this.startSleigh(team, d);
      this.sound('drop');
      this.wake();
    });
  }

  showCounter(value, badge = '') {
    const c = (this.counter = { a: 0, value: 0, shown: 0, bump: 0, final: false, badge: '', badgeA: 0 });
    this.tween(0.3, k => (c.a = k), ease.outCubic);
    return this.setCounter(value, badge);
  }

  setCounter(value, badge = '') {
    const c = this.counter;
    const from = c.shown;
    c.value = value;
    c.badge = badge;
    c.final = true;
    if (badge) this.tween(0.4, k => (c.badgeA = k), ease.outBack);
    this.tween(0.5, k => (c.shown = Math.round(lerp(from, value, k))), ease.outCubic).then(() => {
      c.bump = 1.5;
      this.sound('total', { total: value });
    });
    return this.wait(0.75);
  }

  startChimney(b, delay) {
    const g = this.grid;
    const exitY = g.y0 + (g.y1 - g.y0) * 0.5;
    const ch = { x: b.x, top: -6, bottom: exitY - 10, a: 0, w: Math.min(56, W / this.zones.count - 8) };
    this.chimneys.push(ch);
    b.script = true;
    b.hidden = true;
    this.tween(0.3, k => (ch.a = k), ease.outBack, delay).then(async () => {
      this.sound('chimney');
      await this.wait(0.45);
      b.x = ch.x;
      b.y = exitY + 4;
      b.best = b.y;
      b.vy = 260;
      b.vx = (b.rng() - 0.5) * 60;
      b.hidden = false;
      b.script = false;
      this.balls.push(b);
      this.burst(ch.x, exitY, 10, ['#8A5A44', '#C8C8C8'], 'dot', 60, 160, 0.45, 40);
      await this.wait(0.5);
      await this.tween(0.3, k => (ch.a = 1 - k), ease.inCubic);
      this.chimneys = this.chimneys.filter(c => c !== ch);
    });
  }

  async chonk(b) {
    b.script = true;
    this.sound('grow');
    const g = this.grid;
    const x0 = b.x, y0 = b.y, r0 = b.r;
    const cx = W / 2, cy = (g.y0 + g.y1) / 2;
    const R = Math.min(W * 0.46, (g.y1 - g.y0) * 0.62);
    const eat = () => {
      for (const p of g.pegs) {
        if (!p.alive || p.type === 'solid') continue;
        if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + p.r) this.breakPeg(p, b, 'chonk');
      }
      for (const q of g.wedges) if (Math.abs(q.x - b.x) < b.r && Math.abs(q.y - b.y) < b.r) q.wob = 1;
    };
    let ticks = 0;
    await this.tween(1.0, k => {
      b.x = lerp(x0, cx, k);
      b.y = lerp(y0, cy, k);
      b.r = lerp(r0, R, k);
      eat();
      if (++ticks % 4 === 0) this.shake = Math.max(this.shake, 0.3);
    }, ease.inOutCubic);
    this.sound('peg', { type: 'gold', hits: 12 });
    this.shake = 1;
    await this.wait(0.35);
    const open = this.buckets.map((bk, i) => i).filter(i => !lidBlocks(this.buckets[i].lid && this.buckets[i].lid.kind === 'bouncer' ? this.buckets[i].lid : null, b));
    const target = open[Math.floor(this.rng() * open.length)] ?? 0;
    const bw = W / this.buckets.length;
    const tx = (target + 0.5) * bw;
    await this.tween(0.5, k => (b.r = lerp(R, r0, k)), ease.inBack);
    const sx = b.x, sy = b.y;
    const ty = LID_Y - r0 - 6;
    this.sound('whoosh');
    await this.tween(0.6, k => {
      b.x = lerp(sx, tx, k);
      b.y = lerp(sy, ty, k) - Math.sin(k * Math.PI) * 120;
    }, ease.inOutCubic);
    const bk = this.buckets[target];
    if (bk.lid) {
      if (bk.lid.kind === 'glass') {
        this.shatter(target * bw, bw, b.x);
        this.sound('glass');
      }
      bk.lid = null;
    }
    b.vx = 0;
    b.vy = 420;
    b.best = b.y;
    b.script = false;
  }

  teslaZap(b, dt) {
    b.zapT -= dt;
    if (b.zapT > 0 || b.zaps >= 10) return;
    let best = null;
    let bd = 105;
    for (const p of this.grid.pegs) {
      if (!p.alive || p.type === 'solid') continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < bd && d > b.r + p.r + 2) {
        bd = d;
        best = p;
      }
    }
    if (!best) {
      b.zapT = 0.05;
      return;
    }
    b.zapT = 0.16;
    b.zaps++;
    this.bolts.push({ pts: this.boltPath(b.x, b.y, best.x, best.y), t: 0 });
    this.breakPeg(best, b, 'zap');
    this.sound('zap');
  }

  boltPath(x0, y0, x1, y1) {
    const pts = [[x0, y0]];
    const n = 6;
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    for (let i = 1; i < n; i++) {
      const k = i / n;
      const j = (this.rng() - 0.5) * 18;
      pts.push([x0 + dx * k + nx * j, y0 + dy * k + ny * j]);
    }
    pts.push([x1, y1]);
    return pts;
  }

  startSteer(b) {
    this.frozen = true;
    const cam = this.cam;
    const s = (this.sling = { ball: b, px: null, py: null, down: false, a: 0, ready: false, t0: this.time, released: false });
    this.sound('freeze');
    this.tween(0.6, k => {
      cam.x = lerp(W / 2, b.x, k);
      cam.y = lerp(H / 2, b.y, k);
      cam.z = lerp(1, 1.75, k);
      cam.dim = k;
      s.a = k;
    }, ease.inOutCubic).then(() => (s.ready = true));
    this.canvas.style.cursor = 'crosshair';
    this.steerTimer = this.wait(12).then(() => {
      if (this.sling === s && !s.released) this.releaseSling(true);
    });
  }

  slingVector() {
    const s = this.sling;
    if (!s || s.px == null) return null;
    const dx = s.px - s.ball.x;
    const dy = s.py - s.ball.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return null;
    const pull = Math.min(d, 150);
    const k = pull / d;
    return { dx: dx * k, dy: dy * k, power: pull / 150 };
  }

  async releaseSling(timeout = false) {
    const s = this.sling;
    if (!s || s.released) return;
    s.released = true;
    const v = timeout ? null : this.slingVector();
    const b = s.ball;
    if (v) {
      const imp = STEER_IMP * v.power;
      const len = Math.hypot(v.dx, v.dy);
      b.vx = -(v.dx / len) * imp + b.vx * 0.3;
      b.vy = -(v.dy / len) * imp + b.vy * 0.3;
      this.sound('fling', { power: v.power });
    }
    this.canvas.style.cursor = '';
    const cam = this.cam;
    const z0 = cam.z, x0 = cam.x, y0 = cam.y;
    this.frozen = false;
    await this.tween(0.45, k => {
      cam.z = lerp(z0, 1, k);
      cam.x = lerp(x0, W / 2, k);
      cam.y = lerp(y0, H / 2, k);
      cam.dim = 1 - k;
      s.a = 1 - k;
    }, ease.inOutCubic);
    if (this.sling === s) this.sling = null;
  }

  startBruno(team, x, d) {
    this.mac = { x, y: -20, vy: 120, w: 104, lid: 0, team, d, pegs: 0, landed: false, rings: [], count: 0 };
    this.sound('whoosh');
    this.shake = 0.5;
    this.wake();
  }

  updateMac(dt) {
    const m = this.mac;
    if (m.landed) {
      for (const r of m.rings) r.t += dt;
      m.rings = m.rings.filter(r => r.t < 1.2);
      return;
    }
    m.vy = Math.min(m.vy + 900 * dt, 620);
    m.y += m.vy * dt;
    for (const p of this.grid.pegs) {
      if (!p.alive) continue;
      if (Math.abs(p.x - m.x) < m.w / 2 + p.r && p.y < m.y + 8 && p.y > m.y - 30) {
        p.alive = false;
        const pts = PEG_POINTS[p.type];
        p.s = 0;
        this.pops.push({ x: p.x, y: p.y, type: p.type, t: 0 });
        this.burst(p.x, p.y, 9, [this.theme.shard[p.type], '#FFFFFF'], 'dot', 80, 220, 0.5);
        this.floaters.push({ x: p.x, y: p.y - 10, str: 'Bruno', color: '#FFFFFF', t: 0, size: 18 });
        m.pegs += pts;
        m.count++;
        this.counter.value += pts;
        this.counter.shown = this.counter.value;
        this.counter.bump = 1;
        this.shake = Math.max(this.shake, 0.35);
        if (this.hooks.bruno) this.hooks.bruno(m.count);
      }
    }
    for (const q of this.grid.wedges) if (Math.abs(q.y - m.y) < 20 && Math.abs(q.x - m.x) < m.w / 2 + q.d) q.wob = 1;
    const n = this.buckets.length;
    const idx = bucketAt(m.x, n);
    const bk = this.buckets[idx];
    if (m.y >= LID_Y - 8) {
      m.y = LID_Y - 8;
      m.landed = true;
      if (bk.lid) {
        if (bk.lid.kind === 'glass') {
          this.shatter(idx * (W / n), W / n, m.x);
          this.sound('glass');
        }
        bk.lid = null;
      }
      this.landFx((idx + 0.5) * (W / n), LID_Y, this.theme.buckets[bk.color % this.theme.buckets.length], W / n);
      this.shake = 1;
      bk.flash = 1;
      bk.bump = 1;
      this.sound('land', { value: bk.value });
      this.brunoFinale(m, idx);
    }
  }

  async brunoFinale(m, idx) {
    const bk = this.buckets[idx];
    const c = this.counter;
    c.value += bk.value;
    c.shown = c.value;
    c.bump = 1.4;
    await this.wait(0.5);
    await this.tween(0.6, k => (m.lid = k), ease.outBack);
    if (this.hooks.bruno) this.hooks.bruno(-1);
    for (let i = 0; i < 3; i++) {
      m.rings.push({ t: 0 });
      this.sound('airdrop');
      await this.wait(0.35);
    }
    const d = m.d;
    d.results.push({ pegPts: m.pegs, bucket: idx, value: bk.value, stars: bk.stars, bruno: true });
    await this.wait(0.4);
    await this.tween(0.3, k => (m.lid = 1 - k), ease.inCubic);
    this.mac = null;
    d.pending = 0;
    this.finishDrop();
  }

  preStep(b) {
    const dt = PHYS.dt;
    if (b.thrust > 0) {
      b.thrust -= dt;
      b.vx = b.dir[0] * ROCKET_V;
      b.vy = b.dir[1] * ROCKET_V - PHYS.g * dt;
    } else if (this.rocketArm && this.rocketArm.ball === b && b.inBucket < 0) {
      b.vy -= PHYS.g * 0.62 * dt;
      if (b.vy > 190) b.vy = 190;
    }
    const f = this.flip;
    if (f && b.upside && b.inBucket < 0) b.vy -= 1.7 * PHYS.g * f.k * dt;
    for (const h of this.holes) {
      if (h.pull <= 0 || b.inBucket >= 0 || b.thrust > 0) continue;
      const dx = h.x - b.x;
      const dy = h.y - b.y;
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2) || 1;
      if (d < 230) b.holeT = (b.holeT || 0) + dt;
      if (d < h.r + b.r + 4 || b.holeT > 1.5) {
        this.slingshot(b, h);
        continue;
      }
      const a = (HOLE_G * h.pull) / (d2 + 1800);
      b.vx += (dx / d) * a * dt;
      b.vy += (dy / d) * a * dt;
    }
  }

  postStep(b, ev, n0) {
    if (b.inBucket >= 0) {
      b.thrust = 0;
      return false;
    }
    const cn = this.cane;
    if (cn && cn.ball === b && cn.state !== 'free') this.caneStep(b, cn);
    if (this.lights && !b.soft) this.lightsStep(b, this.lights);
    const tr = this.tree;
    if (tr && tr.star && tr.a > 0.9) this.starStep(b, tr);
    const sm = this.snowman;
    if (sm && !sm.burst && sm.ready) {
      for (const q of sm.parts) {
        if (collide(b, sm.x + q.dx, sm.y + q.dy, b.r + q.r, 0.5) > 0 && !b.soft) {
          this.burstSnowman(sm);
          break;
        }
      }
    }
    for (const bp of this.bumpers) {
      if (bp.r < 4) continue;
      if (collide(b, bp.x, bp.y, b.r + bp.r, 1) > 0) {
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const want = Math.max(sp * 1.08, 600);
        b.vx *= want / sp;
        b.vy *= want / sp;
        this.bump(b, bp);
      }
    }
    if (b.thrust > 0) {
      for (let i = n0; i < ev.length; i++) {
        const e = ev[i];
        if (e.ball !== b || !(e.kind === 'wedge' || (e.kind === 'peg' && e.peg.type === 'solid'))) continue;
        const sp = Math.hypot(b.vx, b.vy) || 1;
        b.dir = [b.vx / sp, b.vy / sp];
        this.burst(b.x, b.y, 6, ['#FFFFFF', '#FFD34D'], 'spark', 100, 240, 0.3);
      }
      if ((b.x <= b.r + 0.5 && b.dir[0] < 0) || (b.x >= W - b.r - 0.5 && b.dir[0] > 0)) {
        b.dir = [-b.dir[0], b.dir[1]];
        this.burst(b.x, b.y, 8, ['#FFFFFF', '#FFD34D'], 'spark', 120, 260, 0.35);
        this.sound('solid', { imp: 400 });
      }
      if (b.y + b.r > LID_Y - 6) b.thrust = 0;
    }
    const P = this.portals;
    if (P && !P.closing && P.a > 0.9 && !b.ported && b.vy > 0) {
      const dx = (b.x - P.inX) / P.rx;
      const dy = (b.y - P.inY) / (P.ry + b.r * 0.5);
      if (dx * dx + dy * dy < 1) {
        this.teleport(b);
        return true;
      }
    }
    return false;
  }

  endEffects() {
    if (this.rocketArm) this.rocketArm = null;
    if (this.tree && !this.tree.out) this.restoreTree();
    if (this.frost && !this.frost.out) this.thaw();
    if (this.lights && !this.lights.out) this.takeDownLights();
    if (this.snowman && !this.snowman.out) this.meltSnowman();
    if (this.cane && !this.cane.out) this.dropCane();
    for (const h of this.holes) if (!h.closing) this.collapseHole(h, false);
    if (this.bumpers.length) this.clearBumpers();
    if (this.portals && !this.portals.closing) this.closePortals();
    if (this.flip) this.endFlip();
  }

  async openHole(team) {
    const g = this.grid;
    const x = W / 2 + (this.rng() - 0.5) * W * 0.34;
    const y = g.y0 + (g.y1 - g.y0) * 0.48;
    const h = { x, y, r: 0, r0: 26, R: Math.min(160, g.sx * 2), a: 0, spin: 0, pull: 0, flash: 0, color: team.color, closing: false };
    this.holes.push(h);
    const c = (this.counter = { a: 0, value: 0, shown: 0, bump: 0, final: false, badge: '', badgeA: 0 });
    this.tween(0.3, k => (c.a = k), ease.outCubic);
    this.sound('hole');
    this.shake = 0.6;
    this.wake();
    await this.tween(0.55, k => {
      h.r = h.r0 * k;
      h.a = Math.min(1, k);
    }, ease.outBack);
    const near = g.pegs
      .filter(p => p.alive && p.s > 0.5 && Math.hypot(p.x - x, p.y - y) < h.R)
      .map(p => ({ p, d: Math.hypot(p.x - x, p.y - y) }))
      .sort((a, b) => a.d - b.d);
    let last = 0;
    for (const { p, d } of near) {
      if (p.type === 'solid') {
        p.wob = 1;
        continue;
      }
      const delay = (d / h.R) * 0.5;
      const dur = 0.6 + (d / h.R) * 0.35;
      last = Math.max(last, delay + dur);
      p.alive = false;
      p.suck = { h, a0: Math.atan2(p.y - y, p.x - x), d0: d, t: -delay, dur };
      this.sucking.push(p);
    }
    await this.wait(last + 0.2);
    h.pull = 1;
  }

  updateHoles(dt) {
    for (const h of this.holes) {
      h.spin += dt * (h.pull > 0 ? 3.4 : 2.4);
      h.flash = Math.max(0, h.flash - dt * 5);
    }
    for (let i = 0; i < this.sucking.length; i++) {
      const p = this.sucking[i];
      const s = p.suck;
      if (!s) {
        this.sucking.splice(i--, 1);
        continue;
      }
      s.t += dt;
      if (s.t < 0) continue;
      const k = Math.min(1, s.t / s.dur);
      const e = k * k;
      const ang = s.a0 + e * 4.4;
      const dist = s.d0 * (1 - e);
      p.ox = s.h.x + Math.cos(ang) * dist - p.x;
      p.oy = s.h.y + Math.sin(ang) * dist - p.y;
      p.s = 1 - e * 0.88;
      if (k < 1) continue;
      p.s = 0;
      p.ox = p.oy = 0;
      p.suck = null;
      this.sucking.splice(i--, 1);
      const pts = PEG_POINTS[p.type];
      this.prePts += pts;
      const c = this.counter;
      c.value += pts;
      c.shown = c.value;
      c.bump = 1;
      s.h.flash = 1;
      this.sound('slurp');
    }
  }

  slingshot(b, h) {
    if (h.pull <= 0) return;
    h.pull = 0;
    const ang = -Math.PI / 2 + (this.rng() - 0.5) * 1.7;
    const off = h.r + b.r + 2;
    b.x = clamp(h.x + Math.cos(ang) * off, b.r, W - b.r);
    b.y = h.y + Math.sin(ang) * off;
    b.vx = Math.cos(ang) * 700;
    b.vy = Math.sin(ang) * 700;
    b.best = b.y;
    b.stall = 0;
    this.floaters.push({ x: h.x, y: h.y - 44, str: 'Slingshot!', color: '#FFFFFF', t: 0, size: 26, life: 1.1 });
    this.sound('slingshot');
    this.collapseHole(h, true);
  }

  collapseHole(h, big) {
    h.closing = true;
    h.pull = 0;
    const r0 = h.r;
    this.parts.push({ x: h.x, y: h.y, vx: 0, vy: 0, g: 0, drag: 0, life: 0.5, t: 0, size: h.R * 1.1, color: '#FFFFFF', shape: 'oring', rot: 0, vr: 0 });
    this.tween(big ? 0.35 : 0.28, k => {
      h.r = r0 * (1 - k);
      h.a = 1 - k;
    }, ease.inBack).then(() => {
      this.holes = this.holes.filter(x => x !== h);
      this.parts.push({ x: h.x, y: h.y, vx: 0, vy: 0, g: 0, drag: 0, life: 0.4, t: 0, size: big ? 44 : 26, color: '#FFFFFF', shape: 'flashstar', rot: 0, vr: 0 });
      this.burst(h.x, h.y, big ? 22 : 12, ['#FFFFFF', h.color, '#C9B8FF'], 'spark', 160, big ? 420 : 260, 0.6);
      this.shake = Math.max(this.shake, big ? 0.9 : 0.4);
    });
  }

  drawHole(g, h) {
    const r = h.r;
    if (r < 0.5 || h.a < 0.01) return;
    const t = this.theme;
    g.save();
    g.globalAlpha = h.a;
    const glow = g.createRadialGradient(h.x, h.y, r * 0.8, h.x, h.y, r * 5);
    glow.addColorStop(0, 'rgba(30,10,60,0.8)');
    glow.addColorStop(0.3, rgba(h.color, 0.32));
    glow.addColorStop(1, rgba(h.color, 0));
    g.fillStyle = glow;
    circle(g, h.x, h.y, r * 5);
    g.fill();
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const lane = i % 3;
      const rad = r * (1.9 + lane * 0.6);
      const a0 = h.spin * (1.8 - lane * 0.35) + i * 1.05;
      g.globalAlpha = h.a * (0.35 + lane * 0.15);
      g.strokeStyle = i % 2 ? '#FFFFFF' : h.color;
      g.lineWidth = 2.4 - lane * 0.5;
      g.beginPath();
      g.arc(h.x, h.y, rad, a0, a0 + 0.9);
      g.stroke();
    }
    g.globalAlpha = h.a;
    const rx = r * 2.5;
    const ry = r * 0.7;
    const disk = (a0, a1) => {
      g.beginPath();
      g.ellipse(h.x, h.y, rx, ry, -0.3, a0, a1);
      g.strokeStyle = t.ink;
      g.lineWidth = 10;
      g.stroke();
      g.strokeStyle = h.color;
      g.lineWidth = 6.5;
      g.stroke();
      g.setLineDash([9, 13]);
      g.lineDashOffset = -h.spin * 28;
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 2.2;
      g.stroke();
      g.setLineDash([]);
    };
    disk(Math.PI, TAU);
    circle(g, h.x, h.y, r);
    g.fillStyle = '#06020E';
    g.fill();
    g.strokeStyle = h.flash > 0.05 ? '#FFFFFF' : rgba('#FFFFFF', 0.7);
    g.lineWidth = 2.5 + h.flash * 2.5;
    g.stroke();
    disk(0, Math.PI);
    g.restore();
  }

  fireLaser(b, p) {
    b.lasers++;
    this.beams.push({ row: p.row, y: p.y, x0: p.x, t: 0, color: b.color, ball: b });
    this.shake = Math.max(this.shake, 0.35);
    this.sound('laser');
  }

  updateBeams(dt) {
    for (let i = 0; i < this.beams.length; i++) {
      const bm = this.beams[i];
      bm.t += dt;
      const reach = bm.t * 1700;
      for (const p of this.grid.pegs) {
        if (p.row !== bm.row || !p.alive || p.type === 'solid' || Math.abs(p.x - bm.x0) > reach) continue;
        const b = bm.ball;
        if (b.inBucket < 0 && !b.done) this.breakPeg(p, b, 'laser');
        else {
          const pts = this.breakPeg(p, null, 'laser');
          if (this.drops && !this.drops.finished) {
            this.drops.extraPegs += pts;
            const c = this.counter;
            c.value += pts;
            c.shown = c.value;
            c.bump = 1;
          }
        }
        this.burst(p.x, p.y, 5, ['#FFFFFF', bm.color], 'spark', 90, 220, 0.3);
      }
      if (bm.t > 0.5) this.beams.splice(i--, 1);
    }
  }

  drawBeam(g, bm) {
    const k = bm.t / 0.5;
    const reach = bm.t * 1700;
    const xa = Math.max(0, bm.x0 - reach);
    const xb = Math.min(W, bm.x0 + reach);
    const a = k < 0.65 ? 1 : Math.max(0, 1 - (k - 0.65) / 0.35);
    g.save();
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(xa, bm.y);
    g.lineTo(xb, bm.y);
    g.globalAlpha = a * 0.3;
    g.strokeStyle = bm.color;
    g.lineWidth = 18;
    g.stroke();
    g.globalAlpha = a;
    g.strokeStyle = this.theme.ink;
    g.lineWidth = 9;
    g.stroke();
    g.strokeStyle = bm.color;
    g.lineWidth = 6;
    g.stroke();
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 2.4;
    g.stroke();
    g.restore();
  }

  async spawnBumpers(team) {
    const g = this.grid;
    const R = 25;
    const spots = [];
    for (let tries = 0; tries < 500 && spots.length < 3; tries++) {
      const x = 72 + this.rng() * (W - 144);
      const y = g.y0 + g.sy * 1.2 + this.rng() * Math.max(10, g.y1 - g.y0 - g.sy * 2.4);
      if (spots.some(o => Math.hypot(o.x - x, o.y - y) < 150)) continue;
      if (g.pegs.some(p => p.type === 'solid' && p.alive && Math.hypot(p.x - x, p.y - y) < R + p.r + 2 * BALL_R + 4)) continue;
      spots.push({ x, y });
    }
    this.sound('pinball');
    this.wake();
    const jobs = spots.map((o, i) => {
      const bp = { x: o.x, y: o.y, r: 0, R, flash: 0, color: team.color };
      this.bumpers.push(bp);
      return this.wait(0.1 + i * 0.16).then(() => {
        for (const p of g.pegs) {
          if (!p.alive || p.type === 'solid' || Math.hypot(p.x - o.x, p.y - o.y) > R + p.r + 10) continue;
          p.alive = false;
          const s0 = p.s;
          this.tween(0.18, k => (p.s = s0 * (1 - k)), ease.inQuad);
        }
        this.sound('bump', { n: i * 2 });
        this.burst(o.x, o.y, 12, ['#FFFFFF', team.color], 'spark', 120, 280, 0.45);
        this.parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, g: 0, drag: 0, life: 0.4, t: 0, size: R * 2.4, color: team.color, shape: 'oring', rot: 0, vr: 0 });
        return this.tween(0.45, k => (bp.r = R * k), ease.outBack);
      });
    });
    await Promise.all(jobs);
    await this.wait(0.15);
  }

  bump(b, bp) {
    bp.flash = 1;
    b.bumps = (b.bumps || 0) + 1;
    this.parts.push({ x: bp.x, y: bp.y, vx: 0, vy: 0, g: 0, drag: 0, life: 0.35, t: 0, size: bp.R * 2.3, color: '#FFFFFF', shape: 'oring', rot: 0, vr: 0 });
    this.burst(b.x, b.y, 6, ['#FFFFFF', bp.color], 'spark', 100, 240, 0.3);
    this.shake = Math.max(this.shake, 0.3);
    if (b.bumps <= 15 && b.owner != null && !b.attract) {
      b.pegPts += 3;
      const c = this.counter;
      c.value += 3;
      c.shown = c.value;
      c.bump = 1;
      this.floaters.push({ x: bp.x, y: bp.y - bp.R - 8, str: '+3', color: '#FFFFFF', t: 0, size: 22 });
    }
    this.sound('bump', { n: b.bumps });
  }

  clearBumpers() {
    const list = this.bumpers.slice();
    list.forEach((bp, i) => {
      const r0 = bp.r;
      this.tween(0.25, k => (bp.r = r0 * (1 - k)), ease.inCubic, i * 0.06);
    });
    this.wait(0.3 + list.length * 0.06).then(() => {
      this.bumpers = this.bumpers.filter(x => !list.includes(x));
    });
  }

  drawBumper(g, bp) {
    const t = this.theme;
    const r = bp.r * (1 + bp.flash * 0.14);
    if (r < 0.5) return;
    circle(g, bp.x, bp.y + 4, r);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fill();
    circle(g, bp.x, bp.y, r);
    g.fillStyle = bp.color;
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 3.5;
    g.stroke();
    circle(g, bp.x, bp.y, r * 0.62);
    g.fillStyle = bp.flash > 0.05 ? '#FFFFFF' : '#FFF4D6';
    g.fill();
    g.lineWidth = 2.5;
    g.stroke();
    circle(g, bp.x, bp.y, r * 0.28);
    g.fillStyle = bp.color;
    g.fill();
    g.stroke();
    g.lineCap = 'round';
    g.beginPath();
    g.arc(bp.x, bp.y, r * 0.8, -2.6, -1.7);
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 3;
    g.stroke();
    if (bp.flash > 0.02) {
      g.globalAlpha = bp.flash;
      circle(g, bp.x, bp.y, r + 5 + (1 - bp.flash) * 12);
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 3;
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  async openPortals() {
    const g = this.grid;
    const best = this.buckets.reduce((bi, b, i, a) => (b.value > a[bi].value ? i : bi), 0);
    const bw = W / this.buckets.length;
    const P = (this.portals = {
      inX: 96 + this.rng() * (W - 192),
      inY: g.y0 + (g.y1 - g.y0) * 0.3,
      outX: (best + 0.5) * bw,
      outY: Math.min(g.y1 + 24, LID_Y - 34),
      rx: Math.min(46, bw / 2 - 6),
      ry: 15,
      a: 0,
      spin: 0,
      closing: false,
      flashOut: 0,
    });
    P.rx = Math.max(P.rx, 34);
    const clear = (x, y) => {
      for (const p of g.pegs) {
        if (!p.alive || Math.abs(p.x - x) > P.rx + p.r + 8 || Math.abs(p.y - y) > P.ry + p.r + 18) continue;
        p.alive = false;
        const s0 = p.s;
        this.tween(0.18, k => (p.s = s0 * (1 - k)), ease.inQuad);
      }
    };
    clear(P.inX, P.inY);
    clear(P.outX, P.outY);
    this.buckets[best].flash = 1;
    this.sound('portal');
    this.wake();
    await this.tween(0.5, k => (P.a = k), ease.outBack);
    await this.wait(0.2);
  }

  teleport(b) {
    const P = this.portals;
    b.ported = true;
    b.script = true;
    const r0 = b.r;
    const x0 = b.x;
    const y0 = b.y;
    this.sound('portal-in');
    this.burst(P.inX, P.inY, 12, [PORTAL_IN, '#FFFFFF'], 'spark', 120, 280, 0.4);
    this.tween(0.2, k => {
      b.x = lerp(x0, P.inX, k);
      b.y = lerp(y0, P.inY, k);
      b.r = r0 * (1 - k * 0.85);
    }, ease.inCubic).then(async () => {
      b.hidden = true;
      await this.wait(0.2);
      b.x = P.outX;
      b.y = P.outY;
      b.hidden = false;
      P.flashOut = 1;
      this.tween(0.4, k => (P.flashOut = 1 - k));
      this.sound('portal-out');
      this.burst(P.outX, P.outY, 16, [PORTAL_OUT, '#FFFFFF'], 'spark', 140, 320, 0.45);
      this.floaters.push({ x: P.outX, y: P.outY - 30, str: 'Portal!', color: '#FFFFFF', t: 0, size: 24 });
      await this.tween(0.2, k => (b.r = lerp(r0 * 0.15, r0, k)), ease.outBack);
      b.r = r0;
      b.vx = 0;
      b.vy = 140;
      b.best = b.y;
      b.stall = 0;
      b.script = false;
    });
  }

  closePortals() {
    const P = this.portals;
    P.closing = true;
    this.tween(0.3, k => (P.a = 1 - k), ease.inCubic).then(() => {
      if (this.portals === P) this.portals = null;
    });
  }

  drawPortals(g, P) {
    this.drawPortal(g, P.inX, P.inY, P.rx, P.ry, PORTAL_IN, P.a, P.spin, 0);
    this.drawPortal(g, P.outX, P.outY, P.rx, P.ry, PORTAL_OUT, P.a, -P.spin, P.flashOut);
  }

  drawPortal(g, x, y, rx, ry, color, a, spin, flash) {
    if (a < 0.01) return;
    const t = this.theme;
    const k = Math.max(0, a);
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.globalAlpha = 0.32 + flash * 0.4;
    g.beginPath();
    g.ellipse(0, 0, rx + 11, ry + 8, 0, 0, TAU);
    g.fillStyle = color;
    g.fill();
    g.globalAlpha = 1;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.fillStyle = '#120A26';
    g.fill();
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const q = 0.3 + i * 0.17;
      const a0 = spin * (2.6 - i * 0.4) * (i % 2 ? -1 : 1) + i * 1.3;
      g.beginPath();
      g.ellipse(0, 0, rx * q, ry * q, 0, a0, a0 + 2.6);
      g.globalAlpha = 0.85;
      g.strokeStyle = i % 2 ? '#FFFFFF' : color;
      g.lineWidth = 2;
      g.stroke();
    }
    g.globalAlpha = 1;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.strokeStyle = t.ink;
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.stroke();
    g.restore();
  }

  updateRocketArm(dt) {
    const arm = this.rocketArm;
    const b = arm.ball;
    arm.t += dt;
    arm.hint = Math.min(1, arm.hint + dt * 3);
    arm.ang = Math.PI / 2 + Math.sin(arm.t * 2.7) * 1.12;
    if (b.done || b.inBucket >= 0) {
      this.rocketArm = null;
      return;
    }
    const g = this.grid;
    if (!b.script && (arm.t > 4.2 || b.y > g.y0 + (g.y1 - g.y0) * 0.72)) this.fireRocket();
  }

  fireRocket() {
    const arm = this.rocketArm;
    if (!arm) return;
    this.rocketArm = null;
    const b = arm.ball;
    if (b.done || b.inBucket >= 0) return;
    b.dir = [Math.cos(arm.ang), Math.sin(arm.ang)];
    b.thrust = 0.8;
    this.shake = Math.max(this.shake, 0.7);
    this.burst(b.x - b.dir[0] * b.r, b.y - b.dir[1] * b.r, 16, ['#FFD34D', '#FFF4C2', '#FFFFFF'], 'spark', 140, 340, 0.45);
    this.sound('launch');
  }

  updateRocketBall(b, dt) {
    let target = b.rot;
    if (this.rocketArm && this.rocketArm.ball === b) target = this.rocketArm.ang;
    else if (b.thrust > 0) target = Math.atan2(b.dir[1], b.dir[0]);
    else if (Math.hypot(b.vx, b.vy) > 60) target = Math.atan2(b.vy, b.vx);
    let d = target - b.rot;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    b.rot += d * (1 - Math.exp(-dt * (b.thrust > 0 ? 30 : 12)));
    if (b.thrust > 0 && !b.hidden) {
      const bx = b.x - Math.cos(b.rot) * b.r * 1.6;
      const by = b.y - Math.sin(b.rot) * b.r * 1.6;
      const rnd = (a, c) => a + this.rng() * (c - a);
      this.parts.push({ x: bx, y: by, vx: -Math.cos(b.rot) * 120 + rnd(-30, 30), vy: -Math.sin(b.rot) * 120 + rnd(-30, 30), g: -60, drag: 3, life: rnd(0.4, 0.6), t: 0, size: rnd(6, 11), color: '#E6E2DA', shape: 'puff', rot: 0, vr: 0 });
      this.parts.push({ x: bx, y: by, vx: -Math.cos(b.rot) * 260 + rnd(-60, 60), vy: -Math.sin(b.rot) * 260 + rnd(-60, 60), g: 0, drag: 2, life: 0.25, t: 0, size: 3, color: '#FFD34D', shape: 'spark', rot: 0, vr: 0 });
    }
  }

  drawRocket(g, b) {
    const t = this.theme;
    const r = b.r;
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.rot || 0);
    g.scale(1.3, 1.3);
    g.lineJoin = 'round';
    if (b.thrust > 0) {
      const fl = 1 + Math.sin(this.time * 70) * 0.2;
      g.beginPath();
      g.moveTo(-r * 1.0, -r * 0.5);
      g.lineTo(-r * 2.7 * fl, 0);
      g.lineTo(-r * 1.0, r * 0.5);
      g.closePath();
      g.fillStyle = '#FFB020';
      g.fill();
      g.beginPath();
      g.moveTo(-r * 1.0, -r * 0.28);
      g.lineTo(-r * 1.9 * fl, 0);
      g.lineTo(-r * 1.0, r * 0.28);
      g.closePath();
      g.fillStyle = '#FFF4C2';
      g.fill();
    }
    g.beginPath();
    g.moveTo(-r * 0.3, -r * 0.6);
    g.lineTo(-r * 1.3, -r * 1.2);
    g.lineTo(-r * 1.05, -r * 0.42);
    g.closePath();
    g.moveTo(-r * 0.3, r * 0.6);
    g.lineTo(-r * 1.3, r * 1.2);
    g.lineTo(-r * 1.05, r * 0.42);
    g.closePath();
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 2.2;
    g.stroke();
    g.beginPath();
    g.moveTo(r * 1.5, 0);
    g.quadraticCurveTo(r * 0.95, -r * 0.74, r * 0.1, -r * 0.7);
    g.lineTo(-r * 1.05, -r * 0.6);
    g.lineTo(-r * 1.05, r * 0.6);
    g.lineTo(r * 0.1, r * 0.7);
    g.quadraticCurveTo(r * 0.95, r * 0.74, r * 1.5, 0);
    g.closePath();
    g.fillStyle = b.color;
    g.fill();
    g.lineWidth = 2.6;
    g.stroke();
    circle(g, r * 0.25, 0, r * 0.3);
    g.fillStyle = '#DFF3FF';
    g.fill();
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }

  drawRocketAim(g, arm) {
    const t = this.theme;
    const b = arm.ball;
    if (b.hidden) return;
    const cx = Math.cos(arm.ang);
    const cy = Math.sin(arm.ang);
    const x0 = b.x + cx * b.r * 1.9;
    const y0 = b.y + cy * b.r * 1.9;
    const x1 = b.x + cx * (b.r * 1.9 + 78);
    const y1 = b.y + cy * (b.r * 1.9 + 78);
    g.save();
    g.globalAlpha = arm.hint;
    g.lineCap = 'round';
    g.setLineDash([9, 9]);
    g.lineDashOffset = -this.time * 50;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.strokeStyle = t.ink;
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 3.5;
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(x1 + cx * 14, y1 + cy * 14);
    g.lineTo(x1 - cy * 10, y1 + cx * 10);
    g.lineTo(x1 + cy * 10, y1 - cx * 10);
    g.closePath();
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    g.stroke();
    g.globalAlpha = arm.hint * (0.75 + Math.sin(this.time * 5) * 0.25);
    text(g, 'Tap to fire!', clamp(b.x, 70, W - 70), Math.max(ZONE_H + 14, b.y - b.r - 30), 20, '#FFFFFF', t.ink, 6, 700);
    g.restore();
  }

  startFlip(b) {
    b.flipped = true;
    if (this.flip) return;
    const f = (this.flip = { k: 0, ending: false });
    for (const o of this.balls) {
      if (!o.upside) continue;
      o.flipped = true;
      if (o.inBucket < 0) {
        o.vy = -Math.abs(o.vy) * 0.4 - 110;
        o.best = o.y;
      }
    }
    this.sound('flip');
    this.shake = Math.max(this.shake, 0.6);
    if (!REDUCED) this.canvas.classList.add('flipped');
    this.floaters.push({ x: W / 2, y: this.midY, str: 'Upside down!', color: '#FFFFFF', t: 0, size: 34, life: 1.2, rot: REDUCED ? 0 : Math.PI });
    this.tween(0.12, k => (f.k = k));
    this.wait(1.05).then(() => {
      if (this.flip === f) this.endFlip();
    });
  }

  endFlip() {
    const f = this.flip;
    if (!f || f.ending) return;
    f.ending = true;
    this.canvas.classList.remove('flipped');
    this.sound('whoosh');
    const k0 = f.k;
    this.tween(0.15, k => (f.k = k0 * (1 - k))).then(() => {
      if (this.flip === f) this.flip = null;
    });
  }

  get tapAction() {
    return !!this.rocketArm || (!!this.cane && this.cane.state === 'swing');
  }

  tapAct() {
    if (this.rocketArm) this.fireRocket();
    else this.releaseCane();
  }

  addPts(n) {
    const d = this.drops;
    if (!d || d.finished) return;
    d.extraPegs += n;
    const c = this.counter;
    c.value += n;
    c.shown = c.value;
    c.bump = 1;
  }

  startSleigh(team, d) {
    const dir = this.rng() < 0.5 ? 1 : -1;
    d.pending += 3;
    this.sleigh = { team, d, dir, t: -0.45, dur: 2.4, x: dir > 0 ? -190 : W + 190, y: ZONE_H + 50, drops: [0.3, 0.5, 0.7], dropped: 0 };
    this.wait(0.2).then(() => this.sound('sleigh'));
  }

  updateSleigh(dt) {
    const s = this.sleigh;
    s.t += dt;
    if (s.t < 0) return;
    const k = s.t / s.dur;
    const x0 = s.dir > 0 ? -190 : W + 190;
    s.x = lerp(x0, W - x0, k);
    s.y = ZONE_H + 50 + Math.sin(k * Math.PI * 2.4) * 9 + Math.sin(k * Math.PI) * 12;
    if (this.rng() < 0.8) {
      this.parts.push({
        x: s.x - s.dir * (60 + this.rng() * 20), y: s.y + 16 + (this.rng() - 0.5) * 16, vx: -s.dir * 40, vy: 30 + this.rng() * 40, g: 60, drag: 1.4,
        life: 0.8, t: 0, size: 3 + this.rng() * 3.5, color: this.rng() < 0.55 ? '#FFD84A' : '#FFFFFF', shape: 'star', rot: 0, vr: 0,
      });
    }
    while (s.dropped < s.drops.length && k >= s.drops[s.dropped]) this.dropPresent(s, s.dropped++);
    if (k >= 1) this.sleigh = null;
  }

  dropPresent(s, i) {
    const d = s.d;
    if (this.drops !== d) return;
    const x = clamp(s.x - s.dir * 44, 24, W - 24);
    const nb = new Ball(x, s.y + 26, (this.rng() * 2 ** 32) >>> 0, { r: 12, owner: s.team.id });
    nb.vx = s.dir * 110 + (this.rng() - 0.5) * 70;
    nb.vy = -40;
    nb.soft = true;
    nb.skin = 'gift';
    nb.color = BULBS[(i * 2 + 2) % BULBS.length];
    nb.team = s.team;
    nb.best = nb.y;
    d.balls.push(nb);
    this.balls.push(nb);
    this.burst(x, s.y + 14, 10, ['#FFFFFF', nb.color, '#FFD84A'], 'star', 60, 180, 0.5);
    this.sound('present');
  }

  drawSleigh(g, s) {
    if (s.t < 0) return;
    const t = this.theme;
    g.save();
    g.translate(s.x, s.y);
    g.scale(s.dir * 1.45, 1.45);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(24, -4);
    g.quadraticCurveTo(52, 8, 74, -2);
    g.moveTo(24, -4);
    g.quadraticCurveTo(70, 10, 116, -2);
    g.strokeStyle = t.ink;
    g.lineWidth = 1.8;
    g.stroke();
    const gal = this.time * 16;
    this.drawReindeer(g, 122, Math.sin(gal + 1.6) * 3, gal + 1.6, false);
    this.drawReindeer(g, 80, Math.sin(gal) * 3, gal, true);
    circle(g, -30, -18, 12);
    g.fillStyle = '#C8925A';
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 2.5;
    g.stroke();
    rr(g, -12, -34, 20, 24, 8);
    g.fillStyle = s.team.color;
    g.fill();
    g.stroke();
    circle(g, 0, -40, 8);
    g.fillStyle = '#FFD9B8';
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(1, -33, 7.5, 6, 0, 0, Math.PI);
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-8, -44);
    g.quadraticCurveTo(-2, -58, -14, -60);
    g.lineTo(8, -45);
    g.closePath();
    g.fillStyle = s.team.color;
    g.fill();
    g.stroke();
    circle(g, -15, -60, 3.5);
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-44, -20);
    g.quadraticCurveTo(-46, 6, -30, 10);
    g.lineTo(18, 10);
    g.quadraticCurveTo(30, 8, 32, -8);
    g.lineTo(20, -10);
    g.quadraticCurveTo(10, -2, -4, -4);
    g.lineTo(-30, -6);
    g.quadraticCurveTo(-34, -16, -44, -20);
    g.closePath();
    g.fillStyle = '#1F9558';
    g.fill();
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.moveTo(-36, 2);
    g.lineTo(24, 2);
    g.strokeStyle = '#F5C542';
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.moveTo(-28, 10);
    g.lineTo(-28, 18);
    g.moveTo(12, 10);
    g.lineTo(12, 18);
    g.moveTo(-42, 18);
    g.lineTo(30, 18);
    g.quadraticCurveTo(42, 18, 40, 8);
    g.strokeStyle = t.ink;
    g.lineWidth = 3;
    g.stroke();
    g.restore();
  }

  drawReindeer(g, x, y, gal, lead) {
    const t = this.theme;
    g.save();
    g.translate(x, y);
    g.strokeStyle = t.ink;
    g.lineWidth = 2.5;
    g.beginPath();
    for (const [lx, ph] of [[-10, 0], [-5, 1.4], [7, 2.6], [12, 4]]) {
      const sw = Math.sin(gal + ph) * 6;
      g.moveTo(lx, 4);
      g.lineTo(lx + sw, 15);
    }
    g.stroke();
    g.beginPath();
    g.ellipse(0, 0, 17, 8, 0, 0, TAU);
    g.fillStyle = '#9A6B43';
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(11, -3);
    g.lineTo(18, -12);
    g.lineWidth = 6;
    g.strokeStyle = t.ink;
    g.stroke();
    g.lineWidth = 3.5;
    g.strokeStyle = '#9A6B43';
    g.stroke();
    g.beginPath();
    g.ellipse(21, -14, 7.5, 5.5, 0.2, 0, TAU);
    g.fillStyle = '#9A6B43';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = t.ink;
    g.stroke();
    g.beginPath();
    g.moveTo(18, -19);
    g.lineTo(14, -29);
    g.moveTo(16, -24);
    g.lineTo(11, -26);
    g.moveTo(21, -19);
    g.lineTo(24, -29);
    g.moveTo(23, -24);
    g.lineTo(28, -26);
    g.lineWidth = 2.2;
    g.stroke();
    circle(g, 22, -15.5, 1.3);
    g.fillStyle = t.ink;
    g.fill();
    if (lead) {
      const glow = g.createRadialGradient(28.5, -13, 0, 28.5, -13, 11);
      glow.addColorStop(0, 'rgba(255,111,168,0.75)');
      glow.addColorStop(1, 'rgba(255,111,168,0)');
      g.fillStyle = glow;
      circle(g, 28.5, -13, 11);
      g.fill();
    }
    circle(g, 28.5, -13, 3.2);
    g.fillStyle = lead ? '#FF6FA8' : t.ink;
    g.fill();
    g.restore();
  }

  async hangLights() {
    const gr = this.grid;
    const span = gr.y1 - gr.y0;
    const left = this.rng() < 0.5;
    const strings = [0.2, 0.5, 0.8].map((f, i) => {
      const w = W * (0.46 + this.rng() * 0.12);
      let cx = W / 2 + (this.rng() - 0.5) * 110;
      if (i !== 1) cx = (i === 0) === left ? w / 2 + 26 : W - w / 2 - 26;
      const y = gr.y0 + span * f;
      const bulbs = Array.from({ length: 6 }, (_, j) => ({ t: (j + 0.5) / 6, color: BULBS[(i * 2 + j) % BULBS.length], on: 0, pop: 0 }));
      return {
        x0: cx - w / 2, x1: cx + w / 2, y0: y + (this.rng() - 0.5) * 26, y1: y + (this.rng() - 0.5) * 26,
        sag: 30 + this.rng() * 16, k: 0, lit: false, wob: 0, bulbs,
      };
    });
    const L = (this.lights = { strings, out: false, a: 1 });
    this.sound('lights');
    await Promise.all(strings.map((s, i) => this.tween(0.5, k => (s.k = k), ease.outBack, i * 0.12)));
    return L;
  }

  curvePt(s, u) {
    const wob = Math.sin(this.time * 10) * s.wob * 9;
    return { x: lerp(s.x0, s.x1, u), y: lerp(s.y0, s.y1, u) + (s.sag + wob) * 4 * u * (1 - u) - (1 - s.k) * 60 };
  }

  lightsStep(b, L) {
    for (const s of L.strings) {
      if (s.lit || s.k < 0.95) continue;
      if (b.x < s.x0 - b.r || b.x > s.x1 + b.r) continue;
      const u = clamp((b.x - s.x0) / (s.x1 - s.x0), 0, 1);
      const p = this.curvePt(s, u);
      if (Math.abs(b.y - p.y) < b.r + 4) this.lightString(s, u);
    }
  }

  lightString(s, u) {
    s.lit = true;
    s.wob = 1;
    const n = s.bulbs.length;
    const j0 = clamp(Math.round(u * n - 0.5), 0, n - 1);
    this.addPts(3 * n);
    const mid = this.curvePt(s, 0.5);
    this.floaters.push({ x: clamp(mid.x, 70, W - 70), y: mid.y - 16, str: `+${3 * n}`, color: s.bulbs[j0].color, t: 0, size: 26, life: 1.2 });
    s.bulbs.forEach((bl, j) => {
      this.wait(Math.abs(j - j0) * 0.075).then(() => {
        bl.pop = 1;
        this.tween(0.25, k => (bl.on = k), ease.outCubic);
        const p = this.curvePt(s, bl.t);
        this.burst(p.x, p.y + 12, 6, [bl.color, '#FFFFFF'], 'spark', 60, 160, 0.35);
        this.sound('twinkle', { n: j });
      });
    });
    const all = this.lights.strings.every(x => x.lit);
    if (all) {
      this.wait(n * 0.075 + 0.15).then(() => {
        if (!this.lights) return;
        this.addPts(20);
        this.floaters.push({ x: W / 2, y: this.grid.y0 + 40, str: 'All lit! +20', color: '#FFD84A', t: 0, size: 32, life: 1.6 });
        this.fireworkBurst(W / 2, this.grid.y0 + 40, BULBS, 36);
        this.sound('treestar');
      });
    }
  }

  updateLights(dt) {
    for (const s of this.lights.strings) {
      s.wob *= Math.exp(-dt * 3);
      for (const bl of s.bulbs) bl.pop *= Math.exp(-dt * 6);
    }
  }

  takeDownLights() {
    const L = this.lights;
    L.out = true;
    this.tween(0.5, k => (L.a = 1 - k), ease.inCubic, 0.2).then(() => {
      if (this.lights === L) this.lights = null;
    });
  }

  drawLights(g, L) {
    const t = this.theme;
    g.save();
    g.globalAlpha = L.a;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of L.strings) {
      if (s.k < 0.01) continue;
      g.globalAlpha = L.a * Math.min(1, s.k);
      g.beginPath();
      for (let i = 0; i <= 18; i++) {
        const p = this.curvePt(s, i / 18);
        if (i) g.lineTo(p.x, p.y);
        else g.moveTo(p.x, p.y);
      }
      g.strokeStyle = t.ink;
      g.lineWidth = 3;
      g.stroke();
      s.bulbs.forEach((bl, j) => {
        const p = this.curvePt(s, bl.t);
        const tw = bl.on * (0.82 + Math.sin(this.time * 6 + j * 1.7) * 0.18);
        if (tw > 0.02) {
          const glow = g.createRadialGradient(p.x, p.y + 12, 0, p.x, p.y + 12, 32);
          glow.addColorStop(0, rgba(bl.color, 0.7 * tw));
          glow.addColorStop(1, rgba(bl.color, 0));
          g.fillStyle = glow;
          circle(g, p.x, p.y + 12, 32);
          g.fill();
        }
        g.save();
        g.translate(p.x, p.y);
        const sc = 1 + bl.pop * 0.45;
        g.scale(sc, sc);
        rr(g, -3.5, -1, 7, 6, 1.5);
        g.fillStyle = t.ink;
        g.fill();
        g.beginPath();
        g.ellipse(0, 12, 6.4, 8.8, 0, 0, TAU);
        g.fillStyle = bl.on > 0.02 ? bl.color : rgba(bl.color, 0.5);
        g.fill();
        g.strokeStyle = t.ink;
        g.lineWidth = 2;
        g.stroke();
        g.beginPath();
        g.ellipse(-2.2, 9, 1.7, 3.2, 0.3, 0, TAU);
        g.fillStyle = rgba('#FFFFFF', 0.4 + bl.on * 0.5);
        g.fill();
        g.restore();
      });
    }
    g.restore();
  }

  hangCane(b) {
    const x = b.x;
    const px = clamp(x < W / 2 ? x + W * 0.36 : x - W * 0.36, 70, W - 70);
    const dir = Math.sign(x - px) || 1;
    const hx = px + dir * 14;
    const hy = ZONE_H + 26;
    const L = Math.hypot(hx - b.x, hy - b.y) + 70;
    this.cane = { ball: b, px, dir, hx, hy, L, state: 'wait', t: 0, a: 0, hint: 0, out: false };
    const c = this.cane;
    this.tween(0.45, k => (c.a = k), ease.outBack);
  }

  caneStep(b, c) {
    const dx = b.x - c.hx;
    const dy = b.y - c.hy;
    const d = Math.hypot(dx, dy) || 1;
    if (c.state === 'wait') {
      if (d < c.L) return;
      c.state = 'swing';
      c.t = 0;
      this.sound('ribbon');
      this.tween(0.3, k => (c.hint = k), ease.outCubic);
    }
    if (d > c.L) {
      const nx = dx / d;
      const ny = dy / d;
      b.x = c.hx + nx * c.L;
      b.y = c.hy + ny * c.L;
      const vr = b.vx * nx + b.vy * ny;
      if (vr > 0) {
        b.vx -= vr * nx;
        b.vy -= vr * ny;
      }
    }
    b.stall = 0;
  }

  updateCane(dt) {
    const c = this.cane;
    if (c.state !== 'swing') return;
    c.t += dt;
    if (c.t > 3) this.releaseCane();
  }

  releaseCane() {
    const c = this.cane;
    if (!c || c.state !== 'swing') return;
    c.state = 'free';
    const b = c.ball;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 360) {
      const k = 360 / (sp || 1);
      b.vx *= k;
      b.vy *= k;
    }
    this.burst(b.x, b.y, 12, ['#FFFFFF', b.color], 'rect', 80, 240, 0.6);
    this.sound('snap');
    this.tween(0.25, k => (c.hint = 1 - k));
    this.dropCane(0.35);
  }

  dropCane(delay = 0) {
    const c = this.cane;
    c.out = true;
    if (c.state === 'swing') c.state = 'free';
    this.tween(0.45, k => (c.a = 1 - k), ease.inBack, delay).then(() => {
      if (this.cane === c) this.cane = null;
    });
  }

  drawCane(g, c) {
    const t = this.theme;
    const col = c.ball.color;
    const yo = -(1 - c.a) * 120;
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (c.state !== 'free' && !c.ball.done) {
      const b = c.ball;
      const d = Math.hypot(b.x - c.hx, b.y - c.hy);
      const slack = c.state === 'wait' ? Math.max(0, c.L - d) * 0.5 : 0;
      const mx = (b.x + c.hx) / 2;
      const my = (b.y + c.hy + yo) / 2 + slack;
      g.beginPath();
      g.moveTo(c.hx, c.hy + yo);
      g.quadraticCurveTo(mx, my, b.x, b.y);
      g.strokeStyle = t.ink;
      g.lineWidth = 5.5;
      g.stroke();
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.stroke();
      g.setLineDash([5, 9]);
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 1.6;
      g.stroke();
      g.setLineDash([]);
    }
    g.translate(0, yo);
    const r = 14;
    const cx = c.px + c.dir * r;
    const path = () => {
      g.beginPath();
      g.moveTo(c.px, -30);
      g.lineTo(c.px, c.hy - r);
      if (c.dir > 0) g.arc(cx, c.hy - r, r, Math.PI, Math.PI * 0.05, true);
      else g.arc(cx, c.hy - r, r, 0, Math.PI * 0.95);
    };
    path();
    g.strokeStyle = t.ink;
    g.lineWidth = 15;
    g.stroke();
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 10;
    g.stroke();
    g.setLineDash([7, 8]);
    g.lineDashOffset = 2;
    g.strokeStyle = col;
    g.lineWidth = 10;
    g.lineCap = 'butt';
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  drawCaneHint(g, c) {
    const t = this.theme;
    const b = c.ball;
    g.save();
    g.globalAlpha = c.hint * (0.75 + Math.sin(this.time * 5) * 0.25);
    text(g, 'Tap to let go!', clamp(b.x, 80, W - 80), Math.max(ZONE_H + 14, b.y - b.r - 30), 20, '#FFFFFF', t.ink, 6, 700);
    g.restore();
  }

  async growTree() {
    const gr = this.grid;
    for (const p of gr.pegs) {
      if (p.hx == null) {
        p.hx = p.x;
        p.hy = p.y;
      }
    }
    const pegs = gr.pegs.filter(p => p.alive && p.s > 0.5).sort((a, b) => a.y - b.y || a.x - b.x);
    const N = pegs.length;
    const top = gr.y0 + 24;
    const bottom = gr.y1 - 4;
    const gap = 52;
    const maxC = Math.floor((W - 150) / gap) + 1;
    let best = null;
    for (let R = 3; R <= 14; R++) {
      const dy = (bottom - top) / (R - 1);
      if (dy < 36) break;
      for (let m = 0.5; m <= 1.61; m += 0.1) {
        const cs = Array.from({ length: R }, (_, i) => Math.min(maxC, 2 + Math.round(i * m)));
        const tot = cs.reduce((a, c) => a + c, 0);
        const score = Math.abs(tot - N) + Math.abs(m - 1) * 3;
        if (!best || score < best.score) best = { cs, dy, score };
      }
    }
    const slots = [];
    best.cs.forEach((c, i) => {
      for (let j = 0; j < c; j++) slots.push({ x: W / 2 + (j - (c - 1) / 2) * gap, y: top + i * best.dy });
    });
    const halfW = ((Math.max(...best.cs) - 1) * gap) / 2 + 34;
    const tr = (this.tree = { a: 0, top, bottom, halfW, sx: W / 2, sy: top - 44, star: { r: 18, hit: false, pop: 0 }, out: false });
    this.sound('tree');
    const jobs = [this.tween(0.6, k => (tr.a = k), ease.outCubic)];
    pegs.forEach((p, k) => {
      const sl = slots[k];
      if (!sl) {
        p.alive = false;
        const s0 = p.s;
        jobs.push(this.tween(0.25, q => (p.s = s0 * (1 - q)), ease.inBack, this.rng() * 0.2));
        return;
      }
      const x0 = p.x;
      const y0 = p.y;
      p.type = this.rng() < 0.55 ? 'gold' : 'silver';
      p.orn = BULBS[k % BULBS.length];
      jobs.push(this.tween(0.7, q => {
        p.x = lerp(x0, sl.x, q);
        p.y = lerp(y0, sl.y, q);
      }, ease.outBack, 0.05 + (sl.y - top) / 900 + this.rng() * 0.08));
    });
    await Promise.all(jobs);
    tr.star.pop = 1;
    this.tween(0.5, k => (tr.star.pop = 1 - k), ease.outCubic);
    this.burst(tr.sx, tr.sy, 14, ['#FFD84A', '#FFFFFF'], 'star', 80, 220, 0.6);
    this.sound('twinkle', { n: 6 });
    await this.wait(0.2);
  }

  starStep(b, tr) {
    const st = tr.star;
    if (collide(b, tr.sx, tr.sy, b.r + st.r, 0.75) <= 0 || b.soft) return;
    st.pop = 1;
    this.tween(0.6, k => (st.pop = 1 - k), ease.outCubic);
    if (st.hit) return;
    st.hit = true;
    this.addPts(25);
    this.floaters.push({ x: clamp(tr.sx, 90, W - 90), y: tr.sy + 44, str: 'Star! +25', color: '#FFD84A', t: 0, size: 32, life: 1.5 });
    this.fireworkBurst(tr.sx, tr.sy, ['#FFD84A', '#FFFFFF', '#F5C542'], 40);
    this.shake = Math.max(this.shake, 0.6);
    this.sound('treestar');
  }

  restoreTree() {
    const tr = this.tree;
    tr.out = true;
    for (const p of this.grid.pegs) {
      p.orn = null;
      if (p.hx == null || (p.x === p.hx && p.y === p.hy)) continue;
      if (!p.alive) {
        p.x = p.hx;
        p.y = p.hy;
        continue;
      }
      const x0 = p.x;
      const y0 = p.y;
      this.tween(0.5, q => {
        p.x = lerp(x0, p.hx, q);
        p.y = lerp(y0, p.hy, q);
      }, ease.inOutCubic, 0.25);
    }
    this.tween(0.5, k => (tr.a = 1 - k), ease.inCubic, 0.25).then(() => {
      if (this.tree === tr) this.tree = null;
    });
  }

  drawTree(g, tr) {
    const t = this.theme;
    const a = tr.a;
    if (a < 0.01) return;
    const cx = tr.sx;
    const top = tr.top - 30;
    const bot = tr.bottom + 26;
    const hw = tr.halfW * a;
    g.save();
    rr(g, cx - 22, bot - 4, 44, 46 * a, 6);
    g.fillStyle = rgba('#8A5A35', 0.55 * a);
    g.fill();
    const tiers = 3;
    for (let i = tiers - 1; i >= 0; i--) {
      const y0 = lerp(top, bot, i / tiers) - (i ? 18 : 0);
      const y1 = lerp(top, bot, (i + 1) / tiers);
      const w = hw * ((i + 1) / tiers);
      g.beginPath();
      g.moveTo(cx, y0);
      g.lineTo(cx + w, y1);
      g.quadraticCurveTo(cx, y1 + 16, cx - w, y1);
      g.closePath();
      g.fillStyle = rgba('#1F9558', 0.26 * a);
      g.fill();
      g.strokeStyle = rgba(t.ink, 0.18 * a);
      g.lineWidth = 2;
      g.stroke();
    }
    g.setLineDash([3, 6]);
    g.lineCap = 'round';
    g.strokeStyle = rgba('#F5C542', 0.75 * a);
    g.lineWidth = 3;
    for (let i = 1; i <= 3; i++) {
      const y = lerp(top, bot, i / 3.6);
      const w = hw * (i / 3.6) * 0.95;
      g.beginPath();
      g.moveTo(cx - w, y - 10);
      g.quadraticCurveTo(cx, y + 26, cx + w, y + 6);
      g.stroke();
    }
    g.setLineDash([]);
    g.restore();
  }

  drawTreeStar(g, tr) {
    const t = this.theme;
    const st = tr.star;
    const a = tr.a;
    if (a < 0.01) return;
    for (const p of this.grid.pegs) {
      if (!p.orn || !p.alive || p.s < 0.05) continue;
      const r = (p.r + 2.5) * p.s * (1 + p.wob * 0.35);
      rr(g, p.x - 3, p.y - r - 4, 6, 5, 1.5);
      g.fillStyle = '#F5C542';
      g.fill();
      g.strokeStyle = t.ink;
      g.lineWidth = 1.6;
      g.stroke();
      circle(g, p.x, p.y, r);
      g.fillStyle = p.orn;
      g.fill();
      g.lineWidth = 2.2;
      g.stroke();
      circle(g, p.x - r * 0.35, p.y - r * 0.35, r * 0.28);
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fill();
    }
    g.save();
    g.translate(tr.sx, tr.sy);
    const s = a * (1 + st.pop * 0.35);
    g.scale(s, s);
    if (st.hit) {
      const glow = g.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, 'rgba(255,216,74,0.6)');
      glow.addColorStop(1, 'rgba(255,216,74,0)');
      g.fillStyle = glow;
      circle(g, 0, 0, 46);
      g.fill();
    }
    g.rotate(Math.sin(this.time * 1.5) * 0.08);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? st.r * 0.45 : st.r * 1.15;
      const an = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i) g.lineTo(Math.cos(an) * r, Math.sin(an) * r);
      else g.moveTo(Math.cos(an) * r, Math.sin(an) * r);
    }
    g.closePath();
    g.fillStyle = '#FFD84A';
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.stroke();
    g.beginPath();
    g.moveTo(-4, -9);
    g.lineTo(-1, -14);
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    g.stroke();
    g.restore();
  }

  async freezeBoard() {
    const ferns = [];
    const add = (x, y, ang) => ferns.push({ x, y, ang, len: 50 + this.rng() * 60, side: 0.5 + this.rng() * 0.25 });
    for (let i = 0; i < 9; i++) {
      add(0, ZONE_H + 40 + i * 64 + this.rng() * 30, (this.rng() - 0.5) * 0.9);
      add(W, ZONE_H + 40 + i * 64 + this.rng() * 30, Math.PI + (this.rng() - 0.5) * 0.9);
    }
    for (let i = 0; i < 6; i++) add(60 + i * 104 + this.rng() * 40, ZONE_H, Math.PI / 2 + (this.rng() - 0.5) * 0.9);
    const f = (this.frost = { a: 0, ferns, out: false });
    this.sound('frost');
    this.shake = Math.max(this.shake, 0.3);
    await this.tween(0.9, k => (f.a = k), ease.outCubic);
  }

  thaw() {
    const f = this.frost;
    f.out = true;
    this.tween(0.6, k => (f.a = 1 - k), ease.inCubic, 0.2).then(() => {
      if (this.frost === f) this.frost = null;
    });
  }

  drawFrost(g, f) {
    const a = f.a;
    if (a < 0.01) return;
    g.save();
    const edge = (x0, y0, x1, y1) => {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `rgba(215,238,255,${0.75 * a})`);
      gr.addColorStop(1, 'rgba(215,238,255,0)');
      return gr;
    };
    g.fillStyle = edge(0, 0, 90, 0);
    g.fillRect(0, ZONE_H, 90, LID_Y - ZONE_H);
    g.fillStyle = edge(W, 0, W - 90, 0);
    g.fillRect(W - 90, ZONE_H, 90, LID_Y - ZONE_H);
    g.fillStyle = edge(0, ZONE_H, 0, ZONE_H + 70);
    g.fillRect(0, ZONE_H, W, 70);
    g.lineCap = 'round';
    g.strokeStyle = `rgba(255,255,255,${0.95 * a})`;
    g.lineWidth = 2.2;
    g.beginPath();
    for (const fe of f.ferns) {
      const L = fe.len * a;
      const ex = fe.x + Math.cos(fe.ang) * L;
      const ey = fe.y + Math.sin(fe.ang) * L;
      g.moveTo(fe.x, fe.y);
      g.lineTo(ex, ey);
      for (const q of [0.35, 0.6, 0.85]) {
        const bx = fe.x + Math.cos(fe.ang) * L * q;
        const by = fe.y + Math.sin(fe.ang) * L * q;
        const bl = L * 0.32 * (1.1 - q);
        for (const sgn of [-1, 1]) {
          g.moveTo(bx, by);
          g.lineTo(bx + Math.cos(fe.ang + sgn * fe.side) * bl, by + Math.sin(fe.ang + sgn * fe.side) * bl);
        }
      }
    }
    g.stroke();
    for (const p of this.grid.pegs) {
      if (!p.alive || p.s < 0.3) continue;
      const x = p.x + p.ox;
      const y = p.y + p.oy;
      const r = (p.r + 4) * p.s;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const an = (i * Math.PI) / 3 + 0.3;
        if (i) g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r);
        else g.moveTo(x + Math.cos(an) * r, y + Math.sin(an) * r);
      }
      g.closePath();
      g.fillStyle = `rgba(190,228,255,${0.45 * a})`;
      g.fill();
      g.strokeStyle = `rgba(255,255,255,${0.95 * a})`;
      g.lineWidth = 1.6;
      g.stroke();
    }
    g.restore();
  }

  async buildSnowman(team) {
    const gr = this.grid;
    const x = W / 2 + (this.rng() - 0.5) * W * 0.34;
    const y = gr.y0 + (gr.y1 - gr.y0) * 0.46;
    const parts = [{ dx: 0, dy: 30, r: 28 }, { dx: 0, dy: -12, r: 21 }, { dx: 0, dy: -44, r: 15 }];
    const sm = (this.snowman = { x, y, parts, k: [0, 0, 0], hat: 0, color: team.color, team, burst: false, ready: false, out: false, a: 1 });
    for (const p of gr.pegs) {
      if (!p.alive) continue;
      if (!parts.some(q => Math.hypot(p.x - (x + q.dx), p.y - (y + q.dy)) < q.r + p.r + 2 * BALL_R + 4)) continue;
      p.alive = false;
      const s0 = p.s;
      this.tween(0.25, k => (p.s = s0 * (1 - k)), ease.inBack);
    }
    for (let i = 0; i < 3; i++) {
      this.wait(0.15 + i * 0.22).then(() => {
        const q = parts[i];
        this.burst(x + q.dx, y + q.dy, 10, ['#FFFFFF', '#DCEBFA'], 'flake', 60, 180, 0.5, 60);
        this.sound('snowman', { n: i });
      });
      this.tween(0.4, k => (sm.k[i] = k), ease.outBack, 0.15 + i * 0.22);
    }
    await this.tween(0.35, k => (sm.hat = k), ease.outBack, 0.85);
    sm.ready = true;
  }

  burstSnowman(sm) {
    sm.burst = true;
    const d = this.drops;
    const rnd = (a, b) => a + this.rng() * (b - a);
    for (const q of sm.parts) {
      const cx = sm.x + q.dx;
      const cy = sm.y + q.dy;
      for (let i = 0; i < 7; i++) {
        this.parts.push({ x: cx + rnd(-q.r, q.r) * 0.6, y: cy + rnd(-q.r, q.r) * 0.6, vx: rnd(-160, 160), vy: rnd(-200, 40), g: 300, drag: 2.6, life: rnd(0.5, 0.9), t: 0, size: rnd(q.r * 0.4, q.r * 0.8), color: '#FFFFFF', shape: 'puff', rot: 0, vr: 0 });
      }
      for (let i = 0; i < 12; i++) {
        this.parts.push({ x: cx, y: cy, vx: rnd(-320, 320), vy: rnd(-480, -60), g: 700, drag: 1.2, life: rnd(0.7, 1.2), t: 0, size: rnd(2.5, 5), color: i % 3 ? '#FFFFFF' : '#DCEBFA', shape: 'flake', rot: 0, vr: 0 });
      }
    }
    this.parts.push({ x: sm.x, y: sm.y - 66, vx: rnd(-80, 80), vy: -520, g: 1100, drag: 0.3, life: 1.2, t: 0, size: 16, color: this.theme.ink, shape: 'rect', rot: 0, vr: rnd(-10, 10) });
    this.parts.push({ x: sm.x + 6, y: sm.y - 44, vx: rnd(-200, 200), vy: -420, g: 1100, drag: 0.3, life: 1.1, t: 0, size: 10, color: '#FF8A3C', shape: 'rect', rot: 0, vr: rnd(-16, 16) });
    if (d && !d.finished) {
      sm.parts.forEach((q, i) => {
        const nb = new Ball(sm.x + q.dx, sm.y + q.dy, (this.rng() * 2 ** 32) >>> 0, { r: 10, owner: sm.team.id });
        nb.vx = (i - 1) * 240 + rnd(-60, 60);
        nb.vy = -300 - this.rng() * 180;
        nb.skin = 'snow';
        nb.color = '#FFFFFF';
        nb.team = sm.team;
        nb.best = nb.y;
        d.balls.push(nb);
        d.pending++;
        this.balls.push(nb);
      });
    }
    this.floaters.push({ x: clamp(sm.x, 110, W - 110), y: sm.y - 70, str: 'Snowball fight!', color: '#FFFFFF', t: 0, size: 28, life: 1.4 });
    this.shake = Math.max(this.shake, 0.9);
    this.sound('snowburst');
    this.snowman = null;
    this.wake();
  }

  meltSnowman() {
    const sm = this.snowman;
    sm.out = true;
    sm.ready = false;
    this.tween(0.45, k => (sm.a = 1 - k), ease.inBack, 0.2).then(() => {
      if (this.snowman === sm) this.snowman = null;
    });
  }

  drawSnowman(g, sm) {
    const t = this.theme;
    const [b0, b1, b2] = sm.parts;
    g.save();
    g.translate(sm.x, sm.y);
    g.scale(sm.a, sm.a);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (sm.k[1] > 0.5) {
      const wave = Math.sin(this.time * 3) * 0.15;
      g.beginPath();
      g.moveTo(-18, b1.dy - 2);
      g.lineTo(-44, b1.dy - 20 + wave * 20);
      g.moveTo(-36, b1.dy - 15);
      g.lineTo(-40, b1.dy - 27);
      g.moveTo(18, b1.dy - 2);
      g.lineTo(44, b1.dy - 22 - wave * 20);
      g.moveTo(36, b1.dy - 16);
      g.lineTo(44, b1.dy - 10);
      g.strokeStyle = t.ink;
      g.lineWidth = 5.5;
      g.stroke();
      g.strokeStyle = '#8A5A35';
      g.lineWidth = 3;
      g.stroke();
    }
    sm.parts.forEach((q, i) => {
      const k = sm.k[i];
      if (k < 0.01) return;
      circle(g, q.dx, q.dy, q.r * k);
      g.fillStyle = '#FFFFFF';
      g.fill();
      g.save();
      g.clip();
      circle(g, q.dx + q.r * 0.35 * k, q.dy + q.r * 0.3 * k, q.r * 0.95 * k);
      g.fillStyle = '#E2EEF9';
      g.fill();
      g.restore();
      circle(g, q.dx, q.dy, q.r * k);
      g.strokeStyle = t.ink;
      g.lineWidth = 3;
      g.stroke();
    });
    if (sm.k[1] > 0.9) {
      for (const by of [-18, -9, 0]) {
        circle(g, 0, b1.dy + by + 8, 2.6);
        g.fillStyle = t.ink;
        g.fill();
      }
    }
    if (sm.k[2] > 0.9) {
      const hy = b2.dy;
      for (const ex of [-5, 5]) {
        circle(g, ex, hy - 4, 2.3);
        g.fillStyle = t.ink;
        g.fill();
      }
      g.beginPath();
      g.moveTo(0, hy);
      g.lineTo(13, hy + 2.5);
      g.lineTo(0, hy + 4);
      g.closePath();
      g.fillStyle = '#FF8A3C';
      g.fill();
      g.strokeStyle = t.ink;
      g.lineWidth = 1.8;
      g.stroke();
      for (const mx of [-6, -3, 0, 3, 6]) {
        circle(g, mx, hy + 8 + Math.abs(mx) * -0.35 + 1.5, 1.2);
        g.fillStyle = t.ink;
        g.fill();
      }
      rr(g, -16, hy + 11, 32, 8, 4);
      g.fillStyle = sm.color;
      g.fill();
      g.strokeStyle = t.ink;
      g.lineWidth = 2.2;
      g.stroke();
      rr(g, 7, hy + 15, 8, 16, 3);
      g.fill();
      g.stroke();
    }
    if (sm.hat > 0.01) {
      const hy = b2.dy - b2.r + 3;
      g.save();
      g.translate(0, hy);
      g.scale(sm.hat, sm.hat);
      g.rotate(-0.12);
      rr(g, -16, -3, 32, 6, 3);
      g.fillStyle = t.ink;
      g.fill();
      rr(g, -10, -24, 20, 22, 3);
      g.fill();
      g.fillStyle = sm.color;
      g.fillRect(-10, -9, 20, 5);
      g.restore();
    }
    g.restore();
  }

  async fireworks() {
    const bw = W / this.buckets.length;
    const jobs = [];
    this.buckets.forEach((bk, i) => {
      if (!bk.lid || bk.lid.kind !== 'glass') return;
      jobs.push(
        this.wait(i * 0.18).then(() => {
          const r = { x: (i + 0.5) * bw + (this.rng() - 0.5) * 30, y: H + 10, tx: (i + 0.5) * bw, ty: LID_Y - 60 - this.rng() * 60, t: 0, dur: 0.55, i };
          this.rockets.push(r);
          this.sound('rocket');
          return new Promise(res => (r.done = res));
        }),
      );
    });
    this.wake();
    await Promise.all(jobs);
    await this.wait(0.3);
  }

  updateRockets(dt) {
    const bw = W / this.buckets.length;
    for (const r of this.rockets) {
      r.t += dt;
      if (Math.random() < 0.8) this.parts.push({ x: r.cx ?? r.x, y: r.cy ?? r.y, vx: (Math.random() - 0.5) * 30, vy: 60, g: 100, drag: 2, life: 0.35, t: 0, size: 2.4, color: '#FFE7A6', shape: 'dot', rot: 0, vr: 0 });
      const k = Math.min(1, r.t / r.dur);
      r.cx = lerp(r.x, r.tx, k);
      r.cy = lerp(r.y, r.ty, ease.outQuad(k));
      if (k >= 1 && !r.boom) {
        r.boom = true;
        this.fireworkBurst(r.cx, r.cy, this.theme.fxColors, 32);
        this.sound('firework');
        const bk = this.buckets[r.i];
        if (bk && bk.lid && bk.lid.kind === 'glass') {
          bk.lid = null;
          this.shatter(r.i * bw, bw);
          this.sound('glass');
        }
        this.shake = Math.max(this.shake, 0.5);
        r.done();
      }
    }
    this.rockets = this.rockets.filter(r => !r.boom);
  }

  async discoBall(indices) {
    const d = (this.disco = { y: -60, a: 1, beams: 0, spin: 0, targets: indices });
    this.sound('disco');
    await this.tween(0.6, k => (d.y = lerp(-60, ZONE_H + 70, k)), ease.outBack);
    await this.tween(0.7, k => (d.beams = k), ease.outCubic);
    indices.forEach((i, k) => {
      const b = this.buckets[i];
      this.tween(0.4, q => (b.disco = q), ease.outBack, k * 0.12);
      b.flash = 1;
    });
    await this.wait(0.9);
    await this.tween(0.5, k => {
      d.beams = 1 - k;
      d.y = lerp(ZONE_H + 70, -60, k);
    }, ease.inCubic);
    this.disco = null;
  }

  async unbox(idx, label, color) {
    const x = (idx + 0.5) * (W / this.buckets.length);
    this.sound('unwrap');
    this.burst(x, LID_Y - 10, 18, ['#FFFFFF', color, '#FFD12E'], 'rect', 120, 320, 0.9, 200);
    this.floaters.push({ x: clamp(x, 90, W - 90), y: LID_Y - 40, str: label, color: '#FFFFFF', t: 0, size: 30, life: 1.6 });
    this.wake();
    await this.wait(1.1);
  }

  async snowIn(indices) {
    for (const i of indices) {
      const b = this.buckets[i];
      b.lid = { kind: 'snow', a: 0, wob: 0, prev: b.lid };
      this.tween(0.45, k => (b.lid && (b.lid.a = k)), ease.outBack);
      this.burst((i + 0.5) * (W / this.buckets.length), LID_Y - 4, 14, ['#FFFFFF', '#DCEBFA'], 'dot', 60, 180, 0.6, 60);
    }
    this.sound('snow');
    await this.wait(0.5);
  }

  async clearSnow() {
    const bw = W / this.buckets.length;
    this.buckets.forEach((b, i) => {
      if (b.lid && b.lid.kind === 'snow') {
        this.burst((i + 0.5) * bw, LID_Y - 4, 12, ['#FFFFFF'], 'dot', 40, 140, 0.5, 40);
        b.lid = b.lid.prev || null;
      }
    });
    this.wake();
  }

  setBouncer(i, owner, color, quiet = false) {
    const b = this.buckets[i];
    if (!quiet && b.lid && b.lid.kind === 'glass') this.shatter(i * (W / this.buckets.length), W / this.buckets.length);
    const lid = (b.lid = { kind: 'bouncer', owner, color, a: 0, wob: 1 });
    this.tween(0.45, k => (lid.a = k), ease.outBack);
    if (!quiet) this.sound('bumper', { imp: 300 });
  }

  setFlag(i, color) {
    const b = this.buckets[i];
    const f = (b.flag = { color, a: 0, bump: 0 });
    this.tween(0.5, k => (f.a = k), ease.outBack);
    const { x, y } = this.bucketBox(i);
    this.burst(x + 14, y, 10, [color, '#FFFFFF'], 'dot', 60, 200, 0.5, 120);
  }

  clearMark(kind, i) {
    const b = this.buckets[i];
    if (!b) return;
    if (kind === 'flag') {
      const f = b.flag;
      if (!f) return;
      const a0 = f.a;
      this.tween(0.28, k => (f.a = a0 * (1 - k)), ease.inBack).then(() => {
        if (b.flag === f) b.flag = null;
      });
      return;
    }
    if (b.lid && b.lid.kind === 'bouncer') b.lid = null;
    else if (b.lid && b.lid.prev && b.lid.prev.kind === 'bouncer') b.lid.prev = null;
    else return;
    this.burst((i + 0.5) * (W / this.buckets.length), LID_Y - 4, 10, [this.theme.ink, '#FFFFFF'], 'dot', 40, 140, 0.5, 40);
    this.wake();
  }

  rentHit(i, amount, color) {
    const b = this.buckets[i];
    if (!b) return;
    const { x, y, w } = this.bucketBox(i);
    const f = b.flag;
    if (f) this.tween(0.7, k => (f.bump = 1 - k), ease.outCubic);
    this.floaters.push({ x: clamp(x + w / 2, 80, W - 80), y: y - 70, str: `Rent +${amount}`, color, t: 0, size: 28, life: 1.5 });
    this.burst(x + 30, y - 46, 14, [color, '#FFFFFF'], 'dot', 80, 240, 0.6, 120);
    this.sound('bump');
    this.wake();
  }

  drawFlag(g, x, y, f) {
    const t = this.theme;
    const s = f.a * (1 + (f.bump || 0) * 0.22);
    g.save();
    g.translate(x + 14, y + 2);
    g.scale(s, s);
    g.rotate(-(f.bump || 0) * 0.18);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -58);
    g.strokeStyle = t.ink;
    g.lineWidth = 6;
    g.stroke();
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 2.4;
    g.stroke();
    g.beginPath();
    g.moveTo(1, -56);
    g.quadraticCurveTo(18, -63, 36, -54);
    g.lineTo(26, -45);
    g.lineTo(36, -36);
    g.quadraticCurveTo(18, -44, 1, -36);
    g.closePath();
    g.fillStyle = f.color;
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.moveTo(6, -52);
    g.quadraticCurveTo(15, -56, 24, -52);
    g.strokeStyle = rgba('#FFFFFF', 0.6);
    g.lineWidth = 2.5;
    g.stroke();
    circle(g, 0, -61, 4.5);
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 2.5;
    g.stroke();
    g.restore();
  }

  setCall(i, color) {
    this.buckets[i].call = { color };
  }

  counterClient() {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: r.left + (W / 2 - VX) * this.scale,
      y: r.top + (ZONE_H / 2 + 3 - VY) * this.scale,
      size: 48 * this.scale,
      text: String(this.counter.shown),
    };
  }

  bucketClient(i) {
    const r = this.canvas.getBoundingClientRect();
    const bw = W / this.buckets.length;
    return { x: r.left + ((i + 0.5) * bw - VX) * this.scale, y: r.top + (LID_Y - 18 - VY) * this.scale };
  }

  boardClient() {
    return this.canvas.getBoundingClientRect();
  }

  hideCounter() {
    this.counter.a = 0;
    this.counter.badgeA = 0;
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
      b.glassA = 1;
      b.lid = { kind: 'glass' };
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
      const b = new Ball((zone + 0.5) * (W / n) + (this.rng() - 0.5) * 6, ZONE_H / 2, (this.rng() * 2 ** 32) >>> 0);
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
          if (!b.lid) {
            b.lid = { kind: 'glass' };
            b.glassA = 0;
            this.tween(0.3, k => (b.glassA = k), ease.outCubic);
          }
          return this.tween(0.3, k => (b.lab = k), ease.outBack);
        });
      });
    }
  }

  local(e) {
    const r = this.canvas.getBoundingClientRect();
    const sx = (e.clientX - r.left) / this.scale + VX;
    const sy = (e.clientY - r.top) / this.scale + VY;
    const z = this.cam.z;
    return { x: this.cam.x + (sx - this.cam.x) / z, y: this.cam.y + (sy - this.cam.y) / z };
  }

  bindPointer() {
    const zoneAt = p => {
      if (p.x < -4 || p.x > W + 4 || p.y < VY || p.y > LID_Y) return -1;
      return clamp(Math.floor(p.x / (W / this.zones.count)), 0, this.zones.count - 1);
    };
    const bucketHit = p => {
      if (p.x < 0 || p.x > W || p.y < LID_Y - 70 || p.y > H + FR) return -1;
      return bucketAt(p.x, this.buckets.length);
    };
    const onBall = p => {
      const tb = this.teamBall;
      return tb && Math.hypot(p.x - tb.x, p.y - tb.y) < tb.r * 1.25;
    };
    this.canvas.addEventListener('pointerdown', e => {
      if (this.tapAction) {
        this.tapAct();
        return;
      }
      if (!this.sling) return;
      const s = this.sling;
      if (!s.ready || s.released) return;
      const p = this.local(e);
      s.down = true;
      s.px = p.x;
      s.py = p.y;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        s.down = true;
      }
      this.sound('stretch');
    });
    this.canvas.addEventListener('pointermove', e => {
      const p = this.local(e);
      if (this.sling) {
        if (this.sling.down) {
          this.sling.px = p.x;
          this.sling.py = p.y;
        }
        return;
      }
      if (this.tap) {
        this.canvas.style.cursor = onBall(p) ? 'pointer' : '';
        return;
      }
      if (this.pick) {
        this.setHover(bucketHit(p));
        return;
      }
      if (!this.aimResolve) return;
      this.setHover(zoneAt(p));
    });
    this.canvas.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return;
      if (this.pick) this.pick.hover = -1;
      else if (this.aimResolve) this.setHover(-1);
    });
    this.canvas.addEventListener('pointerup', e => {
      const p = this.local(e);
      if (this.sling) {
        if (this.sling.down) {
          this.sling.down = false;
          if (this.slingVector()) this.releaseSling();
        }
        return;
      }
      if (this.tap) {
        if (onBall(p)) this.doTap();
        return;
      }
      if (this.pick) {
        const i = bucketHit(p);
        if (i >= 0) {
          this.setHover(i);
          this.pickBucketAt(i);
        }
        return;
      }
      if (!this.aimResolve) return;
      const i = zoneAt(p);
      if (i < 0) return;
      this.setHover(i);
      this.choose(i);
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
    const cam = this.cam;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const sx = this.shake > 0.02 ? Math.sin(this.time * 71) * this.shake * 3 : 0;
    const sy = this.shake > 0.02 ? Math.cos(this.time * 53) * this.shake * 2.5 : 0;
    if (cam.z !== 1) {
      const cxp = (cam.x - VX) * this.px;
      const cyp = (cam.y - VY) * this.px;
      g.save();
      g.translate(cxp, cyp);
      g.scale(cam.z, cam.z);
      g.translate(-cxp, -cyp);
      g.drawImage(this.static, sx * this.px, sy * this.px);
      g.restore();
    } else g.drawImage(this.static, sx * this.px, sy * this.px);
    this.view(g, sx, sy);

    g.save();
    rr(g, 0, 0, W, H, 16);
    g.clip();

    const z = this.zones;
    if (z.on && z.a > 0.01) {
      const zw = W / z.count;
      for (let i = 0; i < z.count; i++) {
        const a = Math.min(1, z.a) * (z.hot[i] || 0);
        if (a < 0.01) continue;
        g.globalAlpha = a;
        g.fillStyle = t.lane;
        g.fillRect(i * zw + 2, ZONE_H, zw - 4, LID_Y - ZONE_H);
      }
      g.globalAlpha = 1;
    }

    for (const q of this.grid.wedges) {
      if (q.s <= 0.01) continue;
      const k = q.s * (1 + (q.wob || 0) * 0.12);
      t.drawWedge(g, { ...q, d: q.d * k, hh: q.hh * Math.max(0.01, q.s) });
    }

    this.drawBucketBacks(g);

    for (const h of this.holes) this.drawHole(g, h);
    if (this.tree) this.drawTree(g, this.tree);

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

    if (this.frost) this.drawFrost(g, this.frost);
    if (this.tree) this.drawTreeStar(g, this.tree);
    if (this.lights) this.drawLights(g, this.lights);
    if (this.snowman) this.drawSnowman(g, this.snowman);
    if (this.cane) this.drawCane(g, this.cane);
    for (const ch of this.chimneys) this.drawChimney(g, ch);
    if (this.portals) this.drawPortals(g, this.portals);
    for (const bp of this.bumpers) this.drawBumper(g, bp);

    this.drawParts(g, false);

    for (const b of this.balls) {
      if (b.hidden) continue;
      if (b.skin === 'rocket') {
        this.drawRocket(g, b);
        continue;
      }
      if (b.r > 40) {
        g.save();
        g.translate(b.x, b.y);
        drawSkin(g, b.skin || '', b.color, b.r, t);
        g.restore();
        continue;
      }
      const k = this.sling && this.sling.ball === b ? 1 / Math.sqrt(cam.z) : 1;
      this.blit(g, this.ballSprite(b.color, b.r, b.skin || ''), b.x, b.y, k);
    }
    this.drawBucketFronts(g);
    if (this.mac) this.drawMac(g, this.mac);

    for (const bolt of this.bolts) {
      const k = bolt.t / 0.22;
      g.globalAlpha = 1 - k;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      bolt.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = t.ink;
      g.lineWidth = 6;
      g.stroke();
      g.strokeStyle = '#BFF4FF';
      g.lineWidth = 3;
      g.stroke();
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 1.2;
      g.stroke();
    }
    g.globalAlpha = 1;

    for (const bm of this.beams) this.drawBeam(g, bm);
    if (this.rocketArm) this.drawRocketAim(g, this.rocketArm);
    if (this.cane && this.cane.hint > 0.01) this.drawCaneHint(g, this.cane);
    if (this.sleigh) this.drawSleigh(g, this.sleigh);

    for (const r of this.rockets) {
      circle(g, r.cx ?? r.x, r.cy ?? r.y, 4);
      g.fillStyle = '#FFE7A6';
      g.fill();
    }

    for (const f of this.floaters) {
      const life = f.life || 0.8;
      const k = f.t / life;
      const pop = k < 0.18 ? ease.outBack(k / 0.18) : 1;
      g.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      const size = f.size || 25;
      if (f.rot) {
        g.save();
        g.translate(f.x, f.y);
        g.rotate(f.rot);
        text(g, f.str, 0, -ease.outCubic(k) * 20, size * pop, f.color, t.ink, size * 0.24);
        g.restore();
      } else text(g, f.str, f.x, f.y - ease.outCubic(k) * 34, size * pop, f.color, t.ink, size * 0.24);
    }
    g.globalAlpha = 1;

    this.drawParts(g, true);

    if (this.disco) this.drawDisco(g, this.disco);

    if (z.on && z.a > 0.01) {
      const zw = W / z.count;
      const a = ease.outCubic(Math.min(1, z.a));
      for (let i = 0; i < z.count; i++) {
        const hot = z.hot[i] || 0;
        const y = 8 - hot * 3 - (1 - a) * 64;
        t.drawZoneTab(g, i * zw + 4, y, zw - 8, 40, hot, String(i + 1));
        if (this.preds) {
          const pr = this.preds[i];
          const py = y + 56;
          rr(g, i * zw + zw / 2 - 22, py - 11, 44, 22, 11);
          g.fillStyle = '#FFFFFF';
          g.fill();
          g.strokeStyle = t.ink;
          g.lineWidth = 2;
          g.stroke();
          text(g, String(pr.value), i * zw + zw / 2, py, 15, t.ink, '', 0);
        }
      }
      for (const i of z.locked) {
        this.blit(g, this.ballSprite(this.aimColor, 12), (i + 0.5) * zw, 28 - (1 - a) * 64 - 3);
      }
      if (z.hover >= 0 && this.aimResolve && !z.locked.includes(z.hover)) {
        const bob = Math.sin(this.time * 6) * 1.5;
        this.blit(g, this.ballSprite(this.aimColor, 12), (z.hover + 0.5) * zw, 28 + bob - (1 - a) * 64 - 3 * (z.hot[z.hover] || 0));
      }
    }

    const c = this.counter;
    if (c.a > 0.01) {
      const s = 1 + c.bump * 0.26;
      g.globalAlpha = c.a;
      text(g, String(c.shown), W / 2, ZONE_H / 2 + 4, 50 * s, c.final ? t.counterFinal : t.counter, t.ink, 10 * s);
      if (c.badge && c.badgeA > 0.01) {
        g.save();
        g.translate(W / 2 + 74, ZONE_H / 2 + 2);
        g.rotate(-0.12);
        g.scale(c.badgeA, c.badgeA);
        g.font = `800 22px ${FONT}`;
        const bw = g.measureText(c.badge).width + 26;
        rr(g, -bw / 2, -17, bw, 34, 12);
        g.fillStyle = t.counterFinal;
        g.fill();
        g.strokeStyle = t.ink;
        g.lineWidth = 3;
        g.stroke();
        text(g, c.badge, 0, 0, 22, t.ink, '', 0);
        g.restore();
      }
      g.globalAlpha = 1;
    }
    g.restore();

    rr(g, 0, 0, W, H, 16);
    g.strokeStyle = t.ink;
    g.lineWidth = 4;
    g.stroke();

    if (this.sling) this.drawSling(g, this.sling);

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
        const pulse = this.tap ? 1 + Math.sin(this.time * 4.2) * 0.035 : 1;
        g.save();
        g.translate(tb.x + tb.dx, tb.y + tb.dy);
        g.scale(tb.s * (1 + tb.sq) * pulse, tb.s * (1 - tb.sq) * pulse);
        t.drawBall(g, tb.color, tb.r);
        const fs = fitText(g, tb.name, tb.r * 1.62, 30);
        text(g, tb.name, 0, 2, fs, '#FFFFFF', t.ink, Math.max(4, fs * 0.26));
        g.restore();
        if (tb.hint > 0.01 && this.tap) {
          g.globalAlpha = tb.hint * (0.75 + Math.sin(this.time * 4.2) * 0.25);
          text(g, 'Tap to play', tb.x, tb.y + tb.r + 30, 20, '#FFFFFF', t.ink, 6, 700);
          g.globalAlpha = 1;
        }
      }
    }

    const bn = this.banner;
    if (bn && bn.a > 0.01 && bn.s > 0.01) {
      g.save();
      g.translate(W / 2, bn.y);
      g.rotate(bn.rot);
      g.scale(bn.s, bn.s);
      g.globalAlpha = bn.a;
      text(g, bn.text, 0, 9, 96, t.ink, t.ink, 18);
      text(g, bn.text, 0, 0, 96, t.counter, t.ink, 18);
      g.restore();
    }
  }

  bucketBox(i) {
    const n = this.buckets.length;
    const bw = W / n;
    const b = this.buckets[i];
    const lift = (b.hot || 0) * 6;
    return { x: i * bw + 4, y: LID_Y + (1 - b.rise) * (BUCKET_H + 16) - lift, w: bw - 8, h: BUCKET_H, bw };
  }

  drawBucketBacks(g) {
    const t = this.theme;
    this.buckets.forEach((b, i) => {
      if (b.rise <= 0.001) return;
      const { x, y, w, h } = this.bucketBox(i);
      t.drawBucketBack(g, x, y, w, h, t.buckets[b.color % t.buckets.length]);
    });
  }

  drawBucketFronts(g) {
    const t = this.theme;
    const n = this.buckets.length;
    if (!n) return;
    this.buckets.forEach((b, i) => {
      if (b.rise <= 0.001) return;
      const { x, y, w, h, bw } = this.bucketBox(i);
      const color = t.buckets[b.color % t.buckets.length];
      g.save();
      if (b.bump > 0.01) {
        g.translate(x + w / 2, H);
        g.scale(1 + b.bump * 0.04, 1 + b.bump * 0.12);
        g.translate(-(x + w / 2), -H);
      }
      const cy = t.drawBucketFront(g, x, y, w, h, color, b.flash);
      if (b.lab > 0.01) {
        g.save();
        g.translate(x + w / 2, cy);
        g.scale(1, b.lab);
        t.drawNumber(g, String(b.value), 0, 0, Math.min(38, bw * 0.4));
        g.restore();
      }
      g.restore();
      if (this.pick && this.pick.allowed(i)) {
        const a = 0.55 + Math.sin(this.time * 5 + i) * 0.25 + (b.hot || 0) * 0.4;
        rr(g, x - 3, y - 3, w + 6, h + 20, 13);
        g.strokeStyle = this.pick.color;
        g.globalAlpha = Math.min(1, a);
        g.lineWidth = 5;
        g.stroke();
        g.globalAlpha = 1;
      }
      if (b.call) {
        g.setLineDash([8, 6]);
        rr(g, x - 3, y - 3, w + 6, h + 20, 13);
        g.strokeStyle = b.call.color;
        g.lineWidth = 4;
        g.stroke();
        g.setLineDash([]);
      }
      if (b.disco > 0.01) {
        g.save();
        g.translate(x + w - 12, y + LIP + 12);
        g.rotate(0.2);
        g.scale(b.disco, b.disco);
        circle(g, 0, 0, 15);
        g.fillStyle = '#FFFFFF';
        g.fill();
        g.strokeStyle = t.ink;
        g.lineWidth = 2.5;
        g.stroke();
        text(g, '×2', 0, 0, 15, t.ink, '', 0);
        g.restore();
      }
      if (b.stars > 0 && b.starA > 0.01) {
        g.save();
        g.translate(x + w / 2, y - 20);
        g.scale(b.starA, b.starA);
        t.drawStars(g, 0, Math.sin(this.time * 2.4 + i) * 1.5, b.stars);
        g.restore();
      }
      const lid = b.lid;
      if (lid) {
        if (lid.kind === 'glass') t.drawGlass(g, x - 2, w + 4, b.glassA ?? 1);
        else if (lid.kind === 'snow') this.drawSnowLid(g, x, w, lid);
        else if (lid.kind === 'bouncer') this.drawBouncer(g, x, w, lid);
      }
      if (b.flag && b.flag.a > 0.01) this.drawFlag(g, x, y, b.flag);
    });
  }

  drawSnowLid(g, x, w, lid) {
    const a = lid.a ?? 1;
    const wob = lid.wob || 0;
    g.save();
    g.translate(x + w / 2, LID_Y + 2);
    g.scale(a * (1 + wob * 0.06), a * (1 - wob * 0.1));
    g.beginPath();
    g.moveTo(-w / 2 - 2, 4);
    g.quadraticCurveTo(-w / 2, -14, -w / 4, -12);
    g.quadraticCurveTo(-w / 8, -22, w / 8, -16);
    g.quadraticCurveTo(w / 3, -22, w / 2 - 2, -8);
    g.quadraticCurveTo(w / 2 + 4, 0, w / 2 + 2, 4);
    g.closePath();
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = this.theme.ink;
    g.lineWidth = 3;
    g.stroke();
    g.restore();
  }

  drawBouncer(g, x, w, lid) {
    const t = this.theme;
    const a = lid.a ?? 1;
    const wob = lid.wob || 0;
    g.save();
    g.translate(x + w / 2, LID_Y - 4);
    g.scale(a * (1 + wob * 0.08), a * (1 - wob * 0.12));
    rr(g, -w / 2 + 2, -8, w - 4, 14, 7);
    g.fillStyle = lid.color;
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = t.ink;
    g.beginPath();
    g.ellipse(-8, -1, 6, 3.6, 0, 0, TAU);
    g.ellipse(8, -1, 6, 3.6, 0, 0, TAU);
    g.fill();
    g.fillRect(-3, -2.5, 6, 2);
    g.restore();
  }

  drawChimney(g, ch) {
    const t = this.theme;
    const a = ease.outCubic(Math.min(1, ch.a));
    const h = (ch.bottom - ch.top) * a;
    const x = ch.x - ch.w / 2;
    rr(g, x, ch.top, ch.w, h, 6);
    g.fillStyle = '#B0553F';
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = '#8A3E2D';
    g.lineWidth = 2;
    for (let y = ch.top + 12, row = 0; y < ch.top + h; y += 12, row++) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + ch.w, y);
      for (let bx = x + (row % 2 ? 10 : 20); bx < x + ch.w; bx += 20) {
        g.moveTo(bx, y);
        g.lineTo(bx, y - 12);
      }
      g.stroke();
    }
    g.restore();
    rr(g, x, ch.top, ch.w, h, 6);
    g.strokeStyle = t.ink;
    g.lineWidth = 3.5;
    g.stroke();
    if (a > 0.95) {
      rr(g, x - 6, ch.top + h - 10, ch.w + 12, 14, 5);
      g.fillStyle = '#C96A52';
      g.fill();
      g.stroke();
    }
  }

  drawMac(g, m) {
    const w = m.w;
    g.save();
    g.translate(m.x, m.y);
    if (!m.landed) {
      g.strokeStyle = 'rgba(42, 43, 48, 0.35)';
      g.lineWidth = 3;
      g.lineCap = 'round';
      for (const dx of [-0.32, 0, 0.32]) {
        g.beginPath();
        g.moveTo(dx * w, -16);
        g.lineTo(dx * w, -16 - Math.min(90, m.vy * 0.14));
        g.stroke();
      }
    }
    if (m.lid > 0.01) {
      const sh = 70 * m.lid;
      const sw = w * 0.86;
      for (const r of m.rings) {
        const k = r.t / 1.2;
        g.globalAlpha = 1 - k;
        circle(g, 0, -6 - sh / 2, 24 + k * 150);
        g.strokeStyle = '#2E9BFF';
        g.lineWidth = 6 * (1 - k) + 1;
        g.stroke();
      }
      g.globalAlpha = 1;
      rr(g, -sw / 2, -6 - sh, sw, sh, 7);
      g.fillStyle = '#1E1F23';
      g.fill();
      g.strokeStyle = '#0A0A0C';
      g.lineWidth = 3;
      g.stroke();
      if (sh > 16) {
        const grd = g.createLinearGradient(0, -6 - sh, 0, -6);
        grd.addColorStop(0, '#7CC8FF');
        grd.addColorStop(1, '#2F5BFF');
        rr(g, -sw / 2 + 6, -sh, sw - 12, sh - 10, 3);
        g.fillStyle = grd;
        g.fill();
        g.save();
        g.globalAlpha = Math.min(1, (sh - 16) / 30);
        text(g, 'BRUNO', 0, -6 - sh / 2, Math.min(22, sh * 0.34), '#FFFFFF', '#0A2A6B', 4);
        g.restore();
      }
      g.beginPath();
      g.moveTo(-w / 2 + 6, -6);
      g.lineTo(w / 2 - 6, -6);
      g.lineTo(w / 2, 6);
      g.lineTo(-w / 2, 6);
      g.closePath();
      g.fillStyle = '#3A3C42';
      g.fill();
      g.strokeStyle = '#0A0A0C';
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.stroke();
      g.fillStyle = '#6B6E77';
      g.fillRect(-w * 0.14, 0, w * 0.28, 3);
    } else {
      rr(g, -w / 2, -7, w, 14, 6);
      g.fillStyle = '#2B2C31';
      g.fill();
      g.strokeStyle = '#0A0A0C';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#6B6E77';
      g.fillRect(-w / 2 + 7, -4, w - 14, 2.5);
    }
    g.restore();
  }

  drawDisco(g, d) {
    const t = this.theme;
    const bw = W / this.buckets.length;
    if (d.beams > 0.01) {
      for (const i of d.targets) {
        const tx = (i + 0.5) * bw;
        g.globalAlpha = 0.28 * d.beams;
        g.beginPath();
        g.moveTo(W / 2, d.y);
        g.lineTo(tx - bw * 0.35, LID_Y);
        g.lineTo(tx + bw * 0.35, LID_Y);
        g.closePath();
        g.fillStyle = ['#FFFFFF', '#FFE38A', '#9FE7FF'][i % 3];
        g.fill();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = t.ink;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(W / 2, -20);
    g.lineTo(W / 2, d.y - 26);
    g.stroke();
    circle(g, W / 2, d.y, 26);
    g.fillStyle = '#C9D2E3';
    g.fill();
    g.save();
    g.clip();
    const off = (this.time * 20) % 10;
    for (let yy = -30; yy < 30; yy += 8) {
      for (let xx = -36 + off; xx < 36; xx += 10) {
        g.fillStyle = (Math.floor((xx + yy) / 8) & 1) ? '#FFFFFF' : '#8E9BB4';
        g.fillRect(W / 2 + xx, d.y + yy, 9, 7);
      }
    }
    g.restore();
    circle(g, W / 2, d.y, 26);
    g.lineWidth = 3;
    g.stroke();
  }

  drawSling(g, s) {
    const t = this.theme;
    const b = s.ball;
    const z = this.cam.z;
    if (s.a > 0.01) {
      g.save();
      g.globalAlpha = 0.3 * s.a;
      g.fillStyle = '#0A0A18';
      g.beginPath();
      g.rect(-FR - 40, -FR - 40, W + 2 * FR + 80, H + 2 * FR + 80);
      g.arc(b.x, b.y, 90 / z, 0, TAU, true);
      g.fill('evenodd');
      g.restore();
    }
    const v = this.slingVector();
    if (!v || s.released) {
      if (s.ready && !s.released) {
        g.globalAlpha = 0.88 + Math.sin(this.time * 5) * 0.12;
        text(g, 'Pull back & let go', b.x, b.y - 46 / z, 26 / z, '#FFFFFF', t.ink, 7 / z, 800);
        g.globalAlpha = 1;
      }
      return;
    }
    const color = b.color;
    const px = b.x + v.dx;
    const py = b.y + v.dy;
    g.lineCap = 'round';
    for (const off of [-1, 1]) {
      const nx = (-v.dy / Math.hypot(v.dx, v.dy)) * 9 * off;
      const ny = (v.dx / Math.hypot(v.dx, v.dy)) * 9 * off;
      g.beginPath();
      g.moveTo(b.x + nx / z, b.y + ny / z);
      g.lineTo(px, py);
      g.strokeStyle = t.ink;
      g.lineWidth = 6 / z;
      g.stroke();
      g.strokeStyle = color;
      g.lineWidth = 3 / z;
      g.stroke();
    }
    circle(g, px, py, 7 / z);
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = t.ink;
    g.lineWidth = 2.5 / z;
    g.stroke();
    const len = Math.hypot(v.dx, v.dy);
    const ux = -v.dx / len;
    const uy = -v.dy / len;
    const imp = STEER_IMP * v.power;
    let vx = ux * imp + b.vx * 0.3;
    let vy = uy * imp + b.vy * 0.3;
    let x = b.x, y = b.y;
    for (let i = 0; i < 14; i++) {
      for (let k = 0; k < 6; k++) {
        vy += PHYS.g / 240;
        x += vx / 240;
        y += vy / 240;
      }
      circle(g, x, y, (4 - i * 0.2) / z);
      g.globalAlpha = 1 - i / 14;
      g.fillStyle = '#FFFFFF';
      g.fill();
      g.strokeStyle = t.ink;
      g.lineWidth = 1.5 / z;
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  drawParts(g, front) {
    for (const p of this.parts) {
      const isFront = p.shape === 'rect' || p.shape === 'star' || p.shape === 'flake' || p.shape === 'spark' || p.shape === 'flashstar' || p.shape === 'shard' || p.shape === 'glass' || p.shape === 'crack' || p.shape === 'cork' || p.shape === 'oring';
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
        case 'glass':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.scale(0.55 + 0.45 * Math.abs(Math.cos(p.rot * 0.8)), 1);
          g.beginPath();
          p.pts.forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b)));
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.85)';
          g.lineWidth = 1;
          g.stroke();
          g.restore();
          break;
        case 'crack':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.globalAlpha = 1 - k;
          g.strokeStyle = '#FFFFFF';
          g.lineWidth = 1.4;
          g.lineCap = 'round';
          g.beginPath();
          for (let j = 0; j < 6; j++) {
            const a = (j / 6) * TAU + Math.sin(j * 7.3) * 0.3;
            const L = p.size * (0.55 + 0.45 * Math.abs(Math.sin(j * 3.1))) * (0.6 + 0.4 * k);
            g.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
            g.lineTo(Math.cos(a) * L, Math.sin(a) * L * 0.45);
          }
          g.stroke();
          g.restore();
          break;
        case 'shard':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.beginPath();
          g.moveTo(0, -p.size * 0.6);
          g.lineTo(p.size * 0.5, p.size * 0.4);
          g.lineTo(-p.size * 0.4, p.size * 0.3);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(120,170,210,0.9)';
          g.lineWidth = 1;
          g.stroke();
          g.restore();
          break;
        case 'cork':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          rr(g, -p.size / 2, -p.size * 0.4, p.size, p.size * 0.8, 3);
          g.fill();
          g.strokeStyle = this.theme.ink;
          g.lineWidth = 2;
          g.stroke();
          g.restore();
          break;
        case 'star':
          sparkle(g, p.x, p.y, p.size);
          g.fill();
          break;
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
          g.globalAlpha = 1 - k;
          sparkle(g, p.x, p.y, p.size * (0.6 + k));
          g.fill();
          break;
        }
        case 'oring': {
          g.globalAlpha = 1 - k;
          g.strokeStyle = p.color;
          g.lineWidth = 6 * (1 - k) + 1;
          circle(g, p.x, p.y, p.size * (0.35 + k * 0.9));
          g.stroke();
          break;
        }
        case 'ring': {
          g.globalAlpha = 1 - k;
          g.strokeStyle = p.color;
          g.lineWidth = 6 * (1 - k) + 1;
          g.beginPath();
          g.ellipse(p.x, p.y, p.size * (0.5 + k * 1.1), p.size * (0.2 + k * 0.45), 0, 0, TAU);
          g.stroke();
          break;
        }
      }
    }
    g.globalAlpha = 1;
  }
}

