// Deez Ballz: built-in and user question decks (localStorage), validation, bulk text parsing, import and export.
import { DECK } from './deck.js';
import { SPANISH } from './deck-spanish.js';

const KEY = 'deezballz.decks.v1';
export const DEMO = 'demo';
export const TYPES = ['reveal', 'text', 'tf', 'choice'];
export const MAX_OPTIONS = 6;
export const BUILTIN = [
  { id: DEMO, name: 'Demo deck', questions: DECK, demo: true },
  { id: 'es-familia', name: 'Hiszpański: familia, szkoła, hay/está', questions: SPANISH, demo: true },
];

export function builtin(id) {
  return BUILTIN.find(d => d.id === id) || null;
}

export function loadDecks() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.decks)) return s.decks.filter(d => d && d.id && Array.isArray(d.questions) && !builtin(d.id));
  } catch {
    return [];
  }
  return [];
}

export function saveDecks(decks) {
  localStorage.setItem(KEY, JSON.stringify({ v: 1, decks }));
}

export function newId() {
  return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function typeOf(q) {
  return TYPES.includes(q.type) ? q.type : 'reveal';
}

const str = v => (typeof v === 'string' ? v : v == null ? '' : String(v));

export function sanitize(q) {
  const t = typeOf(q || {});
  const out = { q: str(q.q).slice(0, 400) };
  if (t !== 'reveal') out.type = t;
  if (t === 'tf') out.a = q.a === true || q.a === 'true';
  else if (t === 'choice') {
    out.options = (Array.isArray(q.options) ? q.options : []).slice(0, MAX_OPTIONS).map(o => str(o).slice(0, 120));
    while (out.options.length < 2) out.options.push('');
    const a = Number(q.a);
    out.a = Number.isInteger(a) && a >= 0 && a < out.options.length ? a : 0;
  } else out.a = str(q.a).slice(0, 200);
  if (t === 'text' && Array.isArray(q.accept)) out.accept = q.accept.map(s => str(s).slice(0, 120)).filter(s => s.trim());
  const gif = str(q.gif).trim();
  if (/^https?:\/\//i.test(gif)) out.gif = gif.slice(0, 600);
  return out;
}

export function problem(q) {
  if (!str(q.q).trim()) return 'Write the question';
  const t = typeOf(q);
  if (t === 'choice') {
    const filled = q.options.filter(o => str(o).trim()).length;
    if (filled < 2) return 'Fill at least two answers';
    if (!str(q.options[q.a]).trim()) return 'Mark a filled answer as correct';
    return '';
  }
  if (t === 'tf') return '';
  if (!str(q.a).trim()) return 'Write the answer';
  return '';
}

function forGame(q) {
  const t = typeOf(q);
  const out = { ...q, q: str(q.q).trim() };
  if (t === 'choice') {
    const keep = q.options.map((o, i) => [str(o).trim(), i]).filter(([o]) => o);
    out.options = keep.map(([o]) => o);
    out.a = keep.findIndex(([, i]) => i === q.a);
  } else if (t !== 'tf') out.a = str(q.a).trim();
  return out;
}

export function deckList() {
  return [...BUILTIN, ...loadDecks()];
}

export function deckQuestions(id) {
  const b = builtin(id || DEMO);
  if (b) return b.questions.slice();
  const d = loadDecks().find(x => x.id === id);
  return d ? d.questions.filter(q => !problem(q)).map(forGame) : [];
}

export function parseBulk(text) {
  const out = [];
  for (const raw of str(text).split(/\r?\n/)) {
    const parts = raw.split('|').map(s => s.trim());
    const q = parts[0];
    if (!q) continue;
    const rest = parts.slice(1).filter(Boolean);
    if (rest.length >= 2) {
      const a = rest.findIndex(o => o.startsWith('*'));
      out.push(sanitize({ type: 'choice', q, options: rest.map(o => o.replace(/^\*\s*/, '')), a: Math.max(0, a) }));
    } else if (rest.length === 1 && /^(true|false|prawda|fałsz|falsz)$/i.test(rest[0])) {
      out.push(sanitize({ type: 'tf', q, a: /^(true|prawda)$/i.test(rest[0]) }));
    } else if (rest.length === 1 && rest[0].startsWith('=')) {
      const alts = rest[0].slice(1).split(/\s*;\s*/).map(s => s.trim()).filter(Boolean);
      out.push(sanitize({ type: 'text', q, a: alts[0] || '', accept: alts.slice(1) }));
    } else out.push(sanitize({ q, a: rest[0] || '' }));
  }
  return out;
}

export function exportDeck(d) {
  return JSON.stringify({ format: 'deezballz-deck', v: 1, name: d.name, questions: d.questions.map(sanitize) }, null, 2);
}

export function importDecks(text) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : Array.isArray(data.decks) ? data.decks : [data];
  return list
    .filter(d => d && Array.isArray(d.questions))
    .map(d => ({
      id: newId(),
      name: str(d.name).trim().slice(0, 60) || 'Imported deck',
      questions: d.questions.filter(q => q && typeof q.q === 'string').slice(0, 500).map(sanitize),
    }));
}
