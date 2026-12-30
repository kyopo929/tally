'use strict';
(() => {
  const $ = id => document.getElementById(id), call = window.__TAURI__.core.invoke, root = document.documentElement;
  const text = $('text'), menu = $('menu');
  let colors = [], sent = false, timer = 0;

  /* ---- the message line at the bottom ---- */
  function say(m, o) {
    clearTimeout(timer); $('bar').hidden = !m; $('msg').textContent = m || ''; $('undo').hidden = !(o && o.undo);
    if (m && o && o.ms) timer = setTimeout(() => say(''), o.ms);
  }
  const setColor = c => { root.dataset.color = c; };
  const setTop = on => { $('pin').setAttribute('aria-pressed', String(on)); $('pin').title = on ? 'On top of other windows. Click to let them cover it' : 'Keep on top of other windows'; };
  function setSent(on) {
    sent = on; text.readOnly = on; root.classList.toggle('sent', on); $('tally').disabled = on;
    if (on) say('Waiting for Tally', { undo: true }); else say('');
  }

  /* ---- small menus ---- */
  function openMenu(kind, items) {
    if (!menu.hidden && menu.dataset.kind === kind) return shut(true);
    menu.dataset.kind = kind; menu.textContent = ''; menu.hidden = false;
    items.forEach(i => { const b = document.createElement('button'); b.type = 'button'; if (i.color) { b.className = 'sw'; b.dataset.color = i.color; b.title = b.ariaLabel = i.label; } else b.textContent = i.label; b.onclick = () => { shut(true); i.go(); }; menu.appendChild(b); });
    menu.firstChild.focus();
  }
  function shut(focus) { if (menu.hidden) return; menu.hidden = true; if (focus) text.focus(); }

  /* ---- Send to Tally ---- */
  async function send(each) {
    const tasks = window.JotSplit.toTasks(text.value, each); if (!tasks.length) return;
    try { await call('note_send', { tasks }); setSent(true); } catch (e) { say(String(e), { ms: 6000 }); }
  }
  function sendMenu() {
    if (sent) return;
    const n = window.JotSplit.lines(text.value).length;
    if (!n) { say('Nothing to send yet', { ms: 2500 }); text.focus(); return; }
    if (n === 1) return send(false);
    openMenu('tally', [{ label: 'One task, the rest as its notes', go: () => send(false) }, { label: n + ' tasks, one per line', go: () => send(true) }]);
  }

  /* ---- buttons and keys ---- */
  text.addEventListener('input', () => call('note_text', { text: text.value }));
  $('add').onclick = () => call('note_new');
  $('done').onclick = () => call('note_close');
  $('tally').onclick = sendMenu;
  $('color').onclick = () => openMenu('color', colors.map(c => ({ color: c, label: c[0].toUpperCase() + c.slice(1), go: () => { setColor(c); call('note_color', { color: c }); } })));
  $('pin').onclick = () => { const on = $('pin').getAttribute('aria-pressed') !== 'true'; setTop(on); call('note_top', { on }); text.focus(); };
  $('undo').onclick = async () => { try { await call('note_unsend'); setSent(false); text.focus(); } catch (e) { say(String(e)); } };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!menu.hidden) shut(true); else if (!text.value.trim()) call('note_close'); }
    else if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); sendMenu(); }
    else if (!menu.hidden && /^Arrow/.test(e.key)) { e.preventDefault(); const b = [...menu.children], i = b.indexOf(document.activeElement), d = /Down|Right/.test(e.key) ? 1 : -1; b[(i + d + b.length) % b.length].focus(); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); call('list_show'); }
    else if (e.key === 'F5' || (e.ctrlKey && /^[rpg]$/i.test(e.key))) e.preventDefault(); // browser keys that make no sense in a note
  });
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('header button')) shut(false); });
  window.addEventListener('focus', () => { if (menu.hidden && document.activeElement === document.body) text.focus(); });
  window.addEventListener('blur', () => shut(false));

  /* ---- the program calls these ---- */
  window.jotFocus = () => text.focus();
  window.jotColor = setColor;
  window.jotTop = setTop;
  window.jotTaken = () => { say('In Tally'); root.classList.add('taken'); };

  call('note_get').then(v => {
    colors = v.colors; setColor(v.note.color); setTop(v.note.top);
    if (!text.value) text.value = v.note.text;
    if (v.note.sent) setSent(true);
    text.setSelectionRange(text.value.length, text.value.length);
    return call('note_ready');
  });
})();
