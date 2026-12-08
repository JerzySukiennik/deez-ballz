// Deez Ballz: themes (palettes and canvas painters for Classic, Xmas and New Year).
import { W, H, FR, ZONE_H, BUCKET_H } from './engine.js';
import { mulberry32, shade, rgba } from './util.js';

export const TEAM_COLORS = ['#FF4FA3', '#2EC5FF', '#FFD12E', '#7BE04A', '#FF8A2A', '#A07BFF', '#14D1B4', '#5B8CFF'];

const TAU = Math.PI * 2;

export function rr(g, x, y, w, h, r) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k);
  g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k);
  g.arcTo(x, y, x + w, y, k);
  g.closePath();
}

export function circle(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, TAU);
}

export function text(g, str, x, y, size, fill, stroke, lw, font = 'Lilita One') {
  g.font = `${size}px "${font}", "Fredoka", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.miterLimit = 2;
  if (lw > 0) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.strokeText(str, x, y);
  }
  g.fillStyle = fill;
  g.fillText(str, x, y);
}

export function fitText(g, str, maxW, size, font = 'Lilita One') {
  let s = size;
  g.font = `${s}px "${font}"`;
  const w = g.measureText(str).width;
  if (w > maxW) s = Math.max(10, (s * maxW) / w);
  return s;
}

function sparkle(g, x, y, r) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r, y);
  g.quadraticCurveTo(x, y, x, y - r);
  g.closePath();
}

function starPath(g, x, y, r1, r2, n = 5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
}

function flake(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const cx = Math.cos(a), sy = Math.sin(a);
    g.moveTo(x, y);
    g.lineTo(x + cx * r, y + sy * r);
    const bx = x + cx * r * 0.6, by = y + sy * r * 0.6;
    const a1 = a + 0.6, a2 = a - 0.6;
    g.moveTo(bx, by);
    g.lineTo(bx + Math.cos(a1) * r * 0.3, by + Math.sin(a1) * r * 0.3);
    g.moveTo(bx, by);
    g.lineTo(bx + Math.cos(a2) * r * 0.3, by + Math.sin(a2) * r * 0.3);
  }
}

function frameShape(g) {
  rr(g, -FR, -FR, W + FR * 2, H + FR * 2, 36);
}

function surfaceShape(g) {
  rr(g, 0, 0, W, H, 18);
}

function bucketShape(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + r);
  g.arcTo(x, y, x + r, y, r);
  g.lineTo(x + w - r, y);
  g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h);
  g.closePath();
}

function glossBall(g, color, r, ink) {
  circle(g, 0, 0, r);
  g.fillStyle = shade(color, -0.22);
  g.fill();
  circle(g, -r * 0.1, -r * 0.12, r * 0.86);
  g.fillStyle = color;
  g.fill();
  g.save();
  g.translate(-r * 0.36, -r * 0.4);
  g.rotate(-0.7);
  g.beginPath();
  g.ellipse(0, 0, r * 0.3, r * 0.18, 0, 0, TAU);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.fill();
  g.restore();
  circle(g, 0, 0, r);
  g.strokeStyle = ink;
  g.lineWidth = 2.4 + r * 0.06;
  g.stroke();
}

const classic = {
  id: 'classic',
  label: 'Classic',
  ink: '#1D1A3A',
  shadow: 'rgba(10, 52, 48, 0.38)',
  frame: '#FFC93C',
  frameHi: '#FFE493',
  surface: '#FFF4DC',
  mark: '#EFDDB6',
  base: '#1D1A3A',
  bumper: '#FF6A55',
  bumperHi: '#FFA393',
  zone: '#2E2A55',
  zoneText: '#FFF4DC',
  zoneHot: '#FFC93C',
  zoneHotText: '#1D1A3A',
  lane: 'rgba(255, 190, 40, 0.2)',
  laneMark: 'rgba(240, 150, 0, 0.55)',
  buckets: ['#FF6A55', '#FFC93C', '#3FC1FF', '#7BDD52', '#FF5FA8', '#A57BFF', '#FF9A3C'],
  num: '#FFFFFF',
  counter: '#FFFFFF',
  counterFinal: '#FFC93C',
  edge: '#1D1A3A',
  pts: { normal: '#6C63D6', silver: '#B5C0DA', gold: '#FFB627', solid: '#1D1A3A' },
  shard: { normal: '#2E2A55', silver: '#CDD6EA', gold: '#FFB627', solid: '#1D1A3A' },
  fx: 'confetti',
  fxColors: ['#FF6A55', '#FFC93C', '#3FC1FF', '#7BDD52', '#FF5FA8', '#A57BFF'],

  drawFrame(g) {
    g.fillStyle = this.shadow;
    rr(g, -FR, -FR + 11, W + FR * 2, H + FR * 2, 36);
    g.fill();
    frameShape(g);
    g.fillStyle = this.frame;
    g.fill();
    g.strokeStyle = this.frameHi;
    g.lineWidth = 4;
    rr(g, -FR + 7, -FR + 7, W + FR * 2 - 14, H + FR * 2 - 14, 30);
    g.stroke();
    const rng = mulberry32(7);
    g.fillStyle = this.ink;
    for (let i = 0; i < 4; i++) {
      const cx = i < 2 ? -FR / 2 : W + FR / 2;
      const cy = i % 2 ? H + FR / 2 - 2 : -FR / 2 + 2;
      circle(g, cx, cy, 4.2);
      g.fill();
      g.strokeStyle = this.frameHi;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(cx - 2.6, cy - 2.6 + rng());
      g.lineTo(cx + 2.6, cy + 2.6);
      g.stroke();
    }
    frameShape(g);
    g.strokeStyle = this.ink;
    g.lineWidth = 5;
    g.stroke();
  },

  drawSurface(g) {
    g.fillStyle = this.surface;
    g.fillRect(0, 0, W, H);
    g.fillStyle = this.mark;
    g.beginPath();
    for (let y = 12, row = 0; y < H; y += 22, row++) {
      for (let x = row % 2 ? 11 : 0; x < W + 11; x += 22) {
        g.moveTo(x + 1.7, y);
        g.arc(x, y, 1.7, 0, TAU);
      }
    }
    g.fill();
    g.fillStyle = rgba('#1D1A3A', 0.06);
    g.fillRect(0, 0, W, ZONE_H);
  },

  drawBumper(g, b) {
    circle(g, b.x, b.y, b.r);
    g.fillStyle = this.bumper;
    g.fill();
    circle(g, b.x, b.y, b.r * 0.58);
    g.strokeStyle = this.bumperHi;
    g.lineWidth = Math.max(3, b.r * 0.16);
    g.stroke();
    circle(g, b.x, b.y, b.r);
    g.strokeStyle = this.ink;
    g.lineWidth = 4;
    g.stroke();
  },

  drawPeg(g, type, r) {
    if (type === 'solid') {
      circle(g, 0, 0, r + 1);
      g.fillStyle = this.ink;
      g.fill();
      circle(g, 0, 0, r * 0.52);
      g.strokeStyle = '#7C75C9';
      g.lineWidth = 2;
      g.stroke();
      return;
    }
    circle(g, 0, 0, r);
    g.fillStyle = { normal: '#2E2A55', silver: '#D3DBEE', gold: '#FFB627' }[type];
    g.fill();
    if (type !== 'normal') {
      g.strokeStyle = this.ink;
      g.lineWidth = 2.4;
      g.stroke();
    }
    circle(g, -r * 0.32, -r * 0.34, r * 0.3);
    g.fillStyle = type === 'normal' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.9)';
    g.fill();
  },

  drawBall(g, color, r) {
    glossBall(g, color, r, this.ink);
  },

  drawBucket(g, b, x, w, color) {
    const y = H - BUCKET_H + 5 + (1 - b.rise) * (BUCKET_H + 10);
    const bx = x + 3, bw = w - 6, bh = BUCKET_H;
    bucketShape(g, bx, y, bw, bh, 12);
    g.fillStyle = color;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = shade(color, 0.3);
    g.fillRect(bx, y, bw, 9);
    g.fillStyle = shade(color, -0.14);
    g.fillRect(bx, y + bh - 16, bw, 16);
    if (b.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${b.flash * 0.85})`;
      g.fillRect(bx, y, bw, bh);
    }
    g.restore();
    bucketShape(g, bx, y, bw, bh, 12);
    g.strokeStyle = this.ink;
    g.lineWidth = 3.5;
    g.stroke();
    return y;
  },

  drawNumber(g, str, cx, cy, size) {
    text(g, str, cx, cy, size, this.num, this.edge, size * 0.24);
  },

  drawZoneTab(g, x, y, w, h, hot, label) {
    rr(g, x, y, w, h, 11);
    g.fillStyle = hot > 0.5 ? this.zoneHot : this.zone;
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = 3;
    g.stroke();
    text(g, label, x + w / 2, y + h / 2 + 1, 24, hot > 0.5 ? this.zoneHotText : this.zoneText, '', 0);
  },
};

const xmas = {
  ...classic,
  id: 'xmas',
  label: 'Xmas',
  ink: '#22182E',
  shadow: 'rgba(5, 12, 30, 0.5)',
  frameRed: '#E5303A',
  frameWhite: '#FFF8F2',
  surface: '#EAF5FF',
  mark: '#CFE5F8',
  base: '#22182E',
  bumper: '#1F9558',
  bumperHi: '#5CC98A',
  zone: '#17734A',
  zoneText: '#FFFFFF',
  zoneHot: '#E5303A',
  zoneHotText: '#FFFFFF',
  lane: 'rgba(229, 48, 58, 0.13)',
  laneMark: 'rgba(229, 48, 58, 0.5)',
  buckets: ['#E5303A', '#1F9558', '#2F7BF5', '#F2B90C', '#8E5BE0', '#FF6FA8', '#14AFA9'],
  counter: '#FFFFFF',
  counterFinal: '#FFD54A',
  edge: '#22182E',
  pts: { normal: '#E5303A', silver: '#9FB0C8', gold: '#F2B90C', solid: '#17603E' },
  shard: { normal: '#E5303A', silver: '#D5DEEA', gold: '#F5C542', solid: '#17603E' },
  fx: 'snow',
  fxColors: ['#FFFFFF', '#E5303A', '#1F9558', '#F2B90C'],

  drawFrame(g) {
    g.fillStyle = this.shadow;
    rr(g, -FR, -FR + 11, W + FR * 2, H + FR * 2, 36);
    g.fill();
    frameShape(g);
    g.fillStyle = this.frameWhite;
    g.fill();
    g.save();
    frameShape(g);
    g.clip();
    g.fillStyle = this.frameRed;
    const step = 26;
    for (let i = -H - 200; i < W + H + 200; i += step) {
      g.beginPath();
      g.moveTo(i - FR, -FR - 10);
      g.lineTo(i - FR + 13, -FR - 10);
      g.lineTo(i - FR + 13 - (H + 80), H + FR + 10);
      g.lineTo(i - FR - (H + 80), H + FR + 10);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.22)';
    rr(g, -FR + 4, -FR + 4, W + FR * 2 - 8, 8, 4);
    g.fill();
    g.restore();
    this.snowCap(g);
    frameShape(g);
    g.strokeStyle = this.ink;
    g.lineWidth = 5;
    g.stroke();
  },

  snowCap(g) {
    const rng = mulberry32(42);
    const x0 = -FR + 14;
    const x1 = W + FR - 14;
    g.beginPath();
    g.moveTo(x0, -FR + 12);
    g.quadraticCurveTo(x0 - 4, -FR - 2, x0 + 8, -FR - 2);
    let x = x0 + 8;
    while (x < x1 - 8) {
      const w = Math.min(24 + rng() * 30, x1 - 8 - x);
      g.quadraticCurveTo(x + w / 2, -FR - 7 - rng() * 7, x + w, -FR - 1);
      x += w;
    }
    g.quadraticCurveTo(x1 + 4, -FR - 2, x1, -FR + 12);
    g.quadraticCurveTo(W / 2, -FR + 16, x0, -FR + 12);
    g.closePath();
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = 3;
    g.stroke();
  },

  drawSurface(g) {
    g.fillStyle = this.surface;
    g.fillRect(0, 0, W, H);
    const rng = mulberry32(11);
    g.strokeStyle = this.mark;
    g.lineWidth = 2;
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      flake(g, rng() * W, ZONE_H + rng() * (H - ZONE_H - BUCKET_H), 5 + rng() * 9);
      g.stroke();
    }
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.moveTo(0, H - BUCKET_H);
    for (let x = 0; x <= W; x += 40) g.quadraticCurveTo(x + 20, H - BUCKET_H - 14 - (x % 80 ? 6 : 0), x + 40, H - BUCKET_H);
    g.closePath();
    g.fill();
    g.fillStyle = rgba('#17734A', 0.08);
    g.fillRect(0, 0, W, ZONE_H);
  },

  drawBumper(g, b) {
    circle(g, b.x, b.y, b.r);
    g.fillStyle = this.bumper;
    g.fill();
    const k = b.side;
    g.fillStyle = '#E5303A';
    for (let i = -1; i <= 1; i++) {
      circle(g, b.x - k * b.r * 0.52, b.y + i * b.r * 0.26, Math.max(2.4, b.r * 0.12));
      g.fill();
    }
    g.save();
    circle(g, b.x, b.y, b.r);
    g.clip();
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.ellipse(b.x, b.y - b.r * 0.92, b.r * 1.1, b.r * 0.38, 0, 0, TAU);
    g.fill();
    g.restore();
    circle(g, b.x, b.y, b.r);
    g.strokeStyle = this.ink;
    g.lineWidth = 4;
    g.stroke();
  },

  drawPeg(g, type, r) {
    const fill = { normal: '#E5303A', silver: '#D5DEEA', gold: '#F5C542', solid: '#17603E' }[type];
    if (type !== 'solid') {
      rr(g, -r * 0.36, -r * 1.34, r * 0.72, r * 0.5, 1.2);
      g.fillStyle = '#D7A73C';
      g.fill();
      g.strokeStyle = this.ink;
      g.lineWidth = 1.2;
      g.stroke();
    }
    circle(g, 0, 0, r);
    g.fillStyle = fill;
    g.fill();
    if (type === 'solid') {
      g.save();
      circle(g, 0, 0, r);
      g.clip();
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.ellipse(0, -r * 0.95, r * 1.2, r * 0.6, 0, 0, TAU);
      g.fill();
      g.restore();
    } else {
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.3, 0, 0, TAU);
      g.stroke();
    }
    circle(g, 0, 0, r);
    g.strokeStyle = this.ink;
    g.lineWidth = 1.8;
    g.stroke();
    circle(g, -r * 0.34, -r * 0.34, r * 0.26);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fill();
  },

  drawBall(g, color, r) {
    rr(g, -r * 0.3, -r * 1.22, r * 0.6, r * 0.38, 1.5);
    g.fillStyle = '#E3B24A';
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = 1.6 + r * 0.03;
    g.stroke();
    glossBall(g, color, r, this.ink);
    g.save();
    circle(g, 0, 0, r);
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = Math.max(1.4, r * 0.1);
    g.beginPath();
    g.ellipse(0, r * 0.12, r * 1.05, r * 0.3, 0, 0, TAU);
    g.stroke();
    g.restore();
  },

  drawBucket(g, b, x, w, color) {
    const y = H - BUCKET_H + 8 + (1 - b.rise) * (BUCKET_H + 10);
    const bx = x + 3, bw = w - 6, bh = BUCKET_H;
    rr(g, bx, y, bw, bh + 12, 8);
    g.fillStyle = color;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = shade(color, -0.16);
    g.fillRect(bx, y + bh - 16, bw, 30);
    const rw = Math.max(8, bw * 0.17);
    g.fillStyle = '#FFF1C9';
    g.fillRect(bx + bw / 2 - rw / 2, y, rw, bh + 12);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(bx + bw / 2 + rw / 2 - 2, y, 2, bh + 12);
    if (b.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${b.flash * 0.85})`;
      g.fillRect(bx, y, bw, bh + 12);
    }
    g.restore();
    rr(g, bx, y, bw, bh + 12, 8);
    g.strokeStyle = this.ink;
    g.lineWidth = 3.5;
    g.stroke();
    g.beginPath();
    g.moveTo(bx, y + 4);
    for (let i = 0; i <= 4; i++) {
      const px = bx + (bw * i) / 4;
      g.quadraticCurveTo(px - bw / 8, y - 7 - (i % 2) * 3, px, y + 3);
    }
    g.lineTo(bx + bw, y + 9);
    g.quadraticCurveTo(bx + bw / 2, y + 13, bx, y + 9);
    g.closePath();
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = 2.2;
    g.stroke();
    return y;
  },

  drawZoneTab(g, x, y, w, h, hot, label) {
    rr(g, x, y, w, h, 11);
    g.fillStyle = hot > 0.5 ? this.zoneHot : this.zone;
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.ellipse(x + w / 2, y + 2, w * 0.4, 4.5, 0, Math.PI, TAU);
    g.fill();
    text(g, label, x + w / 2, y + h / 2 + 2, 24, '#FFFFFF', '', 0);
  },
};

const newyear = {
  ...classic,
  id: 'newyear',
  label: 'New Year',
  ink: '#0B0A1E',
  shadow: 'rgba(0, 0, 0, 0.55)',
  frame: '#17152F',
  gold: '#F2C14E',
  goldHi: '#FFE7A6',
  surface: '#1B1944',
  mark: '#2A2766',
  base: '#0B0A1E',
  innerLine: '#F2C14E',
  bumper: '#F2C14E',
  bumperHi: '#FFE7A6',
  zone: '#2A2766',
  zoneText: '#F2C14E',
  zoneHot: '#F2C14E',
  zoneHotText: '#17152F',
  lane: 'rgba(242, 193, 78, 0.14)',
  laneMark: 'rgba(242, 193, 78, 0.6)',
  buckets: ['#F2C14E', '#C3CBE0', '#F28AB2', '#6FD0FF', '#B48CFF', '#FF8F5A', '#55DDB0'],
  num: '#FFFFFF',
  counter: '#FFFFFF',
  counterFinal: '#F2C14E',
  edge: '#0B0A1E',
  pts: { normal: '#E8E5FF', silver: '#C3CBE0', gold: '#F2C14E', solid: '#F2C14E' },
  shard: { normal: '#E8E5FF', silver: '#C3CBE0', gold: '#F2C14E', solid: '#F2C14E' },
  fx: 'firework',
  fxColors: ['#F2C14E', '#FFE7A6', '#F28AB2', '#6FD0FF', '#FFFFFF', '#B48CFF'],

  drawFrame(g) {
    g.fillStyle = this.shadow;
    rr(g, -FR, -FR + 11, W + FR * 2, H + FR * 2, 36);
    g.fill();
    frameShape(g);
    g.fillStyle = this.frame;
    g.fill();
    g.strokeStyle = this.gold;
    g.lineWidth = 3;
    rr(g, -FR + 6, -FR + 6, W + FR * 2 - 12, H + FR * 2 - 12, 30);
    g.stroke();
    frameShape(g);
    g.strokeStyle = this.gold;
    g.lineWidth = 4;
    g.stroke();
  },

  drawBulbs(g, phase) {
    const pts = [];
    const n = 15, m = 19;
    for (let i = 0; i < n; i++) pts.push([-FR / 2 + ((W + FR) * i) / (n - 1), -FR / 2 - 1]);
    for (let i = 1; i < m - 1; i++) pts.push([W + FR / 2 + 1, -FR / 2 + ((H + FR) * i) / (m - 1)]);
    for (let i = n - 1; i >= 0; i--) pts.push([-FR / 2 + ((W + FR) * i) / (n - 1), H + FR / 2 + 1]);
    for (let i = m - 2; i >= 1; i--) pts.push([-FR / 2 - 1, -FR / 2 + ((H + FR) * i) / (m - 1)]);
    const k = Math.floor(phase * 6);
    for (let i = 0; i < pts.length; i++) {
      const on = (i + k) % 3 !== 0;
      circle(g, pts[i][0], pts[i][1], 3.6);
      g.fillStyle = on ? '#FFE7A6' : '#6B5522';
      g.fill();
    }
  },

  drawSurface(g) {
    g.fillStyle = this.surface;
    g.fillRect(0, 0, W, H);
    text(g, '2027', W / 2, H * 0.47, 190, 'rgba(255,255,255,0.035)', '', 0);
    const rng = mulberry32(5);
    for (let i = 0; i < 90; i++) {
      circle(g, rng() * W, rng() * H, 0.6 + rng() * 1.3);
      g.fillStyle = `rgba(255,255,255,${0.12 + rng() * 0.3})`;
      g.fill();
    }
    for (let i = 0; i < 9; i++) {
      sparkle(g, rng() * W, ZONE_H + rng() * (H - ZONE_H - BUCKET_H), 3 + rng() * 4);
      g.fillStyle = 'rgba(242,193,78,0.22)';
      g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, 0, W, ZONE_H);
  },

  drawBumper(g, b) {
    circle(g, b.x, b.y, b.r);
    g.fillStyle = this.bumper;
    g.fill();
    circle(g, b.x, b.y, b.r * 0.58);
    g.strokeStyle = '#B8862A';
    g.lineWidth = Math.max(3, b.r * 0.14);
    g.stroke();
    sparkle(g, b.x - b.side * b.r * 0.55, b.y - b.r * 0.32, Math.max(3, b.r * 0.2));
    g.fillStyle = '#FFFFFF';
    g.fill();
    circle(g, b.x, b.y, b.r);
    g.strokeStyle = this.ink;
    g.lineWidth = 4;
    g.stroke();
  },

  drawPeg(g, type, r) {
    if (type === 'solid') {
      circle(g, 0, 0, r + 1);
      g.fillStyle = '#05040F';
      g.fill();
      g.strokeStyle = this.gold;
      g.lineWidth = 2.2;
      g.stroke();
      circle(g, 0, 0, r * 0.3);
      g.fillStyle = this.gold;
      g.fill();
      return;
    }
    if (type === 'gold') {
      starPath(g, 0, 0, r * 1.3, r * 0.62, 5);
      g.fillStyle = this.gold;
      g.fill();
      g.strokeStyle = '#7A5712';
      g.lineWidth = 1.4;
      g.stroke();
      return;
    }
    circle(g, 0, 0, r);
    g.fillStyle = type === 'normal' ? '#E8E5FF' : '#AEB8D4';
    g.fill();
    if (type === 'silver') {
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 1.6;
      g.stroke();
      sparkle(g, r * 0.55, -r * 0.55, r * 0.75);
      g.fillStyle = '#FFFFFF';
      g.fill();
    } else {
      circle(g, -r * 0.3, -r * 0.32, r * 0.28);
      g.fillStyle = '#FFFFFF';
      g.fill();
    }
  },

  drawBall(g, color, r) {
    circle(g, 0, 0, r);
    g.fillStyle = color;
    g.fill();
    g.save();
    circle(g, 0, 0, r);
    g.clip();
    const n = Math.max(4, Math.round(r / 3.2));
    const s = (r * 2) / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = ((i * 7 + j * 13) % 5) / 5;
        g.fillStyle = v > 0.6 ? 'rgba(255,255,255,0.32)' : v < 0.25 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.08)';
        g.fillRect(-r + i * s + 0.5, -r + j * s + 0.5, s - 1, s - 1);
      }
    }
    circle(g, r * 0.12, r * 0.14, r);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fill();
    g.restore();
    sparkle(g, -r * 0.38, -r * 0.4, r * 0.42);
    g.fillStyle = '#FFFFFF';
    g.fill();
    circle(g, 0, 0, r);
    g.strokeStyle = this.ink;
    g.lineWidth = 2.4 + r * 0.06;
    g.stroke();
  },

  drawBucket(g, b, x, w, color) {
    const y = H - BUCKET_H + 5 + (1 - b.rise) * (BUCKET_H + 10);
    const bx = x + 3, bw = w - 6, bh = BUCKET_H;
    bucketShape(g, bx, y, bw, bh, 10);
    g.fillStyle = color;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    for (const off of [0.15, 0.55]) {
      g.beginPath();
      g.moveTo(bx + bw * off, y + bh);
      g.lineTo(bx + bw * off + bw * 0.16, y + bh);
      g.lineTo(bx + bw * off + bw * 0.16 + bh * 0.6, y);
      g.lineTo(bx + bw * off + bh * 0.6, y);
      g.closePath();
      g.fill();
    }
    g.fillStyle = this.gold;
    g.fillRect(bx, y, bw, 6);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(bx, y + bh - 14, bw, 14);
    if (b.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${b.flash * 0.85})`;
      g.fillRect(bx, y, bw, bh);
    }
    g.restore();
    bucketShape(g, bx, y, bw, bh, 10);
    g.strokeStyle = this.ink;
    g.lineWidth = 3.5;
    g.stroke();
    return y;
  },

  drawZoneTab(g, x, y, w, h, hot, label) {
    rr(g, x, y, w, h, 11);
    g.fillStyle = hot > 0.5 ? this.zoneHot : this.zone;
    g.fill();
    g.strokeStyle = hot > 0.5 ? this.goldHi : this.gold;
    g.lineWidth = 2.5;
    g.stroke();
    text(g, label, x + w / 2, y + h / 2 + 1, 24, hot > 0.5 ? this.zoneHotText : this.zoneText, '', 0);
  },
};

export const THEMES = { classic, xmas, newyear };
export const THEME_ORDER = ['classic', 'xmas', 'newyear'];
