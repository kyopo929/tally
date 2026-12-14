// GET /api/steam?p=<Steam profile link or SteamID64>&cc=ae → the games on that person's Steam wishlist with today's store price.
// { steamid, items: [{ appid, name, price, original, discount, ends, currency, img, url }] }   (ends = when the sale ends, ms)   (price null = no price: free, not out yet, or not sold here)
// Steam's own pages and APIs refuse calls from other websites' pages, so the Wishlist asks this server instead. No key needed:
// the wishlist must be public (Steam → Edit Profile → Privacy Settings → Game details: Public).
'use strict';

const UA = { 'User-Agent': 'Mozilla/5.0 (Tally)' };

async function steamId(p) {
  p = String(p || '').trim();
  let m = p.match(/^\d{17}$/) || p.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
  if (m) return m[1] || m[0];
  m = p.match(/steamcommunity\.com\/id\/([A-Za-z0-9_-]{2,64})/i) || p.match(/^([A-Za-z0-9_-]{2,64})$/);
  if (!m) return null;
  const r = await fetch('https://steamcommunity.com/id/' + m[1] + '/?xml=1', { headers: UA });
  const x = r.ok ? (await r.text()).match(/<steamID64>(\d{17})<\/steamID64>/) : null;
  return x ? x[1] : null;
}

async function wishlist(id) {
  const r = await fetch('https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=' + id, { headers: UA });
  if (!r.ok) throw new Error('Steam wishlist ' + r.status);
  return (((await r.json()).response || {}).items || []).map(i => i.appid).filter(Boolean);
}

// When today's discount runs out (ms), from Steam's own end date on the active discount; null if Steam doesn't say
function saleEnds(b) {
  const ds = [].concat(b.active_discounts || [], b.user_active_discounts || []).filter(d => d && +d.discount_end_date > Date.now() / 1000);
  const t = ds.map(d => +d.discount_end_date).sort((x, y) => x - y)[0];
  return t ? t * 1000 : (+b.discount_end_date > Date.now() / 1000 ? +b.discount_end_date * 1000 : null);
}

async function items(appids, cc) {
  const out = [];
  for (let i = 0; i < appids.length; i += 50) {
    const input = { ids: appids.slice(i, i + 50).map(appid => ({ appid })), context: { country_code: cc.toUpperCase(), language: 'english' }, data_request: { include_basic_info: true, include_assets: true } };
    const r = await fetch('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=' + encodeURIComponent(JSON.stringify(input)), { headers: UA });
    if (!r.ok) throw new Error('Steam store ' + r.status);
    ((((await r.json()).response) || {}).store_items || []).forEach(s => {
      if (!s || !s.appid) return;
      const b = s.best_purchase_option || {}, a = s.assets || {};
      const cents = b.final_price_in_cents != null ? +b.final_price_in_cents : null;
      const orig = b.original_price_in_cents != null ? +b.original_price_in_cents : null;
      const cur = ((b.formatted_final_price || '').match(/[A-Z]{3}/) || [])[0] || null;
      out.push({
        appid: s.appid, name: s.name || ('App ' + s.appid),
        price: cents != null && cents > 0 ? cents / 100 : null,
        original: orig ? orig / 100 : null, discount: b.discount_pct || 0, ends: saleEnds(b),
        currency: cur, free: cents === 0,
        img: a.asset_url_format && (a.small_capsule || a.header) ? 'https://shared.fastly.steamstatic.com/store_item_assets/' + a.asset_url_format.replace('${FILENAME}', a.small_capsule || a.header) : null,
        url: 'https://store.steampowered.com/app/' + s.appid + '/'
      });
    });
  }
  return out;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const q = new URL(req.url, 'http://x').searchParams;
  const cc = /^[a-z]{2}$/i.test(q.get('cc') || '') ? q.get('cc') : 'ae';
  try {
    const id = await steamId(q.get('p'));
    if (!id) { res.statusCode = 400; return res.end(JSON.stringify({ error: 'That doesn’t look like a Steam profile link' })); }
    const ids = await wishlist(id);
    const list = ids.length ? await items(ids, cc) : [];
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ steamid: id, count: ids.length, items: list }));
  } catch (e) {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: String(e.message || e).slice(0, 200) }));
  }
};
