// Deez Ballz: sound effects through Web Audio (recorded samples, pitch and volume per event).

const MANIFEST = {
  peg: 'sounds/peg.mp3',
  solid: 'sounds/solid.mp3',
  land: 'sounds/land.mp3',
  total: 'sounds/total.mp3',
  whoosh: 'sounds/whoosh.mp3',
  thud: 'sounds/thud.mp3',
  click: 'sounds/click.mp3',
  tick: 'sounds/tick.mp3',
  reveal: 'sounds/reveal.mp3',
  okay: 'sounds/okay.mp3',
  oops: 'sounds/oops.mp3',
  score: 'sounds/score.mp3',
  win: 'sounds/win.mp3',
};

export class Sfx {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.muted = localStorage.getItem('deezballz.muted') === '1';
    this.last = {};
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
    const unlock = () => {
      if (this.ctx && this.ctx.state !== 'running') this.ctx.resume();
    };
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
  }

  async load() {
    if (!this.ctx) return;
    await Promise.all(
      Object.entries(MANIFEST).map(async ([name, url]) => {
        try {
          const head = await fetch(url, { method: 'HEAD' });
          if (!head.ok) return;
          const data = await (await fetch(url)).arrayBuffer();
          this.buffers[name] = await this.ctx.decodeAudioData(data);
        } catch {
          return;
        }
      }),
    );
  }

  get available() {
    return Object.keys(this.buffers).length > 0;
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('deezballz.muted', m ? '1' : '0');
  }

  play(name, { rate = 1, vol = 1, gap = 0.03 } = {}) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const buf = this.buffers[name];
    if (!buf) return;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < gap) return;
    this.last[name] = now;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.master);
    src.start();
  }

  board(name, o = {}) {
    switch (name) {
      case 'peg':
        this.play('peg', { rate: Math.min(2.2, 0.9 + (o.hits || 1) * 0.07) * (o.type === 'gold' ? 1.12 : 1), vol: Math.min(1, 0.45 + (o.imp || 0) / 900), gap: 0.02 });
        break;
      case 'solid':
        this.play('solid', { rate: 0.95 + Math.random() * 0.1, vol: Math.min(0.9, 0.3 + (o.imp || 0) / 700) });
        break;
      case 'bumper':
        if ((o.imp || 0) > 120) this.play('solid', { rate: 0.75, vol: 0.35, gap: 0.08 });
        break;
      case 'land':
        this.play('land', { vol: o.attract ? 0.35 : 0.9, rate: 0.95 + Math.random() * 0.1 });
        break;
      case 'total':
        this.play('total', { vol: 0.8 });
        break;
      case 'round':
      case 'whoosh':
        this.play('whoosh', { vol: 0.6 });
        break;
      case 'thud':
        this.play('thud', { vol: 0.8 });
        break;
      case 'zones':
        this.play('reveal', { vol: 0.35, rate: 1.2 });
        break;
      case 'tick':
        this.play('tick', { vol: 0.35, gap: 0.04 });
        break;
      case 'drop':
        this.play('click', { vol: 0.6, rate: 0.9 });
        break;
    }
  }
}
