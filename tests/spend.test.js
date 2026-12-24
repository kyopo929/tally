// node tests/spend.test.js — checks reading bank texts and the Spending add box.
'use strict';
const assert = require('assert');
const { parseBank, parseQuick, categorize, parseBofA, bofaMatch, parseEnbd, enbdMatch, acctLike } = require('../src/spend.js');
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
// Words of a made-up Emirates NBD statement as pdf.js gives them (x, y from the bottom-left; w = width)
const W = (p, x, y, w, s) => ({ p, x, y, w, s });
const enbd = [
  W(1, 291, 559, 47, 'Account No.'), W(1, 367, 559, 58, '1019990001234'),
  W(1, 58, 473, 188, 'STATEMENT OF ACCOUNT FOR THE PERIOD OF'), W(1, 289, 473, 46, '01 Dec 2026'), W(1, 390, 473, 8, 'to'), W(1, 491, 473, 46, '07 Dec 2026'),
  W(1, 52, 433, 17, 'Date'), W(1, 167, 432, 44, 'Description'), W(1, 306, 432, 24, 'Debits'), W(1, 390, 434, 28, 'Credits'), W(1, 502, 434, 31, 'Balance'),
  W(1, 37, 415, 45, '06 Dec 2026'), W(1, 102, 415, 145, 'CARD NO.4439********1111 Bay Avenue'), W(1, 102, 406, 153, 'Dubai:AE 123456 04-12-2026 149.50,AED'), W(1, 307, 415, 23, '-149.5'), W(1, 496, 415, 44, '1000.00 Cr'),
  W(1, 37, 377, 45, '05 Dec 2026'), W(1, 102, 377, 168, 'CARD NO.443913XXXXXX1111 CARREFOUR'), W(1, 102, 368, 56, 'MARKET BURJ'), W(1, 170, 368, 13, 'DAI'), W(1, 201, 368, 68, 'DX AE 1047**** **-'), W(1, 102, 358, 56, '**-2026 222222'), W(1, 307, 377, 23, '-12.58'), W(1, 496, 377, 44, '1149.50 Cr'),
  W(1, 37, 218, 45, '03 Dec 2026'), W(1, 102, 218, 140, 'MOBILE BANKING TRANSFER FROM'), W(1, 102, 209, 123, 'A FRIEND'), W(1, 102, 200, 134, 'AE000260000000000000001 RefNo:-'), W(1, 102, 191, 57, 'ABC123DEF456'), W(1, 394, 218, 18, '3000'), W(1, 496, 218, 44, '1162.08 Cr'),
  W(1, 489, 91, 6, '1'), W(1, 516, 91, 3, '/'), W(1, 540, 91, 6, '2'),
  W(1, 20, 36, 251, 'This is an electronically generated statement, hence does not require a'),
  W(2, 52, 646, 17, 'Date'), W(2, 167, 645, 44, 'Description'), W(2, 306, 645, 24, 'Debits'), W(2, 390, 647, 28, 'Credits'), W(2, 502, 647, 31, 'Balance'),
  W(2, 37, 629, 45, '03 Dec 2026'), W(2, 102, 629, 169, 'CARD NO.443913XXXXXX1111 THE CHEESE'), W(2, 102, 620, 57, 'CAKE FACTOR'), W(2, 168, 620, 30, 'YDUBAI'), W(2, 215, 620, 54, 'AE 0006**** **-'), W(2, 102, 611, 56, '**-2026 333333'), W(2, 310, 629, 16, '-240'), W(2, 496, 629, 44, '-1837.92 Cr'),
  W(2, 37, 511, 45, '01 Dec 2026'), W(2, 102, 511, 141, 'RMA 202612010006B98111715471850'), W(2, 102, 501, 169, '202612010006B98111 715471850 AED 110.00'), W(2, 310, 511, 16, '-110'), W(2, 496, 511, 44, '2077.92 Cr'),
  W(2, 37, 471, 45, '01 Dec 2026'), W(2, 102, 471, 168, 'CARD NO.443913XXXXXX1111 MCDONALDS-'), W(2, 102, 462, 33, 'DUBAI MALL 2 DUBAI AE 0050**** **-'), W(2, 102, 453, 56, '**-2026 444444'), W(2, 309, 471, 18, '-58.75'), W(2, 496, 471, 44, '2187.92 Cr'),
  W(2, 489, 91, 6, '2'), W(2, 516, 91, 3, '/'), W(2, 540, 91, 6, '2')
];
ok('Emirates NBD statement PDF', () => {
  const r = parseEnbd(enbd);
  assert.strictEqual(r.acctNo, '1019990001234'); assert.strictEqual(r.from, '2026-12-01'); assert.strictEqual(r.to, '2026-12-07');
  assert.deepStrictEqual(r.rows.map(x => x.name), ['Bay Avenue', 'Carrefour', 'The Cheese Cake Factory', 'Bank transfer', "McDonald's"]);
  assert.deepStrictEqual(r.rows.map(x => x.amount), [149.5, 12.58, 240, 110, 58.75]);
  assert.deepStrictEqual(r.rows.map(x => x.cat), ['Other', 'Groceries', 'Dining', 'Transfers', 'Dining']);
  assert.strictEqual(r.rows[0].day, '2026-12-06'); assert.strictEqual(r.rows[0].txDay, '2026-12-04'); assert.strictEqual(r.rows[0].card, '1111');
  assert.strictEqual(r.rows[1].ref, 'c1111-222222-1258'); assert.strictEqual(r.rows[1].txDay, null);
  assert.ok(r.rows.every(x => x.kind === 'out'));
  assert.strictEqual(r.moneyIn.length, 1); assert.strictEqual(r.moneyIn[0].amount, 3000); // the transfer in isn't spending
  assert.strictEqual(parseEnbd([W(1, 10, 10, 10, 'hello')]), null);
});
ok('Emirates NBD line matches a text or a typed expense', () => {
  const row = { kind: 'out', amount: 12.58, day: '2026-12-05', txDay: null, card: '1111' };
  const items = [{ id: 'a', kind: 'out', amt: 12.58, cur: 'AED', day: '2026-12-04', acct: 'card:2222' }, { id: 'b', kind: 'out', amt: 12.58, cur: 'AED', day: '2026-12-04', acct: 'card:1111' }, { id: 'c', kind: 'out', amt: 12.5, cur: 'AED', day: '2026-12-05' }];
  assert.strictEqual(enbdMatch(row, items).id, 'b');                   // the same card wins
  assert.strictEqual(enbdMatch(row, items, new Set(['b'])).id, 'a');
  assert.strictEqual(enbdMatch(row, [items[2]]), null);                // 8 fils off isn't the same purchase
  assert.strictEqual(enbdMatch({ kind: 'out', amount: 149.5, day: '2026-12-06', txDay: '2026-12-04', card: '1111' }, [{ id: 'd', kind: 'out', amt: 149.5, cur: 'AED', day: '2026-12-01' }]), null); // the shop's date is known: must be within a day
  assert.strictEqual(enbdMatch({ kind: 'out', amount: 47.67, day: '2026-12-05', card: '1111' }, [{ id: 'e', kind: 'out', amt: 12.99, cur: 'USD', day: '2026-12-03' }]).id, 'e'); // a dollar charge
  assert.ok(acctLike('101XXX04XXX01', '1012220412301')); assert.ok(!acctLike('101XXX04XXX01', '1012271114701'));
});
ok('ignoring bank texts that aren\u2019t spending', () => {
  const { ignoreText, textWords, mustSee } = require('../src/spend.js');
  const all = { on: true }, w = (t, x) => ({ w: textWords(t), x });
  const buy = 'Purchase of AED 300.04 with Debit Card ending 8938 at STEAMGAMES.COM 4259522, 912-1844160. Avl Balance is AED 17,480.40.';
  const promo = 'Enjoy 20% off at Noon with your Emirates NBD card! Valid until 31 Dec 2026. T&Cs apply: https://enbd.co/x1';
  const promo2 = 'Enjoy 35% off at Noon with your Emirates NBD card! Valid until 15 Jan 2027. T&Cs apply: https://enbd.co/zz9';
  const loan = 'Get a personal loan with rates from 5.49%. Apply now on ENBD X.';
  const due = 'Your Credit Card ending 1234 statement is ready. Total due AED 500.00, due date 12/01/2027.';
  // spending is never ignored, whatever was learned
  assert.strictEqual(ignoreText(buy, { on: true, drop: [w(buy, 1)] }), '');
  // nothing learned, nothing switched on: everything stays
  assert.strictEqual(ignoreText(promo, {}), ''); assert.strictEqual(ignoreText(promo, null), '');
  // the switch: offers go, texts that matter stay
  assert.strictEqual(ignoreText(promo, all), 'all'); assert.strictEqual(ignoreText(loan, all), 'all');
  for (const t of [due, 'Your transaction of AED 90.00 at NOON was declined due to insufficient balance.', 'We noticed a suspicious login. Call us if this was not you.', 'Your card has been blocked.', 'AED 500 transferred to Ravi via Aani.', 'Your Emirates ID on file expires soon. Update it in the app.', 'Salik: your balance is low, please recharge'])
    { assert.strictEqual(ignoreText(t, all), '', t); }
  // learned without the switch: the same offer with other numbers goes, a different one stays
  assert.strictEqual(ignoreText(promo2, { drop: [w(promo)] }), 'same'); assert.strictEqual(ignoreText(loan, { drop: [w(promo)] }), '');
  // one you kept or brought back wins
  assert.strictEqual(ignoreText(promo2, { on: true, drop: [w(promo)], keep: [w(promo2)] }), '');
  // important ones only when you pressed Ignore on that kind
  assert.ok(mustSee(due)); assert.strictEqual(ignoreText(due, { on: true, drop: [w(due)] }), ''); assert.strictEqual(ignoreText(due.replace('500.00', '812.10'), { drop: [w(due, 1)] }), 'same');
  // Arabic
  assert.strictEqual(ignoreText('\u0627\u062d\u0635\u0644 \u0639\u0644\u0649 \u062e\u0635\u0645 20% \u0627\u0644\u064a\u0648\u0645', { drop: [w('\u0627\u062d\u0635\u0644 \u0639\u0644\u0649 \u062e\u0635\u0645 35% \u0627\u0644\u064a\u0648\u0645')] }), 'same');
});
ok('an offer isn\u2019t a purchase', () => {
  assert.strictEqual(parseBank('Use your Credit Card by 31 Dec 2026 for a purchase of AED 500 and win a trip to Paris!'), null);
  assert.strictEqual(parseBank('Your Credit Card XXXX1234 was used for AED 50.00 at FREE ZONE CAFE on 03/12/2026').amount, 50);
  assert.strictEqual(parseBank('AED 50.00 spent on your card 1234 at WIN MART').amount, 50);
});
console.log('spend tests passed: ' + n);
