// News alerts: node tests/watch.test.js
const assert = require('assert');
const { watch, kindOf, placeRx, wordRx, clean } = require('../api/_watch');
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAILED: ' + name); throw e; } };
const now = Date.parse('2027-01-02T02:00:00Z'), ago = m => new Date(now - m * 60000).toISOString();
const near = placeRx(['Dubai', 'Abu Dhabi', 'UAE']);
const S = (title, source, mins, text) => ({ title, source, url: 'https://x.test/' + encodeURIComponent(title), at: ago(mins), text });
const run = (list, o) => watch(list, Object.assign({ now, places: ['Dubai', 'Abu Dhabi', 'UAE'], words: [] }, o));

t('danger near you', () => ['Explosions reported in Dubai as UAE detects missile threats', 'UAE missile threat: Fresh emergency alert issued in Abu Dhabi', 'One killed and two injured in Dubai after intercepted debris hits building',
  'Dubai International Airport Grounds All Planes After UAE Targeted By Iranian Missiles', 'UAE closes airspace', 'Earthquake felt in Dubai', 'U.A.E. air defences intercept drones', 'Received another missile alert in Dubai', 'Explosion at Dubai fish market', 'Missile debris hits football stadium in Dubai'].forEach(x => assert.strictEqual(kindOf(x, near), 'near', x)));
t('not danger', () => ['UAE condemns missile attack on Kuwait', '‘Not again’: UAE residents pray for peace as missile alerts return after 137 days', 'Why did Trump attack Iran now?', 'What we know so far about the Dubai attack', 'Dubai drone show lights up the Palm', 'Oil prices jump after attack near Dubai', 'Man jailed in Dubai over attack on colleague',
  'Dubai Police hold missile evacuation drill', 'Cyberattack hits UAE bank', 'Dubai resident survives heart attack', 'Dubai real estate booms in December', 'Two years after the Abu Dhabi drone attack'].forEach(x => assert.strictEqual(kindOf(x, near), '', x)));
t('all clear, but not a fresh alert after one', () => {
  ["UAE missile threat alert: 'Situation is currently safe'", 'UAE lifts missile alert', 'Dubai airspace reopens'].forEach(x => assert.strictEqual(kindOf(x, near), 'calm', x));
  assert.strictEqual(kindOf('Fresh missile alert in Dubai after brief all-clear', near), 'near');
});
t('elsewhere', () => { assert.strictEqual(kindOf('US and Israel launch new strikes on Iran', near), 'world'); assert.strictEqual(kindOf('Earthquake kills at least 40 in Peru', near), 'world'); assert.strictEqual(kindOf('Crash kills 2 in Ohio', near), ''); });
t('near: one known outlet is enough, an unknown one is not, two are', () => {
  assert.strictEqual(run([S('Explosions heard in Dubai', 'Gulf News', 3)])[0].kind, 'near');
  assert.strictEqual(run([S('Explosions heard in Dubai', 'Some Blog', 3)]).length, 0);
  assert.strictEqual(run([S('Explosions heard in Dubai', 'Some Blog', 3), S('Explosions heard in Dubai', 'Other Blog', 2)])[0].n, 2);
});
t('world: two outlets, one of them known', () => {
  const a = S('US and Israel launch new strikes on Iran', 'Reuters', 20), b = S('US, Israel launch new strikes across Iran', 'CNN', 10);
  assert.strictEqual(run([a]).length, 0); const r = run([a, b]); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].kind, 'world'); assert.strictEqual(r[0].ids.length, 2);
  assert.strictEqual(run([a, b], { world: false }).length, 0);
});
t('same story merges, a second attack is a new alert', () => {
  const r = run([S('Explosions heard in Dubai after missile alert', 'Reuters', 100), S('Explosions heard over Dubai, missile alert sent', 'BBC News', 90), S('Explosions heard in Dubai in new missile alert', 'Reuters', 5)]);
  assert.strictEqual(r.length, 2); assert.strictEqual(r[1].n, 2); assert.notStrictEqual(r[0].id, r[1].id);
});
t('old, undated and future headlines never alert', () => { assert.strictEqual(run([S('Explosions heard in Dubai', 'Reuters', 400)]).length, 0); assert.strictEqual(run([Object.assign(S('Explosions heard in Dubai', 'Reuters', 1), { at: null })]).length, 0); assert.strictEqual(run([S('Explosions heard in Dubai', 'Reuters', -60)]).length, 0); });
t('keywords: any order, plurals, whole words, quotes', () => {
  assert.ok(wordRx('Emirates flights').test('Flight suspensions: what Emirates said')); assert.ok(!wordRx('art').test('Start of war')); assert.ok(wordRx('US Embassy').test('U.S. Embassy tells citizens to shelter'));
  assert.ok(wordRx('"school closure"').test('UAE school closure announced')); assert.ok(!wordRx('"school closure"').test('Closure of a school')); assert.ok(wordRx('부르즈').test('두바이 부르즈 할리파')); assert.ok(!wordRx('""')); assert.ok(wordRx('c++').test('New C++ standard'));
});
t('keyword items say which word', () => { const r = run([S('Emaar posts record sales', 'Zawya', 200)], { words: ['Emaar', 'Emirates flights'] }); assert.strictEqual(r[0].kind, 'word'); assert.deepStrictEqual(r[0].words, ['Emaar']); });
t('serious and keyword: serious wins, words kept', () => { const r = run([S('Dubai Airport halts flights after missile alert', 'Reuters', 4)], { words: ['Dubai airport'] }); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].kind, 'near'); assert.deepStrictEqual(r[0].words, ['Dubai airport']); });
t('the page lists 3 hours, the phone only what is recent', () => {
  const a = [S('Explosions heard in Dubai after missile alert', 'Reuters', 170), S('UAE closes airspace', 'Reuters', 190)];
  assert.strictEqual(run(a).length, 0); assert.deepStrictEqual(run(a, { page: true }).map(x => x.title), ['Explosions heard in Dubai after missile alert']);
});
t('a story that began earlier but is still being reported stays on the page', () => {
  const r = run([S('Dubai airport warns of delays', 'Reuters', 300), S('Dubai airport warns of delays', 'BBC News', 30)], { words: ['Dubai airport'], page: true });
  assert.strictEqual(r.length, 1); assert.strictEqual(r[0].at, new Date(now - 30 * 60000).toISOString());
});
t('the page shows a story once, even if only some headlines are serious', () => {
  const a = [S('Dubai airport passengers face delays as flights diverted', 'Khaleej Times', 20), S('Dubai airport halts flights, passengers face delays', 'Reuters', 10)], o = { words: ['Dubai airport'] };
  assert.strictEqual(run(a, o).length, 2); const r = run(a, Object.assign({ page: true }, o)); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].kind, 'near');
});
t('what the app sends is tidied', () => assert.deepStrictEqual(clean([' Dubai ', 'dubai', '', null, '<b>x', 5], 3), ['Dubai', 'b>x'.replace('>', ' '), '5']));
t('the endpoint: original site only, and says when nothing answered', async () => { });
(async () => {
  const handler = require('../api/news'), real = global.fetch;
  const call = (host, body, method) => new Promise(done => { const res = { setHeader() { }, end(x) { done({ code: res.statusCode, body: JSON.parse(x) }); } }; handler({ method: method || 'POST', headers: { host }, body }, res); });
  assert.strictEqual((await call('friend.vercel.app', {})).code, 404);
  const asked = [], rss = (title, src) => '<rss><channel><item><title>' + title + '</title><link>https://a.test/1</link><pubDate>' + new Date(Date.now() - 60000).toUTCString() + '</pubDate>' + (src ? '<source url="https://r">' + src + '</source>' : '') + '</item></channel></rss>';
  global.fetch = async u => { asked.push(u); if (/guardian/.test(u)) return { ok: false, status: 503 }; return { ok: true, text: async () => /google/.test(u) ? rss('Explosions heard in Dubai - Reuters', 'Reuters') : rss('Calm day') }; };
  const r = await call('tally-ntqo.vercel.app', { places: ['Dubai'], words: ['Emaar'] });
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.items[0].title, 'Explosions heard in Dubai'); assert.strictEqual(r.body.items[0].kind, 'near');
  assert.deepStrictEqual(r.body.sources.filter(s => !s.ok).map(s => s.name), ['The Guardian']);
  const c = asked.length; await call('tally-ntqo.vercel.app', { places: ['Dubai'], words: ['Emaar'] }); assert.strictEqual(asked.length, c, 'second call comes from memory');
  global.fetch = real;
  console.log('watch: ' + (n + 1) + ' tests passed');
})().catch(e => { console.error(e); process.exit(1); });
