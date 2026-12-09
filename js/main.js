// Deez Ballz: app shell (setup, turn flow, questions, power-ups, scoreboard island, menus).
import { Board, VIEW } from './board.js';
import { THEMES, TEAM_COLORS } from './themes.js';
import { H, FR, BALL_R } from './engine.js';
import { PageFx, Party } from './fx.js';
import { Sfx } from './audio.js';
import { DECK } from './deck.js';
import { DEMO, deckList, deckQuestions } from './decks.js';
import { initEditor, openEditor, leaveEditor } from './editor.js';
import { POWERUPS, SACK_POOL, iconSvg, badgeSvg, drawOffer } from './powerups.js';
import { shuffle, sleep, mulberry32, clamp } from './util.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const NAMES = ['Pumas', 'Rockets', 'Sharks', 'Tacos', 'Comets', 'Yetis'];
const KEY = 'deezballz.setup.v2';
const META = { classic: '#17C2A4', xmas: '#13284B', newyear: '#0E0C2A' };
const SIDE = 300;
const TRAY = 214;
const GAP = 18;
const BACK = Symbol('back');
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.6 5.6 3.9 8.9 9.5 9.5-5.6.6-8.9 3.9-9.5 9.5-.6-5.6-3.9-8.9-9.5-9.5 5.6-.6 8.9-3.9 9.5-9.5z"/></svg>';
const mobileMq = matchMedia('(max-width: 820px)');

const sfx = new Sfx();
const board = new Board($('#board'), {
  sound: (n, o) => sfx.board(n, o),
  bruno: n => sfx.bruno(n),
});
const pageFx = new PageFx($('#fx-bg'));
const party = new Party($('#fx-top'));

const setup = loadSetup();
const game = { run: 0, teams: [], round: 0, rounds: 8, deck: [], deckPos: 0, log: [], paused: false, active: -1, asked: 0, rng: Math.random, brunoUsed: false, silentBy: null, marks: [], recentPU: [] };
let qs = null;
let tray = null;
let toastTimer = 0;
let menuBusy = false;

function loadSetup() {
  const d = { theme: 'classic', rounds: 8, questions: true, powerups: true, timer: 0, teams: [{ name: 'Pumas', color: 0 }, { name: 'Rockets', color: 1 }] };
  for (const key of [KEY, 'deezballz.setup.v1']) {
    try {
      const s = JSON.parse(localStorage.getItem(key));
      if (s && Array.isArray(s.teams) && s.teams.length) return { ...d, ...s };
    } catch {
      continue;
    }
  }
  return d;
}

function saveSetup() {
  localStorage.setItem(KEY, JSON.stringify(setup));
}

function tree(x, base, s, fill) {
  const p = (dx, dy) => `${(x + dx * s).toFixed(1)} ${(base + dy * s).toFixed(1)}`;
  return `<path fill="${fill}" d="M${p(0, -118)} L${p(-26, -76)} L${p(-14, -76)} L${p(-38, -38)} L${p(-22, -38)} L${p(-48, 0)} L${p(48, 0)} L${p(22, -38)} L${p(38, -38)} L${p(14, -76)} L${p(26, -76)}Z"/><rect fill="${fill}" x="${(x - 7 * s).toFixed(1)}" y="${base.toFixed(1)}" width="${(14 * s).toFixed(1)}" height="${(16 * s).toFixed(1)}"/>`;
}

function xmasScene() {
  const rng = mulberry32(3);
  let back = '';
  let front = '';
  for (let x = 30; x < 1600; x += 70 + rng() * 120) back += tree(x, 212 + rng() * 14, 0.55 + rng() * 0.3, '#1C3D69');
  for (let x = 60; x < 1600; x += 140 + rng() * 260) front += tree(x, 262 + rng() * 10, 0.8 + rng() * 0.45, '#0E2543');
  return `<svg viewBox="0 0 1600 320" preserveAspectRatio="xMidYMax slice">
    <path fill="#BBD3EE" d="M0 214C220 166 400 182 590 206S930 160 1130 188S1460 168 1600 192V320H0Z"/>${back}
    <path fill="#EAF4FF" d="M0 262C250 222 520 246 800 256S1290 226 1600 250V320H0Z"/>${front}
    <path fill="#FFFFFF" d="M0 300C300 280 600 292 900 296S1400 282 1600 292V320H0Z"/></svg>`;
}

function nyScene() {
  const rng = mulberry32(9);
  let b = '';
  let win = '';
  let x = 0;
  while (x < 1600) {
    const w = 60 + rng() * 90;
    const h = 70 + rng() * 150;
    const y = 260 - h;
    b += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 60).toFixed(0)}"/>`;
    for (let wy = y + 14; wy < 250; wy += 20) {
      for (let wx = x + 10; wx < x + w - 12; wx += 18) {
        if (rng() < 0.32) win += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="7" height="9"/>`;
      }
    }
    x += w + 4 + rng() * 10;
  }
  return `<svg viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice">
    <g fill="#16133A">${b}</g><g fill="#F2C14E" opacity=".55">${win}</g>
    <rect x="0" y="258" width="1600" height="60" fill="#0A0920"/></svg>`;
}

const SCENES = { classic: () => '', xmas: xmasScene, newyear: nyScene };

function applyTheme(id) {
  if (!THEMES[id]) id = 'classic';
  setup.theme = id;
  document.body.dataset.theme = id;
  $('#scene').innerHTML = SCENES[id]();
  $('meta[name=theme-color]').content = META[id];
  board.setTheme(THEMES[id]);
  pageFx.setMode(id);
  if (document.body.dataset.screen === 'game') sfx.setMusic(id);
  $$('#theme-seg button, #menu-theme button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.theme === id)));
  saveSetup();
}

function renderDeckSelect() {
  const sel = $('#deck-select');
  const list = deckList();
  if (!list.some(d => d.id === setup.deck)) setup.deck = DEMO;
  sel.innerHTML = '';
  for (const d of list) {
    const o = document.createElement('option');
    o.value = d.id;
    o.textContent = `${d.name || 'Untitled deck'} (${d.demo ? d.questions.length : deckQuestions(d.id).length})`;
    sel.append(o);
  }
  sel.value = setup.deck;
}

function renderSetup() {
  $('#team-count').textContent = setup.teams.length;
  $('#round-count').textContent = setup.rounds;
  $('#q-toggle').setAttribute('aria-checked', String(setup.questions));
  $('#p-toggle').setAttribute('aria-checked', String(setup.powerups));
  $('#timer-field').classList.toggle('off', !setup.questions);
  $('#deck-field').classList.toggle('off', !setup.questions);
  $$('#timer-seg button').forEach(b => b.setAttribute('aria-checked', String(Number(b.dataset.v) === setup.timer)));
}

function renderTeamList(popIndex = -1) {
  const ul = $('#team-list');
  ul.innerHTML = '';
  setup.teams.forEach((t, i) => {
    const li = document.createElement('li');
    li.className = 'team-row' + (i === popIndex ? ' pop' : '');
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'swatch';
    sw.style.setProperty('--c', TEAM_COLORS[t.color]);
    sw.setAttribute('aria-label', 'Change colour');
    sw.addEventListener('click', () => {
      const used = new Set(setup.teams.map(x => x.color));
      let c = t.color;
      for (let k = 0; k < TEAM_COLORS.length; k++) {
        c = (c + 1) % TEAM_COLORS.length;
        if (!used.has(c)) break;
      }
      t.color = c;
      sw.style.setProperty('--c', TEAM_COLORS[c]);
      sw.classList.remove('spin');
      void sw.offsetWidth;
      sw.classList.add('spin');
      sfx.play('tick', { vol: 0.5 });
      saveSetup();
    });
    const input = document.createElement('input');
    input.value = t.name;
    input.maxLength = 14;
    input.placeholder = `Team ${i + 1}`;
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', `Team ${i + 1} name`);
    input.addEventListener('input', () => {
      t.name = input.value;
      saveSetup();
    });
    li.append(sw, input);
    ul.append(li);
  });
}

function bindSetup() {
  $('#deck-select').addEventListener('change', e => {
    setup.deck = e.target.value;
    sfx.play('tick', { vol: 0.5 });
    saveSetup();
  });
  $('#b-editor').addEventListener('click', () => {
    sfx.play('click');
    enterEditor(true);
  });
  $$('#theme-seg button, #menu-theme button').forEach(b =>
    b.addEventListener('click', () => {
      if (setup.theme === b.dataset.theme) return;
      sfx.play('click');
      applyTheme(b.dataset.theme);
    }),
  );
  $$('#team-step button').forEach(b =>
    b.addEventListener('click', () => {
      const d = Number(b.dataset.d);
      const n = setup.teams.length + d;
      if (n < 1 || n > 6) return;
      sfx.play('tick', { vol: 0.5 });
      if (d > 0) {
        const used = new Set(setup.teams.map(t => t.color));
        const color = TEAM_COLORS.findIndex((_, i) => !used.has(i));
        const name = NAMES.find(nm => !setup.teams.some(t => t.name === nm)) || `Team ${n}`;
        setup.teams.push({ name, color });
        renderTeamList(n - 1);
      } else {
        setup.teams.pop();
        renderTeamList();
      }
      renderSetup();
      saveSetup();
    }),
  );
  $$('#round-step button').forEach(b =>
    b.addEventListener('click', () => {
      const n = setup.rounds + Number(b.dataset.d);
      if (n < 1 || n > 12) return;
      sfx.play('tick', { vol: 0.5 });
      setup.rounds = n;
      renderSetup();
      saveSetup();
    }),
  );
  const toggle = (id, key) =>
    $(id).addEventListener('click', () => {
      setup[key] = !setup[key];
      sfx.play('tick', { vol: 0.5 });
      renderSetup();
      saveSetup();
    });
  toggle('#q-toggle', 'questions');
  toggle('#p-toggle', 'powerups');
  $$('#timer-seg button').forEach(b =>
    b.addEventListener('click', () => {
      setup.timer = Number(b.dataset.v);
      sfx.play('tick', { vol: 0.5 });
      renderSetup();
      saveSetup();
    }),
  );
  $('#b-start').addEventListener('click', () => startGame());
}

function fitBoard() {
  const app = $('#app');
  const st = document.body.style;
  const inGame = document.body.dataset.screen === 'game';
  if (inGame && !mobileMq.matches) {
    const cs = getComputedStyle(app);
    const aw = app.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ah = app.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (aw < 60 || ah < 60) return;
    const k0 = Math.min(ah / VIEW.VH, (aw - GAP) / (VIEW.VW + SIDE));
    const sw = clamp(SIDE * k0, 220, 420);
    const k = Math.max(0.2, Math.min(ah / VIEW.VH, (aw - GAP - sw) / VIEW.VW));
    const bw = Math.floor(VIEW.VW * k);
    const bh = Math.floor(VIEW.VH * k);
    const tw = clamp(TRAY * k, 184, 290);
    const side = aw - bw - sw - GAP >= tw + GAP;
    st.setProperty('--k', k.toFixed(4));
    st.setProperty('--sk', (sw / SIDE).toFixed(4));
    st.setProperty('--bw', bw + 'px');
    st.setProperty('--bh', bh + 'px');
    st.setProperty('--sw', Math.round(sw) + 'px');
    st.setProperty('--tw', side ? Math.round(tw) + 'px' : '0px');
    st.setProperty('--isl-h', Math.round((H + 2 * FR) * k) + 'px');
    st.setProperty('--isl-y', (-5 * k).toFixed(1) + 'px');
    st.setProperty('--isl-sh', (10 * k).toFixed(1) + 'px');
    document.body.classList.toggle('tray-side', side);
    board.setHidden(false);
    board.resize(bw, bh);
  } else {
    const h = $('#holder');
    const w = h.clientWidth;
    const hh = h.clientHeight;
    const visible = w > 60 && hh > 60;
    board.setHidden(!visible);
    if (visible) board.resize(w, hh);
    const k = board.scale || 1;
    st.setProperty('--k', k.toFixed(4));
    st.setProperty('--sk', clamp(k * 1.25, 0.7, 1.1).toFixed(4));
    document.body.classList.remove('tray-side');
  }
  placeTray();
}

function placeTray() {
  const el = $('#tray-in');
  if (document.body.classList.contains('tray-side')) {
    el.style.left = el.style.top = '';
    return;
  }
  const r = $('#board').getBoundingClientRect();
  el.style.left = r.left + r.width / 2 + 'px';
  el.style.top = r.top + r.height * 0.52 + 'px';
}

async function showScreen(name) {
  const app = $('#app');
  if (document.body.dataset.screen === name) return;
  app.classList.add('fade');
  await sleep(200);
  document.body.dataset.screen = name;
  fitBoard();
  app.classList.remove('fade');
}

function teamRow(i) {
  return $('#teams').children[i];
}

function renderTeams() {
  const ol = $('#teams');
  ol.innerHTML = '';
  game.teams.forEach((t, i) => {
    const li = document.createElement('li');
    li.className = 'team';
    li.style.setProperty('--c', t.color);
    li.innerHTML = '<span class="dot"></span><div class="tmid"><span class="name"></span><span class="meta"></span></div><span class="score">0</span>';
    li.querySelector('.name').textContent = t.name;
    li.addEventListener('click', () => {
      if (tray && tray.mode === 'teams' && tray.allowed(t)) pickTarget(t);
    });
    ol.append(li);
    renderMeta(i);
  });
}

function renderMeta(i) {
  const t = game.teams[i];
  const li = teamRow(i);
  if (!t || !li) return;
  let html = '';
  if (setup.powerups && t.stars > 0) {
    html += `<span class="stars">${STAR.repeat(Math.min(t.stars, 3))}${t.stars > 3 ? `<b>×${t.stars}</b>` : ''}</span>`;
  }
  const badge = (id, color) => `<span class="badge" title="${POWERUPS[id].name}: ${POWERUPS[id].desc}"${color ? ` style="--bc:${color}"` : ''}>${badgeSvg(id)}</span>`;
  if (t.bonus.includes('bruno')) html += badge('bruno');
  if (t.fx.bubble) html += badge('bubble');
  if (game.silentBy === t.id) html += badge('silent');
  if (t.fx.thanks) html += badge('thanks', t.fx.thanks.color);
  if (t.fx.smol) html += badge('smol', t.fx.smol.color);
  if (t.fx.snowed) html += badge('snowed', t.fx.snowed.color);
  li.querySelector('.meta').innerHTML = html;
  li.classList.toggle('has-meta', html !== '');
}

function renderAllMeta() {
  game.teams.forEach((_, i) => renderMeta(i));
}

function setActive(i) {
  game.active = i;
  $$('#teams .team').forEach((li, k) => li.classList.toggle('active', k === i));
  const li = teamRow(i);
  if (li && mobileMq.matches) li.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

function updateRound(r) {
  $('#round-now').textContent = r;
  $('#round-max').textContent = game.rounds;
  const p = $('#round-pill');
  p.classList.remove('bump');
  void p.offsetWidth;
  p.classList.add('bump');
}

function toast(msg, ms = 1500) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  el.style.setProperty('--dur', ms + 'ms');
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
  return sleep(Math.min(ms, 1200));
}

function nextQuestion() {
  if (game.deckPos >= game.deck.length) {
    game.deck = shuffle(game.source.slice());
    game.deckPos = 0;
  }
  return game.deck[game.deckPos++];
}

function norm(s) {
  return String(s)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function answerText(q) {
  if (q.type === 'tf') return q.a ? 'True' : 'False';
  if (q.type === 'choice') return q.options[q.a];
  return String(q.a);
}

function setQButtons(revealed) {
  $('#b-check').hidden = revealed;
  $('#b-oops').hidden = !revealed;
  $('#b-okay').hidden = !revealed;
}

function ask(team, q, number) {
  const type = q.type || 'reveal';
  const card = $('#qcard');
  card.dataset.type = type;
  $('#q-ball').style.setProperty('--c', team.color);
  $('#q-team').textContent = team.name;
  $('#q-num').textContent = `Question ${number}`;
  $('#q-text').textContent = q.q;
  const gif = $('#q-gif');
  const img = $('#q-gif-img');
  gif.hidden = !q.gif;
  gif.classList.remove('loaded');
  if (q.gif) {
    img.onload = () => gif.classList.add('loaded');
    img.onerror = () => (gif.hidden = true);
    img.src = q.gif;
  } else img.removeAttribute('src');
  const body = $('#q-body');
  body.innerHTML = '';
  const ans = $('#q-answer');
  ans.classList.remove('revealed');
  ans.hidden = type === 'tf' || type === 'choice';
  $('#q-answer-text').textContent = answerText(q);
  $('#b-okay').classList.remove('hint');
  $('#b-oops').classList.remove('hint');
  if (type === 'text') {
    const input = document.createElement('input');
    input.className = 'qinput';
    input.placeholder = 'Type the answer';
    input.maxLength = 60;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Answer');
    body.append(input);
  } else if (type === 'tf' || type === 'choice') {
    const opts = type === 'tf' ? ['True', 'False'] : q.options;
    const grid = document.createElement('div');
    grid.className = 'opts' + (type === 'tf' ? ' tf' : '') + (opts.length > 3 ? ' grid2' : '');
    opts.forEach((label, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.style.setProperty('--i', i);
      b.innerHTML = `<i>${type === 'tf' ? (i ? 'F' : 'T') : i + 1}</i><span></span>`;
      b.querySelector('span').textContent = label;
      b.addEventListener('click', () => choose(i));
      grid.append(b);
    });
    body.append(grid);
  }
  setQButtons(false);
  card.hidden = false;
  card.classList.remove('out', 'in');
  void card.offsetWidth;
  card.classList.add('in');
  $('#board').classList.add('dim');
  sfx.play('whoosh', { vol: 0.4, rate: 1.3 });
  const timer = $('#q-timer');
  timer.hidden = !(setup.timer > 0);
  return new Promise(resolve => {
    qs = { q, type, revealed: false, resolve, left: setup.timer, total: setup.timer, last: performance.now(), chosen: -1 };
    if (setup.timer > 0) {
      timer.firstElementChild.style.transform = 'scaleX(1)';
      requestAnimationFrame(tickTimer);
    }
    setTimeout(() => {
      if (!qs || qs.revealed) return;
      const input = $('#q-body .qinput');
      if (input && !matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
      else if (!input) $('#b-check').focus({ preventScroll: true });
    }, 80);
  });
}

function tickTimer(now) {
  if (!qs || qs.revealed || !qs.total) return;
  const dt = (now - qs.last) / 1000;
  qs.last = now;
  if (!game.paused) qs.left -= dt;
  const k = Math.max(0, qs.left / qs.total);
  $('#q-timer').firstElementChild.style.transform = `scaleX(${k})`;
  $('#q-timer').classList.toggle('low', k < 0.25);
  if (qs.left <= 0) {
    reveal();
    return;
  }
  requestAnimationFrame(tickTimer);
}

function choose(i) {
  if (!qs || qs.revealed || (qs.type !== 'tf' && qs.type !== 'choice')) return;
  qs.chosen = i;
  sfx.play('click');
  reveal();
}

function reveal() {
  if (!qs || qs.revealed) return;
  qs.revealed = true;
  const q = qs.q;
  let suggest = '';
  if (qs.type === 'text') {
    const input = $('#q-body .qinput');
    const typed = input ? input.value.trim() : '';
    if (input) {
      input.disabled = true;
      input.blur();
    }
    if (typed) {
      const ok = [q.a, ...(q.accept || [])].some(a => norm(a) === norm(typed));
      input.classList.add(ok ? 'right' : 'wrong');
      suggest = ok ? 'okay' : 'oops';
    }
  }
  if (qs.type === 'tf' || qs.type === 'choice') {
    const correct = qs.type === 'tf' ? (q.a ? 0 : 1) : q.a;
    $$('#q-body .opt').forEach((b, i) => {
      b.disabled = true;
      if (i === correct) b.classList.add('right');
      else if (i === qs.chosen) b.classList.add('wrong');
      else b.classList.add('dim');
    });
    if (qs.chosen >= 0) suggest = qs.chosen === correct ? 'okay' : 'oops';
  }
  if (!$('#q-answer').hidden) $('#q-answer').classList.add('revealed');
  setQButtons(true);
  if (suggest) $('#b-' + suggest).classList.add('hint');
  sfx.play(suggest === 'oops' ? 'wrong' : 'reveal');
  setTimeout(() => $(suggest === 'oops' ? '#b-oops' : '#b-okay').focus({ preventScroll: true }), 30);
}

async function answer(ok) {
  if (!qs || !qs.revealed) return;
  const resolve = qs.resolve;
  qs = null;
  sfx.play(ok ? 'okay' : 'oops');
  const card = $('#qcard');
  card.classList.remove('in');
  card.classList.add('out');
  $('#board').classList.remove('dim');
  await sleep(240);
  card.hidden = true;
  card.classList.remove('out');
  resolve(ok);
}

function flashRow(i, cls) {
  const li = teamRow(i);
  if (!li) return;
  li.classList.remove(cls);
  void li.offsetWidth;
  li.classList.add(cls);
}

async function missed(team, index) {
  flashRow(index, 'shake');
  toast(`No drop for ${team.name}`);
  await board.missed();
  await sleep(700);
}

function countUp(el, from, to, ms = 650) {
  const t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function addScore(team, amount) {
  const i = game.teams.indexOf(team);
  const li = teamRow(i);
  const old = team.score;
  team.score = Math.max(0, team.score + amount);
  if (li) {
    countUp(li.querySelector('.score'), old, team.score);
    flashRow(i, 'bump');
  }
}

function flyText(text, from, to, opts = {}) {
  const fly = document.createElement('div');
  fly.className = 'fly' + (opts.small ? ' small' : '') + (opts.cls ? ' ' + opts.cls : '');
  if (opts.html) fly.innerHTML = opts.html;
  else fly.textContent = text;
  fly.style.left = from.x + 'px';
  fly.style.top = from.y + 'px';
  fly.style.fontSize = (opts.size || 28) + 'px';
  if (opts.color) fly.style.setProperty('--fc', opts.color);
  document.body.append(fly);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const anim = fly.animate(
    [
      { transform: 'translate(-50%, -50%) scale(1)', offset: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.3}px), calc(-50% + ${dy * 0.3 - 70}px)) scale(1.2) rotate(-6deg)`, offset: 0.4 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.55)`, offset: 1 },
    ],
    { duration: opts.ms || 720, delay: opts.delay || 0, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' },
  );
  return anim.finished.catch(() => {}).then(() => fly.remove());
}

function center(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

async function payOut(list) {
  const src = board.counterClient();
  board.hideCounter();
  sfx.play('whoosh', { vol: 0.35, rate: 1.5 });
  await Promise.all(
    list.map(({ team, amount }, k) => {
      const li = teamRow(game.teams.indexOf(team));
      if (!li || !amount) return Promise.resolve();
      const to = center(li.querySelector('.score'));
      const label = amount > 0 ? String(amount) : `−${-amount}`;
      return flyText(label, src, to, { size: k === 0 ? src.size : src.size * 0.6, delay: k * 140, color: team.color }).then(() => {
        addScore(team, amount);
        sfx.play('score');
      });
    }),
  );
  await sleep(420);
}

async function transfer(from, to, amount) {
  if (amount <= 0) return;
  const a = teamRow(game.teams.indexOf(from));
  const b = teamRow(game.teams.indexOf(to));
  if (!a || !b) return;
  addScore(from, -amount);
  await flyText(`+${amount}`, center(a.querySelector('.score')), center(b.querySelector('.score')), { small: true, size: 26, ms: 620, color: from.color });
  addScore(to, amount);
  sfx.play('score', { vol: 0.6 });
}

async function gift(to, amount, fromPt) {
  const b = teamRow(game.teams.indexOf(to));
  if (!b) return;
  await flyText(`+${amount}`, fromPt, center(b.querySelector('.score')), { small: true, size: 30, ms: 640, color: to.color });
  addScore(to, amount);
  sfx.play('score', { vol: 0.7 });
}

async function flyStars(team, results) {
  const i = game.teams.indexOf(team);
  const li = teamRow(i);
  if (!li) return;
  const jobs = [];
  let k = 0;
  for (const r of results) {
    if (!r.stars) continue;
    const from = board.bucketClient(r.bucket);
    const to = center(li.querySelector('.tmid'));
    for (let s = 0; s < r.stars; s++) {
      jobs.push(
        flyText('', from, to, { html: STAR, cls: 'star', size: 34, delay: k++ * 120, ms: 680 }).then(() => {
          team.stars++;
          renderMeta(i);
          flashRow(i, 'starbump');
          sfx.play('star', { rate: 1 + team.stars * 0.04 });
        }),
      );
    }
  }
  if (jobs.length) {
    sfx.play('whoosh', { vol: 0.3, rate: 1.7 });
    await Promise.all(jobs);
    await sleep(250);
  }
}

const tip = document.createElement('div');
tip.className = 'pu-tip';
tip.hidden = true;
tip.innerHTML = '<b></b><span></span>';
document.body.append(tip);

function showTip(el, id) {
  if (!document.body.classList.contains('tray-side') || !matchMedia('(hover: hover)').matches || el.classList.contains('sel')) return hideTip();
  const p = POWERUPS[id];
  tip.querySelector('b').textContent = p.name;
  tip.querySelector('span').textContent = p.desc;
  tip.classList.toggle('legendary', !!p.legendary);
  const r = el.getBoundingClientRect();
  tip.style.left = `${r.right + 16}px`;
  tip.style.top = `${r.top + r.height / 2}px`;
  tip.hidden = false;
  tip.classList.toggle('in', false);
  void tip.offsetWidth;
  tip.classList.toggle('in', true);
}

function hideTip() {
  tip.hidden = true;
}

function showTray(team, title, hint) {
  const el = $('#tray-in');
  $('#tray-dot').style.setProperty('--c', team.color);
  $('#tray-title').textContent = title;
  $('#tray-hint').textContent = hint;
  placeTray();
  if (el.hidden) {
    el.hidden = false;
    el.classList.remove('out', 'in');
    void el.offsetWidth;
    el.classList.add('in');
  }
  document.body.classList.add('tray-open');
}

async function hideTray() {
  const el = $('#tray-in');
  hideTip();
  board.cancelPick();
  game.teams.forEach((_, i) => teamRow(i)?.classList.remove('pickable'));
  tray = null;
  document.body.classList.remove('tray-open');
  if (el.hidden) return;
  el.classList.remove('in');
  el.classList.add('out');
  await sleep(220);
  el.hidden = true;
  el.classList.remove('out');
}

function setTrayButtons(skipLabel, useVisible, useEnabled) {
  $('#t-skip span').textContent = skipLabel;
  $('#t-use').hidden = !useVisible;
  $('#t-use').disabled = !useEnabled;
}

function chooseCard(team, ids) {
  showTray(team, 'Power-ups', ids.length > 1 ? 'Pick one, the rest are gone' : 'Use it or lose it');
  const ol = $('#cards');
  ol.hidden = false;
  $('#targets').hidden = true;
  ol.innerHTML = '';
  setTrayButtons('Skip', true, false);
  return new Promise(resolve => {
    tray = { mode: 'cards', ids, sel: -1, resolve, team };
    ids.forEach((id, i) => {
      const p = POWERUPS[id];
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pcard' + (p.legendary ? ' legendary' : '');
      b.style.setProperty('--d', `${i * 0.09}s`);
      b.innerHTML = `<span class="pc-ico">${iconSvg(id)}</span><span class="pc-txt"><b></b><small></small></span><kbd>${i + 1}</kbd>`;
      b.querySelector('b').textContent = p.name;
      b.querySelector('small').textContent = p.desc;
      b.addEventListener('click', () => {
        if (tray && tray.mode === 'cards' && tray.sel === i) useCard();
        else selectCard(i);
      });
      b.addEventListener('pointerenter', () => showTip(b, id));
      b.addEventListener('pointerleave', hideTip);
      li.append(b);
      ol.append(li);
      setTimeout(() => sfx.play('deal', { rate: 1 + i * 0.06 }), 60 + i * 90);
    });
  });
}

function selectCard(i) {
  if (!tray || tray.mode !== 'cards' || i < 0 || i >= tray.ids.length) return;
  tray.sel = i;
  $$('#cards .pcard').forEach((b, k) => b.classList.toggle('sel', k === i));
  hideTip();
  $('#t-use').disabled = false;
  sfx.play('tick', { vol: 0.5 });
}

function useCard() {
  if (!tray || tray.mode !== 'cards' || tray.sel < 0) return;
  const id = tray.ids[tray.sel];
  sfx.play('power');
  tray.resolve(id);
}

function chooseTeam(team, id) {
  const p = POWERUPS[id];
  const allowed = t => t !== team && (id !== 'copy' || t.lastDrop > 0);
  showTray(team, p.name, id === 'copy' ? 'Copy which team?' : 'Pick a team');
  $('#cards').hidden = true;
  const ol = $('#targets');
  ol.hidden = false;
  ol.innerHTML = '';
  setTrayButtons('Back', false, false);
  return new Promise(resolve => {
    tray = { mode: 'teams', resolve, team, allowed, list: [] };
    game.teams.forEach((t, i) => {
      if (!allowed(t)) return;
      tray.list.push(t);
      teamRow(i)?.classList.add('pickable');
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'target';
      b.style.setProperty('--c', t.color);
      b.innerHTML = `<span class="dot"></span><b></b><kbd>${tray.list.length}</kbd>`;
      b.querySelector('b').textContent = id === 'copy' ? `${t.name} · ${t.lastDrop}` : t.name;
      b.addEventListener('click', () => pickTarget(t));
      li.append(b);
      ol.append(li);
    });
  });
}

function pickTarget(t) {
  if (!tray || tray.mode !== 'teams' || !tray.allowed(t)) return;
  sfx.play('click');
  game.teams.forEach((_, i) => teamRow(i)?.classList.remove('pickable'));
  tray.resolve(t);
}

function chooseBucket(team, id) {
  const p = POWERUPS[id];
  const hints = { clingy: 'Pick the bucket to cling to', landlord: 'Pick a bucket to own', bouncer: 'Pick a bucket to guard', calledit: 'Call your bucket' };
  showTray(team, p.name, hints[id] || 'Pick a bucket');
  $('#cards').hidden = true;
  $('#targets').hidden = true;
  setTrayButtons('Back', false, false);
  tray = { mode: 'bucket', team };
  return board.pickBucket(team.color);
}

function trayBack() {
  if (!tray) return;
  sfx.play('click');
  if (tray.mode === 'cards') tray.resolve(null);
  else if (tray.mode === 'teams') {
    game.teams.forEach((_, i) => teamRow(i)?.classList.remove('pickable'));
    tray.resolve(BACK);
  } else if (tray.mode === 'bucket') board.cancelPick();
}

async function offer(team, ids) {
  for (;;) {
    const id = await chooseCard(team, ids);
    if (!id) {
      await hideTray();
      return null;
    }
    const p = POWERUPS[id];
    if (p.needs === 'team') {
      const target = await chooseTeam(team, id);
      if (target === BACK) continue;
      await hideTray();
      return { id, target };
    }
    if (p.needs === 'bucket') {
      const bucket = await chooseBucket(team, id);
      if (bucket < 0) continue;
      await hideTray();
      return { id, bucket };
    }
    await hideTray();
    return { id };
  }
}

function glassLeft() {
  return board.buckets.filter(b => b.lid && b.lid.kind === 'glass').length;
}

async function powerOffer(team) {
  const i = game.teams.indexOf(team);
  if (game.silentBy != null && game.silentBy !== team.id) {
    if (team.stars || team.bonus.length) await toast('Silent Night: no power-ups');
    return null;
  }
  if (!team.stars && !team.bonus.length) {
    team.dry = (team.dry || 0) + 1;
    if (team.dry < 2) return null;
    team.stars = 2;
    renderMeta(i);
    flashRow(i, 'starbump');
    sfx.play('star');
    await toast('Lucky star: a free power-up', 1300);
  }
  team.dry = 0;
  const count = Math.min(team.stars, 4);
  const bonus = team.bonus.splice(0);
  team.stars = 0;
  renderMeta(i);
  const drawn = drawOffer(count, { teams: game.teams, team, mode: setup.theme, glass: glassLeft(), off: setup.puOff || [], recent: game.recentPU }, game.rng);
  game.recentPU.push(...drawn);
  if (game.recentPU.length > 16) game.recentPU.splice(0, game.recentPU.length - 16);
  const ids = [...bonus, ...drawn];
  if (!ids.length) return null;
  return offer(team, ids);
}

function starCount(n) {
  return Math.max(1, Math.min(n - 1, Math.round(n * 0.5 + game.rng() - 0.5)));
}

function addMark(kind, bucket, team) {
  game.marks = game.marks.filter(m => m.kind !== kind || m.bucket !== bucket);
  game.marks.push({ kind, bucket, team, n: board.buckets.length });
  if (kind === 'flag') board.setFlag(bucket, team.color);
  else board.setBouncer(bucket, team.id, team.color);
}

function markOwner(kind, bucket) {
  const m = game.marks.find(x => x.kind === kind && x.bucket === bucket);
  return m ? m.team : null;
}

function clearMarks(team) {
  for (const m of game.marks) if (m.team === team) board.clearMark(m.kind, m.bucket);
  game.marks = game.marks.filter(m => m.team !== team);
}

function restoreMarks() {
  const n = board.buckets.length;
  const seen = new Set();
  game.marks = game.marks.filter(m => {
    const i = Math.min(n - 1, Math.floor(((m.bucket + 0.5) * n) / m.n));
    if (seen.has(m.kind + i)) return false;
    seen.add(m.kind + i);
    m.bucket = i;
    m.n = n;
    if (m.kind === 'flag') board.setFlag(i, m.team.color);
    else board.setBouncer(i, m.team.id, m.team.color, true);
    return true;
  });
}

async function attack(team, target, id) {
  const ti = game.teams.indexOf(target);
  if (target.fx.bubble) {
    target.fx.bubble = false;
    renderMeta(ti);
    flashRow(ti, 'pop');
    sfx.play('pop');
    await toast(`${target.name}'s Bubble Wrap blocked it`);
    return false;
  }
  flashRow(ti, 'shake');
  sfx.play('attack');
  return true;
}

async function applyPower(team, pick, plan) {
  if (!pick) return;
  const { id, target, bucket } = pick;
  const p = POWERUPS[id];
  const ti = target ? game.teams.indexOf(target) : -1;
  toast(p.name, 1100);
  switch (id) {
    case 'chonk':
    case 'bonk':
    case 'tesla':
    case 'steer':
    case 'popoff':
    case 'chimney':
    case 'snowball':
    case 'unboxing':
    case 'bruno':
    case 'blackhole':
    case 'rocket':
    case 'laser':
    case 'pinball':
    case 'portal':
    case 'upside':
    case 'sleigh':
    case 'lights':
    case 'cane':
    case 'tree':
    case 'frost':
    case 'snowman':
      plan.mods[id] = true;
      break;
    case 'twinsies':
      plan.zones = 2;
      break;
    case 'clingy':
      plan.mods.cling = bucket;
      board.setCall(bucket, team.color);
      break;
    case 'bet':
      plan.bet = true;
      break;
    case 'ai':
      plan.ai = true;
      break;
    case 'calledit':
      plan.called = bucket;
      board.setCall(bucket, team.color);
      break;
    case 'landlord':
      addMark('flag', bucket, team);
      sfx.play('power', { rate: 0.8 });
      break;
    case 'bouncer':
      addMark('bouncer', bucket, team);
      break;
    case 'bubble':
      team.fx.bubble = true;
      renderMeta(game.teams.indexOf(team));
      break;
    case 'silent':
      game.silentBy = team.id;
      renderAllMeta();
      break;
    case 'thanks':
    case 'smol':
    case 'snowed':
      await sleep(400);
      if (await attack(team, target, id)) {
        target.fx[id] = { by: team.id, color: team.color };
        renderMeta(ti);
        await toast(id === 'thanks' ? `${target.name}'s next drop is yours` : id === 'smol' ? `${target.name} goes smol` : `${target.name} is snowed in`);
      }
      break;
    case 'sharing': {
      const top = Math.max(...game.teams.map(t => t.score));
      const leader = game.teams.find(t => t.score === top);
      await sleep(400);
      if (leader && (await attack(team, leader, id))) {
        const others = game.teams.filter(t => t !== leader);
        const share = Math.floor(Math.round(leader.score * 0.2) / others.length);
        if (share > 0) await Promise.all(others.map((t, k) => sleep(k * 120).then(() => transfer(leader, t, share))));
      }
      break;
    }
    case 'santa': {
      const from = board.counterClient();
      await sleep(300);
      await Promise.all([gift(target, 10, from), sleep(150).then(() => gift(team, 25, from))]);
      break;
    }
    case 'mistletoe':
      plan.mistletoe = target;
      break;
    case 'copy':
      plan.copy = target;
      break;
    case 'sack': {
      const pool = shuffle(SACK_POOL.filter(id => !(setup.puOff || []).includes(id)), game.rng).slice(0, 2);
      await sleep(500);
      await toast(pool.map(x => POWERUPS[x].name).join(' + '), 1400);
      for (const x of pool) {
        if (x === 'twinsies') plan.zones = 2;
        else if (x === 'clingy') {
          const best = board.buckets.reduce((bi, b, i, a) => (b.value > a[bi].value ? i : bi), 0);
          plan.mods.cling = best;
          board.setCall(best, team.color);
        } else plan.mods[x] = true;
      }
      break;
    }
    case 'fireworks':
      plan.fireworks = true;
      break;
    case 'disco':
      plan.disco = true;
      break;
  }
}

function median(values) {
  const s = values.slice().sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)];
}

async function playTurn(team, i, r, alive) {
  setActive(i);
  clearMarks(team);
  if (game.silentBy === team.id) {
    game.silentBy = null;
    renderAllMeta();
  }
  const starBuckets = setup.powerups ? starCount(board.buckets.length) : 0;
  await board.turnIntro(team, r, starBuckets);
  if (!alive()) return;
  await board.waitTap();
  if (!alive()) return;
  if (setup.questions) {
    const q = nextQuestion();
    const ok = await ask(team, q, ++game.asked);
    if (!alive()) return;
    game.log.push({ round: r, team: team.name, color: team.color, q: q.q, a: answerText(q), ok });
    if (!ok) {
      await missed(team, i);
      return;
    }
  }
  await board.dismissTeamBall();
  if (!alive()) return;

  const plan = { mods: {}, zones: 1 };
  if (setup.powerups) {
    const pick = await powerOffer(team);
    if (!alive()) return;
    await applyPower(team, pick, plan);
    if (!alive()) return;
  }

  if (plan.copy) {
    const value = plan.copy.lastDrop;
    await board.showCounter(value, 'Copied');
    if (!alive()) return;
    team.lastDrop = value;
    await payOut([{ team, amount: value }]);
    return;
  }

  const fx = team.fx;
  if (fx.smol) {
    plan.mods.smol = true;
    plan.smol = true;
    fx.smol = null;
  }
  let thanksTo = null;
  if (fx.thanks) {
    thanksTo = game.teams.find(t => t.id === fx.thanks.by) || null;
    fx.thanks = null;
  }
  let snowed = false;
  if (fx.snowed) {
    fx.snowed = null;
    const best = board.buckets.map((b, k) => k).sort((a, b) => board.buckets[b].value - board.buckets[a].value).slice(0, 2);
    await board.snowIn(best);
    snowed = true;
  }
  renderMeta(i);
  if (plan.fireworks) await board.fireworks();
  if (plan.disco) {
    plan.discoIdx = shuffle(board.buckets.map((_, k) => k), game.rng).slice(0, Math.min(3, board.buckets.length));
    await board.discoBall(plan.discoIdx);
  }
  if (plan.mods.blackhole) await board.openHole(team);
  if (plan.mods.portal) await board.openPortals();
  if (plan.mods.pinball) await board.spawnBumpers(team);
  if (plan.mods.tree) await board.growTree();
  if (plan.mods.frost) await board.freezeBoard();
  if (plan.mods.lights) await board.hangLights();
  if (plan.mods.snowman) await board.buildSnowman(team);
  if (!alive()) return;

  const nz = board.grid.spec.zones;
  let preds = null;
  if (plan.ai) {
    plan.mods.seeds = Array.from({ length: nz }, () => (game.rng() * 2 ** 32) >>> 0);
    preds = board.predictions(plan.mods.seeds, { r: plan.mods.smol ? 8 : BALL_R, bonk: !!plan.mods.bonk, grow: !!plan.mods.snowball, cling: plan.mods.cling ?? null, owner: team.id });
    if (game.rng() < 0.2) {
      const z = Math.floor(game.rng() * nz);
      const fake = Math.floor(game.rng() * board.buckets.length);
      preds[z] = { bucket: fake, value: board.buckets[fake].value + Math.floor(game.rng() * 12) };
    }
  }
  const zones = await board.aim(team.color, { count: plan.mods.bruno ? 1 : plan.zones, preds });
  if (!alive()) return;
  const res = await board.drop(team, zones, plan.mods);
  if (!alive()) return;
  if (snowed) board.clearSnow();

  let bucketPts = 0;
  for (const rr of res.results) bucketPts += plan.discoIdx && plan.discoIdx.includes(rr.bucket) ? rr.value * 2 : rr.value;
  let total = res.pegPts + bucketPts;
  const tags = [];
  if (plan.disco && res.results.some(rr => plan.discoIdx.includes(rr.bucket))) tags.push('Disco ×2');
  if (plan.called != null) {
    if (res.results.some(rr => rr.bucket === plan.called)) {
      total *= 2;
      tags.push('Called it ×2');
    } else tags.push('Missed call');
  }
  if (plan.mods.snowball) {
    const b = res.results[0] && res.results[0].ball;
    const k = b ? Math.round((b.r / b.r0) * 10) / 10 : 1;
    if (k > 1) {
      total = Math.round(total * k);
      tags.push(`Snowball ×${k}`);
    }
  }
  if (plan.bet && res.results[0]) {
    const mid = median(board.buckets.map(b => b.value));
    if (res.results[0].value > mid) {
      total = Math.round(total * 1.8);
      tags.push('Bet ×1.8');
    } else {
      total = res.pegPts;
      tags.push('Bet lost');
    }
  }
  if (plan.mods.unboxing && res.results[0]) {
    const roll = game.rng();
    const idx = res.results[0].bucket;
    let label = 'Socks';
    if (roll < 0.03 && !game.brunoUsed && !(setup.puOff || []).includes('bruno')) {
      game.brunoUsed = true;
      team.bonus.push('bruno');
      label = 'MR. BRUNO!';
    } else if (roll < 0.33) {
      total = Math.round(total * 1.5);
      label = '×1.5';
      tags.push('Gift ×1.5');
    } else if (roll < 0.58) {
      team.stars += 2;
      label = '+2 stars';
    }
    await board.unbox(idx, label, team.color);
    renderMeta(i);
  }
  if (plan.mods.bruno) {
    total *= 2;
    tags.push('AirDrop ×2');
  }
  if (plan.smol) {
    total = Math.round(total * 0.5);
    tags.push('Smol ×0.5');
  }
  if (tags.length || total !== res.total) await board.setCounter(total, tags.join(' · '));
  if (!alive()) return;
  team.lastDrop = total;

  const pays = [];
  let mine = total;
  for (const rr of res.results) {
    const owner = markOwner('flag', rr.bucket);
    if (owner && owner !== team) {
      const rent = Math.min(mine, Math.round(rr.value * 0.5));
      if (rent > 0) {
        mine -= rent;
        pays.push({ team: owner, amount: rent });
        board.rentHit(rr.bucket, rent, owner.color);
      }
    }
  }
  const main = thanksTo || team;
  if (thanksTo) toast(`Thanks, bro! ${thanksTo.name} takes it`);
  else if (pays.length) toast(`${team.name} pays rent to ${pays[0].team.name}`);
  if (pays.length) await sleep(650);
  if (plan.mistletoe) pays.unshift({ team: main, amount: mine + 10 }, { team: plan.mistletoe, amount: mine + 10 });
  else pays.unshift({ team: main, amount: mine });
  await payOut(pays);
  if (!alive()) return;
  if (setup.powerups) await flyStars(team, res.results);
}

async function startGame() {
  const run = ++game.run;
  const alive = () => run === game.run;
  sfx.play('click');
  sfx.setMusic(setup.theme);
  game.teams = setup.teams.map((t, i) => ({ id: i, name: t.name.trim() || `Team ${i + 1}`, color: TEAM_COLORS[t.color], score: 0, stars: 0, dry: 0, lastDrop: 0, fx: {}, bonus: [] }));
  game.rounds = setup.rounds;
  game.log = [];
  game.source = deckQuestions(setup.deck);
  if (!game.source.length) game.source = DECK.slice();
  game.deck = shuffle(game.source.slice());
  game.deckPos = 0;
  game.asked = 0;
  game.paused = false;
  game.brunoUsed = false;
  game.recentPU = [];
  game.silentBy = null;
  game.marks = [];
  game.rng = mulberry32((Math.random() * 2 ** 32) >>> 0);
  qs = null;
  await hideTray();
  $('#end').hidden = true;
  $('#menu').hidden = true;
  $('#qcard').hidden = true;
  $('#board').classList.remove('dim');
  $('#review').hidden = true;
  party.clear();
  board.stopAttract();
  board.reset();
  renderTeams();
  setActive(-1);
  updateRound(1);
  await showScreen('game');
  if (!alive()) return;
  await sleep(150);
  await playRounds(1, alive);
}

async function playRounds(from, alive) {
  for (let r = from; r <= game.rounds; r++) {
    game.round = r;
    updateRound(r);
    setActive(-1);
    await board.roundIntro(r);
    if (!alive()) return;
    restoreMarks();
    if (r === game.rounds && game.rounds >= 2 && setup.powerups && setup.theme !== 'xmas' && game.teams.length >= 2 && !game.brunoUsed && !(setup.puOff || []).includes('bruno')) {
      const low = Math.min(...game.teams.map(t => t.score));
      const last = game.teams.filter(t => t.score === low).pop();
      game.brunoUsed = true;
      last.bonus.push('bruno');
      renderMeta(game.teams.indexOf(last));
      flashRow(game.teams.indexOf(last), 'starbump');
      sfx.play('power');
      await toast(`Mr. Bruno visits ${last.name}`, 1800);
      if (!alive()) return;
    }
    for (let i = 0; i < game.teams.length; i++) {
      await playTurn(game.teams[i], i, r, alive);
      if (!alive()) return;
    }
  }
  setActive(-1);
  await sleep(400);
  if (!alive()) return;
  showEnd();
}

let moreRounds = 3;

async function continueGame() {
  const end = $('#end');
  if (end.hidden || end.classList.contains('closing')) return;
  const run = ++game.run;
  const alive = () => run === game.run;
  sfx.play('click');
  const from = game.rounds + 1;
  game.rounds += moreRounds;
  end.classList.add('closing');
  await sleep(210);
  end.classList.toggle('closing', false);
  end.hidden = true;
  party.clear();
  if (!alive()) return;
  updateRound(from);
  await sleep(150);
  if (!alive()) return;
  await playRounds(from, alive);
}

function showEnd() {
  const ranked = game.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top.score;
  $('#end-title').textContent = ranked.length === 1 ? `${top.score} points!` : tie ? "It's a tie!" : `${top.name} wins!`;
  const ol = $('#ranking');
  ol.innerHTML = '';
  ol.hidden = false;
  let place = 0;
  ranked.forEach((t, k) => {
    if (k === 0 || t.score !== ranked[k - 1].score) place = k + 1;
    const li = document.createElement('li');
    li.className = 'rank' + (place === 1 ? ' first' : '');
    li.style.setProperty('--c', t.color);
    li.style.animationDelay = `${0.25 + k * 0.08}s`;
    li.innerHTML = '<b class="place"></b><span class="dot"></span><span class="name"></span><span class="score"></span>';
    li.querySelector('.place').textContent = place;
    li.querySelector('.name').textContent = t.name;
    li.querySelector('.score').textContent = t.score;
    if (ranked.length > 1 && t.score === ranked[ranked.length - 1].score && t.score < top.score) {
      li.classList.add('last');
      const tag = document.createElement('em');
      tag.className = 'tag';
      tag.textContent = 'took the L';
      li.querySelector('.score').before(tag);
    }
    ol.append(li);
  });
  $('#more-count').textContent = moreRounds;
  const rv = $('#review-list');
  rv.innerHTML = '';
  for (const e of game.log) {
    const li = document.createElement('li');
    li.className = e.ok ? 'ok' : 'miss';
    li.style.setProperty('--c', e.color);
    li.innerHTML = '<span class="dot"></span><div><p class="rq"></p><p class="ra"></p></div><i></i>';
    li.querySelector('.rq').textContent = e.q;
    li.querySelector('.ra').textContent = e.a;
    li.querySelector('i').textContent = e.ok ? '✓' : '✗';
    rv.append(li);
  }
  $('#e-review').hidden = game.log.length === 0;
  $('#review').hidden = true;
  $('#e-review').textContent = 'Review';
  $('#end').hidden = false;
  party.fire([top.color, ...THEMES[setup.theme].fxColors]);
  sfx.play('win');
}

function openMenu() {
  if (menuBusy || document.body.dataset.screen !== 'game' || !$('#end').hidden || !$('#menu').hidden) return;
  game.paused = true;
  board.pause();
  $('#menu').hidden = false;
  sfx.play('click');
  setTimeout(() => $('#m-resume').focus({ preventScroll: true }), 30);
}

async function closeMenu(instant = false) {
  const m = $('#menu');
  if (m.hidden || menuBusy) return;
  if (!instant) {
    menuBusy = true;
    sfx.play('click');
    m.classList.add('closing');
    await sleep(210);
    m.classList.remove('closing');
    menuBusy = false;
  }
  m.hidden = true;
  game.paused = false;
  board.resume();
}

async function quitToTitle() {
  game.run++;
  sfx.setMusic(null);
  qs = null;
  game.paused = false;
  await closeMenu(true);
  await hideTray();
  $('#end').hidden = true;
  $('#qcard').hidden = true;
  $('#board').classList.remove('dim');
  $('#toast').hidden = true;
  party.clear();
  board.reset();
  setActive(-1);
  await showScreen('title');
  board.startAttract();
}

function bindGame() {
  $('#b-check').addEventListener('click', () => reveal());
  $('#b-oops').addEventListener('click', () => answer(false));
  $('#b-okay').addEventListener('click', () => answer(true));
  $('#b-menu').addEventListener('click', openMenu);
  $('#m-resume').addEventListener('click', () => closeMenu());
  $('#m-restart').addEventListener('click', async () => {
    await closeMenu(true);
    startGame();
  });
  $('#m-quit').addEventListener('click', () => {
    sfx.play('click');
    quitToTitle();
  });
  $('#menu').addEventListener('click', e => {
    if (e.target.id === 'menu') closeMenu();
  });
  $('#t-use').addEventListener('click', useCard);
  $('#t-skip').addEventListener('click', trayBack);
  $('#e-again').addEventListener('click', () => startGame());
  $('#e-more').addEventListener('click', continueGame);
  $$('#more-step button').forEach(b =>
    b.addEventListener('click', () => {
      const n = moreRounds + Number(b.dataset.d);
      if (n < 1 || n > 10) return;
      sfx.play('tick', { vol: 0.5 });
      moreRounds = n;
      $('#more-count').textContent = n;
    }),
  );
  $('#e-menu').addEventListener('click', () => {
    sfx.play('click');
    quitToTitle();
  });
  $('#e-review').addEventListener('click', () => {
    const rv = $('#review');
    rv.hidden = !rv.hidden;
    $('#e-review').textContent = rv.hidden ? 'Review' : 'Scores';
    $('#ranking').hidden = !rv.hidden;
    sfx.play('click');
  });
  $('#b-sound').addEventListener('click', () => {
    sfx.setMuted(!sfx.muted);
    updateSoundBtn();
    sfx.play('click');
  });

  addEventListener('keydown', e => {
    const tag = e.target.tagName;
    if (e.key === 'Escape') {
      if (e.repeat) return;
      if (!$('#menu').hidden) closeMenu();
      else openMenu();
      return;
    }
    if (tag === 'INPUT') {
      if (e.key === 'Enter' && qs && !qs.revealed && !e.repeat) {
        e.preventDefault();
        reveal();
      }
      return;
    }
    if (game.paused || document.body.dataset.screen !== 'game' || !$('#end').hidden) return;
    const enter = e.key === 'Enter' || e.key === ' ';
    if (enter && e.repeat) return;
    const native = tag === 'BUTTON' && enter;
    const digit = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
    const back = e.key === 'x' || e.key === 'X' || e.key === 'Backspace' || e.key === 'Delete';
    if (qs) {
      if (native) return;
      if (!qs.revealed) {
        if (qs.type === 'tf' && /^[tf12]$/i.test(e.key)) choose(/^[t1]$/i.test(e.key) ? 0 : 1);
        else if (qs.type === 'choice' && digit >= 0 && digit < qs.q.options.length) choose(digit);
        else if (enter) {
          e.preventDefault();
          reveal();
        }
      } else if (enter) {
        e.preventDefault();
        answer(true);
      } else if (back) answer(false);
      return;
    }
    if (tray && tray.mode === 'cards') {
      if (native) return;
      if (digit >= 0) selectCard(digit);
      else if (enter) {
        e.preventDefault();
        if (tray.sel < 0) selectCard(0);
        else useCard();
      } else if (back) trayBack();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') selectCard(Math.min(tray.ids.length - 1, tray.sel + 1));
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') selectCard(Math.max(0, tray.sel - 1));
      return;
    }
    if (tray && tray.mode === 'teams') {
      if (native) return;
      if (digit >= 0 && digit < tray.list.length) pickTarget(tray.list[digit]);
      else if (back) trayBack();
      return;
    }
    if (board.tap) {
      if (enter && !native) {
        e.preventDefault();
        board.doTap();
      }
      return;
    }
    if (board.tapAction) {
      if (enter && !native) {
        e.preventDefault();
        board.tapAct();
      }
      return;
    }
    if (board.sling) {
      if (enter && !native) {
        e.preventDefault();
        board.releaseSling(true);
      }
      return;
    }
    if (board.aiming) {
      if (tray && tray.mode === 'bucket' && back) {
        trayBack();
        return;
      }
      if (digit >= 0) {
        board.setHover(digit);
        board.choose(digit);
      } else if (e.key === 'ArrowLeft') board.moveHover(-1);
      else if (e.key === 'ArrowRight') board.moveHover(1);
      else if (enter && !native) {
        e.preventDefault();
        const hover = board.pick ? board.pick.hover : board.zones.hover;
        if (hover < 0) board.moveHover(0);
        else board.choose(hover);
      }
    }
  });
}

function updateSoundBtn() {
  $('#b-sound').classList.toggle('muted', sfx.muted);
  $('#b-sound').setAttribute('aria-pressed', String(!sfx.muted));
}

const HOME = new URL('./', location.href);
HOME.search = '';
HOME.hash = '';
const EDITOR_URL = new URL('editor', HOME);
const atEditor = () => /\/editor(\.html)?$/.test(location.pathname) || new URLSearchParams(location.search).has('editor');

function enterEditor(push) {
  board.stopAttract();
  if (push) history.pushState({ ed: 1 }, '', EDITOR_URL);
  openEditor();
}

async function closeEditor(fromHistory) {
  if (fromHistory !== true) {
    if (history.state?.ed === 1) {
      history.back();
      return;
    }
    history.replaceState(null, '', HOME);
  }
  renderDeckSelect();
  await showScreen('title');
  board.startAttract();
}

addEventListener('popstate', () => {
  const screen = document.body.dataset.screen;
  if (atEditor() && screen === 'title') enterEditor(false);
  else if (!atEditor() && screen === 'editor') {
    leaveEditor();
    closeEditor(true);
  }
});

async function init() {
  const direct = atEditor();
  if (direct) {
    history.replaceState({ ed: 0 }, '', EDITOR_URL);
    document.body.dataset.screen = 'editor';
  }
  bindSetup();
  bindGame();
  renderTeamList();
  renderSetup();
  renderDeckSelect();
  initEditor({ setup, saveSetup, sfx, show: name => showScreen(name), onClose: closeEditor, onDecks: renderDeckSelect });
  applyTheme(setup.theme);
  await Promise.all([document.fonts.load('800 40px "Grandstander"'), document.fonts.load('900 40px "Grandstander"', 'ąćęłńóśźż'), document.fonts.load('700 20px "Nunito"'), document.fonts.load('800 20px "Nunito"', 'ąćęłńóśźż')]).catch(() => {});
  board.sprites.clear();
  board.paintStatic();
  new ResizeObserver(() => fitBoard()).observe($('#app'));
  mobileMq.addEventListener('change', fitBoard);
  fitBoard();
  if (direct) openEditor();
  else board.startAttract();
  document.body.classList.add('ready');
  sfx.load().then(() => {
    if (!sfx.available) return;
    $('#b-sound').hidden = false;
    updateSoundBtn();
  });
}

init();
