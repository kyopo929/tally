// Tally Wishlist scanner. The Windows app loads a store page in a hidden window with this script,
// reads the price(s), and hands the result back by "navigating" to tally-scan.invalid (the app catches
// that and never loads it). Kept free of outside libraries so it can run on any page.
(function () {
  if (window.top !== window) return;
  if (location.hostname === 'tally-scan.invalid') return;

  const num = s => {
    if (s == null) return null;
    const m = String(s).replace(/ /g, ' ').match(/\d[\d,]*(?:\.\d+)?/);
    if (!m) return null;
    const v = parseFloat(m[0].replace(/,/g, ''));
    return isFinite(v) && v > 0 ? v : null;
  };
  const txt = el => (el && (el.textContent || '').replace(/\s+/g, ' ').trim()) || '';
  const attr = (sel, a, root) => { const el = (root || document).querySelector(sel); return el ? el.getAttribute(a) : null; };

  function blocked(doc) {
    const h = (doc.documentElement && doc.documentElement.innerHTML || '').toLowerCase();
    return h.includes('validatecaptcha') || h.includes('enter the characters you see below') ||
      h.includes('to discuss automated access to amazon data') || h.includes('cf-challenge') ||
      h.includes('verify you are human') || h.includes('captcha-delivery') || h.includes('click the button below to continue shopping');
  }

  /* ---------- Amazon wishlist: every item, with the price Amazon shows on the list ---------- */
  function wishItems(root, out) {
    root.querySelectorAll('li[data-itemid]').forEach(li => {
      let asin = null;
      const params = li.getAttribute('data-reposition-action-params');
      if (params) { try { const m = (JSON.parse(params).itemExternalId || '').match(/ASIN:([A-Z0-9]{10})/); if (m) asin = m[1]; } catch (e) { } }
      if (!asin) { const a = li.querySelector('a[href*="/dp/"]'); const m = a && a.getAttribute('href').match(/\/dp\/([A-Z0-9]{10})/); if (m) asin = m[1]; }
      if (!asin) return;
      const t = li.querySelector('a[id^="itemName_"]');
      const raw = (li.getAttribute('data-price') || '').trim();
      const price = /infinity/i.test(raw) ? null : num(raw);
      const img = li.querySelector('img');
      const prev = out.get(asin) || {};
      out.set(asin, {
        asin,
        name: (t && (t.getAttribute('title') || txt(t))) || prev.name || null,
        price: price || prev.price || null,
        img: (img && img.getAttribute('src')) || prev.img || null
      });
    });
  }
  function showMore(root) {
    const els = root.querySelectorAll('input[name="showMoreUrl"]');
    const v = els.length ? els[els.length - 1].getAttribute('value') : null;
    return v ? new URL(v, location.origin).href : null;
  }
  async function amazonWishlist() {
    const out = new Map();
    wishItems(document, out);
    const dbg = { first: out.size };
    let next = showMore(document);
    const seen = new Set();
    let pages = 1;
    while (next && !seen.has(next) && pages < 60) {
      seen.add(next);
      const r = await fetch(next, { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      if (!r.ok) break;
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const before = out.size;
      wishItems(doc, out);
      pages++;
      next = showMore(doc);
      if (out.size === before && !next) break;
    }
    dbg.afterFetch = out.size; dbg.fetchPages = pages - 1;
    // If the list loads more only by scrolling, scroll until nothing new appears
    let still = 0;
    while (still < 4 && pages < 80) {
      const before = out.size;
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise(r => setTimeout(r, 1500));
      wishItems(document, out);
      still = out.size === before ? still + 1 : 0;
      pages++;
    }
    const name = txt(document.querySelector('#profile-list-name')) || document.title;
    dbg.afterScroll = out.size;
    return { kind: 'amazon-wishlist', listName: name, debug: dbg, items: [...out.values()], endOfList: !!document.querySelector('#endOfListMarker') };
  }

  /* ---------- One product page: the main price only ---------- */
  function amazonProduct() {
    const title = txt(document.getElementById('productTitle'));
    if (!title) return null;
    const boxes = ['#corePriceDisplay_desktop_feature_div', '#corePrice_desktop', '#apex_desktop', '#apex_offerDisplay_desktop', '#corePrice_feature_div', '#tp_price_block_total_price_ww'];
    let price = null;
    for (const b of boxes) {
      const c = document.querySelector(b); if (!c) continue;
      for (const s of ['.priceToPay .a-offscreen', '.apexPriceToPay .a-offscreen', '.a-price .a-offscreen']) { const el = c.querySelector(s); if (el) { price = num(txt(el)); if (price) break; } }
      if (!price) {
        const blk = c.querySelector('.priceToPay') || c.querySelector('.apexPriceToPay') || c.querySelector('.a-price');
        const w = blk && blk.querySelector('.a-price-whole'), f = blk && blk.querySelector('.a-price-fraction');
        if (w) price = num(txt(w).replace(/[^\d]/g, '') + '.' + ((f && txt(f).replace(/[^\d]/g, '')) || '00'));
      }
      if (price) break;
    }
    if (!price) for (const s of ['#price_inside_buybox', '#newBuyBoxPrice', '#priceblock_dealprice', '#priceblock_ourprice']) { price = num(txt(document.querySelector(s))); if (price) break; }
    const avail = txt(document.getElementById('availability')).toLowerCase();
    const m = location.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/);
    const coupon = txt(document.querySelector('#couponBadgeRegularVpc, #vpcButton, [id^="couponText"]'));
    return {
      kind: 'product', store: location.hostname.replace(/^www\./, ''), asin: m ? m[1] : null, name: title, price, currency: 'AED',
      inStock: price ? !/currently unavailable|out of stock/.test(avail) : false,
      coupon: coupon || null,
      img: attr('#landingImage', 'src') || attr('#imgTagWrapperId img', 'src')
    };
  }

  function ldProducts() {
    const found = [];
    const walk = n => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(walk);
      const t = [].concat(n['@type'] || []).map(String);
      if (t.some(x => /^(Product|ProductGroup|IndividualProduct|Book|VideoGame|SoftwareApplication)$/i.test(x))) found.push(n);
      if (n['@graph']) walk(n['@graph']);
      if (n.hasVariant) walk(n.hasVariant);
    };
    document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { walk(JSON.parse(s.textContent)); } catch (e) { } });
    return found;
  }
  function offerOf(p) {
    let offers = [].concat(p.offers || []);
    offers = offers.flatMap(o => o && o.offers ? [].concat(o.offers) : [o]).filter(Boolean);
    let best = null;
    for (const o of offers) {
      const price = num(o.price != null ? o.price : (o.lowPrice != null ? o.lowPrice : (o.priceSpecification && o.priceSpecification.price)));
      if (!price) continue;
      const inStock = !o.availability || !/OutOfStock|SoldOut|Discontinued|PreOrder/i.test(String(o.availability));
      const cand = { price, currency: o.priceCurrency || (o.priceSpecification && o.priceSpecification.priceCurrency) || null, inStock };
      if (!best || (cand.inStock && !best.inStock) || (cand.inStock === best.inStock && cand.price < best.price)) best = cand;
    }
    return best;
  }
  function genericProduct() {
    const ps = ldProducts();
    let name = null, price = null, currency = null, inStock = true, img = null, how = null;
    for (const p of ps) {
      const o = offerOf(p);
      if (o) { name = p.name || name; price = o.price; currency = o.currency; inStock = o.inStock; img = [].concat(p.image || [])[0] || null; if (img && typeof img === 'object') img = img.url || null; how = 'json-ld'; break; }
    }
    if (!price) {
      const mp = attr('meta[property="product:price:amount"]', 'content') || attr('meta[property="og:price:amount"]', 'content');
      if (mp) { price = num(mp); currency = attr('meta[property="product:price:currency"]', 'content') || attr('meta[property="og:price:currency"]', 'content'); how = 'meta'; }
    }
    if (!price) {
      const ip = document.querySelector('[itemprop="price"]');
      if (ip) { price = num(ip.getAttribute('content') || txt(ip)); currency = attr('[itemprop="priceCurrency"]', 'content'); how = 'microdata'; }
      const av = attr('[itemprop="availability"]', 'href') || attr('[itemprop="availability"]', 'content');
      if (av && /OutOfStock|SoldOut/i.test(av)) inStock = false;
    }
    name = name || attr('meta[property="og:title"]', 'content') || txt(document.querySelector('h1')) || document.title;
    img = img || attr('meta[property="og:image"]', 'content');
    return { kind: 'product', store: location.hostname.replace(/^www\./, ''), name, price, currency, inStock: price ? inStock : false, img, how };
  }

  async function scan() {
    if (blocked(document)) return { ok: false, blocked: true, url: location.href, title: document.title, text: ((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').trim().slice(0, 300), hidden: document.visibilityState };
    const host = location.hostname;
    let r;
    if (/amazon\./.test(host) && /\/hz\/wishlist\//.test(location.pathname)) r = await amazonWishlist();
    else if (/amazon\./.test(host)) r = amazonProduct() || genericProduct();
    else r = genericProduct();
    return Object.assign({ ok: true, url: location.href }, r);
  }
  window.__tallyScan = scan;

  if (window.__TALLY_SCAN_AUTO) {
    let sent = false;
    const send = obj => {
      if (sent) return; sent = true;
      location.href = 'https://tally-scan.invalid/r?d=' + encodeURIComponent(JSON.stringify(obj));
    };
    const go = () => setTimeout(() => scan().then(send, e => send({ ok: false, error: String(e && e.message || e), url: location.href })), 2500);
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
    setTimeout(() => send({ ok: false, error: 'timeout', url: location.href }), 75000);
  }
})();
