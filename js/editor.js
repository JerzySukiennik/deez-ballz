// Deez Ballz: deck and question editor (list on the left, question card on the right) and the power-up picker.
import { DEMO, BUILTIN, builtin, TYPES, MAX_OPTIONS, loadDecks, saveDecks, newId, typeOf, sanitize, problem, parseBulk, exportDeck, importDecks } from './decks.js';
import { POWERUPS, iconSvg } from './powerups.js';

const $ = (s, el = document) => el.querySelector(s);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  up: svg('<path d="M6 14l6-6 6 6"/>'),
  down: svg('<path d="M6 10l6 6 6-6"/>'),
  dup: svg('<rect x="8" y="8" width="11" height="11" rx="2.5"/><path d="M5 15.5V7a2 2 0 0 1 2-2h8.5"/>'),
  trash: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>'),
  import: svg('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>'),
  export: svg('<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19h14"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  bulk: svg('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
  image: svg('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 16l5-5 4 4 2.5-2.5 5.5 5.5"/><circle cx="15.5" cy="9.5" r="1.5"/>'),
  warn: svg('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 17h.01"/>'),
  play: svg('<path d="M8 5.5v13l10-6.5z"/>'),
  search: svg('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
};
const TYPE_INFO = {
  reveal: { name: 'Reveal', icon: svg('<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'), hint: 'The team answers out loud. The host reveals the answer and marks it right or wrong.' },
  text: { name: 'Type in', icon: svg('<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>'), hint: 'The team types the answer. Check marks it green or red, the host confirms.' },
  tf: { name: 'True / false', icon: svg('<path d="M3.5 12.5l3 3 5-6M14 9l6 6M20 9l-6 6"/>'), hint: 'Two big cards, true and false.' },
  choice: { name: 'Choice', icon: svg('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'), hint: '2 to 6 answer cards. A wrong pick turns red, the right one green.' },
};
const OPT_COLORS = ['#3fc1ff', '#ff9a3c', '#9b7bff', '#ff5fa2', '#7bdd52', '#ffd12e'];
const GIF_API = 'https://deez-ballz-gif.kalakasanyt.workers.dev';
const gifCache = new Map();
const PU_GROUPS = [
  ['Every mode', p => !p.mode && !p.legendary],
  ['Jingle Ballz only', p => p.mode === 'xmas'],
  ['Ballz Drop only', p => p.mode === 'newyear'],
  ['Legendary', p => p.legendary],
];

let ctx = null;
const st = { decks: [], cur: DEMO, sel: 0, tab: 'questions', saveT: 0, undo: null, delArm: 0 };

export function initEditor(opts) {
  ctx = opts;
  const root = $('#editor');
  $('#ed-back').innerHTML = `${I.back}<span>Back</span>`;
  $('#ed-back').addEventListener('click', close);
  root.querySelectorAll('#ed-tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#ed-deck').addEventListener('change', e => {
    ctx.sfx.play('tick', { vol: 0.5 });
    pickDeck(e.target.value);
  });
  $('#ed-name').addEventListener('input', e => {
    const d = deck();
    if (!d || d.demo) return;
    d.name = e.target.value.slice(0, 60);
    renderDeckSelect();
    save();
  });
  const act = (id, icon, label, fn) => {
    const b = $(id);
    b.innerHTML = `${icon}<span>${label}</span>`;
    b.title = label;
    b.addEventListener('click', fn);
  };
  act('#ed-new', I.plus, 'New', newDeck);
  act('#ed-dup', I.dup, 'Copy', dupDeck);
  act('#ed-imp', I.import, 'Import', () => $('#ed-file').click());
  act('#ed-exp', I.export, 'Export', exportCur);
  act('#ed-del', I.trash, 'Delete', delDeck);
  act('#ed-use', I.play, 'Use in game', useDeck);
  $('#ed-add').innerHTML = `${I.plus}<span>Question</span>`;
  $('#ed-add').addEventListener('click', () => addQuestion());
  $('#ed-bulk').innerHTML = `${I.bulk}<span>Bulk add</span>`;
  $('#ed-bulk').addEventListener('click', openBulk);
  $('#ed-file').addEventListener('change', importFile);
  $('#bulk-cancel').addEventListener('click', closeBulk);
  $('#bulk-add').addEventListener('click', applyBulk);
  $('#bulk-text').addEventListener('input', bulkPreview);
  $('#ed-undo').addEventListener('click', undo);
  addEventListener('keydown', e => {
    if (document.body.dataset.screen !== 'editor' || e.key !== 'Escape' || e.repeat) return;
    e.stopImmediatePropagation();
    if (!$('#bulk').hidden) closeBulk();
    else close();
  }, true);
}

export function openEditor() {
  st.decks = loadDecks();
  st.cur = ctx.setup.deck && (builtin(ctx.setup.deck) || st.decks.some(d => d.id === ctx.setup.deck)) ? ctx.setup.deck : st.decks[0]?.id || DEMO;
  st.sel = 0;
  st.undo = null;
  $('#ed-undo').hidden = true;
  setTab('questions', true);
  renderAll();
  ctx.show('editor');
  const root = $('#editor');
  root.classList.remove('enter');
  void root.offsetWidth;
  root.classList.add('enter');
}

export function leaveEditor() {
  flush();
  $('#bulk').hidden = true;
}

function close() {
  flush();
  ctx.sfx.play('click');
  ctx.onClose();
}

function deck() {
  return builtin(st.cur) || st.decks.find(d => d.id === st.cur);
}

function save() {
  clearTimeout(st.saveT);
  const s = $('#ed-saved');
  s.textContent = 'Saving…';
  s.classList.add('on');
  st.saveT = setTimeout(flush, 350);
}

function flush() {
  if (!st.saveT) return;
  clearTimeout(st.saveT);
  st.saveT = 0;
  saveDecks(st.decks);
  const s = $('#ed-saved');
  s.textContent = 'Saved';
  setTimeout(() => s.classList.remove('on'), 1200);
  ctx.onDecks();
}

function setTab(tab, quiet) {
  st.tab = tab;
  if (!quiet) ctx.sfx.play('tick', { vol: 0.5 });
  document.querySelectorAll('#ed-tabs button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.tab === tab)));
  $('#ed-questions').hidden = tab !== 'questions';
  $('#ed-powerups').hidden = tab !== 'powerups';
  if (tab === 'powerups') renderPowerups();
}

function renderAll() {
  renderDeckSelect();
  renderDeckHead();
  renderList();
  renderCard();
}

function renderDeckSelect() {
  const sel = $('#ed-deck');
  sel.innerHTML = '';
  const list = [...BUILTIN, ...st.decks];
  const groups = [['Built-in', list.filter(d => d.demo)], ['Your decks', list.filter(d => !d.demo)]];
  for (const [label, items] of groups) {
    if (!items.length) continue;
    const g = document.createElement('optgroup');
    g.label = label;
    for (const d of items) {
      const o = document.createElement('option');
      o.value = d.id;
      o.textContent = `${d.name || 'Untitled deck'} (${d.questions.length})`;
      g.append(o);
    }
    sel.append(g);
  }
  sel.value = st.cur;
}

function renderDeckHead() {
  const d = deck();
  const name = $('#ed-name');
  name.value = d.name;
  name.disabled = !!d.demo;
  $('#ed-del').hidden = !!d.demo;
  const using = (ctx.setup.deck || DEMO) === d.id;
  const use = $('#ed-use');
  use.classList.toggle('on', using);
  use.querySelector('span').textContent = using ? 'In use' : 'Use in game';
  $('#ed-add').disabled = !!d.demo;
  $('#ed-bulk').disabled = !!d.demo;
}

function renderList() {
  const d = deck();
  const ol = $('#ed-qs');
  ol.innerHTML = '';
  $('#ed-exp').disabled = d.questions.length === 0;
  d.questions.forEach((q, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ed-row' + (i === st.sel ? ' sel' : '');
    const bad = !d.demo && problem(q);
    b.innerHTML = `<i>${i + 1}</i><span class="ed-ti">${TYPE_INFO[typeOf(q)].icon}</span><span class="ed-tx"></span>${q.gif ? `<span class="ed-flag">${I.image}</span>` : ''}${bad ? `<span class="ed-flag warn" title="${bad}">${I.warn}</span>` : ''}`;
    b.querySelector('.ed-tx').textContent = q.q.trim() || 'New question';
    b.querySelector('.ed-tx').classList.toggle('empty', !q.q.trim());
    b.addEventListener('click', () => {
      if (st.sel === i) return;
      st.sel = i;
      ctx.sfx.play('tick', { vol: 0.4 });
      markSel();
      renderCard();
    });
    li.append(b);
    ol.append(li);
  });
}

function markSel() {
  document.querySelectorAll('#ed-qs .ed-row').forEach((r, i) => r.classList.toggle('sel', i === st.sel));
  document.querySelectorAll('#ed-qs .ed-row')[st.sel]?.scrollIntoView({ block: 'nearest' });
}

function refreshRow(i) {
  const d = deck();
  const row = document.querySelectorAll('#ed-qs .ed-row')[i];
  const q = d.questions[i];
  if (!row || !q) return;
  const tx = row.querySelector('.ed-tx');
  tx.textContent = q.q.trim() || 'New question';
  tx.classList.toggle('empty', !q.q.trim());
  row.querySelector('.ed-ti').innerHTML = TYPE_INFO[typeOf(q)].icon;
  row.querySelectorAll('.ed-flag').forEach(f => f.remove());
  const bad = problem(q);
  if (q.gif) row.insertAdjacentHTML('beforeend', `<span class="ed-flag">${I.image}</span>`);
  if (bad) row.insertAdjacentHTML('beforeend', `<span class="ed-flag warn" title="${bad}">${I.warn}</span>`);
}

function field(label, el, extra = '', tag = 'label') {
  const w = document.createElement(tag);
  w.className = 'ed-field ' + extra;
  w.innerHTML = `<span class="label">${label}</span>`;
  w.append(el);
  return w;
}

function input(value, ph, onInput, type = 'text') {
  const el = document.createElement('input');
  el.type = type;
  el.value = value;
  el.placeholder = ph;
  el.spellcheck = type === 'text';
  el.addEventListener('input', () => onInput(el.value));
  return el;
}

function renderCard() {
  const d = deck();
  const card = $('#ed-card');
  card.innerHTML = '';
  card.classList.remove('in');
  void card.offsetWidth;
  card.classList.add('in');
  if (d.demo) {
    const note = document.createElement('div');
    note.className = 'ed-note';
    note.innerHTML = `<p><b>Built-in decks are read-only.</b> Copy this one to change the questions, or start a new deck.</p>`;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-sm';
    b.innerHTML = `${I.dup}<span>Copy deck</span>`;
    b.addEventListener('click', dupDeck);
    note.append(b);
    card.append(note);
  }
  const q = d.questions[st.sel];
  if (!q) {
    const empty = document.createElement('div');
    empty.className = 'ed-empty';
    empty.innerHTML = `<div class="ed-empty-art">${TYPE_INFO.choice.icon}</div><h3>No questions yet</h3><p>Add them one by one or paste a whole list at once.</p>`;
    const row = document.createElement('div');
    row.className = 'ed-empty-btns';
    const a = document.createElement('button');
    a.type = 'button';
    a.className = 'btn';
    a.innerHTML = `${I.plus}<span>Add question</span>`;
    a.addEventListener('click', () => addQuestion());
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-ghost';
    b.innerHTML = `${I.bulk}<span>Bulk add</span>`;
    b.addEventListener('click', openBulk);
    row.append(a, b);
    empty.append(row);
    card.append(empty);
    return;
  }
  const ro = !!d.demo;
  const t = typeOf(q);
  const change = () => {
    refreshRow(st.sel);
    updateProblem();
    save();
  };

  const head = document.createElement('header');
  head.className = 'ed-card-head';
  head.innerHTML = `<b>Question ${st.sel + 1}</b><span>of ${d.questions.length}</span>`;
  if (!ro) {
    const acts = document.createElement('div');
    acts.className = 'ed-acts';
    const mk = (icon, label, fn, dis) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-sm btn-ghost btn-icon';
      b.innerHTML = icon;
      b.title = label;
      b.setAttribute('aria-label', label);
      b.disabled = !!dis;
      b.addEventListener('click', fn);
      acts.append(b);
    };
    mk(I.up, 'Move up', () => move(-1), st.sel === 0);
    mk(I.down, 'Move down', () => move(1), st.sel === d.questions.length - 1);
    mk(I.dup, 'Duplicate', dupQuestion);
    mk(I.trash, 'Delete', delQuestion);
    head.append(acts);
  }
  card.append(head);

  const seg = document.createElement('div');
  seg.className = 'seg ed-types';
  seg.setAttribute('role', 'radiogroup');
  for (const id of TYPES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === t));
    b.disabled = ro;
    b.innerHTML = `${TYPE_INFO[id].icon}<span>${TYPE_INFO[id].name}</span>`;
    b.addEventListener('click', () => {
      if (typeOf(q) === id) return;
      ctx.sfx.play('tick', { vol: 0.5 });
      setType(q, id);
      refreshRow(st.sel);
      save();
      renderCard();
    });
    seg.append(b);
  }
  card.append(seg);
  const hint = document.createElement('p');
  hint.className = 'ed-hint';
  hint.textContent = TYPE_INFO[t].hint;
  card.append(hint);

  const qt = document.createElement('textarea');
  qt.rows = 2;
  qt.value = q.q;
  qt.placeholder = t === 'tf' ? 'A spider has 8 legs.' : 'What is the capital of Japan?';
  qt.disabled = ro;
  qt.addEventListener('input', () => {
    q.q = qt.value.slice(0, 400);
    change();
  });
  card.append(field('Question', qt, 'big'));

  if (t === 'reveal' || t === 'text') {
    const a = input(q.a, t === 'text' ? 'Tokyo' : 'Jupiter', v => {
      q.a = v.slice(0, 200);
      change();
    });
    a.disabled = ro;
    card.append(field('Answer', a));
    if (t === 'text') {
      const alt = input((q.accept || []).join(', '), 'tokio, tōkyō', v => {
        q.accept = v.split(',').map(s => s.trim()).filter(Boolean);
        change();
      });
      alt.disabled = ro;
      card.append(field('Also accept <small>comma separated, letter case and accents never matter</small>', alt));
    }
  } else if (t === 'tf') {
    const row = document.createElement('div');
    row.className = 'ed-tf';
    for (const v of [true, false]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ed-tfb ' + (v ? 'yes' : 'no');
      b.setAttribute('aria-pressed', String(q.a === v));
      b.disabled = ro;
      b.innerHTML = `${v ? I.check : I.x}<span>${v ? 'True' : 'False'}</span>`;
      b.addEventListener('click', () => {
        q.a = v;
        ctx.sfx.play('tick', { vol: 0.5 });
        row.querySelectorAll('.ed-tfb').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        change();
      });
      row.append(b);
    }
    card.append(field('Correct answer', row));
  } else {
    const box = document.createElement('div');
    box.className = 'ed-opts';
    const draw = () => {
      box.innerHTML = '';
      q.options.forEach((o, i) => {
        const r = document.createElement('div');
        r.className = 'ed-opt' + (q.a === i ? ' right' : '');
        r.style.setProperty('--oc', OPT_COLORS[i % OPT_COLORS.length]);
        r.innerHTML = `<i>${i + 1}</i>`;
        const inp = input(o, `Answer ${i + 1}`, v => {
          q.options[i] = v.slice(0, 120);
          change();
        });
        inp.disabled = ro;
        const ok = document.createElement('button');
        ok.type = 'button';
        ok.className = 'ed-ok';
        ok.title = 'Correct answer';
        ok.setAttribute('aria-label', 'Mark as correct');
        ok.setAttribute('aria-pressed', String(q.a === i));
        ok.disabled = ro;
        ok.innerHTML = I.check;
        ok.addEventListener('click', () => {
          q.a = i;
          ctx.sfx.play('tick', { vol: 0.5 });
          draw();
          change();
        });
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'ed-rm';
        rm.title = 'Remove answer';
        rm.setAttribute('aria-label', 'Remove answer');
        rm.disabled = ro || q.options.length <= 2;
        rm.innerHTML = I.x;
        rm.addEventListener('click', () => {
          q.options.splice(i, 1);
          if (q.a === i) q.a = 0;
          else if (q.a > i) q.a--;
          draw();
          change();
        });
        r.append(inp, ok, rm);
        box.append(r);
      });
      if (!ro && q.options.length < MAX_OPTIONS) {
        const add = document.createElement('button');
        add.type = 'button';
        add.className = 'ed-opt-add';
        add.innerHTML = `${I.plus}<span>Answer</span>`;
        add.addEventListener('click', () => {
          q.options.push('');
          draw();
          change();
          box.querySelectorAll('.ed-opt input')[q.options.length - 1]?.focus();
        });
        box.append(add);
      }
    };
    draw();
    card.append(field('Answers <small>tap the tick on the right one</small>', box));
  }

  card.append(field('GIF <small>optional</small>', gifBox(q, ro, change), '', 'div'));

  const pr = document.createElement('p');
  pr.className = 'ed-problem';
  pr.id = 'ed-problem';
  card.append(pr);
  updateProblem();
}

function gifBox(q, ro, change) {
  const wrap = document.createElement('div');
  wrap.className = 'ed-gif';

  const form = document.createElement('form');
  form.className = 'ed-gif-search';
  const term = document.createElement('input');
  term.type = 'search';
  term.enterKeyHint = 'search';
  term.spellcheck = false;
  term.autocomplete = 'off';
  term.setAttribute('aria-label', 'Search GIPHY');
  term.disabled = ro;
  const hint = () => {
    const t = typeOf(q);
    const a = t === 'choice' ? q.options[q.a] : t === 'tf' ? '' : q.a;
    return String(a || '').trim().slice(0, 40);
  };
  const setHint = () => (term.placeholder = hint() ? `Search GIPHY, like "${hint()}"` : 'Search GIPHY');
  setHint();
  term.addEventListener('focus', setHint);
  const go = document.createElement('button');
  go.type = 'submit';
  go.className = 'btn btn-sm';
  go.innerHTML = `${I.search}<span>Search</span>`;
  go.disabled = ro;
  form.append(term, go);

  const res = document.createElement('div');
  res.className = 'ed-gif-res';
  res.hidden = true;
  const grid = document.createElement('div');
  grid.className = 'ed-gif-grid';
  const foot = document.createElement('div');
  foot.className = 'ed-gif-foot';
  const note = document.createElement('span');
  note.className = 'ed-gif-note';
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'btn btn-sm btn-ghost';
  more.innerHTML = `${I.plus}<span>More</span>`;
  more.hidden = true;
  const by = document.createElement('span');
  by.className = 'ed-gif-by';
  by.textContent = 'Powered by GIPHY';
  foot.append(note, more, by);
  res.append(grid, foot);

  const fig = document.createElement('figure');
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  const rm = document.createElement('button');
  rm.type = 'button';
  rm.className = 'ed-gif-rm';
  rm.title = 'Remove GIF';
  rm.setAttribute('aria-label', 'Remove GIF');
  rm.innerHTML = I.x;
  rm.hidden = ro;
  fig.append(img, rm);
  const show = () => {
    fig.hidden = !q.gif;
    if (q.gif && img.getAttribute('src') !== q.gif) img.src = q.gif;
  };
  img.addEventListener('error', () => (fig.hidden = true));
  img.addEventListener('load', () => (fig.hidden = !q.gif));

  const link = input(q.gif || '', 'or paste a GIF link', v => {
    const u = v.trim();
    if (/^https?:\/\//i.test(u)) q.gif = u.slice(0, 600);
    else delete q.gif;
    show();
    change();
  }, 'url');
  link.disabled = ro;

  const setGif = url => {
    if (url) q.gif = url;
    else delete q.gif;
    link.value = url || '';
    show();
    change();
  };
  rm.addEventListener('click', () => {
    ctx.sfx.play('click');
    setGif('');
    grid.querySelectorAll('.on').forEach(t => t.classList.remove('on'));
  });

  let cur = '';
  let next = 0;
  let busy = false;
  const search = async append => {
    const t = (term.value.trim() || hint()).replace(/\s+/g, ' ').slice(0, 60);
    if (!t || busy) return;
    if (!append) {
      if (t === cur && grid.children.length) {
        res.hidden = false;
        return;
      }
      cur = t;
      next = 0;
      term.value = t;
      grid.innerHTML = '';
    }
    busy = true;
    res.hidden = false;
    res.classList.add('busy');
    more.hidden = true;
    note.textContent = 'Searching…';
    try {
      const data = await gifSearch(cur, next);
      const start = grid.children.length;
      data.items.forEach((it, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ed-gif-tile' + (q.gif === it.url ? ' on' : '');
        b.title = it.title;
        b.style.setProperty('--d', `${(k * 0.018).toFixed(3)}s`);
        const im = document.createElement('img');
        im.alt = it.title;
        im.decoding = 'async';
        im.loading = start ? 'lazy' : 'eager';
        im.addEventListener('load', () => b.classList.add('ok'));
        im.addEventListener('error', () => b.remove());
        im.src = it.thumb;
        b.append(im);
        b.addEventListener('click', () => {
          ctx.sfx.play('pop', { vol: 0.6 });
          grid.querySelectorAll('.on').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          setGif(it.url);
          res.hidden = true;
        });
        grid.append(b);
      });
      next = data.next;
      more.hidden = next == null;
      note.textContent = grid.children.length ? '' : `Nothing found for "${cur}"`;
    } catch (e) {
      note.textContent = e.status === 429 ? 'Too many searches. Try again in a minute.' : 'GIF search is offline. Paste a link instead.';
    } finally {
      busy = false;
      res.classList.remove('busy');
    }
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    ctx.sfx.play('tick', { vol: 0.5 });
    search(false);
  });
  more.addEventListener('click', () => {
    ctx.sfx.play('tick', { vol: 0.5 });
    search(true);
  });

  show();
  wrap.append(form, res, fig, link);
  return wrap;
}

async function gifSearch(term, offset) {
  const key = `${term.toLowerCase()}|${offset}`;
  if (gifCache.has(key)) return gifCache.get(key);
  const r = await fetch(`${GIF_API}/search?q=${encodeURIComponent(term)}&offset=${offset}`);
  if (!r.ok) throw Object.assign(new Error('gif search'), { status: r.status });
  const data = await r.json();
  gifCache.set(key, data);
  return data;
}

function updateProblem() {
  const d = deck();
  const q = d.questions[st.sel];
  const el = $('#ed-problem');
  if (!el || !q) return;
  const bad = d.demo ? '' : problem(q);
  el.hidden = !bad;
  el.innerHTML = bad ? `${I.warn}<span>${bad}. Until then this question is skipped in the game.</span>` : '';
}

function setType(q, id) {
  const old = typeOf(q);
  if (id === 'reveal') delete q.type;
  else q.type = id;
  delete q.accept;
  if (id === 'tf') {
    q.a = true;
    delete q.options;
  } else if (id === 'choice') {
    const first = old === 'reveal' || old === 'text' ? String(q.a || '') : '';
    q.options = [first, '', ''];
    q.a = 0;
  } else {
    q.a = old === 'choice' ? String(q.options?.[q.a] || '') : old === 'tf' ? '' : String(q.a || '');
    delete q.options;
  }
}

function blank(type = 'reveal') {
  const q = { q: '', a: '' };
  if (type !== 'reveal') setType(q, type);
  return q;
}

function addQuestion() {
  const d = deck();
  if (!d || d.demo) return;
  ctx.sfx.play('pop', { vol: 0.6 });
  const cur = d.questions[st.sel];
  const at = d.questions.length ? st.sel + 1 : 0;
  d.questions.splice(at, 0, blank(cur ? typeOf(cur) : 'reveal'));
  st.sel = at;
  renderDeckSelect();
  renderList();
  renderCard();
  markSel();
  save();
  $('#ed-card textarea')?.focus();
}

function dupQuestion() {
  const d = deck();
  const q = d.questions[st.sel];
  if (!q) return;
  ctx.sfx.play('pop', { vol: 0.6 });
  d.questions.splice(st.sel + 1, 0, JSON.parse(JSON.stringify(q)));
  st.sel++;
  renderDeckSelect();
  renderList();
  renderCard();
  markSel();
  save();
}

function delQuestion() {
  const d = deck();
  const q = d.questions[st.sel];
  if (!q) return;
  ctx.sfx.play('click');
  st.undo = { deck: d.id, at: st.sel, q };
  d.questions.splice(st.sel, 1);
  st.sel = Math.max(0, Math.min(st.sel, d.questions.length - 1));
  renderDeckSelect();
  renderList();
  renderCard();
  save();
  const u = $('#ed-undo');
  u.hidden = false;
  u.classList.remove('in');
  void u.offsetWidth;
  u.classList.add('in');
  clearTimeout(st.undoT);
  st.undoT = setTimeout(() => (u.hidden = true), 5000);
}

function undo() {
  const u = st.undo;
  if (!u) return;
  const d = st.decks.find(x => x.id === u.deck);
  $('#ed-undo').hidden = true;
  st.undo = null;
  if (!d) return;
  ctx.sfx.play('pop', { vol: 0.6 });
  d.questions.splice(u.at, 0, u.q);
  st.cur = d.id;
  st.sel = u.at;
  renderAll();
  markSel();
  save();
}

function move(dir) {
  const d = deck();
  const j = st.sel + dir;
  if (j < 0 || j >= d.questions.length) return;
  ctx.sfx.play('tick', { vol: 0.5 });
  const [q] = d.questions.splice(st.sel, 1);
  d.questions.splice(j, 0, q);
  st.sel = j;
  renderList();
  renderCard();
  markSel();
  save();
}

function pickDeck(id) {
  flush();
  st.cur = id;
  st.sel = 0;
  renderAll();
}

function newDeck() {
  ctx.sfx.play('pop', { vol: 0.6 });
  const n = st.decks.length + 1;
  const d = { id: newId(), name: `My deck ${n}`, questions: [] };
  st.decks.push(d);
  st.cur = d.id;
  st.sel = 0;
  renderAll();
  save();
  const name = $('#ed-name');
  name.focus();
  name.select();
}

function dupDeck() {
  const src = deck();
  ctx.sfx.play('pop', { vol: 0.6 });
  const d = { id: newId(), name: `${src.name} copy`.slice(0, 60), questions: src.questions.map(q => sanitize(q)) };
  st.decks.push(d);
  st.cur = d.id;
  st.sel = 0;
  renderAll();
  save();
}

function delDeck() {
  const d = deck();
  if (!d || d.demo) return;
  const b = $('#ed-del');
  if (Date.now() - st.delArm > 2500) {
    st.delArm = Date.now();
    ctx.sfx.play('tick', { vol: 0.5 });
    b.classList.add('arm');
    b.querySelector('span').textContent = 'Sure?';
    setTimeout(() => {
      b.classList.remove('arm');
      b.querySelector('span').textContent = 'Delete';
    }, 2500);
    return;
  }
  st.delArm = 0;
  ctx.sfx.play('click');
  st.decks = st.decks.filter(x => x.id !== d.id);
  if (ctx.setup.deck === d.id) {
    ctx.setup.deck = DEMO;
    ctx.saveSetup();
  }
  st.cur = st.decks[0]?.id || DEMO;
  st.sel = 0;
  b.classList.remove('arm');
  b.querySelector('span').textContent = 'Delete';
  renderAll();
  save();
}

function useDeck() {
  const d = deck();
  ctx.sfx.play('click');
  ctx.setup.deck = d.id;
  ctx.saveSetup();
  renderDeckHead();
  ctx.onDecks();
}

function exportCur() {
  const d = deck();
  if (!d.questions.length) return;
  ctx.sfx.play('click');
  const blob = new Blob([exportDeck(d)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(d.name || 'deck').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'deck'}.deezballz.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importFile(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const added = importDecks(await f.text());
    if (!added.length) throw new Error('empty');
    st.decks.push(...added);
    st.cur = added[0].id;
    st.sel = 0;
    ctx.sfx.play('power', { vol: 0.6 });
    renderAll();
    save();
  } catch {
    ctx.sfx.play('wrong');
    const n = $('#ed-saved');
    n.textContent = 'Not a Deez Ballz deck';
    n.classList.add('on');
    setTimeout(() => n.classList.remove('on'), 2400);
  }
}

function openBulk() {
  const d = deck();
  if (!d || d.demo) return;
  ctx.sfx.play('click');
  $('#bulk').hidden = false;
  $('#bulk-text').value = '';
  bulkPreview();
  setTimeout(() => $('#bulk-text').focus(), 30);
}

function closeBulk() {
  const m = $('#bulk');
  if (m.hidden) return;
  ctx.sfx.play('click');
  m.classList.add('closing');
  setTimeout(() => {
    m.classList.remove('closing');
    m.hidden = true;
  }, 210);
}

function bulkPreview() {
  const qs = parseBulk($('#bulk-text').value);
  const n = { reveal: 0, text: 0, tf: 0, choice: 0 };
  for (const q of qs) n[typeOf(q)]++;
  const parts = TYPES.filter(t => n[t]).map(t => `${n[t]} ${TYPE_INFO[t].name.toLowerCase()}`);
  const bad = qs.filter(q => problem(q)).length;
  const fix = bad ? `. ${bad} still need${bad > 1 ? '' : 's'} an answer` : '';
  $('#bulk-count').textContent = qs.length ? `${qs.length} question${qs.length > 1 ? 's' : ''}: ${parts.join(', ')}${fix}` : 'Nothing to add yet';
  $('#bulk-add').disabled = qs.length === 0;
}

function applyBulk() {
  const d = deck();
  const qs = parseBulk($('#bulk-text').value);
  if (!d || d.demo || !qs.length) return;
  const at = d.questions.length;
  d.questions.push(...qs);
  st.sel = at;
  ctx.sfx.play('power', { vol: 0.6 });
  closeBulk();
  renderDeckSelect();
  renderList();
  renderCard();
  markSel();
  save();
}

function renderPowerups() {
  const root = $('#ed-powerups');
  const off = new Set(ctx.setup.puOff || []);
  root.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'ed-pu-head';
  head.innerHTML = `<p>Tap a card to take that power-up out of the game. Off cards never show up in offers or stars.</p>`;
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'btn btn-sm btn-ghost';
  all.innerHTML = `${I.check}<span>All on</span>`;
  all.disabled = off.size === 0;
  all.addEventListener('click', () => {
    ctx.setup.puOff = [];
    ctx.saveSetup();
    ctx.sfx.play('click');
    renderPowerups();
  });
  head.append(all);
  root.append(head);
  let k = 0;
  for (const [title, test] of PU_GROUPS) {
    const sec = document.createElement('section');
    sec.innerHTML = `<h3>${title}</h3>`;
    const grid = document.createElement('div');
    grid.className = 'ed-pu-grid';
    for (const p of Object.values(POWERUPS).filter(test)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ed-pu' + (p.legendary ? ' legendary' : '');
      b.style.setProperty('--d', `${(k++ * 0.018).toFixed(3)}s`);
      b.setAttribute('aria-pressed', String(!off.has(p.id)));
      b.innerHTML = `<span class="pc-ico">${iconSvg(p.id)}</span><span class="ed-pu-tx"><b></b><small></small></span><span class="toggle" aria-hidden="true"><i></i></span>`;
      b.querySelector('b').textContent = p.name;
      b.querySelector('small').textContent = p.desc;
      b.addEventListener('click', () => {
        const set = new Set(ctx.setup.puOff || []);
        if (set.has(p.id)) set.delete(p.id);
        else set.add(p.id);
        ctx.setup.puOff = [...set];
        ctx.saveSetup();
        ctx.sfx.play('tick', { vol: 0.5 });
        b.setAttribute('aria-pressed', String(!set.has(p.id)));
        all.disabled = set.size === 0;
      });
      grid.append(b);
    }
    sec.append(grid);
    root.append(sec);
  }
}
