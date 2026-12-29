// node tests/mcp.test.js — the Claude connector's tools (api/_mcp.js) and its endpoint (api/mcp.js), with a pretend database.
// Set TALLY_PG=<connection string of an empty throwaway Postgres> to also run everything through supabase/claude.sql.
'use strict';
const assert = require('assert');
const { answer, run, TOOLS } = require('../api/_mcp');
const MS = Date.UTC(2026, 11, 22, 7, 15); // Tue Dec 22, 2026 11:15 in Dubai
let n = 0, V = 100;
const T = o => Object.assign({ id: 'x' + (++V), title: 't', listId: 'inbox', due: null, time: null, recur: null, done: false, doneAt: null, notes: '', steps: [], createdAt: V, reminder: null }, o);
function fake(items, o) {
  const st = { rows: items.map(d => ({ v: String(++V), files: 0, data: d })), saves: [], lists: [{ id: 'inbox', name: 'Tasks' }, { id: 'w', name: 'Work' }] };
  st.read = async () => JSON.parse(JSON.stringify({ tz: 'Asia/Dubai', lists: st.lists, items: st.rows, hidden: 0, ...o }));
  st.save = async (id, v, set, unset) => {
    st.saves.push({ id, v, set, unset }); if (st.fail && st.fail(id, v)) return 'changed';
    if (v === null) { st.rows.push({ v: String(++V), files: 0, data: set }); return 'ok'; }
    const r = st.rows.find(x => x.data.id === id); if (r.v !== v) return 'changed';
    unset.forEach(k => delete r.data[k]); Object.assign(r.data, set); r.v = String(++V); return 'ok';
  };
  st.get = id => st.rows.find(x => x.data.id === id).data;
  return st;
}
const ok = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };
const go = (db, name, a) => run(name, a, db, MS);
const titles = r => r.tasks.map(t => t.title);

(async () => {
  await ok('today: overdue, due, My Day and nudges; not waiting ones, events or snoozed starts', async () => {
    const db = fake([T({ title: 'late', due: '2026-12-20' }), T({ title: 'now', due: '2026-12-22', time: '15:00' }), T({ title: 'md', myDay: '2026-12-22' }), T({ title: 'tom', due: '2026-12-23' }),
      T({ title: 'wait', due: '2026-12-20', waiting: { who: 'Axl', every: 3, nudge: '2026-12-24' } }), T({ title: 'nudge', waiting: { who: 'Axl', every: 3, nudge: '2026-12-22' } }), T({ title: 'ev', type: 'event', due: '2026-12-22' }), T({ title: 'gone', due: '2026-12-22', deletedAt: MS })]);
    assert.deepStrictEqual(titles(await go(db, 'list_tasks', { show: 'today' })).sort(), ['late', 'md', 'now', 'nudge']);
    const o = await go(db, 'list_tasks', { show: 'overdue' }); assert.deepStrictEqual(titles(o), ['late']); assert.strictEqual(o.tasks[0].overdue_days, 2);
    assert.deepStrictEqual(titles(await go(db, 'list_tasks', { show: 'upcoming', days: 1 })), ['now', 'tom']);
    assert.deepStrictEqual(titles(await go(db, 'list_tasks', { show: 'deleted' })), ['gone']);
    assert.match(o.today, /^2026-12-22 \(Tuesday\), 11:15 Asia\/Dubai$/);
  });
  await ok('today follows the person’s time zone, not the server’s', async () => {
    const r = await run('list_tasks', {}, fake([]), Date.UTC(2026, 11, 22, 21, 0)); assert.match(r.today, /^2026-12-23 .*01:00/);
  });
  await ok('says when staff tasks are left out', async () => assert.match((await go(fake([], { hidden: 2 }), 'list_tasks', {})).not_included, /2 open tasks/));
  await ok('adds a task with everything the app expects', async () => {
    const db = fake([]); const r = await go(db, 'add_task', { title: 'Chase Emaar', due: '2026-12-24', time: '09:00', list: 'work', steps: [{ title: 'call' }] });
    const t = db.get(r.added.id); assert.strictEqual(t.listId, 'w'); assert.strictEqual(t.recur, null); assert.strictEqual(t.steps[0].done, false); assert.ok(t.steps[0].id); assert.ok(!('type' in t));
    await assert.rejects(go(db, 'add_task', { title: 'x', list: 'nope' }), /Lists: Tasks, Work/);
    await assert.rejects(go(db, 'add_task', { title: 'x', due: '2026-02-30' }), /real date/);
    await assert.rejects(go(db, 'add_task', { title: 'x', type: 'payment' }), /Unknown field/);
    await assert.rejects(go(db, 'add_task', { title: '  ' }), /empty/);
  });
  await ok('repeats', async () => {
    const db = fake([]);
    let t = db.get((await go(db, 'add_task', { title: 'a', due: '2026-12-22', repeat: { every: 'week', weekdays: ['thu', 'mon'] } })).added.id);
    assert.deepStrictEqual(t.recur, { freq: 'week', interval: 1, byDay: [1, 4] }); assert.strictEqual(t.due, '2026-12-24');
    t = db.get((await go(db, 'add_task', { title: 'b', due: '2027-01-31', repeat: { every: 'month' } })).added.id);
    await go(db, 'complete_task', { id: t.id }); assert.strictEqual(db.get(t.id).due, '2027-02-28'); await go(db, 'complete_task', { id: t.id }); assert.strictEqual(db.get(t.id).due, '2027-03-31');
    assert.strictEqual(db.get(t.id).completions.length, 2);
    await assert.rejects(go(db, 'add_task', { title: 'c', repeat: { every: 'week', interval: 2, weekdays: ['mon'] } }), /weekdays only/);
  });
  await ok('completing, reopening and snoozing', async () => {
    const db = fake([T({ id: 'one1', due: '2026-12-22' }), T({ id: 'rep1', due: '2026-12-26', recur: { freq: 'week', interval: 1 }, reminder: '2026-12-25T09:00' })]);
    await go(db, 'complete_task', { id: 'one1' }); assert.strictEqual(db.get('one1').doneAt, MS); await assert.rejects(go(db, 'complete_task', { id: 'one1' }), /already/);
    assert.deepStrictEqual(titles(await go(db, 'list_tasks', { show: 'completed' })), ['t']);
    await go(db, 'reopen_task', { id: 'one1' }); assert.strictEqual(db.get('one1').done, false);
    await go(db, 'snooze_task', { id: 'rep1', until: '2026-12-28' }); assert.strictEqual(db.get('rep1').recurBase, '2026-12-26'); assert.strictEqual(db.get('rep1').reminder, '2026-12-27T09:00');
    assert.deepStrictEqual((await go(db, 'list_calendar', { from: '2026-12-25', to: '2027-01-05' })).items.map(x => x.due), ['2026-12-28', '2027-01-02']);
    await go(db, 'complete_task', { id: 'rep1' }); assert.strictEqual(db.get('rep1').due, '2027-01-02'); assert.ok(!('recurBase' in db.get('rep1')));
    await assert.rejects(go(db, 'snooze_task', { id: 'one1', until: '2026-12-22' }), /after today/);
  });
  await ok('updating only sends what changed; moving a day keeps the length and the reminder’s lead time', async () => {
    const db = fake([T({ id: 'ev01', type: 'event', due: '2026-12-24', end: '2026-12-26', extra: 'kept', reminder: '2026-12-23T06:00' })]);
    await go(db, 'update_item', { id: 'ev01', date: '2026-12-27' });
    assert.deepStrictEqual(Object.keys(db.saves[0].set).sort(), ['due', 'end', 'reminder', 'updatedAt']); assert.strictEqual(db.get('ev01').end, '2026-12-29'); assert.strictEqual(db.get('ev01').reminder, '2026-12-26T06:00'); assert.strictEqual(db.get('ev01').extra, 'kept');
    await assert.rejects(go(db, 'update_item', { id: 'ev01', time: '10:00' }), /all-day/);
    await assert.rejects(go(db, 'update_item', { id: 'ev01', due: '2026-12-27' }), /Use "date"/);
  });
  await ok('steps keep their tick and id', async () => {
    const db = fake([T({ id: 'st01', steps: [{ id: 'a', title: 'one', done: true }, { id: 'b', title: 'two', done: false }] })]);
    await go(db, 'update_item', { id: 'st01', steps: [{ title: 'one' }, { title: 'three' }] });
    assert.deepStrictEqual(db.get('st01').steps[0], { id: 'a', title: 'one', done: true }); assert.strictEqual(db.get('st01').steps.length, 2);
  });
  await ok('calendar: repeats, canceled and moved dates', async () => {
    const db = fake([T({ id: 'wk01', type: 'event', title: 'Sync', due: '2026-12-22', time: '10:00', recur: { freq: 'week', interval: 1 } })]);
    await go(db, 'change_one_date', { id: 'wk01', date: '2026-12-29', action: 'cancel' });
    await go(db, 'change_one_date', { id: 'wk01', date: '2027-01-05', action: 'move', to: '2027-01-06' });
    const r = await go(db, 'list_calendar', { from: '2026-12-22', to: '2027-01-12' });
    assert.deepStrictEqual(r.items.map(x => x.date + (x.canceled ? ' x' : '')), ['2026-12-22', '2026-12-29 x', '2027-01-06', '2027-01-12']);
    assert.strictEqual(r.items[2].repeats, undefined); assert.strictEqual(r.items[2].time, '10:00');
    await assert.rejects(go(db, 'change_one_date', { id: 'wk01', date: '2026-12-30', action: 'cancel' }), /isn’t on/);
    await assert.rejects(go(db, 'list_calendar', { from: '2026-01-01', to: '2026-12-01' }), /92/);
  });
  await ok('a move that can’t finish leaves no stray copy', async () => {
    const db = fake([T({ id: 'wk02', type: 'event', due: '2026-12-22', recur: { freq: 'week', interval: 1 } })]); db.fail = id => id === 'wk02';
    await assert.rejects(go(db, 'change_one_date', { id: 'wk02', date: '2026-12-29', action: 'move', to: '2026-12-30' }), /changed in Tally/);
    assert.ok(db.rows[1].data.deletedAt);
  });
  await ok('deleting asks first, goes to Recently deleted, and can be restored', async () => {
    const db = fake([T({ id: 'del1' })]);
    const r = await go(db, 'delete_item', { id: 'del1', confirmed: false }); assert.strictEqual(r.deleted, false); assert.strictEqual(db.saves.length, 0);
    await go(db, 'delete_item', { id: 'del1', confirmed: true }); assert.strictEqual(db.get('del1').deletedAt, MS); await assert.rejects(go(db, 'complete_task', { id: 'del1' }), /Recently deleted/);
    await go(db, 'restore_item', { id: 'del1' }); assert.ok(!('deletedAt' in db.get('del1')));
  });
  await ok('document expiry tasks stay with their document', async () => assert.rejects(go(fake([T({ id: 'exp1', expFor: 'd', due: '2026-12-30' })]), 'complete_task', { id: 'exp1' }), /expiry date/));
  await ok('MCP messages', async () => {
    const db = fake([]), m = (method, params, id = 1) => answer({ jsonrpc: '2.0', id, method, params }, db, MS);
    assert.strictEqual((await m('initialize', { protocolVersion: '2025-06-18' })).result.protocolVersion, '2025-06-18');
    assert.strictEqual(await answer({ jsonrpc: '2.0', method: 'notifications/initialized' }, db, MS), null);
    const l = (await m('tools/list')).result.tools; assert.strictEqual(l.length, TOOLS.length); l.forEach(t => { assert.ok(!t.run && t.inputSchema.type === 'object' && typeof t.annotations.readOnlyHint === 'boolean'); });
    assert.strictEqual((await m('tools/call', { name: 'get_item', arguments: { id: 'nope' } })).result.isError, true);
    assert.strictEqual((await m('nope')).error.code, -32601); assert.strictEqual((await answer([], db, MS)).error.code, -32600);
  });
  await ok('the endpoint: needs the key, and doesn’t exist on copies', async () => {
    const h = require('../api/mcp'), real = global.fetch, KEY = 'k'.repeat(32); let asked = 0;
    global.fetch = async (u, o) => { asked++; return { ok: true, json: async () => JSON.parse(o.body).p_key === KEY ? { tz: 'UTC', items: [], lists: [] } : null }; };
    const call = async (host, auth, body, method = 'POST') => { const r = { h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.body = b; } }; await h({ method, headers: { host, authorization: auth }, body }, r); return r; };
    const me = 'tally-ntqo.vercel.app', ping = { jsonrpc: '2.0', id: 1, method: 'ping' };
    try {
      assert.strictEqual((await call('byron.vercel.app', 'Bearer ' + KEY, ping)).statusCode, 404);
      assert.strictEqual((await call(me, undefined, ping)).statusCode, 401); assert.strictEqual(asked, 0);
      assert.strictEqual((await call(me, 'Bearer ' + 'z'.repeat(32), ping)).statusCode, 401);
      assert.strictEqual((await call(me, 'Bearer ' + KEY, undefined, 'GET')).statusCode, 405);
      assert.strictEqual((await call(me, 'Bearer ' + KEY, ping)).statusCode, 200);
      assert.strictEqual((await call(me, 'Bearer ' + KEY, { jsonrpc: '2.0', method: 'notifications/initialized' })).statusCode, 202);
      assert.strictEqual((await call(me, 'Bearer ' + KEY, '{broken')).statusCode, 400);
    } finally { global.fetch = real; }
  });

  const sx = async (db, method, params, ms) => { const r = await answer({ jsonrpc: '2.0', id: 1, method: 'saxoboom/' + method, params }, db, ms || MS); if (r.error) throw new Error(r.error.message); return r.result; };
  await ok('saxoboom: when to wake, and today', async () => {
    const at = (d, h) => Date.parse(d + 'T' + h + ':00+04:00');
    const db = fake([T({ id: 'timed', title: 'timed', due: '2026-12-22', time: '15:00' }), T({ id: 'mark', title: 'mark', due: '2026-12-23', wake: true }), T({ id: 'plain', title: 'plain', due: '2026-12-23' }), T({ id: 'rem1', title: 'rem', reminder: '2026-12-22T12:00' }),
      T({ id: 'meet', title: 'meet', type: 'event', due: '2026-12-21', time: '14:00', recur: { freq: 'day', interval: 1 }, off: { '2026-12-23': true } }), T({ id: 'allday', type: 'event', title: 'all day', due: '2026-12-21', end: '2026-12-23' }),
      T({ id: 'late', title: 'late', due: '2026-12-20' }), T({ id: 'old1', title: 'old', due: '2026-12-22', time: '06:00' }), T({ id: 'hid1', title: 'hid', due: '2026-12-22', time: '18:00', mdHide: '2026-12-22' })]);
    const r = await sx(db, 'feed'), w = id => r.wakes.filter(x => x.id === id);
    assert.strictEqual(w('timed')[0].at, at('2026-12-22', '15:00')); assert.strictEqual(w('timed')[0].big, false);
    assert.strictEqual(w('mark')[0].at, at('2026-12-23', '06:00')); assert.strictEqual(w('mark')[0].big, true); assert.strictEqual(w('rem1')[0].at, at('2026-12-22', '12:00'));
    assert.strictEqual(w('meet')[0].at, at('2026-12-22', '13:45')); assert.strictEqual(w('meet')[1].at, at('2026-12-24', '13:45')); assert.ok(w('meet')[0].event);
    ['plain', 'allday', 'old1', 'hid1'].forEach(id => assert.strictEqual(w(id).length, 0, id));
    assert.deepStrictEqual(r.list.map(x => x.title), ['late', 'old', 'meet', 'timed', 'all day']); assert.match(r.list[0].late, /Dec 20, 2026/);
  });
  await ok('saxoboom: add and remind later; hidden from Claude', async () => {
    const db = fake([T({ id: 'one1', due: '2026-12-22' }), T({ id: 'ev01', type: 'event', due: '2026-12-22' })]);
    const a = await sx(db, 'add', { text: 'call Bruno tomorrow 3pm #work' }), t = db.rows[2].data;
    assert.strictEqual(a.title, 'call Bruno'); assert.strictEqual(a.when, 'Tomorrow, Dec 23, 2026, 3pm'); assert.strictEqual(t.due + t.time + t.listId, '2026-12-2315:00w');
    assert.strictEqual((await sx(db, 'later', { id: 'one1', minutes: 60 })).until, '12:15pm'); assert.strictEqual(db.get('one1').reminder, '2026-12-22T12:15');
    await assert.rejects(sx(db, 'later', { id: 'ev01', minutes: 60 }), /event/); await assert.rejects(sx(db, 'add', { text: ' ' }), /Type/); await assert.rejects(sx(db, 'nope', {}), /not found/);
    assert.ok(!/saxoboom/i.test(JSON.stringify(await answer({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, db, MS))));
  });
  if (process.env.TALLY_PG) await ok('supabase/claude.sql', async () => {
    const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
    const q = (sql, raw) => { const out = execFileSync('psql', [process.env.TALLY_PG, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim(); return raw ? out : JSON.parse(out || 'null'); };
    const lit = v => v === null || v === undefined ? 'null' : "'" + String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''") + "'", U = '00000000-0000-0000-0000-000000000001', U2 = '00000000-0000-0000-0000-000000000002', KEY = 'K'.repeat(32);
    q("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as 'select null::uuid'; create publication supabase_realtime;", true);
    const file = f => fs.readFileSync(path.join(__dirname, '../supabase', f), 'utf8'); q(file('schema.sql') + file('claude.sql') + file('claude.sql'), true); // twice: running it again is harmless
    const put = (u, d, kind = 'task') => q('insert into items(user_id,id,kind,data) values(' + [u, kind + ':' + d.id, kind, d].map(lit).join(',') + ')', true);
    q('insert into auth.users values (' + lit(U) + '),(' + lit(U2) + '); insert into claude_keys(user_id,hash,tz) values (' + lit(U) + ',' + lit(require('crypto').createHash('sha256').update(KEY).digest('hex')) + ",'Asia/Dubai')", true);
    put(U, { id: 'inbox', name: 'Tasks' }, 'list'); put(U, T({ id: 'mine1', title: 'mine', due: '2026-12-22', attachments: [{ id: 'f' }] })); put(U2, T({ id: 'other', title: 'someone else' }));
    ['payment', 'spend', 'note', 'doc', 'vault', 'msg', 'daynote', 'page', 'sdoc', 'ins', 'vacp', 'shiftcfg', 'invacct', 'kocard'].forEach(type => put(U, T({ id: 'p-' + type, type, title: 'SECRET' })));
    put(U, T({ id: 'lock1', locked: true, title: 'SECRET' })); put(U, T({ id: 'staff1', sdFor: 'a', title: 'SECRET' })); put(U, T({ id: 'staff2', insFor: 'a', title: 'SECRET' }));
    const as = 'set role anon; ', db = { read: async () => q(as + 'select claude_read(' + lit(KEY) + ')'), save: async (id, v, set, unset) => q(as + 'select claude_save(' + [KEY, id, v, set].map(lit).join(',') + ',array[' + unset.map(lit).join(',') + ']::text[])', true) };
    const seen = await db.read(); assert.deepStrictEqual(seen.items.map(x => x.data.id), ['mine1']); assert.strictEqual(seen.hidden, 2); assert.strictEqual(seen.items[0].files, 1); assert.ok(!/SECRET/.test(JSON.stringify(seen)));
    assert.strictEqual(q(as + "select claude_read('" + 'x'.repeat(32) + "')"), null);
    const SK = 'S'.repeat(32); q('insert into saxo_keys(user_id,hash,tz) values (' + lit(U2) + ',' + lit(require('crypto').createHash('sha256').update(SK).digest('hex')) + ",'Asia/Dubai')", true);
    assert.deepStrictEqual(q(as + 'select claude_read(' + lit(SK) + ')').items.map(x => x.data.id), ['other']); // Saxoboom's own key, that person's data only
    q('delete from saxo_keys', true); assert.strictEqual(q(as + 'select claude_read(' + lit(SK) + ')'), null);
    assert.throws(() => q(as + 'select * from saxo_keys', true)); assert.throws(() => q(as + 'select * from claude_who(' + lit(KEY) + ')', true));
    assert.throws(() => q(as + 'select * from claude_keys', true)); assert.throws(() => q(as + 'select * from items', true));
    for (const id of ['p-payment', 'p-sdoc', 'staff1', 'lock1', 'other']) assert.strictEqual(await db.save(id, '1', { title: 'x' }, []), 'missing');
    await assert.rejects(db.save('mine1', seen.items[0].v, { type: 'payment' }, []), /not allowed/); await assert.rejects(db.save('mine1', seen.items[0].v, { attachments: [] }, []), /not allowed/); await assert.rejects(db.save('mine1', seen.items[0].v, {}, ['id']), /not allowed/);
    await assert.rejects(db.save('newp', null, { id: 'newp', type: 'payment' }, []), /bad item/);
    assert.strictEqual(await db.save('p-payment', null, { id: 'p-payment', title: 'x' }, []), 'changed');
    const id = (await go(db, 'add_task', { title: 'It’s "new"', due: '2026-12-24' })).added.id;
    await go(db, 'update_item', { id, time: '15:00', notes: "o'clock" }); await go(db, 'complete_task', { id }); await go(db, 'reopen_task', { id }); await go(db, 'snooze_task', { id, until: '2026-12-26' });
    await go(db, 'delete_item', { id, confirmed: true }); await go(db, 'restore_item', { id }); assert.strictEqual((await go(db, 'get_item', { id })).due, '2026-12-26');
    const ev = (await go(db, 'add_event', { title: 'Weekly', date: '2026-12-22', repeat: { every: 'week' } })).added.id; await go(db, 'change_one_date', { id: ev, date: '2026-12-29', action: 'move', to: '2026-12-30' }); await go(db, 'change_one_date', { id: ev, date: '2027-01-05', action: 'cancel' });
    await go(db, 'complete_task', { id: 'mine1' }); assert.strictEqual(q("select jsonb_array_length(data->'attachments') from items where id='task:mine1'"), 1);
    assert.strictEqual(await db.save('mine1', seen.items[0].v, { title: 'stale' }, []), 'changed');
  });
  console.log('ok ' + n + ' checks' + (process.env.TALLY_PG ? ' (with the database)' : ''));
})().catch(e => { console.error(e); process.exit(1); });
