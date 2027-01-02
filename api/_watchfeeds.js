// POST /api/news { places: ["Dubai", …], words: ["Emirates flights", …], world: true, page: true }   (page: the last 12 hours, for the
//   News alerts page. The phone leaves it out and gets only what's recent enough to ring for.)
//   → { at, sources: [{ name, ok }], items: [{ id, ids, kind, title, source, url, at, n, words }] }
// kind: 'near' (danger near one of your places), 'calm' (an all-clear there), 'world' (major news, at least two outlets), 'word' (a keyword).
// Asked every few minutes by the Tally Android app, which does the alerting (NewsService.java), and by the News alerts page.
// Answered by api/news.js: Vercel's free plan allows 12 functions, and this would be the 13th.
// Original site only ('newsalerts' in api/_cfg.js). Nothing is stored; feeds are kept in memory for a minute or so between calls.
'use strict';
const { parseNews } = require('./_news');
const { watch, clean } = require('./_watch');
const { featuresFor } = require('./_cfg');

const G = 'hl=en-US&gl=US&ceid=US:en';
const search = q => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&' + G;
const DANGER = '(missile OR explosion OR attack OR drone OR intercepted OR airspace OR alert OR evacuation OR earthquake OR "all clear")';
const quote = s => /\s/.test(s) && !/^["“]/.test(s) ? '"' + s + '"' : s;
const FEEDS = [
  ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'],
  ['The National', 'https://www.thenationalnews.com/arc/outboundfeeds/rss/?outputType=xml'],
  ['BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  ['The Guardian', 'https://www.theguardian.com/world/rss'],
  ['Google News top stories', 'https://news.google.com/rss?' + G, true],
  ['Google News world', 'https://news.google.com/rss/headlines/section/topic/WORLD?' + G, true]
];
const cache = new Map(); // url → { at, list } (also remembers a refusal, so a source that says no isn't asked again for a few minutes)
const MAX_BYTES = 3e6;

async function read(name, url, google, keepMs) {
  const c = cache.get(url), now = Date.now();
  if (c && now - c.at < (c.bad ? 3 * 60000 : keepMs)) { if (c.bad && !c.list) throw new Error(name); return c.list; }
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Tally)', Accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error(name + ' ' + r.status);
    const xml = (await r.text()).slice(0, MAX_BYTES);
    // parseNews takes " - Outlet" off the end of Google's headlines; other feeds are their own outlet
    const list = parseNews(google ? xml : xml.replace(/<item\s[^>]*>/gi, '<item>'), 100).map(s => google ? s : Object.assign(s, { source: name }));
    if (!list.length && !/<(rss|feed|channel)\b/i.test(xml)) throw new Error(name + ' empty');
    if (cache.size > 80) cache.clear();
    cache.set(url, { at: now, list });
    return list;
  } catch (e) {
    cache.set(url, { at: now, bad: true, list: null });
    throw e;
  }
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { } }
  return {};
}
module.exports = async function handler(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); };
  if (!featuresFor(req).includes('newsalerts')) return send(404, { error: 'Not here' });
  if (req.method !== 'POST') return send(405, { error: 'Use POST' });
  const b = (await body(req)) || {}, places = clean(b.places, 8), words = clean(b.words, 12);
  const jobs = FEEDS.map(([n, u, g]) => [n, u, !!g, 60000]);
  if (places.length) jobs.unshift(['Google News, your places', search('(' + places.map(quote).join(' OR ') + ') ' + DANGER + ' when:3h'), true, 60000]);
  if (places.length && b.page) jobs.push(['Google News, your places (12 hours)', search('(' + places.map(quote).join(' OR ') + ') ' + DANGER + ' when:12h'), true, 4 * 60000]);
  words.forEach(w => jobs.push(['Google News, ' + w, search(w.replace(/[“”]/g, '"') + ' when:12h'), true, 4 * 60000]));
  const got = await Promise.allSettled(jobs.map(j => read(...j)));
  const sources = jobs.map((j, i) => ({ name: j[0], ok: got[i].status === 'fulfilled' }));
  if (!sources.some(s => s.ok)) return send(502, { error: 'No news source answered', sources });
  const all = [].concat(...got.filter(g => g.status === 'fulfilled').map(g => g.value));
  return send(200, { at: new Date().toISOString(), sources, items: watch(all, { places, words, world: b.world !== false, page: b.page === true }) });
};
