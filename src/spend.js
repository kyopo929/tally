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
    ['Dining', /talabat|deliveroo|careem food|noon food|zomato|restaurant|cafe|café|coffee|starbucks|costa|tim hortons|mcdonald|kfc|burger|pizza|shawarma|bakery|grill|kitchen|eatery|dining|sushi|bistro|qlub|\bfood\b/],
    ['Transport', /q mobility|careem|uber|\brta\b|salik|\bnol\b|taxi|parking|mawaqif|darb|metro/],
    ['Bills', /\bdu\b|etisalat|\be&|dewa|sewa|fewa|addc|empower|tabreed|internet|mobile bill|telecom|insurance|zoho|\brent\b|ejari/],
    ['Health', /pharmacy|aster|life pharmacy|boots|clinic|hospital|medical|dental|mediclinic|nmc|health|optic/],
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
    if (card && amt && /\b(spent|used|using|purchase|transaction|payment|charged|debited|paid|refund|refunded|reversal|reversed|credited|withdrawal|withdrawn)\b/i.test(s)) {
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
    [/^enoc\b/i, 'ENOC'], [/^adnoc\b/i, 'ADNOC'], [/mcdonald/i, "McDonald's"], [/kindle/i, 'Kindle'], [/netflix/i, 'Netflix'], [/raise\.snap/i, s => s.replace(/\s+i?\s*raise\.snap.*$/i, '')], [/apple\.com\/bill|itunes/i, 'Apple'], [/spotify/i, 'Spotify'], [/uber\b/i, 'Uber']];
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

  const api = { CATS, categorize, parseBank, parseQuick, cleanName, lowBalance, parseBofA, bofaName, bofaMatch };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallySpend = api;
})(typeof window !== 'undefined' ? window : globalThis);
