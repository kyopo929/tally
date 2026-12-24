/* Spending: reading bank texts and sorting expenses into categories. Pure functions, no DOM.
   Shown where /config.js lists features: ['spending'] (api/_cfg.js: the original site by default). */
(function (root) {
  const CATS = ['Groceries', 'Dining', 'Transport', 'Fuel', 'Bills', 'Shopping', 'Entertainment', 'Health', 'Travel', 'Family', 'Transfers', 'Bank fees', 'Cash', 'Other'];
  // First match wins; words are matched anywhere in the shop name or description (lower case)
  const RULES = [
    ['Bank fees', /\bfee\b|\bfees\b|\bcharges?\b|\bvat on\b|commission/],
    ['Cash', /\batm\b|cash withdrawal|withdrawal/],
    ['Transfers', /beneficiar|transfer|\btt\b|remittance|\bdtb\b|western union|exchange house|al ansari|lulu exchange/],
    ['Fuel', /\benoc\b|\beppco\b|adnoc|emarat|petrol|fuel|service station/],
    ['Groceries', /carrefour|lulu|spinneys|waitrose|choithram|union coop|co-?op|grandiose|kibsons|viva\b|nesto|west zone|al maya|supermarket|hypermarket|grocery|baqala|instashop|el grocer/],
    ['Dining', /talabat|deliveroo|careem food|noon food|zomato|restaurant|\brest\b|barbecue|\bbbq\b|cheese ?cake|cafe|café|coffee|starbucks|costa|tim hortons|mcdonald|kfc|burger|pizza|shawarma|bakery|grill|kitchen|eatery|dining|sushi|bistro|qlub|\bfood\b/],
    ['Transport', /q mobility|careem|uber|\brta\b|salik|\bnol\b|taxi|parking|mawaqif|darb|metro/],
    ['Bills', /\bdu\b|etisalat|\be&|dewa|sewa|fewa|addc|empower|tabreed|internet|mobile bill|telecom|insurance|zoho|\brent\b|ejari/],
    ['Health', /pharmacy|\baster\b|life pharmacy|boots|clinic|hospital|medical|dental|mediclinic|nmc|health|optic/],
    ['Travel', /emirates airlines|emirates\.com|www\.emirates|flydubai|etihad|air arabia|airline|airways|hotel|booking\.com|agoda|airbnb|expedia|marriott|hilton|travel/],
    ['Entertainment', /amazon prime|prime video|twitch|patreon|kindle|audible|steam|netflix|spotify|playstation|xbox|nintendo|apple\.com|itunes|google play|youtube|disney|osn|shahid|anghami|\bvox\b|reel cinemas|novo|cinema|game|ticket/],
    ['Shopping', /lego|kickstart|pledgebox|amazon|noon\b|noon\.com|ikea|namshi|shein|centrepoint|max fashion|h&m|zara|decathlon|ace hardware|sharaf|jumbo|virgin megastore|mall|store|shop|trading/]
  ];
  function categorize(s) {
    const t = ' ' + String(s || '').toLowerCase() + ' ';
    for (const [cat, re] of RULES) if (re.test(t)) return cat;
    return 'Other';
  }
  const num = s => Number(String(s).replace(/,/g, ''));
  const tidyCase = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s\-&/(])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\.(com|ae|net|org)\b/gi, m => m.toLowerCase());
  // "STEAMGAMES.COM 4259522, 912-1844160" → "Steamgames.com"; "DTB 1115261126453483 TO VARIOUS BENEFICIARIES AED" → "To Various Beneficiaries"
  function cleanName(s) {
    let t = String(s || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/\b(?:DTB|POS|ECOM|IPI|IBFT)\b/g, ' ');
    t = t.replace(/\b[A-Z]{3}\s+[\d,]+\.\d{2}\b/g, ' ');            // "AED 15.00" repeated inside
    t = t.replace(/(?:^|\s)(?:AED|USD|EUR|GBP|SAR|INR|KRW|QAR|OMR|BHD|KWD)\s*$/, ' '); // a trailing currency code
    t = t.split(',')[0];                                             // ", 912-1844160" and similar references
    t = t.replace(/(?:^|\s)[\d\-\/#*]{4,}(?=\s|$)/g, ' ');           // long reference numbers
    t = t.replace(/\s+/g, ' ').trim();
    return tidyCase(t) || 'Bank payment';
  }
  const last = s => { const d = String(s).replace(/[^0-9X]/gi, ''); return d.slice(-5); };

  /* One bank text → { kind: 'out'|'in', amount, cur, name, cat, acct, acctLabel } or null when it isn't a transaction.
     acct is how the bank names the account or card ("acct:101XXX04XXX01", "card:8938"): you say once whether it's personal or work. */
  function parseBank(text) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    if (/declined|unsuccessful|failed|not been processed|otp|one[- ]time/i.test(s)) return null;
    // Card bills, not spending: statements, amounts due, and paying the card off
    if (/\bstatement\b|due date|minimum (?:payment|amount|due)|(?:total|amount) due|outstanding|payment (?:of [A-Z]{3} ?[\d,.]+ )?(?:has been |was |is )?(?:received|credited)|thank you for (?:your|the) payment|received (?:your|a) payment|towards your (?:credit )?card|to your credit card (?:ending|no|number|account)/i.test(s) && !/\b(?:spent|used for|purchase of|refund)\b/i.test(s)) return null;
    let m;
    // Purchase of AED 300.04 with Debit Card ending 8938 at STEAMGAMES.COM 4259522, 912-1844160. Avl Balance is AED …
    if ((m = /\b(Purchase|Payment|Transaction|Cash withdrawal|Withdrawal|Refund)\b(?: of)? ([A-Z]{3}) ?([\d,]+(?:\.\d+)?) (?:with|using|on|from|to) (?:your )?(Debit|Credit|Prepaid)? ?Card (?:ending|no\.?|number)? ?(?:with )?[X*]*(\d{4})(?: at (.+?)(?=\.\s*(?:Avl|Available|Pls|Please|Your|Current|Bal)|\.?\s*$))?/i.exec(s))) {
      const what = m[1].toLowerCase(), kind = what === 'refund' ? 'in' : 'out';
      const atm = /withdrawal/.test(what);
      const name = atm ? 'Cash withdrawal' : cleanName(m[6] || '');
      return { kind, amount: num(m[3]), cur: m[2].toUpperCase(), name, cat: atm ? 'Cash' : categorize(name), acct: 'card:' + m[5], acctLabel: (m[4] ? tidyCase(m[4].toUpperCase()) + ' card' : 'Card') + ' …' + m[5] };
    }
    // AED 72,885.58 has been debited from your account no. 101XXX04XXX01 DTB 1115… TO VARIOUS BENEFICIARIES AED. The available balance is …
    if ((m = /([A-Z]{3}) ?([\d,]+(?:\.\d+)?) (?:has been|was|is) (debited|credited|deposited|transferred) (?:from|to|into|in) (?:your )?(?:account|a\/c|acct)(?: no\.?| number)? ?([0-9X*]{4,})\s*(.*?)(?:\.\s*(?:The )?(?:available|avl|current)? ?balance|\.\s*Avl|$)/i.exec(s))) {
      const kind = /debited|transferred/i.test(m[3]) && !/to your/i.test(m[0]) ? 'out' : 'in';
      const desc = m[5] || '', name = desc ? cleanName(desc) : kind === 'in' ? 'Money in' : 'Bank payment';
      const cat = kind === 'in' ? 'Other' : categorize(desc + ' ' + name);
      return { kind, amount: num(m[2]), cur: m[1].toUpperCase(), name: cat === 'Bank fees' ? 'Bank fee' : name, cat, acct: 'acct:' + m[4].toUpperCase(), acctLabel: 'Account …' + last(m[4]) };
    }
    // Other banks' card texts, in any order, e.g.
    //   "Your Credit Card XXXX1234 was used for AED 50.00 at CARREFOUR on 03/12/2026"
    //   "AED 50.00 was spent on your Credit Card ending 1234 at TALABAT. Available limit …"
    //   "Thank you for using your card ending 1234 for AED 50.00 at NOON.COM"
    //   "Transaction of AED 50.00 at SPINNEYS on your card ending with 1234"
    const card = /\b(Debit|Credit|Prepaid|Cr\.?|Dr\.?)?\s*Card\b[^.]{0,40}?(?:ending(?: with| in)?|no\.?|number|#)?\s*:?\s*[X*x•.]*\s*(\d{4})\b/i.exec(s);
    const amt = /\b(AED|USD|EUR|GBP|SAR|INR|KRW|QAR|OMR|BHD|KWD|Dhs?\.?)\s?([\d,]+(?:\.\d+)?)/i.exec(s);
    // "Use your Credit Card by 31 Dec 2026, spend AED 500 and win…": an offer, and 2026 isn't a card number
    const offer = card && PROMO.test(s) && !/(?:ending|no\.?|number|[X*•]{2})[^\d]{0,12}\d{4}$/i.test(card[0]) && !/\bcard\s*[:#]?\s*[X*x•.]*\d{4}$/i.test(card[0]);
    if (card && !offer && amt && /\b(spent|used|using|purchase|transaction|payment|charged|debited|paid|refund|refunded|reversal|reversed|credited|withdrawal|withdrawn)\b/i.test(s)) {
      const kind = /\b(refund|refunded|reversal|reversed)\b/i.test(s) || (/\bcredited\b/i.test(s) && !/\bdebited\b/i.test(s)) ? 'in' : 'out';
      const atm = /\b(atm|cash withdrawal|withdrawn|withdrawal)\b/i.test(s);
      const at = (kind === 'in' ? /\b(?:at|@|from(?! your)|merchant:?)\s+(.+?)(?=\s+(?:on|dated|using|with|via)\s|\s+\d{1,2}[\/\-.]\d{1,2}|[.;]\s|,\s*(?:avl|available|bal|your|current|on)|\s+(?:avl|available|bal(?:ance)?)\b|\.?\s*$)/i.exec(s) : null) || /\b(?:at|@|from merchant|merchant:?)\s+(.+?)(?=\s+(?:on|dated|using|with|via)\s|\s+\d{1,2}[\/\-.]\d{1,2}|[.;]\s|,\s*(?:avl|available|bal|your|current|on)|\s+(?:avl|available|bal(?:ance)?)\b|\.?\s*$)/i.exec(s);
      let cur = amt[1].toUpperCase(); if (/^DH/.test(cur)) cur = 'AED';
      const kindWord = card[1] ? (/^c/i.test(card[1]) ? 'Credit' : /^d/i.test(card[1]) ? 'Debit' : 'Prepaid') : '';
      const name = atm ? 'Cash withdrawal' : cleanName(at ? at[1] : '');
      return { kind, amount: num(amt[2]), cur, name, cat: atm ? 'Cash' : categorize(name), acct: 'card:' + card[2], acctLabel: (kindWord ? kindWord + ' card' : 'Card') + ' …' + card[2] };
    }
    return null;
  }

  /* Prepaid road and parking accounts (Salik, Darb, Nol…) saying the balance is low → { service } or null */
  function lowBalance(text, from) {
    const s = String(text || '') + ' ', f = String(from || '');
    if (!/\b(low|insufficient|running low|below|minimum|recharge|top[\s-]?up)\b/i.test(s) || !/\bbalance\b|\brecharge\b|\btop[\s-]?up\b/i.test(s)) return null;
    if (/\b(otp|code)\b/i.test(s) && /\d{4,8}/.test(s)) return null;
    const both = f + ' ' + s;
    if (/salik/i.test(both)) return { service: 'Salik' };
    if (/\bdarb\b|darb[_\s-]?(?:ad|abu)|ITC|AD[\s-]?Mobility/i.test(both)) return { service: 'Darb' };
    if (/\bnol\b/i.test(both)) return { service: 'Nol' };
    if (/mawaqif/i.test(both)) return { service: 'Mawaqif' };
    return null;
  }

  /* Bank texts that aren't spending: which ones to ignore (Texts → "Ignore all but spending", and what you cleared before).
     learn = { on, drop: [{ w, x }], keep: [{ w }] }: w = the text's words (textWords), x = you pressed Ignore on that very kind.
     - Spending, money in and low balances are never ignored.
     - Texts naming your card or account, about money that moved, or needing you (declined, blocked, due, expiring)
       are ignored only when they're like one you pressed Ignore on.
     - Anything else: like one you kept (made a task, added to spending, brought back) → keep; like one you cleared → ignore;
       otherwise ignore only when "Ignore all but spending" is on. */
  const PROMO = /\b(offers?|win|won|prizes?|cash ?back|discounts?|t&cs?|terms|enjoy|apply now|up to|exclusive|reward(?:s|ed)?|free|limited time|campaign|sale)\b|\d ?% off/i;
  const NAMES_ACCT = /[X*•]{2,}\s?\d{2,}|\d{2,}[X*•]{2,}|\bending\b[^.]{0,12}\d{3,}|\b(?:card|account|a\/c|acct)\s*(?:no\.?|number|#)\s*:?\s*[X*\d]{3,}/i;
  const NEEDS_YOU = /declin|unsuccessful|\bfailed\b|not been processed|\bblocked\b|suspicious|unusual|unauthori[sz]ed|suspended|\bfrozen\b|\bnot you\b|wasn.?t you|did you (?:make|try|attempt|authori[sz]e)|overdue|past due|due date|(?:amount|payment|minimum|total) due|insufficient|\bbounced\b|\bstatement\b|(?:card|emirates id|passport|visa|documents?|kyc)[^.]{0,30}expir|expir[^.]{0,30}(?:card|emirates id|passport|visa|documents?)|(?:update|renew)[^.]{0,20}(?:emirates id|kyc|passport|documents?|details)/i;
  const MOVED = /\b(debited|credited|transferred|deposited|withdrawn|received|refunded|reversed|cheque|salary|standing order|direct debit)\b/i;
  function mustSee(text) {
    const s = String(text || '').replace(/\s+/g, ' ');
    return NEEDS_YOU.test(s) || NAMES_ACCT.test(s) || (MOVED.test(s) && /\d/.test(s) && !PROMO.test(s));
  }
  const COMMON = new Set('the and for you your with from are has have was were will can this that our not now any all its his her get'.split(' '));
  function textWords(text) {
    const t = String(text || '').toLowerCase().replace(/(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|ae|net|org|ly|me|co)\/\S*/g, ' ');
    return [...new Set((t.match(/[\p{L}\p{M}]{2,}/gu) || []).filter(w => (w.length > 2 || /[^a-z]/.test(w)) && !COMMON.has(w)))].slice(0, 60).join(' ');
  }
  // How alike two texts are, 0 to 1: shared words, so other amounts, dates and links don't matter
  function alike(a, b) {
    const A = new Set(String(a || '').split(' ').filter(Boolean)), B = new Set(String(b || '').split(' ').filter(Boolean)); if (!A.size || !B.size) return 0;
    let n = 0; A.forEach(w => { if (B.has(w)) n++; });
    return 2 * n / (A.size + B.size);
  }
  const isMoneyText = (text, from) => !!(parseBank(text) || lowBalance(text, from));
  // → '' to keep, or why it's ignored: 'same' (like one you ignored or cleared) or 'all' (everything but spending)
  function ignoreText(text, learn, from) {
    if (!learn || isMoneyText(text, from)) return '';
    const w = textWords(text), best = xs => (xs || []).reduce((m, e) => Math.max(m, alike(w, e.w)), 0);
    const must = mustSee(text), drop = best(must ? (learn.drop || []).filter(e => e.x) : learn.drop), keep = best(learn.keep);
    if (keep >= 0.6 && keep >= drop) return '';
    if (drop >= (must ? 0.75 : 0.6)) return 'same';
    return learn.on && !must ? 'all' : '';
  }

  /* The add box on the Spending page: "45 lunch", "lunch 45 cash", "120.5 carrefour card", "+500 salary" (money in) */
  function parseQuick(v) {
    let s = String(v || '').trim(); if (!s) return null;
    let kind = 'out';
    if (/^\+/.test(s)) { kind = 'in'; s = s.slice(1).trim(); }
    let cur = 'AED';
    const cm = /\b(aed|usd|eur|gbp|krw|inr|sar)\b/i.exec(s); if (cm) { cur = cm[1].toUpperCase(); s = (s.slice(0, cm.index) + s.slice(cm.index + cm[0].length)).trim(); }
    const am = /(?:^|\s)(\d[\d,]*(?:\.\d{1,2})?)(?=\s|$)/.exec(s); if (!am) return null;
    const amount = num(am[1]); if (!(amount > 0)) return null;
    s = (s.slice(0, am.index) + ' ' + s.slice(am.index + am[0].length)).replace(/\s+/g, ' ').trim();
    let via = 'Cash';
    const vm = /\b(cash|card|visa|bofa|transfer)\b/i.exec(s); if (vm) { via = vm[1].toLowerCase() === 'cash' ? 'Cash' : vm[1].toLowerCase() === 'transfer' ? 'Bank transfer' : 'BofA Visa'; s = (s.slice(0, vm.index) + s.slice(vm.index + vm[0].length)).replace(/\s+/g, ' ').trim(); }
    const name = s ? s.charAt(0).toUpperCase() + s.slice(1) : (kind === 'in' ? 'Money in' : 'Expense');
    return { kind, amount, cur, name, via, cat: kind === 'in' ? 'Other' : categorize(name) };
  }

  /* A Bank of America card statement: the CSV from online banking ("Download transactions"), pasted or as a file.
     Posted Date,Reference Number,Payee,Address,Amount — charges are negative, credits positive, amounts in USD.
     → { rows: [{ ref, day, name, raw, amount, kind, cat }], skipped: [{ raw, amount, why }] } or null when it isn't one. */
  function csvLines(text) {
    return String(text || '').split(/\r?\n/).filter(l => l.trim()).map(l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); });
  }
  const CITIES = /\s*(?:dubai|abu dhabi|sharjah|ajman|al ain|london|los gatos|adazi|tung ch|seattle|san francisco|new york)\s*$/i;
  // "PAYPAL *TWITCHINTER 402-935-7733 CA" → "Twitchinter"; "Amazon Retail DUBAI" → "Amazon Retail"; "THE GUILD RESTAURANTS LIMDUBAI" → "The Guild Restaurants"
  const ALIAS = [[/twitch/i, 'Twitch'], [/patreon/i, 'Patreon'], [/xbox/i, 'Xbox'], [/zoho/i, 'Zoho'], [/amazon prime/i, 'Amazon Prime'], [/youtube ?premium/i, 'YouTube Premium'], [/kickstarter/i, 'Kickstarter'],
    [/^enoc\b/i, 'ENOC'], [/^starbucks\b/i, 'Starbucks'], [/^carrefour\b/i, 'Carrefour'], [/^adnoc\b/i, 'ADNOC'], [/mcdonald/i, "McDonald's"], [/kindle/i, 'Kindle'], [/netflix/i, 'Netflix'], [/raise\.snap/i, s => s.replace(/\s+i?\s*raise\.snap.*$/i, '')], [/apple\.com\/bill|itunes/i, 'Apple'], [/spotify/i, 'Spotify'], [/uber\b/i, 'Uber']];
  function bofaName(payee) {
    for (const [re, v] of ALIAS) if (re.test(payee || '') && typeof v === 'string') return v;
    let t = String(payee || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(?:paypal|pp|sq|tst|qlub|pd edc|google|sp|kickstart|dd|in)\s*\*\s*/i, '');
    t = t.replace(/\s+[A-Z]{2}$/, '');                                   // the state, "CA"
    t = t.replace(/\s+(?:\d{3}-?\d{3}-?\d{4}|[\w.-]*\.(?:com|info|co|net)\S*|g\.co\S*)$/i, ''); // a phone number or web address
    t = t.replace(/\s*\d{6,}\S*/g, '');                                  // long reference numbers, glued web addresses
    t = t.replace(/\s*\*\s*\S*\d\S*$/, '');                             // "Kindle Svcs*TU6X15BZ3"
    for (let i = 0; i < 2; i++) t = t.replace(CITIES, '').replace(/(?:LIM|LLC)?DUBAI$/i, '').trim();
    t = t.replace(/\s+(?:LLC|LIM|LTD|LIMITED|INC|FZ-?LLC|FZE)\.?$/i, '').replace(/\s+/g, ' ').trim();
    if (!t) t = String(payee || '').trim();
    const up = (t.match(/[A-Z]/g) || []).length, lo = (t.match(/[a-z]/g) || []).length;
    if (up > lo) t = t.toLowerCase().replace(/(^|[\s\-&/(*])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\.(com|ae|net|org)\b/gi, m => m.toLowerCase());
    for (const [re, v] of ALIAS) if (typeof v === 'function' && re.test(payee || '')) t = v(t);
    return t || 'BofA charge';
  }
  /* Is a BofA line already in Tally as an expense you typed (paid with BofA Visa)? Same direction, about the same amount
     (currency rates move it a few cents: within a dollar, or 2% on big amounts; AED counts at 3.67), dated up to 5 days before
     the posted date or 1 day after. → the closest one, or null. Each typed expense matches only one line (used). */
  function bofaMatch(row, items, used) {
    const D = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;
    let best = null, bestScore = Infinity;
    for (const t of items) {
      if (used && used.has(t.id)) continue;
      if ((t.kind === 'in' ? 'in' : 'out') !== row.kind || !t.day) continue;
      const usd = (t.cur || 'AED') === 'USD' ? Number(t.amt) : (t.cur || 'AED') === 'AED' ? Number(t.amt) / 3.67 : null; if (usd === null) continue;
      const diff = Math.abs(usd - row.amount); if (diff > Math.max(1, row.amount * 0.02)) continue;
      const dd = D(row.day) - D(t.day); if (dd < -1 || dd > 5) continue;
      const score = diff * 10 + Math.abs(dd); if (score < bestScore) { best = t; bestScore = score; }
    }
    return best;
  }
  function parseBofA(text) {
    const L = csvLines(text); if (!L.length) return null;
    const hi = L.findIndex(r => r.some(c => /^posted date$/i.test(c)) && r.some(c => /^payee$/i.test(c)) && r.some(c => /^amount$/i.test(c)));
    if (hi < 0) return null;
    const H = L[hi].map(c => c.toLowerCase()), ix = k => H.indexOf(k);
    const iD = ix('posted date'), iR = ix('reference number'), iP = ix('payee'), iA = ix('amount');
    const rows = [], skipped = [];
    for (const r of L.slice(hi + 1)) {
      const dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(r[iD] || ''), amt = Number(String(r[iA] || '').replace(/[$,\s]/g, ''));
      if (!dm || !isFinite(amt) || !amt) continue;
      const raw = r[iP] || '', day = dm[3] + '-' + dm[1].padStart(2, '0') + '-' + dm[2].padStart(2, '0'), amount = Math.abs(amt);
      if (amt > 0 && /payment|thank you|autopay|pymt/i.test(raw)) { skipped.push({ raw, amount, day, why: 'Card payment' }); continue; }
      const kind = amt < 0 ? 'out' : 'in';
      const fee = /interest charge|finance charge|late fee|annual fee|foreign transaction fee|\bfee\b/i.test(raw);
      const name = fee ? (/interest|finance/i.test(raw) ? 'Interest charge' : 'Card fee') : bofaName(raw);
      const ref = (r[iR] || '').replace(/\D/g, '') || (day + '|' + raw + '|' + amt);
      rows.push({ ref, day, name, raw, amount, kind, cat: fee ? 'Bank fees' : categorize(raw + ' ' + name) });
    }
    return { rows, skipped };
  }

  /* An Emirates NBD account statement (the PDF from online banking or the app). The app reads the PDF's words with their
     positions ({ p: page, x, y, w, s: text }, y counting up from the bottom of the page) and hands them here.
     Columns come from the header row on each page (Date · Description · Debits · Credits · Balance); a row starts at a date
     in the Date column and its description runs down to the next row.
     → { acctNo, from, to, rows: [{ ref, day, txDay, name, raw, amount, kind, cat, card }], moneyIn: [{ day, raw, amount }] } or null. */
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const dmy = s => { const m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/.exec(String(s).trim()); return m && MON[m[2].toLowerCase()] ? m[3] + '-' + String(MON[m[2].toLowerCase()]).padStart(2, '0') + '-' + m[1].padStart(2, '0') : null; };
  const PLACES = /(?:[\s:,-]+(?:AE|ARE|UAE|DX|DXB|DAI|DUBAI|SHJ|SHARJAH|AUH|ABU DHABI|AJM|AJMAN|RAK|FUJ|AL AIN))+$/i;
  // "CARREFOUR MARKET BURJ DAI DX AE" → "Carrefour Market Burj"; "THE CHEESE CAKE FACTOR YDUBAI AE" → "The Cheese Cake Factory"
  function enbdName(m) {
    let t = String(m || '').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < 3; i++) t = t.replace(PLACES, '').replace(/(\S)(?:DUBAI|SHARJAH)$/i, '$1').trim(); // ENBD cuts the shop name at 22 letters and glues the city on
    t = t.replace(/(\b[A-Za-z]{3,}) ([A-Za-z])$/, '$1$2');            // "FACTOR Y" → "FACTORY"
    return bofaName(t);
  }
  function enbdDesc(raw, amt) {
    const s = raw.replace(/\s+/g, ' ').trim();
    const cm = /^CARD NO\.?\s*[\dX*]*?(\d{4})\s+(.*)$/i.exec(s);
    const td = /\b(\d{2})-(\d{2})-(\d{4})\b/.exec(s), txDay = td ? td[3] + '-' + td[2] + '-' + td[1] : null;
    if (cm) {
      const rest = cm[2], auths = [...rest.matchAll(/(?:^|\s)(\d{6})(?=\s|$)/g)].map(x => x[1]), auth = auths.pop() || '';
      const fx = /([\d,]+\.\d{2}),([A-Z]{3})\s*$/.exec(rest);
      let shop = rest.replace(/\s+\d{6}\s+\d{2}-\d{2}-\d{4}.*$/, '').replace(/\s+(?:[A-Z]{2}\s+)?[\d*]{3,}\*[\d*]*.*$/, '').replace(/\s+[\d*]{2}-[\d*]{2}-\d{4}.*$/, '');
      const atm = /\batm\b|cash withdrawal/i.test(shop), fee = /\bfee\b|\bcharges?\b|\bvat\b/i.test(shop);
      const name = atm ? 'Cash withdrawal' : fee ? 'Card fee' : enbdName(shop);
      return { card: cm[1], auth, txDay, name, cat: atm ? 'Cash' : fee ? 'Bank fees' : categorize(shop + ' ' + name), fx: fx && fx[2] !== 'AED' ? fx[2] + ' ' + fx[1] : '' };
    }
    const fee = /\bfee\b|\bcharges?\b|\bvat on\b|commission/i.test(s);
    const to = /\bTRANSFER TO\s+(.+?)(?=\s+AE\d{2}|\s+RefNo|\s+\d{6,}|$)/i.exec(s);
    const ref = (/RefNo:?-?\s*(\w+)/i.exec(s) || /\b(?=\w*\d)(\w{12,})\b/.exec(s) || [])[1] || '';
    let name = fee ? 'Bank fee' : /\batm\b|cash withdrawal/i.test(s) ? 'Cash withdrawal' : to ? 'To ' + tidyCase(to[1].trim()) : cleanName(s.replace(/RefNo:?-?\s*\w+/i, ''));
    if (!to && !fee && (/^(?:rma|ipi|ibft|tt|dtb)\b/i.test(s) || /^[A-Z]{2,4}$/i.test(name) || /^\d/.test(name) || /\w*\d\w{8,}/.test(name) || name === 'Bank payment')) name = 'Bank transfer';
    return { card: null, auth: '', ref, txDay, name, cat: fee ? 'Bank fees' : /cash withdrawal/i.test(name) ? 'Cash' : /transfer|^To /i.test(name) || /\bRMA\b|remit|\bTT\b|IPI|IBFT/i.test(s) ? 'Transfers' : categorize(s), fx: '' };
  }
  function parseEnbd(items) {
    const its = (items || []).filter(t => t && String(t.s || '').trim()).map(t => ({ p: t.p || 1, x: +t.x, y: +t.y, w: +t.w || 0, s: String(t.s).replace(/\s+/g, ' ').trim() }));
    const pages = [...new Set(its.map(t => t.p))].sort((a, b) => a - b);
    const near = (a, b, d) => Math.abs(a - b) <= d;
    const valAfter = label => { const l = its.find(t => t.s.toLowerCase() === label); if (!l) return ''; const v = its.filter(t => t.p === l.p && near(t.y, l.y, 3) && t.x > l.x + 5).sort((a, b) => a.x - b.x)[0]; return v ? v.s : ''; };
    const rows = [], moneyIn = []; let seen = false;
    for (const p of pages) {
      const P = its.filter(t => t.p === p);
      const h = P.find(t => /^description$/i.test(t.s)); if (!h) continue;
      const hd = re => P.find(t => re.test(t.s) && near(t.y, h.y, 4));
      const cD = hd(/^date$/i), cDr = hd(/^debits?$/i), cCr = hd(/^credits?$/i), cB = hd(/^balance$/i);
      if (!cD || !cDr || !cCr || !cB) continue;
      seen = true;
      const mid = t => t.x + t.w / 2, col = t => { const d = [[cDr, 'dr'], [cCr, 'cr'], [cB, 'bal']].map(([c, k]) => [Math.abs(mid(t) - mid(c)), k]).sort((a, b) => a[0] - b[0]); return d[0][1]; };
      const below = P.filter(t => t.y < h.y - 3);
      const starts = below.filter(t => t.x < cD.x + cD.w + 20 && t.x + t.w < (h.x + cD.x + cD.w) / 2 + 40 && dmy(t.s)).sort((a, b) => b.y - a.y);
      starts.forEach((st, i) => {
        const next = starts[i + 1], lo = next ? next.y + 2 : st.y - 60;
        const desc = below.filter(t => t !== st && t.y <= st.y + 3 && t.y > lo && t.x > st.x + st.w - 2 && mid(t) < cDr.x - 4 && !starts.includes(t)).sort((a, b) => (b.y - a.y) || (a.x - b.x));
        const raw = desc.map(t => t.s).join(' ').replace(/\s+/g, ' ').replace(/\*\*- \*\*/g, '**-**').trim();
        const nums = below.filter(t => near(t.y, st.y, 3) && mid(t) >= cDr.x - 20);
        let dr = null, cr = null;
        for (const t of nums) {
          const v = /^(-)?\(?([\d,]+(?:\.\d+)?)\)?\s*(Cr|Dr)?$/i.exec(t.s); if (!v) continue;
          const k = col(t), n = num(v[2]);
          if (k === 'dr' && n) dr = n; else if (k === 'cr' && n) cr = n;
        }
        if (!(dr || cr) || /opening balance|closing balance|brought forward|carried forward|\bb\/f\b|\bc\/f\b/i.test(raw)) return;
        const day = dmy(st.s), kind = dr ? 'out' : 'in', amount = dr || cr, d = enbdDesc(raw, amount);
        if (kind === 'in' && !d.card) { moneyIn.push({ day, raw, amount }); return; } // money into the account (transfers, salary) isn't spending
        const ref = d.card && d.auth ? 'c' + d.card + '-' + d.auth + '-' + Math.round(amount * 100) : d.ref ? 'r' + d.ref.toUpperCase() + '-' + Math.round(amount * 100) : 'h' + day + '|' + raw.replace(/\W/g, '').slice(0, 60) + '|' + Math.round(amount * 100);
        rows.push({ ref, day, txDay: d.txDay, name: d.name, raw, amount, kind, cat: d.cat, card: d.card, fx: d.fx });
      });
    }
    if (!seen) return null;
    const per = its.find(t => /statement of account for the period/i.test(t.s)), pd = per ? its.filter(t => t.p === per.p && near(t.y, per.y, 3) && dmy(t.s)).sort((a, b) => a.x - b.x).map(t => dmy(t.s)) : [];
    return { acctNo: valAfter('account no.').replace(/\s/g, ''), from: pd[0] || null, to: pd[1] || null, rows, moneyIn };
  }
  /* Is an Emirates NBD statement line already in Spending (from a bank text, or typed in)? Same direction and amount
     (AED to the fils; a USD one within 3% at 3.67), dated up to 1 day after or 5 days before the line (the bank posts a day or
     two late; within a day of the shop's date when the statement shows it). The same card counts in its favour. → the closest, or null. */
  function enbdMatch(row, items, used) {
    const D = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;
    let best = null, bestScore = Infinity;
    for (const t of items) {
      if (used && used.has(t.id)) continue;
      if ((t.kind === 'in' ? 'in' : 'out') !== row.kind || !t.day) continue;
      const c = t.cur || 'AED', a = Number(t.amt), aed = c === 'AED' ? a : c === 'USD' ? a * 3.67 : null; if (aed === null) continue;
      const diff = Math.abs(aed - row.amount); if (diff > (c === 'AED' ? 0.011 : Math.max(0.5, row.amount * 0.03))) continue;
      const dd = row.txDay ? D(row.txDay) - D(t.day) : D(row.day) - D(t.day); if (row.txDay ? Math.abs(dd) > 1 : (dd < -1 || dd > 5)) continue;
      const sameCard = row.card && t.acct === 'card:' + row.card, otherCard = row.card && /^card:/.test(t.acct || '') && !sameCard;
      const score = diff * 10 + Math.abs(dd) + (sameCard ? -5 : 0) + (otherCard ? 20 : 0);
      if (score < bestScore) { best = t; bestScore = score; }
    }
    return best;
  }
  // "101XXX04XXX01" (how bank texts show an account) and "1012271114701" (the statement): the same account?
  const acctLike = (masked, full) => { const a = String(masked || '').toUpperCase(), b = String(full || ''); return !!a && a.length === b.length && [...a].every((ch, i) => /[X*]/.test(ch) || ch === b[i]); };

  const api = { CATS, categorize, parseBank, parseQuick, cleanName, lowBalance, isMoneyText, mustSee, textWords, alike, ignoreText, parseBofA, bofaName, bofaMatch, parseEnbd, enbdName, enbdMatch, acctLike };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallySpend = api;
})(typeof window !== 'undefined' ? window : globalThis);
