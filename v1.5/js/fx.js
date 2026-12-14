// Deez Ballz: page backdrop effects (snow, fireworks, confetti) and the winner celebration.

const rnd = (a, b) => a + Math.random() * (b - a);

export class PageFx {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.mode = 'classic';
    this.items = [];
    this.rockets = [];
    this.sparks = [];
    this.raf = 0;
    this.last = 0;
    this.next = 1;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.loop = this.loop.bind(this);
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
    this.resize();
  }

  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    this.c.width = this.w;
    this.c.height = this.h;
    if (this.mode === 'xmas') this.seedSnow();
    if (this.mode === 'newyear') this.seedConfetti();
  }

  setMode(mode) {
    this.mode = mode;
    this.items = [];
    this.rockets = [];
    this.sparks = [];
    this.next = 0.6;
    this.g.clearRect(0, 0, this.w, this.h);
    if (mode === 'xmas') this.seedSnow();
    if (mode === 'newyear') this.seedConfetti();
    this.stop();
    this.start();
  }

  seedSnow() {
    const n = Math.round(Math.min(130, (this.w * this.h) / 11000) * (this.reduced ? 0.3 : 1));
    this.items = Array.from({ length: n }, () => ({
      x: Math.random() * this.w, y: Math.random() * this.h, r: rnd(1, 3.4), vy: rnd(16, 52), ph: rnd(0, 6.3), sw: rnd(8, 26),
    }));
  }

  seedConfetti() {
    const n = this.reduced ? 8 : 26;
    const cols = ['#F2C14E', '#FFE7A6', '#F28AB2', '#6FD0FF', '#B48CFF'];
    this.items = Array.from({ length: n }, (_, i) => ({
      x: Math.random() * this.w, y: Math.random() * this.h, s: rnd(5, 9), vy: rnd(14, 34), ph: rnd(0, 6.3), rot: rnd(0, 6), vr: rnd(-2, 2), c: cols[i % cols.length],
    }));
  }

  start() {
    if (this.mode === 'classic' || this.raf || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  launch() {
    const cols = ['#F2C14E', '#F28AB2', '#6FD0FF', '#FFFFFF', '#B48CFF', '#FF8F5A'];
    const x = rnd(this.w * 0.08, this.w * 0.92);
    this.rockets.push({ x, y: this.h + 10, vx: rnd(-20, 20), vy: -rnd(this.h * 0.75, this.h * 1.05), ty: rnd(this.h * 0.1, this.h * 0.42), c: cols[Math.floor(Math.random() * cols.length)] });
  }

  explode(r) {
    const n = 46;
    const sp = rnd(110, 190);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.04, 0.04);
      const v = sp * rnd(0.75, 1.05);
      this.sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rnd(1.1, 1.7), c: i % 5 === 0 ? '#FFFFFF' : r.c });
    }
  }

  loop(now) {
    this.raf = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    if (this.mode === 'xmas') {
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      for (const f of this.items) {
        f.y += f.vy * dt;
        f.ph += dt * 0.9;
        if (f.y > this.h + 6) {
          f.y = -6;
          f.x = Math.random() * this.w;
        }
        const x = f.x + Math.sin(f.ph) * f.sw;
        g.moveTo(x + f.r, f.y);
        g.arc(x, f.y, f.r, 0, Math.PI * 2);
      }
      g.fill();
    } else if (this.mode === 'newyear') {
      for (const p of this.items) {
        p.y += p.vy * dt;
        p.ph += dt * 1.3;
        p.rot += p.vr * dt;
        if (p.y > this.h + 10) {
          p.y = -10;
          p.x = Math.random() * this.w;
        }
        g.save();
        g.translate(p.x + Math.sin(p.ph) * 14, p.y);
        g.rotate(p.rot);
        g.scale(1, Math.cos(p.ph * 2));
        g.fillStyle = p.c;
        g.globalAlpha = 0.75;
        g.fillRect(-p.s / 2, -p.s * 0.3, p.s, p.s * 0.6);
        g.restore();
      }
      g.globalAlpha = 1;
      if (!this.reduced) {
        this.next -= dt;
        if (this.next <= 0) {
          this.launch();
          this.next = rnd(1.2, 2.8);
        }
      }
      g.lineCap = 'round';
      for (let i = 0; i < this.rockets.length; i++) {
        const r = this.rockets[i];
        r.vy += 260 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        g.strokeStyle = 'rgba(255,231,166,0.8)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(r.x, r.y);
        g.lineTo(r.x - r.vx * 0.05, r.y - r.vy * 0.05);
        g.stroke();
        if (r.y <= r.ty || r.vy >= -40) {
          this.explode(r);
          this.rockets.splice(i--, 1);
        }
      }
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        s.t += dt;
        if (s.t > s.life) {
          this.sparks.splice(i--, 1);
          continue;
        }
        const d = Math.exp(-1.6 * dt);
        s.vx *= d;
        s.vy = s.vy * d + 70 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const k = s.t / s.life;
        g.globalAlpha = k > 0.5 ? 1 - (k - 0.5) / 0.5 : 1;
        g.strokeStyle = s.c;
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (this.mode !== 'classic') this.raf = requestAnimationFrame(this.loop);
  }
}

export class Party {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.items = [];
    this.raf = 0;
    this.loop = this.loop.bind(this);
  }

  fire(colors) {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth;
    this.h = innerHeight;
    this.c.width = Math.round(this.w * dpr);
    this.c.height = Math.round(this.h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const add = (x, y, vx, vy) =>
      this.items.push({ x, y, vx, vy, s: rnd(7, 13), rot: rnd(0, 6), vr: rnd(-9, 9), ph: rnd(0, 6), c: colors[Math.floor(Math.random() * colors.length)], t: 0, life: rnd(2.6, 4) });
    for (let i = 0; i < 90; i++) {
      const left = i % 2 === 0;
      const a = left ? rnd(-1.35, -0.75) : Math.PI - rnd(-1.35, -0.75);
      const v = rnd(this.h * 0.9, this.h * 1.5);
      add(left ? -10 : this.w + 10, this.h * 0.85, Math.cos(a) * v, Math.sin(a) * v);
    }
    for (let i = 0; i < 70; i++) add(rnd(0, this.w), rnd(-this.h * 0.5, -20), rnd(-40, 40), rnd(40, 160));
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  clear() {
    this.items = [];
  }

  loop(now) {
    this.raf = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      p.t += dt;
      if (p.t > p.life || p.y > this.h + 40) {
        this.items.splice(i--, 1);
        continue;
      }
      const d = Math.exp(-1.8 * dt);
      p.vx *= d;
      p.vy = p.vy * d + 520 * dt;
      if (p.vy > 160) p.vy = 160;
      p.x += (p.vx + Math.sin(p.ph + p.t * 4) * 30) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.scale(1, Math.cos(p.t * 7 + p.ph));
      g.globalAlpha = p.t > p.life - 0.5 ? (p.life - p.t) / 0.5 : 1;
      g.fillStyle = p.c;
      g.fillRect(-p.s / 2, -p.s * 0.32, p.s, p.s * 0.64);
      g.restore();
    }
    if (this.items.length) this.raf = requestAnimationFrame(this.loop);
    else g.clearRect(0, 0, this.w, this.h);
  }
}
