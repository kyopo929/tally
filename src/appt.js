/* Paste an appointment: finds the date, time and name in a message from anyone (clinics, garages, couriers, restaurants).
   It looks for the pieces wherever they are, not for one sender's layout. Runs on the device; nothing is sent anywhere.
   Pure functions, no DOM. Tests: node tests/appt.test.js */
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const MON_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const WD_RE = '(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)';
  const DAY = 86400000;

  function clean(text) {
    return String(text || '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '')
      .replace(/[\u0660-\u0669]/g, c => String(c.charCodeAt(0) - 0x660)) // Arabic digits
      // WhatsApp puts "[22:48, 27/12/2026] Name: " in front when several messages are copied: that's when it was sent
      .replace(/^\[[^\]\n]*\d{1,2}:\d{2}[^\]\n]*\]\s*[^:\n]{1,60}:\s*/gm, '').trim();
  }
  function mk(y, m, d) { const x = new Date(y, m, d); return m >= 0 && m < 12 && x.getMonth() === m && x.getDate() === d && y >= 2000 && y <= 2100 ? x : null; }
  // No year written: the closest one, leaning to the future
  function noYear(m, d, today) {
    let best = null, cost = Infinity;
    for (const y of [-1, 0, 1]) { const x = mk(today.getFullYear() + y, m, d); if (!x) continue; const n = (x - today) / DAY, c = n < 0 ? -n * 4 : n; if (c < cost) { cost = c; best = x; } }
    return best;
  }

  function findDates(text, today) {
    const out = [], used = [];
    const scan = (re, fn) => { for (const m of text.matchAll(new RegExp(re, 'gi'))) { const a = m.index, b = a + m[0].length; if (used.some(u => a < u[1] && b > u[0])) continue; const r = fn(m); if (!r) continue; used.push([a, b]); out.push(Object.assign({ at: a, end: b }, r)); } };
    const YY = [-1, 0, 1, 2, 3].map(n => pad((today.getFullYear() + n) % 100)).join('|'); // "29 Dec 26", but "2 January, 11 to 1 PM" is a time
    const one = d => d && { iso: iso(d) }, year = y => y.length === 2 ? 2000 + +y : +y;
    scan('(?<![\\d/.\\-])(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})(?!\\d)', m => one(mk(+m[1], +m[2] - 1, +m[3])));
    // 05/01/2027: day first, as written in the UAE; the other reading is offered too
    scan('(?<![\\d/.\\-])(\\d{1,2})([-/.])(\\d{1,2})\\2(\\d{4}|\\d{2})(?![\\d/\\-])', m => {
      const y = year(m[4]), a = mk(y, +m[3] - 1, +m[1]), b = mk(y, +m[1] - 1, +m[3]);
      return a ? { iso: iso(a), other: b && iso(b) !== iso(a) ? iso(b) : null } : one(b);
    });
    scan('(?<![\\d/.\\-:])(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-/]*(?:of\\s+)?' + MON_RE + '\\b\\.?(?:[\\s,\\-/]*(\\d{4}|(?:' + YY + ')(?![\\d:.]|\\s*[ap]\\.?m)))?', m => { const mo = MON.indexOf(m[2].slice(0, 3).toLowerCase()); return one(m[3] ? mk(year(m[3]), mo, +m[1]) : noYear(mo, +m[1], today)); });
    scan('\\b' + MON_RE + '\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?:[\\s,]+(\\d{4}))?', m => { const mo = MON.indexOf(m[1].slice(0, 3).toLowerCase()); return one(m[3] ? mk(+m[3], mo, +m[2]) : noYear(mo, +m[2], today)); });
    scan('\\b' + WD_RE + '\\b[\\s,]+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)\\b', m => { // "Tuesday 29th"
      const wd = WD.indexOf(m[1].slice(0, 3).toLowerCase());
      for (let i = 0; i < 13; i++) { const x = mk(today.getFullYear() + Math.floor((today.getMonth() + i) / 12), (today.getMonth() + i) % 12, +m[2]); if (x && x >= today && x.getDay() === wd) return one(x); }
      return null;
    });
    scan('(?<![\\d/.\\-])(\\d{1,2})/(\\d{1,2})(?![\\d/])', m => { if (m[0] === '24/7') return null; const a = +m[2] <= 12 && noYear(+m[2] - 1, +m[1], today); return one(a || (+m[1] <= 12 && noYear(+m[1] - 1, +m[2], today))); });
    if (!out.length) { // only words
      scan('\\b(today|tonight|tomorrow)\\b', m => one(new Date(today.getFullYear(), today.getMonth(), today.getDate() + (/tom/i.test(m[1]) ? 1 : 0))));
      scan('\\b' + WD_RE + '\\b', m => /^(sun|sat|wed|mon)$/i.test(m[1]) && m[1] === m[1].toLowerCase() ? null : one(new Date(today.getFullYear(), today.getMonth(), today.getDate() + ((WD.indexOf(m[1].slice(0, 3).toLowerCase()) - today.getDay() + 7) % 7 || 7))));
    }
    return out.sort((a, b) => a.at - b.at);
  }

  function findTimes(text, dates) {
    const out = [], used = dates.map(d => [d.at, d.end]);
    const hm = (h, mi, ap) => { h = +h; mi = +(mi || 0); if (h > 23 || mi > 59) return null; if (ap) { if (h > 12) ap = ''; else h = h % 12 + (/^p/i.test(ap) ? 12 : 0); } return { h, mi, ap }; };
    const str = t => pad(t.h) + ':' + pad(t.mi);
    const add = (m, t) => { if (!t) return; const a = m.index, b = a + m[0].length; if (used.some(u => a < u[1] && b > u[0])) return; used.push([a, b]); out.push({ time: str(t), at: a, end: b }); };
    const AP = '([ap])\\.?\\s?m\\b\\.?', N = '(?<![\\d:./\\-])(\\d{1,2})(?:[:.](\\d{2}))?(?::\\d{2})?';
    // "between 2 and 4 PM", "10am - 12pm", "14:00 to 16:00": the start
    for (const m of text.matchAll(new RegExp(N + '\\s*(?:' + AP + ')?\\s*(?:-|\u2013|\u2014|to|and|until|till)\\s*(\\d{1,2})(?:[:.](\\d{2}))?(?::\\d{2})?\\s*(?:' + AP + ')?(?![\\d:/])', 'gi'))) {
      if (!m[3] && !m[6] && !(m[2] && m[5] && /:/.test(m[0]))) continue; // "2 to 4 people"
      const e = hm(m[4], m[5], m[6]); let s = hm(m[1], m[2], m[3] || m[6]);
      if (s && e && !m[3] && m[6] && s.h * 60 + s.mi > e.h * 60 + e.mi) s = hm(m[1], m[2], /^p/i.test(m[6]) ? 'a' : 'p'); // "11 to 1 PM"
      add(m, s && e ? s : null);
    }
    for (const m of text.matchAll(new RegExp(N.replace('[:.]', '[:.]?') + '\\s*' + AP, 'gi'))) add(m, hm(m[1], m[2], m[3]));
    // No am/pm: 11:00, 14:30:00. "3:30" is the afternoon, "03:30" is as written
    for (const m of text.matchAll(/(?<![\d:.\/\-])(\d{1,2}):(\d{2})(?::\d{2})?(?![\d:])/g)) { const t = hm(m[1], m[2]); if (t && m[1].length === 1 && t.h >= 1 && t.h <= 6) t.h += 12; add(m, t); }
    for (const m of text.matchAll(/\b(?:at|time:?)\s+(\d{1,2})\.(\d{2})(?![\d.])/gi)) add(m, hm(m[1], m[2]));
    for (const m of text.matchAll(/\b(?:at\s+)?(noon|midday)\b/gi)) add(m, { h: 12, mi: 0 });
    return out.sort((a, b) => a.at - b.at);
  }

  const before = (text, at, n) => { const s = text.slice(Math.max(0, at - n), at); return s.slice(s.lastIndexOf('\n') + 1); };
  const BAD_DATE = /(booked on|issued|sent( on)?|created|dated|placed( on)?|date of birth|birth|dob|valid\w*|expir\w*|until|before|no later than|by|rescheduled from|moved from|changed from|instead of|invoice date|order date|reply by)[\s:]*(?:\w{3,9},?\s*)?$/i;
  const GOOD_DATE = /(appointment|scheduled|confirmed|booked|rescheduled|moved|changed|visit|arriv\w*|deliver\w*|reservation|date|when)\b[^.\n]{0,40}$/i;
  const BAD_TIME = /(arrive|come|be there|check.?in|before|by|until|open|hours|call|cancel\w*|reply|closed?|sent)\b[^.\n]{0,22}$/i;
  function score(text, dates, times, today) {
    const T = iso(today);
    dates.forEach((d, i) => {
      const pre = before(text, d.at, 60), post = text.slice(d.end, d.end + 30);
      d.score = (d.iso >= T ? 3 : -3) - i * 0.1;
      if (BAD_DATE.test(pre)) d.score -= 4; else if (GOOD_DATE.test(pre)) d.score += 1;
      if (/\bfrom[\s:]*(?:\w{3,9},?\s*)?$/i.test(pre) && dates[i + 1] && /^[^.\n]{0,15}\bto\b/i.test(post) && dates[i + 1].at - d.end < 30) d.score -= 3; // moved from … to …
      if (times.some(t => t.at >= d.end ? t.at - d.end < 25 : d.at - t.end < 25)) d.score += 2;
    });
    const best = dates.slice().sort((a, b) => b.score - a.score)[0] || null;
    times.forEach((t, i) => {
      t.score = -i * 0.1;
      if (BAD_TIME.test(before(text, t.at, 40))) t.score -= 3;
      if (/\b(at|time|from|between)[\s:]*$/i.test(before(text, t.at, 12))) t.score += 1;
      if (best) { const gap = t.at >= best.end ? t.at - best.end : best.at - t.end; if (gap < 30) t.score += t.at >= best.end ? 3.5 : 3; else if (gap < 90) t.score += 1; }
    });
    return { date: best, time: times.slice().sort((a, b) => b.score - a.score)[0] || null };
  }

  const KIND = '(appointment|booking|reservation|consultation|meeting|interview|inspection|viewing|delivery|pick-?up|collection|check-?up|follow-?up|session|service|visit)';
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const tidy = s => s.replace(/https?:\/\/\S+/g, '').replace(/[*_~]+/g, '').replace(/\s+/g, ' ').replace(/^[\s,.:;\-]+|[\s,.:;\-]+$/g, '').slice(0, 90);
  // A name ends at a bracket, a comma, a full stop (not the one in "Dr."), or words that start the next part
  const cut = s => tidy(s.replace(/\b(Dr|Mr|Mrs|Ms|Prof|St)\./gi, '$1\u0001').split(/[(,;!\n]|:(?=\s|$)|\.(?=\s|$)|\s-\s|\s(?:is|are|was|has|have|had|will|on|at|for|in|by|to|from|scheduled|confirmed|booked|between|tomorrow|today|tonight|this|next|\d{1,4}[-\/:.]\d|\d{1,2}(?:st|nd|rd|th)|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/i)[0].replace(/\u0001/g, '.'));
  function titleOf(text, dates, times) {
    const lines = text.split('\n').map(tidy).filter(Boolean), hit = l => { const i = text.indexOf(l); return i >= 0 && [...dates, ...times].some(d => d.at >= i && d.at < i + l.length); };
    const skip = l => /^(dear|hi|hello|hey|good (morning|afternoon|evening)|greetings|thank|thanks|reminder|confirmation|confirmed|your\b|please|you\b|we\b|this is|note|ref|date|time|location|address)/i.test(l) || !/\p{L}{3}/u.test(l) || l.length > 70;
    const org = lines.length > 1 && !skip(lines[0]) && !hit(lines[0]) ? lines[0].split(/,|\s-\s|\s\|\s/)[0].trim() : '';
    let m, name = '';
    if ((m = text.match(new RegExp('\\b' + KIND + '\\s+(with|at)\\s+(?:the\\s+)?([^\\n]{2,90})', 'i'))) && !/^\d/.test(m[3]) && (name = cut(m[3]))) return cap(m[1].toLowerCase()) + ' ' + m[2].toLowerCase() + ' ' + name;
    if ((m = text.match(/\b(?:table|room)\b[^\n]{0,30}\b(?:at)\s+(?!\d)([^\n]{2,60})/i)) && (name = cut(m[1]))) return 'Booking at ' + name;
    if ((m = text.match(/\b(order|shipment|parcel|package|delivery)\b[^\n.]{0,30}\bfrom\s+(?!\d)([^\n]{2,60})/i)) && (name = cut(m[2]))) return 'Delivery from ' + name;
    let kind = '';
    if ((m = text.match(new RegExp('\\b(?:your|an?|the)\\s+((?:(?!(?:your|the|with|for|of|to|is|upcoming|next|confirmed|new)\\b)[\\p{L}&\u2019\'-]+\\s+){0,3}' + KIND + ')\\b', 'iu')))) kind = cap(m[1].replace(/\s+/g, ' '));
    else if (/\b(deliver(?:y|ed|ing)?|parcel|shipment|courier)\b/i.test(text)) kind = 'Delivery';
    else if ((m = text.match(new RegExp('\\b' + KIND + '\\b', 'i')))) kind = cap(m[1].toLowerCase());
    if (kind) return kind + (org ? ' \u00b7 ' + org : '');
    return org || lines.find(l => !skip(l) && !hit(l)) || (lines[0] || '').slice(0, 60) || 'Appointment';
  }

  /* -> { title, due, time, others: [other dates in the message], early: minutes to arrive early, notes } ; due and time are null when not found */
  function read(input, now) {
    now = now || new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), text = clean(input);
    if (!text) return { title: '', due: null, time: null, others: [], early: 0, notes: '' };
    // Web addresses are blanked (same length), so numbers inside them aren't read as dates
    const flat = text.replace(/(?:https?:\/\/|www\.)\S+/gi, m => ' '.repeat(m.length));
    const dates = findDates(flat, today), times = findTimes(flat, dates), best = score(flat, dates, times, today);
    const all = [best.date && best.date.other, ...dates.map(d => d.iso)].filter(Boolean);
    const e = flat.match(/(\d{1,2})\s*(?:minutes?|mins?)\s+(?:early|earlier|prior|before|in advance|ahead)/i);
    return {
      title: titleOf(text, dates, times), due: best.date ? best.date.iso : null, time: best.time ? best.time.time : null,
      others: [...new Set(all)].filter(x => x !== best.date.iso), early: e && +e[1] > 0 ? +e[1] : 0, notes: text
    };
  }
  const api = { read };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyAppt = api;
})(typeof window !== 'undefined' ? window : globalThis);
