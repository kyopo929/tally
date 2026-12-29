// node tests/staff.test.js — checks reading pasted staff lists and matching names (made-up people and numbers).
'use strict';
const assert = require('assert');
const S = require('../src/staff.js');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };
ok('columns in any order, by heading', () => {
  const r = S.parse('Passport No\tTitle\tEmirates ID Number\tPassport Expiry Date\tVisa Expiry\tUID\tCompany\tEmergency Contact\nN1234567\tAmy Test\t784199012345671\t1/28/2030\t2027-05-01\t998877\tWET Design\tBo 050 1');
  assert.ok(r.header); assert.deepStrictEqual(r.rows[0], { name: 'Amy Test', org: 'WET', pass: 'N1234567', eid: '784-1990-1234567-1', passExp: '2030-01-28', visaExp: '2027-05-01', visa: '998877' });
});
ok('first and last name columns; a wrong Emirates ID is reported and left out', () => {
  const r = S.parse('First Name\tLast Name\tEID\nAmy\tTest\t784-1990-12'); assert.strictEqual(r.rows[0].name, 'Amy Test'); assert.ok(!r.rows[0].eid); assert.strictEqual(r.bad.length, 1);
});
ok('status words and issue dates are not numbers', () => {
  const r = S.parse('Name\tPassport\tPassport Issue Date\tEmirates ID Copy\nAmy\tReceived\t1/1/2020\tyes'); assert.deepStrictEqual(r.rows[0], { name: 'Amy', org: '' });
});
ok('no header: the old order still works, numbers by shape', () => {
  const r = S.parse('Amy Test\tWET\t01/28/27\t2028-03-02\thttps://x.y/z\twaiting\nBo Test\tDULSCO\t\t2028-03-02\tP7654321\t784-1990-1234567-1\t201/2024/1234567');
  assert.deepStrictEqual(r.rows[0], { name: 'Amy Test', org: 'WET', docs: 'https://x.y/z', note: 'waiting', visaExp: '2027-01-28', passExp: '2028-03-02' });
  assert.deepStrictEqual(r.rows[1], { name: 'Bo Test', org: 'DULSCO', pass: 'P7654321', eid: '784-1990-1234567-1', visa: '201/2024/1234567', passExp: '2028-03-02' });
});
ok('dates', () => { assert.strictEqual(S.date('28/01/2027'), '2027-01-28'); assert.strictEqual(S.date('28 Jan 2027'), '2027-01-28'); assert.strictEqual(S.date('Jan 28, 2027'), '2027-01-28'); assert.strictEqual(S.date('2/30/2027'), ''); });
ok('a day-first list is read day first all the way', () => { const r = S.parse('Name\tVisa Expiry\nAmy\t05/01/2027\nBo\t28/01/2027'); assert.strictEqual(r.rows[0].visaExp, '2027-01-05'); });
ok('a CSV file, headings under a title line, commas and line breaks in cells', () => {
  const r = S.parse('\ufeffStaff list\n"Title","Passport No","Emirates ID","Notes"\r\n"Tester, Amy","N1234567","784199012345671","one\ntwo"\r\n"Bo","N7654321","",""'); assert.strictEqual(r.rows.length, 2);
  assert.deepStrictEqual(r.rows[0], { name: 'Tester, Amy', org: '', pass: 'N1234567', eid: '784-1990-1234567-1', note: 'one two' });
});
ok('Excel day numbers and long numbers', () => { const r = S.parse('Name\tVisa Expiry\tEID\nAmy\t46415\t7.84199012345671E+14'); assert.strictEqual(r.rows[0].visaExp, '2027-01-28'); assert.strictEqual(r.rows[0].eid, '784-1990-1234567-1'); });
ok('phone numbers all look the same', () => {
  for (const x of ['501234567', '0501234567', '050 123 4567', '+971 50 123 4567', '00971501234567', '971-50-1234567', '+971 (0)50 123 4567']) assert.strictEqual(S.phone(x), '+971501234567', x);
  assert.strictEqual(S.phone('04 123 4567'), '+97141234567'); assert.strictEqual(S.phone('+1 (213) 555-0100'), '+12135550100'); assert.strictEqual(S.phone('001 213 555 0100'), '+12135550100');
  assert.strictEqual(S.phone('919876543210'), '+919876543210'); assert.strictEqual(S.phone('639171234567'), '+639171234567'); assert.strictEqual(S.phone('12135550100'), '+12135550100');
  assert.strictEqual(S.phone('971501234567'), '+971501234567'); assert.strictEqual(S.phone('41234567'), '+97141234567'); assert.strictEqual(S.phone('555 0100'), '+9715550100'); assert.strictEqual(S.phone('2135550100'), '+9712135550100'); assert.strictEqual(S.phone('ask Bo'), 'ask Bo'); assert.strictEqual(S.phone(''), '');
});
ok('missing info: all of it for WET, documents only for DULSCO, unknown is not missing', () => {
  const x = { passNo: false, pass: true, eidNo: null, docs: true, visaNo: true, start: false, job: true, site: true, phone: true, nat: true, dob: true };
  assert.deepStrictEqual(S.missing(Object.assign({ org: 'WET' }, x)), ['passNo', 'start']); assert.deepStrictEqual(S.missing(Object.assign({ org: 'DULSCO' }, x)), ['passNo']);
});
ok('a number Excel cut short is blank, a full one is read', () => { assert.strictEqual(S.phone('9.71553E+11'), ''); assert.strictEqual(S.phone('9.71501234567E+11'), '+971501234567'); });
ok('nationality', () => {
  assert.strictEqual(S.nat('INDIAN'), 'India'); assert.strictEqual(S.nat(' philippines '), 'Philippines'); assert.strictEqual(S.nat('U.S.A.'), 'United States'); assert.strictEqual(S.nat('Atlantis'), 'Atlantis');
  const l = S.natList(['Indian', 'Atlantis']); assert.ok(l.includes('Atlantis') && l.filter(x => x === 'India').length === 1);
});
ok('copied straight from the SharePoint list: no headings, whole numbers', () => {
  const row = (n, eid, ph) => [n, '[object Object]', '11/10/2025;2025-11-10T08:00:00Z', 'WET', 'Technician', 'Site', 'P0000001', '2/22/2032;2032-02-22T08:00:00Z', '201/2025/1', eid, '12/24/2027;2027-12-24T08:00:00Z', '"/:b:/r/x?d=1", "Amy"', 'Philipines', '', '11/16/1978;1978-11-16T08:00:00Z', 'Active', ph].join('\t');
  const r = S.parse([row('Amy_Tester', '784-1978-0000001-6', '+971501234567'), row('Bo_Sample', '487-1978-0000001-6', ''), ['Cy New', '', ';', 'Third Party', 'Technician', 'Site', '', ';', '', '', ';', '', '', '', ';', 'Inactive', ''].join('\t')].join('\n'));
  assert.deepStrictEqual(r.rows[0], { name: 'Amy Tester', org: '', start: '2025-11-10', job: 'Technician', site: 'Site', pass: 'P0000001', passExp: '2032-02-22', visa: '201/2025/1', eid: '784-1978-0000001-6', visaExp: '2027-12-24', nat: 'Philippines', dob: '1978-11-16', phone: '+971501234567' });
  assert.ok(!r.rows[1].eid && !r.rows[1].phone); assert.strictEqual(r.bad.length, 1); assert.deepStrictEqual(r.rows[2], { name: 'Cy New', org: '', job: 'Technician', site: 'Site' });
});
ok('names', () => {
  const P = [{ title: 'Youngchul Test', org: 'WET' }, { title: 'Mo Juber', org: 'WET' }, { title: 'Mo Javed', org: 'WET' }, { title: 'Dewan Mia', org: 'WET' }, { title: 'Dewan Mia', org: 'DULSCO' }, { title: 'Shahjahan', org: 'WET' }];
  const m = (name, org) => { const x = S.match({ name, org: org || '' }, P); return x && P.indexOf(x); };
  assert.strictEqual(m('Young Chul Test'), 0); assert.strictEqual(m('Juber'), 1); assert.strictEqual(m('Dewan Mia'), null); assert.strictEqual(m('Dewan Mia', 'DULSCO'), 4);
  assert.strictEqual(m('Mohammed Shahjahan Khan'), 5); assert.strictEqual(m('Nobody Here'), null);
});
ok('mismatch', () => { assert.ok(S.mismatch({ visa: '2027-01-01', eid: '2027-02-01' })); assert.ok(!S.mismatch({ visa: '2027-01-01', eid: '2027-01-01' })); assert.ok(!S.mismatch({ visa: '2027-01-01' })); });
ok('projects', () => {
  const T = S.projects(null, ['TDF', 'Saadiyat', '', 'BD', 'saadiyat ', 'The Dubai Fountain']);
  assert.deepStrictEqual(T.map(p => p.name), ['BD', 'Downtown', 'Saadiyat']); assert.deepStrictEqual(T[1].subs, ['TDF', 'BK', 'Opera']);
  for (const x of ['TDF', 'tdf', 'Downtown · TDF', 'Downtown - TDF', 'The Dubai Fountain']) assert.deepStrictEqual(S.place(x, T), { top: 'Downtown', sub: 'TDF', leaf: 'TDF' }, x);
  assert.deepStrictEqual(S.place('downtown', T), { top: 'Downtown', sub: '', leaf: 'Downtown' }); assert.strictEqual(S.place('', T), null); assert.strictEqual(S.place('Yas', T), null);
  const d = { was: 'Downtown', name: 'Downtown Dubai', up: null }, rows = [d, { was: 'TDF', name: 'Fountain', up: d }, { was: 'Saadiyat', name: 'Saadiyat', up: null }, { was: '', name: 'Yas', up: null }];
  const e = S.editProjects(rows, T);
  assert.deepStrictEqual(e.tree, [{ name: 'Downtown Dubai', subs: ['Fountain'] }, { name: 'Saadiyat', subs: [] }, { name: 'Yas', subs: [] }]);
  assert.deepStrictEqual(e.moved, { BD: '', Downtown: 'Downtown Dubai', TDF: 'Fountain', BK: 'Downtown Dubai', Opera: 'Downtown Dubai', Saadiyat: 'Saadiyat' });
  assert.ok(S.editProjects([d, { was: '', name: 'downtown dubai', up: null }], T).err); assert.ok(S.editProjects([{ name: ' ' }], T).err);
});
ok('a date in digits, either order', () => { assert.strictEqual(S.digits('2027-01-05', 'dmy'), '05/01/2027'); assert.strictEqual(S.digits('2027-01-05', 'mdy'), '01/05/2027'); assert.strictEqual(S.digits('', 'dmy'), ''); });
ok('legal names', () => {
  assert.strictEqual(S.fullName({ given: ' amy  jane', sur: 'Tester' }), 'AMY JANE TESTER'); assert.strictEqual(S.fullName({ given: 'Bo' }), 'BO'); assert.strictEqual(S.fullName({}), '');
  const r = S.parse('Name\tGiven names\tSurname\nAmy\tAmy Jane\tTester\nBo\tBO\t'); assert.deepStrictEqual(r.rows, [{ name: 'Amy', org: '', given: 'AMY JANE', sur: 'TESTER' }, { name: 'Bo', org: '', given: 'BO' }]);
  assert.strictEqual(S.parse('Given names\tSurname\nAmy Jane\tTester').rows[0].name, 'AMY JANE TESTER'); assert.strictEqual(S.parse('First name\tLast name\nAmy\tTester').rows[0].given, undefined);
  assert.strictEqual(S.goesBy({ title: 'Amy', given: 'AMY JANE', sur: 'TESTER' }), 'Amy'); assert.strictEqual(S.goesBy({ title: 'Amy Tester', given: 'AMY', sur: 'TESTER' }), ''); assert.strictEqual(S.goesBy({ title: 'Amy' }), '');
  const A = [{ title: 'Mo', given: 'AMY JANE', sur: 'TESTER' }, { title: 'Bo' }]; assert.strictEqual(S.match({ name: 'Amy Jane Tester' }, A), A[0]);
  assert.deepStrictEqual(S.missing({ org: 'DULSCO', legal: false }), ['legal']);
});
ok('same name in the passport', () => { assert.deepStrictEqual(S.sameName('Amy  Jane Tester'), { given: 'AMY JANE', sur: 'TESTER' }); assert.deepStrictEqual(S.sameName('Bo'), { given: 'BO', sur: '' }); });
console.log('staff: ' + n + ' passed');
