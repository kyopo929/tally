// GET /api/translate?q=<Korean>&tl=en → { text } — a machine translation of one Korean word or line, for the flashcards.
// Free sources, no key, no cost: Google Translate's web endpoint first, then MyMemory. Tally saves each result on the card,
// so a line is only asked once. (Google sometimes refuses servers; the app then also tries both straight from the browser.)
'use strict';

async function google(text, tl) {
  const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + tl + '&dt=t&q=' + encodeURIComponent(text), { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
  if (!r.ok) throw new Error('google ' + r.status);
  const j = JSON.parse(await r.text());
  return ((j && j[0]) || []).map(x => (x && x[0]) || '').join('').trim();
}
async function mymemory(text, tl) {
  const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + (tl === 'ko' ? 'en|ko' : 'ko|en'));
  if (!r.ok) throw new Error('mymemory ' + r.status);
  const j = await r.json(), t = j && j.responseData && j.responseData.translatedText;
  if (!t || j.quotaFinished || /MYMEMORY WARNING|INVALID/i.test(t)) throw new Error('mymemory empty');
  return String(t).trim();
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const q = new URL(req.url, 'http://x').searchParams;
  const text = String(q.get('q') || '').trim().slice(0, 500), tl = /^(en|ko)$/.test(q.get('tl') || '') ? q.get('tl') : 'en';
  if (!text) { res.statusCode = 400; return res.end(JSON.stringify({ error: 'Nothing to translate' })); }
  for (const src of [google, mymemory]) {
    try {
      const out = await src(text, tl);
      if (out) { res.setHeader('Cache-Control', 'public, s-maxage=2592000, stale-while-revalidate=86400'); return res.end(JSON.stringify({ text: out })); }
    } catch (e) { /* try the next one */ }
  }
  res.statusCode = 502; res.end(JSON.stringify({ error: 'Couldn’t translate right now' }));
};
