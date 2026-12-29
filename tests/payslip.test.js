const assert = require('assert'), P = require('../src/payslip.js'); let n = 0; const ok = (name, f) => { f(); n++; };
ok('amount in words', () => { assert.strictEqual(P.words(7057.69), 'Seven Thousand Fifty Seven UAE Dirhams and Sixty Nine Fils'); assert.strictEqual(P.words(1), 'One UAE Dirham'); assert.strictEqual(P.words(1200000.05), 'One Million Two Hundred Thousand UAE Dirhams and Five Fils'); assert.strictEqual(P.words(0), 'Zero UAE Dirhams'); assert.strictEqual(P.words(19999.995), 'Twenty Thousand UAE Dirhams'); });
ok('split like the salary, and always adds up to what was paid', () => {
  assert.deepStrictEqual(P.split(1000, 0, 60000, 20000), { basic: 750, housing: 250 }); assert.deepStrictEqual(P.split(1000, 0, 0, 0), { basic: 1000, housing: 0 });
  for (const [paid, off] of [[7057.69, 0], [3333.33, 500], [0.01, 0]]) { const s = Object.assign(P.split(paid, off, 50000, 17000), { off }); assert.strictEqual(P.net(s), paid); }
});
ok('IBAN check digits', () => { assert.ok(P.iban('AE07 0331 2345 6789 0123 456')); assert.ok(!P.iban('AE08 0331 2345 6789 0123 456')); assert.ok(!P.iban('AE07 0331')); assert.ok(P.iban('GB82 WEST 1234 5698 7654 32')); });
ok('a PDF with a page per slip', () => { const s = { company: 'Test (Branch)', address: 'Street 1\nCity', period: 'X', name: 'JOSÉ 김', basic: 1, housing: 0 }; const t = Buffer.from(P.pdf([s, s])).toString('latin1'); assert.ok(t.startsWith('%PDF-1.4') && t.includes('/Count 2') && t.includes('Test \\(Branch\\)') && t.includes('JOS\xc9 ?')); });
ok('logo and the no-signature line', () => { const t = Buffer.from(P.pdf([{ company: 'T', period: 'X', name: 'A', basic: 1 }], 'T', { data: Buffer.from('\xff\xd8jpeg', 'latin1').toString('base64'), w: 280, h: 70 })).toString('latin1'); assert.ok(t.includes('/Logo 8 0 R') && t.includes('\xff\xd8jpeg') && t.includes('/Logo Do') && t.includes('does not require a signature')); });
ok('housing and deductions only when there are some', () => {
  const t = x => Buffer.from(P.pdf([Object.assign({ company: 'T', period: 'X', name: 'A', basic: 100, housing: 0 }, x)])).toString('latin1');
  assert.ok(!/ousing|educt|Gross|orking/.test(t())); assert.ok(/Housing allowance/.test(t({ housing: 20 })) && /Basic salary/.test(t({ housing: 20 }))); assert.ok(/Deductions/.test(t({ off: 5, why: 'Phone' })) && /Phone/.test(t({ off: 5, why: 'Phone' })) && /AED 95\.00/.test(t({ off: 5 })));
});
console.log('payslip: ' + n + ' passed');
