/* Wishlist: price tracking for things you want to buy. Pure functions, no DOM (the page is in src/app.js).
   Prices are read by the Tally Windows app (src/scan.js, built into the program) in a hidden window on your computer,
   kept in Supabase tables wish_links (one row per store link) and wish_prices (history), and alerts go to Telegram. */
(function (root) {
  const DAY = 86400000;
  // Alert rules (Settings can change the first two): skip tiny wobbles, and don't repeat an alert for the same price
  const RULES = { minPct: 3, minAmt: 5, newLowPct: 1, suspectFrac: 0.5, suspectMin: 3, repeatDays: 7 };

  const AMZ = /^(?:www\.)?amazon\.([a-z.]+)$/i;
  const ASIN = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/asin)\/([A-Z0-9]{10})(?:[/?#]|$)/i;
  const DROP_PARAMS = /^(utm_.*|ref|ref_|tag|psc|smid|spm|fbclid|gclid|_encoding|pd_rd_.*|pf_rd_.*|content-id|qid|sr|keywords|crid|sprefix|th|linkcode|linkid|camp|creative|ascsubtag|srsltid|_pos|_sid|_ss|_psq|_v)$/i;

  function parseUrl(u) {
    u = String(u || '').trim();
    if (!u) return null;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x : null; } catch (e) { return null; }
  }
  // The address Tally keeps for a link: Amazon products shortened to /dp/ASIN, tracking bits dropped elsewhere
  const STEAM = /^store\.steampowered\.com$/i, STEAM_APP = /^\/app\/(\d+)/;
  function cleanUrl(u) {
    const x = parseUrl(u); if (!x) return null;
    const sa = STEAM.test(x.hostname) && x.pathname.match(STEAM_APP);
    if (sa) return 'https://store.steampowered.com/app/' + sa[1] + '/';
    const m = AMZ.test(x.hostname) && x.pathname.match(ASIN);
    if (m) return 'https://' + x.hostname.replace(/^(?!www\.)/, 'www.') + '/dp/' + m[1].toUpperCase();
    [...x.searchParams.keys()].forEach(k => { if (DROP_PARAMS.test(k)) x.searchParams.delete(k); });
    x.hash = '';
    return x.href.replace(/\?$/, '');
  }
  function storeOf(u) { const x = parseUrl(u); if (!x) return ''; if (STEAM.test(x.hostname)) return 'steam'; return x.hostname.replace(/^www\./, '').toLowerCase(); }
  // One id per link: amz:ae:ASIN for Amazon, the cleaned address otherwise
  function linkKey(u) {
    const x = parseUrl(u); if (!x) return null;
    const sa = STEAM.test(x.hostname) && x.pathname.match(STEAM_APP);
    if (sa) return 'steam:' + sa[1];
    const m = AMZ.test(x.hostname) && x.pathname.match(ASIN);
    if (m) return 'amz:' + x.hostname.match(AMZ)[1].replace(/^com\./, '') + ':' + m[1].toUpperCase();
    return cleanUrl(u).replace(/^https?:\/\/(www\.)?/i, '').toLowerCase();
  }
  /* On the Android phone: the link that opens a listing in the store's own app (Amazon Shopping, Steam), null for other stores.
     Android sends plain web links to Chrome unless the app is approved for that site; these addresses belong to the app itself. */
  function storeAppUrl(u) {
    const x = parseUrl(u); if (!x) return null;
    if (AMZ.test(x.hostname)) return 'com.amazon.mobile.shopping.web://' + x.hostname.replace(/^www\./, '') + x.pathname + x.search;
    if (/^(store\.steampowered|steamcommunity)\.com$/i.test(x.hostname)) return 'steammobile://openurl?url=' + encodeURIComponent(x.href);
    return null;
  }
  // A Steam profile link (its wishlist is followed like an Amazon list)
  const isSteamProfile = u => { const x = parseUrl(u); return !!x && /^steamcommunity\.com$/i.test(x.hostname) && /^\/(profiles\/\d{17}|id\/[A-Za-z0-9_-]+)/.test(x.pathname); };
  const isAmazonList = u => { const x = parseUrl(u); return !!x && AMZ.test(x.hostname) && /\/hz\/wishlist\/(ls|genericItemsPage)\//.test(x.pathname); };
  const amazonDomain = u => { const x = parseUrl(u); return x && AMZ.test(x.hostname) ? x.hostname.match(AMZ)[1].replace(/^com\./, '') : null; };

  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // Far below the usual price = probably a different seller, variant or used offer (kept, but not counted as a low)
  function isSuspect(price, clean, rules) {
    const r = Object.assign({}, RULES, rules);
    if (price == null || clean.length < r.suspectMin) return false;
    return price < median(clean) * r.suspectFrac;
  }

  // hist: [{at (ms), price|null, inStock, suspect}] oldest first
  function stats(hist, now) {
    now = now || Date.now();
    const ok = hist.filter(h => h.price != null && !h.suspect);
    if (!ok.length) return { low: null, lowAt: null, low30: null, low90: null, typical: null, high: null, since: hist.length ? hist[0].at : null, n: 0 };
    let low = ok[0];
    ok.forEach(h => { if (h.price < low.price) low = h; });
    const within = d => { const xs = ok.filter(h => h.at >= now - d * DAY).map(h => h.price); return xs.length ? Math.min(...xs) : null; };
    return { low: low.price, lowAt: low.at, low30: within(30), low90: within(90), typical: median(ok.map(h => h.price)), high: Math.max(...ok.map(h => h.price)), since: hist[0].at, n: ok.length };
  }

  // Whether a reading becomes a new history row: price or stock changed, or the last row is older than ~a day
  function shouldStore(last, r, now) {
    if (!last) return true;
    if ((last.price == null) !== (r.price == null)) return true;
    if (r.price != null && Math.abs(last.price - r.price) > 0.004) return true;
    if (!!last.inStock !== !!r.inStock) return true;
    return (now || Date.now()) - last.at > 20 * 3600000;
  }

  /* What to tell you about a new reading, or null.
     o: { price, inStock, prev (last good price), wasInStock, low (lowest good price before this), target, suspect, lastAlert {kind, price, at}, now, rules } */
  function decide(o) {
    const r = Object.assign({}, RULES, o.rules), now = o.now || Date.now();
    if (o.price == null || !o.inStock) return null;
    const recent = o.lastAlert && now - o.lastAlert.at < r.repeatDays * DAY;
    if (o.wasInStock === false) {
      if (recent && o.lastAlert.kind === 'back') return null;
      return { kind: 'back', header: 'BACK IN STOCK' };
    }
    if (o.target != null && o.price <= o.target && (o.prev == null || o.prev > o.target)) {
      if (!(recent && o.lastAlert.kind === 'target' && o.price >= o.lastAlert.price - 0.004)) return { kind: 'target', header: 'TARGET PRICE REACHED' };
    }
    if (o.prev == null || o.price >= o.prev) return null;
    const drop = o.prev - o.price, pct = drop / o.prev * 100;
    const beatsLow = o.low != null && o.price < o.low * (1 - r.newLowPct / 100);
    if (!(beatsLow || (pct >= r.minPct && drop >= r.minAmt))) return null;
    // Prices that bounce up and down every hour: only tell you again if it goes lower than last time
    if (recent && o.lastAlert.price != null && o.price >= o.lastAlert.price * (1 - r.newLowPct / 100)) return null;
    if (o.suspect) return { kind: 'drop', header: 'PRICE DROP?', suspect: true, drop, pct };
    return { kind: beatsLow ? 'low' : 'drop', header: 'PRICE DROP', drop, pct, beatsLow };
  }

  function money(v, cur) {
    if (v == null || !isFinite(v)) return '–';
    const c = (cur || 'AED').toUpperCase();
    return c + ' ' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // The Telegram text (plain, short, link last; Telegram is told not to show a big preview)
  function message(a, l) {
    const cur = l.currency || 'AED', lines = [a.header, '', l.name || l.url];
    if (a.kind === 'back') lines.push('Now ' + money(l.price, cur) + (l.low != null ? ' · lowest seen ' + money(l.low, cur) : ''));
    else if (a.kind === 'target') lines.push('Now ' + money(l.price, cur) + ' (your target ' + money(l.target, cur) + ')' + (l.prev != null && l.prev > l.price ? '\nWas ' + money(l.prev, cur) : ''));
    else {
      lines.push(money(l.prev, cur) + ' -> ' + money(l.price, cur));
      lines.push('Down ' + money(a.drop, cur) + ' (' + a.pct.toFixed(1) + '%)');
      if (a.suspect) lines.push('Unusually low for this item - could be a different seller, variant or used offer. Check before buying.');
      else if (a.beatsLow) lines.push('NEW LOWEST PRICE' + (l.since ? ' since ' + new Date(l.since).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''));
      else if (l.low != null) lines.push('Lowest seen: ' + money(l.low, cur));
    }
    if (l.disc > 0) lines.push('On sale -' + l.disc + '%' + (l.orig ? ' (normally ' + money(l.orig, cur) + ')' : '') + (l.promo ? ' · ' + l.promo : '') + (l.ends && l.ends > Date.now() ? ' · ends ' + new Date(l.ends).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : ''));
    if (l.codes && l.codes.length) lines.push('Codes: ' + l.codes.join(', '));
    lines.push('', l.url);
    return lines.join('\n');
  }

  /* Duplicates: links that look like the same thing (same first words, mostly the same words) */
  const STOP = new Set(['the', 'and', 'for', 'with', 'of', 'a', 'an', 'in', 'to', 'by', 'from', 'pack', 'new', 'black', 'white', 'compatible', 'edition', 'version', 'size']);
  const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 1 && !STOP.has(w));
  function similar(a, b) {
    const A = words(a).slice(0, 8), B = words(b).slice(0, 8);
    if (A.length < 2 || B.length < 2 || A[0] !== B[0]) return 0;
    const sb = new Set(B), common = A.filter(w => sb.has(w)).length;
    return common / Math.min(A.length, B.length);
  }
  // links: [{id, item, name}] → groups of item ids that look alike and aren't grouped yet
  function suggestGroups(links, skip) {
    const items = new Map();
    links.forEach(l => { if (!items.has(l.item || l.id)) items.set(l.item || l.id, l.name || ''); });
    const ids = [...items.keys()], seen = new Set(), out = [], no = new Set(skip || []);
    ids.forEach((a, i) => {
      if (seen.has(a)) return;
      const g = [a];
      for (let j = i + 1; j < ids.length; j++) { const b = ids[j]; if (!seen.has(b) && similar(items.get(a), items.get(b)) >= 0.6) g.push(b); }
      if (g.length > 1) { const key = g.slice().sort().join('|'); if (!no.has(key)) { g.forEach(x => seen.add(x)); out.push(g); } }
    });
    return out;
  }

  /* The old price watcher's history (C:\AmazonPriceWatcher\prices.db, exported as JSON) → rows for wish_links / wish_prices.
     data: { list, domain, readings: [[asin, name, price, isoTime, suspect], …] } */
  function fromV1(data) {
    const dom = data.domain || 'ae', host = 'www.amazon.' + (dom === 'ae' ? 'ae' : dom);
    const by = new Map();
    (data.readings || []).forEach(r => {
      const [asin, name, price, at, sus] = r; if (!/^[A-Z0-9]{10}$/.test(asin)) return;
      const t = Date.parse(at); if (!isFinite(t) || !(price > 0)) return;
      (by.get(asin) || by.set(asin, []).get(asin)).push({ at: t, price, inStock: true, suspect: !!sus, name });
    });
    const links = [], prices = [];
    by.forEach((hist, asin) => {
      hist.sort((a, b) => a.at - b.at);
      const id = 'amz:' + dom + ':' + asin, s = stats(hist), last = hist[hist.length - 1];
      links.push({ id, item: id, url: 'https://' + host + '/dp/' + asin, store: host.replace(/^www\./, ''), name: last.name, currency: 'AED', price: last.price, in_stock: true, checked_at: new Date(last.at).toISOString(), low: s.low, low_at: s.lowAt ? new Date(s.lowAt).toISOString() : null, meta: { src: 'list' } });
      hist.forEach(h => prices.push({ link: id, at: new Date(h.at).toISOString(), price: h.price, in_stock: true, suspect: h.suspect, src: 'v1' }));
    });
    return { links, prices };
  }

  // A tiny line chart: points [{at, price}] → SVG path in a w×h box (steps, since a price holds until it changes)
  function sparkPath(points, w, h, pad) {
    pad = pad == null ? 2 : pad;
    const ps = points.filter(p => p.price != null);
    if (ps.length < 2) return null;
    const t0 = ps[0].at, t1 = ps[ps.length - 1].at, lo = Math.min(...ps.map(p => p.price)), hi = Math.max(...ps.map(p => p.price));
    const X = t => pad + (t1 > t0 ? (t - t0) / (t1 - t0) : 0) * (w - 2 * pad), Y = v => hi > lo ? pad + (hi - v) / (hi - lo) * (h - 2 * pad) : h / 2;
    let d = 'M' + X(ps[0].at).toFixed(1) + ' ' + Y(ps[0].price).toFixed(1);
    for (let i = 1; i < ps.length; i++) d += 'H' + X(ps[i].at).toFixed(1) + 'V' + Y(ps[i].price).toFixed(1);
    return { d, lo, hi, x: X, y: Y };
  }

  /* How the price now compares with the first price Tally saw (about when you added it).
     hist: [{at, price, suspect}] oldest first → { first, at, diff, pct } or null (no change worth saying, or too little history) */
  function sinceAdded(hist, price) {
    const ok = (hist || []).filter(h => h.price != null && !h.suspect);
    if (price == null || ok.length < 2) return null;
    const first = ok[0].price, diff = price - first, pct = diff / first * 100;
    if (Math.abs(pct) < 1 || Math.abs(diff) < 0.5) return null;
    return { first, at: ok[0].at, diff, pct };
  }

  // How much you want it: Need it first, then Want it, then the ones with none set, Someday last
  const PRIORITY = { need: 'Need it', want: 'Want it', someday: 'Someday' };
  const prioRank = p => p === 'need' ? 0 : p === 'want' ? 1 : p === 'someday' ? 3 : 2;

  /* What it all comes to at today's best prices: groups [{price, usual, cur}] (price null = unavailable)
     → per currency { n, total, usual (what the same things usually cost), save } */
  function totals(gs) {
    const by = {};
    (gs || []).forEach(g => {
      if (g.price == null) return;
      const t = by[g.cur || 'AED'] || (by[g.cur || 'AED'] = { n: 0, total: 0, usual: 0, save: 0 });
      t.n++; t.total += g.price; const u = g.usual != null && g.usual > g.price ? g.usual : g.price; t.usual += u; t.save += u - g.price;
    });
    Object.values(by).forEach(t => { ['total', 'usual', 'save'].forEach(k => { t[k] = Math.round(t[k] * 100) / 100; }); });
    return by;
  }

  const api = { PRIORITY, prioRank, sinceAdded, totals, RULES, DAY, isSteamProfile, parseUrl, cleanUrl, storeAppUrl, storeOf, linkKey, isAmazonList, amazonDomain, median, isSuspect, stats, shouldStore, decide, money, message, similar, suggestGroups, fromV1, sparkPath };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyWish = api;
})(typeof window !== 'undefined' ? window : this);
