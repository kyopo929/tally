// GET /api/holidays?c=<two-letter country code> → public holidays as JSON, refreshed from Google's public holiday
// calendars (updated when dates are announced or moved). Any country Google has a holiday calendar for works.
'use strict';
const { parseIcs, toHolidays } = require('./_holidays');

const ics = id => 'https://calendar.google.com/calendar/ical/' + encodeURIComponent(id + '#holiday@group.v.calendar.google.com') + '/public/basic.ics';
// Most of Google's calendars are named after the country code (en.de, en.th); these older ones use a name instead
const NAMES = { at: 'austrian', au: 'australian', br: 'brazilian', ca: 'canadian', cn: 'china', de: 'german', dk: 'danish', es: 'spain', fi: 'finnish',
  fr: 'french', gb: 'uk', gr: 'greek', hk: 'hong_kong', id: 'indonesian', ie: 'irish', in: 'indian', it: 'italian', jp: 'japanese', kr: 'south_korea',
  mx: 'mexican', my: 'malaysia', nl: 'dutch', no: 'norwegian', nz: 'new_zealand', ph: 'philippines', pl: 'polish', pt: 'portuguese', ru: 'russian',
  sa: 'saudiarabia', se: 'swedish', sg: 'singapore', tw: 'taiwan', us: 'usa', vn: 'vietnamese', za: 'sa' };
// The ones already in use keep their exact calendars; for the rest, try the "public holidays only" calendar first, then the full one
const KNOWN = { ae: ['en.ae'], us: ['en.usa'], kr: ['en.south_korea'] };
function sourcesFor(c) {
  if (KNOWN[c]) return KNOWN[c].map(ics);
  const names = [...new Set([NAMES[c], c].filter(Boolean))];
  return names.flatMap(n => ['en.' + n + '.official', 'en.' + n]).map(ics);
}

module.exports = async function handler(req, res) {
  const c = String(new URL(req.url, 'http://x').searchParams.get('c') || 'ae').toLowerCase();
  if (!/^[a-z]{2}$/.test(c)) { res.statusCode = 404; res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ error: 'Unknown country' })); }
  try {
    let holidays = [];
    for (const src of sourcesFor(c)) {
      try {
        const r = await fetch(src, { headers: { 'User-Agent': 'Tally/1.0' } });
        if (!r.ok) continue;
        holidays = toHolidays(parseIcs(await r.text()));
        if (holidays.length) break;
      } catch (e) { }
    }
    if (!holidays.length) throw new Error('empty');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=43200, stale-while-revalidate=86400'); // Vercel caches 12h
    res.statusCode = 200;
    res.end(JSON.stringify({ source: 'google', country: c, fetchedAt: new Date().toISOString(), holidays }));
  } catch (e) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Holiday source unavailable' }));
  }
};
