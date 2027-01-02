// News alerts: which headlines are serious, which match your keywords, and which are the same story (tests/watch.test.js).
// Used by api/_watchfeeds.js, which the Tally Android app asks every few minutes (NewsService.java) and the News alerts page shows.
// The sorting lives here, not in the app, so it can be changed without installing anything.
'use strict';
const { sameStory, key } = require('./_news');

const MIN = 60000, HOUR = 60 * MIN;
const NEAR_AGE = 2 * HOUR, WORLD_AGE = 3 * HOUR, WORD_AGE = 12 * HOUR;
// Headlines about something near you are only merged within 45 minutes of the first one: a second attack two hours later
// reads just like the first, and has to be a new alert. World news and keywords merge for as long as they're listed.
const PAGE_AGE = 3 * HOUR; // the page lists the last 3 hours (`o.page`); the phone only ever gets what's recent enough to ring for
const NEAR_MERGE = 45 * MIN;

const rx = list => new RegExp('\\b(?:' + list.join('|') + ')\\b', 'i');
// Something dangerous is happening
const THREAT = rx(['missiles?', 'ballistic', 'rockets? (?:attack|fire|strike)s?', 'drones?', 'explosions?', 'blasts?', 'air ?strikes?', 'air raids?', 'sirens?',
  'intercept(?:s|ed|ion|ions|ing)?', 'debris', 'shelter', 'bomb(?:s|ed|ing|ings)?', 'under attack', 'attack(?:s|ed)?', 'gunm[ae]n', 'mass shooting', 'shots fired', 'hostages?',
  'invasion', 'invade[sd]?', 'earthquake', 'tsunami', 'evacuat(?:e|es|ed|ion|ions|ing)', 'state of emergency', 'radiation', 'chemical leak', 'gas leak',
  'air ?space (?:is |was )?(?:clos\\w*|shut\\w*|restrict\\w*)', 'clos\\w* (?:its |their )?air ?space', 'air ?space closures?',
  'airports? (?:is |was )?(?:clos\\w*|shut\\w*|halt\\w*|ground\\w*|suspend\\w*)', 'flights? (?:\\w+ )?(?:halted|grounded|suspended)', '(?:halts?|grounds?|suspends?) (?:all )?(?:flights?|planes|operations|check-in)',
  'emergency alert', 'missile alert', 'public safety alert', 'building collapse[sd]?', 'plane crash(?:es)?']);
// Big enough anywhere in the world (needs more than one outlet, see `classify`)
const MAJOR = rx(['declares? war', 'war (?:begins|breaks out|resumes)', 'invasion', 'invade[sd]?', 'nuclear (?:strike|attack|weapon|test|plant|accident|site|sites|facility)', 'assassinat(?:ed|ion)', 'coup', 'tsunami', 'state of emergency',
  'martial law', 'cease-?fire', 'terror(?:ist)? attack', 'mass shooting', 'plane crash(?:es)?', 'pandemic', 'market crash', 'major earthquake', 'powerful earthquake',
  '(?:dozens|scores|hundreds|thousands) (?:\\w+ )?(?:killed|dead|die)', '(?:kill(?:s|ed|ing)?|dead|deaths?) (?:\\w+ ){0,3}(?:dozens|scores|hundreds|thousands)',
  '(?:launch\\w*|new|fresh|begins?|carr\\w+ out) (?:\\w+ ){0,3}(?:strikes?|attacks?|bombing)', 'strikes? (?:on )?(?:iran|israel|tehran|tel aviv)', 'missile (?:attack|strike|barrage)s?']);
const KILLED = /\b(\d[\d,]*)\s+(?:people\s+|others\s+)?(?:\w+\s+)?(?:killed|dead|die[ds]?)\b|\b(?:kills?|killed|killing|death toll \w+(?: to)?)\s+(?:at least\s+|more than\s+|over\s+)?(\d[\d,]*)\b/i;
// Reads like news of danger but isn't: reactions, explainers, sport, money, history, drills
const NOT_NOW = [/\b(opinion|analysis|explain(?:er|ed|s)|editorial|podcast|quiz|review|recap|timeline|in pictures|photos|what (?:we|you) know|what to know|everything you need|who is|who was|q&a|comment|column|factbox|fact[- ]check)\b/i,
  /^(?:why|how|what|who|when|is|are|can|could|should|will|would|does|do)\b/i, /\?\s*$/,
  /\b(anniversary|years? (?:ago|after|since|on)|months? (?:ago|after|since)|remembers?|memorial|history of|documentary|film|movie|novel|trailer|video game)\b/i,
  /\b(condemns?|condemned|denounces?|condolences?|mourns?|solidarity|calls? for (?:restraint|calm|de-escalation)|phone call|discuss(?:es|ed)?|summit|talks with)\b/i,
  /\b(residents? (?:pray|react|recall|describe|share)|pray(?:s|ing)? for|in their own words|eyewitness(?:es)? recall)\b/i,
  /\b(drill|drills|exercise|exercises|simulat(?:ed|ion)|mock)\b/i,
  /\b(heart|panic|asthma|anxiety|shark|dog|cyber) ?-?attacks?\b|\bcyber-?attacks?\b|\battack on titan\b|\bcounter-?attack(?:ing)? (?:goal|football)\b/i,
  /\b(stocks|shares|(?:stock|financial|property|global|gulf) markets?|markets (?:fall|rise|rally|slide|drop|jump|react)|oil prices?|gold prices?|crude|bitcoin|insurers?|insurance|investors?|property prices|bonds?)\b/i,
  /\b(jailed|sentenced|trial|court|charged|lawsuit|verdict|pleads?)\b/i];
// Sport and the like, unless the headline is plainly about weapons ("Missile debris hits football stadium")
const PLAY = /\b(cricket|football|rugby|tennis|golf|striker|midfielder|premier league|world cup|batsman|bowler|derby|match|tournament|drone show|drone delivery|bath bombs?|photobomb)\b/i;
const WEAPON = /\b(missiles?|ballistic|explosions?|air ?strikes?|air raids?|debris|gunm[ae]n|bomb(?:ed|ing|ings)?)\b/i;
const CALM = /\b(all[- ]clear|situation (?:is )?(?:currently |now )?safe|currently safe|(?:lifts?|lifted|ends?|ended|cancels?) (?:\w+ ){0,3}alert|air ?space (?:re-?opens?|reopened)|re-?opens? air ?space|(?:flights?|operations) (?:have )?resum(?:e|es|ed|ing)|resumes? (?:flights?|operations))\b/i;
const AGAIN = /\b(fresh|second|third|another|new|again|after|despite|amid|minutes)\b/i; // "Fresh alert after brief all-clear" is not an all-clear
// Outlets whose word is enough on its own for something near you. Anyone else needs a second outlet saying the same.
const TRUSTED = /\b(reuters|associated press|ap news|afp|agence france|bbc|cnn|cnbc|al jazeera|aljazeera|al arabiya|sky news|guardian|new york times|washington post|wall street journal|bloomberg|financial times|npr|abc news|cbs news|nbc news|axios|dw|france ?24|euronews|the national|gulf news|khaleej times|wam|emirates news agency|dubai media office|emirates ?24|gulf today|gulf business|arabian business|arab news|asharq|times of israel|haaretz|jerusalem post|the hindu|straits times|nhk|yonhap)\b/i;

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALIAS = { uae: ['uae', 'u\\.a\\.e\\.?', 'united arab emirates'], dubai: ['dubai', 'dxb'], us: ['us', 'u\\.s\\.?', 'united states'], usa: ['usa', 'us', 'u\\.s\\.?', 'united states'], uk: ['uk', 'u\\.k\\.?', 'britain', 'united kingdom'] };
function placeRx(places) {
  const all = [].concat(...(places || []).map(p => ALIAS[p.toLowerCase()] || [esc(p.toLowerCase())]));
  return all.length ? new RegExp('(?:^|[^a-z0-9])(?:' + all.join('|') + ')(?![a-z0-9])', 'i') : null;
}
// A keyword matches when every one of its words is in the headline or summary, in any order ("Emirates flights" finds "Flights by
// Emirates suspended"; a plural matches its singular). "In quotes" it has to be those exact words in a row.
const SHORT = { us: '(?:us|u\\.s\\.?)', uk: '(?:uk|u\\.k\\.?)', uae: '(?:uae|u\\.a\\.e\\.?|emirati|united arab emirates)' };
function wordRx(word) {
  const w = String(word || '').trim(), exact = /^["“].*["”]$/.test(w);
  const bare = w.replace(/["“”]/g, '').trim().toLowerCase();
  if (!bare) return null;
  const one = x => new RegExp('(?:^|[^\\p{L}\\p{N}])' + (SHORT[x] || (x.length > 3 ? esc(x.replace(/s$/, '')) + '(?:s|es|’s|\'s)?' : esc(x))) + '(?![\\p{L}\\p{N}])', 'iu');
  const rs = exact ? [new RegExp('(?:^|[^\\p{L}\\p{N}])' + bare.split(/\s+/).map(esc).join('\\s+') + '(?![\\p{L}\\p{N}])', 'iu')] : bare.split(/\s+/).map(one);
  return { test: t => rs.every(r => r.test(t)) };
}
const isNoise = t => NOT_NOW.some(r => r.test(t)) || (PLAY.test(t) && !WEAPON.test(t));
function bigToll(t) { const m = KILLED.exec(t); return !!m && Number(String(m[1] || m[2]).replace(/,/g, '')) >= 10 && !/\b(19|20)\d\d\b/.test(m[1] || m[2] || ''); }

// One headline → 'near' (danger near you), 'calm' (it's over), 'world' (major, elsewhere) or ''
function kindOf(title, near) {
  const t = String(title || ''), here = !!near && near.test(t);
  if (here && CALM.test(t) && !AGAIN.test(t)) return 'calm';
  if (isNoise(t)) return '';
  if (here && THREAT.test(t)) return 'near';
  return MAJOR.test(t) || bigToll(t) ? 'world' : '';
}
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
const idOf = s => hash(key(s.title)) + (key(s.title) ? '' : hash(s.url || ''));

/* stories: [{ title, source, url, at, text }] from every feed → what to show and alert on, newest first:
   [{ id, ids, kind, title, source, url, at, n, words }]   (ids: every headline merged into it, so the phone knows it has alerted already) */
function watch(stories, opts) {
  const o = opts || {}, now = o.now || Date.now(), near = placeRx(o.places), words = (o.words || []).map(w => [w, wordRx(w)]).filter(x => x[1]);
  const seen = new Set(), rows = [];
  for (const s of stories) {
    let at = s.at ? Date.parse(s.at) : NaN; if (!isFinite(at)) continue; // no date: can't tell if it's new
    if (at > now + 10 * MIN) continue;
    at = Math.min(at, now); const age = now - at;
    if (o.page && age > PAGE_AGE) continue; // before merging, so a story still being reported stays listed
    const k = idOf(s) + '|' + (s.source || ''); if (seen.has(k)) continue; seen.add(k);
    let kind = kindOf(s.title, near);
    if ((kind === 'near' || kind === 'calm') && !o.page && age > NEAR_AGE) kind = '';
    if (kind === 'world' && !o.page && age > WORLD_AGE) kind = '';
    const hit = age <= WORD_AGE ? words.filter(([, r]) => r.test(s.title + ' ' + (s.text || ''))).map(x => x[0]) : [];
    if (kind || hit.length) rows.push({ id: idOf(s), kind, title: s.title, source: s.source || '', url: s.url, at, words: hit });
  }
  rows.sort((a, b) => a.at - b.at);
  const groups = [];
  for (const r of rows) {
    const local = r.kind === 'near' || r.kind === 'calm';
    // One list on the page: a keyword headline joins the serious story it's about instead of repeating it
    const fits = x => x.kind === r.kind || (o.page && (!x.kind || !r.kind) && Math.abs(r.at - x.first.at) <= NEAR_MERGE);
    const g = groups.find(x => fits(x) && (!local || r.at - x.first.at <= NEAR_MERGE) && (x.first.id === r.id || sameStory(x.first.title, r.title)));
    if (g) { g.kind = g.kind || r.kind; g.all.push(r); r.words.forEach(w => g.words.add(w)); } else groups.push({ kind: r.kind, first: r, all: [r], words: new Set(r.words) });
  }
  const out = [];
  for (const g of groups) {
    const outlets = new Set(g.all.map(x => x.source.toLowerCase()).filter(Boolean)), good = g.all.filter(x => TRUSTED.test(x.source));
    let kind = g.kind;
    if (kind === 'near' || kind === 'calm') { if (!good.length && outlets.size < 2) kind = ''; }
    else if (kind === 'world') { if (!good.length || outlets.size < 2) kind = ''; }
    if (kind === 'world' && o.world === false) kind = '';
    if (!kind && !g.words.size) continue;
    const show = good[0] || g.first; // a known outlet's headline if there is one
    out.push({ id: g.first.id, ids: [...new Set(g.all.map(x => x.id))], kind: kind || 'word', title: show.title, source: show.source, url: show.url, at: new Date(g.first.at).toISOString(), n: outlets.size || 1, words: [...g.words] });
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, o.page ? 120 : 80);
}
// Tidy what the app sends: short lists of short strings
function clean(list, max) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(x => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)).filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, max);
}
module.exports = { watch, kindOf, placeRx, wordRx, clean, idOf };
