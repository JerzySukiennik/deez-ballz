// Deez Ballz: app shell (setup screen, turn flow, questions, scoreboard, menus).
import { Board } from './board.js';
import { THEMES, TEAM_COLORS } from './themes.js';
import { PageFx, Party } from './fx.js';
import { Sfx } from './audio.js';
import { DECK } from './deck.js';
import { shuffle, sleep, mulberry32 } from './util.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const NAMES = ['Pumas', 'Rockets', 'Sharks', 'Tacos', 'Comets', 'Yetis'];
const KEY = 'deezballz.setup.v1';
const META = { classic: '#17C2A4', xmas: '#13284B', newyear: '#0E0C2A' };

const sfx = new Sfx();
const board = new Board($('#board'), { sound: (n, o) => sfx.board(n, o) });
const pageFx = new PageFx($('#fx-bg'));
const party = new Party($('#fx-top'));

const setup = loadSetup();
const game = { run: 0, teams: [], round: 0, rounds: 8, deck: [], deckPos: 0, log: [], paused: false, active: -1 };
let qs = null;
let toastTimer = 0;

function loadSetup() {
  const d = { theme: 'classic', rounds: 8, questions: true, timer: 0, teams: [{ name: 'Pumas', color: 0 }, { name: 'Rockets', color: 1 }] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.teams) && s.teams.length) return { ...d, ...s };
  } catch {
    return d;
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
  $$('#theme-seg button, #menu-theme button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.theme === id)));
  saveSetup();
}

function renderSetup() {
  $('#team-count').textContent = setup.teams.length;
  $('#round-count').textContent = setup.rounds;
  $('#q-toggle').setAttribute('aria-checked', String(setup.questions));
  $('#timer-field').classList.toggle('off', !setup.questions);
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
  $('#q-toggle').addEventListener('click', () => {
    setup.questions = !setup.questions;
    sfx.play('tick', { vol: 0.5 });
    renderSetup();
    saveSetup();
  });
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
  const h = $('#holder');
  const w = h.clientWidth;
  const hh = h.clientHeight;
  const visible = w > 60 && hh > 60;
  board.setHidden(!visible);
  if (visible) board.resize(w, hh);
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

function renderTeams() {
  const ol = $('#teams');
  ol.innerHTML = '';
  game.teams.forEach(t => {
    const li = document.createElement('li');
    li.className = 'team';
    li.style.setProperty('--c', t.color);
    li.innerHTML = '<span class="dot"></span><span class="name"></span><span class="score">0</span>';
    li.querySelector('.name').textContent = t.name;
    ol.append(li);
  });
}

function setActive(i) {
  game.active = i;
  $$('#teams .team').forEach((li, k) => li.classList.toggle('active', k === i));
  const li = $('#teams').children[i];
  if (li && matchMedia('(max-width: 820px)').matches) li.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

function updateRound(r) {
  $('#round-now').textContent = r;
  $('#round-max').textContent = game.rounds;
  const p = $('#round-pill');
  p.classList.remove('bump');
  void p.offsetWidth;
  p.classList.add('bump');
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 1500);
}

function nextQuestion() {
  if (game.deckPos >= game.deck.length) {
    game.deck = shuffle(DECK.slice());
    game.deckPos = 0;
  }
  return game.deck[game.deckPos++];
}

function setQButtons(revealed) {
  $('#b-check').hidden = revealed;
  $('#b-oops').hidden = !revealed;
  $('#b-okay').hidden = !revealed;
}

function ask(team, q, number) {
  const card = $('#qcard');
  $('#q-ball').style.setProperty('--c', team.color);
  $('#q-team').textContent = team.name;
  $('#q-num').textContent = `Question ${number}`;
  $('#q-text').textContent = q.q;
  $('#q-answer-text').textContent = q.a;
  $('#q-answer').classList.remove('revealed');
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
    qs = { revealed: false, resolve, left: setup.timer, total: setup.timer, last: performance.now() };
    if (setup.timer > 0) {
      timer.firstElementChild.style.transform = 'scaleX(1)';
      requestAnimationFrame(tickTimer);
    }
    setTimeout(() => {
      if (qs && !qs.revealed) $('#b-check').focus({ preventScroll: true });
    }, 60);
  });
}

function tickTimer(now) {
  if (!qs || qs.revealed || !qs.total) return;
  const dt = (now - qs.last) / 1000;
  qs.last = now;
  if (!game.paused) qs.left -= dt;
  const k = Math.max(0, qs.left / qs.total);
  const bar = $('#q-timer').firstElementChild;
  bar.style.transform = `scaleX(${k})`;
  $('#q-timer').classList.toggle('low', k < 0.25);
  if (qs.left <= 0) {
    reveal();
    return;
  }
  requestAnimationFrame(tickTimer);
}

function reveal() {
  if (!qs || qs.revealed) return;
  qs.revealed = true;
  $('#q-answer').classList.add('revealed');
  setQButtons(true);
  sfx.play('reveal');
  setTimeout(() => $('#b-okay').focus({ preventScroll: true }), 30);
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

async function missed(team, index) {
  const li = $('#teams').children[index];
  if (li) {
    li.classList.remove('shake');
    void li.offsetWidth;
    li.classList.add('shake');
  }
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

async function flyScore(index, total) {
  const team = game.teams[index];
  const li = $('#teams').children[index];
  const scoreEl = li.querySelector('.score');
  const from = board.counterClient();
  const to = scoreEl.getBoundingClientRect();
  const tx = to.left + to.width / 2;
  const ty = to.top + to.height / 2;
  const fly = document.createElement('div');
  fly.className = 'fly';
  fly.textContent = from.text;
  fly.style.left = from.x + 'px';
  fly.style.top = from.y + 'px';
  fly.style.fontSize = from.size + 'px';
  document.body.append(fly);
  board.hideCounter();
  const dx = tx - from.x;
  const dy = ty - from.y;
  const anim = fly.animate(
    [
      { transform: 'translate(-50%, -50%) scale(1)', offset: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.3}px), calc(-50% + ${dy * 0.3 - 70}px)) scale(1.2) rotate(-6deg)`, offset: 0.4 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.55)`, offset: 1 },
    ],
    { duration: 720, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' },
  );
  sfx.play('whoosh', { vol: 0.35, rate: 1.5 });
  await anim.finished.catch(() => {});
  fly.remove();
  const old = team.score;
  team.score += total;
  countUp(scoreEl, old, team.score);
  li.classList.remove('bump');
  void li.offsetWidth;
  li.classList.add('bump');
  sfx.play('score');
  await sleep(420);
}

async function startGame() {
  const run = ++game.run;
  const alive = () => run === game.run;
  sfx.play('click');
  game.teams = setup.teams.map((t, i) => ({ name: t.name.trim() || `Team ${i + 1}`, color: TEAM_COLORS[t.color], score: 0 }));
  game.rounds = setup.rounds;
  game.log = [];
  game.deck = shuffle(DECK.slice());
  game.deckPos = 0;
  game.paused = false;
  qs = null;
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
  let asked = 0;
  for (let r = 1; r <= game.rounds; r++) {
    game.round = r;
    updateRound(r);
    setActive(-1);
    await board.roundIntro(r);
    if (!alive()) return;
    for (let i = 0; i < game.teams.length; i++) {
      const team = game.teams[i];
      setActive(i);
      await board.turnIntro(team, r);
      if (!alive()) return;
      if (setup.questions) {
        const q = nextQuestion();
        const ok = await ask(team, q, ++asked);
        if (!alive()) return;
        game.log.push({ round: r, team: team.name, color: team.color, q: q.q, a: q.a, ok });
        if (!ok) {
          await missed(team, i);
          if (!alive()) return;
          continue;
        }
      }
      const zone = await board.aim(team.color);
      if (!alive()) return;
      const res = await board.drop(zone, team);
      if (!alive()) return;
      await flyScore(i, res.total);
      if (!alive()) return;
    }
  }
  setActive(-1);
  await sleep(400);
  if (!alive()) return;
  showEnd();
}

function showEnd() {
  const ranked = game.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top.score;
  $('#end-title').textContent = ranked.length === 1 ? `${top.score} points!` : tie ? "It's a tie!" : `${top.name} wins!`;
  const ol = $('#ranking');
  ol.innerHTML = '';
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
    ol.append(li);
  });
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
  if (document.body.dataset.screen !== 'game' || !$('#end').hidden || !$('#menu').hidden) return;
  game.paused = true;
  board.pause();
  $('#menu').hidden = false;
  sfx.play('click');
  setTimeout(() => $('#m-resume').focus({ preventScroll: true }), 30);
}

function closeMenu() {
  if ($('#menu').hidden) return;
  $('#menu').hidden = true;
  game.paused = false;
  board.resume();
  sfx.play('click');
}

async function quitToTitle() {
  game.run++;
  qs = null;
  game.paused = false;
  $('#menu').hidden = true;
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
  $('#b-check').addEventListener('click', reveal);
  $('#b-oops').addEventListener('click', () => answer(false));
  $('#b-okay').addEventListener('click', () => answer(true));
  $('#b-menu').addEventListener('click', openMenu);
  $('#m-resume').addEventListener('click', closeMenu);
  $('#m-restart').addEventListener('click', () => {
    $('#menu').hidden = true;
    board.resume();
    startGame();
  });
  $('#m-quit').addEventListener('click', () => {
    sfx.play('click');
    quitToTitle();
  });
  $('#menu').addEventListener('click', e => {
    if (e.target.id === 'menu') closeMenu();
  });
  $('#e-again').addEventListener('click', () => startGame());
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
    if (tag === 'INPUT') return;
    if (e.key === 'Escape') {
      if (!$('#menu').hidden) closeMenu();
      else openMenu();
      return;
    }
    if (game.paused || document.body.dataset.screen !== 'game') return;
    const native = tag === 'BUTTON' && (e.key === 'Enter' || e.key === ' ');
    if (qs) {
      if (native) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (qs.revealed) answer(true);
        else reveal();
      } else if (qs.revealed && (e.key === 'x' || e.key === 'X' || e.key === 'Backspace' || e.key === 'Delete')) {
        answer(false);
      }
      return;
    }
    if (board.aiming) {
      if (/^[1-9]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        board.setHover(i);
        board.pick(i);
      } else if (e.key === 'ArrowLeft') board.moveHover(-1);
      else if (e.key === 'ArrowRight') board.moveHover(1);
      else if ((e.key === 'Enter' || e.key === ' ') && !native) {
        e.preventDefault();
        if (board.zones.hover < 0) board.moveHover(0);
        else board.pick(board.zones.hover);
      }
    }
  });
}

function updateSoundBtn() {
  $('#b-sound').classList.toggle('muted', sfx.muted);
  $('#b-sound').setAttribute('aria-pressed', String(!sfx.muted));
}

async function init() {
  bindSetup();
  bindGame();
  renderTeamList();
  renderSetup();
  applyTheme(setup.theme);
  await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('600 20px Fredoka')]).catch(() => {});
  board.sprites.clear();
  board.paintStatic();
  new ResizeObserver(() => fitBoard()).observe($('#holder'));
  fitBoard();
  board.startAttract();
  document.body.classList.add('ready');
  sfx.load().then(() => {
    if (!sfx.available) return;
    $('#b-sound').hidden = false;
    updateSoundBtn();
  });
}

init();
