// Deez Ballz: GIPHY search proxy. Keeps the API key on the server, answers only the game's own pages, limits each IP and caches results.
const ORIGINS = [/^https:\/\/deez-ballz\.gzowo\.fun$/, /^https:\/\/jerzysukiennik\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const PAGE = 24;
const TTL = 6 * 3600 * 1000;
const MAX_CACHE = 300;
const cache = new Map();

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = ORIGINS.some(r => r.test(origin));
    const cors = allowed ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: allowed ? 204 : 403, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
    }
    if (!allowed) return json({ error: 'forbidden' }, 403, cors);
    if (req.method !== 'GET') return json({ error: 'method' }, 405, cors);
    const url = new URL(req.url);
    if (url.pathname !== '/search') return json({ error: 'not found' }, 404, cors);
    const q = (url.searchParams.get('q') || '').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 60);
    if (!q) return json({ error: 'empty' }, 400, cors);
    const offset = Math.max(0, Math.min(4999 - PAGE, parseInt(url.searchParams.get('offset'), 10) || 0));
    const key = `${q}|${offset}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.t < TTL) return json(hit.body, 200, cors, true);
    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'unknown' });
      if (!success) return json({ error: 'slow down' }, 429, cors);
    }
    if (!env.GIPHY_API_KEY) return json({ error: 'no key' }, 503, cors);
    const api = new URL('https://api.giphy.com/v1/gifs/search');
    api.search = new URLSearchParams({ api_key: env.GIPHY_API_KEY, q, limit: String(PAGE), offset: String(offset), rating: 'g', lang: 'en', bundle: 'messaging_non_clips' });
    const res = await fetch(api);
    if (!res.ok) return json({ error: 'upstream', status: res.status }, res.status === 429 ? 429 : 502, cors);
    const data = await res.json();
    const p = data.pagination || {};
    const end = Math.min(p.total_count || 0, 4999);
    const body = { items: (data.data || []).map(slim).filter(Boolean), next: p.offset + p.count < end ? p.offset + p.count : null };
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(key, { t: Date.now(), body });
    return json(body, 200, cors, true);
  },
};

function json(body, status, cors, cacheable) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': cacheable ? 'public, max-age=3600' : 'no-store', ...cors },
  });
}

function clean(u) {
  return String(u || '').split('?')[0].replace(/^https:\/\/media\d*\.giphy\.com\/media\/v1\.[^/]+\//, 'https://media.giphy.com/media/');
}

function slim(g) {
  const im = g.images || {};
  const full = im.downsized || im.original;
  const thumb = im.fixed_width_downsampled || im.fixed_width;
  if (!full?.url || !thumb?.url) return null;
  return {
    id: g.id,
    title: String(g.title || '').slice(0, 80),
    url: clean(full.url),
    thumb: clean(thumb.webp || thumb.url),
    w: Number(thumb.width) || 200,
    h: Number(thumb.height) || 150,
  };
}
