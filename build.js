// Builds Tally: puts src/ together into index.html (and copies the Windows app's Wishlist scanner to scan.js).
// Vercel runs it on every deploy (vercel.json buildCommand); run `node build.js` yourself only to try the app locally.
const fs = require('fs');
const read = f => fs.readFileSync(f, 'utf8');
let s = read('src/shell.html');
[['/*CSS*/', 'src/app.css'], ['/*SKINS*/', 'src/skins.css'], ['/*PARSER*/', 'src/parser.js'], ['/*KOREAN*/', 'src/korean.js'], ['/*KOPACKS*/', 'src/korean-packs.js'],
 ['/*SPEND*/', 'src/spend.js'], ['/*SALARY*/', 'src/salary.js'], ['/*SPELLING*/', 'src/spelling.js'], ['/*INVEST*/', 'src/invest.js'], ['/*WISH*/', 'src/wish.js'],
 ['/*SHIFTS*/', 'src/shifts.js'], ['/*VACATION*/', 'src/vacation.js'], ['/*STAFF*/', 'src/staff.js'], ['/*APPT*/', 'src/appt.js'], ['/*SHEET*/', 'src/sheet.js'], ['/*PAYSLIP*/', 'src/payslip.js'], ['/*RENAME*/', 'src/rename.js'], ['/*APP*/', 'src/app.js']]
  .forEach(([mark, file]) => { s = s.split(mark).join(read(file)); }); // split/join: every copy of the mark, and no $ surprises
const built = new Date().toISOString().slice(0, 19) + 'Z';
s = s.split('/*BUILT*/').join(built);
fs.writeFileSync('version.json', JSON.stringify({ built }) + '\n'); // an open Tally reads this to see that a newer page is out
fs.writeFileSync('index.html', s);
console.log(s.length);
// The Windows app's Wishlist scanner, also served at /scan.js so it can use the newest one without a reinstall
fs.writeFileSync('scan.js', read('src/scan.js')); // kept in src/: Vercel doesn't upload desktop-app/ (.vercelignore)
// BK Orders: its own page (bk.html), opened in a frame inside Tally the first time you visit it
fs.writeFileSync('bk.html', read('src/bk/shell.html').split('/*BKCSS*/').join(read('src/bk/app.css')).split('/*BKAPP*/').join(read('src/bk/packing.js') + read('src/bk/app.js') + read('src/bk/compare.js') + read('src/bk/follow.js')));
