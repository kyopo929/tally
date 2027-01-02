// POST /api/news → News alerts (api/_watchfeeds.js)
// GET /api/news[?ed=GB&city=London&cc=gb] → for the sidebar on computers ("real news": no sports or entertainment):
//   stories: Google News "Top stories" (the ed edition; US with nothing asked)
//   dubai:   top local stories for the city (Google News, last day; no press releases). With nothing asked: Dubai,
//            UAE newsrooms first (the name "dubai" is kept so older apps keep working)
// Anything also listed in Google News' Sports or Entertainment sections, from a sports/entertainment
// outlet, or about games, teams, shows or celebrities is left out (api/_news.js `soft`),
// except big moments: a major championship won or a famous person's death (`big`).
'use strict';
const { parseNews, soft, key, notIn, sameStory } = require('./_news');
const watchFeeds = require('./_watchfeeds');
const EDITIONS = ['US', 'GB', 'CA', 'AU', 'IN', 'IE', 'NZ', 'SG', 'ZA', 'PH', 'PK', 'NG', 'KE', 'AE', 'MY', 'IL'];
const ed = e => { e = EDITIONS.includes(e) ? e : 'US'; return 'hl=en-' + e + '&gl=' + e + '&ceid=' + e + ':en'; };
const top_ = e => 'https://news.google.com/rss?' + ed(e);
const section = (t, e) => 'https://news.google.com/rss/headlines/section/topic/' + t + '?' + ed(e);
// local stories: searched in the city's own English edition if Google has one, otherwise the US edition
const local = (city, cc) => 'https://news.google.com/rss/search?q=' + encodeURIComponent(city + ' when:1d') + '&' + ed(cc);
const UAE = /gulf news|khaleej times|the national|wam|emirates news agency|arabian business|gulf today|emirates 24|dubai media office|gulf business|al arabiya|reuters|bloomberg|ap news|bbc/i;
const PR = /zawya|pr newswire|business wire|globenewswire|press release|accesswire|einpresswire|openpr|newswire/i;

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Tally)' } });
  if (!r.ok) throw new Error('source ' + r.status);
  return r.text();
}
module.exports = async function handler(req, res) {
  if (req.method === 'POST') return watchFeeds(req, res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const q = new URL(req.url, 'http://x').searchParams;
  const E = String(q.get('ed') || 'US').toUpperCase(), city = String(q.get('city') || 'Dubai').slice(0, 60), cc = String(q.get('cc') || 'ae').toUpperCase().slice(0, 2);
  const uae = cc === 'AE';
  const [top, sports, ent, dxb] = await Promise.allSettled([top_(E), section('SPORTS', E), section('ENTERTAINMENT', E), local(city, cc)].map(get));
  const list = (r, n) => r.status === 'fulfilled' ? parseNews(r.value, n || 40) : [];
  const softList = list(sports, 80).concat(list(ent, 80)).map(s => s.title);
  const softTitles = new Set(softList.map(key)); softTitles.list = softList;
  const real = arr => arr.filter(x => !soft(x, softTitles));
  const stories = real(list(top, 40)).slice(0, 15); // the app shows 5; the rest replace stories you hide
  const dxbAll = real(list(dxb, 40)).filter(x => !PR.test(x.source || ''));
  const ranked = uae ? dxbAll.filter(x => UAE.test(x.source || '')).concat(dxbAll.filter(x => !UAE.test(x.source || ''))) : dxbAll;
  const dubai = notIn(ranked, stories.slice(0, 5), x => x.title)
    .filter((x, i, arr) => arr.findIndex(y => sameStory(y.title, x.title)) === i).slice(0, 10);
  if (!stories.length) { res.statusCode = 502; return res.end(JSON.stringify({ error: 'News unavailable' })); }
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900'); // Vercel keeps it 5 min
  res.statusCode = 200;
  res.end(JSON.stringify({ fetchedAt: new Date().toISOString(), stories, dubai }));
};
