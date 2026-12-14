// Deez Ballz: sound effects through Web Audio (recorded samples, pitch and volume per event) and Mr. Bruno's voice.

const NAMES = [
  'peg', 'solid', 'land', 'total', 'whoosh', 'thud', 'click', 'tick', 'reveal', 'okay', 'oops', 'score', 'win',
  'glass', 'zap', 'freeze', 'stretch', 'fling', 'cork', 'rocket', 'firework', 'unwrap', 'disco', 'snow', 'airdrop',
  'deal', 'chimney', 'grow', 'pop', 'attack', 'power', 'star', 'wrong', 'thunk', 'sleigh', 'twinkle',
];
const at = path => new URL(`../${path}`, import.meta.url).href;
const MANIFEST = Object.fromEntries(NAMES.map(n => [n, at(`sounds/${n}.mp3`)]));
for (let i = 1; i <= 5; i++) MANIFEST['bruno' + i] = at(`sounds/bruno/${i}.mp3`);
MANIFEST['bruno-long'] = at('sounds/bruno/long.mp3');
const MUSIC = { xmas: at('music/jingle.mp3'), newyear: at('music/drop.mp3') };
const MUSIC_VOL = 0.34;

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
          const res = await fetch(url);
          if (!res.ok) return;
          this.buffers[name] = await this.ctx.decodeAudioData(await res.arrayBuffer());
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
    if (m && 'speechSynthesis' in window) speechSynthesis.cancel();
    this.syncMusic();
  }

  setMusic(theme) {
    this.musicWant = (theme && MUSIC[theme]) || null;
    this.syncMusic();
  }

  syncMusic() {
    if (!this.ctx) return;
    const url = this.muted ? null : this.musicWant || null;
    if (this.music && this.music.url === url) return;
    if (this.music) this.fadeMusic(this.music, 0, 0.7, true);
    this.music = null;
    if (!url) return;
    this.tracks ||= {};
    let tr = this.tracks[url];
    if (!tr) {
      const el = new Audio(url);
      el.loop = true;
      el.preload = 'auto';
      const g = this.ctx.createGain();
      g.gain.value = 0;
      this.ctx.createMediaElementSource(el).connect(g).connect(this.master);
      tr = this.tracks[url] = { url, el, g, stop: 0 };
    }
    clearTimeout(tr.stop);
    if (tr.el.paused) {
      tr.el.currentTime = 0;
      tr.el.play().catch(() => {});
    }
    this.fadeMusic(tr, MUSIC_VOL, 1.4, false);
    this.music = tr;
  }

  fadeMusic(tr, to, dur, stop) {
    const now = this.ctx.currentTime;
    tr.g.gain.cancelScheduledValues(now);
    tr.g.gain.setValueAtTime(tr.g.gain.value, now);
    tr.g.gain.linearRampToValueAtTime(to, now + dur);
    clearTimeout(tr.stop);
    if (stop) tr.stop = setTimeout(() => tr.el.pause(), dur * 1000 + 80);
  }

  play(name, { rate = 1, vol = 1, gap = 0.03 } = {}) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const buf = this.buffers[name];
    if (!buf) return false;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < gap) return false;
    this.last[name] = now;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.master);
    src.start();
    return true;
  }

  bruno(n) {
    if (this.muted) return;
    if (this.buffers.bruno1) {
      if (n > 0) this.play('bruno' + (((n - 1) % 5) + 1), { rate: 1 + Math.min(n, 14) * 0.035, gap: 0.06 });
      else this.play('bruno-long', { vol: 1 });
      return;
    }
    if (!('speechSynthesis' in window) || (n > 1 && n !== -1)) return;
    const u = new SpeechSynthesisUtterance(n === -1 ? 'Bruuuuuno!' : 'Bruno?');
    u.lang = 'en-US';
    u.rate = n === -1 ? 0.55 : 1.1;
    u.pitch = n === -1 ? 0.7 : 1.4;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  board(name, o = {}) {
    const jitter = (a = 0.08) => 1 - a + Math.random() * a * 2;
    switch (name) {
      case 'peg':
        this.play('peg', { rate: Math.min(2.2, 0.9 + (o.hits || 1) * 0.07) * (o.type === 'gold' ? 1.12 : 1), vol: Math.min(1, 0.45 + (o.imp || 0) / 900), gap: 0.02 });
        break;
      case 'solid':
        this.play('solid', { rate: jitter(0.05), vol: Math.min(0.9, 0.3 + (o.imp || 0) / 700) });
        break;
      case 'bumper':
        if ((o.imp || 0) > 120) this.play('solid', { rate: 0.75, vol: 0.35, gap: 0.08 });
        break;
      case 'land':
        this.play('land', { vol: o.attract ? 0.35 : 0.9, rate: jitter(0.05) });
        break;
      case 'thunk':
        this.play('thunk', { vol: Math.min(0.6, (o.imp || 0) / 900), rate: jitter(), gap: 0.06 });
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
      case 'tap':
        if (!this.play('pop', { vol: 0.7, rate: 0.9 })) this.play('click', { vol: 0.7 });
        break;
      case 'click':
        this.play('click', { vol: 0.6 });
        break;
      case 'drop':
        this.play('click', { vol: 0.6, rate: 0.9 });
        break;
      case 'glass':
        this.play('glass', { vol: 0.85, rate: jitter(), gap: 0.05 });
        break;
      case 'snow':
        this.play('snow', { vol: 0.8, rate: jitter() });
        break;
      case 'zap':
        this.play('zap', { vol: 0.7, rate: jitter(0.15), gap: 0.05 });
        break;
      case 'freeze':
        this.play('freeze', { vol: 0.85 });
        break;
      case 'reglass':
        this.play('freeze', { vol: 0.3, rate: 1.3 });
        break;
      case 'stretch':
        this.play('stretch', { vol: 0.7 });
        break;
      case 'fling':
        this.play('fling', { vol: 0.9, rate: 0.85 + (o.power || 0.5) * 0.35 });
        break;
      case 'cork':
        this.play('cork', { vol: 0.9 });
        break;
      case 'rocket':
        this.play('rocket', { vol: 0.6, rate: jitter(0.1), gap: 0.08 });
        break;
      case 'firework':
        this.play('firework', { vol: 0.75, rate: jitter(0.12), gap: 0.06 });
        break;
      case 'unwrap':
        this.play('unwrap', { vol: 0.9 });
        break;
      case 'disco':
        this.play('disco', { vol: 0.8 });
        break;
      case 'airdrop':
        this.play('airdrop', { vol: 0.8 });
        break;
      case 'chimney':
        this.play('chimney', { vol: 0.8 });
        break;
      case 'grow':
        this.play('grow', { vol: 0.85 });
        break;
      case 'hole':
        this.play('grow', { vol: 0.9, rate: 0.55 });
        this.play('freeze', { vol: 0.45, rate: 0.6 });
        break;
      case 'slurp':
        this.play('pop', { vol: 0.35, rate: jitter(0.12) * 1.55, gap: 0.035 });
        break;
      case 'slingshot':
        this.play('fling', { vol: 1, rate: 1.15 });
        this.play('whoosh', { vol: 0.6, rate: 0.85 });
        break;
      case 'launch':
        this.play('rocket', { vol: 0.95, rate: 0.75 });
        this.play('whoosh', { vol: 0.5, rate: 0.8 });
        break;
      case 'laser':
        this.play('zap', { vol: 0.8, rate: jitter(0.1) * 1.7, gap: 0.04 });
        break;
      case 'pinball':
        this.play('reveal', { vol: 0.5, rate: 1.3 });
        break;
      case 'bump':
        this.play('pop', { vol: 0.8, rate: Math.min(2, 1 + (o.n || 0) * 0.06), gap: 0.03 });
        this.play('solid', { vol: 0.25, rate: 1.4, gap: 0.03 });
        break;
      case 'portal':
        this.play('freeze', { vol: 0.6, rate: 1.25 });
        break;
      case 'portal-in':
        this.play('whoosh', { vol: 0.7, rate: 1.5 });
        break;
      case 'portal-out':
        this.play('pop', { vol: 0.8, rate: 0.8 });
        this.play('zap', { vol: 0.4, rate: 0.7 });
        break;
      case 'flip':
        this.play('whoosh', { vol: 0.8, rate: 0.7 });
        this.play('freeze', { vol: 0.4, rate: 1.5 });
        break;
      case 'sleigh':
        this.play('sleigh', { vol: 0.85 });
        break;
      case 'present':
        this.play('pop', { vol: 0.5, rate: jitter(0.1) * 1.35, gap: 0.03 });
        break;
      case 'twinkle':
        this.play('twinkle', { vol: 0.5, rate: Math.min(2, 1 + (o.n || 0) * 0.07), gap: 0.03 });
        break;
      case 'lights':
        this.play('twinkle', { vol: 0.45, rate: 0.75 });
        this.play('whoosh', { vol: 0.3, rate: 1.2 });
        break;
      case 'tree':
        this.play('grow', { vol: 0.8, rate: 1.15 });
        this.play('twinkle', { vol: 0.35, rate: 0.85 });
        break;
      case 'treestar':
        this.play('firework', { vol: 0.75, rate: 1.1 });
        this.play('twinkle', { vol: 0.7, rate: 1.25 });
        break;
      case 'frost':
        this.play('freeze', { vol: 0.95, rate: 0.85 });
        this.play('glass', { vol: 0.22, rate: 1.6 });
        break;
      case 'snowman':
        this.play('snow', { vol: 0.7, rate: jitter(0.1) * (1 + (o.n || 0) * 0.12) });
        break;
      case 'snowburst':
        this.play('snow', { vol: 1, rate: 0.75 });
        this.play('pop', { vol: 0.7, rate: 0.6 });
        this.play('thud', { vol: 0.45 });
        break;
      case 'ribbon':
        this.play('stretch', { vol: 0.75, rate: 1.2 });
        break;
      case 'snap':
        this.play('fling', { vol: 0.9, rate: 1.1 });
        this.play('cork', { vol: 0.35, rate: 1.4 });
        break;
    }
  }
}
