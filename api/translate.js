// GET /api/translate?q=<Korean>&tl=en → { text } — a machine translation of one Korean word or line, for the flashcards.
// Uses Google Translate's free web endpoint (no key, no cost). Tally saves each result on the card, so a line is only asked once.
'use strict';

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const q = new URL(req.url, 'http://x').searchParams;
  const text = String(q.get('q') || '').trim().slice(0, 500), tl = /^(en|ko)$/.test(q.get('tl') || '') ? q.get('tl') : 'en';
  if (!text) { res.statusCode = 400; return res.end(JSON.stringify({ error: 'Nothing to translate' })); }
  try {
    const u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + tl + '&dt=t&q=' + encodeURIComponent(text);
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Tally)' } });
    if (!r.ok) throw new Error('source ' + r.status);
    const j = await r.json();
    const out = ((j && j[0]) || []).map(x => (x && x[0]) || '').join('').trim();
    if (!out) throw new Error('empty');
    res.setHeader('Cache-Control', 'public, s-maxage=2592000, stale-while-revalidate=86400');
    res.end(JSON.stringify({ text: out }));
  } catch (e) {
    res.statusCode = 502; res.end(JSON.stringify({ error: 'Couldn’t translate right now' }));
  }
};
