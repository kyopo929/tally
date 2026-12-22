
// ───────────────────────── Follow up: fixes owed, and delivery dates to chase ─────────────────────────
const isOpen = i => i.status !== 'Resolved';
const owedOn = lineId => (D.issuesByLine.get(lineId) || []).filter(i => isOpen(i) && i.kind !== 'Warranty claim').sort((a, b) => a.created_at.localeCompare(b.created_at));
const KIND_TEXT = { Short: 'missing', 'Wrong item': 'wrong part', Damaged: 'damaged', Rejected: 'rejected', 'Warranty claim': 'failed, under warranty', Other: 'other problem' };
const issueWhen = i => { const d = D.delivery.get(i.delivery_id) || {}; return d.received_date || d.ship_date || i.failed_date || String(i.created_at).slice(0, 10); };
const issueText = i => `${i.qty != null ? fmtN(i.qty) + ' ' : ''}${KIND_TEXT[i.kind] || lc(i.kind)}${i.came_as ? `, ${i.came_as} came instead` : ''}`;
const chasedText = (date, n) => date ? `Followed up ${fmtD(date)}${n > 1 ? ` (${n} times)` : ''}` : '';
const lateLines = () => openLines().filter(l => D.L.get(l.id).late), noDate = () => openLines().filter(l => !D.L.get(l.id).expected);
const followCount = () => db.issues.filter(isOpen).length + lateLines().length;

function fixGroups() {
  const q = lc(ui.q.trim());
  const rows = db.issues.filter(isOpen).filter(i => !q || [i.description, i.kind, i.came_as, i.claim_ref, (D.delivery.get(i.delivery_id) || {}).dn_number, issuePO(i)].some(v => lc(v).includes(q)) || (issuePart(i) && matchesPart(issuePart(i), q)));
  return [...group(rows, 'delivery_id')].map(([id, is]) => ({ id, d: D.delivery.get(id), is, since: is.map(issueWhen).sort()[0], chased: is.map(i => i.chased_date || '').sort().pop(), n: Math.max(...is.map(i => i.chased_count || 0)) })).sort((a, b) => a.since.localeCompare(b.since));
}
const issuePO = i => orderName((D.line.get(i.order_line_id) || D.delivery.get(i.delivery_id) || {}).order_id);

VIEWS.follow = () => {
  const gs = fixGroups(), n = sum(gs, g => g.is.length), q = lc(ui.q.trim());
  const back = x => `<select class="fback" data-edit="issues:${x.id}:wrong_back" aria-label="What happens to the parts that came">${[['', 'Parts here: decide'], 'To send back', 'Sent back', 'Keeping them'].map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${v}" ${v === (x.wrong_back || '') ? 'selected' : ''}>${t}</option>`; }).join('')}</select>`;
  const hasParts = x => ['Wrong item', 'Damaged', 'Rejected'].includes(x.kind);
  const row = i => `<div class="fix"><div class="fix-what"><span class="fix-n">${i.qty != null ? fmtN(i.qty) : ''}</span> <span class="pill ${i.kind === 'Short' ? 'amber' : 'red'}">${esc(KIND_TEXT[i.kind] || i.kind)}</span> ${issuePart(i) ? partCell(issuePart(i)) + ` <span class="small">${esc(partDesc(issuePart(i)))}</span>` : ''}
      <div class="small">${esc([i.came_as ? i.came_as + ' came instead.' : '', i.description].filter(Boolean).join(' '))}</div></div>
    ${hasParts(i) ? back(i) : ''}<button class="btn small" data-act="fixIssue" data-id="${i.id}">${ICON.check}Fixed…</button><button class="iconbtn" title="Edit" data-act="editIssue" data-id="${i.id}">${ICON.edit}</button></div>`;
  const fixes = `<div class="section-title"><h2>Fixes owed to you</h2><span class="spacer"></span>${n ? `<button class="btn small" data-act="chaseFixes">${ICON.copy}Write email for all</button>` : ''}</div>` +
    (gs.length ? `<div class="pos">${gs.map(g => `<section class="po"><div class="fix-head"><div><b>${g.d ? `<a href="#/deliveries/${g.id}">${esc(g.d.dn_number)}</a>` : 'Not on a delivery'}</b> <span class="small">${esc(g.d ? orderName(g.d.order_id) : '')}</span>
        <div class="small">${daysSince(g.since) > 0 ? 'Open ' + fmtAge(daysSince(g.since)) : 'New today'}${g.chased ? ` · ${chasedText(g.chased, g.n)}` : ' · not followed up here yet'}</div></div><span class="spacer"></span><button class="btn small" data-act="chaseFixes" data-id="${g.id || 'none'}">${ICON.copy}Write email</button></div>${g.is.map(row).join('')}</section>`).join('')}</div>` : `<div class="tbl-wrap"><div class="empty">${q ? 'Nothing here matches.' : 'Nothing to fix. When a shipment doesn’t match its packing list, it shows here.'}</div></div>`);
  const left = db.issues.filter(i => !isOpen(i) && hasParts(i) && (i.wrong_back === 'To send back' || i.kind === 'Wrong item' && !i.wrong_back));
  const leftHtml = left.length && !q ? `<div class="section-title"><h2>Wrong parts still with you</h2><span class="small">The problem is settled, the parts aren’t</span></div><section class="po">${left.map(i => `<div class="fix"><div class="fix-what"><span class="fix-n">${fmtN(i.qty)}</span> ${esc(i.came_as || (issuePart(i) ? 'sent instead of ' + mainNo(issuePart(i)) : 'parts'))} <span class="small">${esc((D.delivery.get(i.delivery_id) || {}).dn_number || '')}</span></div>${back(i)}</div>`).join('')}</section>` : '';

  const pos = byOrder(openLines()).map(g => { const need = g.ls.filter(l => !D.L.get(l.id).expected), late = g.ls.filter(l => D.L.get(l.id).late), asked = need.concat(late).map(l => l.asked_date || '').sort(); return { ...g, need, late, asked: asked.pop() || '', never: need.concat(late).filter(l => !l.asked_date).length, n: Math.max(0, ...need.concat(late).map(l => l.asked_count || 0)) }; })
    .filter(g => !q || [g.o.po_number, g.o.title, g.o.wet_so].some(v => lc(v).includes(q)) || g.ls.some(l => matchesPart(l.part_id, q))).sort((a, b) => !!b.late.length - !!a.late.length || !!b.need.length - !!a.need.length || (b.age ?? -1) - (a.age ?? -1));
  const ask = new Set([...noDate(), ...lateLines()]), urgent = [...ask].filter(l => l.urgent).length;
  const dates = `<div class="section-title"><h2>Delivery dates</h2><span class="spacer"></span>${urgent ? `<button class="btn small" data-act="chaseDates" data-v="urgent">${ICON.copy}Ask about ${urgent} urgent</button>` : ''}${ask.size ? `<button class="btn small" data-act="chaseDates">${ICON.copy}Ask about all ${ask.size}</button>` : ''}</div>` +
    (pos.length ? `<section class="po">${pos.map(g => { const next = g.ls.map(l => D.L.get(l.id).expected).filter(Boolean).sort()[0];
      return `<div class="fix"><div class="fix-what"><b><a href="#/orders/${g.o.id}">${esc(g.o.po_number || g.o.title)}</a></b> <span class="small">${esc(g.o.po_number ? g.o.title : '')}</span><div class="small">${[g.late.length ? `<span class="late">${g.late.length} past the date given</span>` : '', g.need.length ? `${g.need.length} of ${g.ls.length} with no date` : next && !g.late.length ? 'All have a date, next ' + fmtD(next) : '', g.need.length || g.late.length ? (g.asked ? `asked ${fmtD(g.asked)}${g.n > 1 ? ` (${g.n} times)` : ''}${g.never ? `, ${g.never} never asked` : ''}` : 'not asked yet') : ''].filter(Boolean).join(' · ')}</div></div>
        ${g.need.length || g.late.length ? `<button class="btn small" data-act="chaseDates" data-id="${g.o.id}">${ICON.copy}Ask</button>` : ''}<button class="btn small" data-act="enterDates" data-id="${g.o.id}">${ICON.edit}Enter dates</button></div>`; }).join('')}</section>` : `<div class="tbl-wrap"><div class="empty">${q ? 'Nothing here matches.' : 'Nothing outstanding.'}</div></div>`);
  return { title: '', tools: `<button class="btn primary" data-act="newDelivery">${ICON.truck}Something arrived</button><button class="btn" data-act="newIssue">${ICON.plus}Report a problem</button>`, html: `<div class="follow">${fixes}${leftHtml}${dates}</div>` };
};

// The email, ready to look over and copy. Marking it as sent is what remembers the date.
function chaseSheet({ title, key, body, sent, task }) {
  const hi = () => `Hi${settings.who ? ' ' + settings.who : ''},`;
  openSheet({
    title, wide: true,
    body: `<div class="form"><label>Who you’re asking<input id="chWho" value="${esc(settings.who || '')}" placeholder="First name" autocomplete="off"></label>
        <label>Remind me in Tally if there’s no answer<select id="chDays">${[['', 'No reminder'], [2, 'In 2 days'], [3, 'In 3 days'], [7, 'In a week']].map(([v, t]) => `<option value="${v}" ${String(v) === String(settings.chaseDays || '') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="full">Email<textarea id="chText" rows="16">${esc(hi() + '\n\n' + body)}</textarea></label></div><p class="hint">Nothing is sent from here. Copy it into Outlook or WhatsApp, and Tally notes that you followed up today.</p><div class="err" id="sheetErr"></div>`,
    foot: '<button class="btn" id="chCopy">Copy only</button><span class="spacer"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="chSent">Copy and mark as followed up</button>',
    onMount: el => {
      const ta = $('#chText', el), copy = async () => { try { await host.copy(ta.value); return true; } catch (e) { ta.focus(); ta.select(); $('#sheetErr', el).textContent = 'Couldn’t copy. The text is selected: press Ctrl+C.'; return false; } };
      $('#chWho', el).oninput = e => { settings.who = e.target.value.trim(); saveSettings(); ta.value = ta.value.replace(/^Hi[^\n]*,/, hi()); };
      $('#chCopy', el).onclick = async () => { if (await copy()) toast('Copied'); };
      $('#chSent', el).onclick = async () => {
        if (!await copy()) return; const btn = $('#chSent', el), days = +$('#chDays', el).value || 0; btn.disabled = true; settings.chaseDays = days || ''; saveSettings();
        try { await sent(); } catch (e) { $('#sheetErr', el).textContent = 'Copied, but not marked: ' + friendlyError(e); btn.disabled = false; render(); return; }
        if (days && host.remind) host.remind({ key, title: task, who: settings.who || 'WET shipping', days });
        closeSheet(); render(); toast(days ? `Copied. Tally reminds you in ${days} days` : 'Copied and marked as followed up');
      };
    },
  });
}
const nextCount = (n, date) => date === todayISO() ? n || 1 : (n || 0) + 1; // twice on one day counts once
Object.assign(ACTIONS, {
  chaseFixes: b => {
    const gs = fixGroups().filter(g => !b.dataset.id || (g.id || 'none') === b.dataset.id), is = gs.flatMap(g => g.is); if (!is.length) return;
    const names = gs.map(g => g.d ? g.d.dn_number : 'warranty claims');
    chaseSheet({ title: 'Follow up on fixes', key: 'fix:' + (b.dataset.id || 'all'), task: 'Fixes on ' + (names.length > 3 ? names.length + ' BK shipments' : names.join(', ')),
      body: `We still have these problems open from past shipments. Can you please tell me when the missing and replacement parts will ship, or take them off the invoice?\n\n` + gs.map(g => `${[g.d ? g.d.dn_number : 'Other problems', g.d ? orderName(g.d.order_id) : ''].filter(Boolean).join(', ')}${g.d ? ` (${g.d.received_date ? 'arrived' : 'shipped'} ${fmtD(g.since)})` : ''}\n` +
        g.is.map(i => `- ${issuePart(i) ? `${mainNo(issuePart(i))} ${partDesc(issuePart(i))}: ` : ''}${issueText(i)}${i.description && !i.came_as ? `. ${i.description}` : ''}${i.claim_ref ? ` (claim ${i.claim_ref})` : ''}`).join('\n')).join('\n\n') + '\n\nThank you.',
      sent: async () => { for (const i of is) await upd('issues', i.id, { chased_date: todayISO(), chased_count: nextCount(i.chased_count, i.chased_date) }); } });
  },
  chaseDates: b => {
    const ls = [...new Set([...lateLines(), ...noDate()])].filter(l => b.dataset.id ? l.order_id === b.dataset.id : b.dataset.v !== 'urgent' || l.urgent), gs = byOrder(ls); if (!ls.length) return;
    chaseSheet({ title: 'Ask for delivery dates', key: 'dates:' + (b.dataset.id || b.dataset.v || 'all'), task: `Delivery dates for ${b.dataset.id ? orderName(b.dataset.id) : b.dataset.v === 'urgent' ? 'urgent BK items' : 'BK orders'}`,
      body: `Can you please give me an expected delivery date for each of these outstanding items?\n\n` + gs.map(g => `${[g.o.po_number, g.o.wet_so && 'SO ' + g.o.wet_so, g.o.title].filter(Boolean).join(', ')}\n` + g.ls.map(l => { const c = D.L.get(l.id); return `- ${mainNo(l.part_id)} ${partDesc(l.part_id)}: ${fmtN(c.outstanding)}${l.urgent ? ', URGENT' : ''}${c.late ? `, was expected ${fmtD(c.expected)}` : ''}${c.staged ? `, ${fmtN(c.staged)} ready to ship` : ''}`; }).join('\n')).join('\n\n') + '\n\nThank you.',
      sent: async () => { for (const l of ls) await upd('order_lines', l.id, { asked_date: todayISO(), asked_count: nextCount(l.asked_count, l.asked_date) }); } });
  },
  enterDates: b => {
    const o = D.order.get(b.dataset.id), ls = (D.linesByOrder.get(o.id) || []).filter(l => D.L.get(l.id).outstanding > 0).sort(lineSort);
    openSheet({ title: `Delivery dates, ${o.po_number || o.title}`, wide: true,
      body: `<div class="alldates"><label>One date for <select id="dtWhich"><option value="none">items with no date</option><option value="urgent">urgent items</option><option value="ready">items ready to ship</option><option value="all">everything</option></select></label><input type="date" id="dtAll" aria-label="Date to fill in"><button class="btn small" id="dtFill">Fill in</button></div>
        ${o.expected_date ? `<p class="hint">The whole order is expected ${fmtD(o.expected_date)}. A date here overrides that for the item.</p>` : ''}
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Part</th><th class="num">Outstanding</th><th>Expected</th></tr></thead><tbody>${ls.map(l => `<tr><td>${partCell(l.part_id, l.ordered_as)}<div class="small">${esc(partDesc(l.part_id))} ${lineFlags(l)}</div></td><td class="num">${fmtN(D.L.get(l.id).outstanding)}</td><td class="tight"><input type="date" class="dt" data-l="${l.id}" value="${l.expected_date || ''}" aria-label="Expected date for ${esc(mainNo(l.part_id))}">${l.first_expected ? `<div class="small">first said ${fmtD(l.first_expected)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div><div class="err" id="sheetErr"></div>`,
      foot: '<span class="spacer"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="dtSave">Save dates</button>',
      onMount: el => {
        const inp = l => $(`.dt[data-l="${l.id}"]`, el);
        $('#dtFill', el).onclick = () => { const v = $('#dtAll', el).value, w = $('#dtWhich', el).value; if (!v) return $('#dtAll', el).focus(); ls.forEach(l => { if (w === 'all' || (w === 'none' && !inp(l).value) || (w === 'urgent' && l.urgent) || (w === 'ready' && D.L.get(l.id).staged)) inp(l).value = v; }); };
        $('#dtSave', el).onclick = async () => {
          const ch = ls.filter(l => (inp(l).value || '') !== (l.expected_date || '')); if (!ch.length) return closeSheet(); $('#dtSave', el).disabled = true;
          try { for (const l of ch) await upd('order_lines', l.id, { expected_date: inp(l).value || null }); } catch (e) { $('#sheetErr', el).textContent = friendlyError(e); $('#dtSave', el).disabled = false; return; }
          closeSheet(); render(); toast(`${ch.length} date${ch.length > 1 ? 's' : ''} saved`);
        };
      } });
  },
  fixIssue: b => {
    const i = db.issues.find(x => x.id === b.dataset.id), w = i.kind === 'Warranty claim';
    formSheet({ title: 'How was it fixed?', intro: `<b>${esc(issuePart(i) ? mainNo(issuePart(i)) : '')}</b> ${esc(issuePart(i) ? partDesc(issuePart(i)) : '')}: ${esc(issueText(i))}`,
      fields: [{ k: 'how', label: 'What happened', type: 'select', full: true, options: [['Replaced', 'The right parts arrived'], ['Credited', 'Taken off the invoice'], ...(w || i.kind === 'Short' ? [] : [['Kept', 'We’re using the parts that came']])] },
        { k: 'qty', label: 'How many', type: 'number', required: i.qty != null }, { k: 'date', label: 'Date', type: 'date' }, ...(w ? [] : [{ k: 'dn', label: 'Delivery note they came on (if you have it)', full: true, list: db.deliveries.map(d => d.dn_number) }])],
      values: { how: 'Replaced', qty: i.qty, date: todayISO() }, saveLabel: 'Save', after: w ? '' : '<p class="hint">Right parts count as delivered. Parts taken off the invoice stay outstanding on the PO, since they were ordered and never came. If they’re no longer coming at all, mark that line cancelled in the order.</p>',
      onSave: async v => {
        const date = v.date || todayISO(); if (i.qty != null && !(v.qty > 0 && v.qty <= +i.qty)) throw new Error(`Between 1 and ${fmtN(i.qty)}.`);
        const undo = []; const part = i.part_id || (D.line.get(i.order_line_id) || {}).part_id, o = (D.line.get(i.order_line_id) || D.delivery.get(i.delivery_id) || {}).order_id;
        try {
          if (!w && part && v.qty > 0 && v.how === 'Replaced') {
            let d = v.dn && db.deliveries.find(x => lc(x.dn_number) === lc(v.dn));
            if (!d) { d = await ins('deliveries', { dn_number: v.dn || standInName(D.order.get(o) || {}, date), order_id: o || null, received_date: date }); undo.push(() => del('deliveries', d.id)); }
            const x = await ins('delivery_lines', { delivery_id: d.id, order_line_id: i.order_line_id, part_id: part, qty: v.qty, notes: 'Replacement for ' + ((D.delivery.get(i.delivery_id) || {}).dn_number || 'a reported problem') }); undo.unshift(() => del('delivery_lines', x.id));
          }
          if (!w && part && v.qty > 0 && v.how === 'Kept' && i.delivery_id) { const x = await ins('delivery_lines', { delivery_id: i.delivery_id, order_line_id: i.order_line_id, part_id: part, qty: v.qty, notes: `Kept: ${issueText({ ...i, qty: null })}` }); undo.unshift(() => del('delivery_lines', x.id)); }
          await settle(i, v.qty, v.how, date);
        } catch (e) { for (const u of undo) await u().catch(() => {}); throw e; }
      } });
  },
});
const standInName = (o, date) => { const base = [o.po_number || o.title || 'Delivery', fmtD(date)].join(', '); let dn = base; for (let n = 2; db.deliveries.some(d => lc(d.dn_number) === lc(dn)); n++) dn = `${base} (${n})`; return dn; };
// Settle all of a problem, or part of it: the settled part becomes its own finished record and the rest stays open
async function settle(i, qty, how, date) {
  const done = { status: 'Resolved', resolved_date: date, fixed_how: how, ...(how === 'Kept' ? { wrong_back: 'Keeping them' } : {}) };
  if (i.qty == null || qty == null || qty >= +i.qty) return upd('issues', i.id, done);
  const { id, user_id, updated_at, ...copy } = i, x = await ins('issues', { ...copy, ...done, qty });
  try { return await upd('issues', i.id, { qty: +i.qty - qty }); } catch (e) { await del('issues', x.id).catch(() => {}); throw e; }
}

// ───────────────────────── Something arrived: the packing list against what's really in the box ─────────────────────────
const poKey = v => String(v || '').replace(/\D/g, '');
function arrivedSheet(orderId, files = []) {
  const opts = byOrder(openLines()), keep = {}; let shown = new Set(), extra = [], shipped = null, queue = [...files];
  const S = id => keep[id] || (keep[id] = { p: '', g: '', kind: 'Short', as: '', own: false, owed: false });
  const rows = id => (D.linesByOrder.get(id) || []).filter(l => D.L.get(l.id).outstanding > 0 || shown.has(l.id)).sort((a, b) => shown.has(b.id) - shown.has(a.id) || lineSort(a, b));
  const off = id => { const k = S(id); return Math.max(0, (+k.p || 0) - (+k.g || 0)); };
  openSheet({
    title: 'Something arrived', wide: true,
    body: `<label class="pldrop" id="plDrop">${ICON.file}<span><b>Drop the packing list PDF here</b>, or click to choose. Several at once is fine.<span class="small" id="plSaid">Tally fills in the order and the quantities. You only change what’s different in the box.</span></span><input type="file" id="plFile" accept="application/pdf,.pdf" multiple hidden></label>
      <div class="form"><label class="full">Which order<select id="arOrder"><option value="">Choose…</option>${opts.map(g => `<option value="${g.o.id}" ${g.o.id === orderId ? 'selected' : ''}>${esc(g.o.po_number || '(no PO)')} · ${esc(g.o.title)} · ${fmtN(g.st.outstanding)} outstanding</option>`).join('')}</select></label>
      <label>Arrived on<input type="date" id="arDate" value="${todayISO()}"></label><label>Delivery note or SO number (if you have it)<input id="arDn" autocomplete="off"></label></div>
      <div id="arExtra"></div><div id="arLines"></div><div class="err" id="sheetErr"></div>`,
    foot: '<span class="small" id="arSum"></span><span class="spacer"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="arSave" disabled>Save</button>',
    onMount: el => {
      const oid = () => $('#arOrder', el).value, picked = () => rows(oid()).map(l => ({ l, k: S(l.id), qty: +S(l.id).g || 0, bad: off(l.id) })).filter(x => x.qty > 0 || x.bad > 0);
      const total = () => {
        const p = picked(), over = p.filter(x => x.qty > D.L.get(x.l.id).outstanding), bad = sum(p, x => x.bad);
        $('#arSave', el).disabled = !p.length; $('#arSum', el).innerHTML = p.length ? `${p.length} item${p.length > 1 ? 's' : ''}, ${fmtN(sum(p, x => x.qty))} good${bad ? ` · <span class="late">${fmtN(bad)} not right</span>` : ''}${over.length ? ` · <span class="late">${over.map(x => esc(mainNo(x.l.part_id))).join(', ')}: more than outstanding</span>` : ''}` : '';
      };
      // under an item: what's wrong with the ones that aren't good, and whether good ones make up for an earlier problem
      const more = id => {
        const k = S(id), n = off(id), ow = owedOn(id), g = +k.g || 0, box = $(`[data-more="${id}"]`, el); if (!box) return;
        box.innerHTML = (n ? `<div class="arbad"><b>${fmtN(n)} not right:</b><select data-kind="${id}">${[['Short', 'Missing'], ['Wrong item', 'Wrong part'], ['Damaged', 'Damaged']].map(([v, t]) => `<option value="${v}" ${v === k.kind ? 'selected' : ''}>${t}</option>`).join('')}</select>${k.kind === 'Wrong item' ? `<input data-as="${id}" value="${esc(k.as)}" placeholder="What came instead?" list="arParts" autocomplete="off">` : ''}</div>` : '') +
          (ow.length && g ? `<label class="arowed"><input type="checkbox" data-owed="${id}" ${k.owed ? 'checked' : ''}> These make up for the ${fmtN(sum(ow, i => i.qty))} still owed from ${esc([...new Set(ow.map(i => (D.delivery.get(i.delivery_id) || {}).dn_number).filter(Boolean))].join(', ') || 'an earlier problem')}</label>` : '');
      };
      const draw = () => {
        const q = lc(($('#arFind', el) || {}).value || ''), all = rows(oid()), box = $('#arLines', el);
        $('#arExtra', el).innerHTML = extra.length ? `<div class="warnbox">On the packing list, but not on this PO: ${extra.map(r => `<b>${esc(r.item || r.client)}</b> ${esc(r.desc)} (${fmtN(r.qty)})`).join('; ')}. This is saved in the delivery’s notes.</div>` : '';
        if (!oid()) { box.innerHTML = ''; return total(); }
        if (!$('#arTbl', el)) box.innerHTML = `<datalist id="arParts">${db.parts.filter(p => !p.archived).map(p => `<option value="${esc(mainNo(p.id) + ' ' + p.description)}">`).join('')}</datalist>${all.length > 8 ? '<input id="arFind" class="arfind" placeholder="Find a part" autocomplete="off">' : ''}<div class="tbl-wrap" id="arTbl"></div>`;
        const ls = all.filter(l => matchesPart(l.part_id, q));
        $('#arTbl', el).innerHTML = `<table class="tbl"><thead><tr><th>Part</th><th class="num">Outstanding</th><th class="num">Packing list says</th><th class="num">Good ones received</th><th></th></tr></thead><tbody>${ls.map(l => { const c = D.L.get(l.id), k = S(l.id), no = esc(mainNo(l.part_id)); return `<tr><td>${partCell(l.part_id, l.ordered_as)}<div class="small">${esc(partDesc(l.part_id))} ${l.urgent ? '<span class="pill red">Urgent</span>' : ''}</div><div data-more="${l.id}"></div></td><td class="num">${fmtN(c.outstanding)}</td><td class="num"><input type="number" min="0" step="any" inputmode="decimal" class="arq" data-p="${l.id}" value="${esc(k.p)}" aria-label="Packing list quantity for ${no}"></td><td class="num"><input type="number" min="0" step="any" inputmode="decimal" class="arq" data-l="${l.id}" value="${esc(k.g)}" aria-label="Good ones received of ${no}"></td><td class="tight">${shown.has(l.id) ? '' : `<button class="btn small" data-all="${l.id}" title="All ${fmtN(c.outstanding)} arrived">All</button>`}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No match.</td></tr>'}</tbody></table>`;
        ls.forEach(l => more(l.id)); total();
      };
      const clear = () => { Object.keys(keep).forEach(k => delete keep[k]); shown = new Set(); extra = []; shipped = null; };
      const said = (t, bad) => { const s = $('#plSaid', el); s.innerHTML = t; s.classList.toggle('late', !!bad); };
      const next = async () => {
        const f = queue.shift(); if (!f) return; said('Reading ' + esc(f.name) + '…');
        const skip = m => { said(m + (queue.length ? ' <button type="button" class="link" id="plNext">Go to the next one</button>' : ''), true); };
        let r = null; try { r = readPacking(await host.pdf(f)); } catch (e) { console.error(e); }
        if (!el.isConnected) return; if (!r) return skip(`${esc(f.name)} doesn’t read as a packing list. Fill in the quantities below instead.`);
        const dn = r.so ? 'SO' + poKey(r.so) : '', o = db.orders.find(x => poKey(x.po_number) && poKey(x.po_number) === poKey(r.po));
        clear(); $('#arLines', el).innerHTML = '';
        const have = dn && db.deliveries.find(d => poKey(d.dn_number) === poKey(dn) && /^(so|pl)?\s*\d+$/i.test(d.dn_number));
        if (have) { $('#arOrder', el).value = ''; draw(); return skip(`<b>${esc(have.dn_number)}</b> is already recorded. <a href="#/deliveries/${have.id}">Open it</a> to change it.`); }
        if (!o) { $('#arOrder', el).value = ''; draw(); return skip(`This packing list is for PO ${esc(r.po || '?')}, which isn’t in BK Orders. Add the order first.`); }
        const sel = $('#arOrder', el); if (![...sel.options].some(x => x.value === o.id)) sel.add(new Option(`${o.po_number} · ${o.title}`, o.id)); sel.value = o.id; $('#arDn', el).value = dn; shipped = r.shipped || null;
        for (const x of r.rows) {
          const pid = partIdFor(x.item) || partIdFor(x.client), ls = (D.linesByOrder.get(o.id) || []).filter(l => pid && l.part_id === pid && !l.cancelled).sort((a, b) => D.L.get(b.id).outstanding - D.L.get(a.id).outstanding);
          if (!ls.length) { extra.push(x); continue; }
          let left = x.qty; ls.forEach((l, n) => { const room = Math.max(0, D.L.get(l.id).outstanding - (+S(l.id).p || 0)), take = n === ls.length - 1 ? left : Math.min(left, room); if (take > 0) { S(l.id).p = S(l.id).g = String((+S(l.id).p || 0) + take); shown.add(l.id); left -= take; } });
        }
        said(`Read <b>${esc(f.name)}</b>: ${r.rows.length} item${r.rows.length > 1 ? 's' : ''}, all counted as good. Change “Good ones received” where the box is different.${queue.length ? ` ${queue.length} more after this one.` : ''}`); draw();
      };
      const take = fs => { queue = [...fs].filter(f => /pdf$/i.test(f.type || f.name)); if (queue.length) next(); else said('That isn’t a PDF.', true); };
      const drop = $('#plDrop', el);
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('on'); }; drop.ondragleave = () => drop.classList.remove('on'); drop.ondrop = e => { e.preventDefault(); drop.classList.remove('on'); take(e.dataTransfer.files); };
      $('#plFile', el).onchange = e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) take(fs); };
      $('#arOrder', el).onchange = () => { clear(); $('#arLines', el).innerHTML = ''; draw(); };
      el.addEventListener('input', e => {
        const t = e.target, s = t.dataset; if (t.id === 'arFind') return draw();
        if (s.p) { const k = S(s.p); k.p = t.value; if (!k.own) { k.g = t.value; $(`[data-l="${s.p}"]`, el).value = t.value; } more(s.p); total(); }
        if (s.l) { const k = S(s.l); k.g = t.value; k.own = t.value !== ''; more(s.l); total(); }
        if (s.as) S(s.as).as = t.value; if (s.owed) S(s.owed).owed = t.checked;
      });
      el.addEventListener('change', e => { const s = e.target.dataset; if (s.kind) { S(s.kind).kind = e.target.value; more(s.kind); const i = $(`[data-as="${s.kind}"]`, el); if (i) i.focus(); } });
      el.addEventListener('click', e => { if (e.target.id === 'plNext') { e.preventDefault(); next(); } const b = e.target.closest('[data-all]'); if (b) { const id = b.dataset.all, k = S(id); k.g = String(D.L.get(id).outstanding); k.own = true; $(`[data-l="${id}"]`, el).value = k.g; more(id); total(); } });
      $('#arSave', el).onclick = async () => {
        const p = picked(), date = $('#arDate', el).value || todayISO(), o = D.order.get(oid()), btn = $('#arSave', el); if (!p.length) return; btn.disabled = true;
        const dn = $('#arDn', el).value.trim() || standInName(o, date), good = p.filter(x => x.qty > 0), bad = p.filter(x => x.bad > 0); let d;
        try {
          d = await ins('deliveries', { dn_number: dn, order_id: o.id, received_date: date, ship_date: shipped, notes: extra.length ? 'On the packing list, but not on this PO: ' + extra.map(r => `${r.item || r.client} ${r.desc} (${r.qty})`).join('; ') : null });
          if (good.length) await ins('delivery_lines', good.map(x => ({ delivery_id: d.id, order_line_id: x.l.id, part_id: x.l.part_id, shipped_as: x.l.ordered_as, qty: x.qty })));
          if (bad.length) await ins('issues', bad.map(x => ({ delivery_id: d.id, order_line_id: x.l.id, part_id: x.l.part_id, kind: x.k.kind, qty: x.bad, came_as: x.k.kind === 'Wrong item' && x.k.as.trim() || null, description: `Packing list ${fmtN(+x.k.p)}, good ones ${fmtN(x.qty)}.` })));
        } catch (err) { if (d) await del('deliveries', d.id).catch(() => {}); $('#sheetErr', el).textContent = friendlyError(err); btn.disabled = false; return; }
        let missed = false;
        for (const x of good) if (x.k.owed) { let n = x.qty; for (const i of owedOn(x.l.id).filter(i => i.delivery_id !== d.id)) { if (n <= 0) break; const t = i.qty == null ? n : Math.min(n, +i.qty); try { await settle(i, t, 'Replaced', date); } catch (e) { missed = true; } n -= t; } }
        // what shipping sent was among what it had ready
        for (const x of p) if (+x.l.staged_qty && (x.l.staged_date || '') <= date) await upd('order_lines', x.l.id, { staged_qty: Math.max(0, x.l.staged_qty - Math.max(+x.k.p || 0, x.qty)) || null }).catch(() => {});
        closeSheet(); render(); toast(missed ? 'Delivery saved, but an earlier problem is still marked open. Settle it in Follow up.' : `Saved ${dn}${bad.length ? `. ${bad.length} problem${bad.length > 1 ? 's' : ''} added to Follow up` : ''}`, missed);
        if (queue.length) arrivedSheet(null, queue);
      };
      if (queue.length) next(); else draw();
    },
  });
}
