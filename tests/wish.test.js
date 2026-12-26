// node tests/wish.test.js — checks the Wishlist price logic (src/wish.js).
'use strict';
const assert = require('assert');
const W = require('../src/wish.js');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };
const DAY = 86400000, NOW = Date.UTC(2026, 11, 13, 8);

ok('Amazon links become /dp/ASIN with one id per product', () => {
  const u = 'https://www.amazon.ae/Sony-Walkman/dp/B0B45DJ5RQ/ref=sr_1_1?crid=X&keywords=sony&th=1';
  assert.strictEqual(W.cleanUrl(u), 'https://www.amazon.ae/dp/B0B45DJ5RQ');
  assert.strictEqual(W.linkKey(u), 'amz:ae:B0B45DJ5RQ');
  assert.strictEqual(W.linkKey('amazon.ae/gp/product/b0b45dj5rq'), 'amz:ae:B0B45DJ5RQ');
  assert.strictEqual(W.linkKey('https://www.amazon.com/dp/B0B45DJ5RQ'), 'amz:com:B0B45DJ5RQ');
  assert.strictEqual(W.linkKey('https://www.amazon.co.uk/dp/B0B45DJ5RQ'), 'amz:co.uk:B0B45DJ5RQ');
});
ok('other stores keep the address minus tracking', () => {
  assert.strictEqual(W.cleanUrl('https://shop.example.com/products/sling?variant=123&utm_source=x&fbclid=y#top'), 'https://shop.example.com/products/sling?variant=123');
  assert.strictEqual(W.linkKey('https://www.Shop.example.com/products/sling?utm_source=x'), 'shop.example.com/products/sling');
  assert.strictEqual(W.storeOf('https://www.noon.com/uae-en/x/p/'), 'noon.com');
  assert.strictEqual(W.cleanUrl('not a link'), null);
});
ok('links that open the store\'s own app on the phone', () => {
  assert.strictEqual(W.storeAppUrl('https://www.amazon.ae/dp/B0B45DJ5RQ'), 'com.amazon.mobile.shopping.web://amazon.ae/dp/B0B45DJ5RQ');
  assert.strictEqual(W.storeAppUrl('https://store.steampowered.com/app/1145360/'), 'steammobile://openurl?url=https%3A%2F%2Fstore.steampowered.com%2Fapp%2F1145360%2F');
  assert.strictEqual(W.storeAppUrl('https://shop.example.com/products/sling'), null);
  assert.strictEqual(W.storeAppUrl('https://notamazon.ae/dp/B0B45DJ5RQ'), null);
});
ok('Steam games and profiles', () => {
  assert.strictEqual(W.linkKey('https://store.steampowered.com/app/1145360/Hades/?snr=1_7'), 'steam:1145360');
  assert.strictEqual(W.cleanUrl('store.steampowered.com/app/1145360/Hades/'), 'https://store.steampowered.com/app/1145360/');
  assert.strictEqual(W.storeOf('https://store.steampowered.com/app/1145360/'), 'steam');
  assert.ok(W.isSteamProfile('https://steamcommunity.com/profiles/76561197972434866/'));
  assert.ok(W.isSteamProfile('steamcommunity.com/id/someone'));
  assert.ok(!W.isSteamProfile('https://store.steampowered.com/app/1/'));
});
ok('Amazon wishlists are recognised', () => {
  assert.ok(W.isAmazonList('https://www.amazon.ae/hz/wishlist/ls/356TZIE9IDT40?ref_=wl_share'));
  assert.ok(!W.isAmazonList('https://www.amazon.ae/dp/B0B45DJ5RQ'));
  assert.strictEqual(W.amazonDomain('https://www.amazon.ae/hz/wishlist/ls/X'), 'ae');
});
ok('suspect: far below the usual price, only with enough history', () => {
  const h = [12847, 12821, 13255, 13527];
  assert.ok(W.isSuspect(299, h));
  assert.ok(!W.isSuspect(12000, h));
  assert.ok(!W.isSuspect(299, [12847, 12821]));
});
ok('stats ignore suspect readings', () => {
  const h = [{ at: NOW - 100 * DAY, price: 500 }, { at: NOW - 60 * DAY, price: 420 }, { at: NOW - 40 * DAY, price: 100, suspect: true }, { at: NOW - 10 * DAY, price: 450 }, { at: NOW - DAY, price: null, inStock: false }];
  const s = W.stats(h, NOW);
  assert.strictEqual(s.low, 420); assert.strictEqual(s.lowAt, NOW - 60 * DAY);
  assert.strictEqual(s.low30, 450); assert.strictEqual(s.low90, 420); assert.strictEqual(s.typical, 450); assert.strictEqual(s.n, 3);
});
ok('history keeps changes and one point a day', () => {
  const last = { at: NOW - 3600000, price: 100, inStock: true };
  assert.ok(!W.shouldStore(last, { price: 100, inStock: true }, NOW));
  assert.ok(W.shouldStore(last, { price: 99, inStock: true }, NOW));
  assert.ok(W.shouldStore(last, { price: null, inStock: false }, NOW));
  assert.ok(W.shouldStore({ at: NOW - 21 * 3600000, price: 100, inStock: true }, { price: 100, inStock: true }, NOW));
  assert.ok(W.shouldStore(null, { price: 1, inStock: true }, NOW));
});
ok('tiny drops stay quiet, real ones alert', () => {
  assert.strictEqual(W.decide({ price: 20.64, prev: 20.65, low: 20.0, inStock: true, now: NOW }), null);
  assert.strictEqual(W.decide({ price: 435, prev: 435.41, low: 417, inStock: true, now: NOW }), null);
  const a = W.decide({ price: 68.95, prev: 84.47, low: 73, inStock: true, now: NOW });
  assert.strictEqual(a.kind, 'low'); assert.ok(a.beatsLow);
  const b = W.decide({ price: 182.77, prev: 221.1, low: 150, inStock: true, now: NOW });
  assert.strictEqual(b.kind, 'drop');
  // 1% below the lowest ever counts even when the drop is small in AED
  assert.strictEqual(W.decide({ price: 19.5, prev: 20.64, low: 20.0, inStock: true, now: NOW }).kind, 'low');
});
ok('custom rules from Settings', () => {
  assert.strictEqual(W.decide({ price: 95, prev: 100, low: 90, inStock: true, now: NOW, rules: { minPct: 10 } }), null);
  assert.strictEqual(W.decide({ price: 89, prev: 100, low: 80, inStock: true, now: NOW, rules: { minPct: 10, minAmt: 5 } }).kind, 'drop');
});
ok('a price bouncing up and down alerts once, then only when lower', () => {
  const last = { kind: 'drop', price: 90, at: NOW - 3 * 3600000 };
  assert.strictEqual(W.decide({ price: 90, prev: 100, low: 85, inStock: true, lastAlert: last, now: NOW }), null);
  assert.strictEqual(W.decide({ price: 80, prev: 100, low: 85, inStock: true, lastAlert: last, now: NOW }).kind, 'low');
  assert.strictEqual(W.decide({ price: 90, prev: 100, low: 85, inStock: true, lastAlert: { kind: 'drop', price: 90, at: NOW - 8 * DAY }, now: NOW }).kind, 'drop');
});
ok('target price and back in stock', () => {
  assert.strictEqual(W.decide({ price: 499, prev: 520, low: 450, target: 500, inStock: true, now: NOW }).kind, 'target');
  assert.strictEqual(W.decide({ price: 499, prev: 499, low: 450, target: 500, inStock: true, now: NOW }), null);
  assert.strictEqual(W.decide({ price: 300, prev: 280, wasInStock: false, inStock: true, now: NOW }).kind, 'back');
  assert.strictEqual(W.decide({ price: null, prev: 280, wasInStock: true, inStock: false, now: NOW }), null);
});
ok('suspect drops are flagged, not called a new low', () => {
  const a = W.decide({ price: 299, prev: 12780, low: 12644, inStock: true, suspect: true, now: NOW });
  assert.strictEqual(a.header, 'PRICE DROP?');
  assert.ok(/Check before buying/.test(W.message(a, { name: 'Sony', price: 299, prev: 12780, url: 'u' })));
});
ok('message reads like the old alerts', () => {
  const a = W.decide({ price: 68.95, prev: 84.47, low: 73, inStock: true, now: NOW });
  const m = W.message(a, { name: 'Pacsafe Prosafe 800', price: 68.95, prev: 84.47, low: 73, since: Date.UTC(2026, 8, 20), url: 'https://www.amazon.ae/dp/B000TDUITQ', codes: ['SAVE10'] });
  assert.ok(m.startsWith('PRICE DROP\n\nPacsafe Prosafe 800\nAED 84.47 -> AED 68.95\nDown AED 15.52 (18.4%)\nNEW LOWEST PRICE since Sep 20, 2026'));
  assert.ok(m.includes('Codes: SAVE10')); assert.ok(m.endsWith('https://www.amazon.ae/dp/B000TDUITQ'));
  assert.ok(W.message({ kind: 'back', header: 'BACK IN STOCK' }, { name: 'X', price: 10, url: 'u' }).includes('Now AED 10.00'));
});
ok('duplicate suggestions', () => {
  const links = [
    { id: 'a', name: 'Starbucks Premium Instant Coffee, Dark Roast, 100% Arabica, 10 sachets' },
    { id: 'b', name: 'Starbucks Premium Instant Coffee — Dark Roast — 100 count' },
    { id: 'c', name: 'Command Picture Hanging Strips 17204WHI-12-UKN-VP' },
    { id: 'd', name: 'Command Picture Small Hanging Strips White color' },
    { id: 'e', name: 'Yamaha A-S701 Zilver' }, { id: 'f', name: 'Yamaha A-S301 Stereo Full Amplifier' }, { id: 'g', name: 'Fisher Space Pen 338' }
  ];
  const g = W.suggestGroups(links);
  assert.deepStrictEqual(g, [['a', 'b'], ['c', 'd']]);
  assert.deepStrictEqual(W.suggestGroups(links, ['a|b']), [['c', 'd']]);
  assert.deepStrictEqual(W.suggestGroups(links.map(l => Object.assign({}, l, { item: l.id === 'b' ? 'a' : l.id }))), [['c', 'd']]);
});
ok('old watcher history imports', () => {
  const r = W.fromV1({ domain: 'ae', readings: [['B0B45DJ5RQ', 'Sony', 12847.58, '2026-09-20T06:47:05', 0], ['B0B45DJ5RQ', 'Sony', 299, '2026-10-20T06:47:05', 1], ['B0B45DJ5RQ', 'Sony NW', 12780.1, '2026-12-13T07:40:00', 0], ['bad', 'x', 1, '2026-01-01', 0]] });
  assert.strictEqual(r.links.length, 1); assert.strictEqual(r.prices.length, 3);
  const l = r.links[0];
  assert.strictEqual(l.id, 'amz:ae:B0B45DJ5RQ'); assert.strictEqual(l.url, 'https://www.amazon.ae/dp/B0B45DJ5RQ'); assert.strictEqual(l.low, 12780.1); assert.strictEqual(l.name, 'Sony NW');
  assert.ok(r.prices[1].suspect);
});
ok('sparkline draws steps', () => {
  const p = W.sparkPath([{ at: 0, price: 10 }, { at: 10, price: 5 }, { at: 20, price: null }, { at: 30, price: 8 }], 100, 20, 0);
  assert.strictEqual(p.d, 'M0.0 0.0H33.3V20.0H100.0V8.0');
  assert.strictEqual(W.sparkPath([{ at: 0, price: 1 }], 10, 10), null);
});
ok('price since you added it', () => {
  const h = [{ at: 1, price: 200 }, { at: 2, price: 40, suspect: true }, { at: 3, price: 180 }];
  assert.deepStrictEqual(W.sinceAdded(h, 170), { first: 200, at: 1, diff: -30, pct: -15 });
  assert.strictEqual(W.sinceAdded(h, 200.2), null); // no real change
  assert.strictEqual(W.sinceAdded([{ at: 1, price: 200 }], 150), null); // one price isn't history yet
  assert.strictEqual(W.sinceAdded(h, null), null);
  assert.ok(W.sinceAdded(h, 230).pct > 14);
});
ok('priority order: Need, Want, none, Someday', () => {
  assert.deepStrictEqual(['someday', '', 'want', 'need'].sort((a, b) => W.prioRank(a) - W.prioRank(b)), ['need', 'want', '', 'someday']);
});
ok('totals at today\'s prices, by currency', () => {
  const t = W.totals([{ price: 100, usual: 150, cur: 'AED' }, { price: 50.5, usual: 40, cur: 'AED' }, { price: null, usual: 80, cur: 'AED' }, { price: 20, cur: 'USD' }]);
  assert.deepStrictEqual(t.AED, { n: 2, total: 150.5, usual: 200.5, save: 50 });
  assert.deepStrictEqual(t.USD, { n: 1, total: 20, usual: 20, save: 0 });
});
console.log('wish: ' + n + ' passed');
