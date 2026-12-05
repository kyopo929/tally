// node tests/spend.test.js — checks reading bank texts and the Spending add box.
'use strict';
const assert = require('assert');
const { parseBank, parseQuick, categorize, parseBofA, bofaMatch } = require('../src/spend.js');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };

ok('card purchase (Emirates NBD)', () => {
  const r = parseBank('Purchase of AED 300.04 with Debit Card ending 8938 at STEAMGAMES.COM 4259522, 912-1844160. Avl Balance is AED 17,480.40.  Pls refer stmt for exact amt.');
  assert.deepStrictEqual(r, { kind: 'out', amount: 300.04, cur: 'AED', name: 'Steamgames.com', cat: 'Entertainment', acct: 'card:8938', acctLabel: 'Debit card …8938' });
});
ok('account debit: transfer to beneficiaries', () => {
  const r = parseBank('AED 72,885.58 has been debited from your account no. 101XXX04XXX01 DTB 1115261126453483 TO VARIOUS BENEFICIARIES AED. The available balance is AED 145,670.37.');
  assert.strictEqual(r.kind, 'out'); assert.strictEqual(r.amount, 72885.58); assert.strictEqual(r.acct, 'acct:101XXX04XXX01');
  assert.strictEqual(r.name, 'To Various Beneficiaries'); assert.strictEqual(r.cat, 'Transfers'); assert.strictEqual(r.acctLabel, 'Account …XXX01');
});
ok('bank fee', () => {
  const r = parseBank('AED 15.00 has been debited from your account no. 101XXX04XXX01 DTB TT CORR FEE 1115271126471273 AED 15.00. The available balance is AED 70,843.38.');
  assert.strictEqual(r.amount, 15); assert.strictEqual(r.cat, 'Bank fees'); assert.strictEqual(r.name, 'Bank fee');
});
ok('money in and refunds', () => {
  const r = parseBank('AED 5,000.00 has been credited to your account no. 101XXX04XXX01 SALARY NOV. The available balance is AED 9,000.00.');
  assert.strictEqual(r.kind, 'in'); assert.strictEqual(r.amount, 5000);
  const f = parseBank('Refund of AED 49.00 with Credit Card ending 1234 at AMAZON.AE. Avl Cr. limit is AED 10,000.00');
  assert.strictEqual(f.kind, 'in'); assert.strictEqual(f.acct, 'card:1234'); assert.strictEqual(f.name, 'Amazon.ae');
});
ok('foreign currency and ATM', () => {
  const r = parseBank('Purchase of USD 12.99 with Credit Card ending 4321 at NETFLIX.COM. Avl Cr. Limit is AED 9,000.00');
  assert.strictEqual(r.cur, 'USD'); assert.strictEqual(r.cat, 'Entertainment');
  const a = parseBank('Cash withdrawal of AED 500.00 with Debit Card ending 8938 at ATM DUBAI MALL. Avl Balance is AED 1,000.00');
  assert.strictEqual(a.cat, 'Cash'); assert.strictEqual(a.name, 'Cash withdrawal');
});
ok('not a transaction', () => {
  assert.strictEqual(parseBank('Your OTP for AED 300.00 is 123456'), null);
  assert.strictEqual(parseBank('Your statement is ready'), null);
  assert.strictEqual(parseBank('Transaction of AED 50.00 with Debit Card ending 8938 was declined'), null);
});
ok('categories', () => {
  assert.strictEqual(categorize('CARREFOUR MOE'), 'Groceries');
  assert.strictEqual(categorize('TALABAT'), 'Dining');
  assert.strictEqual(categorize('ENOC 1023'), 'Fuel');
  assert.strictEqual(categorize('CAREEM RIDE'), 'Transport');
  assert.strictEqual(categorize('DEWA'), 'Bills');
  assert.strictEqual(categorize('Parent gift'), 'Other');
});
ok('add box', () => {
  assert.deepStrictEqual(parseQuick('45 lunch'), { kind: 'out', amount: 45, cur: 'AED', name: 'Lunch', via: 'Cash', cat: 'Other' });
  const c = parseQuick('carrefour 120.50 card'); assert.strictEqual(c.amount, 120.5); assert.strictEqual(c.via, 'BofA Visa'); assert.strictEqual(c.cat, 'Groceries');
  assert.strictEqual(parseQuick('+500 cash gift').kind, 'in');
  assert.strictEqual(parseQuick('usd 20 taxi').cur, 'USD');
  assert.strictEqual(parseQuick('lunch'), null);
});
ok('other banks: card texts in other word orders', () => {
  let r = parseBank('Your Credit Card XXXX1234 was used for AED 50.00 at TALABAT on 03/12/2026 10:12. Available limit AED 9,950.00');
  assert.deepStrictEqual(r, { kind: 'out', amount: 50, cur: 'AED', name: 'Talabat', cat: 'Dining', acct: 'card:1234', acctLabel: 'Credit card …1234' });
  r = parseBank('AED 50.00 was spent on your Credit Card ending 1234 at SPINNEYS. Available limit AED 9,000'); assert.strictEqual(r.name, 'Spinneys'); assert.strictEqual(r.acct, 'card:1234');
  r = parseBank('Thank you for using your card ending 1234 for AED 89.50 at NOON.COM on 03-12-2026'); assert.strictEqual(r.amount, 89.5); assert.strictEqual(r.name, 'Noon.com');
  r = parseBank('Transaction of AED 120.00 at SPINNEYS on your card ending with 5678'); assert.strictEqual(r.acct, 'card:5678'); assert.strictEqual(r.cat, 'Groceries');
  r = parseBank('Refund of AED 49.00 has been credited to your credit card ending 1234 from AMAZON'); assert.strictEqual(r.kind, 'in'); assert.strictEqual(r.name, 'Amazon');
});
ok('money in without "your" (head office funding)', () => {
  const r = parseBank('AED 277,500.15 has been credited to account 101XXX04XXX01. Current balance is AED 300,000.00');
  assert.strictEqual(r.kind, 'in'); assert.strictEqual(r.amount, 277500.15); assert.strictEqual(r.acct, 'acct:101XXX04XXX01');
});
ok('card bills are not spending', () => {
  assert.strictEqual(parseBank('Payment of AED 5,000.00 has been received towards your credit card ending 1234. Thank you'), null);
  assert.strictEqual(parseBank('Your credit card ending 1234 statement: total amount due AED 4,500. Minimum payment due AED 225 by 25/12/2026'), null);
  assert.strictEqual(parseBank('Payment of AED 500.00 to your Credit Card ending 1234 has been received'), null);
});
ok('low balance: Salik and Darb', () => {
  const { lowBalance } = require('../src/spend.js');
  assert.deepStrictEqual(lowBalance('Your Salik balance is low (AED 20). Please recharge to avoid fines.', 'SALIK'), { service: 'Salik' });
  assert.deepStrictEqual(lowBalance('Dear customer, your account balance is below AED 50. Top up now', 'DARB'), { service: 'Darb' });
  assert.strictEqual(lowBalance('Salik trip charged AED 4 at Al Barsha gate', 'SALIK'), null);
});
ok('BofA card statement CSV', () => {
  const csv = 'Posted Date,Reference Number,Payee,Address,Amount\n' +
    '12/03/2026,74382316336031156854203,"Amazon Retail DUBAI","",-30.05\n' +
    '12/01/2026,24036386334071924628869,"PAYPAL *TWITCHINTER 402-935-7733 CA","402-935-7733  CA ",-38.90\n' +
    '12/01/2026,24007046335920029005247,"EMIRATES 1762219483565WWW.EMIRATES.NY","WWW.EMIRATES. NY ",-1730.18\n' +
    '11/25/2026,24011346328100167042693,"WESTLAKE HIGH SCHOOL I RAISE.SNAP.APCA","RAISE.SNAP.AP CA ",-104.00\n' +
    '11/13/2026,74382316316004107275400,"THE GUILD RESTAURANTS LIMDUBAI","",-470.88\n' +
    '11/12/2026,74073446316100128700019,"ZOHO* ZOHO-ZOHO CORP DUBAI","",-308.82\n' +
    '11/10/2026,12345,"PAYMENT - THANK YOU","",2500.00\n' +
    '11/09/2026,22222,"AMAZON.COM REFUND","",15.00\n';
  const r = parseBofA(csv);
  assert.deepStrictEqual(r.rows.map(x => x.name), ['Amazon Retail', 'Twitch', 'Emirates', 'Westlake High School', 'The Guild Restaurants', 'Zoho', 'Amazon.com Refund']);
  assert.deepStrictEqual(r.rows.map(x => x.cat).slice(0, 5), ['Shopping', 'Entertainment', 'Travel', 'Other', 'Dining']);
  assert.strictEqual(r.rows[0].day, '2026-12-03'); assert.strictEqual(r.rows[0].amount, 30.05); assert.strictEqual(r.rows[0].ref, '74382316336031156854203');
  assert.strictEqual(r.rows[6].kind, 'in');
  assert.strictEqual(r.skipped.length, 1); // the card payment
  assert.strictEqual(parseBofA('hello'), null);
});
ok('BofA line matches an expense typed in by hand, a few cents off', () => {
  const row = { kind: 'out', amount: 43.89, day: '2026-12-02' };
  const items = [{ id: 'a', kind: 'out', amt: 43.85, cur: 'USD', day: '2026-12-01' }, { id: 'b', kind: 'out', amt: 161, cur: 'AED', day: '2026-11-28' }, { id: 'c', kind: 'out', amt: 43.89, cur: 'USD', day: '2026-11-20' }];
  assert.strictEqual(bofaMatch(row, items).id, 'a');
  assert.strictEqual(bofaMatch(row, items, new Set(['a'])).id, 'b'); // AED 161 ≈ $43.87
  assert.strictEqual(bofaMatch(row, [items[2]]), null);               // too many days before
  assert.strictEqual(bofaMatch({ kind: 'out', amount: 50, day: '2026-12-02' }, [items[0]]), null);
});
console.log('spend tests passed: ' + n);
