// Deez Ballz: modes (OG Ballz, Jingle Ballz, Ballz Drop) with their palettes and canvas painters.
import { W, H, FR, ZONE_H, BUCKET_H, LID_Y } from './engine.js';
import { shade, rgba } from './util.js';

export const TEAM_COLORS = ['#FF4FA3', '#2EC5FF', '#FFD12E', '#7BE04A', '#FF8A2A', '#A07BFF', '#14D1B4', '#5B8CFF'];
export const FONT = '"Grandstander", "Nunito", system-ui, sans-serif';
export const LIP = 12;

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

export function text(g, str, x, y, size, fill, stroke, lw, weight = 800) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.miterLimit = 2;
  const yy = y + size * 0.06;
  if (lw > 0) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.strokeText(str, x, yy);
  }
  g.fillStyle = fill;
  g.fillText(str, x, yy);
}

export function fitText(g, str, maxW, size, weight = 800) {
  g.font = `${weight} ${size}px ${FONT}`;
  const w = g.measureText(str).width;
  return w > maxW ? Math.max(10, (size * maxW) / w) : size;
}

export function sparkle(g, x, y, r) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r, y);
  g.quadraticCurveTo(x, y, x, y - r);
  g.closePath();
}

export function glossBall(g, color, r, ink) {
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

const base = {
  drawFrame(g) {
    g.fillStyle = this.shadow;
    rr(g, -FR, -FR + 10, W + FR * 2, H + FR * 2, 30);
    g.fill();
    rr(g, -FR, -FR, W + FR * 2, H + FR * 2, 30);
    g.fillStyle = this.frame;
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = 5;
    g.stroke();
  },

  drawSurface(g) {
    g.fillStyle = this.surface;
    g.fillRect(0, 0, W, H);
    g.fillStyle = this.mark;
    g.beginPath();
    for (let y = 10, row = 0; y < H; y += 20, row++) {
      for (let x = row % 2 ? 10 : 0; x < W + 10; x += 20) {
        g.moveTo(x + 1.5, y);
        g.arc(x, y, 1.5, 0, TAU);
      }
    }
    g.fill();
    g.fillStyle = this.zoneStrip;
    g.fillRect(0, 0, W, ZONE_H);
  },

  drawWedge(g, q) {
    const tip = q.x - q.side * q.d;
    g.beginPath();
    g.moveTo(q.x + q.side * 6, q.y - q.hh - 6);
    g.lineTo(q.x, q.y - q.hh);
    g.lineTo(tip, q.y);
    g.lineTo(q.x, q.y + q.hh);
    g.lineTo(q.x + q.side * 6, q.y + q.hh + 6);
    g.closePath();
    g.fillStyle = this.wedge;
    g.fill();
    g.lineJoin = 'round';
    g.strokeStyle = this.ink;
    g.lineWidth = 3.5;
    g.stroke();
  },

  drawPeg(g, type, r) {
    if (type === 'solid') {
      circle(g, 0, 0, r + 1.5);
      g.fillStyle = this.ink;
      g.fill();
      circle(g, 0, 0, r * 0.45);
      g.strokeStyle = this.solidRing;
      g.lineWidth = 2;
      g.stroke();
      return;
    }
    circle(g, 0, 0, r);
    g.fillStyle = this.peg[type];
    g.fill();
    if (type !== 'normal') {
      g.strokeStyle = this.ink;
      g.lineWidth = 2.2;
      g.stroke();
    }
    circle(g, -r * 0.32, -r * 0.34, r * 0.28);
    g.fillStyle = type === 'normal' ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.9)';
    g.fill();
  },

  drawBall(g, color, r) {
    glossBall(g, color, r, this.ink);
  },

  drawBucketBack(g, x, y, w, h, color) {
    rr(g, x, y, w, h + 14, 10);
    g.fillStyle = shade(color, -0.5);
    g.fill();
  },

  drawBucketFront(g, x, y, w, h, color, flash) {
    const fy = y + LIP;
    rr(g, x, fy, w, h - LIP + 14, 9);
    g.fillStyle = color;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = shade(color, 0.28);
    g.fillRect(x, fy, w, 7);
    g.fillStyle = shade(color, -0.14);
    g.fillRect(x, y + h - 14, w, 30);
    if (flash > 0) {
      g.fillStyle = `rgba(255,255,255,${flash * 0.8})`;
      g.fillRect(x, fy, w, h);
    }
    g.restore();
    rr(g, x, y, w, h + 14, 10);
    g.strokeStyle = this.ink;
    g.lineWidth = 3.5;
    g.stroke();
    g.beginPath();
    g.moveTo(x, fy);
    g.lineTo(x + w, fy);
    g.lineWidth = 3;
    g.stroke();
    return fy + (h - LIP) * 0.5;
  },

  drawNumber(g, str, cx, cy, size) {
    text(g, str, cx, cy, size, this.num, this.ink, size * 0.24);
  },

  drawZoneTab(g, x, y, w, h, hot, label) {
    rr(g, x, y, w, h, 10);
    g.fillStyle = hot > 0.5 ? this.zoneHot : this.zone;
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = 3;
    g.stroke();
    text(g, label, x + w / 2, y + h / 2, 24, hot > 0.5 ? this.zoneHotText : this.zoneText, '', 0);
  },

  drawGlass(g, x, w, k = 1) {
    if (k <= 0.001) return;
    const x0 = x + 4;
    const pw = w - 8;
    const y = LID_Y - 3;
    const rw = pw * Math.min(1, k);
    g.save();
    rr(g, x0, y, rw, 6, 3);
    g.fillStyle = this.glass;
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(x0 + 3, y + 1, Math.max(0, rw - 6), 1.3);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.4;
    g.lineCap = 'round';
    g.beginPath();
    for (const [f, d] of [[0.22, 5], [0.3, 3]]) {
      const gx = x0 + pw * f;
      if (gx + d < x0 + rw) {
        g.moveTo(gx, y + 4.6);
        g.lineTo(gx + d, y + 1.6);
      }
    }
    g.stroke();
    if (k < 1) {
      g.fillStyle = `rgba(255,255,255,${0.95 * (1 - k)})`;
      rr(g, x0 + rw - 2.5, y - 3, 2.5, 12, 1.25);
      g.fill();
    }
    g.restore();
  },

  drawStars(g, cx, y, n) {
    const gap = 21;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * gap;
      const r = n === 3 && i !== 1 ? 10 : 12.5;
      sparkle(g, x, y - (n === 3 && i === 1 ? 4 : 0), r);
      g.lineJoin = 'round';
      g.strokeStyle = this.ink;
      g.lineWidth = 3.5;
      g.stroke();
      g.fillStyle = this.star;
      g.fill();
    }
  },
};

const classic = {
  ...base,
  id: 'classic',
  label: 'OG Ballz',
  ink: '#1D1A3A',
  shadow: 'rgba(10, 52, 48, 0.38)',
  frame: '#FFC93C',
  surface: '#FFF4DC',
  mark: '#F1E2C0',
  zoneStrip: 'rgba(29, 26, 58, 0.06)',
  wedge: '#FFC93C',
  peg: { normal: '#2E2A55', silver: '#D3DBEE', gold: '#FFB627' },
  solidRing: '#8A83D8',
  zone: '#2E2A55',
  zoneText: '#FFF4DC',
  zoneHot: '#FFC93C',
  zoneHotText: '#1D1A3A',
  lane: 'rgba(46, 42, 85, 0.08)',
  buckets: ['#FF6A55', '#FFC93C', '#3FC1FF', '#7BDD52', '#FF5FA8', '#A57BFF', '#FF9A3C'],
  glass: 'rgba(205, 238, 255, 0.34)',
  star: '#FFD12E',
  num: '#FFFFFF',
  counter: '#FFFFFF',
  counterFinal: '#FFC93C',
  pts: { normal: '#6C63D6', silver: '#9AA6C4', gold: '#FFB627', solid: '#1D1A3A' },
  shard: { normal: '#2E2A55', silver: '#CDD6EA', gold: '#FFB627', solid: '#1D1A3A' },
  fx: 'confetti',
  fxColors: ['#FF6A55', '#FFC93C', '#3FC1FF', '#7BDD52', '#FF5FA8', '#A57BFF'],
};

const xmas = {
  ...base,
  id: 'xmas',
  label: 'Jingle Ballz',
  ink: '#1B1F33',
  shadow: 'rgba(5, 12, 30, 0.5)',
  frame: '#1F9558',
  surface: '#F2F8FF',
  mark: '#DDEAF7',
  zoneStrip: 'rgba(31, 149, 88, 0.08)',
  wedge: '#1F9558',
  peg: { normal: '#24445E', silver: '#D5DEEA', gold: '#F5C542' },
  solidRing: '#6FCB98',
  zone: '#17734A',
  zoneText: '#FFFFFF',
  zoneHot: '#F5C542',
  zoneHotText: '#1B1F33',
  lane: 'rgba(31, 149, 88, 0.09)',
  buckets: ['#F5B700', '#1F9558', '#2F7BF5', '#8E5BE0', '#FF6FA8', '#14AFA9', '#FF8A3C'],
  glass: 'rgba(215, 236, 255, 0.38)',
  star: '#FFD84A',
  num: '#FFFFFF',
  counter: '#FFFFFF',
  counterFinal: '#F5C542',
  pts: { normal: '#24445E', silver: '#8D9DB5', gold: '#E2A400', solid: '#1B1F33' },
  shard: { normal: '#24445E', silver: '#D5DEEA', gold: '#F5C542', solid: '#1B1F33' },
  fx: 'snow',
  fxColors: ['#FFFFFF', '#1F9558', '#F5C542', '#2F7BF5'],
};

const newyear = {
  ...base,
  id: 'newyear',
  label: 'Ballz Drop',
  ink: '#0B0A1E',
  shadow: 'rgba(0, 0, 0, 0.55)',
  frame: '#F2C14E',
  surface: '#1C1A45',
  mark: '#262358',
  zoneStrip: 'rgba(0, 0, 0, 0.2)',
  wedge: '#F2C14E',
  peg: { normal: '#E8E5FF', silver: '#AEB8D4', gold: '#F2C14E' },
  solidRing: '#F2C14E',
  zone: '#2A2766',
  zoneText: '#F2C14E',
  zoneHot: '#F2C14E',
  zoneHotText: '#17152F',
  lane: 'rgba(242, 193, 78, 0.08)',
  buckets: ['#F2C14E', '#C3CBE0', '#F28AB2', '#6FD0FF', '#B48CFF', '#FF8F5A', '#55DDB0'],
  glass: 'rgba(225, 238, 255, 0.3)',
  star: '#FFD66B',
  num: '#FFFFFF',
  counter: '#FFFFFF',
  counterFinal: '#F2C14E',
  pts: { normal: '#E8E5FF', silver: '#C3CBE0', gold: '#F2C14E', solid: '#F2C14E' },
  shard: { normal: '#E8E5FF', silver: '#C3CBE0', gold: '#F2C14E', solid: '#F2C14E' },
  fx: 'firework',
  fxColors: ['#F2C14E', '#FFE7A6', '#F28AB2', '#6FD0FF', '#FFFFFF', '#B48CFF'],
};

export const THEMES = { classic, xmas, newyear };
export const THEME_ORDER = ['classic', 'xmas', 'newyear'];

export function drawSkin(g, skin, color, r, t) {
  switch (skin) {
    case 'gift': {
      rr(g, -r, -r, r * 2, r * 2, r * 0.3);
      g.fillStyle = color;
      g.fill();
      g.fillStyle = '#FFFFFF';
      g.fillRect(-r * 0.2, -r, r * 0.4, r * 2);
      g.fillRect(-r, -r * 0.2, r * 2, r * 0.4);
      rr(g, -r, -r, r * 2, r * 2, r * 0.3);
      g.strokeStyle = t.ink;
      g.lineWidth = 2.6;
      g.stroke();
      g.beginPath();
      g.ellipse(-r * 0.32, -r * 1.12, r * 0.34, r * 0.2, -0.5, 0, TAU);
      g.ellipse(r * 0.32, -r * 1.12, r * 0.34, r * 0.2, 0.5, 0, TAU);
      g.fillStyle = '#FFFFFF';
      g.fill();
      g.lineWidth = 2;
      g.stroke();
      return;
    }
    case 'snow': {
      circle(g, 0, 0, r);
      g.fillStyle = '#F4FAFF';
      g.fill();
      g.fillStyle = '#D4E6F7';
      for (const [a, b, c] of [[0.3, 0.2, 0.22], [-0.35, 0.35, 0.16], [0.1, -0.45, 0.14], [-0.2, -0.1, 0.1]]) {
        circle(g, a * r, b * r, c * r);
        g.fill();
      }
      circle(g, 0, 0, r);
      g.strokeStyle = t.ink;
      g.lineWidth = 2.4 + r * 0.05;
      g.stroke();
      return;
    }
    case 'mac': {
      const w = r * 2.6;
      const h = r * 0.5;
      rr(g, -w / 2, -h / 2, w, h, h * 0.4);
      g.fillStyle = '#26272B';
      g.fill();
      g.strokeStyle = '#0A0A0C';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#4A4C52';
      g.fillRect(-w / 2 + 3, -h / 2 + 2, w - 6, 2);
      g.fillStyle = '#9EA2AA';
      circle(g, 0, 1, h * 0.18);
      g.fill();
      return;
    }
    case 'tesla': {
      glossBall(g, color, r, t.ink);
      g.beginPath();
      g.moveTo(r * 0.15, -r * 0.62);
      g.lineTo(-r * 0.25, r * 0.06);
      g.lineTo(r * 0.06, r * 0.06);
      g.lineTo(-r * 0.15, r * 0.62);
      g.lineTo(r * 0.3, -r * 0.12);
      g.lineTo(0, -r * 0.12);
      g.closePath();
      g.fillStyle = '#FFFFFF';
      g.fill();
      g.strokeStyle = t.ink;
      g.lineWidth = 1.6;
      g.stroke();
      return;
    }
    case 'laser': {
      glossBall(g, color, r, t.ink);
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.ellipse(sx * r * 0.36, -r * 0.08, r * 0.27, r * 0.33, 0, 0, TAU);
        g.fillStyle = '#FFFFFF';
        g.fill();
        g.strokeStyle = t.ink;
        g.lineWidth = 1.6;
        g.stroke();
        circle(g, sx * r * 0.3, -r * 0.02, r * 0.13);
        g.fillStyle = t.ink;
        g.fill();
      }
      return;
    }
    default:
      t.drawBall(g, color, r);
  }
}

export { rgba };
