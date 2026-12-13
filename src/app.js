(function () {
  'use strict';
  const D = window.TallyDates;
  const KEY = 'tally.v1';
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const todayISO = () => D.toISO(new Date());
  // Private sections (Payments, Spending, Texts, Insurance) also need you signed in on this device, like Korean, so someone who opens
  // the address without your account sees none of them. Supabase keeps the sign-in in localStorage (sb-…-auth-token); a window that
  // signs in for the first time reloads once sync is set up, to show them (onSignedIn).
  const SIGNED0 = (() => { try { for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) return true; } catch (e) { } return false; })();
  const PRIV_FEATS = ['payments', 'spending', 'texts', 'insurance', 'invest', 'wishlist'];
  const feat = f => (((window.TALLY_CONFIG || {}).features) || []).includes(f) && (SIGNED0 || !PRIV_FEATS.includes(f));
  const PAY_ON = feat('payments'); // Payments section: original site only (api/_cfg.js), on every device (back on the phone, Dec 2026)
  const isPay = t => !!t && t.type === 'payment';
  const SP_ON = feat('spending'); // Spending: original site only (api/_cfg.js), on every device
  const isSpend = t => !!t && t.type === 'spend';
  const KO_ON = (((window.TALLY_CONFIG || {}).features) || []).includes('korean'); // Korean flashcards: original site only (api/_cfg.js), on every device
  const isKo = t => !!t && t.type === 'kocard';
  // ...and only while you're signed in (sync on), so someone opening the address without your account doesn't see it.
  // Supabase keeps the sign-in in localStorage (sb-…-auth-token), so this is known right at start-up, before sync connects.
  function koSignedIn() { if (sync.user) return true; try { for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) return true; } catch (e) { } return false; }
  const koOn = () => KO_ON && koSignedIn();
  const TX_ON = feat('texts'); // Texts page under More: original site only (api/_cfg.js)
  const QUIET = (((window.TALLY_CONFIG || {}).features) || []).includes('nopopups'); // no reminder pop-ups or notifications (Dec 2, 2026): reminders are seen in My Day
  const INS_ON = feat('insurance'); // Insurance (staff health insurance) under More: original site only (api/_cfg.js)
  const isIns = t => !!t && t.type === 'ins';
  const IV_ON = feat('invest'); // Investments (Schwab positions from its CSV export) under More: original site only (api/_cfg.js)
  const WI_ON = feat('wishlist'); // Wishlist (price tracking, checked hourly by the Windows app) under More: original site only (api/_cfg.js)
  const isMsg = t => !!t && t.type === 'msg'; // a text waiting in My Day (Settings → Texts in My Day)
  // When this copy of the app was built (build.py fills it in), shown on the lock screen and the sign-in sheet
  const BUILT = '/*BUILT*/';
  function builtLabel() {
    const t = new Date(BUILT); if (isNaN(t)) return '';
    const day = D.toISO(t), today = todayISO(), yest = D.toISO(D.addDays(new Date(), -1));
    const time = t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const date = day === today ? 'today' : day === yest ? 'yesterday' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: t.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
    return 'App last updated ' + date + ' at ' + time;
  }
  const COLORS = ['#2856c7', '#2a9d8f', '#d99100', '#c4372c', '#7b4fc9', '#3d8b37', '#d0559a', '#607089'];

  const I = {
    ko: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/></svg>',
    pay: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    up: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/></svg>',
    flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    all: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
    inbox: '<svg viewBox="0 0 24 24"><path d="M3.5 13.5l2.6-7.2A2 2 0 018 5h8a2 2 0 011.9 1.3l2.6 7.2V18a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/><path d="M3.5 13.5h5l1.5 2.5h4l1.5-2.5h5"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M17 2.5l3 3-3 3"/><path d="M4 11.5v-1a5 5 0 015-5h11M7 21.5l-3-3 3-3"/><path d="M20 12.5v1a5 5 0 01-5 5H4"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    dots: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18.5" cy="12" r="1"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M9 3.5h6l-1 6 3.5 3.5h-11L10 9.5zM12 13v7.5"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8.5 8.5"/></svg>',
    archive: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="4" rx="1"/><path d="M5 8.5v10a1 1 0 001 1h12a1 1 0 001-1v-10M10 12.5h4"/></svg>',
    notes: '<svg viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 017 0v3"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M5 12.5v6a2 2 0 002 2h10a2 2 0 002-2v-6"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 00-2-2h-7a2 2 0 00-2 2v9a2 2 0 002 2h2"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3.5V15M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/></svg>',
    idcard: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.2c.7-1.6 1.8-2.3 3.2-2.3s2.5.7 3.2 2.3M14.5 10h4M14.5 13.5h3"/></svg>',
    clip: '<svg viewBox="0 0 24 24"><path d="M20 11.5l-7.8 7.8a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4L15 6.9"/></svg>',
    journal: '<svg viewBox="0 0 24 24"><path d="M6 3.5h11a2 2 0 012 2v13a2 2 0 01-2 2H6z"/><path d="M6 3.5v17M9.5 8h6M9.5 11.5h6M9.5 15h4"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    eyeoff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 9 5 9.8 7-.4 1-1.4 2.6-2.9 4M6.6 6.6C4.4 8 2.9 10.2 2.2 12c.8 2 4.8 7 9.8 7 1.9 0 3.6-.7 5-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4M9 12h6M9 16h4"/></svg>',
    steps: '<svg viewBox="0 0 24 24"><path d="M4 7l2 2 3-3M4 15l2 2 3-3M12 8h8M12 16h8"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M3.5 12.2V4.5a1 1 0 011-1h7.7l8.3 8.3a1 1 0 010 1.4l-7.3 7.3a1 1 0 01-1.4 0z"/><circle cx="8" cy="8" r="1.3"/></svg>',
    done: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7L16 9.7"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
    restore: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 108-8 8.5 8.5 0 00-6 2.5L4 8.5"/><path d="M4 4v4.5h4.5"/></svg>',
    star: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M12 12.3l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke-width="1"/></svg>',
    meet: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0111 0"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M15.6 14.3a4.5 4.5 0 015 4.2"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M4 5.5h16v11H9l-4.5 3.5V5.5z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
    snail: '<svg viewBox="0 0 24 24"><path d="M3 18.5h12.5a5.5 5.5 0 10-5.5-5.5 3 3 0 006 0 1.2 1.2 0 00-1.2-1.2"/><path d="M3 18.5c0-2.4.8-4.2 2.4-5.3M5.4 13.2L4.3 9.4M7.3 12.6l.2-3.9"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5.5c0 4.4-3 8.2-7 9.5-4-1.3-7-5.1-7-9.5V6l7-3z"/><path d="M12 9v6M9 12h6"/></svg>',
    trend: '<svg viewBox="0 0 24 24"><path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M4 7.5A2.5 2.5 0 016.5 5H18v3"/><rect x="4" y="7.5" width="16" height="12" rx="2.5"/><path d="M16 13.5h.01"/></svg>',
    folder: '<svg viewBox="0 0 24 24"><path d="M3.5 7.5a2 2 0 012-2h4l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/></svg>'
  };

  /* ---------- themes ---------- */
  const THEMES = {
    harbor: { name: 'Harbor', note: 'Slate and cobalt',
      light: { bg: '#e4e9f2', surface: '#ffffff', side: '#f4f7fc', ink: '#121a2b', muted: '#56627a', line: '#d2d9e6', accent: '#1d4ed8', 'accent-soft': '#dbe5fd', hover: '#eef2fa' },
      dark: { bg: '#0d1220', surface: '#161d2e', side: '#121929', ink: '#e8edf7', muted: '#94a0b8', line: '#26304a', accent: '#6d93ff', 'accent-soft': '#1d2c55', hover: '#1c2540' } },
    sage: { name: 'Sage', note: 'Green, calm',
      light: { bg: '#dfe9e2', surface: '#fbfdfb', side: '#eef5f0', ink: '#15231a', muted: '#52685a', line: '#c9d9ce', accent: '#2f7a50', 'accent-soft': '#d4eadb', hover: '#e9f2ec' },
      dark: { bg: '#0e1611', surface: '#162019', side: '#121b15', ink: '#e2ede5', muted: '#8fa596', line: '#24362a', accent: '#5fc28a', 'accent-soft': '#183a26', hover: '#1c2a20' } },
    nordic: { name: 'Nordic', note: 'Frosty blue-gray',
      light: { bg: '#dde4ee', surface: '#fafbfd', side: '#edf1f7', ink: '#232a36', muted: '#59647a', line: '#c8d2e1', accent: '#3f6fa8', 'accent-soft': '#d5e2f2', hover: '#e8edf5' },
      dark: { bg: '#252b36', surface: '#323a49', side: '#2c3340', ink: '#eceff4', muted: '#a7b1c4', line: '#47516a', accent: '#88c0d0', 'accent-soft': '#375066', hover: '#3a4355' } },
    lavender: { name: 'Lavender', note: 'Violet',
      light: { bg: '#e7e3f5', surface: '#fdfcff', side: '#f3f0fb', ink: '#1f1a33', muted: '#625b7c', line: '#d6d0ea', accent: '#5b47c7', 'accent-soft': '#e2dcfa', hover: '#efebfa' },
      dark: { bg: '#120f1d', surface: '#1c1830', side: '#171427', ink: '#ebe7f7', muted: '#a199bf', line: '#302a4a', accent: '#a593ff', 'accent-soft': '#2d2556', hover: '#241f3b' } },
    sand: { name: 'Sand & Teal', note: 'Warm neutral, teal accent',
      light: { bg: '#ece5d8', surface: '#fffdf8', side: '#f6f1e7', ink: '#221e17', muted: '#6c6553', line: '#ddd3c1', accent: '#0f766e', 'accent-soft': '#d3ece8', hover: '#f3ede1' },
      dark: { bg: '#15130f', surface: '#201d18', side: '#1b1814', ink: '#eee9df', muted: '#aaa291', line: '#36312a', accent: '#3cc2b4', 'accent-soft': '#143a36', hover: '#2a261f' } },
    rosewood: { name: 'Rosewood', note: 'Dusty rose',
      light: { bg: '#f1e3e7', surface: '#fffbfc', side: '#f9f0f2', ink: '#2a1a20', muted: '#77606a', line: '#e5d0d7', accent: '#9d3457', 'accent-soft': '#f6dbe4', hover: '#f7ecef' },
      dark: { bg: '#1a1215', surface: '#251a1e', side: '#20161a', ink: '#f2e7ea', muted: '#b39da5', line: '#3d2c32', accent: '#f07ea3', 'accent-soft': '#452131', hover: '#2e2126' } },
    graphite: { name: 'Graphite', note: 'Black and white, no fuss',
      light: { bg: '#e4e4e7', surface: '#ffffff', side: '#f4f4f5', ink: '#18181b', muted: '#5f5f68', line: '#d4d4d8', accent: '#27272a', 'accent-soft': '#e4e4e7', hover: '#f1f1f3' },
      dark: { bg: '#0c0c0d', surface: '#1a1a1c', side: '#141416', ink: '#f0f0f2', muted: '#a1a1aa', line: '#2e2e32', accent: '#e4e4e7', 'accent-soft': '#2e2e32', hover: '#252528' } }
  };
  const POPULAR = {
    github: { name: 'GitHub', note: 'Clean and crisp',
      light: { bg: '#eaeef2', surface: '#ffffff', side: '#f6f8fa', ink: '#1f2328', muted: '#59636e', line: '#d1d9e0', accent: '#0969da', 'accent-soft': '#ddf4ff', hover: '#f3f5f7' },
      dark: { bg: '#010409', surface: '#0d1117', side: '#010409', ink: '#e6edf3', muted: '#9198a1', line: '#30363d', accent: '#4493f8', 'accent-soft': '#12233d', hover: '#151b23' } },
    solarized: { name: 'Solarized', note: 'The classic warm-cool pair',
      light: { bg: '#eee8d5', surface: '#fdf6e3', side: '#f5efdc', ink: '#073642', muted: '#657b83', line: '#e0d9c3', accent: '#268bd2', 'accent-soft': '#dfe9e6', hover: '#f7f0dd' },
      dark: { bg: '#00212b', surface: '#002b36', side: '#012631', ink: '#eee8d5', muted: '#93a1a1', line: '#0d3c48', accent: '#268bd2', 'accent-soft': '#0c3d55', hover: '#073642' } },
    gruvbox: { name: 'Gruvbox', note: 'Retro, earthy, orange',
      light: { bg: '#ebdbb2', surface: '#fbf1c7', side: '#f2e5bc', ink: '#3c3836', muted: '#7c6f64', line: '#d5c4a1', accent: '#af3a03', 'accent-soft': '#f3d9b1', hover: '#f4e8be' },
      dark: { bg: '#1d2021', surface: '#282828', side: '#232323', ink: '#ebdbb2', muted: '#a89984', line: '#3c3836', accent: '#fe8019', 'accent-soft': '#4a3020', hover: '#32302f' } },
    catppuccin: { name: 'Catppuccin', note: 'Soothing pastel (Latte / Mocha)',
      light: { bg: '#dce0e8', surface: '#eff1f5', side: '#e6e9ef', ink: '#4c4f69', muted: '#6c6f85', line: '#ccd0da', accent: '#8839ef', 'accent-soft': '#e4d7fb', hover: '#e6e9ef' },
      dark: { bg: '#11111b', surface: '#1e1e2e', side: '#181825', ink: '#cdd6f4', muted: '#a6adc8', line: '#313244', accent: '#cba6f7', 'accent-soft': '#3a2f52', hover: '#262637' } },
    dracula: { name: 'Dracula', note: 'Dark purple favorite',
      light: { bg: '#ecebf3', surface: '#ffffff', side: '#f6f5fa', ink: '#1f1f2b', muted: '#635d7a', line: '#dad7e6', accent: '#644ac9', 'accent-soft': '#e7e1fb', hover: '#f2f0f8' },
      dark: { bg: '#191a21', surface: '#282a36', side: '#21222c', ink: '#f8f8f2', muted: '#a4a9c7', line: '#44475a', accent: '#bd93f9', 'accent-soft': '#3d3557', hover: '#303241' } },
    tokyo: { name: 'Tokyo Night', note: 'Neon-city blues',
      light: { bg: '#d5d6db', surface: '#e9eaef', side: '#e1e2e7', ink: '#343b58', muted: '#565a6e', line: '#c4c8da', accent: '#2e7de9', 'accent-soft': '#d5def5', hover: '#dfe1e8' },
      dark: { bg: '#16161e', surface: '#1a1b26', side: '#1f2335', ink: '#c0caf5', muted: '#8089b3', line: '#292e42', accent: '#7aa2f7', 'accent-soft': '#283457', hover: '#222436' } },
    rosepine: { name: 'Ros\u00e9 Pine', note: 'Muted, elegant (Dawn / Main)',
      light: { bg: '#f2e9e1', surface: '#fffaf3', side: '#faf4ed', ink: '#575279', muted: '#797593', line: '#dfdad9', accent: '#907aa9', 'accent-soft': '#ece3f1', hover: '#f4ede8' },
      dark: { bg: '#191724', surface: '#1f1d2e', side: '#1a1826', ink: '#e0def4', muted: '#908caa', line: '#2a2837', accent: '#c4a7e7', 'accent-soft': '#352f4d', hover: '#26233a' } },
    everforest: { name: 'Everforest', note: 'Soft forest greens',
      light: { bg: '#efebd4', surface: '#fdf6e3', side: '#f4f0d9', ink: '#5c6a72', muted: '#829181', line: '#e0dcc7', accent: '#3a9474', 'accent-soft': '#dcece0', hover: '#f2eed6' },
      dark: { bg: '#232a2e', surface: '#2d353b', side: '#293136', ink: '#d3c6aa', muted: '#9da9a0', line: '#3d484d', accent: '#a7c080', 'accent-soft': '#3c4841', hover: '#343f44' } }
  };
  Object.keys(POPULAR).forEach(k => { POPULAR[k].popular = true; THEMES[k] = POPULAR[k]; });
  const SEMANTIC = {
    light: { danger: '#c4372c', p1: '#d1372b', p2: '#e07b12', p3: '#2f6fd6', sun: '#d99100', 'sun-soft': '#fdf3dc', 'on-accent': '#ffffff', shadow: '0 1px 2px rgba(16,24,40,.06), 0 8px 24px rgba(16,24,40,.08)' },
    dark: { danger: '#ef6b5f', p1: '#ef6b5f', p2: '#f0a04b', p3: '#7c9cf5', sun: '#f0b43c', 'sun-soft': '#2e2615', 'on-accent': '#10131a', shadow: '0 1px 2px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.35)' }
  };
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function resolvedMode() {
    const m = S.settings.mode || 'system';
    if (m !== 'system') return m;
    const host = document.documentElement.getAttribute('data-theme');
    if (host === 'dark' || host === 'light') return host;
    return mq && mq.matches ? 'dark' : 'light';
  }
  function applyTheme() {
    const th = THEMES[S.settings.theme] || THEMES.harbor, mode = resolvedMode();
    const vars = Object.assign({}, th[mode], SEMANTIC[mode]);
    const st = document.documentElement.style;
    for (const k in vars) st.setProperty('--' + k, vars[k]);
    st.setProperty('color-scheme', mode);
  }

  /* ---------- state ---------- */
  let S, ui = { view: 'calendar', selected: null, calMonth: null, showDone: {}, collapsed: {}, menu: null, editing: null, confirmDelete: false, undoStack: [], redoStack: [], multi: new Set(), lastClick: null, hEdit: null, doneLimit: 200 };

  function seed() {
    // A fresh, empty Tally: Inbox plus empty Personal and Work groups.
    return {
      version: 1,
      settings: { scope: 'all', theme: 'sage', mode: 'system', autoRemind: true },
      groups: [],
      lists: [{ id: 'inbox', name: 'Tasks', groupId: null, color: '#607089', system: true }],
      trash: { tasks: [], lists: [] },
      tasks: []
    };
  }

  // One place for everything: no Personal/Work groups; the default list is just "Tasks".
  function simplify(s) {
    (s.lists || []).forEach(l => { l.groupId = null; if (l.id === 'inbox' && l.name === 'Inbox') l.name = 'Tasks'; });
    ((s.trash && s.trash.lists) || []).forEach(l => { l.groupId = null; });
    s.groups = [];
    if (s.settings) s.settings.scope = 'all';
  }
  function fromObj(s) {
    if (s && s.version === 1) { s.trash = s.trash || { tasks: [], lists: [] }; simplify(s); s.settings = Object.assign({ scope: 'all', theme: 'sage', mode: 'system', autoRemind: true }, s.settings); return s; }
    return null;
  }
  function fromRaw(raw) {
    try { if (raw) { const s = fromObj(JSON.parse(raw)); if (s) return s; } } catch (e) { }
    return seed();
  }

  /* ---------- saving on this device ---------- */
  // Your data and the sync bookkeeping live in IndexedDB ("tally-data"), which has room for far more than localStorage's ~5 MB.
  // Saves are batched (a burst of edits is one write). If a save fails, a banner says so and it keeps retrying.
  // Other Tally windows on the device hear about each save through a BroadcastChannel.
  let wiping = false; // signing out with "remove everything": nothing may be saved again
  const STORE = { db: null, off: false, queue: new Map(), timer: null, failing: false, bc: null };
  try { STORE.bc = new BroadcastChannel('tally-data'); } catch (e) { }
  function dbOpen() {
    if (STORE.db) return Promise.resolve(STORE.db);
    return new Promise((res, rej) => {
      let r; try { r = indexedDB.open('tally-data', 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { const db = r.result; STORE.db = db; db.onversionchange = () => { db.close(); if (STORE.db === db) STORE.db = null; }; res(db); };
      r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    });
  }
  function dbGet(k) { return dbOpen().then(db => new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result == null ? null : q.result); q.onerror = () => rej(q.error); })); }
  function dbPut(entries) {
    return dbOpen().then(db => new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite'), st = tx.objectStore('kv');
      entries.forEach(([k, v]) => { if (v === undefined) st.delete(k); else st.put(v, k); });
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Not enough space on this device'));
    }));
  }
  // Every record whose key starts with prefix: [keys, values]
  function dbRange(prefix) {
    return dbOpen().then(db => new Promise((res, rej) => {
      const st = db.transaction('kv').objectStore('kv'), r = IDBKeyRange.bound(prefix, prefix + '\uffff'), qk = st.getAllKeys(r), qv = st.getAll(r);
      qv.onsuccess = () => res([qk.result, qv.result]); qv.onerror = () => rej(qv.error); qk.onerror = () => rej(qk.error);
    }));
  }

  /* ---- Saving item by item (Dec 8, 2026) ----
     With thousands of items (Korean cards, payments, spending…), writing everything as one piece on every tap made phones lag.
     In IndexedDB each item is now its own record (V2 + kind + ':' + id) plus V2REST (settings and the order of everything),
     and a save writes only the records that changed. The sync bookkeeping (the shadow) is stored the same way (V2S + key).
     The old single copy (KEY, tally.v1) is still written now and then: a backup, and what an old copy of the app reads offline.
     Without IndexedDB (STORE.off) everything works the old way, in localStorage. */
  const V2 = 'v2d:', V2REST = 'v2d:rest', V2S = 'v2s:', V2SYNC = 'v2s:meta', V2MARK = 'tally.v2', V2SMARK = 'tally.sync.v2';
  const LOC = { disk: null, cur: null, fullAt: 0, force: false };
  const SYNCD = { full: true, keys: new Set() }; // sync: items changed since the last check (full: check everything) // disk: { map, rest } as stored; cur: the latest pass { map, rest, bySync, ver, s }
  const SHD = { disk: null }; // the shadow as stored: Map key → string
  // [record kind, the array, its sync key prefix]. Order matters: like itemsOf, a trashed copy wins over a live one with the same id.
  const ARRS = [['t', st => st.tasks, 'task:'], ['l', st => st.lists, 'list:'], ['g', st => st.groups, 'group:'], ['tt', st => st.trash.tasks, 'task:'], ['tl', st => st.trash.lists, 'list:']];
  // Which items changed, without turning all of them into text: each item's values are compared with a list kept from last
  // time, three levels deep (task → steps → a step's done; card → ko → s.due). Anything deeper is caught by the full check
  // (force) every 5 minutes and when Tally is put away.
  const SIGC = new WeakMap(); // item → { sig, j }
  function sigPush(v, d, a) {
    if (v === null || typeof v !== 'object' || d >= 3) { a.push(v); return; }
    a.push(v);
    if (Array.isArray(v)) { a.push(v.length); for (let i = 0; i < v.length; i++) sigPush(v[i], d + 1, a); }
    else for (const k in v) { a.push(k); sigPush(v[k], d + 1, a); }
  }
  function sigEq(v, d, s, i) { // the next position in s, or -1 when something differs
    if (v === null || typeof v !== 'object' || d >= 3) return s[i] === v ? i + 1 : -1;
    if (s[i] !== v) return -1; i++;
    if (Array.isArray(v)) { if (s[i] !== v.length) return -1; i++; for (let j = 0; j < v.length; j++) { i = sigEq(v[j], d + 1, s, i); if (i < 0) return -1; } return i; }
    for (const k in v) { if (s[i] !== k) return -1; i = sigEq(v[k], d + 1, s, i + 1); if (i < 0) return -1; }
    return i;
  }
  function itemJson(x, force) {
    const c = SIGC.get(x);
    if (!force && c && sigEq(x, 0, c.sig, 0) === c.sig.length) return c.j;
    const j = JSON.stringify(x), sig = []; sigPush(x, 0, sig); SIGC.set(x, { sig, j });
    return j;
  }
  let restCache = null;
  function stateParts(st, force) {
    st.trash = st.trash || { tasks: [], lists: [] };
    const map = new Map(), bySync = new Map(), objBy = new Map(), order = {}, items = {};
    for (const [p, get, sk] of ARRS) {
      const keys = order[p] = [], arr = get(st) || []; items[p] = arr.slice();
      for (const x of arr) {
        let k = V2 + p + ':' + x.id;
        if (map.has(k)) { let n = 2; while (map.has(k + '#' + n)) n++; k += '#' + n; } // same id twice: keep both
        const j = itemJson(x, force); map.set(k, j); keys.push(k); bySync.set(sk + x.id, j); objBy.set(sk + x.id, x);
      }
    }
    const head = JSON.stringify(Object.assign({}, st, { tasks: [], lists: [], groups: [], trash: Object.assign({}, st.trash, { tasks: [], lists: [] }) }));
    const same = restCache && restCache.head === head && ARRS.every(([p]) => { const a = restCache.order[p], b = order[p]; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; });
    if (!same) restCache = { head, order, rest: head.slice(0, -1) + (head.length > 2 ? ',' : '') + '"v2order":' + JSON.stringify(order) + '}' };
    return { map, rest: restCache.rest, bySync, objBy, items, order };
  }
  // The quick pass: nothing added, removed or moved since last time, so only items whose values changed are converted
  function quickParts(st, c) {
    for (const [p, get] of ARRS) { const a = get(st) || [], b = c.items[p]; if (!b || a.length !== b.length) return null; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return null; }
    const head = JSON.stringify(Object.assign({}, st, { tasks: [], lists: [], groups: [], trash: Object.assign({}, st.trash, { tasks: [], lists: [] }) }));
    if (!restCache || restCache.head !== head) return null;
    const changed = [];
    for (const [p, get, sk] of ARRS) {
      const a = get(st) || [], keys = c.order[p];
      for (let i = 0; i < a.length; i++) {
        const x = a[i], m = SIGC.get(x);
        if (m && sigEq(x, 0, m.sig, 0) === m.sig.length) continue;
        changed.push([keys[i], itemJson(x, true), sk + x.id, x]);
      }
    }
    let map = c.map;
    if (changed.length) { map = new Map(map); changed.forEach(([k, j, sk, x]) => { map.set(k, j); c.bySync.set(sk, j); c.objBy.set(sk, x); }); }
    return { map, rest: c.rest, bySync: c.bySync, objBy: c.objBy, items: c.items, order: c.order, changed };
  }
  function stateFrom(rest, get) {
    const st = JSON.parse(rest), order = st.v2order || {}; delete st.v2order;
    const arr = p => (order[p] || []).map(k => { const j = get(k); return j == null ? null : JSON.parse(j); }).filter(Boolean);
    st.tasks = arr('t'); st.lists = arr('l'); st.groups = arr('g'); st.trash = Object.assign({}, st.trash, { tasks: arr('tt'), lists: arr('tl') });
    return st;
  }
  // Everything as saved item by item, or null when it isn't stored that way yet
  async function readStateV2() {
    const rest = await dbGet(V2REST); if (rest == null) return null;
    const [ks, vs] = await dbRange(V2), m = new Map();
    ks.forEach((k, i) => { if (k !== V2REST) m.set(k, vs[i]); });
    const st = fromObj(stateFrom(rest, k => m.get(k)));
    return st ? { st, map: m, rest } : null;
  }
  // The changed records since what's stored; commit() once they're written
  function v2Entries() {
    const force = LOC.force; LOC.force = false;
    const before = force && LOC.cur && LOC.cur.s === S ? LOC.cur.map : null;
    const d = LOC.disk || { map: new Map(), rest: null }, out = [];
    let quick = false;
    let p = !force && LOC.cur && LOC.cur.s === S && LOC.cur.items && !LOC.failed ? quickParts(S, LOC.cur) : null;
    if (p) { quick = true; // only what changed (an earlier write still on its way lands first: IndexedDB keeps the order)
      p.changed.forEach(([k, j, sk]) => { out.push([k, j]); SYNCD.keys.add(sk); });
    } else {
      p = stateParts(S, force); SYNCD.full = true;
      for (const [k, j] of p.map) if (d.map.get(k) !== j) out.push([k, j]);
      for (const k of d.map.keys()) if (!p.map.has(k)) out.push([k, undefined]);
    }
    // the full check found a change the quick one missed: count it as a change, so sync sends it too
    if (before) { let missed = false; for (const [k, j] of p.map) if (before.get(k) !== undefined && before.get(k) !== j) { missed = true; break; } if (missed) { dataVer++; setTimeout(schedulePush, 0); } }
    if (p.rest !== d.rest) out.push([V2REST, p.rest]);
    LOC.cur = { map: p.map, rest: p.rest, bySync: p.bySync, objBy: p.objBy, items: p.items, order: p.order, ver: dataVer, s: S };
    return { out, commit: () => { LOC.disk = { map: p.map, rest: p.rest }; if (!quick) LOC.failed = false; } };
  }
  function v2ShadowEntries() {
    const sh = sync.meta.shadow || {}, d = SHD.disk || new Map(), out = [], now = new Map();
    for (const k in sh) { const v = sh[k]; now.set(k, v); if (d.get(k) !== v) out.push([V2S + k, v]); }
    for (const k of d.keys()) if (!now.has(k)) out.push([V2S + k, undefined]);
    out.push([V2SYNC, JSON.stringify(Object.assign({}, sync.meta, { shadow: null }))]);
    return { out, commit: () => { SHD.disk = now; } };
  }
  async function readSyncV2() {
    const raw = await dbGet(V2SYNC); if (raw == null) return null;
    const m = JSON.parse(raw), [ks, vs] = await dbRange(V2S), sh = {}, disk = new Map();
    ks.forEach((k, i) => { if (k !== V2SYNC) { const sk = k.slice(V2S.length); sh[sk] = vs[i]; disk.set(sk, vs[i]); } });
    m.shadow = sh; return { m, disk };
  }
  // value: a function that returns the string to store (called at write time, so a burst of saves serializes once)
  function storeLater(k, value) { STORE.queue.set(k, value); if (!STORE.timer) STORE.timer = setTimeout(flushStore, 0); }
  function flushStore() {
    clearTimeout(STORE.timer); STORE.timer = null;
    const items = [...STORE.queue]; STORE.queue.clear(); if (!items.length) return Promise.resolve();
    let entries; try { entries = items.map(([k, f]) => [k, f()]); } catch (e) { saveFailed(e, items); return Promise.resolve(); }
    const commits = [], keys = entries.map(x => x[0]), flat = [];
    entries.forEach(([k, v]) => { if (k === V2MARK || k === V2SMARK) { flat.push(...v.out); commits.push(v.commit); } else flat.push([k, v]); });
    const done = () => { commits.forEach(c => c()); if (STORE.failing) { STORE.failing = false; saveWarn(null); } if (STORE.bc) try { STORE.bc.postMessage({ keys }); } catch (e) { } };
    if (STORE.off) { // no IndexedDB here: the old way
      try { entries.forEach(([k, v]) => localStorage.setItem(k, v)); done(); } catch (e) { saveFailed(e, items); }
      return Promise.resolve();
    }
    return dbPut(flat).then(done, e => saveFailed(e, items));
  }
  function saveFailed(err, items) {
    if (items.some(([k]) => k === V2MARK)) LOC.failed = true; // the next save compares everything with what's really stored
    items.forEach(([k, f]) => { if (!STORE.queue.has(k)) STORE.queue.set(k, f); }); // try again with the newest data
    STORE.failing = true; saveWarn(err);
    clearTimeout(STORE.timer); STORE.timer = setTimeout(flushStore, 30000);
  }
  function saveWarn(err) {
    let el = document.getElementById('saveWarn');
    if (!err) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'saveWarn'; el.setAttribute('role', 'alert'); el.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9999;max-width:min(560px,92vw);background:#c4372c;color:#fff;padding:10px 14px;border-radius:10px;font:14px/1.4 var(--font-body);box-shadow:0 6px 20px rgba(0,0,0,.25)'; document.body.appendChild(el); }
    el.textContent = 'Tally couldn’t save your latest changes on this device (' + ((err && (err.message || err.name)) || 'storage problem') + '). Keep Tally open: it tries again every 30 seconds.' + (sync.user ? ' Changes that synced are safe in your account.' : '');
  }
  // The full single copy (backup, and for an old copy of the app opened offline): when Tally is put away, at most every 10 minutes
  function fullCopyLater() { if (STORE.off || wiping || Date.now() - LOC.fullAt < 600000) return; LOC.fullAt = Date.now(); storeLater(KEY, () => JSON.stringify(S)); }
  // The full check: every item turned into text again (catches a change deeper than the quick check looks)
  let fullCheckAt = Date.now();
  function fullCheck() { if (STORE.off || wiping) return; fullCheckAt = Date.now(); LOC.force = true; storeLater(V2MARK, v2Entries); }
  setInterval(() => { if (Date.now() - fullCheckAt >= 300000 && !document.hidden) (window.requestIdleCallback || setTimeout)(() => { fullCheck(); flushStore(); }); }, 60000);
  window.addEventListener('pagehide', () => { fullCheck(); fullCopyLater(); if (STORE.queue.size) flushStore(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { fullCheck(); fullCopyLater(); } if (document.hidden && STORE.queue.size) flushStore(); });
  // Start-up: read from IndexedDB; the first time, move the data over from localStorage (and free that space once it's safely copied)
  async function loadStored() {
    let raw = null, meta = null, fromLS = false, v2 = null, v2s = null;
    try { [v2, v2s] = await Promise.all([readStateV2(), readSyncV2()]); } catch (e) { v2 = v2s = null; }
    if (v2) { S = v2.st; LOC.disk = { map: v2.map, rest: v2.rest }; LOC.fullAt = Date.now() - 300000; }
    else {
      try { [raw, meta] = await Promise.all([dbGet(KEY), dbGet(SYNC_KEY)]); } catch (e) { STORE.off = true; }
      if (raw == null) { try { raw = localStorage.getItem(KEY); meta = localStorage.getItem(SYNC_KEY); fromLS = raw != null; } catch (e) { } }
      S = fromRaw(raw);
    }
    if (v2s) { sync.meta = v2s.m; SHD.disk = v2s.disk; }
    else {
      if (meta == null && v2) try { meta = await dbGet(SYNC_KEY); } catch (e) { }
      try { const m = JSON.parse(meta || 'null'); if (m && m.shadow) sync.meta = m; } catch (e) { }
      if (sync.meta.uid && !STORE.off) saveSyncMeta(); // move it to item-by-item storage
    }
    if (fromLS && !STORE.off) {
      try { await dbPut([[KEY, raw]].concat(meta ? [[SYNC_KEY, meta]] : [])); localStorage.removeItem(KEY); localStorage.removeItem(SYNC_KEY); } catch (e) { STORE.off = true; }
    }
    // Ask the browser to keep Tally's storage even when the device runs low on space
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => { }); } catch (e) { }
  }
  // Everything as stored on this device (item by item, or the old single copy)
  async function readState() {
    if (!STORE.off) { try { const v = await readStateV2(); if (v) { LOC.disk = { map: v.map, rest: v.rest }; LOC.cur = null; return v.st; } } catch (e) { } }
    const raw = await readStored(KEY); return raw ? fromRaw(raw) : null;
  }
  async function readStored(k) { if (STORE.off) { try { return localStorage.getItem(k); } catch (e) { return null; } } try { return await dbGet(k); } catch (e) { return null; } }
  let dataVer = 0; // bumped on every save, so caches built from the data know when to rebuild
  function persistLocal() { if (wiping) return; dataVer++; if (STORE.off) storeLater(KEY, () => JSON.stringify(S)); else storeLater(V2MARK, v2Entries); }
  const locFresh = () => !!(LOC.cur && LOC.cur.ver === dataVer && LOC.cur.s === S);
  // A task hidden from My Day today comes back once its date (or My Day / start date) is changed, even if it's later moved back
  function unhideMoved() { for (const t of S.tasks) if (t.mdHide && t.mdHideSig !== undefined && t.mdHideSig !== (t.due || '') + '|' + (t.myDay || '') + '|' + (t.start || '')) { delete t.mdHide; delete t.mdHideSig; } }
  function save() { unhideMoved(); persistLocal(); schedulePush(); nativeSchedule(); if (vault.key) reseal(); }
  // Undo's copy of everything. Copying thousands of items on every tap made the phone lag, so it reuses the copy
  // that was just saved when nothing has changed since (every change calls save(), which bumps dataVer).
  // Undo/redo keep a stack of these (Dec 2026): Ctrl+Z goes back step by step, Ctrl+Y (or Ctrl+Shift+Z) forward again.
  // Map copies share their unchanged items with each other, so 30 steps cost little; plain-text copies (no IndexedDB) are kept to 8.
  const UNDO_MAX = 30, UNDO_MAX_TEXT = 8;
  function capture() {
    if (STORE.queue.has(V2MARK)) flushStore();
    return { s: locFresh() ? { map: LOC.cur.map, rest: LOC.cur.rest } : JSON.stringify(S), keep: new Set(), label: '' }; // the maps are never changed after they're made
  }
  function pushStep(stack, step) {
    stack.push(step);
    const max = typeof step.s === 'string' ? UNDO_MAX_TEXT : UNDO_MAX;
    while (stack.length > max) stack.shift();
  }
  function snapshot() { pushStep(ui.undoStack, capture()); ui.redoStack = []; }
  const canUndo = () => ui.undoStack.length > 0, canRedo = () => ui.redoStack.length > 0;
  function clearUndo() { ui.undoStack = []; ui.redoStack = []; }
  // An item changed by another device after a step was saved: going back to that step keeps the other device's version of it
  function undoKeep(key) { ui.undoStack.concat(ui.redoStack).forEach(st => st.keep.add(key)); }

  /* ---------- model helpers ---------- */
  const listById = id => S.lists.find(l => l.id === id);
  const groupById = id => S.groups.find(g => g.id === id);
  // Finding an item by id: an index instead of searching all of them each time (thousands of items made loops crawl).
  // The index is checked on every use (the item must still be at that place with that id), so it can never give a wrong one.
  let tIdx = { arr: null, pos: new Map() };
  function taskById(id) {
    const a = S.tasks;
    if (tIdx.arr === a) { const i = tIdx.pos.get(id); if (i !== undefined && a[i] && a[i].id === id) return a[i]; }
    const pos = new Map(); for (let i = a.length - 1; i >= 0; i--) pos.set(a[i].id, i); // the first one wins, like find()
    tIdx = { arr: a, pos };
    const i = pos.get(id); return i === undefined ? undefined : a[i];
  }
  function areaOfList(l) { const g = l && l.groupId && groupById(l.groupId); return g ? g.area : null; }
  function listInScope(l) { const sc = S.settings.scope; return sc === 'all' || areaOfList(l) === null || areaOfList(l) === sc; }
  function taskInScope(t) { return listInScope(listById(t.listId) || listById('inbox')); }
  const isEvent = t => t.type === 'event';
  const doneDay = t => t.doneAt ? D.toISO(new Date(t.doneAt)) : t.due; // the day a task was ticked off
  const isNote = t => t.type === 'daynote';
  const isMeet = t => isNote(t) && typeof t.meet === 'string'; // meeting notes: a journal entry with a meeting name
  const unbr = s => (s || '').replace(/\[\[([^\[\]\n]*)\]\]/g, '$1'); // shows [[Ahmed]] as Ahmed in lists
  const mName = t => (t.meet || '').replace(/\[\[([^\[\]\n]*)\]\]/g, '$1').trim(); // the name without [[ ]], used to group meetings
  const AM = 'T06:00'; // automatic heads-ups (follow-ups, expiries, birthdays): early, before the workday
  const PHONE_MQ = window.matchMedia ? window.matchMedia('(max-width: 600px)') : null;
  const isPhone = () => !!(PHONE_MQ && PHONE_MQ.matches);
  const IS_ANDROID = /Android/i.test(navigator.userAgent || '');
  // Inside the Windows program (desktop-app/): its own commands for backups and notifications
  const DESK = (() => { try { const T = window.__TAURI__; return T && T.core && typeof T.core.invoke === 'function' ? T.core : null; } catch (e) { return null; } })();
  // In the Windows program, links that would open a new window (news, links in notes and tasks) go to the normal browser instead
  if (DESK) document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0) return;
    const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    let u; try { u = new URL(a.getAttribute('href'), location.href); } catch (er) { return; }
    const outside = u.protocol === 'mailto:' || ((u.protocol === 'https:' || u.protocol === 'http:') && (u.origin !== location.origin || a.target === '_blank'));
    if (!outside) return;
    e.preventDefault(); DESK.invoke('open_link', { url: u.href }).catch(err => toast('Couldn’t open the link' + (err ? ' (' + String(err).slice(0, 90) + ')' : '') + '. Installing the latest Tally for Windows should fix it.'));
  });
  // In the Windows program, the X button only hides Tally to the tray, so the page never closes and the unlock was never forgotten.
  // Closing the window counts as closing Tally: lock now, so opening it again asks for the passphrase.
  window.tallyClosed = () => { try { if (appLockOn() && !onPhone()) { if (vault.key) lockVault(true); else { sessMark(false); showAppLock(); } } } catch (e) { } };
  if (DESK) try {
    const W = window.__TAURI__.window, win = W && W.getCurrentWindow && W.getCurrentWindow();
    if (win && win.onCloseRequested) win.onCloseRequested(e => { e.preventDefault(); window.tallyClosed(); }); // preventDefault: the program still hides to the tray as before
    else if (window.__TAURI__.event) window.__TAURI__.event.listen('tauri://close-requested', () => window.tallyClosed());
  } catch (e) { }
  // Ctrl+Alt+T (or the tray's "Add a task") in the Windows program lands here
  window.tallyQuickAdd = () => { try { if (!$('#sheet').hidden) closeSheet(); let q = $('#qa'); if (!q || !q.offsetParent) { setView('myday'); q = $('#qa'); } if (q) { q.focus(); q.select(); } } catch (e) { } };
  const open = () => S.tasks.filter(t => !t.done && !t.type && taskInScope(t));
  /* ---------- Public holidays: UAE, US, South Korea (auto-updated daily from /api/holidays, built-in fallback) ---------- */
  const HOL_KEY = 'tally.holidays.v2';
  // Which countries this copy offers (set per copy in api/_cfg.js / the HOLIDAYS setting in Vercel)
  const HOL_ALL = { ae: 'UAE', us: 'US', kr: 'South Korea' }, HOL_PICK = (window.TALLY_CONFIG || {}).holidays;
  const HOL_COUNTRIES = Object.fromEntries(Object.entries(HOL_ALL).filter(([c]) => !Array.isArray(HOL_PICK) || HOL_PICK.includes(c)));
  const HOL_SUFFIX = { ae: '', us: ' (US)', kr: ' (Korea)' };
  function nthWeekday(y, m, wd, n) { const d = new Date(y, m, 1); let c = 0; while (true) { if (d.getDay() === wd && ++c === n) return D.toISO(d); d.setDate(d.getDate() + 1); } }
  function lastWeekday(y, m, wd) { const d = new Date(y, m + 1, 0); while (d.getDay() !== wd) d.setDate(d.getDate() - 1); return D.toISO(d); }
  function usFederal(y) { // US federal holidays by rule (the actual day, not the observed weekday)
    const f = (mm, dd) => y + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
    return [[f(1, 1), 'New Year’s Day'], [nthWeekday(y, 0, 1, 3), 'Martin Luther King Jr. Day'], [nthWeekday(y, 1, 1, 3), 'Presidents’ Day'], [lastWeekday(y, 4, 1), 'Memorial Day'],
      [f(6, 19), 'Juneteenth'], [f(7, 4), 'Independence Day'], [nthWeekday(y, 8, 1, 1), 'Labor Day'], [nthWeekday(y, 9, 1, 2), 'Columbus Day'], [f(11, 11), 'Veterans Day'],
      [nthWeekday(y, 10, 4, 4), 'Thanksgiving Day'], [f(12, 25), 'Christmas Day']].map(([d, n]) => ({ start: d, end: d, name: n }));
  }
  const BUILTIN_HOLIDAYS = {
    ae: [ // Cabinet Resolution 27/2024; Hijri dates are expected until the moon sighting
      { start: '2026-12-02', end: '2026-12-03', name: 'Eid Al Etihad (National Day)' },
      { start: '2027-01-01', end: '2027-01-01', name: 'New Year’s Day' },
      { start: '2027-03-09', end: '2027-03-11', name: 'Eid Al Fitr', expected: true },
      { start: '2027-05-15', end: '2027-05-15', name: 'Arafat Day', expected: true },
      { start: '2027-05-16', end: '2027-05-18', name: 'Eid Al Adha', expected: true },
      { start: '2027-06-06', end: '2027-06-06', name: 'Islamic New Year', expected: true },
      { start: '2027-08-14', end: '2027-08-14', name: 'Prophet Muhammad’s Birthday', expected: true },
      { start: '2027-12-02', end: '2027-12-03', name: 'Eid Al Etihad (National Day)' }],
    us: null, // computed by rule each year
    kr: [ // 2027 almanac (KASA); substitute days included
      { start: '2026-12-25', end: '2026-12-25', name: 'Christmas Day' },
      { start: '2027-01-01', end: '2027-01-01', name: 'New Year’s Day' },
      { start: '2027-02-06', end: '2027-02-09', name: 'Seollal (Lunar New Year)' },
      { start: '2027-03-01', end: '2027-03-01', name: 'Independence Movement Day' },
      { start: '2027-05-05', end: '2027-05-05', name: 'Children’s Day' },
      { start: '2027-05-13', end: '2027-05-13', name: 'Buddha’s Birthday' },
      { start: '2027-06-06', end: '2027-06-06', name: 'Memorial Day' },
      { start: '2027-07-17', end: '2027-07-17', name: 'Constitution Day' }, { start: '2027-07-19', end: '2027-07-19', name: 'Constitution Day (substitute)' },
      { start: '2027-08-15', end: '2027-08-15', name: 'Liberation Day' }, { start: '2027-08-16', end: '2027-08-16', name: 'Liberation Day (substitute)' },
      { start: '2027-09-14', end: '2027-09-16', name: 'Chuseok' },
      { start: '2027-10-03', end: '2027-10-03', name: 'National Foundation Day' }, { start: '2027-10-04', end: '2027-10-04', name: 'National Foundation Day (substitute)' },
      { start: '2027-10-09', end: '2027-10-09', name: 'Hangeul Day' },
      { start: '2027-12-25', end: '2027-12-25', name: 'Christmas Day' }, { start: '2027-12-27', end: '2027-12-27', name: 'Christmas Day (substitute)' }]
  };
  function fallbackHolidays(c) {
    if (c === 'us') { const y = new Date().getFullYear(); return usFederal(y - 1).concat(usFederal(y), usFederal(y + 1)); }
    return BUILTIN_HOLIDAYS[c] || [];
  }
  let holCache = {};
  try { holCache = JSON.parse(localStorage.getItem(HOL_KEY) || '{}') || {}; } catch (e) { }
  const holidayData = c => (holCache[c] && holCache[c].list && holCache[c].list.length) ? holCache[c].list : fallbackHolidays(c);
  function holSettings() {
    const h = Object.assign({ ae: true, us: false, kr: false }, S.settings.hol || {});
    if (S.settings.holidays === false && !S.settings.hol) h.ae = false; // older setting
    return h;
  }
  async function refreshHolidays(force) {
    if (/claude/.test(location.hostname) || location.protocol === 'file:') return;
    const on = holSettings(); let changed = false;
    for (const c of Object.keys(HOL_COUNTRIES)) {
      if (!on[c]) continue;
      if (!force && holCache[c] && Date.now() - holCache[c].at < 20 * 3600000) continue;
      try {
        const r = await fetch('/api/holidays?c=' + c, { cache: 'no-store' }); if (!r.ok) continue;
        const j = await r.json();
        if (j && Array.isArray(j.holidays) && j.holidays.length) { holCache[c] = { at: Date.now(), list: j.holidays }; changed = true; }
      } catch (e) { }
    }
    if (changed) { try { localStorage.setItem(HOL_KEY, JSON.stringify(holCache)); } catch (e) { } renderMain(); if (ui.dayPanel) renderDetail(); }
  }
  const holidayEvents = () => {
    const on = holSettings(), out = [];
    Object.keys(HOL_COUNTRIES).forEach(c => { if (on[c]) holidayData(c).forEach(h => out.push({ id: 'hol:' + c + ':' + h.start, type: 'event', holiday: true, country: c, expected: !!h.expected, title: h.name + HOL_SUFFIX[c], due: h.start, end: h.end > h.start ? h.end : undefined, steps: [], notes: '' })); });
    return out;
  };
  /* ---------- Outlook meetings, read-only (per device; the link and the meetings never go into your Tally data) ---------- */
  // Outlook on the web → Settings → Calendar → Shared calendars → Publish a calendar gives an .ics link; /api/outlook reads it.
  const OL_KEY = 'tally-outlook';
  let olData = null, olMemo = { at: -1, list: [] };
  try { olData = JSON.parse(localStorage.getItem(OL_KEY) || 'null'); } catch (e) { }
  const olOn = () => !!(olData && olData.url);
  function outlookSave() { try { if (olData) localStorage.setItem(OL_KEY, JSON.stringify(olData)); else localStorage.removeItem(OL_KEY); } catch (e) { } }
  const hhmm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  function outlookEvents() {
    if (!olOn() || !olData.items) return [];
    if (olMemo.at === olData.at) return olMemo.list;
    const list = olData.items.map((x, i) => {
      const o = { id: 'ol:' + i, type: 'event', holiday: true, outlook: true, title: x.title || 'Busy', loc: x.loc || '', free: !!x.free, steps: [], notes: '' };
      if (x.date) { o.due = x.date; if (x.end) o.end = x.end; }
      else { const a = new Date(x.start), b = new Date(x.endAt || x.start); o.due = D.toISO(a); o.time = hhmm(a); if (b > a) o.until = hhmm(b) + (D.toISO(b) !== o.due ? ' (next day)' : ''); }
      return o;
    });
    olMemo = { at: olData.at, list };
    return list;
  }
  async function refreshOutlook(force) {
    if (!olOn() || /claude/.test(location.hostname) || location.protocol === 'file:') return;
    if (!force && olData.at && Date.now() - olData.at < 10 * 60000) return;
    try {
      const r = await fetch('/api/outlook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: olData.url, tz: myTz() }) });
      const j = await r.json().catch(() => ({}));
      if (!olOn()) return;
      if (!r.ok) { olData.err = j.error || ('Couldn’t read the calendar (' + r.status + ')'); olData.errAt = Date.now(); outlookSave(); if ($('#olMsg')) $('#olMsg').textContent = olData.err; return; }
      olData.items = j.items || []; olData.at = Date.now(); delete olData.err; outlookSave();
      renderMain(); if (ui.dayPanel) renderDetail();
      if ($('#olMsg')) $('#olMsg').textContent = olStatus();
    } catch (e) { if ($('#olMsg')) $('#olMsg').textContent = 'Couldn’t reach the server. Trying again later.'; }
  }
  function olStatus() {
    if (!olOn()) return '';
    if (olData.err) return 'Problem: ' + olData.err;
    if (!olData.at) return 'Reading your calendar…';
    const n = olData.items.length, mins = Math.round((Date.now() - olData.at) / 60000);
    return n + ' meeting' + (n === 1 ? '' : 's') + ' in the next months · updated ' + (mins < 1 ? 'just now' : mins + ' min ago');
  }
  function openOutlook() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="olTitle"><div class="sheet-head"><h2 id="olTitle">Show my Outlook meetings</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<p>Your Outlook meetings appear in Tally’s calendar and My Day, read-only. Change them in Outlook. They update about every half hour and stay on this ' + (IS_ANDROID ? 'phone' : 'computer') + ' only (paste the link on each device).</p>' +
      '<h3>Get the link (once)</h3><ol class="howto"><li>Open <b>Outlook on the web</b> (outlook.office.com) and click the <b>⚙ Settings</b> gear.</li><li><b>Calendar → Shared calendars</b>.</li><li>Under <b>Publish a calendar</b>, pick <b>Calendar</b> and <b>Can view all details</b> (or <b>titles and locations</b>), then <b>Publish</b>.</li><li>Click the <b>ICS</b> link and <b>Copy link</b>.</li></ol>' +
      '<p class="hint">If your company has turned publishing off, the Publish option is missing. Then this can’t be used with your work calendar.</p>' +
      '<div class="field"><label for="olUrl">ICS link</label><input class="ctl" id="olUrl" placeholder="https://outlook.office365.com/owa/calendar/…/calendar.ics" value="' + esc(olOn() ? olData.url : '') + '"></div>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap"><button type="button" class="chipbtn solid" id="olGo">' + (olOn() ? 'Save and refresh' : 'Show my meetings') + '</button>' + (olOn() ? '<button type="button" class="chipbtn" id="olOff">Stop showing them</button>' : '') + '<span class="hint" id="olMsg">' + esc(olStatus()) + '</span></div>' +
      '<p class="hint">Anyone with this link can see your calendar, so don’t share it. To cut it off, go back to Publish a calendar in Outlook and click <b>Unpublish</b>.</p></div></div>';
    el.hidden = false;
    $('#olGo').onclick = () => {
      const v = $('#olUrl').value.trim();
      if (!/^(https|webcals?):\/\/(outlook\.(office365|office|live)\.com|calendar\.google\.com)\//i.test(v)) { $('#olMsg').textContent = 'Paste the ICS link from Outlook (it starts with https://outlook…).'; return; }
      olData = { url: v, at: 0, items: [] }; outlookSave(); $('#olMsg').textContent = 'Reading your calendar…'; refreshOutlook(true);
    };
    if ($('#olOff')) $('#olOff').onclick = () => { olData = null; outlookSave(); closeSheet(); renderMain(); toast('Outlook meetings are no longer shown'); };
  }
  const events = () => S.tasks.filter(t => isEvent(t) && taskInScope(t)).concat(holidayEvents(), outlookEvents());
  const extHidden = (t, hide) => !!(t.holiday && (t.outlook ? hide.outlook : hide.hol)); // holidays and Outlook meetings can each be hidden from the legend
  // Dates (YYYY-MM-DD) on which an event happens between a and b, following its repeat.
  // One date of a repeating event canceled: t.off = { 'YYYY-MM-DD': true }. The date stays on the calendar, crossed out, with no reminder.
  const evOff = (t, iso) => !!(t && t.off && iso && t.off[iso]);
  // Which date "Cancel this one" means: the one you clicked, or else the next one from today
  function evOccFor(t, occ) { if (occ) return occ; if (!t.due) return null; let d = t.due, n = 0; while (d < todayISO() && t.recur && n++ < 800) d = D.nextOccurrence(d, t.recur); return d; }
  function evToggleOff(t, oc) {
    const off = Object.assign({}, t.off), was = !!off[oc], old = D.toISO(D.addDays(new Date(), -400));
    if (was) delete off[oc]; else off[oc] = true;
    Object.keys(off).forEach(d => { if (d < old) delete off[d]; }); // forget ones over a year old
    if (Object.keys(off).length) t.off = off; else delete t.off;
    t.updatedAt = Date.now();
    toast(was ? D.dueLabel(oc) + ' is back on' : 'Canceled ' + D.dueLabel(oc) + ' only. The rest of the series stays.', true);
  }
  function occursIn(t, a, b) {
    const out = []; if (!t.due) return out;
    let d = t.due, n = 0;
    while (d <= b && n++ < 800) { if (d >= a && !(t.skip && t.skip[d])) out.push(d); if (!t.recur) break; d = D.nextOccurrence(d, t.recur); }
    return out;
  }
  // One date of a repeating event dragged to another day (Dec 2026): that date is left out of the series (t.skip, not shown
  // at all, unlike a canceled one) and a one-time copy goes on the new day, with the same time, length, reminder, notes and color.
  function moveOneDate(t, from, to) {
    const L = spanLen(t), old = D.toISO(D.addDays(new Date(), -400));
    const skip = Object.assign({}, t.skip); skip[from] = true;
    Object.keys(skip).forEach(d => { if (d < old) delete skip[d]; });
    t.skip = skip; t.updatedAt = Date.now();
    const one = JSON.parse(JSON.stringify(t));
    Object.assign(one, { id: uid(), recur: null, due: to, createdAt: Date.now(), updatedAt: Date.now(), remindedFor: null });
    delete one.skip; delete one.off;
    if (!t.color && t.recur.freq === 'year') one.color = (S.settings.typeColors || {}).yearly || TYPE_DEFAULTS.yearly; // a moved birthday stays birthday-colored
    if (L) one.end = D.toISO(D.addDays(D.fromISO(to), L)); else delete one.end;
    rebaseReminder(one, t.due, t.time); // the series' reminder is set for its own date: same lead time, from the new day
    S.tasks.push(one);
    return one;
  }
  // The whole series moved by some days, keeping its pattern (the old behavior of dragging a repeating event)
  function shiftSeries(t, delta) {
    const L = spanLen(t), wasDue = t.due;
    t.due = D.toISO(D.addDays(D.fromISO(t.due), delta)); rebaseReminder(t, wasDue, t.time);
    if (L) t.end = D.toISO(D.addDays(D.fromISO(t.due), L));
    if (t.recur.freq === 'month' || t.recur.freq === 'year') { const nd = D.fromISO(t.due).getDate(); t.recur = Object.assign({}, t.recur, { anchorDay: nd }); if (t.recur.monthDay) t.recur.monthDay = nd; }
    if (t.recur.byDay) { const r = Object.assign({}, t.recur); delete r.byDay; t.recur = r; }
    ['off', 'skip'].forEach(f => { if (!t[f]) return; const m = {}; Object.keys(t[f]).forEach(d => { m[D.toISO(D.addDays(D.fromISO(d), delta))] = true; }); t[f] = m; });
    t.remindedFor = null; t.updatedAt = Date.now();
  }
  // ---- event colors: yearly = red, multi-day = purple, other events = blue (each can be overridden)
  const EVCOLORS = { red: '#d1453b', orange: '#d97706', amber: '#c99000', green: '#2f8f5b', teal: '#0f8b8d', blue: '#2f6fd6', purple: '#7c4dcc', pink: '#c2417f', gray: '#64748b' };
  const TYPE_DEFAULTS = { yearly: 'red', event: 'blue', multi: 'purple', hol: 'green', note: 'amber', outlook: 'gray' };
  const TYPE_LABELS = { yearly: 'Yearly (birthdays)', event: 'Events', multi: 'Multi-day', hol: 'Holidays', note: 'Day notes', outlook: 'Outlook meetings' };
  const tc = k => EVCOLORS[(S.settings.typeColors || {})[k]] || EVCOLORS[TYPE_DEFAULTS[k]];
  function applyTypeColors() { const st = document.documentElement.style; st.setProperty('--note-c', tc('note')); st.setProperty('--hol-c', tc('hol')); }
  const spanLen = t => (t.end && t.due && t.end > t.due) ? D.diffDays(D.fromISO(t.end), D.fromISO(t.due)) : 0;
  function eventColor(t) {
    if (t.outlook) return tc('outlook');
    if (t.holiday) return tc('hol');
    if (t.color && EVCOLORS[t.color]) return EVCOLORS[t.color];
    if (t.recur && t.recur.freq === 'year') return tc('yearly');
    if (spanLen(t)) return tc('multi');
    return tc('event');
  }
  // Occurrence start dates of an event whose days overlap [a, b]
  function spansIn(t, a, b) { const L = spanLen(t); return occursIn(t, D.toISO(D.addDays(D.fromISO(a), -L)), b).map(s0 => ({ t, s: s0, e: D.toISO(D.addDays(D.fromISO(s0), L)) })); }
  // What happens on a day: one-day events, and multi-day events covering it
  function dayItems(iso) {
    const singles = [], spans = [];
    events().forEach(ev => spansIn(ev, iso, iso).forEach(sp => { if (spanLen(ev)) spans.push(sp); else singles.push(ev); }));
    singles.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    spans.sort((a, b) => a.e.localeCompare(b.e));
    return { singles, spans };
  }
  const eventsOn = iso => dayItems(iso).singles;
  // ---- birthdays & anniversaries: age / years from an optional starting year
  const BDAY_WORDS = /\b(birthday|bday|b-day)\b/i;
  const isYearly = t => !!(t.recur && t.recur.freq === 'year' && (t.recur.interval || 1) === 1);
  function ageLabel(t, occISO) {
    if (!t.since || !isYearly(t)) return '';
    const n = Number((occISO || t.due).slice(0, 4)) - t.since;
    if (n <= 0) return '';
    return BDAY_WORDS.test(t.title) ? 'turns ' + n : n + (n === 1 ? ' year' : ' years');
  }
  // ---- multi-day overlaps (time off): other people away at the same time
  function overlapsWith(t) {
    if (!spanLen(t)) return [];
    const out = [];
    S.tasks.forEach(o => { if (o !== t && isEvent(o) && spanLen(o) && spansIn(o, t.due, t.end).length) out.push(o); });
    return out;
  }
  function overlapToast(t) {
    const ov = overlapsWith(t); if (!ov.length) return false;
    toast('Heads-up: overlaps with ' + ov.slice(0, 2).map(o => o.title + ' (' + D.dueLabel(o.due) + ' – ' + D.dueLabel(o.end) + ')').join(', ') + (ov.length > 2 ? ' and ' + (ov.length - 2) + ' more' : ''), true);
    return true;
  }
  const noteFor = iso => S.tasks.find(t => isNote(t) && t.due === iso);
  const plainLinks = s => (s || '').replace(/\[\[([^\[\]\n]*)\]\]/g, '$1');
  const noteLines = t => { const evk = new Set(S.tasks.filter(e => e.jFrom === t.id && e.type === 'event').map(e => e.jKey)); return (t.notes || t.title || '').split('\n').filter(x => !/^\t/.test(x) && !/^\[( |x|X)\]/.test(x) && !evk.has(x.trim().replace(/\s+/g, ' ').toLowerCase())).map(x => x.replace(/\[\[([^\]]*)\]\]/g, '$1').trim()).filter(Boolean); };
  function setDayNote(iso, text) {
    let n = noteFor(iso);
    if (!text.trim()) { if (n) S.tasks = S.tasks.filter(x => x !== n); }
    else {
      if (!n) n = newTask({ type: 'daynote', due: iso, listId: 'inbox', title: '' });
      n.notes = text; n.title = text.trim().split('\n')[0].slice(0, 80);
    }
    save();
  }
  // Keep repeating events pointed at their next occurrence, so a birthday never shows as "overdue".
  function rollEvents() {
    const T = todayISO(); let changed = false;
    S.tasks.forEach(t => {
      if (!isEvent(t) || !t.recur || !t.due) return;
      const L = spanLen(t); let d = t.due, n = 0;
      while (D.toISO(D.addDays(D.fromISO(d), L)) < T && n++ < 800) d = D.nextOccurrence(d, t.recur);
      if (d !== t.due) { const was = t.due; t.due = d; rebaseReminder(t, was, t.time); if (L) t.end = D.toISO(D.addDays(D.fromISO(d), L)); t.remindedFor = null; changed = true; }
    });
    if (changed) save();
  }
  function sortTasks(a) {
    return a.sort((x, y) => (x.due || '9999') .localeCompare(y.due || '9999') || (x.time || '99').localeCompare(y.time || '99') || x.createdAt - y.createdAt);
  }
  const notStarted = t => !!(t.start && t.start > todayISO());
  // Hide from My Day for today (t.mdHide = that day): gone from My Day and its count until tomorrow; nothing else about the task changes
  // It comes back if its date (or My Day / start date) changes after you hid it (mdHideSig). Public holidays and Outlook meetings
  // aren't saved items, so theirs are kept for the day in the synced appcfg item (cfg.mdHide = { day, ids }).
  // Hidden today also means quiet today: no reminder for it fires for the rest of the day (checkReminders, nativeSchedule, api/_reminders.js).
  const mdSig = t => (t.due || '') + '|' + (t.myDay || '') + '|' + (t.start || '');
  const hidKey = t => t.outlook ? 'ol|' + t.title + '|' + (t.due || '') + '|' + (t.time || '') : t.id;
  const hidCfg = () => { const c = ((appCfgItem() || {}).cfg || {}).mdHide; return c && c.day === todayISO() ? c.ids || [] : []; };
  const hidToday = t => !!t && (t.holiday ? hidCfg().includes(hidKey(t)) : t.mdHide === todayISO() && (t.mdHideSig === undefined || t.mdHideSig === mdSig(t)));
  const quietToday = (t, r) => !!r && r.slice(0, 10) === todayISO() && hidToday(t);
  function setHidden(t, on) {
    if (t.holiday) { const it = appCfgItem(true), k = hidKey(t), ids = hidCfg().filter(x => x !== k); it.cfg = Object.assign({}, it.cfg, { mdHide: { day: todayISO(), ids: on ? ids.concat(k) : ids } }); return; }
    if (on) { t.mdHide = todayISO(); t.mdHideSig = mdSig(t); } else { delete t.mdHide; delete t.mdHideSig; }
  }
  const hideBtn = (t, attr) => hidToday(t) ? '<button type="button" class="iconbtn sunbtn" ' + attr + '="mdshow" aria-label="Bring back to My Day" title="Bring back to My Day">' + I.sun + '</button>' : '<button type="button" class="iconbtn sunbtn" ' + attr + '="mdhide" aria-label="Hide from My Day for today" title="Hide from My Day for today: no reminders for it today either">' + I.eyeoff + '</button>';
  const inMyDayView = () => ui.view === 'myday' && !ui.search;
  const isMyDay = t => !notStarted(t) && !hidToday(t) && (t.myDay === todayISO() || t.due === todayISO() || isLate(t) || nudgeDue(t) || t.start === todayISO());
  const tagsOf = t => t.tags || [];
  function allTags() { const c = {}; open().forEach(t => tagsOf(t).forEach(g => c[g] = (c[g] || 0) + 1)); return Object.keys(c).sort().map(g => [g, c[g]]); }

  /* ---------- recycle bin ---------- */
  const TRASH_DAYS = 30;
  function trashTask(t, withList) {
    clearReminder(t);
    S.tasks = S.tasks.filter(x => x.id !== t.id);
    t.deletedAt = Date.now(); t.deletedWithList = withList || null;
    S.trash.tasks.push(t);
    if (ui.selected === t.id) ui.selected = null;
    if (ui.multi) ui.multi.delete(t.id);
  }
  function trashList(id) {
    const l = listById(id); if (!l || l.system) return;
    S.tasks.filter(t => t.listId === id).forEach(t => trashTask(t, id));
    S.lists = S.lists.filter(x => x.id !== id);
    l.deletedAt = Date.now(); S.trash.lists.push(l);
    if (ui.view === 'list:' + id) ui.view = 'myday';
  }
  function restoreList(id) {
    const l = S.trash.lists.find(x => x.id === id); if (!l) return;
    S.trash.lists = S.trash.lists.filter(x => x.id !== id);
    delete l.deletedAt;
    if (l.groupId && !groupById(l.groupId)) l.groupId = null;
    S.lists.push(l);
    S.trash.tasks.filter(t => t.deletedWithList === id).forEach(t => restoreTask(t.id));
  }
  function restoreTask(id) {
    const t = S.trash.tasks.find(x => x.id === id); if (!t) return;
    S.trash.tasks = S.trash.tasks.filter(x => x.id !== id);
    delete t.deletedAt; delete t.deletedWithList;
    if (!listById(t.listId)) { if (S.trash.lists.some(l => l.id === t.listId)) { const l = S.trash.lists.find(x => x.id === t.listId); S.trash.lists = S.trash.lists.filter(x => x !== l); delete l.deletedAt; S.lists.push(l); } else t.listId = 'inbox'; }
    const l = listById(t.listId); if (t.sectionId && !(l.sections || []).some(x => x.id === t.sectionId)) t.sectionId = null;
    S.tasks.push(t);
  }
  function purgeTrash() {
    const cut = Date.now() - TRASH_DAYS * 86400000;
    const before = S.trash.tasks.length + S.trash.lists.length;
    S.trash.tasks = S.trash.tasks.filter(t => t.deletedAt > cut);
    S.trash.lists = S.trash.lists.filter(l => l.deletedAt > cut);
    if (S.trash.tasks.length + S.trash.lists.length !== before) save();
  }
  function daysLeft(ts) { return Math.max(0, TRASH_DAYS - Math.floor((Date.now() - ts) / 86400000)); }
  function ago(ts) { const d = Math.floor((Date.now() - ts) / 86400000); return d === 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; }

  function newTask(o) {
    const t = Object.assign({ id: uid(), title: '', listId: 'inbox', due: null, time: null, recur: null, priority: null, myDay: null, done: false, doneAt: null, notes: '', steps: [], createdAt: Date.now(), projectId: null, reminder: null, remindedFor: null }, o);
    S.tasks.push(t); return t;
  }

  // Marks a task done, or moves a repeating task to its next date. Returns the next date for repeats.
  function finishTask(t) {
    if (t.type) return null;
    clearReminder(t);
    if (!t.recur) { t.done = true; t.doneAt = Date.now(); return null; }
    t.completions = (t.completions || []).concat([{ at: Date.now(), due: t.due }]).slice(-60);
    const next = D.nextOccurrence(t.due, t.recur);
    const was = t.due;
    t.due = next;
    if (t.reminder && was) rebaseReminder(t, was, t.time); else t.reminder = null;
    t.remindedFor = null;
    t.myDay = null; t.steps.forEach(x => x.done = false);
    if (t.start && t.start > next) t.start = null;
    return next;
  }
  // Missed a repeating task? Skip moves it to the next date without counting it as done.
  function skipTask(t) {
    if (!t.recur || t.type) return;
    snapshot();
    const keep = t.completions, was = t.due;
    const next = finishTask(t);
    t.completions = keep;
    t.skips = (t.skips || []).concat([{ at: Date.now(), due: was }]).slice(-60);
    save(); render(); toast('Skipped. Next one: ' + D.dueLabel(next) + (t.time ? ' ' + D.fmtTime(t.time) : ''), true);
  }
  // A short, bright two-note "ding" when a task is done (made by the app itself, no sound file). Settings can turn it off.
  let doneCtx = null;
  function playDone() {
    if (S.settings.doneSound === false) return;
    try {
      doneCtx = doneCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (doneCtx.state === 'suspended') doneCtx.resume();
      const t0 = doneCtx.currentTime, out = doneCtx.createGain(); out.gain.value = 0.22; out.connect(doneCtx.destination);
      [[1046.5, 0, 0.16], [1568, 0.075, 0.34]].forEach(([f, at, len]) => { // C6 then G6
        const o = doneCtx.createOscillator(), g = doneCtx.createGain(), o2 = doneCtx.createOscillator(), g2 = doneCtx.createGain();
        o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2; g2.gain.value = 0.18;
        g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(1, t0 + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out); o.start(t0 + at); o2.start(t0 + at); o.stop(t0 + at + len + 0.02); o2.stop(t0 + at + len + 0.02);
      });
    } catch (e) { }
  }
  function completeTask(t) {
    if (t.type) return;
    snapshot();
    if (!t.done) playDone();
    if (t.done) { t.done = false; t.doneAt = null; save(); render(); toast('Marked as not done'); return; }
    if (t.recur) {
      const next = finishTask(t);
      save(); render(); toast('Done. Next one: ' + D.dueLabel(next) + (t.time ? ' ' + D.fmtTime(t.time) : ''), true);
      return;
    }
    finishTask(t);
    save(); render(); toast('Completed \u201c' + trunc(t.title, 40) + '\u201d', true);
  }
  const trunc = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

  /* ---------- toast ---------- */
  let toastTimer;
  let toastAct = null;
  // undoable: an Undo button (and the step remembers what it was, for "Undone: …"); redoable: a Redo button;
  // act: one more button, { label, fn } (e.g. "Move all of them" after moving one date of a repeating event)
  function toast(msg, undoable, act, redoable) {
    msg = unbr(String(msg));
    const el = $('#toast');
    if (undoable && canUndo() && !ui.undoStack[ui.undoStack.length - 1].label) ui.undoStack[ui.undoStack.length - 1].label = msg;
    toastAct = act || null;
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (act ? '<button type="button" id="toastAct">' + esc(act.label) + '</button>' : '') +
      (undoable && canUndo() ? '<button type="button" id="undoBtn" title="Ctrl+Z">Undo</button>' : '') + (redoable && canRedo() ? '<button type="button" id="redoBtn" title="Ctrl+Y">Redo</button>' : '');
    el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, act ? 7000 : 4500);
  }

  /* ---------- views ---------- */
  // Pages under More search only themselves; everywhere else the search box searches all of Tally
  const MOD_VIEWS = ['payments', 'spend', 'texts', 'insure', 'invest', 'wish', 'korean'];
  const gSearch = () => !!ui.search && !MOD_VIEWS.includes(ui.view);
  const modQ = v => ui.search && ui.view === v ? ui.search.toLowerCase() : '';
  const VIEWS = {
    myday: { title: 'My Day', icon: I.sun, cls: 'ico-sun' },
    upcoming: { title: 'Upcoming', icon: I.up, cls: 'ico-up' },
    calendar: { title: 'Calendar', icon: I.cal, cls: 'ico-cal' },
    all: { title: 'All tasks', icon: I.all, cls: 'ico-all' },
    notes: { title: 'Notes', icon: I.notes, cls: 'ico-notes' },
    docs: { title: 'Important Documents', icon: I.idcard, cls: 'ico-docs' },
    journal: { title: 'Journal', icon: I.journal, cls: 'ico-journal' },
    payments: { title: 'Payments', icon: I.pay, cls: 'ico-pay' },
    spend: { title: 'Spending', icon: I.wallet, cls: 'ico-spend' },
    texts: { title: 'Texts', icon: I.chat, cls: 'ico-texts' },
    insure: { title: 'Insurance', icon: I.shield, cls: 'ico-ins' },
    invest: { title: 'Investments', icon: I.trend, cls: 'ico-iv' },
    wish: { title: 'Wishlist', icon: I.tag, cls: 'ico-wi' },
    korean: { title: 'Korean', icon: '<span class="ko-glyph" lang="ko">한</span>', cls: 'ico-ko' }
  };
  // "Later" on All tasks: due more than 7 days from today. Left out of the All tasks number.
  const isLater = t => !!t.due && t.due > D.toISO(D.addDays(new Date(), 7));
  function viewCount(v) {
    const o = open();
    if (v === 'myday') return o.filter(isMyDay).length;
    if (v === 'upcoming') return o.filter(t => t.due).length;
    if (v === 'all') return o.filter(t => !isLater(t)).length; // tasks due more than 7 days out aren't counted
    if (v === 'notes' || v === 'docs' || v === 'journal') return '';
    if (v === 'payments') return vault.key ? pays().filter(x => x.p.status === 'req' || x.p.status === 'ok').length : '';
    if (v === 'korean') return koCount();
    if (v === 'texts') return msgWaiting().length || '';
    if (v === 'insure') return insDueList().length || '';
    if (v === 'trash') return S.trash.tasks.length + S.trash.lists.length;
    return '';
  }

  /* ---------- sidebar boxes: weather, clocks, stocks, prayer, top stories, Dubai (computer only, original site only) ---------- */
  // Settings → Sidebar boxes. Saved on this computer only (not in the code or the synced data).
  const NEWS_KEY = 'tally-news', NEWS_EVERY = 10 * 60000, SIDE_KEY = 'tally-side', HIDE_KEY = 'tally-news-hidden';
  const SIDE_DEFS = [['weather', 'Weather'], ['clocks', 'Clocks'], ['stocks', 'Stocks'], ['prayer', 'Prayer times (Dubai)'], ['news', 'Top stories'], ['dubai', 'Dubai news']];
  const PRAYERS = [['fajr', 'Fajr'], ['sunrise', 'Sunrise'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];
  const SIDE_NAME = Object.fromEntries(SIDE_DEFS);
  const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  // Kept in the synced settings (so a browser clearing its storage can't wipe them), with this computer's copy as a fallback
  function sideCfg() {
    const it = sideItem(), c = (it && it.cfg) || lsGet(SIDE_KEY, {}), def = SIDE_DEFS.map(d => d[0]);
    const order = (c.order || []).filter(v => def.includes(v)); def.forEach(v => { if (!order.includes(v)) order.push(v); });
    let syms = c.syms; if (!syms) { try { syms = (localStorage.getItem('tally-stock-symbols') || '').split(',').filter(Boolean); } catch (e) { syms = []; } } // from the first version
    const existing = c.off || (localStorage.getItem(NEWS_KEY) || localStorage.getItem('tally-stock-symbols') ? ['prayer'] : def); // new: all off
    return { order, off: new Set(existing), syms, unit: c.unit === 'F' ? 'F' : 'C',
      wx: c.wx || { name: 'Dubai', label: 'Dubai, United Arab Emirates', lat: 25.2048, lon: 55.2708 },
      clocks: c.clocks || [{ name: 'Los Angeles', tz: 'America/Los_Angeles' }, { name: 'Dubai', tz: 'Asia/Dubai' }, { name: 'Seoul', tz: 'Asia/Seoul' }],
      nTop: c.nTop || 5, nDubai: c.nDubai || 3, prayers: c.prayers || ['asr', 'maghrib', 'isha'] };
  }
  // One synced item type:'sidecfg' holds them, like Korean's and Spending's settings
  function sideItem(create) { let it = S.tasks.find(t => t.type === 'sidecfg'); if (!it && create) it = newTask({ id: 'sidecfg', type: 'sidecfg', title: 'Sidebar boxes', cfg: {} }); return it || null; }
  function setSide(c) { const v = { order: c.order, off: [...c.off], syms: c.syms, unit: c.unit, wx: c.wx, clocks: c.clocks, nTop: c.nTop, nDubai: c.nDubai, prayers: c.prayers }; lsSet(SIDE_KEY, v); sideItem(true).cfg = v; save(); }
  // First run of this version: copy this computer's boxes into the synced item
  function sideMigrate() { if (!sideItem() && lsGet(SIDE_KEY, null)) { sideItem(true).cfg = lsGet(SIDE_KEY, {}); save(); } }
  let news = lsGet(NEWS_KEY, null);
  let newsBusy = false;
  const newsHost = () => location.protocol === 'https:' && !/claude/.test(location.hostname);
  const sideOn = () => { const c = sideCfg(); return c.order.filter(v => !c.off.has(v)); };
  function newsShown() { return newsHost() && !isPhone() && !!news && sideOn().length > 0; }
  function agoShort(iso) {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (!iso || isNaN(m)) return '';
    if (m < 1) return 'just now'; if (m < 60) return m + 'm ago';
    const h = Math.round(m / 60); return h < 24 ? h + 'h ago' : Math.round(h / 24) + 'd ago';
  }
  const head = (t, extra) => '<div class="news-head"><span>' + t + '</span>' + (extra || '') + '</div>';
  const t12 = hm => { const [h, m] = hm.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
  // what time is it in a place (minutes since midnight there, and its date)
  function zoneNow(tz) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { h: Number(p.hour) % 24, m: Number(p.minute), s: Number(p.second), date: p.year + '-' + p.month + '-' + p.day };
  }

  // Weather (Open-Meteo, no key needed)
  const WX = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Snow', 73: 'Snow', 75: 'Snow', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm' };
  function wxIcon(code, day) {
    const sun = '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>';
    const moon = '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>';
    const cloud = '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.5 3.5 0 0 0 7 18z"/>';
    const drops = '<path d="M9 20.5l-1 2M13 20.5l-1 2M17 20.5l-1 2"/>';
    const p = code <= 1 ? (day ? sun : moon) : code === 2 ? (day ? '<g transform="translate(-3 -3) scale(.75)">' + sun + '</g>' : '<g transform="translate(-3 -3) scale(.75)">' + moon + '</g>') + cloud : code >= 51 ? cloud + drops : cloud;
    return '<svg class="wx-ico" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  }
  function weatherHtml(c) {
    const w = news && news.wx, title = 'Weather · ' + esc(c.wx.name);
    if (!w || w.for !== c.wx.label) return head(title) + '<div class="stock-note">Loading…</div>';
    const T = v => Math.round(c.unit === 'F' ? v * 9 / 5 + 32 : v) + '°';
    return head(title) + '<a class="wx" href="https://www.google.com/search?q=' + encodeURIComponent('weather ' + c.wx.label) + '" target="_blank" rel="noopener noreferrer">' + wxIcon(w.code, w.day) +
      '<span class="wx-t">' + T(w.temp) + '</span><span class="wx-d"><b>' + esc(WX[w.code] || '') + '</b><span>Feels ' + T(w.feels) + ' · H ' + T(w.hi) + ' L ' + T(w.lo) + '</span><span>Humidity ' + Math.round(w.hum) + '%</span></span></a>';
  }
  async function refreshWeather() {
    const p = sideCfg().wx;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto', { cache: 'no-store' });
      const j = r.ok ? await r.json() : null; if (!j || !j.current) return;
      news.wx = { for: p.label, temp: j.current.temperature_2m, feels: j.current.apparent_temperature, hum: j.current.relative_humidity_2m, code: j.current.weather_code, day: !!j.current.is_day, hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0], at: Date.now() };
    } catch (e) { }
  }
  // City search (Open-Meteo geocoding): name, region, country, coordinates and time zone
  let cityRes = {}, cityTimer = null;
  async function searchCities(q) {
    if (q.trim().length < 2) return [];
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name=' + encodeURIComponent(q.trim()));
      const j = r.ok ? await r.json() : null;
      return ((j && j.results) || []).filter(x => x.timezone).map(x => ({ name: x.name, label: [x.name, x.admin1 && x.admin1 !== x.name ? x.admin1 : '', x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude, tz: x.timezone }));
    } catch (e) { return []; }
  }

  // Analog clocks
  // minutes ahead of UTC right now in a time zone (for ordering clocks from earliest to latest)
  function tzOffset(tz) { const z = zoneNow(tz), [y, mo, d] = z.date.split('-').map(Number); return Math.round((Date.UTC(y, mo - 1, d, z.h, z.m) - Date.now()) / 60000); }
  const LOCAL_TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dubai'; } catch (e) { return 'Asia/Dubai'; } })();
  function clockFace(tz) {
    const z = zoneNow(tz), night = z.h < 6 || z.h >= 18;
    const hand = (deg, len, w) => { const a = (deg - 90) * Math.PI / 180; return '<line x1="20" y1="20" x2="' + (20 + len * Math.cos(a)).toFixed(2) + '" y2="' + (20 + len * Math.sin(a)).toFixed(2) + '" stroke-width="' + w + '" stroke-linecap="round"/>'; };
    let ticks = ''; for (let i = 0; i < 12; i++) { const a = i * 30 * Math.PI / 180; const r1 = i % 3 ? 16.5 : 15; ticks += '<line x1="' + (20 + r1 * Math.sin(a)).toFixed(2) + '" y1="' + (20 - r1 * Math.cos(a)).toFixed(2) + '" x2="' + (20 + 18 * Math.sin(a)).toFixed(2) + '" y2="' + (20 - 18 * Math.cos(a)).toFixed(2) + '"/>'; }
    return '<svg class="clock' + (night ? ' night' : '') + '" viewBox="0 0 40 40" aria-hidden="true"><circle class="face" cx="20" cy="20" r="19"/><g class="ticks">' + ticks + '</g><g class="hands">' +
      hand((z.h % 12) * 30 + z.m / 2, 9.5, 2.2) + hand(z.m * 6 + z.s / 10, 14, 1.5) + '</g><circle class="pin" cx="20" cy="20" r="1.6"/></svg>';
  }
  function clocksInner() {
    const home = zoneNow(LOCAL_TZ).date, list = sideCfg().clocks.slice().sort((a, b) => tzOffset(a.tz) - tzOffset(b.tz));
    if (!list.length) return '<div class="stock-note">Choose cities in Settings → Sidebar boxes.</div>';
    return list.map(({ name, tz }) => { const z = zoneNow(tz), dd = z.date === home ? '' : z.date > home ? ' +1' : ' −1';
      return '<div class="clk" title="' + esc(name) + '">' + clockFace(tz) + '<b>' + esc(name) + '</b><span>' + t12(z.h + ':' + z.m) + dd + '</span></div>'; }).join('');
  }
  const clocksHtml = () => head('Clocks') + '<div class="clocks" id="wClocks" style="grid-template-columns:repeat(' + Math.max(1, sideCfg().clocks.length) + ',1fr)">' + clocksInner() + '</div>';

  // Stocks
  function stocksHtml(c) {
    if (!c.syms.length) return head('Stocks') + '<div class="stock-note">Add stocks in Settings → Sidebar boxes.</div>';
    const q = (news && news.quotes) || {};
    let h = head('Stocks') + '<ul class="stock-list">';
    for (const sym of c.syms) {
      const x = q[sym], pct = x && x.prev ? (x.price - x.prev) / x.prev * 100 : null;
      const cls = pct == null ? '' : pct > 0.005 ? ' up' : pct < -0.005 ? ' down' : '';
      h += '<li><a href="https://finance.yahoo.com/quote/' + encodeURIComponent(sym) + '" target="_blank" rel="noopener noreferrer" title="' + esc(x && x.name || sym) + '"><span class="stock-sym">' + esc(sym) + '</span><span class="stock-px">' + (x ? '$' + x.price.toFixed(2) : '…') + '</span><span class="stock-chg' + cls + '">' + (pct == null ? '' : (pct > 0 ? '▲ ' : pct < 0 ? '▼ ' : '') + Math.abs(pct).toFixed(2) + '%') + '</span></a></li>';
    }
    const any = c.syms.map(s => q[s]).find(Boolean);
    return h + '</ul>' + (any && any.state ? '<div class="stock-note">' + esc(any.state) + '</div>' : '');
  }
  async function refreshStocks() {
    const syms = sideCfg().syms; if (!syms.length) return;
    try {
      const r = await fetch('/api/stocks?s=' + encodeURIComponent(syms.join(',')), { cache: 'no-store' });
      const j = r.ok ? await r.json() : null;
      if (j && j.quotes) news.quotes = Object.assign({}, news.quotes, j.quotes);
    } catch (e) { }
  }

  // Prayer times (Dubai)
  function prayerHtml() {
    const c = sideCfg(), p = news && news.prayer, today = zoneNow('Asia/Dubai');
    if (!c.prayers.length) return head('Prayer times · Dubai') + '<div class="stock-note">Choose prayers in Settings → Sidebar boxes.</div>';
    let d = p && p.days && p.days[today.date];
    if (!d || !d.fajr) return head('Prayer times · Dubai') + '<div class="stock-note">' + (p && p.err ? 'Couldn’t load prayer times. Trying again soon.' : 'Loading…') + '</div>';
    const mins = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
    let now = today.h * 60 + today.m, label = '';
    let list = PRAYERS.filter(x => c.prayers.includes(x[0])).map(([k, n]) => [n, d[k]]);
    // after the last one today, show tomorrow's
    if (!list.some(x => mins(x[1]) > now)) {
      const tmr = new Date(Date.UTC(...today.date.split('-').map((v, i) => i === 1 ? v - 1 : +v)) + 86400000).toISOString().slice(0, 10), d2 = p.days[tmr];
      if (d2 && d2.fajr) { d = d2; now -= 1440; label = ' · tomorrow'; list = PRAYERS.filter(x => c.prayers.includes(x[0])).map(([k, n]) => [n, d[k]]); }
    }
    const next = list.find(x => mins(x[1]) > now);
    return head('Prayer times · Dubai' + label) + '<ul class="pray">' + list.map(([n, hm]) => {
      const left = mins(hm) - now, isNext = next && next[0] === n;
      return '<li class="' + (isNext ? 'next' : left <= 0 ? 'past' : '') + '"><span>' + n + '</span><b>' + t12(hm) + '</b>' + (isNext ? '<em>in ' + (left >= 60 ? Math.floor(left / 60) + 'h ' : '') + (left % 60) + 'm</em>' : '<em></em>') + '</li>';
    }).join('') + '</ul>';
  }
  // Aladhan's Dubai method (IACAD blocks outside access). Checked against IACAD's official November 2026 times:
  // Fajr, Dhuhr, Asr and Isha match or are within a minute; Maghrib is a minute early and Sunrise 4 minutes late,
  // so those two are corrected.
  async function refreshPrayer() {
    const today = zoneNow('Asia/Dubai').date, have = news.prayer && news.prayer.days;
    const tmr = new Date(Date.parse(today + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
    if (have && have[today] && have[today].fajr && have[tmr] && Date.now() - news.prayer.at < 12 * 3600000) return;
    const days = {};
    const hm = (v, add) => { const [h, mm] = String(v || '').slice(0, 5).split(':').map(Number); const t = h * 60 + mm + (add || 0); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
    try {
      for (const ymd of [today, tmr]) {
        const [y, m] = ymd.split('-'); if (Object.keys(days).some(k => k.startsWith(y + '-' + m))) continue;
        const r = await fetch('https://api.aladhan.com/v1/calendarByCity/' + y + '/' + Number(m) + '?city=Dubai&country=AE&method=16', { cache: 'no-store' });
        const j = r.ok ? await r.json() : null;
        for (const d of (j && j.data) || []) {
          const g = String(d.date && d.date.gregorian && d.date.gregorian.date || '').split('-'); if (g.length !== 3) continue;
          const t = d.timings;
          days[g[2] + '-' + g[1] + '-' + g[0]] = { fajr: hm(t.Fajr), sunrise: hm(t.Sunrise, -4), dhuhr: hm(t.Dhuhr), asr: hm(t.Asr), maghrib: hm(t.Maghrib, 1), isha: hm(t.Isha) };
        }
      }
      news.prayer = days[today] ? { at: Date.now(), days } : Object.assign({}, news.prayer, { err: true });
    } catch (e) { news.prayer = Object.assign({}, news.prayer, { err: true }); }
  }

  // News, with an × to hide a story (it stays hidden; new stories take its place)
  const hidden = () => new Set(lsGet(HIDE_KEY, []));
  function newsList(items, n) {
    const hid = hidden(), shown = (items || []).filter(s => !hid.has(s.url)).slice(0, n);
    if (!shown.length) return '<div class="stock-note">Nothing new right now.</div>';
    return '<ol class="news-list">' + shown.map(s => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + '</a><span class="news-meta">' + esc(s.source || '') + (s.source && s.at ? ' · ' : '') + (s.at ? agoShort(s.at) : '') + '</span><button type="button" class="news-x" data-newshide="' + esc(s.url) + '" title="Hide this story" aria-label="Hide this story">' + I.x + '</button></li>').join('') + '</ol>';
  }
  const refreshBtn = () => '<button type="button" class="news-ref' + (newsBusy ? ' busy' : '') + '" id="newsRefresh" title="Refresh' + (news && news.at ? ' (updated ' + agoShort(new Date(news.at).toISOString()) + ')' : '') + '" aria-label="Refresh">↻</button>';

  function newsHtml() {
    const c = sideCfg(); let first = true;
    return c.order.filter(v => !c.off.has(v)).map(v => {
      let h = v === 'weather' ? weatherHtml(c) : v === 'clocks' ? clocksHtml() : v === 'stocks' ? stocksHtml(c) : v === 'prayer' ? prayerHtml()
        : v === 'news' ? head('Top stories', refreshBtn()) + newsList(news.stories, c.nTop) : head('Dubai') + newsList(news.dubai, c.nDubai);
      h = '<div class="wbox' + (first ? ' first' : '') + '" data-w="' + v + '">' + h + '</div>'; first = false; return h;
    }).join('');
  }
  function drawNews() { const b = $('#newsBox'); if (b) { if (newsShown()) b.innerHTML = newsHtml(); else renderSide(); } else if (newsShown()) renderSide(); }
  async function refreshNews(force) {
    if (newsBusy || !newsHost() || isPhone()) return;
    const on = sideOn(), c0 = sideCfg(); if (!on.length) return;
    const fresh = news && news.v === 6 && Date.now() - news.at < NEWS_EVERY;
    const missing = !news || (on.includes('weather') && (!news.wx || news.wx.for !== c0.wx.label)) || (on.includes('prayer') && !(news.prayer && news.prayer.days && Object.values(news.prayer.days)[0] && Object.values(news.prayer.days)[0].fajr)) || ((on.includes('news') || on.includes('dubai')) && !(news.stories || []).length);
    if (!force && !missing && fresh) return;
    newsBusy = true; if (news) drawNews();
    const old = news || {};
    news = { v: 6, at: Date.now(), stories: old.stories || [], dubai: old.dubai || [], quotes: old.quotes || {}, wx: old.wx, prayer: old.prayer };
    try {
      await Promise.all([
        (on.includes('news') || on.includes('dubai')) && fetch('/api/news', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (j && (j.stories || []).length) { news.stories = j.stories; news.dubai = j.dubai || []; } }).catch(() => { }),
        on.includes('weather') && refreshWeather(), on.includes('stocks') && refreshStocks(), on.includes('prayer') && refreshPrayer()]);
      lsSet(NEWS_KEY, news);
    } catch (e) { } finally { newsBusy = false; }
    drawNews();
  }

  // Settings → Sidebar boxes
  const cityBox = (kind, ph) => '<div class="cityq"><input class="ctl" data-cityq="' + kind + '" placeholder="' + ph + '" autocomplete="off" aria-label="' + ph + '"><div class="cityres" id="cityRes-' + kind + '"></div></div>';
  function sideSheetHtml() {
    const c = sideCfg(), arrows = (attr, k, n, name) => '<button type="button" class="iconbtn" data-' + attr + '="' + k + ':-1"' + (k === 0 ? ' disabled' : '') + ' aria-label="Move ' + esc(name) + ' up">' + I.chev + '</button><button type="button" class="iconbtn down" data-' + attr + '="' + k + ':1"' + (k === n - 1 ? ' disabled' : '') + ' aria-label="Move ' + esc(name) + ' down">' + I.chev + '</button>';
    const num = (id, val, max) => '<select class="ctl sbnum" id="' + id + '">' + Array.from({ length: max }, (_, k) => '<option' + (k + 1 === val ? ' selected' : '') + '>' + (k + 1) + '</option>').join('') + '</select>';
    const clocks = c.clocks.slice().sort((a, b) => tzOffset(a.tz) - tzOffset(b.tz));
    return '<div class="sheet narrow sbsheet" role="dialog" aria-modal="true" aria-labelledby="sbTitle"><div class="sheet-head"><h2 id="sbTitle">Sidebar boxes</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<div class="field"><span class="field-label">Show and order</span><p class="hint" style="margin:0 0 6px">Shown at the bottom of the sidebar on computers. Tick a box to show it.</p><div class="pglist">' +
      c.order.map((v, k) => '<div class="pgrow' + (c.off.has(v) ? ' off' : '') + '"><label class="chk"><input type="checkbox" data-sbon="' + v + '"' + (c.off.has(v) ? '' : ' checked') + '> ' + esc(SIDE_NAME[v]) + '</label><span class="spacer"></span>' + arrows('sbmove', k, c.order.length, SIDE_NAME[v]) + '</div>').join('') + '</div></div>' +
      '<div class="field"><span class="field-label">Weather city</span><div class="pglist"><div class="pgrow"><b>' + esc(c.wx.label) + '</b></div></div>' + cityBox('wx', 'Change city: start typing, e.g. London') +
      '<div class="seg" role="group" aria-label="Temperature" style="margin-top:8px">' + [['C', '°C'], ['F', '°F']].map(([k, n]) => '<button type="button" data-sbunit="' + k + '" aria-pressed="' + (c.unit === k) + '">' + n + '</button>').join('') + '</div></div>' +
      '<div class="field"><span class="field-label">Clocks (up to 4, shown earliest to latest)</span><div class="pglist">' + (clocks.length ? clocks.map(k => '<div class="pgrow"><b>' + esc(k.name) + '</b><span class="hint" style="margin:0 0 0 8px">' + t12(zoneNow(k.tz).h + ':' + zoneNow(k.tz).m) + '</span><span class="spacer"></span><button type="button" class="iconbtn" data-clkdel="' + esc(k.tz + '|' + k.name) + '" aria-label="Remove ' + esc(k.name) + '">' + I.x + '</button></div>').join('') : '<p class="hint" style="margin:4px 0">No clocks yet.</p>') + '</div>' +
      (c.clocks.length < 4 ? cityBox('clk', 'Add a city: start typing, e.g. London') : '') + '</div>' +
      '<div class="field"><span class="field-label">Stocks</span><div class="pglist">' + (c.syms.length ? c.syms.map((s, k) => '<div class="pgrow"><b>' + esc(s) + '</b><span class="spacer"></span>' + arrows('stmove', k, c.syms.length, s) + '<button type="button" class="iconbtn" data-stdel="' + k + '" aria-label="Remove ' + esc(s) + '">' + I.x + '</button></div>').join('') : '<p class="hint" style="margin:4px 0">No stocks yet.</p>') + '</div>' +
      '<form class="stock-form" id="stockAdd" style="margin-top:8px"><input id="stockSym" class="ctl" placeholder="Add a symbol, e.g. AAPL" autocomplete="off" aria-label="Stock symbol"><button type="submit" class="chipbtn">Add</button></form></div>' +
      '<div class="field"><span class="field-label">Prayer times to show</span><div class="praychk">' + PRAYERS.map(([k, n]) => '<label class="chk"><input type="checkbox" data-sbpray="' + k + '"' + (c.prayers.includes(k) ? ' checked' : '') + '> ' + n + '</label>').join('') + '</div></div>' +
      '<div class="field"><span class="field-label">How many stories</span><div class="sbnums"><label>Top stories ' + num('sbTop', c.nTop, 15) + '</label><label>Dubai ' + num('sbDubai', c.nDubai, 10) + '</label></div></div>' +
      (lsGet(HIDE_KEY, []).length ? '<button type="button" class="linkbtn" data-sbunhide="1">Show the ' + lsGet(HIDE_KEY, []).length + ' hidden news stories again</button>' : '') +
      '<p class="hint">These settings sync to your other computers.</p></div></div>';
  }
  function openSideSheet() { const el = $('#sheet'); el.innerHTML = sideSheetHtml(); el.hidden = false; }
  function bindSide() {
    const el = $('#sheet');
    const redraw = c => { if (c) setSide(c); el.innerHTML = sideSheetHtml(); renderSide(); refreshNews(true); };
    const move = (arr, k, d) => { const j = k + d; if (j < 0 || j >= arr.length) return false; [arr[k], arr[j]] = [arr[j], arr[k]]; return true; };
    el.addEventListener('click', e => {
      if (!$('#sbTitle')) return;
      const c = sideCfg();
      const sm = e.target.closest('[data-sbmove]'); if (sm) { const [k, d] = sm.dataset.sbmove.split(':').map(Number); if (move(c.order, k, d)) redraw(c); return; }
      const tm = e.target.closest('[data-stmove]'); if (tm) { const [k, d] = tm.dataset.stmove.split(':').map(Number); if (move(c.syms, k, d)) redraw(c); return; }
      const sd = e.target.closest('[data-stdel]'); if (sd) { c.syms.splice(Number(sd.dataset.stdel), 1); redraw(c); return; }
      const su = e.target.closest('[data-sbunit]'); if (su) { c.unit = su.dataset.sbunit; redraw(c); return; }
      if (e.target.closest('[data-sbunhide]')) { lsSet(HIDE_KEY, []); redraw(); return; }
      const cd = e.target.closest('[data-clkdel]'); if (cd) { const [tz, name] = cd.dataset.clkdel.split('|'); c.clocks = c.clocks.filter(k => !(k.tz === tz && k.name === name)); redraw(c); return; }
      const cp = e.target.closest('[data-citypick]'); if (cp) { const [kind, k] = cp.dataset.citypick.split(':'); pickCity(c, kind, (cityRes[kind] || [])[Number(k)]); }
    });
    const pickCity = (c, kind, r) => {
      if (!r) return;
      if (kind === 'wx') c.wx = { name: r.name, label: r.label, lat: r.lat, lon: r.lon };
      else if (!c.clocks.some(k => k.tz === r.tz && k.name === r.name)) c.clocks = c.clocks.concat([{ name: r.name, tz: r.tz }]).slice(0, 4);
      cityRes = {}; redraw(c);
      const q = el.querySelector('[data-cityq="' + kind + '"]'); if (q) q.focus();
    };
    el.addEventListener('input', e => {
      const kind = e.target.dataset && e.target.dataset.cityq; if (!kind) return;
      clearTimeout(cityTimer); const q = e.target.value;
      cityTimer = setTimeout(async () => {
        const list = await searchCities(q); cityRes[kind] = list;
        const box = $('#cityRes-' + kind); if (!box) return;
        box.innerHTML = list.map((r, k) => '<button type="button" data-citypick="' + kind + ':' + k + '">' + esc(r.label) + (kind === 'clk' ? '<small>' + t12(zoneNow(r.tz).h + ':' + zoneNow(r.tz).m) + '</small>' : '') + '</button>').join('') || (q.trim().length >= 2 ? '<div class="hint" style="padding:6px 10px">No matches</div>' : '');
      }, 250);
    });
    el.addEventListener('keydown', e => {
      const kind = e.target.dataset && e.target.dataset.cityq; if (!kind || e.key !== 'Enter') return;
      e.preventDefault(); pickCity(sideCfg(), kind, (cityRes[kind] || [])[0]);
    });
    el.addEventListener('change', e => {
      if (!$('#sbTitle')) return;
      const c = sideCfg(), t = e.target;
      if (t.dataset.sbon) { t.checked ? c.off.delete(t.dataset.sbon) : c.off.add(t.dataset.sbon); redraw(c); }
      if (t.dataset.sbpray) { const set = new Set(c.prayers); t.checked ? set.add(t.dataset.sbpray) : set.delete(t.dataset.sbpray); c.prayers = PRAYERS.map(p => p[0]).filter(k => set.has(k)); redraw(c); }
      if (t.id === 'sbTop') { c.nTop = Number(t.value); redraw(c); }
      if (t.id === 'sbDubai') { c.nDubai = Number(t.value); redraw(c); }
    });
    el.addEventListener('submit', e => {
      if (e.target.id !== 'stockAdd') return; e.preventDefault();
      const c = sideCfg(), add = ($('#stockSym').value || '').toUpperCase().split(/[\s,;]+/).filter(x => /^[A-Z0-9.^=-]{1,12}$/.test(x) && !c.syms.includes(x));
      c.syms = c.syms.concat(add).slice(0, 12); redraw(c); const i = $('#stockSym'); if (i) i.focus();
    });
    $('#menu').addEventListener('click', e => { if (e.target.closest('[data-mact="sidebar"]')) { e.stopPropagation(); ui.menu = null; renderMenu(); openSideSheet(); } }, true);
    document.addEventListener('click', e => {
      if (!e.target.closest) return;
      if (e.target.closest('#newsRefresh')) { e.preventDefault(); refreshNews(true); }
      const x = e.target.closest('[data-newshide]');
      if (x) { e.preventDefault(); const list = lsGet(HIDE_KEY, []); list.push(x.dataset.newshide); lsSet(HIDE_KEY, list.slice(-300)); drawNews(); }
    });
    // clocks and the "in 1h 20m" prayer countdown tick along
    setInterval(() => { const k = $('#wClocks'); if (k) k.innerHTML = clocksInner(); const p = document.querySelector('.wbox[data-w="prayer"]'); if (p) { p.innerHTML = prayerHtml(); if (news && news.prayer && !(news.prayer.days || {})[zoneNow('Asia/Dubai').date]) refreshNews(true); } }, 20000);
  }

  /* ---------- sidebar ---------- */
  // Weekly review was tried and removed (Nov 29): its repeating task is taken away once on each device
  function dropReview() { const n = S.tasks.length + S.trash.tasks.length; S.tasks = S.tasks.filter(t => t.id !== 'weekly-review'); S.trash.tasks = S.trash.tasks.filter(t => t.id !== 'weekly-review'); if (S.tasks.length + S.trash.tasks.length !== n) { save(); render(); } }
  const MORE_KEY = 'tally-more-open';
  // The order of the pages under More: yours (drag them), kept in a synced item 'appcfg'; pages added later go at the end
  const appCfgItem = create => { let it = S.tasks.find(t => t.type === 'appcfg'); if (!it && create) it = newTask({ id: 'appcfg', type: 'appcfg', title: 'App settings', cfg: {} }); return it || null; };
  function moreSorted(vs) { const o = ((appCfgItem() || {}).cfg || {}).moreOrder || []; return vs.slice().sort((a, b) => (o.includes(a) ? o.indexOf(a) : 99 + vs.indexOf(a)) - (o.includes(b) ? o.indexOf(b) : 99 + vs.indexOf(b))); }
  // Drag (mouse) or press and hold, then drag (touch) a page under More to move it
  function bindMoreDrag() {
    const side = $('#sideBody'); let d = null, eat = false;
    const begin = () => { if (!d) return; d.on = true; d.it.classList.add('nav-dragging'); try { d.it.setPointerCapture(d.pid); } catch (e) { } if (navigator.vibrate && d.touch) navigator.vibrate(15); };
    side.addEventListener('pointerdown', e => {
      const it = e.target.closest('.nav-sub > .nav-item'); if (!it || e.button > 0) return;
      d = { it, pid: e.pointerId, y: e.clientY, on: false, touch: e.pointerType !== 'mouse' };
      if (d.touch) d.t = setTimeout(begin, 300);
    });
    side.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.pid) return;
      if (!d.on) { if (Math.abs(e.clientY - d.y) > 6) { if (d.touch) { clearTimeout(d.t); d = null; return; } begin(); } else return; }
      e.preventDefault();
      const box = d.it.parentElement, sibs = [...box.children].filter(x => x !== d.it);
      const after = sibs.find(x => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      if (after) box.insertBefore(d.it, after); else box.appendChild(d.it);
    });
    const end = e => {
      if (!d) return; clearTimeout(d.t);
      if (d.on) {
        const order = [...side.querySelectorAll('.nav-sub > .nav-item')].map(x => x.dataset.view).filter(Boolean);
        const it = appCfgItem(true); it.cfg = Object.assign({}, it.cfg, { moreOrder: order }); save();
        d.it.classList.remove('nav-dragging'); eat = true; setTimeout(() => { eat = false; }, 300); renderSide();
      }
      d = null;
    };
    side.addEventListener('pointerup', end); side.addEventListener('pointercancel', end);
    side.addEventListener('click', e => { if (eat && e.target.closest('.nav-sub')) { e.stopPropagation(); e.preventDefault(); eat = false; } }, true);
    side.addEventListener('contextmenu', e => { if (e.target.closest('.nav-sub')) e.preventDefault(); });
    side.addEventListener('click', e => { const p = e.target.closest('[data-pin]'); if (p) { e.stopPropagation(); e.preventDefault(); togglePin(p.dataset.pin); } }, true);
    side.addEventListener('pointerdown', e => { if (e.target.closest('[data-pin]')) e.stopPropagation(); }, true);
  }
  const moreOpen = () => !!ui.moreOpen; // starts folded every time Tally opens
  // More, in groups (a page not listed here goes under the last group)
  const MORE_GROUPS = [['Money', ['payments', 'spend', 'invest', 'insure', 'wish']], ['Personal', ['texts', 'korean']]];
  const morePinned = () => ((appCfgItem() || {}).cfg || {}).pinned || [];
  function togglePin(v) {
    const it = appCfgItem(true), p = morePinned().slice(), i = p.indexOf(v);
    if (i >= 0) p.splice(i, 1); else p.push(v);
    it.cfg = Object.assign({}, it.cfg, { pinned: p }); save(); renderSide();
    toast(i >= 0 ? VIEWS[v].title + ' is back under More' : VIEWS[v].title + ' pinned to the top');
  }
  function renderSide() {
    let h = '<nav class="nav">';
    const overdue = open().filter(t => isLate(t) && !hidToday(t)).length;
    const navBtn = (v, pin) => {
      const c = viewCount(v);
      return '<button type="button" class="nav-item" data-view="' + v + '" aria-current="' + (!gSearch() && (ui.view === v || (v === 'notes' && paperView(ui.view)) || (v === 'journal' && ui.view === 'jlink'))) + '"><span class="' + VIEWS[v].cls + '">' + VIEWS[v].icon + '</span><span class="label">' + VIEWS[v].title + '</span>' +
        (c !== '' && c ? '<span class="count' + ((v === 'myday' || v === 'all') && overdue ? ' hot' : '') + '">' + c + '</span>' : '') +
        (pin ? '<span class="nav-pin' + (pin === 'on' ? ' on' : '') + '" role="button" tabindex="-1" data-pin="' + v + '" title="' + (pin === 'on' ? 'Put back under More' : 'Pin to the top of the sidebar') + '" aria-label="' + (pin === 'on' ? 'Unpin ' : 'Pin ') + VIEWS[v].title + '">' + I.pin + '</span>' : '') + '</button>';
    };
    ['myday', 'calendar', 'all', 'notes', 'journal'].forEach(v => h += navBtn(v));
    // Pages under More, in groups; any of them can be pinned up here with the core pages
    const avail = [].concat(PAY_ON ? ['payments'] : [], SP_ON ? ['spend'] : [], TX_ON ? ['texts'] : [], INS_ON ? ['insure'] : [], IV_ON ? ['invest'] : [], WI_ON ? ['wish'] : [], koOn() ? ['korean'] : []);
    const pinned = morePinned().filter(v => avail.includes(v));
    pinned.forEach(v => h += navBtn(v, 'on'));
    const more = avail.filter(v => !pinned.includes(v));
    if (more.length) {
      const openMore = moreOpen() || (!gSearch() && more.includes(ui.view));
      h += '<button type="button" class="nav-item quiet nav-more" data-moretoggle="1" aria-expanded="' + openMore + '"><span class="ico-all">' + I.dots + '</span><span class="label">More</span><span class="more-chev">' + I.chev + '</span></button>';
      if (openMore) MORE_GROUPS.forEach(([name, vs]) => {
        const xs = moreSorted(vs.filter(v => more.includes(v)));
        if (xs.length) h += '<div class="nav-grp">' + name + '</div><div class="nav-sub" title="Drag to reorder">' + xs.map(v => navBtn(v, 'off')).join('') + '</div>';
      });
    }
    const listRow = (l) => {
      if (ui.editing && ui.editing.type === 'list' && ui.editing.id === l.id) return '<input class="nav-input" id="navEdit" value="' + esc(l.name) + '" aria-label="List name">';
      const c = S.tasks.filter(t => !t.done && !t.type && t.listId === l.id).length;
      return '<div class="nav-item" role="button" tabindex="0" data-view="list:' + l.id + '" aria-current="' + (!ui.search && ui.view === 'list:' + l.id) + '">' +
        '<span class="dot" style="background:' + l.color + '"></span>' +
        '<span class="label">' + esc(l.name) + '</span>' + (c ? '<span class="count">' + c + '</span>' : '') +
        (l.system ? '' : '<button type="button" class="dots" data-menu="list:' + l.id + '" aria-label="List options">' + I.dots + '</button>') + '</div>';
    };
    const extra = S.lists.filter(l => !l.system);
    const addingList = ui.editing && ui.editing.type === 'newlist';
    if (extra.length || addingList) {
      h += '<div class="nav-sep"></div><div class="group-head"><span class="glabel">Lists</span></div>';
      S.lists.forEach(l => h += listRow(l));
      if (addingList) h += '<input class="nav-input" id="navEdit" placeholder="List name" aria-label="New list name">';
    }
    h += '</nav>'; // New list, Completed and Recently deleted are at the top of All tasks
    if (newsShown()) h = h.replace('<nav class="nav">', '<nav class="nav has-news">') + '<section class="news" id="newsBox" aria-label="Sidebar boxes">' + newsHtml() + '</section>';
    h += '<div class="side-foot"><div id="syncLine" class="syncline">' + syncLineHtml() + '</div><div class="row"><button type="button" class="chipbtn" id="settingsBtn" data-menu="settings:">Settings</button><button type="button" class="chipbtn" id="copyBackup" title="Save a backup file now">Back up</button></div></div>';
    $('#sideBody').innerHTML = h;
    updateBadge();
    const ne = $('#navEdit'); if (ne) { ne.focus(); ne.select(); }
  }

  /* ---------- main ---------- */
  function eventRow(t, opts = {}) {
    const occ = opts.occ || t.due, meta = [], L = spanLen(t);
    if (occ && L) meta.push('<span>' + I.cal + esc(D.dueLabel(t.due)) + ' \u2192 ' + esc(D.dueLabel(t.end)) + ' (' + (L + 1) + ' days)</span>');
    else if (occ) meta.push('<span class="' + (occ === todayISO() ? 'today' : '') + '">' + I.cal + esc(D.dueLabel(occ)) + (t.time ? ' ' + D.fmtTime(t.time) : '') + '</span>');
    if (t.outlook) meta.push('<span>' + (t.until ? 'until ' + esc(D.fmtTime(t.until.slice(0, 5))) + esc(t.until.slice(5)) + ' \u00b7 ' : '') + 'Outlook' + (t.free ? ' \u00b7 free' : '') + '</span>' + (t.loc ? '<span>' + esc(t.loc) + '</span>' : ''));
    else if (t.holiday) meta.push('<span>' + HOL_COUNTRIES[t.country || 'ae'] + ' public holiday' + (t.expected ? ' \u00b7 expected, may shift with the moon sighting' : '') + '</span>');
    if (t.recur) meta.push('<span>' + I.repeat + esc(D.recurText(t.recur)) + '</span>');
    if (t.reminder) meta.push('<span>' + I.bell + esc(D.reminderLabel(t.reminder)) + '</span>');
    if (t.notes) meta.push('<span>' + I.note + 'Note</span>');
    if (evOff(t, occ)) meta.unshift('<span class="evoff-tag">Canceled</span>');
    const mdBtn = inMyDayView() && occ === todayISO();
    if (t.holiday) return '<div class="task event holiday"><span class="evicon" style="color:' + eventColor(t) + '">' + I.star + '</span><div class="tbody" data-dayopen="' + (opts.occ || t.due) + '" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + '</div><div class="tmeta">' + meta.join('') + '</div></div>' + (mdBtn ? hideBtn(t, 'data-mdtog="' + esc(hidKey(t)) + '" data-mdon') : '') + '</div>';
    return '<div class="task event' + (ui.selected === t.id ? ' sel' : '') + (evOff(t, occ) ? ' evoff' : '') + '" data-id="' + t.id + '"' + (occ ? ' data-occ="' + occ + '"' : '') + ' draggable="false">' +
      '<span class="evicon" title="Event" style="color:' + eventColor(t) + '">' + I.star + '</span>' +
      '<div class="tbody" data-act="open" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + (ageLabel(t, occ) ? ' <span class="age">' + esc(ageLabel(t, occ)) + '</span>' : '') + '</div><div class="tmeta">' + meta.join('') + '</div></div>' +
      (mdBtn ? hideBtn(t, 'data-act') : '') + '<button type="button" class="iconbtn morebtn" data-act="more" aria-label="More actions">' + I.dots + '</button></div>';
  }
  function noteRow(t) {
    return '<div class="task note" data-id="' + t.id + '" draggable="false"><span class="evicon" style="color:' + tc('note') + '">' + (isMeet(t) ? I.meet : I.note) + '</span>' +
      '<div class="tbody" data-jopen="' + t.due + '" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + '</div><div class="tmeta"><span>' + (isMeet(t) ? 'Meeting' : 'Journal') + ' \u00b7 ' + esc(D.dueLabel(t.due)) + '</span></div></div></div>';
  }
  function spanPills(spans) {
    if (!spans || !spans.length) return '';
    return '<div class="spanline">' + spans.map(sp => '<button type="button" class="spanpill" ' + (sp.t.holiday ? 'data-dayopen="' + sp.s + '"' : 'data-open="' + sp.t.id + '"') + ' style="--c:' + eventColor(sp.t) + '" title="' + esc(unbr(sp.t.title)) + ', ' + esc(D.dueLabel(sp.s)) + ' to ' + esc(D.dueLabel(sp.e)) + '">' + esc(unbr(sp.t.title)) + '<span>until ' + esc(D.dueLabel(sp.e)) + '</span></button>' + (inMyDayView() ? '<button type="button" class="pillhide" data-mdtog="' + esc(hidKey(sp.t)) + '" data-mdon="mdhide" aria-label="Hide ' + esc(unbr(sp.t.title)) + ' from My Day for today" title="Hide from My Day for today">' + I.eyeoff + '</button>' : '')).join('') + '</div>';
  }
  function taskRow(t, opts = {}) {
    if (isNote(t)) return noteRow(t);
    if (isEvent(t)) return eventRow(t, opts);
    const l = listById(t.listId);
    const meta = [];
    if (t.due) {
      const cls = isLate(t) ? 'over' : t.due === todayISO() ? 'today' : '';
      meta.push('<span class="' + cls + '">' + I.cal + esc(D.dueLabel(t.due)) + (t.time ? ' ' + D.fmtTime(t.time) : '') + '</span>');
    }
    if (t.recur) meta.push('<span>' + I.repeat + esc(D.recurText(t.recur)) + '</span>');
    if (notStarted(t) && !t.done) meta.push('<span class="later-lbl">' + I.up + 'Starts ' + esc(D.dueLabel(t.start)) + '</span>');
    if (isWaiting(t)) meta.push(waitChip(t));
    if (t.reminder && !t.done && !t.expFor && !(isWaiting(t) && nudgeRem(t))) meta.push('<span>' + I.bell + esc(D.reminderLabel(t.reminder)) + '</span>');
    if (t.myDay === todayISO() && ui.view !== 'myday') meta.push('<span class="myday">' + I.sun + 'My Day</span>');
    if (t.steps.length) meta.push('<button type="button" class="stepfold' + (t.fold ? '' : ' open') + '" data-stepfold="' + t.id + '" title="' + (t.fold ? 'Show steps' : 'Hide steps') + '">' + I.steps + t.steps.filter(s => s.done).length + ' of ' + t.steps.length + I.chev + '</button>');
    if ((t.attachments || []).length) meta.push('<span>' + I.clip + t.attachments.length + '</span>');
    if (t.expFor) { const src = taskById(t.expFor); if (src && isPaper(src)) meta.push('<span class="jfrom" data-expdoc="' + src.id + '" title="Open ' + esc(noteTitle(src)) + '">' + I.idcard + (isDoc(src) ? 'Document' : 'Note') + '</span>'); }
    if (t.jFrom) { const src = taskById(t.jFrom); if (src && isNote(src)) meta.push('<span class="jfrom" data-jopen="' + src.due + '" title="Open in the journal">' + I.journal + 'Journal</span>'); else if (src && isPage(src)) meta.push('<span class="jfrom" data-jlink="' + esc(src.title) + '" title="Open the page">' + I.journal + esc(src.title) + '</span>'); }
    if (t.notes) meta.push('<span>' + I.note + 'Note</span>');
    if (opts.showList && l && S.lists.length > 1) meta.push('<span><span class="dot" style="background:' + l.color + ';margin:0;width:8px;height:8px"></span>' + esc(l.name) + '</span>');
    const skipBtns = (nudgeDue(t) ? '<button type="button" class="skipbtn" data-act="followed" title="You chased them: Tally nudges you again ' + ((t.waiting.every || 3) === 1 ? 'tomorrow' : 'in ' + (t.waiting.every || 3) + ' days') + '">Followed up</button>' : '') +
      (!t.done && t.recur && t.due && t.due < todayISO() ? '<button type="button" class="skipbtn" data-act="skip" title="Didn\u2019t do it? Skip to the next one (' + esc(D.dueLabel(D.nextOccurrence(t.due, t.recur))) + ')">Skip</button>' : ''); // on the phone they sit under the task, so the title keeps its width
    return '<div class="task' + (t.done ? ' done' : '') + (ui.selected === t.id ? ' sel' : '') + (ui.multi.has(t.id) ? ' msel' : '') + (notStarted(t) && !t.done ? ' later' : '') + '" data-id="' + t.id + '" draggable="' + !t.done + '">' +
      '<button type="button" class="check" data-act="toggle" aria-label="' + (t.done ? 'Mark not done' : 'Complete') + ': ' + esc(unbr(t.title)) + '">' + I.check + '</button>' +
      '<div class="tbody" data-act="open" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + '</div>' + (meta.length ? '<div class="tmeta">' + meta.join('') + '</div>' : '') + (!t.done && t.steps.length && !t.fold ? '<div class="isteps">' + t.steps.map(st => '<div class="istep' + (st.done ? ' done' : '') + '"><button type="button" class="check small" data-stepdone="' + t.id + ':' + st.id + '" aria-label="' + (st.done ? 'Mark not done' : 'Complete') + ': ' + esc(unbr(st.title)) + '">' + I.check + '</button><span>' + linkify(st.title) + '</span></div>').join('') + '</div>' : '') + (isPhone() && skipBtns ? '<div class="tbtns">' + skipBtns + '</div>' : '') + '</div>' +
      (isPhone() ? '' : skipBtns) +
      (t.done ? '' : inMyDayView() ? (hidToday(t) ? '<button type="button" class="iconbtn sunbtn" data-act="mdshow" aria-label="Bring back to My Day" title="Bring back to My Day">' + I.sun + '</button>' : '<button type="button" class="iconbtn sunbtn" data-act="mdhide" aria-label="Hide from My Day for today" title="Hide from My Day for today (back tomorrow if still due)">' + I.eyeoff + '</button>') : '<button type="button" class="iconbtn sunbtn' + (t.myDay === todayISO() ? ' on' : '') + '" data-act="myday" aria-label="' + (t.myDay === todayISO() ? 'Remove from My Day' : 'Add to My Day') + '" title="' + (t.myDay === todayISO() ? 'Remove from My Day' : 'Add to My Day') + '">' + I.sun + '</button>') +
      '<button type="button" class="iconbtn morebtn" data-act="more" aria-label="More actions" title="More actions (or right-click)">' + I.dots + '</button></div>';
  }
  function section(title, tasks, opts = {}) {
    if (!tasks.length && !opts.keep && !(opts.spans && opts.spans.length)) return '';
    const key = opts.key;
    const collapsible = !!key;
    const shown = !collapsible || (ui.showDone[key] ?? !!opts.open);
    const head = collapsible
      ? '<div class="section-head"><button type="button" data-done-toggle="' + key + '" aria-expanded="' + !!shown + '">' + I.chev + esc(title) + ' <span class="n">' + tasks.length + '</span></button></div>'
      : '<div class="section-head' + (opts.overdue ? ' overdue' : '') + '">' + esc(title) + ' <span class="n">' + (tasks.length + ((opts.spans || []).length)) + '</span>' + (opts.action || '') + '</div>';
    if (opts.spans && opts.spans.length && !tasks.length) return '<div class="section">' + head + spanPills(opts.spans) + '</div>';
    return '<div class="section">' + head + (opts.spans ? spanPills(opts.spans) : '') + (shown ? '<div class="tasks"' + (opts.reorder ? ' data-reorder="1"' : '') + (opts.sectionId !== undefined ? ' data-section="' + esc(opts.sectionId) + '"' : '') + '>' + tasks.map(t => taskRow(t, isEvent(t) && opts.day ? Object.assign({}, opts, { occ: opts.day }) : opts)).join('') + '</div>' : '') + '</div>';
  }
  function headingSection(sc, tasks, reorder) {
    const head = ui.hEdit === sc.id
      ? '<input class="nav-input" id="hEdit" value="' + esc(sc.name) + '" data-hid="' + sc.id + '" aria-label="Heading name">'
      : '<div class="section-head heading" data-hdrop="' + sc.id + '">' + esc(sc.name) + ' <span class="n">' + tasks.length + '</span><span class="hbtns"><button type="button" class="iconbtn" data-hrename="' + sc.id + '" aria-label="Rename heading" title="Rename">' + I.edit + '</button><button type="button" class="iconbtn" data-hdel="' + sc.id + '" aria-label="Remove heading" title="Remove heading (tasks stay)">' + I.x + '</button></span></div>';
    return '<div class="section">' + head + '<div class="tasks' + (tasks.length ? '' : ' dropzone') + '"' + (reorder ? ' data-reorder="1"' : '') + ' data-section="' + sc.id + '"' + (tasks.length ? '' : ' data-hdrop="' + sc.id + '"') + '>' +
      (tasks.length ? tasks.map(t => taskRow(t)).join('') : '<div class="drophint">Drag tasks here</div>') + '</div></div>';
  }
  function repRow(t, c, skipped) {
    const l = listById(t.listId);
    if (skipped) return '<div class="task done rep skiprow"><span class="check skipcheck">' + I.right + '</span><div class="tbody" data-open="' + t.id + '" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + '</div><div class="tmeta"><span class="skiplbl">Skipped</span><span>' + (c.due ? 'was due ' + esc(D.dueLabel(c.due)) : '') + '</span></div></div></div>';
    return '<div class="task done rep"><span class="check donecheck">' + I.check + '</span><div class="tbody" data-open="' + t.id + '" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + '</div><div class="tmeta"><span>' + I.repeat + 'Repeating' + (c.due ? ', was due ' + esc(D.dueLabel(c.due)) : '') + '</span>' + (l ? '<span><span class="dot" style="background:' + l.color + ';margin:0;width:8px;height:8px"></span>' + esc(l.name) + '</span>' : '') + '</div></div></div>';
  }
  function empty(title, body) { return '<div class="empty"><strong>' + esc(title) + '</strong>' + esc(body) + '</div>'; }

  function renderMain() {
    // don't redraw the journal under your fingers while you type in it
    if ((ui.view === 'journal' || ui.view === 'jlink') && !ui.search && document.activeElement && document.activeElement.matches && document.activeElement.matches('#content .ol-in')) return;
    checkPlainFresh(); syncJournalTicks();
    const v = ui.view, T = todayISO();
    let title, sub = '', html = '', actions = '';
    const o = open();
    if (gSearch()) {
      const q = ui.search.toLowerCase();
      const tq = q.replace(/^@/, '');
      const hit = t => !isPaper(t) && !isMsg(t) && t.type !== 'msgold' && t.type !== 'vault' && t.type !== 'page' && !isPay(t) && t.type !== 'paycfg' && !isKo(t) && t.type !== 'kocfg' && !isSpend(t) && t.type !== 'spendcfg' && t.type !== 'invacct' && t.type !== 'sidecfg' && t.type !== 'appcfg' && taskInScope(t) && (attHit(t, q) || tagsOf(t).some(g => g.includes(tq)) || (q[0] !== '@' && (t.title.toLowerCase().includes(q)) ) || (t.notes || '').toLowerCase().includes(q) || t.steps.some(x => x.title.toLowerCase().includes(q)));
      const found = sortTasks(S.tasks.filter(t => !t.done && hit(t)));
      const doneFound = S.tasks.filter(t => t.done && hit(t)).sort((a, b) => b.doneAt - a.doneAt);
      title = 'Search'; sub = '\u201c' + ui.search + '\u201d';
      const pHit = S.tasks.filter(n => isPage(n) && (n.title + '\n' + n.notes).toLowerCase().includes(q));
      const nHit = S.tasks.filter(n => isPaper(n) && paperText(n).includes(q)).sort((a, b) => (b.editedAt || 0) - (a.editedAt || 0));
      html = section('Open', found, { showList: true }) + (pHit.length ? '<div class="section"><div class="section-head">Pages <span class="n">' + pHit.length + '</span></div><div class="tasks">' + pHit.map(pageRow).join('') + '</div></div>' : '') + (nHit.length ? '<div class="section"><div class="section-head">Notes and documents <span class="n">' + nHit.length + '</span></div><div class="tasks">' + nHit.map(noteRowForSearch).join('') + '</div></div>' : '') + section('Completed', doneFound, { key: 'searchdone', showList: true });
      if (!found.length && !doneFound.length && !nHit.length && !pHit.length) html = empty('No matches', 'Nothing has \u201c' + ui.search + '\u201d in its title, steps or notes.');
    } else if (v === 'myday') {
      title = 'My Day';
      const d = new Date(); sub = D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate();
      const od = o.filter(t => !notStarted(t) && !hidToday(t)), hid = sortTasks(o.filter(hidToday));
      const over = sortTasks(od.filter(isLate));
      const today = sortTasks(od.filter(t => t.due === T));
      const added = sortTasks(od.filter(t => (t.myDay === T || t.start === T) && !(t.due && t.due <= T)));
      const di = dayItems(T); // a canceled date of a repeating event stays off My Day (it still shows crossed out on the Calendar)
      di.singles = di.singles.filter(ev => !evOff(ev, T)); di.spans = di.spans.filter(sp => !evOff(sp.t, sp.s));
      const hidEv = di.singles.filter(hidToday).concat(di.spans.filter(sp => hidToday(sp.t)).map(sp => sp.t));
      di.singles = di.singles.filter(ev => !hidToday(ev)); di.spans = di.spans.filter(sp => !hidToday(sp.t));
      html = msgSections('people') + section('Follow up', sortTasks(o.filter(t => nudgeDue(t) && !hidToday(t))), { showList: true }) + section('Today\u2019s events', di.singles, { day: T, spans: di.spans }) + section('Overdue', over, { overdue: true, showList: true, action: '<button type="button" class="sect-act" data-resched="1">Move all to today</button>' }) + section('Due today', today, { showList: true }) + section('Added to My Day or starting today', added, { showList: true });
      const in3 = D.toISO(D.addDays(new Date(), 3));
      const sugg = sortTasks(od.filter(t => t.due && t.due > T && t.due <= in3 && t.myDay !== T && t.start !== T));
      html += section('Suggestions: due in the next 3 days', sugg, { key: 'sugg', open: true, showList: true });
      html += section('Hidden for today', hidEv.concat(hid), { key: 'mdhid', showList: true, day: T });
      html += insMyDay() + msgSections('biz');
      // Completed tasks leave My Day right away (they're still under All tasks > Completed)
      if (!over.length && !today.length && !added.length && !S.tasks.some(t => isMsg(t) && t.person)) html = empty('Nothing planned for today', 'Tap the sun on any task to add it here, or type "today" in the box above.') + html;
    } else if (v === 'upcoming') {
      title = 'Upcoming'; sub = 'Next two weeks';
      const over = sortTasks(o.filter(isLate));
      html += section('Overdue', over, { overdue: true, showList: true, action: '<button type="button" class="sect-act" data-resched="1">Move all to today</button>' });
      for (let i = 0; i < 14; i++) {
        const iso = D.toISO(D.addDays(new Date(), i));
        const di = dayItems(iso);
        const ts = di.singles.concat(sortTasks(o.filter(t => t.due === iso)));
        const d = D.fromISO(iso);
        const lbl = (i === 0 ? 'Today · ' : i === 1 ? 'Tomorrow · ' : '') + D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate();
        html += section(lbl, ts, { showList: true, day: iso, spans: di.spans.filter(sp => sp.s === iso || i === 0) });
      }
      const end = D.toISO(D.addDays(new Date(), 13));
      html += section('Later', sortTasks(o.filter(t => t.due && t.due > end)), { showList: true });
      if (!html) html = empty('No dates yet', 'Tasks with a due date show up here.');
    } else if (v === 'all') {
      title = 'All tasks'; { const nl = o.filter(isLater).length; sub = (o.length - nl) + ' open' + (nl ? ' · ' + nl + ' later' : ''); }
      const multi = S.lists.length > 1;
      const iso = n => D.toISO(D.addDays(new Date(), n));
      const T1 = iso(1), T7 = iso(7);
      const byOrder = (a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt);
      const opt = { showList: multi };
      const them = o.filter(onThem).sort((a, b) => (a.waiting.since || '').localeCompare(b.waiting.since || '')), oo = o.filter(t => !onThem(t));
      html = section('Overdue', sortTasks(oo.filter(isLate)), Object.assign({ overdue: true, action: '<button type="button" class="sect-act" data-resched="1">Move all to today</button>' }, opt)) +
        section('Today', dayItems(T).singles.concat(sortTasks(oo.filter(t => t.due === T))), Object.assign({ day: T, spans: dayItems(T).spans }, opt)) +
        section('Tomorrow', dayItems(T1).singles.concat(sortTasks(oo.filter(t => t.due === T1))), Object.assign({ day: T1, spans: dayItems(T1).spans.filter(sp => sp.s === T1) }, opt)) +
        section('Waiting on others', oo.filter(isWaiting).sort((a, b) => (a.waiting.nudge || '').localeCompare(b.waiting.nudge || '')), opt) +
        section('No date', oo.filter(t => !t.due && !isWaiting(t)).sort(byOrder), opt) +
        section('Next 7 days', sortTasks(oo.filter(t => t.due > T1 && t.due <= T7)), opt) +
        section('Later', sortTasks(oo.filter(t => t.due > T7)), opt) +
        section('On them: no follow-up needed', them, Object.assign({ key: 'onthem' }, opt));
      if (!html) html = empty('All clear', 'Nothing to do. Type a task in the box above to add one.');
      const nTrash = viewCount('trash');
      actions = isPhone() ? '' : '<button type="button" class="chipbtn" data-newlistmain="1">' + I.plus + 'New list</button><button type="button" class="chipbtn" data-view="done">' + I.done + 'Completed</button><button type="button" class="chipbtn" data-view="trash">' + I.trash + 'Recently deleted' + (nTrash ? ' (' + nTrash + ')' : '') + '</button>';
      const weekAgo = Date.now() - 7 * 86400000;
      html += section('Completed in the last 7 days', S.tasks.filter(t => t.done && taskInScope(t) && t.doneAt > weekAgo).sort((a, b) => b.doneAt - a.doneAt), { key: 'log', showList: multi });
    } else if (v === 'calendar') {
      title = 'Calendar'; html = renderCalendar();
    } else if (v === 'done') {
      title = 'Completed';
      const entries = [];
      S.tasks.forEach(t => {
        if (!taskInScope(t)) return;
        if (t.done && t.doneAt) entries.push({ t, at: t.doneAt });
        (t.completions || []).forEach(c => entries.push({ t, at: c.at, rep: c }));
        (t.skips || []).forEach(c => entries.push({ t, at: c.at, rep: c, skipped: true }));
      });
      entries.sort((a, b) => b.at - a.at);
      const nSkip = entries.filter(e => e.skipped).length;
      sub = (entries.length - nSkip) + ' completed' + (nSkip ? ', ' + nSkip + ' skipped' : '');
      const lim = ui.doneLimit || 200, byDay = new Map();
      entries.slice(0, lim).forEach(e => { const k = D.toISO(new Date(e.at)); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); });
      byDay.forEach((es, k) => {
        const lbl = D.dueLabel(k) + (['Today', 'Yesterday'].includes(D.dueLabel(k)) ? '' : '');
        html += '<div class="section"><div class="section-head">' + esc(lbl) + ' <span class="n">' + es.length + '</span></div><div class="tasks">' +
          es.map(e => e.rep ? repRow(e.t, e.rep, e.skipped) : taskRow(e.t, { showList: true })).join('') + '</div></div>';
      });
      if (entries.length > lim) html += '<div class="more-wrap"><button type="button" class="chipbtn" data-more-done="1">Show older</button></div>';
      if (!entries.length) html = empty('Nothing completed yet', 'Tasks you finish show up here, newest first. Click a checkmark to bring a task back.');
    } else if (v === 'notes' || v === 'notes-archive') {
      ({ title, sub, html, actions } = renderNotes(v === 'notes-archive'));
    } else if (v === 'docs') {
      ({ title, sub, html, actions } = renderDocs());
    } else if (v === 'journal') {
      ({ title, sub, html, actions } = renderJournal());
    } else if (v === 'payments') {
      if (!PAY_ON) { ui.view = 'myday'; return renderMain(); }
      ({ title, sub, html, actions } = renderPayments());
    } else if (v === 'spend') {
      if (!SP_ON) { ui.view = 'myday'; return renderMain(); }
      ({ title, sub, html, actions } = renderSpend());
    } else if (v === 'insure') {
      if (!INS_ON) { ui.view = 'myday'; return renderMain(); }
      ({ title, sub, html, actions } = renderInsurance());
    } else if (v === 'invest') {
      if (!IV_ON) { ui.view = 'myday'; return renderMain(); }
      ({ title, sub, html, actions } = renderInvest());
    } else if (v === 'wish') {
      if (!WI_ON) { ui.view = 'myday'; return renderMain(); }
      ({ title, sub, html, actions } = renderWish());
    } else if (v === 'texts') {
      if (!TX_ON) { ui.view = 'myday'; return renderMain(); }
      ({ title, sub, html, actions } = renderTexts());
    } else if (v === 'korean') {
      if (!koOn()) { ui.view = 'myday'; return renderMain(); }
      ({ title, sub, html, actions } = renderKorean());
    } else if (v === 'jlink') {
      ({ title, sub, html, actions } = renderLinkPage(ui.jlink || ''));
    } else if (v === 'trash') {
      title = 'Recently deleted'; sub = 'Removed for good after ' + TRASH_DAYS + ' days';
      const tl = S.trash.lists.slice().sort((a, b) => b.deletedAt - a.deletedAt);
      const tt = S.trash.tasks.filter(t => !(t.deletedWithList && tl.some(l => l.id === t.deletedWithList))).sort((a, b) => b.deletedAt - a.deletedAt);
      const listName = id => (listById(id) || S.trash.lists.find(l => l.id === id) || { name: 'Inbox' }).name;
      if (tl.length) html += '<div class="section"><div class="section-head">Lists <span class="n">' + tl.length + '</span></div><div class="tasks">' + tl.map(l => {
        const n = S.trash.tasks.filter(t => t.deletedWithList === l.id).length;
        return '<div class="task trow"><span class="dot" style="background:' + l.color + ';margin-top:5px"></span><div class="tbody static"><div class="ttitle">' + esc(l.name) + '</div><div class="tmeta"><span>List with ' + n + ' task' + (n === 1 ? '' : 's') + '</span><span>Deleted ' + ago(l.deletedAt) + '</span><span>' + daysLeft(l.deletedAt) + ' days left</span></div></div>' +
          '<button type="button" class="chipbtn" data-restore-list="' + l.id + '">' + I.restore + 'Restore</button><button type="button" class="danger-btn" data-forever-list="' + l.id + '">Delete forever</button></div>';
      }).join('') + '</div></div>';
      if (tt.length) html += '<div class="section"><div class="section-head">Tasks <span class="n">' + tt.length + '</span></div><div class="tasks">' + tt.map(t =>
        '<div class="task trow"><span class="check ghostcheck"></span><div class="tbody static"><div class="ttitle">' + esc(isKo(t) ? t.title : isPay(t) ? 'Payment' + (payOf(t) ? ': ' + payOf(t).payee + ', ' + money(payOf(t).amount) : ' (locked)') : isPaper(t) ? noteTitle(t) : unbr(t.title)) + '</div><div class="tmeta"><span>' + (isKo(t) ? 'Korean card' : isPay(t) ? 'Payments' : isPaper(t) ? (isDoc(t) ? 'Document' : 'Note') : 'From ' + esc(listName(t.listId))) + '</span><span>Deleted ' + ago(t.deletedAt) + '</span><span>' + daysLeft(t.deletedAt) + ' days left</span></div></div>' +
        '<button type="button" class="chipbtn" data-restore-task="' + t.id + '">' + I.restore + 'Restore</button><button type="button" class="danger-btn" data-forever-task="' + t.id + '">Delete forever</button></div>').join('') + '</div></div>';
      if (!tl.length && !tt.length) html = empty('Nothing here', 'Deleted tasks and lists wait here for ' + TRASH_DAYS + ' days, in case you change your mind.');
      else actions = '<button type="button" class="chipbtn" data-empty-trash="1">Empty now</button>';
    } else if (v.startsWith('tag:')) {
      const g = v.slice(4);
      title = '@' + g; sub = 'Tag';
      const ts = sortTasks(o.filter(t => tagsOf(t).includes(g)));
      html = section('Open', ts, { showList: true });
      html += section('Completed', S.tasks.filter(t => t.done && taskInScope(t) && tagsOf(t).includes(g)).sort((a, b) => b.doneAt - a.doneAt), { key: 'tagdone', showList: true });
      if (!ts.length) html = empty('No open tasks with @' + g, 'Add @' + g + ' when you type a task, or in a task’s Tags box.') + html;
    } else if (v.startsWith('list:')) {
      const l = listById(v.slice(5));
      if (!l) { ui.view = 'myday'; return renderMain(); }
      title = l.name; const g = groupById(l.groupId); sub = g ? g.name : '';
      const ts = o.filter(t => t.listId === l.id);
      const sort = l.sort || 'default', secs = l.sections || [];
      const byOrder = (a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt);
      const sorter = a => sort === 'due' ? sortTasks(a) : sort === 'alpha' ? a.sort((x, y) => x.title.localeCompare(y.title)) : sort === 'created' ? a.sort((x, y) => y.createdAt - x.createdAt) : sortTasks(a.filter(t => t.due)).concat(a.filter(t => !t.due).sort(byOrder));
      if (!secs.length) {
        if (sort === 'default') {
          const withDate = sortTasks(ts.filter(t => t.due)), noDate = ts.filter(t => !t.due).sort(byOrder);
          html = section('Scheduled', withDate) + section(withDate.length ? 'No date (drag to reorder)' : 'Tasks (drag to reorder)', noDate, { reorder: true });
        } else html = section('Tasks', sorter(ts));
        if (!ts.length) html = empty('This list is empty', 'Type a task above. It will land here.');
      } else {
        const loose = ts.filter(t => !t.sectionId || !secs.some(x => x.id === t.sectionId));
        if (loose.length) html += section('No heading', sorter(loose), { reorder: sort === 'default', sectionId: '' });
        secs.forEach(sc => html += headingSection(sc, sorter(ts.filter(t => t.sectionId === sc.id)), sort === 'default'));
      }
      if (ui.hEdit === 'new') html += '<div class="section"><input class="nav-input" id="hEdit" placeholder="Heading name, e.g. Before the trip" aria-label="New heading name"></div>';
      actions = '<label class="sortpick"><span>Sort</span><select class="ctl" id="listSort" aria-label="Sort this list">' + [['default', 'My order'], ['due', 'Due date'], ['alpha', 'Name'], ['created', 'Newest first']].map(([k, n]) => '<option value="' + k + '"' + (sort === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' +
        '<button type="button" class="chipbtn" data-hadd="1">' + I.plus + 'Add heading</button>';
      const done = S.tasks.filter(t => t.done && t.listId === l.id).sort((a, b) => b.doneAt - a.doneAt);
      html += section('Completed', done, { key: l.id });
    }
    $('#viewTitle').textContent = title;
    $('#viewSub').textContent = sub;
    $('#viewActions').innerHTML = actions;
    const he = $('#hEdit'); if (he) { he.focus(); he.select(); }
    document.title = title + ' · Tally';
    const ae = document.activeElement, keepId = ae && ae.id && ae.matches && ae.matches('#content input, #content textarea, #content select') ? ae.id : null;
    let caret = null; try { caret = keepId && ae.selectionStart != null ? [ae.selectionStart, ae.selectionEnd] : null; } catch (e) { }
    $('#content').innerHTML = html;
    if (keepId) { const n = document.getElementById(keepId); if (n) { n.focus({ preventScroll: true }); if (caret) try { n.setSelectionRange(caret[0], caret[1]); } catch (e) { } } }
    if (v === 'invest' && !gSearch() && IV_ON) requestAnimationFrame(ivDraw);
    $('#search').placeholder = MOD_VIEWS.includes(v) ? 'Search ' + VIEWS[v].title : 'Search';
    $('#content').classList.toggle('calview', v === 'calendar' && !gSearch());
    const onNotes = (paperView(v) || v === 'journal' || v === 'jlink') && !gSearch(); if (v !== 'docs') ui.docSel = null;
    document.body.classList.toggle('onpay', v === 'payments' && !gSearch());
    document.body.classList.toggle('ononi', v === 'wish' && !gSearch());
    const onKo = v === 'korean' && !gSearch(); document.body.classList.toggle('onko', onKo); document.body.classList.toggle('koreview', onKo && !!(ui.ko && ui.ko.q));
    const onSp = (SP_ON && v === 'spend' || TX_ON && v === 'texts' || INS_ON && v === 'insure' || IV_ON && v === 'invest') && !gSearch(); document.body.classList.toggle('onspend', onSp);
    if ((KO_ON || SP_ON) && !ui.qaEvent) { $('#qa').placeholder = onSp ? (isPhone() ? 'Add spending: 45 lunch' : 'Add spending: 45 lunch, 120 carrefour card, +500 gift') : onKo ? (isPhone() ? 'Add a Korean card' : 'Add a card: 어차피 = anyway | the line you heard #show') : (isPhone() ? 'Add a task' : 'Add a task, e.g. dentist fri 3pm'); updatePreview(); }
    $('#content').classList.toggle('notesview', onNotes); document.body.classList.toggle('onnotes', onNotes);
    if (onNotes) { masonry(); hydrate($('#content')); requestAnimationFrame(() => { if (paperView(ui.view) && !ui.search) { masonry(); } }); }
  }

  function renderCalendar() {
    const base = ui.calMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    ui.calMonth = base;
    const y = base.getFullYear(), m = base.getMonth();
    const first = new Date(y, m, 1);
    const WS = S.settings.weekStart === 1 ? 1 : 0, lead = (first.getDay() - WS + 7) % 7; // first day of the week (0 = Sunday)
    const start = D.addDays(first, -lead);
    const WEEKS = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7); // 4-6 rows, only what the month needs
    const startISO = D.toISO(start), endISO = D.toISO(D.addDays(start, WEEKS * 7 - 1)), T = todayISO();
    const byDay = {}, spans = [];
    const add = (iso, item) => { (byDay[iso] = byDay[iso] || []).push(item); };
    const hide = S.settings.calHide || {};
    for (const ev of events()) { if (extHidden(ev, hide)) continue; spansIn(ev, startISO, endISO).forEach(sp => { if (spanLen(ev)) { if (!hide.multi || ev.holiday) spans.push(sp); } else if (sp.s >= startISO) add(sp.s, { t: ev, kind: 'event' }); }); }
    for (const t of open()) {
      if (!t.due) continue;
      if (t.due >= startISO && t.due <= endISO) add(t.due, { t, kind: 'task' });
    }
    for (const t of S.tasks) {
      if (t.type || !t.done || !t.due || t.recur || !taskInScope(t)) continue;
      const dd = doneDay(t); if (dd < startISO || dd > endISO) continue; // a finished task shows on the day you finished it
      add(dd, { t, kind: 'task' });
      if (t.recur) { let d = t.due, n = 0; while (n++ < 80) { d = D.nextOccurrence(d, t.recur); if (d > endISO) break; if (d >= startISO) add(d, { t, kind: 'task', ghost: true }); } }
    }
    S.tasks.forEach(t => { if (t.expires && isPaper(t) && !expTask(t) && t.expires >= startISO && t.expires <= endISO) add(t.expires, { t, kind: 'expiry' }); });
    if (!hide.note) S.tasks.forEach(t => { if (isNote(t) && t.due >= startISO && t.due <= endISO) add(t.due, { t, kind: 'note' }); });
    S.tasks.forEach(t => { if (!t.type && taskInScope(t)) (t.skips || []).forEach(sk => { if (sk.due >= startISO && sk.due <= endISO) add(sk.due, { t, kind: 'skip' }); }); });
    const holDays = new Set();
    if (!hide.hol) holidayEvents().forEach(hv => { let d = hv.due; const e = hv.end || hv.due; while (d <= e) { holDays.add(d); d = D.toISO(D.addDays(D.fromISO(d), 1)); } });
    if (isPhone()) return phoneCalendar({ y, m, start, WEEKS, byDay, spans, holDays, T, WS });
    const MAXLANES = 6; // multi-day bars stacked per week before the rest fold into “+N more”
    const lg = (key, color, label, cls) => '<button type="button" class="lg' + (hide[key] ? ' off' : '') + '" data-legend="' + key + '" aria-pressed="' + !hide[key] + '" title="' + (hide[key] ? 'Show ' : 'Hide ') + label.toLowerCase() + '"><i' + (cls ? ' class="' + cls + '"' : ' style="background:' + color + '"') + '></i>' + label + '</button>';
    let h = '<div class="cal-bar"><button type="button" class="cal-title" data-menu="jump:" title="Jump to a month">' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m] + ' ' + y + I.chev + '</button>' +
      '<button type="button" class="iconbtn" data-cal="-1" aria-label="Previous month">' + I.left + '</button><button type="button" class="chipbtn" data-cal="0">Today</button><button type="button" class="iconbtn" data-cal="1" aria-label="Next month">' + I.right + '</button>' +
      '<span class="cal-legend"><span class="lgs"><i style="background:' + tc('yearly') + '"></i>Yearly</span><span class="lgs"><i style="background:' + tc('event') + '"></i>Event</span>' +
      lg('multi', tc('multi'), 'Multi-day') + lg('note', '', 'Day note', 'lg-note') + (Object.values(holSettings()).some(Boolean) ? lg('hol', tc('hol'), 'Holiday') : '') + (olOn() ? lg('outlook', tc('outlook'), 'Outlook') : '') + '<span class="lgs"><i class="lt"></i>Task</span></span></div>' +
      '<div class="calwrap"><div class="cal-head">' + [0, 1, 2, 3, 4, 5, 6].map(i => '<div class="cal-dow">' + D.WD_LONG[(WS + i) % 7].slice(0, 3) + '</div>').join('') + '</div><div class="cal-weeks">';
    for (let w = 0; w < WEEKS; w++) {
      const ws = D.addDays(start, 7 * w), wsISO = D.toISO(ws), weISO = D.toISO(D.addDays(ws, 6));
      const wk = spans.filter(sp => sp.s <= weISO && sp.e >= wsISO).map(sp => ({ sp, c0: Math.max(0, D.diffDays(D.fromISO(sp.s), ws)), c1: Math.min(6, D.diffDays(D.fromISO(sp.e), ws)) }))
        .sort((a, b) => a.c0 - b.c0 || (b.c1 - b.c0) - (a.c1 - a.c0));
      const laneEnd = [], hidden = [0, 0, 0, 0, 0, 0, 0];
      wk.forEach(x => { let l = laneEnd.findIndex(e => e < x.c0); if (l < 0) { l = laneEnd.length; laneEnd.push(-1); } laneEnd[l] = x.c1; x.lane = l; if (l >= MAXLANES) for (let c = x.c0; c <= x.c1; c++) hidden[c]++; });
      const lanes = Math.min(MAXLANES, laneEnd.length);
      // each day only leaves room for the bars that actually cross it, so its own items move up into the free space
      const dayLanes = [0, 0, 0, 0, 0, 0, 0];
      wk.forEach(x => { if (x.lane < MAXLANES) for (let c = x.c0; c <= x.c1; c++) dayLanes[c] = Math.max(dayLanes[c], x.lane + 1); });
      h += '<div class="cal-week" style="--lanes:' + lanes + '"><div class="cal-bars">' + wk.filter(x => x.lane < MAXLANES).map(x =>
        '<button type="button" class="cbar' + (x.sp.s < wsISO ? ' cl' : '') + (x.sp.e > weISO ? ' cr' : '') + '" ' + (x.sp.t.holiday ? 'data-dayopen="' + x.sp.s + '"' : 'data-open="' + x.sp.t.id + '" draggable="true" data-drag="' + x.sp.t.id + '" data-from="' + x.sp.s + '"') + ' style="grid-column:' + (x.c0 + 1) + ' / ' + (x.c1 + 2) + ';grid-row:' + (x.lane + 1) + ';--c:' + eventColor(x.sp.t) + '" title="' + esc(plainLinks(x.sp.t.title)) + ': ' + esc(D.dueLabel(x.sp.s)) + ' to ' + esc(D.dueLabel(x.sp.e)) + (x.sp.t.holiday ? '' : '. Drag to move, drag the right edge to change the end date') + '">' + esc(plainLinks(x.sp.t.title)) + '<span class="brange">' + esc(shortRange(x.sp.s, x.sp.e)) + '</span>' + (!x.sp.t.holiday && x.sp.e <= weISO ? '<span class="grip" draggable="true" data-resize="' + x.sp.t.id + '" title="Drag to change the end date"></span>' : '') + '</button>').join('') + '</div>';
      for (let i = 0; i < 7; i++) {
        const d = D.addDays(ws, i), iso = D.toISO(d);
        const items = (byDay[iso] || []).sort(calOrder);
        h += '<div class="cal-day' + (d.getMonth() !== m ? ' out' : '') + (iso === T ? ' today' : '') + (ui.dayPanel === iso ? ' picked' : '') + (holDays.has(iso) ? ' hol' : '') + '" style="--dl:' + dayLanes[i] + '" data-day="' + iso + '"><span class="dnum">' + d.getDate() + '</span><div class="cal-items">' +
          (hidden[i] ? '<button type="button" class="linkbtn hint calmore" data-dayopen="' + iso + '" title="See everything on this day">+' + hidden[i] + ' more</button>' : '') +
          items.map(({ t, kind, ghost }) => {
            if (kind === 'skip') return '<button type="button" class="cchip taskchip skipped" data-open="' + t.id + '" title="' + esc(plainLinks(t.title)) + ' (skipped)"><span class="ring"></span><span class="ctext">' + esc(plainLinks(t.title)) + '</span><em>skipped</em></button>';
            if (kind === 'expiry') return '<button type="button" class="cchip expchip" data-openitem="' + t.id + '" title="' + esc(noteTitle(t)) + ' expires">' + I.idcard + '<span class="ctext">' + esc(noteTitle(t)) + ' expires</span></button>';
            if (kind === 'note' && isMeet(t)) return t.evId && items.some(x => x.kind === 'event' && x.t.id === t.evId) ? '' : '<button type="button" class="cchip notechip meetchip" data-dayopen="' + iso + '" title="Meeting notes: ' + esc(mName(t) || 'Meeting') + '">' + I.meet + (t.time ? '<b>' + D.fmtTime(t.time) + '</b> ' : '') + esc(mName(t) || 'Meeting') + '</button>';
            if (kind === 'note') { // each line of a day note is its own entry
              const ls = noteLines(t), MAXL = 5, show = ls.length > MAXL ? ls.slice(0, MAXL - 1) : ls;
              return show.map(l => '<button type="button" class="cchip notechip" data-dayopen="' + iso + '" title="' + esc(t.notes || '') + '">' + I.note + esc(l) + '</button>').join('') + (ls.length > MAXL ? '<button type="button" class="cchip notechip more" data-dayopen="' + iso + '">+' + (ls.length - show.length) + ' more</button>' : '');
            }
            if (kind === 'event') return '<button type="button" class="cchip evchip' + (evOff(t, iso) ? ' evoff' : '') + '" ' + (t.holiday ? 'data-dayopen="' + iso + '"' : 'data-open="' + t.id + '" draggable="true" data-drag="' + t.id + '" data-from="' + iso + '"') + ' style="--c:' + eventColor(t) + '" title="' + esc(plainLinks(t.title)) + (ageLabel(t, iso) ? ' (' + esc(ageLabel(t, iso)) + ')' : '') + '">' + (t.time ? D.fmtTime(t.time) + ' ' : '') + esc(plainLinks(t.title)) + (ageLabel(t, iso) ? ' \u00b7 ' + esc(ageLabel(t, iso).replace('turns ', '')) : '') + (items.some(x => x.kind === 'note' && x.t.evId === t.id) ? '<span class="evmeet" title="Has meeting notes">' + I.meet + '</span>' : '') + '</button>';
            return '<button type="button" class="cchip taskchip' + (ghost ? ' ghost' : '') + (t.done ? ' done' : '') + (!ghost && !t.done && iso < T && !isWaiting(t) ? ' over' : '') + '" data-open="' + t.id + '"' + (ghost ? '' : ' draggable="true" data-drag="' + t.id + '" data-from="' + iso + '"') + ' title="' + esc(plainLinks(t.title)) + (ghost ? ' (repeats)' : '') + '"><span class="ring"></span><span class="ctext">' + (t.time ? '<b>' + D.fmtTime(t.time) + '</b> ' : '') + esc(plainLinks(t.title)) + '</span></button>';
          }).join('') + '</div></div>';
      }
      h += '</div>';
    }
    h += '</div></div><div class="cal-note">' + I.cal + '<span>Click a day to write a note for it or add an event. Drag across days to add a multi-day event, like a vacation. Your tasks and events (not day notes) also go to Outlook through Settings → Show tasks in Outlook or Google.</span></div>';
    return h;
  }

  // Phone: a compact month (dots for what's on each day) with the picked day's agenda underneath.
  function phoneCalendar({ y, m, start, WEEKS, byDay, spans, holDays, T, WS }) {
    const inMonth = iso => { const d = D.fromISO(iso); return d.getFullYear() === y && d.getMonth() === m; };
    const pick = ui.calPick && inMonth(ui.calPick) ? ui.calPick : (inMonth(T) ? T : D.toISO(new Date(y, m, 1)));
    ui.calPickShown = pick;
    let h = '<div class="cal-bar pcal-bar"><button type="button" class="cal-title" data-menu="jump:" title="Jump to a month">' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m] + ' ' + y + I.chev + '</button><span class="spacer"></span>' +
      '<button type="button" class="iconbtn" data-cal="-1" aria-label="Previous month">' + I.left + '</button><button type="button" class="chipbtn" data-cal="0">Today</button><button type="button" class="iconbtn" data-cal="1" aria-label="Next month">' + I.right + '</button></div>' +
      '<div class="pcal"><div class="pcal-head">' + [0, 1, 2, 3, 4, 5, 6].map(i => '<span>' + D.WD_LONG[(WS + i) % 7].slice(0, 2) + '</span>').join('') + '</div><div class="pcal-weeks">';
    // Like a phone month view in Google Calendar: short names in each day, multi-day events as labeled bars
    const hide = S.settings.calHide || {}, LANES = 2, MAXCH = 3;
    for (let w = 0; w < WEEKS; w++) {
      const ws = D.addDays(start, 7 * w), wsISO = D.toISO(ws), weISO = D.toISO(D.addDays(ws, 6));
      const wk = spans.filter(sp => sp.s <= weISO && sp.e >= wsISO && !extHidden(sp.t, hide)).map(sp => ({ sp, c0: Math.max(0, D.diffDays(D.fromISO(sp.s), ws)), c1: Math.min(6, D.diffDays(D.fromISO(sp.e), ws)) }))
        .sort((x, z) => x.c0 - z.c0 || (z.c1 - z.c0) - (x.c1 - x.c0));
      const laneEnd = [], hidden = [0, 0, 0, 0, 0, 0, 0];
      wk.forEach(x => { let l = laneEnd.findIndex(e => e < x.c0); if (l < 0) { l = laneEnd.length; laneEnd.push(-1); } laneEnd[l] = x.c1; x.lane = l; if (l >= LANES) for (let c = x.c0; c <= x.c1; c++) hidden[c]++; });
      const lanes = Math.min(LANES, laneEnd.length);
      h += '<div class="pweek" style="--lanes:' + lanes + '"><div class="pbars">' + wk.filter(x => x.lane < LANES).map(x =>
        '<span class="pbar' + (x.sp.s < wsISO ? ' cl' : '') + (x.sp.e > weISO ? ' cr' : '') + '" style="grid-column:' + (x.c0 + 1) + ' / ' + (x.c1 + 2) + ';grid-row:' + (x.lane + 1) + ';--c:' + eventColor(x.sp.t) + '">' + esc(plainLinks(x.sp.t.title)) + '</span>').join('') + '</div>';
      for (let c = 0; c < 7; c++) {
        const d = D.addDays(ws, c), iso = D.toISO(d);
        const items = [].concat(...(byDay[iso] || []).filter(x => x.kind !== 'skip').map((x, k, all) => x.kind === 'note' ? (isMeet(x.t) ? (x.t.evId && all.some(z => z.kind === 'event' && z.t.id === x.t.evId) ? [] : [{ t: x.t, kind: 'note', line: (x.t.time ? D.fmtTime(x.t.time) + ' ' : '') + (mName(x.t) || 'Meeting'), meet: true }]) : noteLines(x.t).map(l => ({ t: x.t, kind: 'note', line: l }))) : [x])).sort(calOrder);
        const chip = ({ t, kind, ghost, line, meet }) => kind === 'note' ? '<span class="pch pnotec' + (meet ? ' pmeet' : '') + '">' + esc(line || 'Note') + '</span>'
          : kind === 'event' || kind === 'expiry' ? '<span class="pch pev" style="--c:' + (kind === 'expiry' ? '#b3261e' : eventColor(t)) + '">' + esc(kind === 'expiry' ? noteTitle(t) : plainLinks(t.title)) + '</span>'
          : '<span class="pch ptask' + (t.done ? ' done' : '') + (ghost ? ' ghost' : '') + (!ghost && !t.done && iso < T && !isWaiting(t) ? ' over' : '') + '">' + esc(plainLinks(t.title)) + '</span>';
        const extra = (items.length > MAXCH ? items.length - (MAXCH - 1) : 0) + hidden[c];
        const shown = items.slice(0, items.length > MAXCH ? MAXCH - 1 : MAXCH);
        h += '<button type="button" class="pday' + (d.getMonth() !== m ? ' out' : '') + (iso === T ? ' today' : '') + (iso === pick ? ' sel' : '') + (holDays.has(iso) ? ' hol' : '') + '" data-pick="' + iso + '" style="grid-column:' + (c + 1) + '" aria-label="' + esc(D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate()) + (items.length ? ', ' + items.length + ' item' + (items.length === 1 ? '' : 's') : '') + '">' +
          '<span class="pnum">' + d.getDate() + '</span><span class="pchips">' + shown.map(chip).join('') + (extra > 0 ? '<span class="pmore">+' + extra + '</span>' : '') + '</span></button>';
      }
      h += '</div>';
    }
    h += '</div></div>';
    // Agenda for the picked day
    const pd = D.fromISO(pick), di = dayItems(pick), jes = entriesFor(pick).filter(x => x.notes || isMeet(x));
    const tasksDue = S.tasks.filter(t => !t.type && t.due === pick && taskInScope(t)).sort((a, b) => (a.done - b.done) || (a.time || '99').localeCompare(b.time || '99'));
    const ghosts = (byDay[pick] || []).filter(x => x.kind === 'task' && x.ghost).map(x => x.t);
    const skips = (byDay[pick] || []).filter(x => x.kind === 'skip').map(x => x.t);
    const rows = di.spans.filter(sp => !hide.multi || sp.t.holiday).filter(sp => !extHidden(sp.t, hide)).map(sp => eventRow(sp.t, { occ: sp.s })).join('') +
      di.singles.filter(t => !extHidden(t, hide)).map(t => eventRow(t, { occ: pick })).join('') +
      tasksDue.map(t => taskRow(t)).join('') +
      ghosts.map(t => '<div class="task ghostrow" data-id="' + t.id + '"><span class="check ghostcheck"></span><div class="tbody" data-act="open" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + '</div><div class="tmeta"><span>' + I.repeat + 'Repeats' + (t.time ? ' · ' + D.fmtTime(t.time) : '') + '</span></div></div></div>').join('') +
      skips.map(t => '<div class="task skiprow" data-id="' + t.id + '"><span class="check skipcheck"></span><div class="tbody" data-act="open" role="button" tabindex="0"><div class="ttitle">' + linkify(t.title) + '</div><div class="tmeta"><span class="skiplbl">Skipped</span></div></div></div>').join('');
    h += '<div class="pagenda"><div class="section-head pag-head"><span>' + (pick === T ? 'Today · ' : '') + D.WD_LONG[pd.getDay()] + ', ' + D.MON_SHORT[pd.getMonth()] + ' ' + pd.getDate() + '</span>' +
      '<button type="button" class="sect-act" data-dayopen="' + pick + '">' + (jes.length ? 'Journal' : 'Journal or event') + '</button></div>' +
      (jes.length && !hide.note ? '<div class="pnote" data-jopen="' + pick + '">' + I.journal + '<div class="pnotes">' + jes.map(n => meetHead(n) + (n.notes ? olView(n) : '')).join('<hr class="jsep">') + '</div></div>' : '') +
      (rows ? '<div class="tasks">' + rows + '</div>' : '<p class="hint pempty">Nothing on this day. Type in the box below to add a task, or tap “Note or event”.</p>') + '</div>';
    return h;
  }

  function shortRange(a, b) { const A = D.fromISO(a), B = D.fromISO(b); const f = d => D.MON_SHORT[d.getMonth()] + ' ' + d.getDate(); return f(A) + ' \u2013 ' + (A.getMonth() === B.getMonth() && A.getFullYear() === B.getFullYear() ? B.getDate() : f(B)) + (A.getFullYear() !== B.getFullYear() ? ', ' + B.getFullYear() : ''); }
  function awayPanelHtml() {
    const base = ui.calMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const a = D.toISO(base), b = D.toISO(new Date(base.getFullYear(), base.getMonth() + 1, 0));
    const list = [];
    S.tasks.forEach(t => { if (isEvent(t) && spanLen(t)) spansIn(t, a, b).forEach(sp => list.push(sp)); });
    list.sort((x, y) => x.s.localeCompare(y.s) || x.e.localeCompare(y.e));
    const ov = sp => list.filter(o => o !== sp && o.s <= sp.e && o.e >= sp.s).map(o => o.t.title);
    return '<div class="d-scroll"><div class="d-title"><div class="daytitle">Who’s away in ' + D.MON_SHORT[base.getMonth()] + ' ' + base.getFullYear() + '</div><button type="button" class="iconbtn" data-dact="close" aria-label="Close">' + I.x + '</button></div>' +
      (list.length ? '<div class="tasks">' + list.map(sp => { const o = ov(sp); const n = D.diffDays(D.fromISO(sp.e), D.fromISO(sp.s)) + 1;
        return '<div class="task awayrow" data-id="' + sp.t.id + '"><span class="dot" style="background:' + eventColor(sp.t) + ';margin-top:6px"></span><div class="tbody" data-act="open" role="button" tabindex="0"><div class="ttitle">' + linkify(sp.t.title) + '</div><div class="tmeta"><span>' + esc(D.dueLabel(sp.s)) + ' – ' + esc(D.dueLabel(sp.e)) + ' · ' + n + ' day' + (n === 1 ? '' : 's') + '</span>' + (o.length ? '<span class="ovl">Overlaps ' + esc(o.join(', ')) + '</span>' : '') + '</div></div></div>'; }).join('') + '</div>'
        : '<p class="hint">No multi-day events this month.</p>') +
      '<p class="hint">Add time off by typing a range, e.g. “Ali vacation dec 20 - dec 31”.</p></div>';
  }
  function dayPanelHtml(iso) {
    const di = dayItems(iso), T = todayISO();
    const tasks = S.tasks.filter(t => !t.type && t.due && (t.done && !t.recur ? doneDay(t) : t.due) === iso && taskInScope(t)).sort((a, b) => (a.done - b.done) || (a.time || '99').localeCompare(b.time || '99'));
    const d = D.fromISO(iso);
    return '<div class="d-scroll">' +
      '<div class="d-title"><span class="evicon big" style="color:' + tc('note') + '">' + I.note + '</span><div class="daytitle">' + D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== new Date().getFullYear() ? ', ' + d.getFullYear() : '') + '</div><button type="button" class="iconbtn" data-dact="close" aria-label="Close">' + I.x + '</button></div>' +
      '<div class="field"><span class="field-label">Journal</span>' + jEntry(iso, true) + '<span class="hint">Saved as you type. A line that starts with a time (1pm Lunch) or says \u201cevery week\u201d also goes on the calendar.</span></div>' +
      '<label class="toggle-row dayadd">' + I.star + '<input id="dayEv" class="dayev-in" autocomplete="off" placeholder="Add an event on this day, e.g. Dinner 7pm" aria-label="Add an event on this day"></label>' +
      ((di.singles.length || di.spans.length) ? '<div class="field"><span class="field-label">Events</span><div class="tasks">' + di.spans.map(sp => eventRow(sp.t, { occ: sp.s })).join('') + di.singles.map(t => eventRow(t, { occ: iso })).join('') + '</div></div>' : '') +
      (tasks.length ? '<div class="field"><span class="field-label">Tasks due' + (iso < T ? '' : '') + '</span><div class="tasks">' + tasks.map(t => taskRow(t)).join('') + '</div></div>' : '') +
      '</div>';
  }

  /* ---------- detail ---------- */
  // Notes and Important Documents open like Google Keep on a computer: a big card in the middle, the rest dimmed.
  function paperModal(on) {
    const el = $('#detail'); el.classList.toggle('paper-modal', on);
    let bg = $('#paperBg');
    if (!bg) { bg = document.createElement('div'); bg.id = 'paperBg'; bg.className = 'paper-bg'; bg.hidden = true; document.body.appendChild(bg); bg.addEventListener('click', () => { ui.selected = null; render(); }); }
    bg.hidden = !on;
  }
  function renderDetail() {
    const el = $('#detail');
    const t = ui.selected && taskById(ui.selected);
    paperModal(!!t && isPaper(t) && !isPhone());
    if (!t) {
      if (ui.dayPanel) { el.hidden = false; el.innerHTML = dayPanelHtml(ui.dayPanel); return; }
      el.hidden = true; return;
    }
    el.hidden = false;
    if (isEvent(t)) { el.innerHTML = eventDetail(t); autosize($('#dTitle')); return; }
    // (remembered as data-paper, not data-open: data-open on the panel made every later click in a day panel open this note)
    if (isPaper(t)) { const keep = el.dataset.paper === t.id; el.dataset.paper = t.id; el.innerHTML = isDoc(t) ? docEditor(t) : noteEditor(t); autosize($('#nBody')); hydrate(el); if (!keep && !isPhone() && el.classList.contains('paper-modal')) { const b = $('#nBody'); if (b && !b.hidden && !(t.title || t.body)) b.focus(); } return; }
    const T = todayISO();
    const groupsOpts = (() => {
      let s = '';
      const ungrouped = S.lists.filter(l => !l.groupId);
      ungrouped.forEach(l => s += '<option value="' + l.id + '"' + (l.id === t.listId ? ' selected' : '') + '>' + esc(l.name) + '</option>');
      S.groups.forEach(g => { s += '<optgroup label="' + esc(g.name) + '">'; S.lists.filter(l => l.groupId === g.id).forEach(l => s += '<option value="' + l.id + '"' + (l.id === t.listId ? ' selected' : '') + '>' + esc(l.name) + '</option>'); s += '</optgroup>'; });
      return s;
    })();
    el.innerHTML = '<div class="d-scroll">' +
      '<div class="d-title"><button type="button" class="check" data-dact="toggle" aria-label="Complete">' + I.check + '</button><textarea id="dTitle" rows="1" aria-label="Task title">' + esc(t.title) + '</textarea><button type="button" class="iconbtn" data-dact="close" aria-label="Close details">' + I.x + '</button></div>' +
      (t.expFor && taskById(t.expFor) && isPaper(taskById(t.expFor)) ? '<button type="button" class="toggle-row" data-expdoc="' + t.expFor + '">' + I.idcard + 'Open ' + (isDoc(taskById(t.expFor)) ? 'document' : 'note') + ': ' + esc(trunc(noteTitle(taskById(t.expFor)), 40)) + '</button>' : '') +
      '<div class="card steps">' + t.steps.map(s => '<div class="step' + (s.done ? ' done' : '') + '" data-step="' + s.id + '"><button type="button" class="check" data-sact="toggle" aria-label="Complete step">' + I.check + '</button><input class="stepin" data-stepedit="' + s.id + '" value="' + esc(s.title) + '" aria-label="Edit step"><button type="button" class="iconbtn" data-sact="del" aria-label="Delete step">' + I.x + '</button></div>').join('') +
      '<input id="dStep" placeholder="+ Add step" aria-label="Add step"></div>' +
      '<button type="button" class="toggle-row' + (t.myDay === T ? ' on' : '') + '" data-dact="myday">' + I.sun + (t.myDay === T ? 'Added to My Day' : 'Add to My Day') + '</button>' +
      '<div class="field"><span class="field-label">Due</span><div class="row2"><input type="date" class="ctl" id="dDue" value="' + (t.due || '') + '" aria-label="Due date"><input type="time" class="ctl" id="dTime" value="' + (t.time || '') + '" aria-label="Time"' + (t.due ? '' : ' disabled') + '></div>' +
      '<div class="presets">' + [['today', 'Today'], ['tomorrow', 'Tomorrow'], ['nextweek', 'Next week'], ['weekend', 'Weekend']].map(([k, n]) => '<button type="button" class="chipbtn' + (t.due && t.due === quickDate(k) ? ' on' : '') + '" data-qdate="' + k + '">' + n + '</button>').join('') + '</div>' +
      (t.due ? '<span class="hint">' + esc(D.dueLabel(t.due)) + (t.time ? ' at ' + D.fmtTime(t.time) : '') + ' · <button type="button" class="example" data-dact="cleardue">Clear date</button></span>' : '') + '</div>' +
      '<div class="field"><label for="dStart">Start date <span class="hint">(hidden from My Day until then)</span></label><input type="date" class="ctl" id="dStart" value="' + (t.start || '') + '">' +
      '<div class="presets">' + [['tomorrow', 'Tomorrow'], ['nextweek', 'Next week'], ['weekend', 'Weekend']].map(([k, n]) => '<button type="button" class="chipbtn' + (t.start && t.start === quickDate(k) ? ' on' : '') + '" data-sdate="' + k + '">' + n + '</button>').join('') + (t.start ? '<button type="button" class="chipbtn" data-sdate="clear">No start date</button>' : '') + '</div></div>' +
      waitingField(t) +
      (isWaiting(t) && nudgeRem(t) ? '' : reminderField(t)) +
      repeatField(t) +
      '<div class="field"><label for="dList">List</label><select class="ctl" id="dList">' + groupsOpts + '</select></div>' +
      (((listById(t.listId) || {}).sections || []).length ? '<div class="field"><label for="dSection">Heading</label><select class="ctl" id="dSection"><option value="">No heading</option>' + listById(t.listId).sections.map(x => '<option value="' + x.id + '"' + (t.sectionId === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' : '') +
      '<div class="field"><label for="dNotes">Notes</label><textarea class="ctl" id="dNotes" placeholder="Add a note. Links you paste become clickable below.">' + esc(t.notes) + '</textarea><div class="links" id="dLinks">' + linksHtml(t) + '</div></div>' + attField(t) +
      '</div><div class="d-foot"><span>Created ' + esc(D.dueLabel(D.toISO(new Date(t.createdAt)))) + ' \u00b7 <button type="button" class="linkbtn" data-dact="toevent">Make it an event</button></span><span class="spacer"></span>' +
      (ui.confirmDelete ? '<span>Delete this task?</span><button type="button" class="danger-btn" data-dact="nodel">Keep</button><button type="button" class="danger-btn solid" data-dact="del">Delete</button>' : '<button type="button" class="danger-btn" data-dact="askdel">' + 'Delete' + '</button>') + '</div>';
    autosize($('#dTitle'));
  }
  function eventDetail(t) {
    return '<div class="d-scroll">' +
      '<div class="d-title"><span class="evicon big" title="Event">' + I.star + '</span><textarea id="dTitle" rows="1" aria-label="Event title">' + esc(t.title) + '</textarea><button type="button" class="iconbtn" data-dact="close" aria-label="Close details">' + I.x + '</button></div>' +
      '<div class="evnote">Event: shows on your calendar, no checkbox. <button type="button" class="linkbtn" data-dact="totask">Make it a task instead</button></div>' +
      '<div class="field"><span class="field-label">' + (t.end ? 'Starts' : 'Date') + '</span><div class="row2"><input type="date" class="ctl" id="dDue" value="' + (t.due || '') + '" aria-label="Date"><input type="time" class="ctl" id="dTime" value="' + (t.time || '') + '" aria-label="Time (optional)"' + (t.end ? ' disabled title="Multi-day events are all-day"' : '') + '></div><span class="hint">' + (t.end ? 'Multi-day events are all-day.' : 'Leave the time empty for an all-day event.') + '</span></div>' +
      '<div class="field"><label for="dEnd">Ends <span class="hint">(for multi-day events, like a vacation)</span></label><input type="date" class="ctl" id="dEnd" value="' + (t.end || '') + '" min="' + (t.due || '') + '"><span class="hint">' + (t.end ? (spanLen(t) + 1) + ' days. <button type="button" class="example" data-dact="noend">Make it one day</button>' : 'Leave empty for a one-day event.') + '</span></div>' +
      '<div class="field"><span class="field-label">Color</span><div class="swatches">' + '<button type="button" class="swatch-btn auto' + (!t.color ? ' on' : '') + '" data-evcolor="" title="Automatic">Auto</button>' +
      Object.entries(EVCOLORS).map(([k, c]) => '<button type="button" class="swatch-btn' + (t.color === k ? ' on' : '') + '" data-evcolor="' + k + '" style="background:' + c + '" aria-label="' + k + '" title="' + k[0].toUpperCase() + k.slice(1) + '"></button>').join('') + '</div><span class="hint">Auto uses your colors from Settings (yearly, multi-day, events).</span></div>' +
      repeatField(t) +
      (isYearly(t) ? '<div class="field"><label for="dSince">' + (BDAY_WORDS.test(t.title) ? 'Year born' : 'Since (year)') + ' <span class="hint">(optional)</span></label><input type="number" class="ctl" id="dSince" min="1900" max="' + new Date().getFullYear() + '" placeholder="e.g. 1985" value="' + (t.since || '') + '"><span class="hint">' + (ageLabel(t, t.due) ? 'Shows \u201c' + esc(ageLabel(t, t.due)) + '\u201d on ' + esc(D.dueLabel(t.due)) + '.' : 'Add it to see the age or number of years.') + '</span></div>' : '') +
      (spanLen(t) && overlapsWith(t).length ? '<div class="evnote">Also away during this time: ' + overlapsWith(t).map(o => linkify(o.title) + ' (' + esc(D.dueLabel(o.due)) + ' \u2013 ' + esc(D.dueLabel(o.end)) + ')').join(', ') + '</div>' : '') +
      reminderField(t) + offField(t) + meetField(t) +
      '<div class="field"><label for="dNotes">Notes</label><textarea class="ctl" id="dNotes" placeholder="Add a note. Links you paste become clickable below.">' + esc(t.notes) + '</textarea><div class="links" id="dLinks">' + linksHtml(t) + '</div></div>' + attField(t) +
      '</div><div class="d-foot"><span>Event</span><span class="spacer"></span><button type="button" class="danger-btn" data-dact="del">Delete</button></div>';
  }
  // Which day of this event the notes are for: the day it was opened from, else today if it's on today, else its date
  function evOccDay(t) {
    const T = todayISO();
    if (ui.evOcc && (ui.evOcc === t.due || (t.recur && occursIn(t, ui.evOcc, ui.evOcc).length))) return ui.evOcc;
    if (t.recur && occursIn(t, T, T).length) return T;
    return t.due || T;
  }
  // A repeating event: cancel just the date you clicked (it stays on the calendar, crossed out, with no reminder)
  function offField(t) {
    if (!isEvent(t) || !t.recur || !t.due || t.holiday) return '';
    const day = evOccDay(t), d = D.fromISO(day), lbl = D.WD_LONG[d.getDay()].slice(0, 3) + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate(), on = evOff(t, day);
    return '<div class="field"><span class="field-label">This date</span><button type="button" class="toggle-row' + (on ? ' evoff-on' : '') + '" data-dact="evoff" data-day="' + day + '">' + (on ? I.restore + lbl + ' is canceled. Put it back' : I.x + 'Cancel ' + lbl + ' only') + '</button>' +
      '<span class="hint">' + (on ? 'Crossed out on the calendar, no reminder.' : 'The rest of the series stays. It stays on the calendar, crossed out.') + '</span></div>';
  }
  function meetField(t) {
    if (!t.due || t.holiday) return '';
    const day = evOccDay(t), m = S.tasks.find(x => isMeet(x) && x.evId === t.id && x.due === day), d = D.fromISO(day);
    const name = m ? mName(m) : t.title, more = S.tasks.filter(x => isMeet(x) && mName(x) && mName(x).toLowerCase() === (name || '').trim().toLowerCase()).length;
    return '<div class="field"><span class="field-label">Meeting notes</span><button type="button" class="toggle-row" data-dact="meetnotes" data-day="' + day + '">' + I.meet + (m ? 'Open meeting notes' : 'Take meeting notes') + ' for ' + D.WD_LONG[d.getDay()].slice(0, 3) + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + '</button>' +
      (more > (m ? 1 : 0) ? '<button type="button" class="linkbtn" data-jlink="' + esc(name.trim()) + '">All ' + esc(name.trim()) + ' meetings (' + more + ')</button>' : '<span class="hint">Opens in the journal. Bullets, [ ] tasks and [[links]] work as usual.</span>') + '</div>';
  }
  function openMeetNotes(t, day) {
    let m = S.tasks.find(x => isMeet(x) && x.evId === t.id && x.due === day);
    if (!m) { m = newEntry(day, { meet: t.title.trim(), title: t.title.trim(), evId: t.id, time: t.time || null }); save(); }
    ui.selected = null; ui.dayPanel = null; ui.jEdit = day; ui.jNewFor = null; setView('journal'); focusMeet(m.id, false);
  }
  function focusMeet(id, name) {
    setTimeout(() => {
      const it = document.querySelector('#content .jentry.editing .jitem[data-jid="' + id + '"]') || document.querySelector('.jentry.editing .jitem[data-jid="' + id + '"]'); if (!it) return;
      const el = name ? it.querySelector('.jmeet-in') : (() => { const ins = it.querySelectorAll('.ol-line:not(.hid) .ol-in'); return ins[ins.length - 1]; })();
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); el.scrollIntoView({ block: 'center' }); }
    }, 40);
  }
  function repeatField(t) {
    const r = t.recur, freq = r ? r.freq : 'none', n = r ? (r.interval || 1) : 1;
    const unit = { day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], year: ['year', 'years'] }[freq];
    const special = r && ((r.byDay && r.byDay.length) || r.monthDay);
    return '<div class="field"><label for="dRecur">Repeat</label><div class="repeatrow"><select class="ctl" id="dRecur">' +
      [['none', 'Does not repeat'], ['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']].map(([k, nm]) => '<option value="' + k + '"' + (freq === k ? ' selected' : '') + '>' + nm + '</option>').join('') + '</select>' +
      (r ? '<label class="every" for="dEvery">Every <input type="number" class="ctl" id="dEvery" min="1" max="99" value="' + n + '"> ' + (n === 1 ? unit[0] : unit[1]) + '</label>' : '') + '</div>' +
      (r ? '<span class="hint">' + esc(D.recurText(r)) + (t.due ? ', next on ' + esc(D.dueLabel(t.due)) : '') + (!t.type && t.due ? ' \u00b7 <button type="button" class="example" data-dact="skip">Skip this one</button>' : '') + (special ? '. Set by what you typed; changing the number makes it a plain every-' + (n === 1 ? '' : n + '-') + unit[0] + ' repeat.' : '') + '</span>' : '') + '</div>';
  }
  function linksHtml(t) {
    const wiki = linksIn((t.title || '') + '\n' + (t.notes || '')).slice(0, 8).map(x => '<button type="button" class="jlink" data-jlink="' + esc(x) + '">' + esc(x) + '</button>').join('');
    return wiki + linksHtml0(t);
  }
  function linksHtml0(t) {
    const found = ((t.title || '') + ' ' + (t.notes || '')).match(/\b(?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]]/gi) || [];
    return [...new Set(found)].slice(0, 8).map(u => { const href = /^https?:/i.test(u) ? u : 'https://' + u; let host = u; try { host = new URL(href).hostname.replace(/^www\./, ''); } catch (e) { } return '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" title="' + esc(href) + '">' + I.link + esc(host) + '</a>'; }).join('');
  }
  // Reminder presets are kept as a rule (t.remRule) so a repeating task's next one, or a moved date, gets the same reminder.
  const REM_PRESETS = [['due', 'At due time', 1], ['5m', '5 min before', 1], ['15m', '15 min before', 1], ['1h', '1 hour before', 1], ['morning', 'Morning of, 6am', 0], ['1w', '1 week before', 0], ['1mo', '1 month before', 0]];
  function reminderField(t) {
    const presets = t.due ? REM_PRESETS.filter(p => !p[2] || t.time) : [];
    const auto = !t.reminder && S.settings.autoRemind && t.due && t.time;
    const bdayAuto = !t.reminder && isEvent(t) && isYearly(t) && S.settings.bdayRemind !== false;
    const rd = t.reminder ? t.reminder.slice(0, 10) : '', rt = t.reminder ? t.reminder.slice(11, 16) : '';
    return '<div class="field"><label for="dRemD">Remind me</label><div class="remrow"><input type="date" class="ctl" id="dRemD" value="' + rd + '" aria-label="Reminder date"><input type="time" class="ctl" id="dRemT" value="' + rt + '" aria-label="Reminder time"></div>' +
      '<div class="presets">' + presets.map(([k, n]) => '<button type="button" class="chipbtn' + (t.reminder && t.remRule === k ? ' on' : '') + '" data-rem="' + k + '">' + n + '</button>').join('') +
      (t.reminder ? '<button type="button" class="chipbtn" data-rem="clear">No reminder</button>' : '') + '</div>' +
      (t.reminder && t.recur && t.due ? '<span class="hint">Each next one gets the same reminder' + (t.remRule ? ' (' + esc((REM_PRESETS.find(p => p[0] === t.remRule) || [])[1] || '').toLowerCase() + ')' : '') + '.</span>' : '') +
      (bdayAuto ? '<span class="hint">Automatic reminder the day before at 6am. Change this under Settings.</span>' : auto ? '<span class="hint">Automatic reminder at the due time (' + esc(D.fmtTime(t.time)) + '). Change this under Settings.</span>' : '') + '</div>';
  }
  function ruleReminder(t, k) {
    if (!t.due) return null;
    const at = (iso, hm) => D.parseLocalDT(iso + 'T' + hm), base = t.time || '06:00';
    if (k === 'due') return t.time ? at(t.due, t.time) : null;
    if (k === '5m') return t.time ? new Date(at(t.due, t.time) - 5 * 60000) : null;
    if (k === '15m') return t.time ? new Date(at(t.due, t.time) - 15 * 60000) : null;
    if (k === '1h') return t.time ? new Date(at(t.due, t.time) - 60 * 60000) : null;
    if (k === 'morning') return at(t.due, '06:00');
    if (k === '1w') return at(D.toISO(D.addDays(D.fromISO(t.due), -7)), base);
    if (k === '1mo') { const d = D.fromISO(t.due), m = new Date(d.getFullYear(), d.getMonth() - 1, 1); m.setDate(Math.min(d.getDate(), new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate())); return at(D.toISO(m), base); }
    return null;
  }
  function presetReminder(t, k) {
    const d = ruleReminder(t, k);
    t.reminder = d ? D.toLocalDT(d) : null; t.remRule = d ? k : null; t.remindedFor = null;
  }
  // The due date (or time) changed: keep the reminder the same distance before it.
  function rebaseReminder(t, oldDue, oldTime) {
    if (!t.reminder) return;
    if (!t.due) { t.reminder = null; t.remRule = null; return; }
    if (t.remRule) { const d = ruleReminder(t, t.remRule); if (d) { t.reminder = D.toLocalDT(d); t.remindedFor = null; return; } }
    if (!oldDue) return;
    const offset = D.parseLocalDT(t.reminder) - D.parseLocalDT(oldDue + 'T' + (oldTime || t.time || '00:00'));
    t.reminder = D.toLocalDT(new Date(D.parseLocalDT(t.due + 'T' + (t.time || '00:00')).getTime() + offset)); t.remindedFor = null;
  }

  /* ---------- reminders engine ---------- */
  function effectiveReminder(t) {
    if (t.done) return null;
    if (t.due && t.off && t.off[t.due]) return null; // that date of a repeating event is canceled
    if (t.due && t.skip && t.skip[t.due]) return null; // that date of a repeating event was moved to another day (its copy has the reminder)
    if (t.reminder) return t.reminder;
    if (t.renewFor && t.due) return t.due + AM; // renewal/expiry tasks: a heads-up that morning, no time on the task
    if (isEvent(t) && isYearly(t) && !t.holiday && S.settings.bdayRemind !== false && t.due) return D.toISO(D.addDays(D.fromISO(t.due), -1)) + AM;
    if (S.settings.autoRemind && t.due && t.time) return t.due + 'T' + t.time;
    return null;
  }
  // Android app (Capacitor shell): the phone's own alarm system shows reminders even when Tally is closed.
  // Web push doesn't work inside the app, so the next 14 days of reminders are handed to Android after every save.
  const NATIVE_LN = (() => { try { const C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.LocalNotifications || null; } catch (e) { return null; } })();
  // Original site (no pop-ups, Dec 2): the phone still shows reminders through Android's own notifications (Dec 6, 2026).
  // Per phone, on unless switched off in Settings. Computers stay quiet; nothing pops up inside Tally.
  const PHONE_NOTIF = 'tally.phoneNotif';
  function phoneNotifOn() { try { return localStorage.getItem(PHONE_NOTIF) !== 'off'; } catch (e) { return true; } }
  const lnState = { perm: 'unknown', exact: 'unknown' };
  let lnTimer = null, lnAsked = false, lnOffDone = false, lnTypes = false;
  function lnId(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 2000000000 + 1; }
  let lnSig = { v: null, at: 0 };
  function nativeSchedule() {
    if (!NATIVE_LN) return;
    const off = QUIET && !phoneNotifOn();
    if (off && lnOffDone) return; // already cleared once on this run
    clearTimeout(lnTimer);
    lnTimer = setTimeout(async () => {
      try {
        let perm = await NATIVE_LN.checkPermissions();
        if (!off && perm.display !== 'granted' && !lnAsked) { lnAsked = true; perm = await NATIVE_LN.requestPermissions(); }
        lnState.perm = perm.display;
        try { if (NATIVE_LN.checkExactNotificationSetting) lnState.exact = (await NATIVE_LN.checkExactNotificationSetting()).exact_alarm || 'unknown'; } catch (e) { }
        if (perm.display !== 'granted') return;
        if (!off && !lnTypes) { lnTypes = true; try { await NATIVE_LN.registerActionTypes({ types: [{ id: 'tally-task', actions: [{ id: 'done', title: 'Done' }, { id: 'snooze', title: 'Snooze 1 hour' }] }, { id: 'tally-other', actions: [{ id: 'snooze', title: 'Snooze 1 hour' }] }] }); } catch (e) { } }
        const now = Date.now(), until = now + 14 * 86400000, list = [];
        if (!off) for (const t of S.tasks) {
          const r = effectiveReminder(t);
          if (!r || t.remindedFor === r || quietToday(t, r)) continue;
          const at = D.parseLocalDT(r).getTime();
          if (!(at > now && at < until)) continue;
          list.push({ id: lnId(t.id + '|' + r), title: plainLinks(t.title || 'Tally'), body: isWaiting(t) ? 'Waiting on ' + t.waiting.who + '. Time to follow up.' : t.due ? D.dueLabel(t.due) + (t.time ? ', ' + D.fmtTime(t.time) : '') : 'Reminder', schedule: { at: new Date(at), allowWhileIdle: true }, actionTypeId: isEvent(t) || t.type ? 'tally-other' : 'tally-task', autoCancel: true, extra: { id: t.id } });
        }
        list.sort((a, b) => a.schedule.at - b.schedule.at);
        const keep = list.slice(0, 60), ids = new Set(keep.map(n => n.id));
        // Cancel what's no longer wanted. One whose time has just passed but Android hasn't shown yet (alarms can run
        // a few minutes late) is left alone while its task is still open, so a save on another device can't swallow it.
        // Same reminders as last time (most saves don't touch them): leave Android's list alone. Rechecked every 10 minutes anyway.
        const sig = off ? '' : JSON.stringify(keep.map(n => [n.id, +n.schedule.at, n.title, n.body]));
        if (!off && sig === lnSig.v && now - lnSig.at < 600000) return;
        const pend = await NATIVE_LN.getPending(), drop = [];
        for (const n of (pend && pend.notifications) || []) {
          if (ids.has(n.id)) continue;
          const at = n.schedule && n.schedule.at ? new Date(n.schedule.at).getTime() : NaN, t = n.extra && n.extra.id && taskById(n.extra.id);
          if (!off && at <= now && t && !t.done && !t.deletedAt) continue;
          drop.push({ id: n.id });
        }
        if (drop.length) await NATIVE_LN.cancel({ notifications: drop });
        if (off) { lnOffDone = true; lnSig = { v: null, at: 0 }; nativeBgRefresh(); return; }
        lnOffDone = false;
        if (keep.length) await NATIVE_LN.schedule({ notifications: keep });
        lnSig = { v: sig, at: now };
        if (bgSig !== null) nativeBgRefresh(); // settings may have changed (due-time or birthday reminders)
      } catch (e) { lnSig = { v: null, at: 0 }; console.warn('native reminders', e); }
      if (ui.menu && ui.menu.key === 'settings:') renderMenu();
    }, 1500);
  }
  // Settings line for the Android app
  function phoneNotifStatus() {
    if (QUIET && !phoneNotifOn()) return 'Phone notifications: off (reminders only in My Day)';
    if (lnState.perm === 'denied') return 'Phone notifications are blocked: how to fix';
    if (lnState.perm !== 'granted') return 'Turn on phone notifications';
    return 'Phone notifications: on, even when Tally is closed' + (bgSig && bgSig.startsWith('true') ? '; new ones from other devices arrive within about 15 min' : nativeBgOk() ? '' : ' (update the app to get ones added on other devices without opening Tally)');
  }
  async function phoneNotifTap() {
    if (QUIET && !phoneNotifOn()) { try { localStorage.removeItem(PHONE_NOTIF); } catch (e) { } lnAsked = false; lnOffDone = false; nativeSchedule(); toast('Phone notifications on'); renderMenu(); return; }
    if (lnState.perm === 'denied') { ui.menu = null; renderMenu(); openNotifHelp(); return; }
    if (lnState.perm !== 'granted') { lnAsked = false; nativeSchedule(); return; }
    if (!QUIET) { toast('Phone notifications are on'); return; }
    try { localStorage.setItem(PHONE_NOTIF, 'off'); } catch (e) { } lnOffDone = false; nativeSchedule(); toast('Phone notifications off. Reminders stay in My Day.'); renderMenu();
  }
  // Take a shown reminder for this task out of the phone's notification shade
  function closeNativeNotif(id) {
    if (!NATIVE_LN || !id) return;
    try { NATIVE_LN.getDeliveredNotifications().then(r => { const ns = ((r && r.notifications) || []).filter(n => n.extra && n.extra.id === id); if (ns.length) return NATIVE_LN.removeDeliveredNotifications({ notifications: ns }); }).catch(() => { }); } catch (e) { }
  }
  function notifSupported() { return typeof Notification !== 'undefined'; }
  const OSN = IS_ANDROID ? 'Phone' : 'Windows';
  function notifStatus() {
    if (!notifSupported()) return OSN + ' notifications: not available here';
    if (Notification.permission === 'granted') return OSN + ' notifications: on' + (wp.state === 'on' ? ', even when Tally is closed' : wp.state === 'nosync' || (wp.state === 'off' && !syncReady()) ? ' while Tally is open (turn on sync to get them when it\u2019s closed)' : wp.state === 'noserver' ? ' while Tally is open' : '');
    if (Notification.permission === 'denied') return OSN + ' notifications are blocked: how to fix';
    return 'Turn on ' + OSN.toLowerCase() + ' notifications';
  }
  function askNotif() {
    if (notifSupported() && Notification.permission === 'denied') { ui.menu = null; renderMenu(); openNotifHelp(); return; }
    if (notifSupported() && Notification.permission === 'granted') { pushRefresh(true).then(() => { renderMenu(); toast(wp.state === 'on' ? 'Notifications are on, even when Tally is closed' : 'Notifications are already on'); }); return; }
    if (!notifSupported()) { toast('This preview can\u2019t send notifications. Reminders pop up inside the app instead.'); return; }
    try { Notification.requestPermission().then(p => { renderMenu(); if (p === 'granted') pushRefresh(true).then(() => renderMenu()); }, () => renderMenu()); } catch (e) { toast('This preview can\u2019t send notifications. Reminders pop up inside the app instead.'); }
  }

  /* ---------- reminders when Tally is closed (web push) ---------- */
  // The server (api/push.js, run every minute by Supabase) sends each device its reminders using that device's time zone and settings.
  const wp = { state: 'unknown', key: null, busy: null };
  const PUSH_SIG = 'tally.pushsig';
  function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && notifSupported() && location.protocol === 'https:' && !/claude|claudeusercontent/.test(location.hostname); }
  async function pushKey() {
    if (wp.key !== null) return wp.key;
    try { const r = await fetch('/api/push?key=1', { cache: 'no-store' }); const j = await r.json(); wp.key = (j && j.key) || ''; } catch (e) { wp.key = ''; }
    return wp.key;
  }
  function b64url(str) { const p = '='.repeat((4 - str.length % 4) % 4); const b = atob((str + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
  function deviceName() { const ua = navigator.userAgent || ''; return /Android/i.test(ua) ? 'Android phone' : /Windows/i.test(ua) ? 'Windows computer' : /Mac/i.test(ua) ? 'Mac' : /iPhone|iPad/i.test(ua) ? 'iPhone or iPad' : 'Device'; }
  // Sign this device up (if allowed) and keep its time zone and reminder settings current on the server
  function pushRefresh(subscribe) {
    if (wp.busy) return wp.busy.then(() => pushRefresh(subscribe));
    wp.busy = (async () => {
      if (!pushSupported()) { wp.state = 'unsupported'; return; }
      if (QUIET) { await pushForget(); return; } // no notifications: this device stops getting them from the server too
      try {
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub && subscribe && Notification.permission === 'granted' && syncReady()) {
          const key = await pushKey();
          if (!key) { wp.state = 'noserver'; return; }
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64url(key) });
        }
        if (!sub) { wp.state = 'off'; return; }
        if (!syncReady()) { wp.state = 'nosync'; return; }
        const j = sub.toJSON();
        const row = { endpoint: j.endpoint, sub: j, tz: myTz(), prefs: { autoRemind: !!S.settings.autoRemind, bdayRemind: S.settings.bdayRemind !== false }, device: deviceName() };
        const sig = sync.user.id + '|' + JSON.stringify(row);
        if (localStorage.getItem(PUSH_SIG) !== sig) {
          const { error } = await sync.client.from('push_subs').upsert(Object.assign({ updated_at: new Date().toISOString() }, row), { onConflict: 'endpoint' });
          if (error) throw error;
          try { localStorage.setItem(PUSH_SIG, sig); } catch (e) { }
        }
        wp.state = 'on';
      } catch (e) { wp.state = 'error'; wp.err = e.message || String(e); }
    })().finally(() => { wp.busy = null; if (ui.menu && ui.menu.key === 'settings:') renderMenu(); });
    return wp.busy;
  }
  async function pushForget() {
    try {
      if (!pushSupported()) return;
      const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (!sub) return;
      if (sync.client && sync.user) await sync.client.from('push_subs').delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    } catch (e) { }
    try { localStorage.removeItem(PUSH_SIG); } catch (e) { }
    wp.state = 'off';
  }
  // Reminders a push already showed while Tally was closed (written by sw.js)
  let pushedLog = new Set();
  async function loadPushed() {
    try { if (!('caches' in window)) return; const c = await caches.open('tally-push-log'), r = await c.match('/__pushed'); pushedLog = new Set(r ? await r.json() : []); } catch (e) { }
  }
  function openNotifHelp() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="nhTitle"><div class="sheet-head"><h2 id="nhTitle">Turn notifications back on</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<p>Chrome has notifications switched off for Tally, usually because a permission pop-up was dismissed or blocked once. Tally isn’t allowed to switch it back on itself, so it takes three clicks:</p>' +
      (IS_ANDROID ? '<ol class="howto"><li>On your home screen, touch and hold the <b>Tally</b> icon, then tap <b>App info</b> (the ⓘ).</li><li>Tap <b>Notifications</b> and switch them <b>on</b>.</li><li>Come back to Tally, swipe it closed and open it again.</li></ol>' +
        '<p>Still nothing? Check that <b>Do not disturb</b> is off, and in your phone’s <b>Settings → Apps → Chrome → Notifications</b> that Chrome is allowed too.</p>'
      : '<ol class="howto"><li>In the Tally window, click the <b>⋮</b> (three dots) at the very top right.</li><li>Click <b>App info</b>, then <b>Site settings</b> (or <b>Permissions</b>).</li><li>Set <b>Notifications</b> to <b>Allow</b>, then press <b>Ctrl + R</b> here.</li></ol>' +
        '<p>Still nothing? Check Windows too: <b>Start → Settings → System → Notifications</b>. Make sure notifications are on, <b>Google Chrome</b> is on, and <b>Do not disturb</b> is off.</p>') +
      '<p class="hint">Until then, reminders still pop up inside Tally while it’s open.</p></div></div>';
    el.hidden = false;
  }
  const alarmQueue = [];
  function checkReminders() {
    const nowDT = D.toLocalDT(new Date());
    const oldest = D.toLocalDT(new Date(Date.now() - 12 * 3600000)); // skip reminders missed by more than 12h
    let changed = false;
    for (const t of S.tasks) {
      const r = effectiveReminder(t);
      if (!r || t.remindedFor === r || r > nowDT) continue;
      t.remindedFor = r; changed = true; if (t.expFor && t.due) t.reminder = expTaskStages(t).find(s => s > r) || null;
      if (quietToday(t, r)) continue; // hidden from My Day today: no reminder, here or on the Windows program
      if (r < oldest || pushedLog.has(t.id + '|' + r)) continue;
      // QUIET: no pop-ups or chime inside Tally (it's in My Day). The Windows program still shows a Windows notification (Dec 10, 2026).
      if (QUIET) { if (DESK) DESK.invoke('notify', { title: plainLinks(t.title), body: reminderBody(t) }).catch(() => { }); continue; }
      alarmQueue.push(t.id); fireNotification(t);
    }
    if (changed) { save(); renderAlarm(); }
  }
  const reminderBody = t => isMsg(t) ? (t.src === 'wa' ? 'WhatsApp: ' : t.src === 'kt' ? 'KakaoTalk: ' : 'Text: ') + msgLast(t).slice(0, 160) : isWaiting(t) && nudgeRem(t) ? 'Waiting on ' + t.waiting.who + ' since ' + shortDate(t.waiting.since) + '. Time to follow up.' : t.expFor && t.due ? (t.due === todayISO() ? 'Expires today' : 'Expires ' + D.dueLabel(t.due) + ' (' + D.diffDays(D.fromISO(t.due), D.fromISO(todayISO())) + ' days)') : (t.due ? (isEvent(t) ? '' : 'Due ') + D.dueLabel(t.due) + (t.time ? ' ' + D.fmtTime(t.time) : '') : 'Reminder') + (S.lists.length > 1 ? ' · ' + ((listById(t.listId) || {}).name || '') : '');
  function fireNotification(t) {
    try {
      if (DESK || (notifSupported() && Notification.permission === 'granted')) {
        const body = reminderBody(t);
        const plain = () => { if (DESK) { DESK.invoke('notify', { title: plainLinks(t.title), body }).catch(() => { }); return; } const n = new Notification(plainLinks(t.title), { body, tag: t.id }); n.onclick = () => { window.focus(); if (isMsg(t)) showMsg(t); else { ui.selected = t.id; render(); } }; };
        // Phones only allow notifications through the service worker; the same tag means a push for this reminder is replaced, not doubled
        if (!DESK && pushSupported() && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(reg => reg.showNotification(plainLinks(t.title), { body, tag: t.id, icon: 'icons/icon-192.png?v=2', badge: 'icons/badge-96.png', data: { id: t.id, at: t.remindedFor || null }, actions: (isMsg(t) ? [{ action: 'done', title: 'Replied' }] : isEvent(t) || t.type ? [] : [{ action: 'done', title: 'Done' }]).concat([{ action: 'snooze', title: 'Snooze 1 hour' }]) })).catch(() => { try { plain(); } catch (e) { } });
        else plain();
      }
    } catch (e) { }
    try { // soft two-note chime
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [660, 880].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination); const st = ctx.currentTime + i * 0.18; g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.08, st + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.35); o.start(st); o.stop(st + 0.4); });
    } catch (e) { }
  }
  // A reminder was dealt with here (completed, deleted, snoozed, dismissed): take its notification away on this
  // device, and if it went off in the last 12 hours, ask the server to clear it on your other devices too.
  function clearReminder(t) {
    if (!t || !t.id) return;
    const i = alarmQueue.indexOf(t.id); if (i >= 0) { alarmQueue.splice(i, 1); setTimeout(renderAlarm, 0); }
    closeLocalNotif(t.id);
    const r = t.remindedFor;
    if (!r || D.parseLocalDT(r).getTime() < Date.now() - 12 * 3600000) return;
    if (!pushSupported() || !syncReady()) return;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
        const { data } = await sync.client.auth.getSession();
        const token = data && data.session && data.session.access_token;
        if (!sub && !token) return;
        await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dismiss: { id: t.id, endpoint: sub ? sub.endpoint : undefined, token: sub ? undefined : token } }) });
      } catch (e) { }
    })();
  }
  function closeLocalNotif(id) {
    closeNativeNotif(id);
    try { if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(reg => reg.getNotifications({ tag: id })).then(ns => ns.forEach(n => n.close())).catch(() => { }); } catch (e) { }
  }
  function renderAlarm() {
    const el = $('#alarm');
    while (alarmQueue.length && !taskById(alarmQueue[0])) alarmQueue.shift();
    const t = alarmQueue.length && taskById(alarmQueue[0]);
    if (!t) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = '<div class="when">' + I.bell + 'Reminder' + (alarmQueue.length > 1 ? ' · ' + alarmQueue.length + ' waiting' : '') + '</div><div class="t">' + esc(unbr(t.title)) + '</div>' +
      (t.due ? '<div class="when">' + I.cal + 'Due ' + esc(D.dueLabel(t.due)) + (t.time ? ' ' + D.fmtTime(t.time) : '') + '</div>' : '') +
      (isMsg(t) ? '<div class="when">' + esc(msgLast(t)) + '</div>' : '') +
      '<div class="row">' + (isMsg(t) ? '<button type="button" class="chipbtn" data-al="replied">Replied</button>' : isEvent(t) ? '' : '<button type="button" class="chipbtn" data-al="done">Complete</button>') + '<button type="button" class="chipbtn" data-al="10">Snooze 10 min</button><button type="button" class="chipbtn" data-al="60">1 hour</button><button type="button" class="chipbtn" data-al="open">Open</button><button type="button" class="chipbtn" data-al="dismiss">Dismiss</button></div>';
  }

  function autosize(ta) { if (!ta) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }

  /* ---------- menu ---------- */
  function renderMenu() {
    const el = $('#menu');
    if (!ui.menu) { el.hidden = true; return; }
    const [type, id] = ui.menu.key.split(':');
    let h = '';
    el.classList.toggle('wide', type === 'settings');
    if (type === 'jump') {
      const base = ui.calMonth || new Date(); const yy = ui.menu.year || base.getFullYear();
      h += '<div class="jump-year"><button type="button" class="iconbtn" data-jyear="-1" aria-label="Previous year">' + I.left + '</button><strong>' + yy + '</strong><button type="button" class="iconbtn" data-jyear="1" aria-label="Next year">' + I.right + '</button></div>' +
        '<div class="jump-months">' + D.MON_SHORT.map((mn, i) => '<button type="button" data-jmonth="' + i + '" class="' + (yy === base.getFullYear() && i === base.getMonth() ? 'on' : '') + '">' + mn + '</button>').join('') + '</div>';
    } else if (type === 'settings') {
      const mode = S.settings.mode || 'system';
      const opt = ([k, th]) => {
        const c = th[resolvedMode()];
        return '<button type="button" class="theme-opt" data-theme-pick="' + k + '" aria-pressed="' + (S.settings.theme === k) + '"><span class="swatch"><i style="background:' + c.bg + '"></i><i style="background:' + c.surface + '"></i><i style="background:' + c.accent + '"></i></span><span>' + esc(th.name) + '<small>' + esc(th.note) + '</small></span></button>';
      };
      const all = Object.entries(THEMES);
      h += '<div class="mlabel">Tally themes</div><div class="themes">' + all.filter(([, th]) => !th.popular).map(opt).join('') + '</div>' +
        '<div class="mlabel">Popular color schemes</div><div class="themes">' + all.filter(([, th]) => th.popular).map(opt).join('') + '</div><div class="mlabel">Light or dark</div><div class="seg" role="group" aria-label="Light or dark">' +
        [['system', IS_ANDROID ? 'Match phone' : 'Match Windows'], ['light', 'Light'], ['dark', 'Dark']].map(([k, n]) => '<button type="button" data-mode="' + k + '" aria-pressed="' + (mode === k) + '">' + n + '</button>').join('') + '</div>' +
        '<div class="mlabel">Week starts on</div><div class="seg" role="group" aria-label="Week starts on">' + [[0, 'Sunday'], [1, 'Monday']].map(([k, n]) => '<button type="button" data-wstart="' + k + '" aria-pressed="' + ((S.settings.weekStart === 1 ? 1 : 0) === k) + '">' + n + '</button>').join('') + '</div>' +
        '<div class="mlabel">Public holidays (updated automatically)</div>' + Object.entries(HOL_COUNTRIES).map(([c, n]) => '<button type="button" data-holc="' + c + '">' + I.cal + n + ': ' + (holSettings()[c] ? '<b>shown</b>' : 'hidden (click to show)') + '</button>').join('') +
        '<div class="mlabel">Calendar colors</div><div class="typecolors">' + Object.keys(TYPE_DEFAULTS).filter(k => k !== 'outlook' || olOn()).map(k => '<div class="tcrow"><span>' + TYPE_LABELS[k] + '</span><span class="tcsw">' + Object.entries(EVCOLORS).map(([cn, cv]) => '<button type="button" class="tcdot' + (tc(k) === cv ? ' on' : '') + '" data-tcolor="' + k + ':' + cn + '" style="background:' + cv + '" aria-label="' + TYPE_LABELS[k] + ' ' + cn + '" title="' + cn + '"></button>').join('') + '</span></div>').join('') + '</div>' +
        (QUIET && !NATIVE_LN ? '' : NATIVE_LN ? '<div class="mlabel">Reminders</div><button type="button" data-mact="phonenotif">' + I.bell + esc(phoneNotifStatus()) + '</button>' + (lnState.perm === 'granted' && (!QUIET || phoneNotifOn()) ? (lnState.exact === 'denied' ? '<button type="button" data-mact="exactalarm">' + I.bell + 'They may come a few minutes late: allow exact times\u2026</button>' : '') + '<button type="button" data-mact="autorem">' + I.bell + (S.settings.autoRemind ? 'On: remind at a task’s due time' : 'Off: only remind when I set one') + '</button><button type="button" data-mact="bdayrem">' + I.bell + (S.settings.bdayRemind === false ? 'Birthdays & anniversaries: no automatic reminder' : 'Birthdays & anniversaries: remind the day before, 6am') + '</button>' : '') : '<div class="mlabel">Reminders</div><button type="button" data-mact="autorem">' + I.bell + (S.settings.autoRemind ? 'On: remind at a task’s due time' : 'Off: only remind when I set one') + '</button>' +
        '<button type="button" data-mact="bdayrem">' + I.bell + (S.settings.bdayRemind === false ? 'Birthdays & anniversaries: no automatic reminder' : 'Birthdays & anniversaries: remind the day before, 6am') + '</button>' +
        '<button type="button" data-mact="notif">' + I.bell + esc(notifStatus()) + '</button>') +
        (vaultItem() ? '<button type="button" data-mact="applock">' + I.lock + (appLockWanted() ? 'Passphrase when Tally opens: on (this computer)' : 'Passphrase when Tally opens: off (this device)') + '</button>' : '') +
        '<button type="button" data-mact="donesound">' + I.check + (S.settings.doneSound === false ? 'Sound when a task is done: off' : 'Sound when a task is done: on') + '</button>' +
        '<div class="mlabel">Your data</div>' + (syncAvailable() ? (sync.user ? '<button type="button" data-mact="signout">' + I.x + 'Sign out of sync (' + esc(sync.user.email || '') + ')</button>' : '<button type="button" data-mact="signin">' + I.repeat + 'Turn on sync\u2026</button>') : '') +
        (syncAvailable() ? '<button type="button" data-mact="msgs">' + I.chat + 'Texts in My Day\u2026</button>' : '') +
        '<button type="button" data-mact="emailtasks">' + I.inbox + 'Turn emails into tasks\u2026</button>' +
        '<button type="button" data-mact="feed">' + I.cal + 'Show tasks in Outlook or Google\u2026</button>' +
        '<button type="button" data-mact="outlook">' + I.cal + (olOn() ? 'Outlook meetings: shown\u2026' : 'Show my Outlook meetings\u2026') + '</button>' +
        '<button type="button" data-mact="icsimport">' + I.cal + 'Import a calendar file (.ics)\u2026</button>' +
        (newsHost() && !isPhone() ? '<button type="button" data-mact="sidebar">' + I.menu + 'Sidebar boxes (weather, stocks, clocks, news)\u2026</button>' : '') + '<button type="button" data-mact="pages">' + I.menu + 'Pages & swiping\u2026</button><button type="button" data-mact="backups">' + I.restore + 'Backups\u2026</button><button type="button" data-mact="restore">' + I.inbox + 'Restore from a backup\u2026</button>';
    } else if (type === 'task') {
      const t = taskById(id); if (!t) { ui.menu = null; el.hidden = true; return; }
      const md = t.myDay === todayISO();
      if (isEvent(t)) {
        const oc = t.recur ? evOccFor(t, ui.menu.occ) : null;
        h += '<div class="mlabel">' + esc(trunc(unbr(t.title), 34)) + '</div>' + (oc ? '<button type="button" data-tact="evoff" data-occ="' + oc + '">' + (evOff(t, oc) ? I.restore + 'It’s on after all (' + esc(D.dueLabel(oc)) + ')' : I.x + 'Cancel this one (' + esc(D.dueLabel(oc)) + ')') + '</button>' : '') + (inMyDayView() && !t.holiday && dayItems(todayISO()).singles.concat(dayItems(todayISO()).spans.map(x => x.t)).includes(t) ? '<button type="button" data-tact="' + (hidToday(t) ? 'mdshow">' + I.sun + 'Bring back to My Day' : 'mdhide">' + I.eyeoff + 'Hide from My Day for today') + '</button>' : '') + '<button type="button" data-tact="totask">' + I.check + 'Make it a task</button><button type="button" data-tact="dup">' + I.steps + 'Duplicate</button><button type="button" class="danger" data-tact="del">' + I.trash + 'Delete event</button>';
      } else
      h += '<div class="mlabel">' + esc(trunc(unbr(t.title), 34)) + '</div>' +
        '<button type="button" data-tact="today">' + I.sun + 'Due today</button><button type="button" data-tact="tomorrow">' + I.cal + 'Due tomorrow</button>' +
        '<button type="button" data-tact="nextweek">' + I.cal + 'Due next week</button><button type="button" data-tact="weekend">' + I.cal + 'Due this weekend</button>' +
        (t.due ? '<button type="button" data-tact="nodate">' + I.x + 'Remove due date</button>' : '') +
        (t.recur && t.due ? '<button type="button" data-tact="skip">' + I.right + 'Skip this one (next: ' + esc(D.dueLabel(D.nextOccurrence(t.due, t.recur))) + ')</button>' : '') +
        '<div class="msep"></div><button type="button" data-tact="myday">' + I.sun + (md ? 'Remove from My Day' : 'Add to My Day') + '</button>' + (isMyDay(t) ? '<button type="button" data-tact="mdhide">' + I.eyeoff + 'Hide from My Day for today</button>' : hidToday(t) ? '<button type="button" data-tact="mdshow">' + I.sun + 'Bring back to My Day</button>' : '') +
        '<div class="mlabel">Move to list</div><select class="ctl" id="mTaskList" aria-label="Move to list">' + listOptions(t.listId) + '</select>' +
        (((listById(t.listId) || {}).sections || []).length ? '<div class="mlabel">Heading</div><select class="ctl" id="mTaskSection" aria-label="Move to heading"><option value="">No heading</option>' + listById(t.listId).sections.map(x => '<option value="' + x.id + '"' + (t.sectionId === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select>' : '') +
        '<button type="button" data-tact="dup">' + I.steps + 'Duplicate</button><button type="button" class="danger" data-tact="del">' + I.trash + 'Delete task</button>';
    } else if (type === 'list') {
      const l = listById(id); if (!l) { ui.menu = null; el.hidden = true; return; }
      const n = S.tasks.filter(t => t.listId === id).length;
      h += '<button type="button" data-mact="rename">' + I.edit + 'Rename list</button><div class="mlabel">Color</div><div style="display:flex;gap:6px;padding:4px 10px 8px">' +
        COLORS.map(c => '<button type="button" data-color="' + c + '" aria-label="Color ' + c + '" style="width:18px;height:18px;padding:0;border-radius:5px;background:' + c + ';outline:' + (l.color === c ? '2px solid var(--ink)' : 'none') + ';outline-offset:1px"></button>').join('') + '</div>' +
        (ui.menu.confirm ? '<button type="button" class="danger" data-mact="delete">' + I.trash + 'Click again: delete list' + (n ? ' and ' + n + ' task' + (n > 1 ? 's' : '') : '') + '</button>' : '<button type="button" class="danger" data-mact="askdelete">' + I.trash + 'Delete list</button>');
    } else {
      const g = groupById(id); if (!g) { ui.menu = null; el.hidden = true; return; }
      h += '<button type="button" data-mact="rename">' + I.edit + 'Rename group</button><div class="mlabel">Belongs to</div><select class="ctl" id="mArea" aria-label="Personal or work"><option value="personal"' + (g.area === 'personal' ? ' selected' : '') + '>Personal</option><option value="work"' + (g.area === 'work' ? ' selected' : '') + '>Work</option></select>' +
        (ui.menu.confirm ? '<button type="button" class="danger" data-mact="delete">' + I.trash + 'Delete group? Its lists are kept</button>' : '<button type="button" class="danger" data-mact="askdelete">' + I.trash + 'Delete group</button>');
    }
    el.innerHTML = h; el.hidden = false;
    const r = ui.menu.rect;
    el.style.left = Math.max(8, Math.min(r.left, window.innerWidth - el.offsetWidth - 8)) + 'px';
    el.style.top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - el.offsetHeight - 8)) + 'px';
  }

  function listOptions(sel) {
    let s = '';
    S.lists.filter(l => !l.groupId).forEach(l => s += '<option value="' + l.id + '"' + (l.id === sel ? ' selected' : '') + '>' + esc(l.name) + '</option>');
    return s;
  }
  function quickDate(k) {
    const t = new Date();
    if (k === 'today') return D.toISO(t);
    if (k === 'tomorrow') return D.toISO(D.addDays(t, 1));
    if (k === 'nextweek') return D.toISO(D.addDays(t, ((8 - t.getDay()) % 7) || 7));
    if (k === 'weekend') return D.toISO(t.getDay() === 6 ? t : D.addDays(t, (6 - t.getDay() + 7) % 7 || 7));
    return null;
  }
  function updateBadge() {
    try {
      if (!('setAppBadge' in navigator)) return;
      const T = todayISO(), n = S.tasks.filter(t => !t.done && !t.type && !notStarted(t) && t.due && t.due <= T && !hidToday(t)).length;
      if (n) navigator.setAppBadge(n).catch(() => { }); else navigator.clearAppBadge().catch(() => { });
    } catch (e) { }
  }
  let holdRender = false; // set while a typed date/time is committed, so a click that's on its way still lands (Dec 6, 2026)
  function render() { if (holdRender) return; renderSide(); renderMain(); renderDetail(); renderMenu(); }
  // On a phone, an open panel, drawer or sheet gets a history entry so the Back button closes it
  let backArmed = false;
  function panelOpen() { return !$('#detail').hidden || document.querySelector('.app').classList.contains('nav-open') || !$('#sheet').hidden || !$('#menu').hidden; }
  function syncBack() {
    if (!isPhone()) return;
    const open = panelOpen();
    if (open && !backArmed) { backArmed = true; try { history.pushState({ tallyPanel: 1 }, ''); } catch (e) { } }
    else if (!open && backArmed) { backArmed = false; try { if (history.state && history.state.tallyPanel) history.back(); } catch (e) { } }
  }

  /* ---------- quick add ---------- */
  const EVENT_WORDS = /\b(birthday|bday|b-day|anniversary)\b/i;
  function setQaEvent(on, day) {
    ui.qaEvent = !!on; ui.qaDate = on ? (day || null) : null;
    const b = $('#qaMode'); b.setAttribute('aria-pressed', String(ui.qaEvent));
    $('#qa').placeholder = ui.qaEvent ? 'Add an event' + (ui.qaDate ? ' on ' + D.dueLabel(ui.qaDate) : '') + (isPhone() ? '' : ', e.g. Dinner with Sam 7pm') : (isPhone() ? 'Add a task' : 'Add a task, e.g. dentist fri 3pm');
    updatePreview(); $('#qa').focus();
  }
  // Editing the title of an existing task or event: dates, times, repeats, reminders (and #lists, start dates for tasks)
  // typed into it are read like in the add box when you leave the title. A time or repeat on its own keeps the item's date.
  function parseTitleEdit(t) {
    if (!t || (t.type && !isEvent(t)) || t.holiday) return null;
    const v = (t.title || '').trim(); if (!v) return null;
    let p = D.parseQuick(v, isEvent(t) ? [] : S.lists, new Date(), isEvent(t) ? {} : { noRange: true });
    const found = p.dateTyped || p.time || p.recur || p.reminder || p.start || p.listId || p.end;
    if (!found || p.title === v) return null;
    if (!p.dateTyped && t.due) { // keep the date (and time) it already has; the new bits apply to it
      const p2 = D.parseQuick(v + ' ' + t.due + (t.time && !p.time ? ' ' + t.time : ''), isEvent(t) ? [] : S.lists, new Date(), isEvent(t) ? {} : { noRange: true });
      if (p2.due === t.due) p = Object.assign(p2, { title: p.title, keepTime: !p.time });
    }
    return p;
  }
  function applyTitleEdit(t) {
    const p = parseTitleEdit(t); if (!p) return false;
    snapshot();
    const oldDue = t.due, oldTime = t.time, said = [];
    t.title = p.title;
    if (p.due && p.due !== t.due) { t.due = p.due; said.push(D.dueLabel(p.due)); }
    if (p.time && !p.end && !p.keepTime && p.time !== t.time) { t.time = p.time; said.push(D.fmtTime(p.time)); }
    if (isEvent(t) && p.end) { t.end = p.end; t.time = null; said.push('to ' + D.dueLabel(p.end)); }
    if (p.recur) { t.recur = p.recur; said.push(D.recurText(p.recur).toLowerCase()); }
    if (p.reminder) { t.reminder = p.reminder; t.remRule = null; t.remindedFor = null; said.push('remind ' + D.reminderLabel(p.reminder)); }
    else if (t.due !== oldDue || t.time !== oldTime) { rebaseReminder(t, oldDue, oldTime); if (t.due !== oldDue || t.time !== oldTime) t.remindedFor = null; }
    if (!isEvent(t) && p.start) { t.start = p.start; said.push('starts ' + D.dueLabel(p.start)); }
    if (!isEvent(t) && p.listId && listById(p.listId)) { t.listId = p.listId; said.push('in ' + listById(p.listId).name); }
    save(); render();
    toast('Set: ' + (said.join(', ') || 'updated'), true);
    return true;
  }
  function quickParse(v) {
    const p = D.parseQuick(v, S.lists);
    // On the phone calendar, a task typed without a date lands on the day you picked
    if (ui.view === 'calendar' && !ui.search && isPhone() && ui.calPickShown && !ui.qaDate && (!p.due || p.dueFromTime) && !p.end) {
      p.due = ui.calPickShown; p.tokens = p.tokens.filter(x => x.kind !== 'date'); p.tokens.unshift({ kind: 'date', text: D.dueLabel(p.due) + (p.time ? ' ' + D.fmtTime(p.time) : '') });
    }
    const auto = EVENT_WORDS.test(v);
    p.isEvent = ui.qaEvent || auto || !!p.end;
    if (p.isEvent) {
      if (ui.qaDate && (!p.due || p.dueFromTime)) { p.due = ui.qaDate; p.tokens = p.tokens.filter(x => x.kind !== 'date'); }
      if (!p.due) p.due = todayISO();
      if (auto && !p.recur) { p.recur = { freq: 'year', interval: 1, anchorDay: D.fromISO(p.due).getDate() }; p.autoYear = true; }
      const thisYear = new Date().getFullYear();
      if (p.recur && p.recur.freq === 'year' && Number(p.due.slice(0, 4)) < thisYear) {
        p.since = Number(p.due.slice(0, 4));
        let d = p.due; while (d < todayISO()) d = D.nextOccurrence(d, p.recur);
        p.due = d; p.tokens = p.tokens.filter(x => x.kind !== 'date');
        p.tokens.unshift({ kind: 'date', text: D.dueLabel(p.due) });
        const age = Number(p.due.slice(0, 4)) - p.since;
        p.tokens.push({ kind: 'recur', text: (BDAY_WORDS.test(v) ? 'Turns ' : '') + age + (BDAY_WORDS.test(v) ? '' : ' years') });
      }
      p.tokens = p.tokens.filter(x => x.kind !== 'list' && x.kind !== 'start');
      if (!p.tokens.some(x => x.kind === 'date')) p.tokens.unshift({ kind: 'date', text: D.dueLabel(p.due) + (p.time ? ' ' + D.fmtTime(p.time) : '') });
      if (p.autoYear) p.tokens.push({ kind: 'recur', text: 'Every year' });
      p.tokens.unshift({ kind: 'event', text: 'Event' });
    }
    return p;
  }
  function updatePreview() {
    const v = $('#qa').value.trim(), el = $('#qaPreview');
    el.classList.toggle('idle', !v && !ui.qaEvent);
    if (!v && ui.qaEvent) { el.innerHTML = 'Adding an <b>event</b>' + (ui.qaDate ? ' on ' + esc(D.dueLabel(ui.qaDate)) : '') + '. It shows on your calendar without a checkbox. <button type="button" class="example" id="qaTaskMode">Add a task instead</button>'; return; }
    if (!v && koOn() && ui.view === 'korean' && !gSearch()) { el.innerHTML = 'Try <button type="button" class="example" data-ex="막상 = when it actually comes to it | 막상 해보니까 쉽더라 #Netflix">막상 = when it actually comes to it | 막상 해보니까 쉽더라 #Netflix</button>'; return; }
    if (!v) {
      el.innerHTML = 'Try <button type="button" class="example" data-ex="Pay rent every month on the 1st 9am">Pay rent every month on the 1st 9am</button> or <button type="button" class="example" data-ex="Call mom tomorrow 6pm">Call mom tomorrow 6pm</button>';
      return;
    }
    if (koOn() && !ui.qaEvent && (/^ko\s*:/i.test(v) || (ui.view === 'korean' && !gSearch()))) { el.innerHTML = koPreview(v); return; }
    const p = quickParse(v);
    const icon = { date: I.cal, recur: I.repeat, list: I.folder, warn: I.x, rem: I.bell, tag: I.tag, start: I.up, event: I.star };
    const defaultList = currentDefaultList();
    const toks = p.tokens.slice();
    if (!p.listId && !p.isEvent && S.lists.length > 1) toks.push({ kind: 'list', text: defaultList.name });
    el.innerHTML = '<span class="tok list" style="background:transparent;padding-left:0">' + esc(trunc(p.title, 60)) + '</span>' + toks.map(t => '<span class="tok ' + t.kind + '">' + icon[t.kind] + esc(t.text) + '</span>').join('') + '<span class="hint">Enter to add</span>';
  }
  function currentDefaultList() {
    if (ui.view.startsWith('list:')) { const l = listById(ui.view.slice(5)); if (l) return l; }
    return listById('inbox');
  }
  function addFromQuick() {
    const inp = $('#qa'), v0 = inp.value.trim();
    if (!v0) return;
    if (koOn() && !ui.qaEvent && (/^ko\s*:/i.test(v0) || (ui.view === 'korean' && !gSearch())) && koQuick(v0)) return;
    const wt = parseWaiting(v0), v = wt ? wt.rest : v0;
    const p = quickParse(v);
    const listId = p.isEvent ? 'inbox' : (p.listId || currentDefaultList().id);
    const t = newTask({ title: p.title, listId, due: p.due, recur: p.recur, reminder: p.reminder || null, tags: p.tags.length ? p.tags : undefined, start: p.isEvent ? null : (p.start || null), myDay: !p.isEvent && ui.view === 'myday' && !p.due ? todayISO() : null, type: p.isEvent ? 'event' : undefined, since: p.since || undefined, end: p.isEvent && p.end ? p.end : undefined, time: p.end ? null : p.time });
    if (wt && !p.isEvent) setWaiting(t, wt.who, 3);
    snapshot(); // allow undo of the add
    ui.undoStack[ui.undoStack.length - 1].s = JSON.stringify(Object.assign({}, S, { tasks: S.tasks.filter(x => x.id !== t.id) }));
    save(); inp.value = ''; updatePreview(); render();
    const l = listById(listId);
    if (p.isEvent) { if (ui.qaDate) setQaEvent(false); if (spanLen(t) && overlapToast(t)) return; toast('Event added \u00b7 ' + D.dueLabel(t.due) + (t.end ? ' to ' + D.dueLabel(t.end) : '') + (t.recur ? ', ' + D.recurText(t.recur).toLowerCase() : ''), true); return; }
    toast('Added to ' + l.name + (t.due ? ' · ' + D.dueLabel(t.due) + (t.time ? ' ' + D.fmtTime(t.time) : '') : ''), true);
  }

  /* ---------- events ---------- */
  function commitHeading(inp) {
    const id = ui.hEdit; ui.hEdit = null;
    const name = (inp.value || '').trim(), l = listById(ui.view.slice(5));
    if (l && name) {
      l.sections = l.sections || [];
      if (id === 'new') l.sections.push({ id: uid(), name }); else { const sc = l.sections.find(x => x.id === id); if (sc) sc.name = name; }
      save();
    }
    render();
  }
  function multiClick(id, range) {
    if (!ui.multi.size && ui.selected) ui.multi.add(ui.selected);
    if (range && ui.lastClick) {
      const ids = [...document.querySelectorAll('#content .task[data-id]')].map(r => r.dataset.id);
      const a = ids.indexOf(ui.lastClick), b = ids.indexOf(id);
      if (a >= 0 && b >= 0) ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => ui.multi.add(x)); else ui.multi.add(id);
    } else if (ui.multi.has(id)) ui.multi.delete(id); else ui.multi.add(id);
    ui.lastClick = id; ui.selected = null;
    renderMain(); renderDetail(); renderMultibar();
  }
  function renderMultibar() {
    const el = $('#multibar');
    [...ui.multi].forEach(id => { if (!taskById(id)) ui.multi.delete(id); });
    if (!ui.multi.size) { el.hidden = true; document.querySelectorAll('#content .task.msel').forEach(r => r.classList.remove('msel')); return; }
    el.hidden = false;
    el.innerHTML = '<strong>' + ui.multi.size + ' selected</strong>' +
      '<button type="button" data-mb="complete">' + I.check + 'Complete</button><button type="button" data-mb="today">Today</button><button type="button" data-mb="tomorrow">Tomorrow</button><button type="button" data-mb="nextweek">Next week</button><button type="button" data-mb="nodate">No date</button><button type="button" data-mb="myday">' + I.sun + 'My Day</button>' +
      '<select class="ctl" id="mbList" aria-label="Move selected to list"><option value="">Move to…</option>' + listOptions('') + '</select>' +
      '<button type="button" data-mb="delete" class="danger">' + I.trash + 'Delete</button><button type="button" data-mb="clear" aria-label="Clear selection">' + I.x + '</button>';
  }
  function multiAction(k, val) {
    const ts = [...ui.multi].map(taskById).filter(Boolean); if (!ts.length) return;
    snapshot(); const n = ts.length;
    if (k === 'complete') { if (ts.some(t => !t.done && !t.type)) playDone(); ts.forEach(t => { if (!t.done && !t.type) finishTask(t); }); }
    if (['today', 'tomorrow', 'nextweek'].includes(k)) ts.forEach(t => t.due = quickDate(k));
    if (k === 'nodate') ts.forEach(t => { t.due = null; t.time = null; t.recur = null; });
    if (k === 'myday') ts.forEach(t => t.myDay = todayISO());
    if (k === 'move') ts.forEach(t => { t.listId = val; t.sectionId = null; });
    if (k === 'delete') ts.forEach(t => trashTask(t));
    ui.multi.clear(); save(); render(); renderMultibar();
    toast({ complete: 'Completed ', today: 'Moved to today: ', tomorrow: 'Moved to tomorrow: ', nextweek: 'Moved to next week: ', nodate: 'Dates removed: ', myday: 'Added to My Day: ', move: 'Moved: ', delete: 'Moved to Recently deleted: ' }[k] + n + ' task' + (n === 1 ? '' : 's'), true);
  }
  function clearDropMarks() { document.querySelectorAll('.drop-before,.drop-target').forEach(x => x.classList.remove('drop-before', 'drop-target')); }
  function openTaskMenu(id, rect, occ) { ui.menu = { key: 'task:' + id, rect, occ: occ || null }; renderMenu(); }
  function setView(v) { if (document.activeElement && document.activeElement.matches && document.activeElement.matches('.ol-in')) document.activeElement.blur(); const sel = ui.selected && taskById(ui.selected); if (sel && isPaper(sel) !== paperView(v)) ui.selected = null; ui.view = v; ui.dayPanel = null; ui.awayPanel = false; if (ui.search) { ui.search = ''; $('#search').value = ''; } ui.menu = null; document.querySelector('.app').classList.remove('nav-open'); render(); }

  function bind() {
    $('#qa').addEventListener('input', updatePreview);
    $('#qa').addEventListener('keydown', e => { if (sug && sug.inp === e.target) return; // the [[ list takes the keys
      if (e.key === 'Enter') { e.preventDefault(); addFromQuick(); } if (e.key === 'Escape') { e.target.value = ''; updatePreview(); e.target.blur(); } });
    $('#qaMode').addEventListener('click', () => setQaEvent(!ui.qaEvent));
    $('#qaPreview').addEventListener('click', e => { if (e.target.id === 'qaTaskMode') { setQaEvent(false); return; } });
    $('#qaPreview').addEventListener('click', e => { if (e.target.closest('[data-help]')) { openSheet(); return; } const b = e.target.closest('[data-ex]'); if (b) { $('#qa').value = b.dataset.ex; updatePreview(); $('#qa').focus(); } });
    $('#search').addEventListener('input', e => { ui.search = e.target.value.trim(); ui.selected = null; renderSide(); renderMain(); renderDetail(); });
    $('#search').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); e.target.value = ''; ui.search = ''; e.target.blur(); render(); } });
    $('#menuToggle').addEventListener('click', () => { document.querySelector('.app').classList.toggle('nav-open'); syncBack(); });
    $('#scrim').addEventListener('click', () => { document.querySelector('.app').classList.remove('nav-open'); syncBack(); });
    if (PHONE_MQ) { const onMq = () => render(); if (PHONE_MQ.addEventListener) PHONE_MQ.addEventListener('change', onMq); else if (PHONE_MQ.addListener) PHONE_MQ.addListener(onMq); }
    // Swipe left/right on the phone calendar to change months
    let sw = null;
    // …and anywhere else on the phone to move between My Day, Calendar, All tasks, Notes and Important Documents
    const SWIPE_VIEWS = () => swipeOrder().list; // your order from Settings → Pages & swiping
    $('#content').addEventListener('touchstart', e => {
      sw = null;
      if (ui.search || !isPhone() || e.touches.length !== 1) return;
      if (e.target.closest('input, textarea, select, .ntabs, .lb-body')) return;
      const months = ui.view === 'calendar' && !!e.target.closest('.pcal');
      if (!months && SWIPE_VIEWS().indexOf(ui.view === 'notes-archive' ? 'notes' : ui.view) < 0) return;
      sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), months };
    }, { passive: true });
    $('#content').addEventListener('touchend', e => {
      if (!sw) return; const tch = e.changedTouches[0], dx = tch.clientX - sw.x, dy = tch.clientY - sw.y; const quick = Date.now() - sw.t < 700, months = sw.months; sw = null;
      if (!quick || Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      if (!months) {
        if (!$('#detail').hidden || !$('#menu').hidden || !$('#sheet').hidden) return;
        const i = SWIPE_VIEWS().indexOf(ui.view === 'notes-archive' ? 'notes' : ui.view), j = i + (dx < 0 ? 1 : -1);
        if (j < 0 || j >= SWIPE_VIEWS().length) return;
        setView(SWIPE_VIEWS()[j]);
        const c = $('#content'); c.classList.remove('swl', 'swr'); void c.offsetWidth; c.classList.add(dx < 0 ? 'swl' : 'swr'); c.scrollTop = 0;
        return;
      }
      const b = ui.calMonth; ui.calMonth = new Date(b.getFullYear(), b.getMonth() + (dx < 0 ? 1 : -1), 1); ui.calPick = null; renderMain(); updatePreview();
    }, { passive: true });
    try { const mo = new MutationObserver(() => syncBack()); ['#detail', '#sheet', '#menu'].forEach(sel => mo.observe($(sel), { attributes: true, attributeFilter: ['hidden'] })); mo.observe(document.querySelector('.app'), { attributes: true, attributeFilter: ['class'] }); } catch (e) { }
    // Android Back closes the open panel instead of leaving the app
    window.addEventListener('popstate', () => {
      backArmed = false;
      const app = document.querySelector('.app');
      let closed = false;
      if (app.classList.contains('nav-open')) { app.classList.remove('nav-open'); closed = true; }
      if (!$('#sheet').hidden && !ui.sheetLocked) { if (dismissSheet(true)) closed = true; else { backArmed = false; syncBack(); } }
      if (ui.menu) { ui.menu = null; renderMenu(); closed = true; }
      if (ui.selected || ui.dayPanel || ui.awayPanel) { ui.selected = null; ui.dayPanel = null; ui.awayPanel = false; ui.confirmDelete = false; renderMain(); renderDetail(); closed = true; }
      if (closed) syncBack();
    });

    document.addEventListener('keydown', e => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#qa').focus(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#search').focus(); $('#search').select(); }
      else if (!typing && e.key === '/') { e.preventDefault(); $('#search').focus(); }
      else if (!typing && (e.ctrlKey || e.metaKey) && !e.altKey && ((e.key.toLowerCase() === 'z' && e.shiftKey) || (e.key.toLowerCase() === 'y' && !e.shiftKey))) { e.preventDefault(); if (canRedo()) doRedo(); else toast('Nothing to redo'); }
      else if (!typing && (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'z') { e.preventDefault(); if (canUndo()) doUndo(); else toast('Nothing to undo'); }
      else if (!typing && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'j' || e.key === 'k')) {
        const rows = [...document.querySelectorAll('#content .task')]; if (!rows.length) return;
        e.preventDefault();
        let i = rows.findIndex(r => r.dataset.id === ui.selected);
        i = i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' || e.key === 'j' ? 1 : -1)));
        ui.selected = rows[i].dataset.id; ui.confirmDelete = false; renderMain(); renderDetail();
        const sel = document.querySelector('#content .task.sel'); if (sel) sel.scrollIntoView({ block: 'nearest' });
      }
      else if (!typing && (e.key === ' ' || e.key === 'x') && ui.selected && !e.target.closest('button,[role="button"]')) { e.preventDefault(); const t = taskById(ui.selected); if (t) completeTask(t); }
      else if (!typing && e.key === 'Delete' && ui.selected) { const t = taskById(ui.selected); if (t) { snapshot(); trashTask(t); save(); render(); toast('Moved to Recently deleted', true); } }
      else if (!typing && (e.key === 'q' || e.key === 'n')) { e.preventDefault(); $('#qa').focus(); }
      else if (!typing && e.key === '?') { e.preventDefault(); openSheet(); }
      else if (e.key === 'Escape' && !$('#sheet').hidden) dismissSheet(true);
      else if (e.key === 'Escape' && ui.multi.size) { ui.multi.clear(); renderMultibar(); }
      else if (!typing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); document.querySelectorAll('#content .task[data-id]').forEach(r => ui.multi.add(r.dataset.id)); ui.selected = null; renderMain(); renderDetail(); renderMultibar(); }
      else if (!typing && e.key === 'Delete' && ui.multi.size) { multiAction('delete'); }
      else if (e.key === 'Escape') { if (ui.menu) { ui.menu = null; renderMenu(); } else if (ui.editing) { ui.editing = null; renderSide(); } else if (ui.selected || ui.dayPanel) { ui.selected = null; ui.dayPanel = null; ui.confirmDelete = false; render(); } }
    });

    // sidebar
    $('#sideBody').addEventListener('click', e => {
      const sc = e.target.closest('[data-scope]'); if (sc) { S.settings.scope = sc.dataset.scope; save(); if (ui.view.startsWith('list:') && !listInScope(listById(ui.view.slice(5)))) ui.view = 'myday'; render(); return; }
      const mb = e.target.closest('[data-menu]'); if (mb) { e.stopPropagation(); ui.menu = ui.menu && ui.menu.key === mb.dataset.menu ? null : { key: mb.dataset.menu, rect: mb.getBoundingClientRect() }; renderMenu(); return; }
      const gt = e.target.closest('[data-gtoggle]'); if (gt) { ui.collapsed[gt.dataset.gtoggle] = !ui.collapsed[gt.dataset.gtoggle]; renderSide(); return; }
      if (e.target.closest('[data-moretoggle]')) { const more = MOD_VIEWS.filter(v => !morePinned().includes(v)), wasOpen = moreOpen() || more.includes(ui.view); ui.moreOpen = !wasOpen; if (wasOpen && more.includes(ui.view)) setView('myday'); else renderSide(); return; }
      const nl = e.target.closest('[data-newlist]'); if (nl) { ui.editing = { type: 'newlist', groupId: nl.dataset.newlist || null }; if (nl.dataset.newlist) ui.collapsed[nl.dataset.newlist] = false; renderSide(); return; }
      if (e.target.closest('#newGroup')) { ui.editing = { type: 'newgroup' }; renderSide(); return; }
      if (e.target.closest('#syncSignIn')) { openSignIn(); return; }
      if (e.target.closest('#syncRetry')) { if (syncReady()) refreshPull(); else { const u = sync.user; sync.user = null; onSignedIn(u); } return; }
      if (e.target.closest('#copyBackup')) {
        (async () => {
          const dir = folderOK() ? await lbDir() : null;
          if (!dir) { if (folderOK()) { openBackups(); return; } await downloadBackup(); toast('Backup downloaded'); return; }
          try { if ((await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('not allowed to use the folder'); await writeToFolder(dir); toast('Backup saved to ' + dir.name); }
          catch (err) { toast('Couldn’t save: ' + (err.message || err)); }
        })();
        return;
      }
      const nv = e.target.closest('[data-view]'); if (nv) setView(nv.dataset.view);
    });
    $('#sideBody').addEventListener('keydown', e => {
      if (e.target.id === 'navEdit') {
        if (e.key === 'Enter') commitNavEdit(e.target.value);
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.nav-item[data-view]')) { e.preventDefault(); setView(e.target.dataset.view); }
    });
    $('#sideBody').addEventListener('focusout', e => { if (e.target.id === 'navEdit') setTimeout(() => { if (ui.editing) commitNavEdit(e.target.value); }, 0); });

    // menu
    // Click anywhere outside an open menu (Settings included) closes it; changes there are already saved
    document.addEventListener('pointerdown', e => { if (ui.menu && !e.target.closest('#menu') && !e.target.closest('[data-menu]')) { ui.menu = null; renderMenu(); } }, true);
    document.addEventListener('click', e => { if (ui.menu && e.target.isConnected && !e.target.closest('#menu') && !e.target.closest('[data-menu]')) { ui.menu = null; renderMenu(); } });
    $('#menu').addEventListener('click', e => {
      if (!ui.menu) return;
      const [type, id] = ui.menu.key.split(':');
      const jy = e.target.closest('[data-jyear]'); if (jy) { ui.menu.year = (ui.menu.year || (ui.calMonth || new Date()).getFullYear()) + Number(jy.dataset.jyear); renderMenu(); return; }
      const jm = e.target.closest('[data-jmonth]'); if (jm) { ui.calMonth = new Date(ui.menu.year || (ui.calMonth || new Date()).getFullYear(), Number(jm.dataset.jmonth), 1); ui.menu = null; renderMenu(); renderMain(); if (ui.awayPanel) renderDetail(); return; }
      const tp = e.target.closest('[data-theme-pick]'); if (tp) { S.settings.theme = tp.dataset.themePick; save(); applyTheme(); renderMenu(); return; }
      const md = e.target.closest('[data-mode]'); if (md) { S.settings.mode = md.dataset.mode; save(); applyTheme(); renderMenu(); return; }
      const ma = e.target.closest('[data-mact]');
      const ws = e.target.closest('[data-wstart]'); if (ws) { S.settings.weekStart = Number(ws.dataset.wstart); save(); renderMenu(); renderMain(); return; }
      const hc = e.target.closest('[data-holc]'); if (hc) { const h = holSettings(); h[hc.dataset.holc] = !h[hc.dataset.holc]; S.settings.hol = h; delete S.settings.holidays; save(); renderMenu(); renderMain(); if (h[hc.dataset.holc]) refreshHolidays(true); return; }
      const tcb = e.target.closest('[data-tcolor]'); if (tcb) { const [k, cn] = tcb.dataset.tcolor.split(':'); S.settings.typeColors = Object.assign({}, S.settings.typeColors, { [k]: cn }); save(); applyTypeColors(); renderMenu(); renderMain(); return; }
      if (ma && ma.dataset.mact === 'bdayrem') { S.settings.bdayRemind = S.settings.bdayRemind === false ? true : false; save(); renderMenu(); pushRefresh(false); return; }
      if (ma && ma.dataset.mact === 'emailtasks') { ui.menu = null; renderMenu(); openEmailTasks(); return; }
      if (ma && ma.dataset.mact === 'applock') { const on = !appLockWanted(); if (!on && !vault.key) { ui.menu = null; renderMenu(); toast('Unlock first, then turn the lock off.'); return; } try { localStorage.setItem(APPLOCK_KEY, on ? '1' : '0'); } catch (x) { } renderMenu(); toast(on ? 'Tally will ask for your passphrase when it opens' : 'Tally opens without a passphrase on this device'); return; }
      if (ma && ma.dataset.mact === 'donesound') { S.settings.doneSound = S.settings.doneSound === false; save(); renderMenu(); if (S.settings.doneSound) playDone(); return; }
      if (ma && ma.dataset.mact === 'autorem') { S.settings.autoRemind = !S.settings.autoRemind; save(); renderMenu(); pushRefresh(false); return; }
      if (ma && ma.dataset.mact === 'notif') { askNotif(); return; }
      if (ma && ma.dataset.mact === 'phonenotif') { phoneNotifTap(); return; }
      if (ma && ma.dataset.mact === 'exactalarm') { try { NATIVE_LN.changeExactNotificationSetting().then(() => { nativeSchedule(); }); } catch (e) { } toast('Switch on “Allow setting alarms and reminders”, then come back'); return; }
      if (ma && ma.dataset.mact === 'signin') { ui.menu = null; renderMenu(); openSignIn(); return; }
      if (ma && ma.dataset.mact === 'signout') { ui.menu = null; renderMenu(); signOut(); return; }
      if (ma && ma.dataset.mact === 'fresh') {
        if (!ui.menu.fresh) { ui.menu.fresh = true; renderMenu(); return; }
        snapshot();
        S.lists.filter(l => !l.system).map(l => l.id).forEach(trashList);
        S.tasks.slice().forEach(t => trashTask(t));
        ui.view = 'myday'; ui.selected = null; ui.menu = null; save(); render();
        toast('All clear. Everything is in Recently deleted for ' + TRASH_DAYS + ' days.', true); return;
      }
      if (ma && ma.dataset.mact === 'feed') { ui.menu = null; renderMenu(); openFeed(); return; }
      if (ma && ma.dataset.mact === 'restore') { ui.menu = null; renderMenu(); openRestore(); return; }
      const ta = e.target.closest('[data-tact]');
      if (ta && type === 'task') {
        const t = taskById(id); const k = ta.dataset.tact; snapshot();
        if (['today', 'tomorrow', 'nextweek', 'weekend'].includes(k)) { const wd = t.due; t.due = quickDate(k); rebaseReminder(t, wd, t.time); toast('Due ' + D.dueLabel(t.due), true); }
        if (k === 'nodate') { t.due = null; t.time = null; t.recur = null; toast('Due date removed', true); }
        if (k === 'myday') t.myDay = t.myDay === todayISO() ? null : todayISO();
        if (k === 'mdhide') { setHidden(t, true); toast('Hidden from My Day until tomorrow, reminders too', true); }
        if (k === 'mdshow') { setHidden(t, false); toast('Back in My Day', true); }
        if (k === 'totask') { delete t.type; toast('Now a task', true); }
        if (k === 'skip') { ui.menu = null; renderMenu(); skipTask(t); return; }
        if (k === 'evoff') evToggleOff(t, ta.dataset.occ);
        if (k === 'dup') { const c2 = JSON.parse(JSON.stringify(t)); c2.id = uid(); c2.createdAt = Date.now(); c2.order = (t.order ?? t.createdAt) + 0.5; c2.steps.forEach(x => x.id = uid()); c2.remindedFor = null; S.tasks.push(c2); toast('Duplicated', true); }
        if (k === 'del') { trashTask(t); toast('Moved to Recently deleted', true); }
        ui.menu = null; save(); render(); return;
      }
      const c = e.target.closest('[data-color]'); if (c) { listById(id).color = c.dataset.color; save(); render(); return; }
      const a = e.target.closest('[data-mact]'); if (!a) return;
      const act = a.dataset.mact;
      if (act === 'rename') { ui.editing = { type, id }; ui.menu = null; if (type === 'list') { const l = listById(id); if (l.groupId) ui.collapsed[l.groupId] = false; } render(); }
      if (act === 'askdelete') { ui.menu.confirm = true; renderMenu(); }
      if (act === 'delete') {
        snapshot();
        if (type === 'list') trashList(id);
        else { S.lists.forEach(l => { if (l.groupId === id) l.groupId = null; }); S.groups = S.groups.filter(g => g.id !== id); }
        if (ui.selected && !taskById(ui.selected)) ui.selected = null;
        ui.menu = null; save(); render(); toast(type === 'list' ? 'List moved to Recently deleted' : 'Group deleted. Its lists were kept.', true);
      }
    });
    $('#menu').addEventListener('change', e => {
      if (!ui.menu) return;
      const [, id] = ui.menu.key.split(':');
      if (e.target.id === 'mGroup') { listById(id).groupId = e.target.value || null; save(); render(); }
      if (e.target.id === 'jDate' && e.target.value) { const d = D.fromISO(e.target.value); ui.calMonth = new Date(d.getFullYear(), d.getMonth(), 1); ui.dayPanel = e.target.value; ui.awayPanel = false; ui.selected = null; ui.menu = null; renderMenu(); renderMain(); renderDetail(); return; }
      if (e.target.id === 'mTaskSection') { snapshot(); taskById(id).sectionId = e.target.value || null; ui.menu = null; save(); render(); return; }
      if (e.target.id === 'mTaskList') { snapshot(); taskById(id).sectionId = null; taskById(id).listId = e.target.value; ui.menu = null; save(); render(); toast('Moved to ' + listById(e.target.value).name, true); return; }
      if (e.target.id === 'mArea') { groupById(id).area = e.target.value; save(); render(); }
    });

    // main list
    const content = $('#content');
    content.addEventListener('click', e => {
      const dt = e.target.closest('[data-done-toggle]'); if (dt) { const kk = dt.dataset.doneToggle; ui.showDone[kk] = dt.getAttribute('aria-expanded') !== 'true'; renderMain(); return; }
      const cal = e.target.closest('[data-cal]'); if (cal) { const n = Number(cal.dataset.cal); const b = ui.calMonth; ui.calMonth = n === 0 ? null : new Date(b.getFullYear(), b.getMonth() + n, 1); ui.calPick = null; renderMain(); updatePreview(); return; }
      const pk = e.target.closest('[data-pick]'); if (pk) { ui.calPick = pk.dataset.pick; const d = D.fromISO(ui.calPick); if (d.getMonth() !== ui.calMonth.getMonth()) ui.calMonth = new Date(d.getFullYear(), d.getMonth(), 1); renderMain(); updatePreview(); return; }
      const lgb = e.target.closest('[data-legend]'); if (lgb) { const hd = S.settings.calHide = Object.assign({}, S.settings.calHide); hd[lgb.dataset.legend] = !hd[lgb.dataset.legend]; save(); renderMain(); return; }
      const jmb = e.target.closest('[data-menu="jump:"]'); if (jmb) { e.stopPropagation(); ui.menu = ui.menu && ui.menu.key === 'jump:' ? null : { key: 'jump:', rect: jmb.getBoundingClientRect() }; renderMenu(); return; }
      const dop = e.target.closest('[data-dayopen]');
      if (dop) { const iso = dop.dataset.dayopen; ui.selected = null; ui.dayPanel = iso; if (ui.view !== 'calendar' || ui.search) { if (ui.search) { ui.search = ''; $('#search').value = ''; } ui.view = 'calendar'; ui.calMonth = new Date(D.fromISO(iso).getFullYear(), D.fromISO(iso).getMonth(), 1); } render(); return; }
      const dayCell = e.target.closest('.cal-day[data-day]');
      if (dayCell && ui.calDragAt && Date.now() - ui.calDragAt < 400) return; // the click that ends a drag across days
      if (dayCell && !e.target.closest('.cchip, .cbar')) { ui.selected = null; ui.awayPanel = false; ui.dayPanel = dayCell.dataset.day; renderMain(); renderDetail(); const ta = document.querySelector('#detail .ol-in'); if (ta) ta.focus(); return; }
      const oc = e.target.closest('[data-open]'); if (oc) { ui.evOcc = oc.dataset.from || null; ui.dayPanel = null; ui.awayPanel = false; ui.selected = oc.dataset.open; ui.confirmDelete = false; renderDetail(); return; }
      const tv = e.target.closest('[data-tagview]'); if (tv) { e.stopPropagation(); setView('tag:' + tv.dataset.tagview); return; }
      if (e.target.closest('[data-more-done]')) { ui.doneLimit = (ui.doneLimit || 200) + 300; renderMain(); return; }
      const rl = e.target.closest('[data-restore-list]'); if (rl) { snapshot(); restoreList(rl.dataset.restoreList); save(); render(); toast('List restored', true); return; }
      const rt = e.target.closest('[data-restore-task]'); if (rt) { snapshot(); restoreTask(rt.dataset.restoreTask); save(); render(); toast('Task restored', true); return; }
      const fl = e.target.closest('[data-forever-list], [data-forever-task]');
      if (fl) {
        if (!fl.dataset.sure) { fl.dataset.sure = '1'; fl.textContent = 'Click again to delete forever'; return; }
        snapshot();
        if (fl.dataset.foreverList) { const id = fl.dataset.foreverList; S.trash.lists = S.trash.lists.filter(l => l.id !== id); S.trash.tasks = S.trash.tasks.filter(t => t.deletedWithList !== id); }
        else S.trash.tasks = S.trash.tasks.filter(t => t.id !== fl.dataset.foreverTask);
        save(); render(); toast('Deleted forever', true); return;
      }
      const hr = e.target.closest('[data-hrename]'); if (hr) { ui.hEdit = hr.dataset.hrename; renderMain(); return; }
      const hdel = e.target.closest('[data-hdel]');
      if (hdel) { const l = listById(ui.view.slice(5)); snapshot(); l.sections = (l.sections || []).filter(x => x.id !== hdel.dataset.hdel); S.tasks.forEach(t => { if (t.sectionId === hdel.dataset.hdel) t.sectionId = null; }); save(); render(); toast('Heading removed. Its tasks are kept.', true); return; }
      const rowEl = e.target.closest('.task[data-id]');
      if (rowEl && (e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest('.check')) { e.preventDefault(); multiClick(rowEl.dataset.id, e.shiftKey); return; }
      if (rowEl && ui.multi.size && !e.target.closest('[data-act="more"]')) { ui.multi.clear(); renderMultibar(); }
      if (e.target.closest('[data-resched]')) { snapshot(); const T = todayISO(); let n = 0; open().forEach(t => { if (isLate(t) && !hidToday(t)) { t.due = T; n++; } }); save(); render(); toast(n + ' task' + (n === 1 ? '' : 's') + ' moved to today', true); return; }
      const mt = e.target.closest('[data-mdtog]');
      if (mt) { const di = dayItems(todayISO()), ev = di.singles.concat(di.spans.map(x => x.t)).find(x => hidKey(x) === mt.dataset.mdtog); if (ev) { const on = mt.dataset.mdon === 'mdhide'; snapshot(); setHidden(ev, on); save(); render(); toast(on ? 'Hidden from My Day until tomorrow' + (ev.holiday ? '' : ', reminders too') : 'Back in My Day', true); } return; }
      const row = e.target.closest('.task'); if (!row) return;
      const t = taskById(row.dataset.id); const act = e.target.closest('[data-act]'); if (!act) return;
      if (act.dataset.act === 'more') { e.stopPropagation(); openTaskMenu(t.id, act.getBoundingClientRect(), row.dataset.occ); return; }
      if (act.dataset.act === 'toggle') completeTask(t);
      else if (act.dataset.act === 'skip') skipTask(t);
      else if (act.dataset.act === 'followed') { snapshot(); followedUp(t); save(); render(); toast(t.waiting.nudge ? 'Nice. Next nudge ' + D.dueLabel(t.waiting.nudge) + '.' : 'Noted.', true); }
      else if (act.dataset.act === 'myday') { t.myDay = t.myDay === todayISO() ? null : todayISO(); save(); render(); }
      else if (act.dataset.act === 'mdhide') { snapshot(); setHidden(t, true); save(); render(); toast('Hidden from My Day until tomorrow, reminders too', true); }
      else if (act.dataset.act === 'mdshow') { snapshot(); setHidden(t, false); save(); render(); toast('Back in My Day', true); }
      else if (act.dataset.act === 'open') { ui.evOcc = (act.closest('[data-occ]') || { dataset: {} }).dataset.occ || null; ui.selected = ui.selected === t.id ? null : t.id; ui.confirmDelete = false; renderMain(); renderDetail(); }
    });
    content.addEventListener('keydown', e => { if (e.target.id === 'hEdit') { if (e.key === 'Enter') commitHeading(e.target); if (e.key === 'Escape') { e.stopPropagation(); ui.hEdit = null; renderMain(); } } });
    content.addEventListener('focusout', e => { if (e.target.id === 'hEdit') setTimeout(() => { if (ui.hEdit) commitHeading(e.target); }, 0); });
    $('#viewActions').addEventListener('click', e => {
      if (e.target.closest('[data-hadd]')) { ui.hEdit = 'new'; renderMain(); return; }
      const av = e.target.closest('[data-view]'); if (av) { setView(av.dataset.view); return; }
      if (e.target.closest('[data-newlistmain]')) { openNewList(); return; }
      const et = e.target.closest('[data-empty-trash]');
      if (et) {
        if (!et.dataset.sure) { et.dataset.sure = '1'; et.textContent = 'Click again to empty'; et.classList.add('danger-btn'); return; }
        snapshot(); S.trash = { tasks: [], lists: [] }; save(); render(); toast('Recently deleted emptied', true);
      }
    });
    $('#viewActions').addEventListener('change', e => { if (e.target.id === 'listSort') { const l = listById(ui.view.slice(5)); l.sort = e.target.value === 'default' ? undefined : e.target.value; save(); renderMain(); } });
    let wheelAcc = 0, wheelAt = 0;
    content.addEventListener('wheel', e => {
      if (ui.view !== 'calendar' || ui.search || !e.target.closest('.calwrap')) return;
      e.preventDefault();
      wheelAcc -= e.deltaY; // scroll up = later months, down = earlier
      const now = Date.now();
      if (Math.abs(wheelAcc) < 40 || now - wheelAt < 350) return;
      const b = ui.calMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      ui.calMonth = new Date(b.getFullYear(), b.getMonth() + (wheelAcc > 0 ? 1 : -1), 1);
      wheelAcc = 0; wheelAt = now; renderMain();
    }, { passive: false });
    content.addEventListener('contextmenu', e => {
      const row = e.target.closest('.task'); if (!row) return;
      e.preventDefault(); openTaskMenu(row.dataset.id, { left: e.clientX, bottom: e.clientY }, row.dataset.occ);
    });
    // drag and drop: onto a sidebar list to move, or within an undated list section to reorder
    // Calendar: drag a chip or bar to another day; drag a bar's right edge to change its end date
    content.addEventListener('dragstart', e => {
      const rs = e.target.closest('[data-resize]'), dg = !rs && e.target.closest('[data-drag]');
      if (!rs && !dg) return;
      e.stopPropagation();
      ui.calDrag = rs ? { id: rs.dataset.resize, mode: 'resize' } : { id: dg.dataset.drag, mode: 'move', from: dg.dataset.from };
      (rs ? rs.closest('.cbar') : dg).classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', ui.calDrag.id); e.dataTransfer.effectAllowed = 'move'; } catch (err) { }
    }, true);
    content.addEventListener('dragover', e => {
      if (!ui.calDrag) return;
      const cell = e.target.closest('.cal-day[data-day]'); if (!cell) return;
      e.preventDefault(); document.querySelectorAll('.cal-day.drop-target').forEach(x => x !== cell && x.classList.remove('drop-target')); cell.classList.add('drop-target');
    }, true);
    content.addEventListener('drop', e => {
      if (!ui.calDrag) return;
      const cell = e.target.closest('.cal-day[data-day]'); const cd = ui.calDrag; ui.calDrag = null;
      if (!cell) return;
      e.preventDefault(); e.stopPropagation();
      const t = taskById(cd.id), iso = cell.dataset.day; if (!t) return;
      snapshot();
      if (cd.mode === 'resize') {
        if (iso <= t.due) delete t.end; else { t.end = iso; t.time = null; }
        save(); render(); if (!overlapToast(t)) toast(t.end ? t.title + ': now until ' + D.dueLabel(t.end) : t.title + ': now one day', true); return;
      }
      const from = cd.from || t.due, delta = D.diffDays(D.fromISO(iso), D.fromISO(from)); if (!delta) { render(); return; }
      // A finished task sits on the day it was ticked off (Dec 10 fix): dragging it changes that day, same time of day; the due date stays
      if (t.done && !isEvent(t)) {
        const d = new Date(t.doneAt || D.parseLocalDT(from + 'T12:00')); d.setDate(d.getDate() + delta);
        t.doneAt = d.getTime(); t.updatedAt = Date.now();
        save(); render(); toast('Marked done on ' + D.dueLabel(iso), true); return;
      }
      // Only the date changes: time, length, reminder (same time before), notes, color and everything else stay.
      // A repeating event: just the date you dragged moves (Dec 2026); the toast offers to move the whole series instead.
      if (isEvent(t) && t.recur) {
        const one = moveOneDate(t, from, iso), step = ui.undoStack[ui.undoStack.length - 1];
        save(); render();
        if (!(spanLen(one) && overlapToast(one))) toast('Moved ' + D.dueLabel(from) + ' only, to ' + D.dueLabel(iso) + '. The rest of the series stays.', true,
          { label: 'Move all of them', fn: () => { if (ui.undoStack[ui.undoStack.length - 1] !== step) return toast('Something else changed since, so the series wasn’t moved'); doUndo(); const s = taskById(t.id); if (!s) return; snapshot(); shiftSeries(s, delta); save(); render(); toast('Moved the whole series by ' + Math.abs(delta) + ' day' + (Math.abs(delta) === 1 ? '' : 's') + (delta < 0 ? ' earlier' : ' later'), true); } });
        return;
      }
      if (t.recur && (t.recur.freq === 'month' || t.recur.freq === 'year') && !t.recur.monthDay && !t.recur.anchorDay) t.recur = Object.assign({}, t.recur, { anchorDay: D.fromISO(t.due).getDate() });
      const L = spanLen(t), nextBefore = t.recur ? D.nextOccurrence(t.due, t.recur) : null;
      const wasDue = t.due; t.due = D.toISO(D.addDays(D.fromISO(t.due), delta)); rebaseReminder(t, wasDue, t.time);
      if (L) t.end = D.toISO(D.addDays(D.fromISO(t.due), L));
      // A repeating task: its repeat rule (the 10th of each month, every Tuesday…) is kept, so later ones stay on schedule
      t.remindedFor = null; t.updatedAt = Date.now();
      save(); render();
      const keeps = t.recur && D.nextOccurrence(t.due, t.recur) === nextBefore;
      if (!(L && overlapToast(t))) toast('Moved to ' + D.dueLabel(t.due) + (t.recur ? (keeps ? '. Later repeats stay on schedule.' : '. Later repeats follow from the new date.') : ''), true);
    }, true);
    content.addEventListener('dragend', () => { if (ui.calDrag) { ui.calDrag = null; } document.querySelectorAll('.cal-day.drop-target, .dragging').forEach(x => x.classList.remove('drop-target', 'dragging')); }, true);
    content.addEventListener('dragstart', e => {
      const row = e.target.closest('.task[draggable="true"]'); if (!row) return;
      ui.drag = row.dataset.id; row.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', row.dataset.id); e.dataTransfer.effectAllowed = 'move'; } catch (err) { }
    });
    content.addEventListener('dragend', () => { ui.drag = null; document.querySelectorAll('.dragging,.drop-target,.drop-before').forEach(x => x.classList.remove('dragging', 'drop-target', 'drop-before')); });
    content.addEventListener('dragover', e => {
      const dragged = ui.drag && taskById(ui.drag); if (!dragged) return;
      const hd = e.target.closest('[data-hdrop]');
      if (hd && !e.target.closest('.task')) { e.preventDefault(); clearDropMarks(); hd.classList.add('drop-target'); return; }
      const row = e.target.closest('.task'); const cont = row && row.closest('[data-reorder], [data-section]');
      if (!row || !cont || row.dataset.id === ui.drag) return;
      const target = taskById(row.dataset.id); if (!target || dragged.listId !== target.listId) return;
      if (dragged.due && cont.dataset.section === undefined) return; // dated tasks sort by date
      e.preventDefault(); clearDropMarks(); row.classList.add('drop-before');
    });
    content.addEventListener('drop', e => {
      const dragged = ui.drag && taskById(ui.drag); if (!dragged) return;
      const hd = e.target.closest('[data-hdrop]');
      if (hd && !e.target.closest('.task')) { e.preventDefault(); snapshot(); dragged.sectionId = hd.dataset.hdrop || null; ui.drag = null; save(); render(); return; }
      const row = e.target.closest('.task'); const cont = row && row.closest('[data-reorder], [data-section]'); if (!row || !cont) return;
      e.preventDefault(); snapshot();
      if (cont.dataset.section !== undefined) dragged.sectionId = cont.dataset.section || null;
      if (cont.dataset.reorder) {
        const ids = [...cont.querySelectorAll('.task')].map(x => x.dataset.id).filter(id => id !== ui.drag);
        ids.splice(ids.indexOf(row.dataset.id), 0, ui.drag);
        ids.forEach((id, i) => { const t = taskById(id); if (t) t.order = i; });
      }
      ui.drag = null; save(); render();
    });
    $('#sideBody').addEventListener('dragover', e => {
      const li = e.target.closest('.nav-item[data-view^="list:"]'); if (!li || !ui.drag) return;
      e.preventDefault(); document.querySelectorAll('.drop-target').forEach(x => x.classList.remove('drop-target')); li.classList.add('drop-target');
    });
    $('#sideBody').addEventListener('dragleave', e => { const li = e.target.closest('.nav-item'); if (li) li.classList.remove('drop-target'); });
    $('#sideBody').addEventListener('drop', e => {
      const li = e.target.closest('.nav-item[data-view^="list:"]'); if (!li || !ui.drag) return;
      e.preventDefault(); const t = taskById(ui.drag), lid = li.dataset.view.slice(5);
      if (t && t.listId !== lid) { snapshot(); t.listId = lid; save(); render(); toast('Moved to ' + listById(lid).name, true); }
      ui.drag = null;
    });
    // Calendar: press on a day and drag across others to add an event that spans them (a vacation, a trip)
    let calSel = null;
    const calPaint = () => content.querySelectorAll('.cal-day[data-day]').forEach(c => c.classList.toggle('rangesel', !!calSel && calSel.moved && c.dataset.day >= calSel.lo && c.dataset.day <= calSel.hi));
    content.addEventListener('mousedown', e => {
      if (e.button !== 0 || ui.view !== 'calendar' || isPhone()) return;
      const c = e.target.closest('.cal-day[data-day]'); if (!c || e.target.closest('.cchip, .cbar, button, a, input, textarea, select')) return;
      calSel = { a: c.dataset.day, lo: c.dataset.day, hi: c.dataset.day, moved: false }; e.preventDefault(); // no text selection while dragging
    });
    document.addEventListener('mousemove', e => {
      if (!calSel) return; if (!(e.buttons & 1)) { calSel = null; calPaint(); return; }
      const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest && el.closest('.cal-day[data-day]'); if (!c) return;
      const d = c.dataset.day, lo = d < calSel.a ? d : calSel.a, hi = d < calSel.a ? calSel.a : d;
      if (lo !== calSel.lo || hi !== calSel.hi) { calSel.lo = lo; calSel.hi = hi; calSel.moved = lo !== hi; calPaint(); }
    });
    document.addEventListener('mouseup', () => {
      if (!calSel) return; const s = calSel; calSel = null; calPaint(); if (!s.moved) return;
      ui.calDragAt = Date.now(); snapshot();
      const t = newTask({ title: 'New event', listId: 'inbox', due: s.lo, end: s.hi, type: 'event', time: null });
      save(); ui.dayPanel = null; ui.awayPanel = false; ui.selected = t.id; ui.confirmDelete = false; render();
      const ti = $('#dTitle'); if (ti) { ti.focus(); ti.select(); }
      toast('Event added · ' + D.dueLabel(s.lo) + ' to ' + D.dueLabel(s.hi) + '. Type its name.', true);
    });
    content.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act="open"]')) { e.preventDefault(); e.target.click(); } });

    // detail
    const det = $('#detail');
    det.addEventListener('click', e => {
      const t = taskById(ui.selected);
      const dopen = e.target.closest('[data-open]'); if (dopen && !t) { ui.selected = dopen.dataset.open; render(); return; }
      if (!t) {
        if (e.target.closest('[data-dact="close"]')) { ui.dayPanel = null; ui.awayPanel = false; render(); return; }
        const row = e.target.closest('.task[data-id]');
        if (row && e.target.closest('[data-act="toggle"]')) { completeTask(taskById(row.dataset.id)); return; }
        if (row) { ui.evOcc = row.dataset.occ || null; ui.selected = row.dataset.id; render(); }
        return;
      }
      const ec = e.target.closest('[data-evcolor]'); if (ec) { if (ec.dataset.evcolor) t.color = ec.dataset.evcolor; else delete t.color; save(); render(); return; }
      if (e.target.closest('[data-dact="noend"]')) { delete t.end; save(); render(); return; }
      const a = e.target.closest('[data-dact]');
      if (a) {
        const k = a.dataset.dact;
        if (k === 'close') { ui.selected = null; render(); }
        if (k === 'skip') { skipTask(t); return; }
        if (k === 'toevent') { snapshot(); t.type = 'event'; t.listId = 'inbox'; t.start = null; t.myDay = null; if (!t.due) t.due = todayISO(); save(); render(); toast('Now an event', true); }
        if (k === 'totask') { snapshot(); delete t.type; save(); render(); toast('Now a task', true); }
        if (k === 'meetnotes') { openMeetNotes(t, a.dataset.day); return; }
        if (k === 'evoff') { snapshot(); evToggleOff(t, a.dataset.day); save(); render(); return; }
        if (k === 'toggle') completeTask(t);
        if (k === 'myday') { t.myDay = t.myDay === todayISO() ? null : todayISO(); save(); render(); }
        if (k === 'cleardue') { t.due = null; t.time = null; t.recur = null; save(); render(); }

        if (k === 'nodel') { ui.confirmDelete = false; renderDetail(); }
        if (k === 'del' || k === 'askdel') { snapshot(); trashTask(t); ui.confirmDelete = false; save(); render(); toast('Moved to Recently deleted', true); }
        return;
      }
      const sd = e.target.closest('[data-sdate]'); if (sd) { t.start = sd.dataset.sdate === 'clear' ? null : quickDate(sd.dataset.sdate); save(); render(); return; }
      const qd = e.target.closest('[data-qdate]'); if (qd) { const wd = t.due; t.due = quickDate(qd.dataset.qdate); rebaseReminder(t, wd, t.time); save(); render(); return; }
      const rb = e.target.closest('[data-rem]'); if (rb) { if (rb.dataset.rem === 'clear') { t.reminder = null; t.remRule = null; t.remindedFor = null; } else presetReminder(t, rb.dataset.rem); save(); render(); return; }
      const st = e.target.closest('[data-sact]');
      if (st) {
        const sid = st.closest('[data-step]').dataset.step;
        if (st.dataset.sact === 'toggle') { const s = t.steps.find(x => x.id === sid); s.done = !s.done; }
        else t.steps = t.steps.filter(x => x.id !== sid);
        save(); render();
      }
    });
    det.addEventListener('input', e => {
      if (e.target.id === 'dayNote' && ui.dayPanel) { setDayNote(ui.dayPanel, e.target.value); renderMain(); return; }
      const t = taskById(ui.selected); if (!t) return;
      if (e.target.id === 'dTitle') { t.title = e.target.value.replace(/\n/g, ' '); autosize(e.target); save(); renderMain(); }
      if (e.target.id === 'dNotes') { t.notes = e.target.value; save(); renderMain(); $('#dLinks').innerHTML = linksHtml(t); }
      if (e.target.dataset.stepedit) { const s = t.steps.find(x => x.id === e.target.dataset.stepedit); if (s && e.target.value.trim()) { s.title = e.target.value.trim(); save(); renderMain(); } }
      if (e.target.id === 'dRecurText') {
        const v = e.target.value.trim(); const hint = $('#dRecurHint');
        if (!v) { hint.textContent = 'Press Enter to apply.'; return; }
        const p = D.parseQuick('x ' + (/^every|daily|weekly|monthly|yearly|weekdays/i.test(v) ? v : 'every ' + v), []);
        hint.textContent = p.recur ? D.recurText(p.recur) + '. Press Enter to apply.' : 'Not recognized yet. Try "every 2 weeks" or "every mon and thu".';
      }
    });
    // Leaving the title: read any date, time or repeat typed into it (only if the title was changed)
    // The day panel's own add box: type an event and press Enter; it goes on that day (a time or end date typed in still counts)
    det.addEventListener('keydown', e => {
      if (e.target.id !== 'dayEv' || e.key !== 'Enter') return; e.preventDefault();
      const v = e.target.value.trim(), day = ui.dayPanel; if (!v || !day) return;
      const qa = $('#qa'), was = qa.value; setQaEvent(true, day); qa.value = v; addFromQuick(); qa.value = was; if (ui.qaEvent) setQaEvent(false); qa.blur();
      ui.dayPanel = day; renderDetail(); const n = $('#dayEv'); if (n) n.focus();
    });
    det.addEventListener('focusout', e => {
      if (!e.target.dataset || !e.target.dataset.stepedit) return;
      const t = taskById(ui.selected); if (!t) return;
      if (!e.target.value.trim()) { t.steps = t.steps.filter(x => x.id !== e.target.dataset.stepedit); save(); }
      setTimeout(() => { if (!document.activeElement || !document.activeElement.closest('#detail')) render(); }, 0);
    });
    det.addEventListener('focusin', e => { if (e.target.id === 'dTitle') e.target.dataset.was = e.target.value; });
    det.addEventListener('focusout', e => {
      if (e.target.id !== 'dTitle' || e.target.dataset.was === e.target.value) return;
      const t = taskById(ui.selected); if (t) setTimeout(() => applyTitleEdit(t), 0);
    });
    det.addEventListener('keydown', e => {
      const t = taskById(ui.selected); if (!t) return;
      if (sug && sug.inp === e.target && (e.key === 'Escape' || (sug.sel >= 0 && (e.key === 'Enter' || e.key === 'Tab')))) return; // the [[ list takes the keys
      if (e.target.id === 'dTitle' && e.key === 'Enter' && !(sug && sug.inp === e.target)) { e.preventDefault(); e.target.blur(); }
      if (e.target.dataset.stepedit && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); if (e.key === 'Escape') { const s = t.steps.find(x => x.id === e.target.dataset.stepedit); if (s) e.target.value = s.title; } e.target.blur(); return; }
      if (e.target.id === 'dStep' && e.key === 'Enter' && e.target.value.trim()) { t.steps.push({ id: uid(), title: e.target.value.trim(), done: false }); save(); render(); $('#dStep').focus(); }
      if (e.target.id === 'dRecurText' && e.key === 'Enter') {
        const v = e.target.value.trim(); if (!v) return;
        const p = D.parseQuick('x ' + (/^every|daily|weekly|monthly|yearly|weekdays/i.test(v) ? v : 'every ' + v), []);
        if (p.recur) { t.recur = p.recur; if (!t.due) t.due = p.due; save(); render(); }
      }
    });
    // Typing a date or time (e.g. 4:30): the browser reports a change after each part, and redrawing the panel then
    // threw you out of the box after one digit. Typed values are kept until you leave the box or press Enter.
    const isDT = el => el && el.tagName === 'INPUT' && (el.type === 'time' || el.type === 'date');
    let ptrDown = false;
    document.addEventListener('pointerdown', () => { ptrDown = true; }, true);
    document.addEventListener('pointerup', () => { ptrDown = false; }, true);
    det.addEventListener('keydown', e => {
      if (!isDT(e.target)) return;
      if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); return; }
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'ArrowUp' || e.key === 'ArrowDown') e.target._typing = true;
    }, true);
    det.addEventListener('focusout', e => {
      const el = e.target; if (!isDT(el)) return;
      el._typing = false;
      if (!el._dirty) return;
      el._dirty = false;
      holdRender = true;
      try { el.dispatchEvent(new Event('change', { bubbles: true })); } finally { holdRender = false; }
      if (ptrDown) document.addEventListener('pointerup', () => setTimeout(render, 0), { once: true }); else render();
    });
    det.addEventListener('change', e => {
      const t = taskById(ui.selected); if (!t) return;
      if (isDT(e.target) && e.target._typing) { e.target._dirty = true; return; }
      if (e.target.id === 'dDue' && isEvent(t) && !e.target.value) { e.target.value = t.due; return; }
      if (e.target.id === 'dSince') { const y = parseInt(e.target.value, 10); if (y >= 1900 && y <= new Date().getFullYear()) t.since = y; else delete t.since; save(); render(); }
      if (e.target.id === 'dEnd') { const v = e.target.value; if (v && v > t.due) { t.end = v; t.time = null; } else delete t.end; save(); render(); overlapToast(t); }
      if (e.target.id === 'dDue') { const L = spanLen(t), wd = t.due; t.due = e.target.value || null; rebaseReminder(t, wd, t.time); if (!t.due) { t.time = null; t.recur = null; delete t.end; } else if (L) t.end = D.toISO(D.addDays(D.fromISO(t.due), L)); save(); render(); }
      if (e.target.id === 'dEvery' && t.recur) {
        const n = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1));
        if (n !== (t.recur.interval || 1)) { const due = t.due ? D.fromISO(t.due) : new Date(); t.recur = { freq: t.recur.freq, interval: n, anchorDay: (t.recur.monthDay || due.getDate()) }; }
        save(); render();
      }
      if (e.target.id === 'dTime') { const wt = t.time; t.time = e.target.value || null; if (t.remRule && ['due', '5m', '15m', '1h'].includes(t.remRule) && !t.time) { t.remRule = null; } else rebaseReminder(t, t.due, wt); save(); render(); }
      if (e.target.id === 'dRemD') { const v = e.target.value; t.reminder = v ? v + 'T' + (t.reminder ? t.reminder.slice(11, 16) : '06:00') : null; t.remRule = null; t.remindedFor = null; save(); render(); }
      if (e.target.id === 'dRemT') { const v = e.target.value || '06:00'; t.reminder = (t.reminder ? t.reminder.slice(0, 10) : (t.due || todayISO())) + 'T' + v; t.remRule = null; t.remindedFor = null; save(); render(); }
      if (e.target.id === 'dList') { t.listId = e.target.value; t.sectionId = null; save(); render(); }
      if (e.target.id === 'dSection') { t.sectionId = e.target.value || null; save(); render(); }
      if (e.target.id === 'dStart') { t.start = e.target.value || null; save(); render(); }
      if (e.target.id === 'dTags') { const tg = [...new Set(e.target.value.split(/[,\s]+/).map(x => x.replace(/^[@#]/, '').toLowerCase().replace(/[^\w-]/g, '')).filter(Boolean))]; t.tags = tg.length ? tg : undefined; save(); render(); }
      if (e.target.id === 'dRecur') {
        const k = e.target.value; const due = t.due ? D.fromISO(t.due) : new Date();
        const n = t.recur ? (t.recur.interval || 1) : 1;
        t.recur = k === 'none' ? null : { freq: k, interval: n, anchorDay: due.getDate() };
        if (t.recur && !t.due) t.due = todayISO();
        save(); render();
      }
    });

    $('#multibar').addEventListener('click', e => { const b = e.target.closest('[data-mb]'); if (!b) return; if (b.dataset.mb === 'clear') { ui.multi.clear(); renderMultibar(); return; } multiAction(b.dataset.mb); });
    $('#multibar').addEventListener('change', e => { if (e.target.id === 'mbList' && e.target.value) multiAction('move', e.target.value); });
    $('#toast').addEventListener('click', e => {
      const id = e.target.closest('button') && e.target.closest('button').id;
      if (id === 'undoBtn' && canUndo()) doUndo();
      else if (id === 'redoBtn' && canRedo()) doRedo();
      else if (id === 'toastAct' && toastAct) { const a = toastAct; toastAct = null; $('#toast').hidden = true; a.fn(); }
    });

    // refresh "today" at midnight / when the window regains focus
    window.addEventListener('focus', () => { render(); checkReminders(); });
    if (STORE.bc) STORE.bc.onmessage = async e => { // another Tally window on this device saved
      const keys = (e.data && e.data.keys) || [];
      if (keys.includes(V2MARK) && !STORE.queue.has(V2MARK)) { try { const st = await readState(); if (st) { S = st; dataVer++; refreshAfterRemote(); } } catch (err) { } }
      else if (keys.includes(KEY) && STORE.off && !STORE.queue.has(KEY)) { const raw = await readStored(KEY); if (raw) { try { S = fromRaw(raw); dataVer++; refreshAfterRemote(); } catch (err) { } } }
      if ((keys.includes(V2SMARK) && !STORE.queue.has(V2SMARK)) || (keys.includes(SYNC_KEY) && !STORE.queue.has(SYNC_KEY))) loadSyncMeta();
    };
    window.addEventListener('storage', e => { if (e.key === KEY && e.newValue && STORE.off) { try { S = JSON.parse(e.newValue); refreshAfterRemote(); } catch (err) { } } if (e.key === SYNC_KEY && STORE.off) loadSyncMeta(); });

    $('#alarm').addEventListener('click', e => {
      const b = e.target.closest('[data-al]'); if (!b) return;
      const t = taskById(alarmQueue[0]); const k = b.dataset.al;
      alarmQueue.shift();
      if (t && k !== 'done') clearReminder(t); // Complete clears it on the way through finishTask
      if (t) {
        if (k === 'done') completeTask(t);
        else if (k === 'replied') dropMsg(t, 'Marked as replied');
        else if (k === 'open' && isMsg(t)) showMsg(t);
        else if (k === 'open') { ui.selected = t.id; render(); }
        else if (k !== 'dismiss') { const d = new Date(Date.now() + Number(k) * 60000); d.setSeconds(0, 0); t.reminder = D.toLocalDT(d); t.remindedFor = null; save(); render(); toast('Snoozed until ' + D.fmtTime(t.reminder.slice(11))); }
      }
      renderAlarm();
    });

    $('#helpBtn').addEventListener('click', openSheet);
    watchSheetEdits();
    $('#sheet').addEventListener('click', e => {
      if (e.target.id === 'sheet') { dismissSheet(false); return; }
      if (e.target.closest('[data-close]')) { closeSheet(); return; }
      if (e.target.id === 'rsGo') {
        const msg = $('#rsMsg');
        restoreFrom($('#rsText').value).catch(() => { msg.textContent = 'That doesn\u2019t look like a Tally backup. Paste the whole thing.'; });
        return;
      }
      if (e.target.id === 'rsFile') {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true; document.body.appendChild(inp);
        inp.addEventListener('change', async () => {
          const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
          $('#rsFileMsg').textContent = 'Restoring…';
          try { await restoreFrom(await f.text()); } catch (err) { if ($('#rsFileMsg')) $('#rsFileMsg').textContent = 'That file isn’t a Tally backup.'; }
        });
        inp.click(); return;
      }
      const tr = e.target.closest('[data-try]'); if (tr) { closeSheet(); $('#qa').value = tr.dataset.try; updatePreview(); $('#qa').focus(); }
    });

    if (mq && mq.addEventListener) mq.addEventListener('change', () => { applyTheme(); renderMenu(); });
    new MutationObserver(() => applyTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // Going back (or forward) to a saved step. Items another device changed since then keep that device's version.
  function restoreStep(step) {
    const u = step.s, cur = S;
    const st = typeof u === 'string' ? JSON.parse(u) : fromObj(stateFrom(u.rest, k => u.map.get(k)));
    step.keep.forEach(key => {
      const kind = key.slice(0, key.indexOf(':')), id = key.slice(key.indexOf(':') + 1);
      const arrs = s => kind === 'task' ? [s.tasks, s.trash && s.trash.tasks] : kind === 'list' ? [s.lists, s.trash && s.trash.lists] : kind === 'group' ? [s.groups] : [];
      const to = arrs(st), from = arrs(cur);
      to.forEach(a => { if (!a) return; const i = a.findIndex(x => x.id === id); if (i >= 0) a.splice(i, 1); });
      from.forEach((a, n) => { const x = a && a.find(y => y.id === id); if (x && to[n]) to[n].push(JSON.parse(JSON.stringify(x))); });
    });
    S = st; if (ui.selected && !taskById(ui.selected)) ui.selected = null; save(); applyTheme(); render();
  }
  function doUndo() {
    const step = ui.undoStack.pop(); if (!step) return;
    const now = capture(); now.label = step.label; ui.redoStack.push(now);
    restoreStep(step); toast(step.label ? 'Undone: ' + step.label : 'Undone', false, null, true);
  }
  function doRedo() {
    const step = ui.redoStack.pop(); if (!step) return;
    const now = capture(); now.label = step.label; pushStep(ui.undoStack, now);
    restoreStep(step); toast(step.label ? 'Redone: ' + step.label : 'Redone', true);
  }
  // New list from All tasks: a small box, then the new list opens
  function openNewList() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="nlTitle"><div class="sheet-head"><h2 id="nlTitle">New list</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<input class="ctl" id="nlName" placeholder="List name" autocomplete="off" aria-label="List name">' +
      (S.groups.length ? '<label class="field" style="margin-top:10px"><span class="field-label">Group</span><select class="ctl" id="nlGroup"><option value="">No group</option>' + S.groups.map(g => '<option value="' + esc(g.id) + '">' + esc(g.name) + '</option>').join('') + '</select></label>' : '') +
      '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="nlGo">Create list</button><button type="button" class="chipbtn" data-close="1">Cancel</button></div></div></div>';
    el.hidden = false;
    const go = () => { const name = $('#nlName').value.trim(); if (!name) { $('#nlName').focus(); return; } const g = $('#nlGroup') ? $('#nlGroup').value || null : null; closeSheet(); ui.editing = { type: 'newlist', groupId: g }; commitNavEdit(name); toast('List made: ' + name, true); };
    $('#nlGo').onclick = go; $('#nlName').onkeydown = e => { if (e.key === 'Enter') go(); };
    setTimeout(() => $('#nlName').focus(), 30);
  }
  function commitNavEdit(val) {
    const ed = ui.editing; ui.editing = null;
    const name = (val || '').trim();
    if (ed && name) {
      if (ed.type === 'list') listById(ed.id).name = name;
      if (ed.type === 'group') groupById(ed.id).name = name;
      if (ed.type === 'newlist') { const l = { id: uid(), name, groupId: ed.groupId, color: COLORS[S.lists.length % COLORS.length] }; S.lists.push(l); ui.view = 'list:' + l.id; }
      if (ed.type === 'newgroup') { const sc = S.settings.scope; S.groups.push({ id: uid(), name, area: sc === 'work' ? 'work' : 'personal' }); }
      save();
    }
    render();
  }

  /* ---------- examples sheet ---------- */
  const QUICK = [
    ['today, tomorrow, tonight', 'The date (tonight means 8pm)', 'Call the bank tomorrow'],
    ['fri, monday, next week, weekend', 'The next one of that day, next Monday, the coming Saturday', 'Team lunch thursday'],
    ['in 3 days, in 2 weeks', 'Counted from today', 'Follow up with Sara in 3 days'],
    ['dec 5, 5 dec, 12/5', 'A date. 12/5 means December 5.', 'Dentist dec 5'],
    ['9am, 6:30pm, 14:00, at 3, noon', 'A time (at 3 means 3pm)', 'Gym tomorrow 7am'],
    ['daily, weekly, monthly, yearly', 'Repeats', 'Take vitamins daily'],
    ['every 3 days, every other week, every 3 months', 'Repeats every few days, weeks or months', 'Water plants every 3 days'],
    ['every mon, every mon,\u2009wed and fri', 'Repeats on certain weekdays', 'Gym every mon, wed and fri 7am'],
    ['every weekday, every weekend', 'Monday to Friday, or Saturday and Sunday', 'Standup every weekday 9:30am'],
    ['every 15th', 'A day of the month', 'Pay rent every 1st 9am'],
    ['remind 5pm, remind 30m before', 'Sets a reminder', 'Call bank tomorrow 10am remind 30m before'],
    ['#Bills', 'Puts it in that list. The first few letters are enough.', 'Electricity bill #bills'],
    ['start mon, starts next week, from dec 1', 'Start date: hidden from My Day until then', 'Plan the party start next week due dec 20'],
    ['birthday, bday, anniversary', 'Becomes a yearly event (no checkbox). Or switch the box to Event.', 'Mom\u2019s birthday mar 12'],
    ['dec 20 - dec 31', 'A date range makes a multi-day event, like a vacation', 'Ali vacation dec 20 - dec 31'],
    ['waiting on Ravi: …, wf Ravi …', 'Waiting on someone: Tally reminds you to follow up', 'waiting on Ravi: signed contract']
  ];
  const hasLists = () => S.lists.some(l => !l.system);
  // Things you type while writing (not in the add box)
  const WRITING = [
    ['<code>[ ]</code> or <code>[]</code> at the start of a line', '<b>Journal:</b> the line becomes a real task with a checkbox. Dates, times and repeats in it work like the add box (<i>[ ] call bank fri 10am</i>). Ticking it in the journal or in your lists ticks both.<br><b>Notes:</b> a simple checkbox (not a task). Or use the Checkbox button.'],
    ['<code>[[Name]]</code>', 'Links a person or thing, like <i>[[Aidan]]</i> or <i>[[BK Parts]]</i>. Click a link to open its page: facts about it on top, then every mention. Works in the journal, notes, task names and task notes.'],
    ['<em>(after the first time)</em>', 'Once a name has been in [[ ]], writing it later with a capital letter links it by itself. Turn that off for a name with the Auto-link switch on its page.'],
    ['Select words, then <code>[</code>', 'Turns the selected words into a [[link]].'],
    ['<code>[[</code> then a few letters', 'Shows names you\u2019ve used before. Pick one, or keep typing a new name.'],
    ['<code>waiting on Ravi: signed contract</code>', 'A task you\u2019re waiting on someone for (also <i>waiting for</i>, <i>wf</i>). Tally nudges you to follow up after 3 days. Works in the add box and in journal <code>[ ]</code> lines.'],
    ['<code>•</code> or <code>-</code> then a space', '<b>Notes:</b> a bullet. Enter starts the next one; Enter on an empty one moves it out a level, or ends the list.'],
    ['<code>Tab</code> <code>Shift Tab</code>', 'Moves a line in or out a level (sub-bullets).'],
    ['<em>(Meeting button)</em>', '<b>Journal:</b> starts meeting notes with a name, kept together on that meeting\u2019s page.'],
    ['<em>(Notes: photos and PDFs)</em>', 'IDs, visas, passports and licenses are read automatically; each one\u2019s expiry date becomes a task on your calendar.']
  ];
  const SHEET = [
    ['Dates', [
      ['today, tod', 'Today', 'Call the bank today'], ['tomorrow, tmr', 'Tomorrow', 'Pay parking ticket tomorrow'], ['tonight', 'Today at 8pm', 'Read chapter 3 tonight'],
      ['mon, tue … sun, monday', 'The next one of that day. On a Friday, "fri" means next Friday.', 'Team lunch thursday'], ['next week', 'Next Monday', 'Plan Q1 goals next week'], ['next month', '1st of next month', 'Review budget next month'],
      ['weekend, this weekend', 'Coming Saturday', 'Clean the car weekend'], ['in 3 days, in 2 weeks, in a month', 'Counted from today', 'Follow up with Sara in 3 days'],
      ['dec 5, 5 dec, december 5th', 'That date. Past dates roll to next year.', 'Dentist dec 5'], ['12/5, 12/5/27', 'Month/day, so December 5', 'Submit form 12/5'], ['2027-03-31', 'Exact date', 'Tax return 2027-03-31'], ['on, by, due', 'Optional, allowed before a date', 'Send invoice by friday']]],
    ['Times', [
      ['9am, 6:30pm', 'Sets a time', 'Gym tomorrow 7am'], ['14:00', '24-hour clock', 'Client call fri 14:00'], ['at 3', '1 to 6 means pm, so 3pm', 'Pick up kids at 3'], ['noon', '12pm', 'Lunch with Omar noon'],
      ['(time only)', 'Today if still ahead, otherwise tomorrow', 'Call mom 6pm']]],
    ['Repeats', [
      ['daily, every day', 'Every day', 'Take vitamins daily'], ['every 3 days', 'Every few days', 'Water plants every 3 days'], ['weekly, every week', 'Same weekday each week', 'Weekly report every week'],
      ['every other week', 'Every 2 weeks', 'Change bed sheets every other week'], ['every fri', 'One weekday', 'Timesheet every fri 4pm'], ['every mon,\u2009wed and fri', 'Several weekdays', 'Gym every mon, wed and fri 7am'],
      ['every weekday', 'Monday to Friday', 'Standup every weekday 9:30am'], ['every weekend', 'Saturday and Sunday', 'Long walk every weekend'],
      ['monthly, every month', 'Same date each month', 'Phone bill monthly'], ['every 1st, every 15th', 'A day of the month', 'Pay rent every 1st 9am'], ['every 3 months', 'Any number', 'Replace AC filter every 3 months'],
      ['yearly, every year, annually', 'Same date each year', 'Car registration mar 12 every year']]],
    ['Reminders', [
      ['remind 5pm, remind me at 8:30am', 'On the due date at that time (or today/tomorrow if no date)', 'Report fri remind me at 8am'],
      ['remind 30m before, remind 1h before', 'Before the due time (needs a date)', 'Call bank tomorrow 10am remind 30m before'],
      ['(automatic)', 'Tasks with a time remind you at that time. Turn off in Settings.', 'Dentist dec 5 3pm']]],
    ['Lists', [
      ['#Bills', 'Puts it in that list, if you\u2019ve made one. The start of the name is enough (#bi).', 'Electricity bill #bills']]],
    ['Events', [
      ['birthday, bday, anniversary', 'Turns it into an event that repeats every year', 'Mom\u2019s birthday mar 12'],
      ['(Event switch)', 'Click Event in the add box, then type: anything you add is an event, not a task', 'Dinner with Sam fri 7pm'],
      ['dec 20 - dec 31, jan 5 to jan 9', 'A date range makes a multi-day event, like a vacation. Shown as one bar in the Calendar.', 'Ali vacation dec 20 - dec 31'],
      ['(Calendar)', 'Click a day in Calendar to write a note for that day or add an event on it', 'Dentist checkup dec 9 10am']]],
    ['Start dates', [
      ['start mon, starts next week, from dec 1', 'The task stays out of My Day until that date. Good for things you can’t do yet.', 'Renew passport start feb 1 due mar 1']]]
  ];
  function keysHtml(k) { return k.split(/, /).map(x => x.startsWith('(') ? '<em>' + esc(x) + '</em>' : '<code>' + esc(x) + '</code>').join(' '); }
  function rowsHtml(rows) { return '<table>' + rows.map(([k, d, ex]) => '<tr><td>' + keysHtml(k) + '</td><td>' + esc(d) + '<br><button type="button" class="try example" data-try="' + esc(ex) + '">Try: ' + esc(ex) + '</button></td></tr>').join('') + '</table>'; }
  function openSheet() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><div class="sheet-head"><h2 id="sheetTitle">Examples: what you can type</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<p>Type a task, then add any of these anywhere in the line, in any order. They’re taken out of the title, and the tags under the box show what was understood. Click a "Try" line to fill it in.</p>' +
      (() => { const ex = 'Pay rent every 1st 9am' + (hasLists() ? ' #bills' : '') + ' remind 1h before'; return '<p class="combo">Mix them: <button type="button" class="example" data-try="' + ex + '">' + ex + '</button></p>'; })() +
      '<h3>Quick reference</h3>' + rowsHtml(QUICK.filter(r => hasLists() || !r[0].startsWith('#'))) +
      '<h3 class="big">All the details</h3>' +
      SHEET.filter(([h]) => hasLists() || h !== 'Lists').map(([h, rows]) => '<h3>' + h + '</h3>' + rowsHtml(rows)).join('') +
      '<h3 class="big">Writing in the journal and notes</h3><table>' + WRITING.map(([k, d]) => '<tr><td>' + k + '</td><td>' + d + '</td></tr>').join('') + '</table>' +
      '<h3>Keyboard</h3><table><tr><td><code>Ctrl K</code> <code>Q</code></td><td>Jump to the add box</td></tr><tr><td><code>Ctrl O</code></td><td>Jump to anything: a day, a person or page, a note, a task</td></tr><tr><td><code>/</code></td><td>Search</td></tr><tr><td><code>Tab</code> <code>Shift Tab</code></td><td>In the journal and notes: move a line in or out a level</td></tr><tr><td><code>?</code></td><td>Open these examples</td></tr><tr><td><code>Ctrl</code> + click, <code>Shift</code> + click</td><td>Select several tasks, then act on them together</td></tr><tr><td><code>Ctrl A</code></td><td>Select every task on screen</td></tr><tr><td><code>Delete</code></td><td>Move selected task(s) to Recently deleted</td></tr><tr><td><code>Esc</code></td><td>Close panels or clear a selection</td></tr></table></div></div>';
    el.hidden = false;
    $('[data-close]', el).focus();
  }
  function closeSheet() { ui.sheetDirty = false; $('#sheet').hidden = true; }
  /* Typing in a form (Spending, Payments, Insurance, Korean cards…) isn't thrown away by a stray click outside it, Escape or Back.
     A click outside a form you've changed does nothing but say so (with Discard); Escape or Back twice in a row closes it.
     ✕, Cancel and Save close it as before. ui.sheetDirty: you typed or picked something since this form opened. */
  function dismissSheet(fromKey) {
    if (ui.sheetLocked || $('#sheet').hidden) return false;
    if (ui.sheetDirty && (!fromKey || Date.now() - (ui.sheetKeyWarned || 0) > 4000)) {
      if (fromKey) ui.sheetKeyWarned = Date.now();
      const box = $('#sheet .sheet'); if (box) { box.classList.remove('nudge-shake'); void box.offsetWidth; box.classList.add('nudge-shake'); }
      toast(fromKey ? 'You have unsaved changes. Press again to close without saving.' : 'You have unsaved changes. Save them, or', false, { label: 'Discard', fn: () => { closeSheet(); syncBack(); } });
      return false;
    }
    closeSheet(); return true;
  }
  function watchSheetEdits() {
    const sh = $('#sheet'); let head = '';
    const mark = e => { if (e.isTrusted && !sh.hidden && e.target.matches && e.target.matches('input:not([type=file]):not([type=search]), textarea, select, [contenteditable]')) ui.sheetDirty = true; };
    sh.addEventListener('input', mark); sh.addEventListener('change', mark);
    // a new form (another heading) or the sheet opening again starts clean
    try { new MutationObserver(() => { const h = sh.hidden ? '' : ((sh.querySelector('h2') || {}).textContent || '') + '|' + ((sh.querySelector('[data-payid]') || {}).dataset || {}).payid; if (h !== head) { head = h; ui.sheetDirty = false; } }).observe(sh, { attributes: true, attributeFilter: ['hidden'], childList: true }); } catch (e) { }
  }
  // A backup file (or the older pasted text): replaces everything, puts photos and PDFs back on this device
  async function restoreFrom(text) {
    const d = JSON.parse(text), data = d && d.tally === 'backup' ? d.data : d;
    if (!data || data.version !== 1 || !Array.isArray(data.tasks) || !Array.isArray(data.lists)) throw new Error('shape');
    const files = (d && d.files) || {};
    for (const k of Object.keys(files)) { try { await fput(k, await (await fetch(files[k])).blob()); } catch (e) { } }
    snapshot(); S = data; S.trash = S.trash || { tasks: [], lists: [] }; S.groups = S.groups || []; S.settings = Object.assign({ scope: 'all', theme: 'sage', mode: 'system', autoRemind: true }, S.settings);
    vault.plain = {}; vault.json = {}; vault.sealedAs = {}; if (vault.key) openPlain();
    ui.selected = null; ui.view = 'myday'; save(); applyTheme(); render(); closeSheet();
    toast('Backup restored: ' + S.tasks.length + ' item' + (S.tasks.length === 1 ? '' : 's') + (Object.keys(files).length ? ', with photos and files' : ''), true);
  }
  function openRestore() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="rsTitle"><div class="sheet-head"><h2 id="rsTitle">Restore from a backup</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<p>This replaces everything currently in Tally with the backup. You can undo right after.</p><div class="row" style="gap:8px;align-items:center"><button type="button" class="chipbtn solid" id="rsFile">Choose the backup file…</button><span class="hint" id="rsFileMsg"></span></div>' +
      '<h3 style="margin-top:16px">Or paste an older “Copy backup”</h3>' +
      '<textarea class="ctl" id="rsText" rows="10" placeholder="Paste backup here" style="font:12px ui-monospace,Consolas,monospace"></textarea>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:10px"><button type="button" class="chipbtn solid" id="rsGo">Restore</button><span class="hint" id="rsMsg"></span></div></div></div>';
    el.hidden = false; $('#rsText').focus();
  }


  /* ---------- sync (Supabase) ---------- */
  const CFG = window.TALLY_CONFIG || {};
  const SYNC_KEY = 'tally.sync.v1';
  const sync = { client: null, user: null, state: 'off', detail: '', channel: null, timer: null, busy: false, okDel: new Set(), asking: false, meta: { uid: null, shadow: {}, lastPull: null } };
  function syncAvailable() { return !!(window.supabase && window.supabase.createClient && CFG.supabaseUrl && CFG.supabaseKey && !/claude/.test(location.hostname)); }
  async function loadSyncMeta() {
    if (!STORE.off) { try { const v = await readSyncV2(); if (v) { sync.meta = v.m; SHD.disk = v.disk; return; } } catch (e) { } }
    try { const m = JSON.parse((await readStored(SYNC_KEY)) || 'null'); if (m && m.shadow) sync.meta = m; } catch (e) { }
  }
  function saveSyncMeta() { if (STORE.off) storeLater(SYNC_KEY, () => JSON.stringify(sync.meta)); else storeLater(V2SMARK, v2ShadowEntries); }
  // An item as it's synced: everything but remindedFor (per device). Same text as before, without the slow replacer.
  const ser = o => { if (!o || typeof o !== 'object' || Array.isArray(o) || !('remindedFor' in o)) return JSON.stringify(o, (k, v) => k === 'remindedFor' ? undefined : v); const { remindedFor, ...r } = o; return JSON.stringify(r); }; // remindedFor is only ever on the item itself
  function itemsOf(st) {
    const m = {}, tr = st.trash || { tasks: [], lists: [] };
    st.groups.forEach(g => m['group:' + g.id] = g);
    st.lists.concat(tr.lists).forEach(l => m['list:' + l.id] = l);
    st.tasks.concat(tr.tasks).forEach(t => m['task:' + t.id] = t);
    return m;
  }
  // Comparing every item with the account is slow with thousands of items, so once everything matched it isn't redone
  // until something changes here (dataVer) or the account side changes (pcClean is cleared).
  let pcClean = null;
  const pcIsClean = () => !!(pcClean && pcClean.ver === dataVer && pcClean.s === S && pcClean.sh === sync.meta.shadow);
  const pcMarkClean = () => { pcClean = { ver: dataVer, s: S, sh: sync.meta.shadow }; };
  // Items unchanged since the last check reuse their synced text instead of being converted again (the local save
  // already converted every item: LOC.cur.bySync).
  const serCache = new Map();
  function pendingChanges() {
    if (pcIsClean()) return [];
    if (STORE.queue.has(V2MARK)) flushStore();
    const sh = sync.meta.shadow, out = [], fresh = locFresh(), by = fresh ? LOC.cur.bySync : null;
    const serOf = (k, o) => { const lj = by && by.get(k), c = lj !== undefined && serCache.get(k); if (c && c.lj === lj) return c.sj; const j = ser(o); if (lj !== undefined) serCache.set(k, { lj, sj: j }); return j; };
    if (fresh && !SYNCD.full && sh === SYNCD.sh) { // only items changed since the last full check
      const still = new Set();
      for (const k of SYNCD.keys) { const o = LOC.cur.objBy.get(k); if (!o) { SYNCD.full = true; break; } const j = serOf(k, o); if (sh[k] !== j) { out.push({ k, j }); still.add(k); } }
      if (!SYNCD.full) { SYNCD.keys = still; if (!out.length) pcMarkClean(); return out; }
      out.length = 0;
    }
    const cur = itemsOf(S);
    for (const k in cur) { const j = serOf(k, cur[k]); if (sh[k] !== j) out.push({ k, j }); }
    for (const k in sh) if (!(k in cur) && sh[k] !== '~') out.push({ k, deleted: true });
    if (fresh) { SYNCD.full = false; SYNCD.sh = sh; SYNCD.keys = new Set(out.filter(c => !c.deleted).map(c => c.k)); if (out.some(c => c.deleted)) SYNCD.full = true; }
    if (!out.length) pcMarkClean();
    return out;
  }
  function setSync(state, detail) { if (state === 'synced') sync.authTries = 0; sync.state = state; sync.detail = detail || ''; if (state === 'synced') setTimeout(uploadPending, 500); const el = $('#syncLine'); if (el) el.innerHTML = syncLineHtml(); }
  function syncLineHtml() {
    if (!syncAvailable()) return '<span class="sdot off"></span>' + (/claude/.test(location.hostname) ? 'Preview copy. Sync works in the installed app.' : 'Sync isn’t set up yet. Tasks stay on this computer.');
    if (!sync.user) return '<span class="sdot off"></span>Not syncing. <button type="button" class="linkbtn" id="syncSignIn">Turn on sync</button>';
    const who = esc(sync.user.email || 'you');
    if (sync.state === 'syncing') return '<span class="sdot busy"></span>Syncing…';
    if (sync.state === 'offline') return '<span class="sdot warn"></span>Offline. Changes will sync when you’re back online.';
    if (sync.state === 'signedout') return '<span class="sdot err"></span>Signed out on this ' + (IS_ANDROID ? 'phone' : 'computer') + ', so it isn’t syncing. <button type="button" class="linkbtn" id="syncSignIn">Sign in again</button>';
    if (sync.state === 'error') return '<span class="sdot err"></span>Sync problem: ' + esc(sync.detail) + ' <button type="button" class="linkbtn" id="syncRetry">Retry</button>';
    return '<span class="sdot ok"></span>Synced as ' + who;
  }
  function schedulePush() { if (!sync.user) return; clearTimeout(sync.timer); sync.timer = setTimeout(push, 700); }
  const syncReady = () => !!(sync.client && sync.user && sync.meta.uid === sync.user.id); // first-time setup finished
  async function push() {
    if (!syncReady()) return;
    if (sync.busy) { schedulePush(); return; }
    let ch = pendingChanges();
    if (!ch.length) { if (sync.state !== 'error') setSync('synced'); return; }
    if (!navigator.onLine) { setSync('offline'); return; }
    sync.busy = true; setSync('syncing');
    try {
      // First take in anything another device saved meanwhile, so it's merged rather than overwritten
      const v0 = dataVer, got = await pullRows(sync.meta.lastPull);
      applyRemote(got);
      if (got.length || dataVer !== v0) ch = pendingChanges(); // nothing new came in: the list from just now still holds
      const v1 = dataVer, s1 = S, all = ch.length;
      // A lot deleted at once (more than a quarter of everything) is more likely a problem on this device than a choice: ask first
      const dels = ch.filter(c => c.deleted && !sync.okDel.has(c.k)), total = Object.values(sync.meta.shadow).filter(v => v !== '~').length;
      if (dels.length > 25 && dels.length > total / 4) { ch = ch.filter(c => !dels.includes(c)); if (!sync.asking) setTimeout(() => askBigDelete(dels.map(c => c.k)), 0); }
      for (let i = 0; i < ch.length; i += 400) {
        const part = ch.slice(i, i + 400);
        const rows = part.map(c => ({ user_id: sync.user.id, id: c.k, kind: c.k.slice(0, c.k.indexOf(':')), data: c.deleted ? null : JSON.parse(c.j), deleted: !!c.deleted }));
        const { error } = await sync.client.from('items').upsert(rows, { onConflict: 'user_id,id' });
        if (error) throw error;
        part.forEach(c => { sync.meta.shadow[c.k] = c.deleted ? '~' : c.j; });
        saveSyncMeta();
      }
      if (ch.length === all && dataVer === v1 && S === s1) pcMarkClean(); // all sent and nothing changed meanwhile
      setSync('synced');
    } catch (err) { if (!(await authLost(err))) setSync(navigator.onLine ? 'error' : 'offline', err.message || String(err)); }
    finally { sync.busy = false; }
  }
  async function askBigDelete(keys) {
    sync.asking = true;
    try {
      const choice = await askChoice('Delete ' + keys.length + ' items everywhere?', 'This device is about to delete <b>' + keys.length + '</b> items from your account, and from your other devices. If you didn’t mean to, get them back.',
        [['back', 'Get them back', 'Recommended if you didn’t just delete a lot. Restores them from your account.'], ['yes', 'Yes, delete them everywhere', 'Use this if you just emptied Recently deleted or removed a big list.']]);
      if (choice === 'yes') { keys.forEach(k => sync.okDel.add(k)); schedulePush(); return; }
      keys.forEach(k => { delete sync.meta.shadow[k]; }); pcClean = null; SYNCD.full = true;
      sync.meta.lastPull = null; saveSyncMeta();
      applyRemote(await pullRows(null)); toast('Got them back from your account');
    } catch (e) { toast('Couldn’t get them back yet: ' + (e.message || e)); }
    finally { sync.asking = false; }
  }
  async function pullRows(since) {
    let all = [], from = 0;
    for (;;) {
      let q = sync.client.from('items').select('id,kind,data,deleted,server_updated').order('server_updated', { ascending: true }).range(from, from + 999);
      if (since) q = q.gte('server_updated', since);
      const { data, error } = await q; if (error) throw error;
      all = all.concat(data); if (data.length < 1000) break; from += 1000;
    }
    return all;
  }
  // Live changes arrive one row at a time; take them in together, a few times a second at most
  let rtRows = [], rtTimer = null;
  function queueRemote(row) {
    rtRows.push(row);
    if (!rtTimer) rtTimer = setTimeout(() => { rtTimer = null; const rows = rtRows; rtRows = []; applyRemote(rows); }, 300);
  }
  function applyRemote(rows) {
    if (!rows.length) return;
    // Rows this device already has as they are (often its own changes coming back) are skipped first, cheaply:
    // after thousands of items are added at once, checking everything for each of them froze the app for minutes.
    const todo = [];
    for (const r of rows) {
      if (r.server_updated && (!sync.meta.lastPull || r.server_updated > sync.meta.lastPull)) sync.meta.lastPull = r.server_updated;
      const j = r.deleted ? '~' : ser(r.data);
      if (sync.meta.shadow[r.id] !== j) todo.push([r, j]);
    }
    if (!todo.length) { saveSyncMeta(); return; }
    const pend = new Set(pendingChanges().map(c => c.k));
    let changed = false;
    // Look items up by id once, and take out replaced ones in one pass at the end (thousands of rows at once stay quick)
    const idx = {}, gone = new Set();
    const maps = (kind, live, bin) => idx[kind] || (idx[kind] = { live: new Map(live.map(x => [x.id, x])), bin: new Map((bin || []).map(x => [x.id, x])) });
    for (const [r, j] of todo) {
      const k = r.id;
      if (sync.meta.shadow[k] === j) continue;
      const kind = k.slice(0, k.indexOf(':')), id = k.slice(k.indexOf(':') + 1);
      const live = kind === 'task' ? S.tasks : kind === 'list' ? S.lists : kind === 'group' ? S.groups : null;
      if (!live) continue;
      const bin = kind === 'task' ? S.trash.tasks : kind === 'list' ? S.trash.lists : null;
      const m = maps(kind, live, bin);
      let prev = m.live.get(id) || m.bin.get(id);
      let obj = r.deleted ? null : r.data;
      if (pend.has(k)) {
        // Both this device and another changed it: keep each side's changes, field by field (this device wins where both changed the same field)
        const base = sync.meta.shadow[k];
        if (!obj || !prev || !base || base === '~') continue; // deleted on one side: this device's version stays and is sent
        obj = mergeFields(JSON.parse(base), prev, obj);
      }
      const lp = m.live.get(id); if (lp) { gone.add(lp); m.live.delete(id); }
      const bp = m.bin.get(id); if (bp) { gone.add(bp); m.bin.delete(id); }
      if (obj) { if (kind === 'task' && prev) obj.remindedFor = prev.remindedFor; const inBin = !!(obj.deletedAt && bin); (inBin ? bin : live).push(obj); (inBin ? m.bin : m.live).set(id, obj); }
      if (kind === 'task' && (!obj || obj.done || obj.deletedAt || (prev && prev.remindedFor && effectiveReminder(prev) === prev.remindedFor && effectiveReminder(obj) !== prev.remindedFor))) { const ai = alarmQueue.indexOf(id); if (ai >= 0) { alarmQueue.splice(ai, 1); setTimeout(renderAlarm, 0); } closeLocalNotif(id); }
      changed = true; undoKeep(k);
      sync.meta.shadow[k] = j; pcClean = null; SYNCD.keys.add(k);
    }
    if (gone.size) [S.tasks, S.lists, S.groups, S.trash.tasks, S.trash.lists].forEach(a => { if (!a || !a.some(x => gone.has(x))) return; const keep = a.filter(x => !gone.has(x)); a.length = 0; keep.forEach(x => a.push(x)); });
    saveSyncMeta();
    if (changed) { persistLocal(); lockIfSynced(); refreshAfterRemote(); }
  }
  // Three-way merge of one item: base = the last version both devices agreed on
  function mergeFields(base, mine, theirs) {
    const out = {}, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    new Set(Object.keys(mine).concat(Object.keys(theirs))).forEach(f => {
      if (f === 'remindedFor') return;
      const v = same(mine[f], base[f]) ? theirs[f] : mine[f]; // unchanged here → take theirs; changed here → keep mine
      if (v !== undefined) out[f] = v;
    });
    return out;
  }
  function refreshAfterRemote() {
    setTimeout(ignoreScan, 0); // before Spending reads the bank texts: an ignored sender’s texts go nowhere but Cleared
    if (SP_ON) setTimeout(spendScan, 0);
    setTimeout(lowBalScan, 0);
    rollEvents();
    if (!S.lists.some(l => l.id === 'inbox')) S.lists.unshift({ id: 'inbox', name: 'Tasks', groupId: null, color: '#607089', system: true });
    if (ui.selected && !taskById(ui.selected)) ui.selected = null;
    if (ui.view.startsWith('list:') && !listById(ui.view.slice(5))) ui.view = 'myday';
    renderSide(); renderMain(); renderMenu();
    if (!document.activeElement || !document.activeElement.closest('#detail')) renderDetail();
  }
  async function refreshPull() {
    if (!syncReady() || sync.busy) return;
    try { applyRemote(await pullRows(sync.meta.lastPull)); await push(); }
    catch (err) { if (!(await authLost(err))) setSync(navigator.onLine ? 'error' : 'offline', err.message || String(err)); }
  }
  // "permission denied for table items" means the account asked without a valid sign-in: the sign-in ran out on this
  // device (a phone that slept through the token refresh). Renew it and try again; if it can't be renewed, ask to sign in.
  async function authLost(err) {
    const msg = ((err && err.code) || '') + ' ' + ((err && err.message) || '');
    if (!/42501|permission denied|JWT|not authenticated/i.test(msg) || !sync.client) return false;
    if (sync.state === 'signedout') return true; // already asking to sign in again
    if ((sync.authTries = (sync.authTries || 0) + 1) > 2) return false; // renewed and still refused: show the real problem
    try {
      const { data } = await sync.client.auth.refreshSession();
      if (data && data.session) { sync.user = data.session.user; setTimeout(refreshPull, 300); return true; }
    } catch (e) { }
    setSync('signedout'); return true;
  }
  function askChoice(title, body, options) {
    return new Promise(resolve => {
      const el = $('#sheet'); ui.sheetLocked = true;
      el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="chTitle"><div class="sheet-head"><h2 id="chTitle">' + esc(title) + '</h2></div><div class="sheet-body"><p>' + body + '</p><div class="choices">' +
        options.map(([k, label, note]) => '<button type="button" class="choice" data-choice="' + k + '"><strong>' + esc(label) + '</strong><span>' + esc(note) + '</span></button>').join('') + '</div></div></div>';
      el.hidden = false;
      el.querySelectorAll('[data-choice]').forEach(b => b.onclick = () => { ui.sheetLocked = false; el.hidden = true; resolve(b.dataset.choice); });
      el.querySelector('[data-choice]').focus();
    });
  }
  async function onSignedIn(user) {
    if (sync.user && sync.user.id === user.id) { if (sync.state === 'signedout') { sync.authTries = 0; setSync('syncing'); refreshPull(); } return; } // signed back in after it ran out
    sync.user = user; setSync('syncing'); renderSide();
    try {
      if (sync.meta.uid !== user.id) {
        // first time this computer syncs with this account
        const remote = await pullRows(null);
        const live = remote.filter(r => !r.deleted && r.kind === 'task').length;
        const localN = S.tasks.length;
        let choice;
        if (live) choice = await askChoice('Your synced tasks', 'Your account already has <b>' + live + '</b> task' + (live === 1 ? '' : 's') + '. This computer has <b>' + localN + '</b> (including any sample tasks).',
          [['replace', 'Use my synced tasks', 'Recommended. This computer switches to what’s in your account.'], ['merge', 'Combine both', 'Adds this computer’s tasks to your account too.']]);
        else choice = await askChoice('Start syncing', 'Your account is empty. This computer has <b>' + localN + '</b> task' + (localN === 1 ? '' : 's') + '.',
          [['upload', 'Upload this computer’s tasks', 'Use this if you’ve been adding real tasks here.'], ['empty', 'Start with an empty list', 'Clears the sample tasks. Good for a fresh start.']]);
        await loadSyncMeta();
        if (sync.meta.uid === user.id) { // another Tally window on this computer already finished setup
          try { const st = await readState(); if (st) S = st; } catch (e) { }
          lockIfSynced(); refreshAfterRemote(); await refreshPull(); subscribeLive(); setSync('synced'); return;
        }
        snapshot();
        sync.meta = { uid: user.id, shadow: {}, lastPull: null };
        if (choice === 'replace' || choice === 'empty') { S.trash = { tasks: [], lists: [] }; S.tasks = []; S.lists = S.lists.filter(l => l.id === 'inbox'); S.groups = []; if (choice === 'replace') sync.meta.shadow = {}; }
        if (choice === 'replace') { S.lists = []; }
        applyRemote(remote);
        refreshAfterRemote(); persistLocal(); saveSyncMeta();
        await push();
        clearUndo();
        toast(choice === 'replace' ? 'Synced. You’re using your account’s tasks.' : 'Sync is on.');
        // First sign-in in this window: the private sections were hidden when it opened, so open it again (once) to show them
        if (!SIGNED0 && PRIV_FEATS.some(f => (CFG.features || []).includes(f))) { let once = true; try { once = !sessionStorage.getItem('tally_featreload'); sessionStorage.setItem('tally_featreload', '1'); } catch (e) { } if (once) { subscribeLive(); setSync('synced'); flushStore(); setTimeout(() => location.reload(), 1200); return; } }
      } else {
        await refreshPull();
      }
      subscribeLive();
      setSync('synced');
      pushRefresh(true);
      setTimeout(nativeSmsRefresh, 3000); setTimeout(nativeBgRefresh, 3500);
    } catch (err) { setSync('error', err.message || String(err)); }
  }
  function subscribeLive() {
    if (sync.channel) { try { sync.client.removeChannel(sync.channel); } catch (e) { } }
    sync.channel = sync.client.channel('items-' + sync.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: 'user_id=eq.' + sync.user.id }, p => { if (p.new && p.new.id) queueRemote(p.new); })
      .subscribe();
  }
  async function signOut() {
    const wipe = await askChoice('Sign out', 'Is this your own ' + (IS_ANDROID ? 'phone' : 'computer') + '?',
      [['keep', 'Yes, keep my Tally here', 'Your tasks and notes stay on this ' + (IS_ANDROID ? 'phone' : 'computer') + ', but sync stops.'], ['wipe', 'No, remove everything from here', 'For a borrowed or shared computer. Everything is still in your account; sign in again to get it back.']]) === 'wipe';
    if (wipe && S.tasks.length && sync.user && !(await pushNowSafe())) return toast('Couldn’t reach your account to save the latest changes, so nothing was removed. Try again when you’re online.');
    nativeSms('disable').catch(() => { });
    if (vault.key) lockVault(true); keyForget();
    await pushForget();
    try { await sync.client.auth.signOut(); } catch (e) { }
    if (sync.channel) { try { sync.client.removeChannel(sync.channel); } catch (e) { } }
    sync.user = null; sync.channel = null; setSync('off'); renderSide(); renderMenu();
    if (wipe) return wipeDevice();
    toast('Signed out. Your tasks stay on this ' + (IS_ANDROID ? 'phone' : 'computer') + '.');
  }
  // Make sure everything changed here reached your account before it's removed from this device
  async function pushNowSafe() { try { if (STORE.queue.size) flushStore(); for (let i = 0; i < 40 && sync.busy; i++) await new Promise(r => setTimeout(r, 250)); await push(); return syncReady() && !pendingChanges().length; } catch (e) { return false; } }
  // Remove all of Tally from this browser: data, files, the remembered passphrase key, the Outlook link, settings, cached pages
  async function wipeDevice() {
    wiping = true; STORE.queue.clear(); if (STORE.timer) { clearTimeout(STORE.timer); STORE.timer = null; }
    try { if (STORE.db) { STORE.db.close(); STORE.db = null; } } catch (e) { }
    try { localStorage.clear(); } catch (e) { } try { sessionStorage.clear(); } catch (e) { }
    ['tally-data', 'tally-files', 'tally-key'].forEach(n => { try { indexedDB.deleteDatabase(n); } catch (e) { } });
    try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) { }
    document.body.innerHTML = '<div class="applock"><div class="applock-box"><h2>Tally was removed from this ' + (IS_ANDROID ? 'phone' : 'computer') + '</h2><p class="hint">Your data is still in your account.</p></div></div>';
    setTimeout(() => location.replace(location.pathname), 1500);
  }
  function openSignIn() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="siTitle"><div class="sheet-head"><h2 id="siTitle">Turn on sync</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<p>Sign in with your email on each computer. Your tasks then stay the same everywhere. No password needed.</p>' +
      '<div class="field"><label for="siEmail">Email</label><input class="ctl" type="email" id="siEmail" autocomplete="email" placeholder="you@example.com"></div>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:10px"><button type="button" class="chipbtn solid" id="siSend">Email me a sign-in link</button><span class="hint" id="siMsg"></span></div>' +
      '<div id="siStep2" hidden><div class="steps-note"><b>Next:</b><ol><li>Open the email from Supabase and click <b>Sign in</b>.</li><li>A Tally tab opens in your browser. Answer the question it asks, then close that tab.</li><li>Come back to this window. It signs in by itself within a few seconds.</li></ol></div>' +
      '<button type="button" class="linkbtn" id="siHaveCode">In the Android app, or got a code? Paste it here</button><div id="siCodeBox" hidden><div class="field"><label for="siCode">Sign-in link or code</label><input class="ctl" id="siCode" autocomplete="one-time-code" placeholder="Paste the Sign in link (touch and hold it → Copy link address)"></div>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:10px"><button type="button" class="chipbtn solid" id="siVerify">Sign in</button><span class="hint" id="siMsg2"></span></div></div></div>' + (builtLabel() ? '<p class="hint applock-built">' + esc(builtLabel()) + '</p>' : '') + '</div></div>';
    el.hidden = false; $('#siEmail').focus();
    const send = async () => {
      const email = $('#siEmail').value.trim(), msg = $('#siMsg');
      if (!/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = 'Enter a full email address.'; return; }
      msg.textContent = 'Sending…';
      const { error } = await sync.client.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: CFG.signups !== false } });
      if (error) { msg.textContent = /signup|not allowed|not found/i.test(error.message || '') ? 'That email doesn’t have a Tally account here.' : error.message; return; }
      msg.textContent = 'Sent to ' + email + '.'; $('#siStep2').hidden = false; waitForLinkSignIn();
      if (NATIVE_LN || (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) $('#siCodeBox').hidden = false; // Android app: the link opens Chrome, so paste it here
    };
    const verify = async () => {
      const email = $('#siEmail').value.trim(), token = $('#siCode').value.replace(/\s/g, ''), msg = $('#siMsg2');
      if (!token) { msg.textContent = 'Paste the link or enter the code from the email.'; return; }
      // A pasted Sign in link (the Android app can't receive the link itself): verify its token here instead of in a browser tab.
      let args = { email, token, type: 'email' };
      if (/token=/.test(token)) {
        let u = null; try { u = new URL(token); } catch (e) { }
        const th = u && u.searchParams.get('token');
        if (!th) { msg.textContent = 'That doesn’t look like the whole link. Copy it again.'; return; }
        args = { token_hash: th, type: u.searchParams.get('type') || 'email' };
      }
      msg.textContent = 'Checking…';
      const { data, error } = await sync.client.auth.verifyOtp(args);
      if (error) { msg.textContent = error.message.includes('expired') || error.message.includes('invalid') ? 'That code didn’t work. Check it or send a new one.' : error.message; return; }
      closeSheet(); if (data && data.user) onSignedIn(data.user);
    };
    $('#siSend').onclick = send; $('#siEmail').onkeydown = e => { if (e.key === 'Enter') send(); };
    $('#siHaveCode').onclick = () => { $('#siCodeBox').hidden = false; $('#siCode').focus(); };
    $('#siVerify').onclick = verify; $('#siCode').onkeydown = e => { if (e.key === 'Enter') verify(); };
  }
  // The email link signs in a browser tab; this window shares its storage, so check for the session.
  async function checkForSession() {
    if (!sync.client || sync.user) return;
    try { const { data } = await sync.client.auth.getSession(); if (data && data.session) { if (!$('#sheet').hidden && $('#siEmail')) closeSheet(); onSignedIn(data.session.user); } } catch (e) { }
  }
  let linkPoll = null;
  function waitForLinkSignIn() { clearInterval(linkPoll); let n = 0; linkPoll = setInterval(() => { if (sync.user || ++n > 200) { clearInterval(linkPoll); return; } checkForSession(); }, 3000); }
  async function startSync() {
    if (!syncAvailable()) { setSync('off'); return; }
    try {
      sync.client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      sync.client.auth.onAuthStateChange((ev, session) => {
        if (session && session.user) setTimeout(() => onSignedIn(session.user), 0);
      });
      const { data } = await sync.client.auth.getSession();
      if (data && data.session) onSignedIn(data.session.user); else setSync('off');
    } catch (err) { setSync('error', err.message || String(err)); }
    window.addEventListener('online', () => refreshPull());
    window.addEventListener('offline', () => setSync('offline'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkForSession(); refreshPull(); } });
    window.addEventListener('focus', checkForSession);
    window.addEventListener('storage', e => { if (e.key && e.key.startsWith('sb-')) checkForSession(); });
    setInterval(refreshPull, 60000);
  }

  /* ---------- calendar link (.ics feed) ---------- */
  function newToken() { const a = new Uint8Array(24); crypto.getRandomValues(a); const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; return Array.from(a, b => c[b % 62]).join('') + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => c[b % 62]).join(''); }
  const myTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } };
  async function getFeedToken(reset) {
    const tbl = () => sync.client.from('feed_tokens');
    const { data, error } = await tbl().select('token,tz').maybeSingle();
    if (error) throw error;
    if (!data) { const token = newToken(); const r = await tbl().insert({ user_id: sync.user.id, token, tz: myTz() }); if (r.error) throw r.error; return token; }
    if (reset || data.tz !== myTz()) {
      const token = reset ? newToken() : data.token;
      const r = await tbl().update({ token, tz: myTz() }).eq('user_id', sync.user.id); if (r.error) throw r.error; return token;
    }
    return data.token;
  }
  function feedUrl(token, scope) { return location.origin + '/feed/' + token + (scope && scope !== 'all' ? '-' + scope : '') + '.ics'; }
  async function openFeed() {
    const el = $('#sheet');
    const shell = inner => '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="fdTitle"><div class="sheet-head"><h2 id="fdTitle">Show tasks in Outlook or Google Calendar</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' + inner + '</div></div>';
    if (!syncAvailable() || !syncReady()) {
      el.innerHTML = shell('<p>Your calendar link reads from your synced tasks, so turn on sync first (bottom left of the window). Then come back here.</p>');
      el.hidden = false; return;
    }
    el.innerHTML = shell('<p>Getting your private link…</p>'); el.hidden = false;
    let token;
    try { token = await getFeedToken(false); }
    catch (err) { el.innerHTML = shell('<p>Couldn’t get your calendar link: ' + esc(err.message || String(err)) + '</p><p class="hint">If it says the table or function doesn’t exist, the calendar SQL hasn’t been run in Supabase yet.</p>'); return; }
    let scope = 'all';
    const draw = () => {
      el.innerHTML = shell(
        '<p>Your tasks with a due date appear as events, including repeats. It’s a read-only copy: complete and edit tasks in Tally. Calendar apps check for changes every few hours.</p>' +

        '<div class="field" style="margin-top:12px"><label for="fdUrl">Your private calendar link</label><div style="display:flex;gap:8px"><input class="ctl" id="fdUrl" readonly value="' + esc(feedUrl(token, scope)) + '"><button type="button" class="chipbtn solid" id="fdCopy">Copy</button></div>' +
        '<span class="hint">Anyone with this link can see these tasks. Don’t share it.</span></div>' +
        '<h3>Add it to Outlook</h3><ol class="howto"><li>Open Outlook on the web and go to <b>Calendar</b>.</li><li>Click <b>Add calendar → Subscribe from web</b>.</li><li>Paste the link, name it <b>Tally</b>, pick a color, and click <b>Import</b>.</li></ol>' +
        '<h3>Add it to Google Calendar</h3><ol class="howto"><li>Next to <b>Other calendars</b>, click <b>+ → From URL</b>.</li><li>Paste the link and click <b>Add calendar</b>.</li></ol>' +
        '<h3>Stop sharing</h3><p style="margin-top:0"><button type="button" class="linkbtn" id="fdReset">Make a new link</button> — the old one stops working right away. You’d then re-add the new link in your calendar app.</p><span class="hint" id="fdMsg"></span>');
      el.querySelectorAll('[data-fscope]').forEach(b => b.onclick = () => { scope = b.dataset.fscope; draw(); });
      $('#fdCopy').onclick = () => { const v = $('#fdUrl').value; try { navigator.clipboard.writeText(v).then(() => toast('Calendar link copied'), () => { $('#fdUrl').select(); toast('Press Ctrl+C to copy'); }); } catch (e) { $('#fdUrl').select(); toast('Press Ctrl+C to copy'); } };
      $('#fdUrl').onclick = e => e.target.select();
      $('#fdReset').onclick = async () => {
        if (!$('#fdReset').dataset.sure) { $('#fdReset').dataset.sure = '1'; $('#fdReset').textContent = 'Click again to confirm: make a new link'; return; }
        try { token = await getFeedToken(true); draw(); toast('New link made. The old one no longer works.'); } catch (err) { $('#fdMsg').textContent = err.message || String(err); }
      };
    };
    draw();
  }

  /* ====================== Notes, Documents and files (photos & PDFs on anything) ====================== */
  const isKNote = t => t.type === 'note';
  const isDoc = t => t.type === 'doc';
  const isPaper = t => !!t && (t.type === 'note' || t.type === 'doc');
  const paperView = v => v.startsWith('notes') || v === 'docs';
  const touchNote = n => { n.editedAt = Date.now(); };

  // ---- locked items: body, checklist and number are scrambled with a passphrase (AES-GCM) before they're saved or synced
  const SEALED = ['body', 'items', 'number'];
  const vault = { key: null, plain: {}, json: {}, sealedAs: {}, timer: null, hiddenAt: 0, again: false, busy: false };
  const vaultItem = () => S.tasks.find(t => t.type === 'vault');
  const shut = t => !!(t && t.locked && !vault.plain[t.id]);
  // A view of an item where locked fields read/write the unlocked copy kept in memory
  function E(t) {
    if (!t || !t.locked) return t;
    const p = vault.plain[t.id]; if (!p) return t;
    return new Proxy(t, { get: (o, k) => SEALED.includes(k) ? p[k] : o[k], set: (o, k, v) => { if (SEALED.includes(k)) p[k] = v; else o[k] = v; return true; } });
  }
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function deriveKey(pass, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encBytes(u8, key) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key || vault.key, u8)); const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out; }
  async function decBytes(u8, key) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.subarray(0, 12) }, key || vault.key, u8.subarray(12))); }
  const encStr = async (s, key) => b64(await encBytes(new TextEncoder().encode(s), key));
  const decStr = async (s, key) => new TextDecoder().decode(await decBytes(unb64(s), key));
  const allItems = () => S.tasks.concat(S.trash.tasks);

  async function openPlain() {
    for (const t of allItems()) {
      if (!t.locked || !t.sealed || (vault.plain[t.id] && vault.sealedAs[t.id] === t.sealed)) continue;
      try { const j = await decStr(t.sealed); vault.plain[t.id] = JSON.parse(j); vault.json[t.id] = j; vault.sealedAs[t.id] = t.sealed; } catch (e) { }
    }
  }
  // Re-scramble unlocked copies that changed (called from save())
  async function reseal() {
    if (!vault.key) return;
    if (vault.busy) { vault.again = true; return; }
    vault.busy = true; let ch = false;
    try {
      for (const t of allItems()) {
        const p = vault.plain[t.id]; if (!t.locked || !p) continue;
        const j = JSON.stringify(p); if (vault.json[t.id] === j) continue;
        t.sealed = await encStr(j); vault.json[t.id] = j; vault.sealedAs[t.id] = t.sealed; ch = true;
      }
    } finally { vault.busy = false; }
    if (ch) { persistLocal(); schedulePush(); }
    if (vault.again) { vault.again = false; reseal(); }
  }
  // Another computer changed a locked item while it's open here
  let plainChecking = false;
  function checkPlainFresh() {
    if (!vault.key || plainChecking) return;
    if (!allItems().some(t => t.locked && t.sealed && vault.sealedAs[t.id] !== t.sealed)) return;
    plainChecking = true; openPlain().then(() => { plainChecking = false; render(); });
  }
  function lockVault(quiet) {
    if (!vault.key) return;
    vault.key = null; vault.plain = {}; vault.json = {}; vault.sealedAs = {}; keyForget();
    Object.keys(urlCache).forEach(k => { if (encUrls.has(k)) { URL.revokeObjectURL(urlCache[k]); delete urlCache[k]; } }); encUrls.clear();
    if (!$('#lightbox').hidden) { const n = taskById($('#lightbox').dataset.note); if (n && n.locked) $('#lightbox').hidden = true; }
    render(); if (appLockOn()) showAppLock(); else if (!quiet) toast('Locked. Payments and locked notes ask for the passphrase again.');
  }
  function armAutoLock() { } // no timed lock any more: unlock once and it stays open (computers: until the browser closes; phones: for good)
  /* ---- App lock and remembering the passphrase ----
     Computers: Tally asks for the passphrase when it opens, once per browser session (a session cookie marks it), never while the browser stays open.
     Phones: no lock on opening (the phone has its own); Payments ask once, then the device remembers.
     The key itself is kept in this device's own database as a key the browser can use but never reveal. "Lock now" forgets it. */
  const APPLOCK_KEY = 'tally-applock';
  const onPhone = () => IS_ANDROID || /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches); // the device, not the window size: a narrow window on a computer still locks
  const appLockWanted = () => { try { const v = localStorage.getItem(APPLOCK_KEY); return v === null ? !onPhone() : v === '1'; } catch (e) { return !onPhone(); } };
  const appLockOn = () => appLockWanted() && !!vaultItem();
  const SESS = 'tally_unl';
  // Marked for this Tally window only: a refresh doesn't ask again, closing Tally and opening it again does
  const sessMark = on => { try { if (on) sessionStorage.setItem(SESS, '1'); else sessionStorage.removeItem(SESS); sessionStorage.removeItem(SESS + '_left'); } catch (e) { } };
  // Browsers can bring a closed window back with its session ("continue where you left off"), so the mark only counts if
  // Tally was gone for less than half a minute (a refresh), not when it was closed and opened again later
  const sessHas = () => { try { const left = Number(sessionStorage.getItem(SESS + '_left') || 0); return sessionStorage.getItem(SESS) === '1' && (!left || Date.now() - left < 30000); } catch (e) { return false; } };
  window.addEventListener('pagehide', () => { try { sessionStorage.setItem(SESS + '_left', String(Date.now())); } catch (e) { } });
  window.addEventListener('pageshow', e => { if (e.persisted && appLockOn() && !onPhone() && !sessHas()) lockVault(true); });
  function keyDb() { return new Promise((res, rej) => { const r = indexedDB.open('tally-key', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function keyStore(v) { try { const db = await keyDb(); await new Promise((res, rej) => { const tx = db.transaction('k', 'readwrite'); if (v) tx.objectStore('k').put(v, 'vault'); else tx.objectStore('k').delete('vault'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { } }
  async function keyLoad() { try { const db = await keyDb(); return await new Promise(res => { const r = db.transaction('k').objectStore('k').get('vault'); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); } catch (e) { return null; } }
  function keyRemember() { if (!vault.key) return; keyStore(vault.key); sessMark(true); }
  function keyForget() { keyStore(null); sessMark(false); }
  // At start-up: use the remembered key if this device may (phone: always; computer: same browser session)
  async function vaultRestore() {
    const v = vaultItem(); if (!v || vault.key) return !!vault.key;
    if (!onPhone() && appLockWanted() && !sessHas()) { keyForget(); return false; }
    const key = await keyLoad(); if (!key) return false;
    try { if (await decStr(v.check, key) !== 'tally-vault-ok') throw 0; } catch (e) { keyForget(); return false; }
    vault.key = key; await openPlain(); return true;
  }
  const dropPreLock = () => { const e = document.getElementById('preLock'); if (e) e.remove(); };
  function showAppLock() {
    if (!appLockOn() || vault.key) return;
    try { localStorage.setItem('tally-applock-seen', '1'); } catch (e) { } // next start, cover the app straight away (shell.html)
    let el = $('#applock'); if (!el) { el = document.createElement('div'); el.id = 'applock'; el.className = 'applock'; document.body.appendChild(el); }
    if (!el.hidden && el.innerHTML) return;
    el.innerHTML = '<form class="applock-box" id="alForm" autocomplete="on"><span class="brand-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M26.4 13.2A11.4 11.4 0 1 1 20.3 6.4" fill="none" stroke="#13923f" stroke-width="2.4" stroke-linecap="round"/><path d="M8.6 14.6l5.2 5.4L27.4 3.6" fill="none" stroke="#13923f" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><h2>Tally is locked</h2>' +
      '<input type="text" name="username" value="Tally" autocomplete="username" hidden><input type="password" class="ctl" id="alPass" autocomplete="current-password" placeholder="Passphrase" aria-label="Passphrase"><button type="submit" class="chipbtn solid">Unlock</button><p class="hint" id="alMsg"></p>' + (builtLabel() ? '<p class="hint applock-built">' + esc(builtLabel()) + '</p>' : '') + '</form>';
    el.hidden = false; document.body.classList.add('applocked'); dropPreLock();
    $('#alForm').onsubmit = e => { e.preventDefault(); appUnlock(); };
    setTimeout(() => { const i = $('#alPass'); if (i) i.focus(); }, 50);
  }
  // A new browser has nothing when Tally opens, so it doesn't know there's a passphrase yet. Once sync brings it in, lock straight away.
  function lockIfSynced() { if (appLockOn() && !vault.key && !onPhone() && !sessHas()) showAppLock(); }
  function hideAppLock() { const el = $('#applock'); if (el) { el.hidden = true; el.innerHTML = ''; } document.body.classList.remove('applocked'); }
  // Start-up: on a computer without this session's mark, cover the app straight away; otherwise try the remembered key
  function startLock() {
    if (!appLockOn() || onPhone()) { try { localStorage.removeItem('tally-applock-seen'); } catch (e) { } }
    if (appLockOn() && !onPhone() && !sessHas()) showAppLock();
    vaultRestore().then(ok => { if (ok) { hideAppLock(); render(); } else showAppLock(); dropPreLock(); }, dropPreLock);
  }
  async function appUnlock() {
    const v = vaultItem(), msg = $('#alMsg'), p1 = $('#alPass').value; if (!v || !p1) return;
    msg.textContent = 'Checking…';
    const key = await deriveKey(p1, unb64(v.salt));
    try { if (await decStr(v.check, key) !== 'tally-vault-ok') throw 0; } catch (e) { msg.textContent = 'That passphrase isn’t right.'; $('#alPass').select(); return; }
    vault.key = key; await openPlain(); keyRemember();
    hideAppLock(); render();
  }
  function needVault() { return vault.key ? Promise.resolve(true) : new Promise(res => openVaultSheet(res)); }
  function openVaultSheet(done) {
    const setup = !vaultItem(), el = $('#sheet');
    ui.vaultDone = done || null;
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="vTitle"><div class="sheet-head"><h2 id="vTitle">' + (setup ? 'Choose a passphrase for locked items' : 'Unlock locked items') + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      (setup ? '<p>Locked notes and documents are scrambled on this computer before they sync, so nobody can read them without this passphrase, not even the database. Locked items stay locked on every computer and open with the same passphrase.</p><p><b>Write it down somewhere safe.</b> If you forget it, locked items can’t be recovered.</p>'
        : '<p>Enter your passphrase. ' + (onPhone() ? 'This phone remembers it after that.' : 'Tally remembers it until you close it.') + '</p>') +
      '<input type="password" class="ctl" id="vPass" autocomplete="' + (setup ? 'new-password' : 'current-password') + '" placeholder="Passphrase" aria-label="Passphrase">' +
      (setup ? '<input type="password" class="ctl" id="vPass2" autocomplete="new-password" placeholder="Type it again" aria-label="Type the passphrase again" style="margin-top:8px">' : '') +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:12px"><button type="button" class="chipbtn solid" id="vGo">' + (setup ? 'Set passphrase' : 'Unlock') + '</button><span class="hint" id="vMsg"></span></div></div></div>';
    el.hidden = false; setTimeout(() => $('#vPass') && $('#vPass').focus(), 30);
  }
  async function vaultSubmit() {
    const v = vaultItem(), p1 = $('#vPass').value, msg = $('#vMsg');
    if (!v) {
      if (p1.length < 6) { msg.textContent = 'Use at least 6 characters.'; return; }
      if (p1 !== $('#vPass2').value) { msg.textContent = 'The two don’t match.'; return; }
      msg.textContent = 'Setting up…';
      const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey(p1, salt);
      vault.key = key; newTask({ id: 'vault', type: 'vault', salt: b64(salt), check: await encStr('tally-vault-ok', key) }); save();
    } else {
      msg.textContent = 'Checking…';
      const key = await deriveKey(p1, unb64(v.salt));
      try { if (await decStr(v.check, key) !== 'tally-vault-ok') throw 0; } catch (e) { msg.textContent = 'That passphrase isn’t right.'; $('#vPass').select(); return; }
      vault.key = key;
    }
    await openPlain(); keyRemember(); closeSheet();
    const d = ui.vaultDone; ui.vaultDone = null; render(); if (d) d(true);
  }
  async function encryptStored(key) { const b = await fget(key); if (!b) return false; await fput(key, new Blob([await encBytes(new Uint8Array(await b.arrayBuffer()))])); return true; }
  async function decryptStored(key, type) { const b = await fget(key); if (!b) return false; await fput(key, new Blob([await decBytes(new Uint8Array(await b.arrayBuffer()))], { type })); return true; }
  async function lockItem(raw) {
    if (!(await needVault())) return;
    raw = taskById(raw.id) || raw;
    const p = { body: raw.body, items: raw.items, number: raw.number, texts: {} };
    (raw.attachments || []).forEach(a => { if (a.text) p.texts[a.id] = a.text; });
    for (const a of raw.attachments || []) {
      if (a.enc) continue;
      for (const key of [a.id, a.id + '_t']) { if (!(await fget(key))) { const b = await blobFor(a, key !== a.id, true); if (b) await fput(key, b); } }
      if (await encryptStored(a.id)) { if (a.thumb) await encryptStored(a.id + '_t'); a.enc = true; a.up = false; a.upT = false; [a.id, a.id + '_t'].forEach(k => { if (urlCache[k]) encUrls.add(k); }); }
    }
    const j = JSON.stringify(p); raw.sealed = await encStr(j);
    SEALED.forEach(k => delete raw[k]); (raw.attachments || []).forEach(a => delete a.text);
    raw.locked = true; vault.plain[raw.id] = p; vault.json[raw.id] = j; vault.sealedAs[raw.id] = raw.sealed;
    touchNote(raw); save(); render(); uploadPending(); toast('Locked. It opens with your passphrase.');
  }
  async function unlockItem(raw) {
    if (!(await needVault())) return;
    const p = vault.plain[raw.id]; if (!p) return;
    for (const a of raw.attachments || []) {
      if (!a.enc) continue;
      for (const key of [a.id, a.id + '_t']) { if (!(await fget(key))) { const b = await blobFor(a, key !== a.id, true); if (b) await fput(key, b); } }
      if (await decryptStored(a.id, a.mime)) { if (a.thumb) await decryptStored(a.id + '_t', 'image/jpeg'); a.enc = false; a.up = false; a.upT = false; }
      if (p.texts && p.texts[a.id]) a.text = p.texts[a.id];
    }
    SEALED.forEach(k => { if (p[k] !== undefined) raw[k] = p[k]; });
    delete raw.sealed; delete raw.locked; delete vault.plain[raw.id];
    [].concat(raw.attachments || []).forEach(a => [a.id, a.id + '_t'].forEach(k => encUrls.delete(k)));
    touchNote(raw); save(); render(); uploadPending(); toast('No longer locked');
  }


  /* ---------- Korean flashcards (original site only, like Payments; api/_cfg.js features 'korean') ----------
     Each card is an item with type:'kocard': title = the Korean, ko = { back, ex, src, note, hits, rev, known, s, s2 }.
     s is the schedule Korean → meaning, s2 meaning → Korean (only when rev is on); known cards are never reviewed. See src/korean.js.
     Word packs are in src/korean-packs.js. One item type:'kocfg' holds the settings and the daily review log, so streaks follow you between devices.
     The voice is picked per device (voices differ by device), saved in localStorage 'tally-ko-voice'. */
  const K = window.TallyKo, KO_PACKS = window.TallyKoPacks || [];
  const KO_VOICE_KEY = 'tally-ko-voice', KO_MALE = /injoon|hyunsu|bongjin|gookmin|jihun|male|남성|남자/i;
  const koCards = () => S.tasks.filter(isKo);
  const koByFront = front => koCards().find(c => K.sameFront(c.title, front));
  const koOrder = c => (c.ko || {}).later || c.createdAt; // new cards come up in this order; "Not now" sends one to the back
  const KO_LEECH = 8; // a card forgotten this many times is set aside on its own (Anki's leech threshold)
  const koKey = s => String(s || '').replace(/[\s.,!?~…"'“”‘’()]/g, '').toLowerCase();
  function koCfg(create) {
    let c = S.tasks.filter(t => t.type === 'kocfg').sort((a, b) => a.createdAt - b.createdAt)[0];
    if (!c && create) c = newTask({ type: 'kocfg', title: 'Korean settings', cfg: {} });
    return Object.assign({ newPerDay: 10, log: {} }, c ? c.cfg : {}, { item: c || null });
  }
  function koSetCfg(patch) { const c = koCfg(true).item; c.cfg = Object.assign({}, c.cfg, patch); }
  function koLogAdd(isNew) {
    const T = todayISO(), cfg = koCfg(true), log = Object.assign({}, cfg.log), day = Object.assign({ r: 0, n: 0 }, log[T]);
    day.r++; if (isNew) day.n++; log[T] = day;
    Object.keys(log).sort().slice(0, -180).forEach(k => delete log[k]); // keep about six months
    koSetCfg({ log });
  }
  // What's waiting today: reviews that are due, plus new cards up to the daily limit
  function koToday() {
    const T = todayISO(), cfg = koCfg(), cs = koCards().filter(c => { const k = c.ko || {}; return !k.known && !k.aside; }).sort((a, b) => koOrder(a) - koOrder(b));
    const due = [], fresh = [];
    for (const c of cs) {
      const k = c.ko || {};
      const one = K.isDue(k.s, T) || K.isNewCard(k.s) || (k.s && k.s.last === T); // Korean → English is on today, or was done today
      if (K.isDue(k.s, T)) due.push({ id: c.id, dir: 1 }); else if (K.isNewCard(k.s)) fresh.push({ id: c.id, dir: 1, src: k.src || '' });
      // the other direction waits for another day, so the two sides of one card never meet in the same day (Anki's "bury siblings")
      // English → Korean removed (Dec 8, 2026): Korean → English only
      if (false && (k.rev || cfg.rev) && k.s && k.s.reps && !one) { if (K.isDue(k.s2, T)) due.push({ id: c.id, dir: 2 }); else if (K.isNewCard(k.s2)) fresh.push({ id: c.id, dir: 2 }); }
    }
    // "New cards from" (cfg.focus, a pack's name): that pack's new cards come first, the rest after it runs out
    if (cfg.focus) { const srcOf = x => x.src; /* kept on each entry: looking 9,000 cards up one by one froze the phone for seconds on every tap */ const a = fresh.filter(x => srcOf(x) === cfg.focus), b = fresh.filter(x => srcOf(x) !== cfg.focus); fresh.length = 0; fresh.push(...a, ...b); }
    const left = Math.max(0, cfg.newPerDay - ((cfg.log[T] || {}).n || 0));
    return { due, fresh: fresh.slice(0, left), freshAll: fresh.length, freshList: fresh };
  }
  /* ---- Packs tab: every pack, the ones you've added (with how far along you are) and the ones you haven't ---- */
  function koPacksPage(cs, cfg) {
    const by = {}; cs.forEach(c => { const k = c.ko || {}, s = k.src || ''; const b = by[s] || (by[s] = { all: 0, known: 0, learning: 0, fresh: 0, aside: 0 }); b.all++; if (k.known) b.known++; else if (k.aside) b.aside++; else if (K.isNewCard(k.s)) b.fresh++; else b.learning++; });
    const names = new Set(KO_PACKS.map(p => p.name)), have = new Set(cs.map(c => koKey(c.title)));
    const added = KO_PACKS.filter(p => by[p.name]), left = koPacksLeft(have).filter(p => !by[p.name]);
    const own = Object.keys(by).filter(s => !names.has(s)).reduce((a, s) => { const b = by[s]; Object.keys(b).forEach(k => a[k] = (a[k] || 0) + b[k]); return a; }, {});
    const bar = b => { const w = x => (x / b.all * 100).toFixed(2) + '%'; return '<div class="ko-pbar" title="' + b.known + ' known · ' + b.learning + ' learning · ' + b.fresh + ' new' + (b.aside ? ' · ' + b.aside + ' set aside' : '') + '"><i class="k" style="width:' + w(b.known) + '"></i><i class="l" style="width:' + w(b.learning) + '"></i></div>'; };
    const nums = b => '<span class="ko-pnums"><b>' + b.known.toLocaleString() + '</b> known · <b>' + b.learning.toLocaleString() + '</b> learning · <b>' + b.fresh.toLocaleString() + '</b> new' + (b.aside ? ' · ' + b.aside + ' set aside' : '') + '</span>';
    let h = '<p class="hint ko-phint">Each card remembers which pack it came from. Pick a pack for <b>New cards from</b> to learn it next; reviews of everything you’ve learned carry on either way.</p>';
    h += '<div class="section-head">Your packs <span class="n">' + added.length + '</span></div><div class="ko-plist">' + added.map(p => {
      const b = by[p.name], on = cfg.focus === p.name;
      return '<div class="ko-prow' + (on ? ' on' : '') + '"><div class="ko-pmain"><div class="ko-ptitle"><b>' + esc(p.name) + '</b><span>' + b.all.toLocaleString() + ' cards</span>' + (on ? '<em>New cards come from here</em>' : '') + '</div><span class="ko-pabout">' + esc(p.about) + '</span>' + bar(b) + nums(b) + '</div>' +
        '<div class="ko-pbtns"><button type="button" class="chipbtn" data-kopsee="' + esc(p.name) + '">See cards</button>' + (b.fresh ? '<button type="button" class="chipbtn" data-kopsort="' + esc(p.name) + '">Quick sort</button>' : '') +
        (b.fresh ? (on ? '<button type="button" class="chipbtn" data-kopfocus="">Back to normal order</button>' : '<button type="button" class="chipbtn solid" data-kopfocus="' + esc(p.name) + '">Learn next</button>') : '') + '</div></div>';
    }).join('') + (own.all ? '<div class="ko-prow"><div class="ko-pmain"><div class="ko-ptitle"><b>Your own words</b><span>' + own.all.toLocaleString() + ' cards</span></div><span class="ko-pabout">Added by you: the boxes, transcripts, Netflix, Kindle highlights</span>' + bar(own) + nums(own) + '</div></div>' : '') + '</div>';
    if (left.length) h += '<div class="section-head">More packs <span class="n">' + left.length + '</span></div>' + koPackHtml(have);
    return h;
  }
  // Which pack new cards come from: every pack (or source) with cards you haven't seen yet, biggest first
  function koFocusHtml(cfg) {
    const n = {}; koCards().forEach(c => { const k = c.ko || {}; if (!k.known && !k.aside && K.isNewCard(k.s)) { const s = k.src || ''; n[s] = (n[s] || 0) + 1; } });
    const srcs = Object.keys(n).filter(Boolean).sort((a, b) => n[b] - n[a]);
    if (cfg.focus && !srcs.includes(cfg.focus)) srcs.unshift(cfg.focus);
    return '<label class="ko-chk">New cards from <select class="ctl" data-kocfg="focus"><option value=""' + (cfg.focus ? '' : ' selected') + '>Everything, in the order added</option>' +
      srcs.map(s => '<option value="' + esc(s) + '"' + (cfg.focus === s ? ' selected' : '') + '>' + esc(s) + ' (' + (n[s] || 0).toLocaleString() + ' new)</option>').join('') + '</select></label>';
  }
  const koCount = () => { if (!koOn()) return 0; const t = koToday(); return t.due.length + t.fresh.length; };
  function koStart() {
    const t = koToday();
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    ui.ko.sort = null; ui.ko.q = shuffle(t.due).concat(t.fresh); ui.ko.done = 0; ui.ko.total = ui.ko.q.length; ui.ko.shown = false;
    ui.ko.tab = 'home';
    renderMain();
  }
  // English → Korean right now: every card you've already learned the other way, due ones first (up to 20)
  function koStartRev() {
    const T = todayISO(), cs = koCards().filter(c => { const k = c.ko || {}; return !k.known && !k.aside && k.back && k.s && k.s.reps; });
    const due = cs.filter(c => K.isDue((c.ko || {}).s2, T)), fresh = cs.filter(c => K.isNewCard((c.ko || {}).s2));
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const q = shuffle(due).concat(shuffle(fresh)).slice(0, 20).map(c => ({ id: c.id, dir: 2 }));
    if (!q.length) { toast('Learn a few cards Korean → English first. They come back the other way once you know them.'); return; }
    ui.ko.sort = null; ui.ko.q = q; ui.ko.done = 0; ui.ko.total = q.length; ui.ko.shown = false; ui.ko.tab = 'home';
    renderMain();
  }
  function koStop() { ui.ko.q = null; ui.ko.sort = null; try { if (NATIVE_TTS) ttsCall('stop'); else speechSynthesis.cancel(); } catch (e) { } renderSide(); renderMain(); }
  const koCur = () => { while (ui.ko.q && ui.ko.q.length && !taskById(ui.ko.q[0].id)) ui.ko.q.shift(); return ui.ko.q && ui.ko.q[0]; };
  function koGrade(g) {
    const cur = koCur(); if (!cur || !ui.ko.shown) return;
    const c = taskById(cur.id), key = cur.dir === 2 ? 's2' : 's', was = (c.ko || {})[key];
    const isNew = K.isNewCard(was);
    const ns = K.grade(was, g, todayISO());
    c.ko = Object.assign({}, c.ko, { [key]: ns });
    koLogAdd(isNew);
    ui.ko.q.shift();
    const leech = g === 1 && ns.lapses >= KO_LEECH && !(c.ko || {}).aside;
    if (leech) { c.ko = Object.assign({}, c.ko, { aside: true }); ui.ko.q = ui.ko.q.filter(x => x.id !== c.id); }
    else if (g === 1) ui.ko.q.push(cur); else ui.ko.done++;
    ui.ko.shown = false;
    save(); renderSide(); renderMain();
    if (leech) toast(c.title + ' keeps slipping (forgotten ' + ns.lapses + ' times), so it’s set aside for now. Bring it back from Korean → Set aside when you’re ready.');
  }
  // "Not now": a new card goes to the back of the line of new words and comes up again later; the next one takes its place today
  function koEndOfLine() { return koCards().reduce((m, c) => Math.max(m, koOrder(c)), Date.now()) + 1; }
  function koLater() {
    const cur = koCur(); if (!cur) return;
    const c = taskById(cur.id); snapshot();
    c.ko = Object.assign({}, c.ko, { later: koEndOfLine() });
    ui.ko.q = ui.ko.q.filter(x => x.id !== c.id); ui.ko.shown = false;
    const inQ = new Set(ui.ko.q.map(x => x.id + ':' + x.dir)), nx = koToday().freshList.find(x => x.id !== c.id && !inQ.has(x.id + ':' + x.dir));
    if (nx) ui.ko.q.push(nx);
    save(); renderSide(); renderMain(); toast('Not now: ' + c.title + ' moved to the back of the line', true);
  }
  // "Set aside" (Anki's suspend): out of reviews until you bring it back. Nothing about the card is lost.
  function koAside(id, on) {
    const c = taskById(id); if (!c) return; snapshot();
    c.ko = Object.assign({}, c.ko, { aside: !!on });
    if (on && ui.ko.q) { ui.ko.q = ui.ko.q.filter(x => x.id !== id); ui.ko.shown = false; }
    if (!on && K.isNewCard((c.ko || {}).s)) c.ko.later = koEndOfLine(); // a new word you bring back joins the end of the line
    save(); renderSide(); renderMain(); toast((on ? 'Set aside: ' : 'Back in your reviews: ') + c.title, true);
  }
  function koKnow() { // a card you already know: never shown again (undo in the toast, or untick it in the card)
    const cur = koCur(); if (!cur) return;
    const c = taskById(cur.id); snapshot();
    c.ko = Object.assign({}, c.ko, { known: true });
    ui.ko.q = ui.ko.q.filter(x => x.id !== c.id); ui.ko.shown = false;
    save(); renderSide(); renderMain(); toast('Marked as known: ' + c.title + '. It won’t come up again', true);
  }
  /* ---- audio: the device's own Korean voices; a male voice when the device has one ---- */
  // In the Android app the in-app browser has no speech, so the app's own TallySpeech plugin speaks (phone's text-to-speech).
  const IN_APP = (() => { try { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); } catch (e) { return false; } })();
  const NATIVE_TTS = (() => { try { const C = window.Capacitor; return IN_APP && (C.PluginHeaders || []).some(h => h.name === 'TallySpeech'); } catch (e) { return false; } })();
  function ttsCall(method, opts) { const C = window.Capacitor, P = C.Plugins && C.Plugins.TallySpeech; return P && typeof P[method] === 'function' ? P[method](opts || {}) : C.nativePromise('TallySpeech', method, opts || {}); }
  const nativeVoices = { list: null, asked: false };
  function loadNativeVoices() {
    if (!NATIVE_TTS || nativeVoices.asked) return; nativeVoices.asked = true;
    ttsCall('voices', { lang: 'ko' }).then(r => { nativeVoices.list = (r && r.voices) || []; if (ui.view === 'korean' && !ui.ko.q) renderMain(); }, () => { nativeVoices.list = []; });
  }
  const koVoices = () => { if (IN_APP) { loadNativeVoices(); return nativeVoices.list || []; } try { return speechSynthesis.getVoices().filter(v => /^ko([-_]|$)/i.test(v.lang))  /* ko-KR, not kok (Konkani) */; } catch (e) { return []; } };
  function koVoice() {
    const vs = koVoices(); if (!vs.length) return null;
    let pick = ''; try { pick = localStorage.getItem(KO_VOICE_KEY) || ''; } catch (e) { }
    return vs.find(v => v.name === pick) || vs.find(v => KO_MALE.test(v.name)) || vs[0];
  }
  // Speakers and Bluetooth headphones doze off when nothing plays and miss the first split second when they wake.
  // So before speaking, an inaudible tone wakes them (and keeps them awake while you're reviewing; it stops after 2 idle minutes).
  const koWake = { ctx: null, idle: null };
  function koWakeAudio() {
    let wait = 0;
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return 0;
      if (!koWake.ctx) { const ctx = koWake.ctx = new C(), g = ctx.createGain(), o = ctx.createOscillator(); g.gain.value = 0.00002; o.frequency.value = 440; o.connect(g); g.connect(ctx.destination); o.start(); wait = 450; }
      else if (koWake.ctx.state !== 'running') { koWake.ctx.resume(); wait = 450; }
      clearTimeout(koWake.idle); koWake.idle = setTimeout(() => { try { koWake.ctx.suspend(); } catch (e) { } }, 120000);
    } catch (e) { }
    return wait;
  }
  function koSpeak(text) {
    if (!text) return;
    if (IN_APP) {
      if (!NATIVE_TTS) { toast('Install the newest Tally app to hear Korean on this phone'); return; }
      const v = koVoice(); ttsCall('speak', { text, lang: 'ko-KR', voice: v ? v.name : '' }).catch(e => toast(/voice/i.test(e && e.message || '') ? 'No Korean voice on this phone yet. Settings → Text-to-speech → Google (gear) → Install voice data → Korean' : 'Couldn’t play the sound'));
      return;
    }
    if (!('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const go = () => { const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; const v = koVoice(); if (v) u.voice = v; speechSynthesis.speak(u); };
      const wait = koWakeAudio(); clearTimeout(koWake.say); if (wait) koWake.say = setTimeout(go, wait); else go();
    } catch (e) { }
  }
  const koVoiceLabel = v => IN_APP ? 'Voice ' + v.name.replace(/^ko-kr-x-/i, '').replace(/-(local|network)$/i, '') + (v.network ? ' (needs internet)' : '') : v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*-\s*Korean.*$/i, '').replace(/\s*\(Natural\)/, ' (natural)') + (KO_MALE.test(v.name) ? ' · male' : '');
  function koVoiceHtml() {
    const vs = koVoices(), cur = koVoice();
    if (IN_APP && !NATIVE_TTS) return '<p class="hint ko-novoice">Install the newest Tally app to hear Korean on this phone.</p>';
    if (IN_APP && !nativeVoices.list) return '';
    if (!vs.length) return '<p class="hint ko-novoice">This device has no Korean voice, so cards are silent. On a Windows computer, Edge has a male Korean voice built in (InJoon). In Chrome: Windows Settings → Time &amp; language → Speech → Add voices → Korean. On Android: Settings → Text-to-speech → Google → Korean.</p>';
    return '<label class="ko-chk">Voice <select class="ctl" id="koVoice">' + vs.map(v => '<option value="' + esc(v.name) + '"' + (cur && v.name === cur.name ? ' selected' : '') + '>' + esc(koVoiceLabel(v)) + '</option>').join('') + '</select><button type="button" class="linkbtn" data-kosay="안녕하세요, 반가워요.">Test</button></label>' +
      (vs.some(v => KO_MALE.test(v.name)) ? '' : '<span class="hint">' + (IS_ANDROID ? 'For a male voice, pick one in Android’s settings: Settings → search “Text-to-speech” → Google (the gear) → Install voice data → Korean, then choose a voice. Tally then uses it.' : 'No male Korean voice on this device. Open Tally in Microsoft Edge for one (InJoon).') + '</span>');
  }
  // The card's word, highlighted in its example sentence (also when the word is a verb like 서운하다 → 서운해서)
  function koMark(ex, front) {
    const e = String(ex || ''); if (!e) return '';
    const tries = [front, front.replace(/하다$|다$/, ''), front.split(' ')[0].replace(/다$/, '')].filter(x => x && x.length >= 1);
    for (const w of tries) { const i = e.indexOf(w); if (i >= 0) return esc(e.slice(0, i)) + '<mark>' + esc(e.slice(i, i + w.length)) + '</mark>' + esc(e.slice(i + w.length)); }
    return esc(e);
  }
  // Only the packs you haven't added: once a pack is in, there's nothing more to do with it here
  function koPacksLeft(have) {
    const done = koCfg().packs || {};
    return KO_PACKS.filter(p => p.big ? !done[p.id] : p.cards.some(c => !have.has(koKey(c.front))));
  }
  function koPackHtml(have) {
    return '<div class="ko-packs">' + koPacksLeft(have).map(p => {
      const n = p.big ? p.count : p.cards.filter(c => !have.has(koKey(c.front))).length;
      return '<div class="ko-pack"><div><b>' + esc(p.name) + '</b><span>' + esc(p.about) + ' · ' + (p.big ? p.count : p.cards.length).toLocaleString() + ' words</span></div>' +
        '<button type="button" class="chipbtn' + (have.size ? '' : ' solid') + '" data-kopack="' + p.id + '">Add ' + n.toLocaleString() + '</button></div>';
    }).join('') + '</div>';
  }
  /* ---- the "+ Tally" bookmark: on Netflix (or YouTube) it takes the subtitle on screen and the show's name and opens Tally with them filled in.
     Netflix shows subtitles as text in .player-timedtext and the title in [data-uia=video-title]; YouTube captions are in .ytp-caption-window-container.
     Text you've selected on any page wins. No % in the code: browsers decode javascript: links. ---- */
  function koBookmarklet() {
    return 'javascript:(()=>{const q=s=>document.querySelector(s),j=e=>e?e.innerText.replace(/\\s*\\n\\s*/g,\' \').trim():\'\';' +
      'let t=String(getSelection()).trim()||j(q(\'.player-timedtext\'))||j(q(\'.ytp-caption-window-container\'));const v=q(\'video\');if(v)v.pause();' +
      'if(!t){alert(\'Tally: no subtitle on screen. Turn on Korean subtitles and pause on the line.\');return}' +
      'const tt=q(\'[data-uia=video-title]\');let s=(tt?[...tt.children].map(j).filter(Boolean).join(\' \')||j(tt):\'\')||(location.host.includes(\'youtube\')?j(q(\'h1.ytd-watch-metadata\'))||j(q(\'#title h1\')):\'\')||document.title.replace(/\\s*[-|]\\s*(Netflix|YouTube)\\s*$/i,\'\');' +
      'window.open(' + JSON.stringify(location.origin + location.pathname).replace(/"/g, "'") + '+\'?ko=\'+encodeURIComponent(t)+\'&src=\'+encodeURIComponent(s.slice(0,120))+\'&from=\'+encodeURIComponent(location.host.includes(\'youtube\')?\'YouTube\':location.host.includes(\'netflix\')?\'Netflix\':location.host),\'tally\')})()';
  }
  function koFromLink() { // Tally opened by the bookmark: fill in the boxes
    let qs; try { qs = new URLSearchParams(location.search); } catch (e) { return; }
    const line = qs.get('ko'); if (line === null) return;
    history.replaceState(null, '', location.pathname);
    if (!KO_ON) return;
    if (!koOn()) { toast('Sign in first (Turn on sync, bottom left), then click + Tally again.'); return; }
    // the line without the dashes Netflix puts before each speaker
    ui.ko.pre = { ex: line.replace(/\s+/g, ' ').replace(/(^|\s)[-–]\s+/g, '$1').trim().slice(0, 300), src: (qs.get('src') || '').trim().slice(0, 120), w: (qs.get('w') || '').trim().slice(0, 80), from: (qs.get('from') || 'the bookmark').slice(0, 40) };
    ui.ko.q = null; ui.ko.tab = 'home'; setView('korean');
    setTimeout(() => { const f = $('#kaFront'); if (f) f.focus(); }, 50);
  }
  // Four boxes to add a card: Korean, English, the full line, the show. The show is kept for the next card.
  function koAddHtml() {
    const pre = ui.ko.pre;
    const f = (id, ph, cls, lang, val) => '<input class="ctl ' + cls + '" id="' + id + '" placeholder="' + ph + '" autocomplete="off"' + (lang ? ' lang="ko"' : '') + ' value="' + esc(val || '') + '" aria-label="' + ph + '">';
    const dr = (!pre && ui.ko.draft) || {};
    return '<div class="ko-addrow' + (pre ? ' pre' : '') + '">' + f('kaFront', 'Korean', 'ka-front', true, pre ? pre.w : dr.kaFront) + f('kaBack', 'English', 'ka-back', false, dr.kaBack) + f('kaEx', 'The full line (optional)', 'ka-ex', true, pre ? pre.ex : dr.kaEx) + f('kaSrc', 'Show (optional)', 'ka-src', false, pre ? pre.src : (dr.kaSrc !== undefined ? dr.kaSrc : ui.ko.lastSrc)) +
      '<button type="button" class="chipbtn solid" data-kaadd="1">' + I.plus + 'Add</button>' +
      '<p class="ka-dup" id="kaDup"' + (koDupHtml(pre ? pre.w : dr.kaFront) ? '' : ' hidden') + '>' + koDupHtml(pre ? pre.w : dr.kaFront) + '</p>' +
      (pre ? '<p class="ka-hint">From ' + esc(pre.from) + '. Type the word you didn’t catch and its meaning, or just press Enter to save the whole line. <button type="button" class="linkbtn" data-kapre="1">Cancel</button></p>' : '') + '</div>';
  }
  /* Is it already a card? The same words (spaces and punctuation don't count), or another form of the same word
     (먹었어 → you have 먹다, 어차피요 → you have 어차피), worked out the way "tap a word" finds dictionary forms. */
  let koStemCache = { n: -1, map: null };
  function koStemsOf(c) {
    if (koStemCache.n !== S.tasks.length) koStemCache = { n: S.tasks.length, map: new Map() };
    const k = c.id + '|' + c.title; if (!koStemCache.map.has(k)) koStemCache.map.set(k, /\s/.test(c.title.trim()) ? [] : K.stems(c.title));
    return koStemCache.map.get(k);
  }
  function koNear(front) {
    const w = String(front || '').trim(); if (!w) return null;
    const same = koByFront(w); if (same) return { card: same, same: true };
    if (/\s/.test(w)) return null; // phrases: only the exact phrase counts
    const mine = new Set(K.stems(w)); if (!mine.size) return null;
    const cs = koCards();
    const t0 = c => c.title.replace(/\s/g, ''), close = c => /다$/.test(t0(c)) || (t0(c).length >= 2 && t0(c).length >= w.length - 2); // not a stray syllable
    const hit = cs.find(c => t0(c) !== w && mine.has(t0(c)) && close(c)) || cs.find(c => koStemsOf(c).some(x => /다$/.test(x) && mine.has(x)));
    return hit ? { card: hit, same: false } : null;
  }
  function koDupHtml(front) {
    const n = koNear(front); if (!n) return '';
    const c = n.card, k = c.ko || {}, what = '<b lang="ko">' + esc(c.title) + '</b>' + (k.back ? ' = ' + esc(trunc(k.back, 40)) : '') + (k.hits ? ' · heard ' + k.hits + '\u00d7' : '');
    return n.same ? I.check + 'Already a card: ' + what + '. Add just gives it a tally mark.'
      : 'You have ' + what + '. <button type="button" class="linkbtn" data-kanear="' + esc(c.id) + '">Add a tally mark to it instead</button> or Add to make a new card.';
  }
  function koTallyNear(id) {
    const c = taskById(id); if (!c) return;
    snapshot(); c.ko = Object.assign({}, c.ko, { hits: ((c.ko || {}).hits || 0) + 1 });
    ['kaFront', 'kaBack', 'kaEx'].forEach(x => { const el = $('#' + x); if (el) el.value = ''; }); ui.ko.draft = null; ui.ko.pre = null;
    save(); render(); toast('Tally mark added to ' + c.title + ' · heard ' + c.ko.hits + '\u00d7', true);
    const f = $('#kaFront'); if (f) f.focus();
  }
  function koAddFromRow() {
    const v = id => ($('#' + id) ? $('#' + id).value.trim() : '');
    let front = v('kaFront'), ex = v('kaEx'); if (!front) front = ex; // nothing typed: the whole line is the card
    if (!front) { $('#kaFront').focus(); return; }
    if (ex === front) ex = '';
    const p = { front, back: v('kaBack'), ex, src: v('kaSrc') };
    ui.ko.lastSrc = p.src; ui.ko.pre = null; ui.ko.draft = null;
    snapshot(); const r = koAdd(p); save(); render(); if (!r.dup) koFillCard(r.card);
    toast(r.dup ? 'Already a card: ' + r.card.title + ' · heard ' + r.card.ko.hits + '×' : 'Card added: ' + r.card.title + (p.back ? '' : '. Looking up the meaning…'), true);
    const f = $('#kaFront'); if (f) f.focus();
  }
  function renderKorean() {
    ui.ko = ui.ko || { tab: 'home', q: null };
    const cfg = koCfg(), cs = koCards(), T = todayISO();
    const tabs = '<div class="seg ko-tabs" role="group" aria-label="Korean"><button type="button" data-kotab="home" aria-pressed="' + (ui.ko.tab !== 'cards' && ui.ko.tab !== 'packs') + '">Review</button><button type="button" data-kotab="cards" aria-pressed="' + (ui.ko.tab === 'cards') + '">Cards <span class="n">' + cs.length + '</span></button><button type="button" data-kotab="packs" aria-pressed="' + (ui.ko.tab === 'packs') + '">Packs</button></div>';
    const actions = '';
    if (ui.ko.q) return { title: 'Korean', sub: 'Review', html: koReviewHtml(), actions: '' };
    const kq = modQ('korean');
    if (kq) { const hits = cs.filter(c => [c.title, JSON.stringify(c.ko || {})].join(' ').toLowerCase().includes(kq)); return { title: 'Korean', sub: hits.length + ' card' + (hits.length === 1 ? '' : 's') + ' with \u201c' + ui.search + '\u201d', html: hits.length ? koListHtml(hits) : empty('No matches', 'No card has \u201c' + ui.search + '\u201d.'), actions }; }
    if (ui.ko.sort) return { title: 'Korean', sub: 'Quick sort', html: koSortHtml(), actions: '' };
    if (ui.ko.tab === 'cards') return { title: 'Korean', sub: cs.length + ' card' + (cs.length === 1 ? '' : 's'), html: tabs + koAddHtml() + koListHtml(cs), actions };
    if (ui.ko.tab === 'packs') return { title: 'Korean', sub: 'Packs', html: tabs + koPacksPage(cs, cfg), actions };
    const td = koToday(), n = td.due.length + td.fresh.length, st = K.streak(cfg.log, T), heard = cs.reduce((a, c) => a + ((c.ko || {}).hits || 0), 0);
    const known = cs.filter(c => (c.ko || {}).known).length, doneToday = (cfg.log[T] || {}).r || 0, have = new Set(cs.map(c => koKey(c.title)));
    let h = tabs + koAddHtml() + '<div class="ko-home">';
    h += '<div class="ko-stats"><div class="pcard"><small>To review</small><b>' + td.due.length + '</b><em>' + td.fresh.length + ' new</em></div><div class="pcard"><small>Streak</small><b>' + st + '</b><em>day' + (st === 1 ? '' : 's') + (doneToday ? ' · ' + doneToday + ' today' : '') + '</em></div><div class="pcard"><small>Cards</small><b>' + cs.length + '</b><em>' + (known ? known + ' known · ' : '') + heard + ' tally mark' + (heard === 1 ? '' : 's') + '</em></div></div>';
    if (!cs.length) h += '<div class="ko-go"><p><b>No cards yet.</b> Start with a word pack below, paste a YouTube transcript, or add a word you didn’t catch in the boxes above.</p></div>';
    const nRev = cs.filter(c => { const k = c.ko || {}; return !k.known && !k.aside && k.back && k.s && k.s.reps; }).length;
    const revBtn = '';
    if (cs.length && n) h += '<div class="ko-go"><button type="button" class="chipbtn solid big" data-kostart="1">Review ' + n + ' card' + (n === 1 ? '' : 's') + '</button>' + revBtn + '<span class="hint">About ' + Math.max(1, Math.round(n * 8 / 60)) + ' min' + (isPhone() ? '' : ' · Space shows the answer, 1 didn’t get it, 2 got it, K if you already know a new word, N for not now') + '</span></div>';
    else if (cs.length) h += '<div class="ko-go"><p><b>All caught up for today.</b> ' + (td.freshAll ? td.freshAll + ' new card' + (td.freshAll === 1 ? '' : 's') + ' waiting, ' + cfg.newPerDay + ' a day. ' : '') + 'Add the words you didn’t catch tonight and they’ll show up tomorrow.</p>' + (td.freshAll ? '<button type="button" class="chipbtn" data-komore="1">Learn 10 more now</button>' : '') + revBtn + '</div>';
    const aside = cs.filter(c => (c.ko || {}).aside).length;
    const toSort = koSortList().length, blank = cs.filter(c => !(c.ko || {}).back && !(c.ko || {}).known).length;
    const stale = KO_PACKS.filter(p => p.big && (cfg.packs || {})[p.id] && cfg.packs[p.id] !== p.v);
    if (stale.length) h += '<div class="ko-tools"><div class="ko-tool ko-stale"><div><b>Word packs trimmed to everyday Korean</b><span>Technical, formal and old-fashioned words were taken out of ' + esc(stale.map(p => p.name).join(', ')) + '. Remove them from your cards too? Words you tallied or edited stay.</span></div><button type="button" class="chipbtn solid" data-kotrim="1">Remove them</button></div></div>';
    if (aside) h += '<div class="ko-tools"><div class="ko-tool"><div><b>' + aside + ' card' + (aside === 1 ? '' : 's') + ' set aside</b><span>Words you put away for now, and ones forgotten ' + KO_LEECH + ' times. They stay out of your reviews until you bring them back.</span></div><button type="button" class="chipbtn" data-koasideshow="1">See them</button><button type="button" class="chipbtn" data-koasideall="1">Bring all back</button></div></div>';
    if (toSort || blank) h += '<div class="ko-tools">' +
      (toSort ? '<div class="ko-tool"><div><b>Quick sort</b><span>' + toSort.toLocaleString() + ' new word' + (toSort === 1 ? '' : 's') + ' you haven’t seen yet. Mark the ones you already know so reviews only hold real gaps. About 2 seconds a word.</span></div><button type="button" class="chipbtn solid" data-kosort="1">Sort words</button></div>' : '') +
      (blank ? '<div class="ko-tool"><div><b>' + blank + ' card' + (blank === 1 ? '' : 's') + ' without a meaning</b><span>Copy them, paste into a chat with Claude, then paste the answer back.</span></div><button type="button" class="chipbtn" data-komeancopy="1">Copy for Claude</button><button type="button" class="chipbtn" data-komeanpaste="1">Paste meanings</button></div>' : '') + '</div>';
    h += '<div class="ko-opts">' + koVoiceHtml() + koFocusHtml(cfg) + '<label class="ko-chk">New cards a day <select class="ctl" data-kocfg="newPerDay">' + [5, 10, 15, 20, 30, 50].map(x => '<option' + (cfg.newPerDay === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label><button type="button" class="linkbtn ko-reset" data-koreset-all="1">Reset progress…</button></div>';
    if (koPacksLeft(have).length) h += '<div class="section-head">Word packs</div>' + koPackHtml(have);
    h += '<div class="section-head">Your own words</div><div class="ko-tip"><p><b>From YouTube, for free:</b> under a video click <b>…more</b> → <b>Show transcript</b>, select it all and copy, then <button type="button" class="linkbtn" data-kotr="1">paste the transcript</button>. Tap the lines you didn’t understand and they become cards. Subtitle files (.srt, .vtt) work too.</p>' +
      (isPhone() ? '' : '<div class="ko-bm"><p><b>From Netflix, one click:</b> drag this button to your bookmarks bar (Ctrl+Shift+B shows the bar): <a class="ko-bmbtn" href="' + esc(koBookmarklet()) + '" data-kobm="1" title="Drag me to your bookmarks bar">+ Tally</a> <button type="button" class="linkbtn" data-kobmcopy="1">or copy it</button></p>' +
      '<p class="hint">Watch with Korean subtitles on. When you hear something you didn’t catch, pause, press Esc to leave full screen and click <b>+ Tally</b>. Tally opens with the line and the show filled in. It works on YouTube too, and on any page if you select some text first. Browser only, not the Netflix app or a phone.</p></div>') +
      '<p><b>While watching anything:</b> fill in the boxes at the top. Only the Korean is needed, and Enter adds it. A word you already have gets a tally mark instead. From another page of Tally you can also type <code lang="ko">ko: 어차피 = anyway | 어차피 늦었으니까 천천히 가자 #Squid Game</code> in the main add box.</p>' +
      '<div class="ko-row"><button type="button" class="chipbtn" data-kotr="1">Paste a transcript…</button><button type="button" class="chipbtn" data-kobulk="1">Paste a word list…</button><button type="button" class="chipbtn" data-kokindle="1">Kindle highlights…</button></div></div>';
    const recent = cs.filter(c => (c.ko || {}).src && !KO_PACKS.some(p => p.name === c.ko.src)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
    if (recent.length) h += '<div class="section-head">Recently added</div>' + koListHtml(recent, true);
    h += '</div>';
    return { title: 'Korean', sub: n ? n + ' to review' : 'All caught up', html: h, actions };
  }
  function koReviewHtml() {
    const cur = koCur(), cfg = koCfg();
    if (!cur) {
      const st = K.streak(cfg.log, todayISO());
      return '<div class="ko-done"><strong>Done for today</strong><p>' + ui.ko.done + ' card' + (ui.ko.done === 1 ? '' : 's') + ' reviewed' + (st ? ' · ' + st + '-day streak' : '') + '.</p><button type="button" class="chipbtn solid" data-kostop="1">Back to Korean</button></div>';
    }
    const c = taskById(cur.id), k = c.ko || {}, rev = cur.dir === 2, sched = rev ? k.s2 : k.s, shown = ui.ko.shown, isNew = K.isNewCard(sched);
    const left = ui.ko.q.length, pct = Math.round(100 * ui.ko.done / Math.max(1, ui.ko.done + left));
    const say = (t, lbl) => '<button type="button" class="ko-play" data-kosay="' + esc(t) + '" aria-label="' + lbl + '" title="' + lbl + '">' + I.ko + '</button>';
    let h = '<div class="ko-review"><div class="ko-bar"><span>' + left + ' left' + (isNew ? ' · <b>new</b>' : '') + ' · ' + (rev ? 'English → Korean' : 'Korean → English') + '</span><span class="spacer"></span><button type="button" class="linkbtn" data-kostop="1">Stop</button></div><div class="ko-prog"><i style="width:' + pct + '%"></i></div>';
    h += '<div class="ko-card' + (shown ? ' shown' : '') + '">';
    if (rev) h += '<div class="ko-front en">' + esc(k.back || '(no meaning yet)') + '</div>';
    else h += '<div class="ko-front" lang="ko">' + esc(c.title) + say(c.title, 'Say it') + '</div>' + (k.ex ? '<div class="ko-ex" lang="ko">' + koMark(k.ex, c.title) + say(k.ex, 'Say the sentence') + '</div>' : '');
    if (shown) {
      h += '<div class="ko-ans">';
      if (rev) h += '<div class="ko-front" lang="ko">' + esc(c.title) + say(c.title, 'Say it') + '</div>' + (k.ex ? '<div class="ko-ex" lang="ko">' + koMark(k.ex, c.title) + say(k.ex, 'Say the sentence') + '</div>' : '');
      const failed = koFailed.has(c.id), retry = ' <button type="button" class="linkbtn" data-kotrretry="' + c.id + '">Try again</button>';
      if (!rev) h += '<div class="ko-mean">' + (k.back ? esc(k.back) : '<span class="hint">' + (failed ? 'Couldn’t find the meaning.' + retry : 'Looking up the meaning…') + '</span>') + '</div>';
      if (k.ex) h += '<div class="ko-exen">' + (k.exEn ? esc(k.exEn) : '<span class="hint">' + (failed ? 'Couldn’t translate the sentence.' + retry : 'Translating the sentence…') + '</span>') + '</div>';
      if (k.note) h += '<div class="ko-note">' + esc(k.note) + '</div>';
      h += koChips(c) + '</div>';
    }
    h += '<div class="ko-meta">' + (k.src ? '<span>' + I.tag + esc(k.src) + '</span>' : '') + '<span class="spacer"></span>' + (isNew && shown ? '<button type="button" class="linkbtn" data-kolater="1" title="Back of the line: it comes up again after your other new words">Not now <kbd>N</kbd></button>' : '') + '<button type="button" class="linkbtn" data-koedit="' + c.id + '">Edit</button></div></div>';
    if (shown) koFillCard(c);
    // I know this: on every card, before and after the answer, off on the left so a right thumb doesn't hit it by mistake
    h += '<div class="ko-knowrow"><button type="button" class="chipbtn" data-koknow="1" title="Never show this card again">' + I.check + 'I know this <kbd>K</kbd></button></div>';
    if (!shown) h += '<div class="ko-acts">' + (isNew ? '<button type="button" class="chipbtn big" data-kolater="1" title="Back of the line: it comes up again after your other new words">Not now <kbd>N</kbd></button>' : '') + '<button type="button" class="chipbtn solid big" data-koshow="1">Show answer <kbd>Space</kbd></button></div>';
    else {
      const t = todayISO(), lbl = g => K.ivlLabel(K.grade(sched, g, t).ivl);
      h += '<div class="ko-acts grades two">' + [[1, 'Didn’t get it', 1], [3, 'Got it', 2]].map(([g, n, key]) => '<button type="button" class="ko-g g' + g + '" data-kog="' + g + '"><b>' + n + '</b><small>' + (g === 1 ? 'see it again today' : 'next ' + lbl(g)) + '</small><kbd>' + key + '</kbd></button>').join('') + '</div>';
    }
    return h + '</div>';
  }
  function koListHtml(cs, compact) {
    const T = todayISO();
    let xs = cs;
    if (!compact) {
      const q = (ui.ko.find || '').trim().toLowerCase();
      if (q) xs = cs.filter(c => (c.title + ' ' + ((c.ko || {}).back || '') + ' ' + ((c.ko || {}).ex || '') + ' ' + ((c.ko || {}).src || '')).toLowerCase().includes(q));
      xs = xs.slice().sort((a, b) => b.createdAt - a.createdAt);
    }
    if (!compact && ui.ko.only === 'aside') xs = xs.filter(c => (c.ko || {}).aside);
    const next = k => k.known ? 'Known' : k.aside ? 'Set aside' : !k.s || !k.s.due ? 'New' : k.s.due <= T ? 'Due now' : K.diffDays(k.s.due, T) === 1 ? 'Tomorrow' : 'In ' + K.ivlLabel(K.diffDays(k.s.due, T));
    let h = compact ? '' : '<input class="ctl ko-find" id="koFind" placeholder="Filter cards: Korean, meaning, sentence or pack" value="' + esc(ui.ko.find || '') + '" aria-label="Filter cards">';
    if (!compact && ui.ko.only === 'aside') h += '<div class="section-head">Set aside <button type="button" class="sect-act" data-kotab="cards">Show all cards</button>' + (xs.length ? '<button type="button" class="sect-act" data-koasideall="1">Bring all back</button>' : '') + '</div>';
    if (!xs.length) return h + (compact ? '' : empty(cs.length ? 'No matches' : 'No cards yet', cs.length ? 'Try a different word.' : 'Add a word pack on the Review tab, or type a word in the box above.'));
    const more = !compact && xs.length > ui.doneLimit ? xs.length - ui.doneLimit : 0;
    h += '<div class="tasks ko-list">' + xs.slice(0, compact ? xs.length : ui.doneLimit).map(c => {
      const k = c.ko || {};
      return '<div class="task ko-item' + (k.known || k.aside ? ' known' : '') + '"><div class="tbody" data-koedit="' + c.id + '" role="button" tabindex="0"><div class="ttitle"><span lang="ko">' + esc(c.title) + '</span>' + (k.back ? ' <span class="ko-dim">· ' + esc(k.back) + '</span>' : '') + '</div><div class="tmeta">' + (k.ex ? '<span lang="ko">' + esc(trunc(k.ex, 60)) + '</span>' : '') + (k.src ? '<span>' + I.tag + esc(k.src) + '</span>' : '') + '<span>' + next(k) + '</span>' + (k.rev ? '<span>Both ways</span>' : '') + (k.hits ? '<span>Heard ' + k.hits + '×</span>' : '') + '</div></div>' +
        (k.aside ? '<button type="button" class="chipbtn ko-backbtn" data-koback="' + c.id + '">Bring back</button>' : '') + '<button type="button" class="iconbtn" data-kosay="' + esc(c.title) + '" aria-label="Say it" title="Say it">' + I.ko + '</button></div>';
    }).join('') + '</div>' + (more ? '<p class="hint">' + more + ' more. Type in the filter to find one.</p>' : '');
    return h;
  }
  /* ---- adding and editing ---- */
  function koAdd(p) {
    const have = koByFront(p.front);
    if (have) {
      const k = Object.assign({}, have.ko); k.hits = (k.hits || 0) + 1;
      if (!k.back && p.back) k.back = p.back; if (!k.ex && p.ex) k.ex = p.ex; if (!k.src && p.src) k.src = p.src;
      have.ko = k; return { card: have, dup: true };
    }
    const phrase = /[가-힣]\s+[가-힣]/.test(p.front); // a phrase you add yourself is one you want to say: practiced both ways from the start
    const card = newTask({ type: 'kocard', title: p.front, ko: { back: p.back || '', ex: p.ex || '', src: p.src || '', note: p.note || '', hits: 0, rev: p.rev === undefined ? phrase : !!p.rev, known: !!p.known, s: null, s2: null } });
    return { card, dup: false };
  }
  function koQuick(v) {
    const p = K.parseLine(v); if (!p) return false;
    snapshot(); const r = koAdd(p); save(); $('#qa').value = ''; updatePreview(); render(); if (!r.dup) koFillCard(r.card);
    toast(r.dup ? 'Already a card: ' + r.card.title + ' · heard ' + r.card.ko.hits + '×' : 'Card added: ' + r.card.title + (r.card.ko.back ? '' : ' (add the meaning any time)'), true);
    return true;
  }
  function koPreview(v) {
    const p = K.parseLine(v);
    if (!p) return '<span class="hint">Type the Korean, then = meaning | the sentence #where</span>';
    const have = koByFront(p.front);
    return '<span class="tok list" style="background:transparent;padding-left:0" lang="ko">' + esc(trunc(p.front, 40)) + '</span>' + (p.back ? '<span class="tok">' + esc(trunc(p.back, 40)) + '</span>' : '') + (p.ex ? '<span class="tok list" lang="ko">' + esc(trunc(p.ex, 40)) + '</span>' : '') + (p.src ? '<span class="tok tag">' + I.tag + esc(p.src) + '</span>' : '') + '<span class="hint">' + (have ? 'Already a card: Enter adds a tally mark' : 'Enter to add a Korean card') + '</span>';
  }
  function koForm(id, pre) {
    const c = id && taskById(id), k = (c && c.ko) || pre || {};
    const f = (lbl, key, val, ph, lang) => '<label class="field"><span class="field-label">' + lbl + '</span><input class="ctl" id="ko_' + key + '" value="' + esc(val || '') + '" placeholder="' + esc(ph) + '"' + (lang ? ' lang="ko"' : '') + '></label>';
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="koTitle"><div class="sheet-head"><h2 id="koTitle">' + (c ? 'Edit card' : 'New Korean card') + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body ko-form">' +
      f('Korean', 'front', c ? c.title : pre && pre.front, 'e.g. 어차피', true) + f('Meaning', 'back', k.back, 'e.g. anyway, in any case') + '<p class="hint" id="ko_look" style="margin:-6px 0 6px"></p>' + f('The line you heard (optional)', 'ex', k.ex, 'e.g. 어차피 늦었으니까 천천히 가자', true) + (k.exEn ? '<p class="hint" style="margin:-6px 0 6px">' + esc(k.exEn) + '</p>' : '') + f('Where (optional)', 'src', k.src, 'e.g. Squid Game ep 2, a YouTube vlog') +
      '<label class="field"><span class="field-label">Note (optional)</span><textarea class="ctl" id="ko_note" rows="2" placeholder="How it’s used, a nuance, a related word">' + esc(k.note || '') + '</textarea></label>' +
      '<input type="checkbox" id="ko_rev" hidden' + (k.rev ? ' checked' : '') + '>' +
      '<label class="ko-chk"><input type="checkbox" id="ko_known"' + (k.known ? ' checked' : '') + '> I know this <span class="hint">never comes up in reviews</span></label>' +
      (c ? koChips(c, true) : '') + (c ? '<p class="hint">' + (k.s && k.s.due ? 'Next review: ' + esc(D.dueLabel(k.s.due)) + ' · reviewed ' + (k.s.reps || 0) + '× · forgot ' + (k.s.lapses || 0) + '×' : 'Not reviewed yet') + '</p>' : '') +
      '<div class="ko-row">' + (c ? '<button type="button" class="danger-btn" data-kodel="' + c.id + '">Delete card</button>' + (k.s && k.s.due ? '<button type="button" class="chipbtn" data-koreset="' + c.id + '" title="Start this card over as new">Start over</button>' : '') + '<button type="button" class="chipbtn" data-koasidef="' + c.id + '">' + (k.aside ? 'Bring back' : 'Set aside') + '</button>' : '') + '<span class="spacer"></span><button type="button" class="chipbtn" data-close="1">Cancel</button><button type="button" class="chipbtn solid" data-kosave="' + (c ? c.id : '') + '">Save</button></div></div></div>';
    $('#sheet').hidden = false; $('#ko_' + (c || pre ? 'back' : 'front')).focus();
  }
  function koSave(id) {
    const front = $('#ko_front').value.trim(); if (!front) { $('#ko_front').focus(); return; }
    const vals = { back: $('#ko_back').value.trim(), ex: $('#ko_ex').value.trim(), src: $('#ko_src').value.trim(), note: $('#ko_note').value.trim(), rev: $('#ko_rev').checked, known: $('#ko_known').checked };
    snapshot();
    if (id) { const c = taskById(id); if (!c) return; if (vals.ex !== ((c.ko || {}).ex || '')) vals.exEn = ''; c.title = front; c.ko = Object.assign({}, c.ko, vals); if (vals.known && ui.ko.q) ui.ko.q = ui.ko.q.filter(x => x.id !== id); toast('Card saved', true); }
    else { const dup = koByFront(front); if (dup) { toast('You already have ' + dup.title + '. Opened it instead.'); koForm(dup.id); return; } koAdd(Object.assign({ front }, vals)); toast('Card added: ' + front, true); }
    save(); closeSheet(); render();
  }
  function koBulkForm() {
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="kbTitle"><div class="sheet-head"><h2 id="kbTitle">Paste a word list</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body ko-form">' +
      '<p>One word or phrase per line. Each line works like the add box: <code lang="ko">하필 = of all days | 왜 하필 오늘이야 #Netflix</code>. Columns copied from a spreadsheet or exported from Anki also work (Korean, meaning, sentence, separated by tabs).</p>' +
      '<textarea class="ctl" id="koBulk" rows="10" lang="ko" placeholder="어쩐지 = no wonder&#10;괜히 = for no reason&#10;막상"></textarea><p class="hint" id="koBulkMsg"></p>' +
      '<div class="ko-row"><span class="spacer"></span><button type="button" class="chipbtn" data-close="1">Cancel</button><button type="button" class="chipbtn solid" data-kobulkgo="1">Add cards</button></div></div></div>';
    $('#sheet').hidden = false; $('#koBulk').focus();
  }
  /* ---- Kindle highlights (a phrase book you own): highlight phrases while reading, copy them from the Kindle notebook, paste here.
     TallyKorean.parseKindle turns them into "Korean = English" lines you can fix before they become cards. ---- */
  function koKindleForm() {
    const head = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="kkTitle"><div class="sheet-head"><h2 id="kkTitle">Kindle highlights</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body ko-form">';
    $('#sheet').innerHTML = head +
      '<p><b>1.</b> In the book, highlight the phrases you want (press and hold, or drag over them).</p>' +
      '<p><b>2.</b> On a computer, open <a href="https://read.amazon.com/notebook" target="_blank" rel="noopener noreferrer">read.amazon.com/notebook</a>, pick the book, click in the highlights, press <b>Ctrl+A</b> then <b>Ctrl+C</b>, and paste below. A Kindle app’s emailed notebook (Export notebook) or a Kindle’s <i>My Clippings.txt</i> works too.</p>' +
      '<p class="hint">Amazon lets you export only part of a book (often about 10%), so pick the phrases you’ll really use. Pages and romanization are left out.</p>' +
      '<label class="field"><span class="field-label">Book</span><input class="ctl" id="kkSrc" placeholder="Filled in from the highlights if it can"></label>' +
      '<textarea class="ctl" id="kkText" rows="9" lang="ko" placeholder="Yellow highlight | Location: 312&#10;Thank you. 감사합니다. gam-sa-ham-ni-da"></textarea>' +
      '<div class="ko-row"><label class="chipbtn ko-file">Choose a file<input type="file" id="kkFile" accept=".txt,.html,.htm,.csv,text/plain,text/html" hidden></label><span class="hint" id="kkMsg"></span><span class="spacer"></span><button type="button" class="chipbtn" data-close="1">Cancel</button><button type="button" class="chipbtn solid" data-kkread="1">Read them</button></div></div></div>';
    $('#sheet').hidden = false; $('#kkText').focus();
    const read = text => {
      const r = K.parseKindle(text);
      if (!r.lines.length) { $('#kkMsg').textContent = 'No Korean found in that. Paste the highlights themselves.'; return; }
      const src = $('#kkSrc').value.trim() || r.book || 'Kindle';
      $('#sheet').innerHTML = head + '<p class="hint">' + r.lines.length + ' phrase' + (r.lines.length === 1 ? '' : 's') + '. Fix anything that came out wrong: Korean on the left, meaning after the =. Ones without a meaning can get one later (Copy for Claude).</p>' +
        '<label class="field"><span class="field-label">Book</span><input class="ctl" id="kkSrc2" value="' + esc(src) + '"></label>' +
        '<textarea class="ctl" id="kkLines" rows="12" lang="ko">' + esc(r.lines.join('\n')) + '</textarea><p class="hint" id="kkMsg2"></p>' +
        '<div class="ko-row"><button type="button" class="chipbtn" data-kokindle="1">Back</button><span class="spacer"></span><button type="button" class="chipbtn solid" id="kkAdd">Add cards</button></div></div></div>';
      $('#kkAdd').onclick = () => {
        const book = $('#kkSrc2').value.trim(), list = K.parseBulk($('#kkLines').value).map(p => Object.assign(p, { src: p.src || book }));
        if (!list.length) { $('#kkMsg2').textContent = 'Nothing to add.'; return; }
        closeSheet(); koAddMany(list, book || 'Kindle');
      };
    };
    $('#kkFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(read); };
    $('#sheet').querySelector('[data-kkread]').onclick = () => read($('#kkText').value);
  }
  /* ---- a YouTube transcript or subtitle file: tap the lines you didn't catch ---- */
  function koTrForm() {
    const tr = ui.ko.tr = ui.ko.tr || { src: '', text: '', lines: null, sel: new Set() };
    const head = '<div class="sheet narrow ko-trsheet" role="dialog" aria-modal="true" aria-labelledby="ktTitle"><div class="sheet-head"><h2 id="ktTitle">' + (tr.lines ? 'Tap the lines you didn’t catch' : 'Paste a transcript') + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body ko-form">';
    if (!tr.lines) {
      $('#sheet').innerHTML = head + '<p><b>YouTube:</b> under the video click <b>…more</b>, then <b>Show transcript</b>. Pick Korean if there’s a choice, select all of it and copy. Auto-generated captions work too. <b>Subtitle file:</b> choose an .srt or .vtt file.</p>' +
        '<label class="field"><span class="field-label">Where it’s from</span><input class="ctl" id="ktSrc" value="' + esc(tr.src) + '" placeholder="e.g. 피식대학 ep 12, a cooking vlog"></label>' +
        '<textarea class="ctl" id="ktText" rows="9" lang="ko" placeholder="0:01&#10;야 너 진짜 왜 그래?&#10;0:03&#10;아니 그게 아니라…">' + esc(tr.text) + '</textarea>' +
        '<div class="ko-row"><label class="chipbtn ko-file">Choose a subtitle file<input type="file" id="ktFile" accept=".srt,.vtt,.txt,text/plain" hidden></label><span class="hint" id="ktMsg"></span><span class="spacer"></span><button type="button" class="chipbtn" data-close="1">Cancel</button><button type="button" class="chipbtn solid" data-ktgo="1">Show the lines</button></div></div></div>';
      $('#sheet').hidden = false; $('#ktText').focus(); return;
    }
    const have = new Set(koCards().map(c => koKey(c.title)));
    $('#sheet').innerHTML = head + '<p class="hint">' + tr.lines.length + ' lines. Each one you tap becomes a card, with the line as the Korean. Add meanings later, when you review or in Cards.</p><div class="ko-lines">' +
      tr.lines.map((l, i) => { const got = have.has(koKey(l)); return '<button type="button" class="ko-line" data-ktline="' + i + '" aria-pressed="' + tr.sel.has(i) + '"' + (got ? ' disabled title="Already a card"' : '') + ' lang="ko">' + esc(l) + (got ? ' <span class="hint">card</span>' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="ko-row ko-trfoot"><button type="button" class="chipbtn" data-ktback="1">Back</button><span class="spacer"></span><span class="hint">' + tr.sel.size + ' picked</span><button type="button" class="chipbtn solid" data-ktmake="1"' + (tr.sel.size ? '' : ' disabled') + '>Make ' + (tr.sel.size || '') + ' card' + (tr.sel.size === 1 ? '' : 's') + '</button></div></div></div>';
    $('#sheet').hidden = false;
  }
  // Adds many cards at once, in the order given (new cards come up in that order), skipping words you already have
  function koAddMany(list, label, quiet) {
    if (!quiet) snapshot();
    const have = new Set(koCards().map(c => koKey(c.title))), t0 = Date.now(); let added = 0, dup = 0;
    list.forEach(p => {
      const k = koKey(p.front); if (!k) return;
      if (have.has(k)) { dup++; return; }
      have.add(k);
      newTask({ type: 'kocard', title: p.front, createdAt: t0 + added, ko: { back: p.back || '', ex: p.ex || '', src: p.src || '', note: p.note || '', hits: 0, rev: false, known: false, s: null, s2: null } });
      added++;
    });
    save(); render();
    toast(added.toLocaleString() + ' card' + (added === 1 ? '' : 's') + ' added' + (label ? ' from ' + label : '') + (dup ? ' · ' + dup.toLocaleString() + ' you already had' : ''), !quiet);
    return added;
  }
  async function koAddPack(p, btn) {
    if (!p.big) { koAddMany(p.cards, 'the ' + p.name.toLowerCase() + ' pack'); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
    try {
      const r = await fetch(p.url, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
      const rows = await r.json();
      snapshot();
      koSetCfg({ packs: Object.assign({}, koCfg().packs, { [p.id]: p.v }) });
      koAddMany(rows.map(([front, back, ex]) => ({ front, back, ex, src: p.name })), 'the ' + p.name.toLowerCase() + ' pack', true);
    } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Add ' + p.count.toLocaleString(); } toast('Couldn’t load that pack. Check you’re online and try again.'); }
  }
  /* ---- tap a word inside a line to make it its own card (the line stays as its example) ---- */
  function koChips(c, inForm) {
    const k = c.ko || {}, line = /\s/.test(c.title) && c.title.length > 6 && !k.ex ? c.title : k.ex;
    if (!line || !/\s/.test(line)) return '';
    const words = line.split(/\s+/).map(w => w.replace(/^[^\uAC00-\uD7A3A-Za-z0-9]+|[^\uAC00-\uD7A3A-Za-z0-9]+$/g, '')).filter(w => w && /[\uAC00-\uD7A3]/.test(w));
    if (words.length < 2) return '';
    return '<div class="ko-chips"><span class="hint">' + (inForm ? 'Make a card from one word:' : 'Didn’t know a word? Tap it:') + '</span>' + words.map(w => '<button type="button" class="ko-chip" lang="ko" data-koword="' + esc(w) + '" data-koline="' + esc(line) + '" data-kosrc="' + esc(k.src || '') + '">' + esc(w) + '</button>').join('') + '</div>';
  }
  /* ---- meanings filled in for you: your own cards and the word packs first (the dictionary form: 제기됐다 → 제기되다),
     then a machine translation (/api/translate). Whole lines are translated. Results are saved on the card. ---- */
  let koDictP = null;
  function koDictLoad() {
    if (koDictP) return koDictP;
    const m = new Map(), put = (front, back) => { const k = koKey(front); if (front && back && !m.has(k)) m.set(k, { front, back }); };
    KO_PACKS.filter(p => !p.big).forEach(p => p.cards.forEach(c => put(c.front, c.back)));
    koDictP = Promise.all(KO_PACKS.filter(p => p.big).map(p => fetch(p.url).then(r => r.ok ? r.json() : []).catch(() => []))).then(packs => { packs.forEach(rows => (rows || []).forEach(r => put(r[0], r[1]))); return m; });
    return koDictP;
  }
  const koTrCache = {};
  async function koTranslate(text) {
    text = String(text || '').trim().slice(0, 500); if (!text) return '';
    if (koTrCache[text]) return koTrCache[text];
    // Tally's server first; if it can't, the same free sources straight from this browser
    const tries = [
      async () => (await (await fetch('/api/translate?q=' + encodeURIComponent(text))).json()).text,
      async () => { const j = await (await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=ko|en')).json(); const t = j && j.responseData && j.responseData.translatedText; return t && !j.quotaFinished && !/MYMEMORY WARNING|INVALID/i.test(t) ? t : ''; },
      async () => { const j = await (await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=en&dt=t&q=' + encodeURIComponent(text))).json(); return ((j && j[0]) || []).map(x => (x && x[0]) || '').join(''); }
    ];
    for (const t of tries) { try { const out = String((await t()) || '').trim(); if (out) return (koTrCache[text] = out); } catch (e) { } }
    return '';
  }
  const koIsLine = s => /\s/.test(String(s || '').trim());
  async function koLookup(word) {
    word = String(word || '').trim(); if (!word) return null;
    if (!koIsLine(word)) {
      const own = new Map(koCards().filter(c => (c.ko || {}).back).map(c => [koKey(c.title), { front: c.title, back: c.ko.back }]));
      const d = await koDictLoad();
      for (const st of K.stems(word)) { const k = koKey(st), hit = own.get(k) || d.get(k); if (hit) return hit; }
    }
    const t = await koTranslate(word); return t ? { front: word, back: t, mt: true } : null;
  }
  // A card on screen without its meaning or its sentence's translation: fetch them once, save them on the card
  const koFilling = new Set(), koFailed = new Set(); // cards whose lookup didn't work this time (offline…): "Try again"
  function koFillCard(c, again) {
    const k = c.ko || {}, needBack = !k.back, needEx = k.ex && !k.exEn;
    if ((!needBack && !needEx) || koFilling.has(c.id) || (koFailed.has(c.id) && !again)) return;
    koFailed.delete(c.id);
    koFilling.add(c.id);
    Promise.all([needBack ? koLookup(c.title) : null, needEx ? koTranslate(k.ex) : null]).then(([hit, exEn]) => {
      const card = taskById(c.id); if (!card) return;
      const kk = Object.assign({}, card.ko), was = JSON.stringify(kk);
      if (hit && !kk.back) kk.back = hit.back;
      if (exEn && !kk.exEn) kk.exEn = exEn;
      if ((needBack && !kk.back) || (needEx && !kk.exEn)) koFailed.add(c.id);
      if (JSON.stringify(kk) !== was) { card.ko = kk; save(); }
    }).finally(() => { koFilling.delete(c.id); if (ui.view === 'korean') renderMain(); });
  }
  function koWordCard(b) { // the form, filled in with the dictionary form and its meaning when Tally can find them (갔어 → 가다)
    closeSheet();
    const w = b.dataset.koword, have = koByFront(w);
    if (have) { koForm(have.id); toast('You already have ' + have.title + '.'); return; }
    koForm(null, { front: w, ex: b.dataset.koline, src: b.dataset.kosrc });
    koFormLookup(w);
  }
  // In the card form: look the Korean up and fill in the meaning, unless you've typed one
  function koFormLookup(w) {
    const back = $('#ko_back'), front = $('#ko_front'); if (!back || !front) return;
    const ph = back.placeholder; back.placeholder = 'Looking it up…';
    koLookup(w).then(hit => {
      if (!$('#ko_back') || $('#ko_front').value.trim() !== w) return;
      back.placeholder = ph;
      if (!hit || back.value.trim()) return;
      const dup = hit.front !== w && koByFront(hit.front);
      if (dup) { koForm(dup.id); toast('You already have ' + dup.title + ' (the dictionary form of ' + w + ').'); return; }
      if (!hit.mt && hit.front !== w) front.value = hit.front;
      back.value = hit.back;
      const lh = $('#ko_look'); if (lh) lh.textContent = hit.mt ? 'Meaning from Google Translate. Check it, then Save.' : (hit.front !== w ? 'Dictionary form of ' + w + '. ' : '') + 'Meaning from the word packs. Change it if you like.';
    });
  }

  /* ---- quick sort: new words one at a time, "I know it" or "Learn it" ---- */
  function koSortList(src) {
    return koCards().filter(c => { const k = c.ko || {}; return !k.known && !k.sorted && !k.aside && K.isNewCard(k.s) && (!src || k.src === src); }).sort((a, b) => koOrder(a) - koOrder(b)).map(c => c.id);
  }
  function koSortStart() {
    ui.ko.sort = { ids: koSortList(ui.ko.sortSrc), i: 0, peek: false, known: 0, learn: 0, later: 0, hist: [] };
    ui.ko.q = null; renderMain();
  }
  function koSortHtml() {
    const st = ui.ko.sort, srcs = [...new Set(koCards().filter(c => { const k = c.ko || {}; return !k.known && !k.sorted && K.isNewCard(k.s); }).map(c => (c.ko || {}).src || ''))].filter(Boolean);
    const pick = '<select class="ctl ko-sortsrc" id="koSortSrc" aria-label="Which words"><option value="">All new words</option>' + srcs.map(x => '<option' + (ui.ko.sortSrc === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>';
    while (st.i < st.ids.length && !taskById(st.ids[st.i])) st.i++;
    const c = st.i < st.ids.length && taskById(st.ids[st.i]);
    const bar = '<div class="ko-bar"><span>' + (c ? (st.ids.length - st.i).toLocaleString() + ' left' : 'Done') + ' · ' + st.known + ' known · ' + st.learn + ' to learn' + (st.later ? ' · ' + st.later + ' not now' : '') + '</span><span class="spacer"></span>' + pick + '<button type="button" class="linkbtn" data-kosortstop="1">Done</button></div><div class="ko-prog"><i style="width:' + Math.round(100 * st.i / Math.max(1, st.ids.length)) + '%"></i></div>';
    if (!c) return '<div class="ko-review">' + bar + '<div class="ko-done"><strong>All sorted</strong><p>' + st.known + ' marked as known, ' + st.learn + ' to learn. The ones to learn come up as new cards, ' + koCfg().newPerDay + ' a day.</p><button type="button" class="chipbtn solid" data-kosortstop="1">Back to Korean</button></div></div>';
    const k = c.ko || {};
    return '<div class="ko-review">' + bar + '<div class="ko-card ko-sortcard"><div class="ko-front" lang="ko">' + esc(c.title) + '<button type="button" class="ko-play" data-kosay="' + esc(c.title) + '" aria-label="Say it">' + I.ko + '</button></div>' +
      (k.ex ? '<div class="ko-ex" lang="ko">' + koMark(k.ex, c.title) + '</div>' : '') +
      (st.peek ? '<div class="ko-ans"><div class="ko-mean">' + (k.back ? esc(k.back) : '<span class="hint">No meaning yet</span>') + '</div></div>' : '<button type="button" class="linkbtn" data-kosortpeek="1">Show meaning <kbd>Space</kbd></button>') +
      '<div class="ko-meta">' + (k.src ? '<span>' + I.tag + esc(k.src) + '</span>' : '') + '<span class="spacer"></span>' + (st.hist.length ? '<button type="button" class="linkbtn" data-kosortback="1">Back <kbd>Z</kbd></button>' : '') + '</div></div>' +
      '<div class="ko-acts ko-sortacts"><button type="button" class="chipbtn big" data-kosortgo="know">I know it <kbd>K</kbd></button><button type="button" class="chipbtn big" data-kosortgo="later" title="Back of the line: it comes up again after your other new words">Not now <kbd>N</kbd></button><button type="button" class="chipbtn solid big" data-kosortgo="learn">Learn it <kbd>L</kbd></button></div></div>';
  }
  let koSortSaveT = null;
  function koSortMark(how) {
    const st = ui.ko.sort; if (!st) return;
    const c = taskById(st.ids[st.i]); if (!c) return;
    st.hist.push({ id: c.id, was: Object.assign({}, c.ko), how });
    c.ko = Object.assign({}, c.ko, how === 'know' ? { known: true } : how === 'later' ? { sorted: true, later: koEndOfLine() } : { sorted: true });
    st[how === 'know' ? 'known' : how]++; st.i++; st.peek = false;
    clearTimeout(koSortSaveT); koSortSaveT = setTimeout(() => { save(); renderSide(); }, 1500); // one save for a run of quick taps
    renderMain();
  }
  function koSortBack() {
    const st = ui.ko.sort; if (!st || !st.hist.length) return;
    const h = st.hist.pop(), c = taskById(h.id); if (c) c.ko = h.was;
    st[h.how === 'know' ? 'known' : h.how]--; st.i = Math.max(0, st.i - 1); while (st.i > 0 && st.ids[st.i] !== h.id) st.i--; st.peek = false;
    clearTimeout(koSortSaveT); koSortSaveT = setTimeout(() => { save(); renderSide(); }, 1500);
    renderMain();
  }
  function koSortStop() { clearTimeout(koSortSaveT); ui.ko.sort = null; save(); renderSide(); renderMain(); }

  /* ---- meanings from Claude: copy the cards without one, paste the answer back ---- */
  const KO_MEAN_MAX = 150;
  function koMeanCopy() {
    const xs = koCards().filter(c => !(c.ko || {}).back && !(c.ko || {}).known).sort((a, b) => a.createdAt - b.createdAt).slice(0, KO_MEAN_MAX);
    const txt = 'For each Korean word or line below, give a short, natural English meaning. Reply with only the list, one per line, exactly in this form:\n' +
      'Korean = meaning\nKeep the Korean exactly as I wrote it. If it is a whole sentence, translate the sentence. If a word is slang or has a nuance worth knowing, add it after a | like this: Korean = meaning | note\n\n' + xs.map(c => c.title).join('\n');
    try { navigator.clipboard.writeText(txt).then(() => toast('Copied ' + xs.length + ' card' + (xs.length === 1 ? '' : 's') + '. Paste into a chat with Claude, then click Paste meanings with the answer.'), () => toast('Your browser blocked the clipboard here')); } catch (e) { toast('Your browser blocked the clipboard here'); }
  }
  function koMeanForm() {
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="kmTitle"><div class="sheet-head"><h2 id="kmTitle">Paste meanings</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body ko-form">' +
      '<p>Paste Claude’s answer: one card per line, <code lang="ko">Korean = meaning</code>. Each meaning goes on the card with the same Korean; a note after <code>|</code> goes in the card’s note.</p>' +
      '<textarea class="ctl" id="kmText" rows="10" lang="ko" placeholder="야 너 진짜 왜 그래? = Hey, what’s wrong with you, seriously?"></textarea><p class="hint" id="kmMsg"></p>' +
      '<div class="ko-row"><span class="spacer"></span><button type="button" class="chipbtn" data-close="1">Cancel</button><button type="button" class="chipbtn solid" data-komeango="1">Add meanings</button></div></div></div>';
    $('#sheet').hidden = false; $('#kmText').focus();
  }
  function koMeanApply(text) {
    const byKey = new Map(koCards().map(c => [koKey(c.title), c])); let n = 0, miss = 0;
    snapshot();
    String(text || '').split(/\r?\n/).forEach(l => {
      l = l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*/g, '');
      if (!/=/.test(l)) return;
      const i = l.indexOf('='), front = l.slice(0, i).trim(); let back = l.slice(i + 1).trim(), note = '';
      const bar = back.indexOf('|'); if (bar >= 0) { note = back.slice(bar + 1).trim(); back = back.slice(0, bar).trim(); }
      const c = byKey.get(koKey(front)); if (!c || !back) { if (front) miss++; return; }
      c.ko = Object.assign({}, c.ko, { back }, note && !(c.ko || {}).note ? { note } : {}); n++;
    });
    if (!n) { $('#kmMsg').textContent = 'No lines matched your cards. Each line should start with the Korean exactly as copied, then =.'; return; }
    save(); closeSheet(); render();
    toast(n + ' meaning' + (n === 1 ? '' : 's') + ' added' + (miss ? ' · ' + miss + ' line' + (miss === 1 ? '' : 's') + ' didn’t match a card' : ''), true);
  }

  /* ---- start over: every card back to new, streak cleared (cards, meanings and tally marks stay) ---- */
  function koResetForm() {
    const n = koCards().length;
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="krTitle"><div class="sheet-head"><h2 id="krTitle">Reset your progress?</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body ko-form">' +
      '<p>All ' + n.toLocaleString() + ' cards go back to new: review history, “I know this” and quick-sort marks, and your streak are cleared. The cards themselves, their meanings and tally marks stay.</p><p class="hint">You can undo it right after, from the message that appears.</p>' +
      '<div class="ko-row"><span class="spacer"></span><button type="button" class="chipbtn" data-close="1">Cancel</button><button type="button" class="danger-btn solid" data-koresetgo="1">Reset progress</button></div></div></div>';
    $('#sheet').hidden = false;
  }
  function koResetAll() {
    snapshot();
    koCards().forEach(c => { c.ko = Object.assign({}, c.ko, { s: null, s2: null, known: false, sorted: false, aside: false }); });
    koSetCfg({ log: {} }); ui.ko.q = null; ui.ko.sort = null;
    save(); closeSheet(); render(); toast('Progress reset: every card is new again', true);
  }

  // A pack's list changed: remove the cards that were taken out of it (unless you tallied, edited or made notes on them)
  async function koTrim(btn) {
    const cfg = koCfg(), stale = KO_PACKS.filter(p => p.big && (cfg.packs || {})[p.id] && cfg.packs[p.id] !== p.v);
    if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    try {
      const lists = await Promise.all(stale.map(p => fetch(p.url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      snapshot();
      let n = 0;
      stale.forEach((p, i) => {
        const keep = new Set(lists[i].map(r => koKey(r[0]))), byFront = new Map(lists[i].map(r => [koKey(r[0]), r]));
        const gone = koCards().filter(c => { const k = c.ko || {}; return k.src === p.name && !keep.has(koKey(c.title)) && !k.hits && !k.note && !k.rev; });
        const ids = new Set(gone.map(c => c.id));
        gone.forEach(c => sync.okDel.add('task:' + c.id)); // a deliberate clean-up, not a sync accident: don't ask about it
        S.tasks = S.tasks.filter(t => !ids.has(t.id)); n += gone.length;
        // the cards that stay pick up any improved meaning or example from the new list, unless you changed them
        koCards().forEach(c => { const k = c.ko || {}, r = byFront.get(koKey(c.title)); if (r && k.src === p.name && !k.note) c.ko = Object.assign({}, k, { back: r[1] || k.back, ex: r[2] || k.ex }); });
      });
      koSetCfg({ packs: Object.assign({}, koCfg().packs, Object.fromEntries(stale.map(p => [p.id, p.v]))) });
      save(); render(); toast(n.toLocaleString() + ' technical and old-fashioned word' + (n === 1 ? '' : 's') + ' removed', true);
    } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Remove them'; } toast('Couldn’t load the word lists. Check you’re online and try again.'); }
  }
  function koMyDay() {
    if (!koOn()) return '';
    const n = koCount(); if (!n) return '';
    return '<div class="ko-nudge"><span class="ko-badge" lang="ko">한</span><div><b>Korean</b><span>' + n + ' card' + (n === 1 ? '' : 's') + ' to review · about ' + Math.max(1, Math.round(n * 8 / 60)) + ' min</span></div><span class="spacer"></span><button type="button" class="chipbtn solid" data-kogo="1">Review</button></div>';
  }
  function bindKorean() {
    if (!KO_ON) return;
    ui.ko = ui.ko || { tab: 'home', q: null };
    try { speechSynthesis.onvoiceschanged = () => { if (ui.view === 'korean' && !ui.ko.q) renderMain(); }; } catch (e) { }
    $('#content').addEventListener('click', e => {
      if (ui.view === 'korean' && e.target.closest('[data-kokindle]')) { koKindleForm(); return; }
      const go = e.target.closest('[data-kogo]'); if (go) { setView('korean'); koStart(); return; }
      if (e.target.closest('[data-kaadd]')) { koAddFromRow(); return; }
      if (e.target.closest('[data-kapre]')) { ui.ko.pre = null; renderMain(); return; }
      const bm = e.target.closest('[data-kobm]'); if (bm) { e.preventDefault(); toast('Drag this button up to your bookmarks bar. Clicking it here does nothing.'); return; }
      if (e.target.closest('[data-kobmcopy]')) { try { navigator.clipboard.writeText(koBookmarklet()).then(() => toast('Copied. Make a new bookmark and paste this as its address.'), () => toast('Your browser blocked the clipboard here')); } catch (x) { toast('Your browser blocked the clipboard here'); } return; }
      if (ui.view !== 'korean') return;
      const b = e.target.closest('[data-kopsee],[data-kopsort],[data-kopfocus],[data-kotab],[data-kostart],[data-kostartrev],[data-kostop],[data-koshow],[data-koknow],[data-kolater],[data-koaside],[data-koback],[data-koasideall],[data-koasideshow],[data-kog],[data-kosay],[data-koedit],[data-kotrretry],[data-kobulk],[data-kotr],[data-kopack],[data-komore],[data-kosort],[data-kosortgo],[data-kosortpeek],[data-kosortback],[data-kosortstop],[data-komeancopy],[data-komeanpaste],[data-koreset-all],[data-koword],[data-kotrim]'); if (!b) return;
      const d = b.dataset;
      if (d.kosort) return koSortStart();
      if (d.kosortgo) return koSortMark(d.kosortgo);
      if (d.kosortpeek) { ui.ko.sort.peek = true; renderMain(); return; }
      if (d.kosortback) return koSortBack();
      if (d.kosortstop) return koSortStop();
      if (d.komeancopy) return koMeanCopy();
      if (d.komeanpaste) return koMeanForm();
      if (d.koresetAll) return koResetForm();
      if (d.kotrim) return koTrim(b);
      if (d.koword) return koWordCard(b);
      if (d.kotab) { ui.ko.tab = d.kotab; ui.ko.only = null; renderMain(); return; }
      if (d.kopsee) { ui.ko.tab = 'cards'; ui.ko.only = null; ui.ko.find = d.kopsee; renderMain(); return; }
      if (d.kopsort) { ui.ko.sortSrc = d.kopsort; return koSortStart(); }
      if (d.kopfocus != null) { koSetCfg({ focus: d.kopfocus }); save(); renderSide(); renderMain(); toast(d.kopfocus ? 'New cards now come from ' + d.kopfocus + ' first' : 'New cards come in the order you added them'); return; }
      if (d.kostart) return koStart();
      if (d.kostartrev) return koStartRev();
      if (d.kostop) return koStop();
      if (d.koshow) { ui.ko.shown = true; renderMain(); return; }
      if (d.koknow) return koKnow();
      if (d.kolater) return koLater();
      if (d.koaside) return koAside(d.koaside, true);
      if (d.koback) { e.stopPropagation(); return koAside(d.koback, false); }
      if (d.koasideshow) { ui.ko.tab = 'cards'; ui.ko.only = 'aside'; ui.ko.find = ''; renderMain(); return; }
      if (d.koasideall) { const xs = koCards().filter(c => (c.ko || {}).aside); snapshot(); let end = koEndOfLine(); xs.forEach(c => { c.ko = Object.assign({}, c.ko, { aside: false }, K.isNewCard((c.ko || {}).s) ? { later: end++ } : {}); }); ui.ko.only = null; save(); renderSide(); renderMain(); toast(xs.length + ' card' + (xs.length === 1 ? '' : 's') + ' back in your reviews', true); return; }
      if (d.kog) return koGrade(Number(d.kog));
      if (d.kosay !== undefined) { e.stopPropagation(); koSpeak(d.kosay); return; }
      if (d.kotrretry) { const c = taskById(d.kotrretry); if (c) { koFailed.delete(c.id); koFillCard(c, true); renderMain(); } return; }
      if (d.koedit) return koForm(d.koedit);
      if (d.kobulk) return koBulkForm();
      if (d.kotr) { ui.ko.tr = null; return koTrForm(); }
      if (d.kopack) { const p = KO_PACKS.find(x => x.id === d.kopack); if (p) koAddPack(p, b); return; }
      if (d.komore) { const T = todayISO(), log = Object.assign({}, koCfg().log); log[T] = Object.assign({ r: 0, n: 0 }, log[T]); log[T].n = Math.max(0, log[T].n - 10); koSetCfg({ log }); save(); koStart(); return; }
    });
    $('#content').addEventListener('keydown', e => { if (ui.view !== 'korean' || e.key !== 'Enter') return; if (e.target.closest && e.target.closest('.ko-addrow')) { e.preventDefault(); koAddFromRow(); } else if (e.target.matches('[data-koedit]')) koForm(e.target.dataset.koedit); });
    $('#content').addEventListener('input', e => { if (e.target.id === 'koFind') { ui.ko.find = e.target.value; const pos = e.target.selectionStart; renderMain(); const f = $('#koFind'); if (f) { f.focus(); f.setSelectionRange(pos, pos); } } });
    $('#content').addEventListener('change', e => {
      if (e.target.id === 'koSortSrc') { ui.ko.sortSrc = e.target.value; save(); koSortStart(); return; }
      if (e.target.id === 'koVoice') { try { localStorage.setItem(KO_VOICE_KEY, e.target.value); } catch (x) { } koSpeak('안녕하세요, 반가워요.'); return; }
      const k = e.target.dataset && e.target.dataset.kocfg; if (!k) return;
      koSetCfg({ [k]: k === 'rev' ? !!e.target.value : k === 'focus' ? e.target.value : Number(e.target.value) }); save(); renderSide(); renderMain();
      if (k === 'focus') toast(e.target.value ? 'New cards now come from ' + e.target.value + ' first' : 'New cards come in the order you added them');
      if (k === 'rev' && e.target.value) toast('Cards you’ve learned now also come up English → Korean');
    });
    $('#sheet').addEventListener('click', e => {
      const s = e.target.closest('[data-kosave]'); if (s) return koSave(s.dataset.kosave);
      const wd = e.target.closest('[data-koword]'); if (wd) return koWordCard(wd);
      if (e.target.closest('[data-komeango]')) return koMeanApply($('#kmText').value);
      if (e.target.closest('[data-koresetgo]')) return koResetAll();
      const af = e.target.closest('[data-koasidef]'); if (af) { const c = taskById(af.dataset.koasidef); if (!c) return; closeSheet(); koAside(c.id, !(c.ko || {}).aside); return; }
      const del = e.target.closest('[data-kodel]'); if (del) { const c = taskById(del.dataset.kodel); if (!c) return; snapshot(); trashTask(c); save(); closeSheet(); render(); toast('Card moved to Recently deleted', true); return; }
      const rs = e.target.closest('[data-koreset]'); if (rs) { const c = taskById(rs.dataset.koreset); if (!c) return; snapshot(); c.ko = Object.assign({}, c.ko, { s: null, s2: null, known: false }); save(); closeSheet(); render(); toast('Card starts over as new', true); return; }
      if (e.target.closest('[data-kokindle]')) { koKindleForm(); return; }
      if (e.target.closest('[data-kobulkgo]')) {
        const list = K.parseBulk($('#koBulk').value);
        if (!list.length) { $('#koBulkMsg').textContent = 'Nothing to add yet. Put one word per line.'; return; }
        closeSheet(); koAddMany(list); return;
      }
      const tr = ui.ko.tr;
      if (e.target.closest('[data-ktgo]')) {
        tr.src = $('#ktSrc').value.trim(); tr.text = $('#ktText').value;
        const ls = K.parseTranscript(tr.text);
        if (!ls.length) { $('#ktMsg').textContent = 'I couldn’t find any Korean lines in that. Check it’s the Korean transcript.'; return; }
        tr.lines = ls; tr.sel = new Set(); koTrForm(); return;
      }
      const ln = e.target.closest('[data-ktline]'); if (ln) { const i = Number(ln.dataset.ktline); if (tr.sel.has(i)) tr.sel.delete(i); else tr.sel.add(i); ln.setAttribute('aria-pressed', String(tr.sel.has(i))); const n = tr.sel.size, mk = $('[data-ktmake]'); mk.disabled = !n; mk.textContent = 'Make ' + (n || '') + ' card' + (n === 1 ? '' : 's'); mk.previousElementSibling.textContent = n + ' picked'; return; }
      if (e.target.closest('[data-ktback]')) { tr.lines = null; koTrForm(); return; }
      if (e.target.closest('[data-ktmake]')) { const list = [...tr.sel].sort((a, b) => a - b).map(i => ({ front: tr.lines[i], back: '', ex: '', src: tr.src })); ui.ko.tr = null; closeSheet(); koAddMany(list, tr.src || 'the transcript'); return; }
    });
    $('#sheet').addEventListener('change', e => {
      if (e.target.id !== 'ktFile' || !e.target.files[0]) return;
      const f = e.target.files[0]; if (ui.ko.tr && !$('#ktSrc').value.trim()) $('#ktSrc').value = f.name.replace(/\.(srt|vtt|txt)$/i, '').replace(/[._]+/g, ' ');
      f.text().then(t => { $('#ktText').value = t; $('#ktMsg').textContent = f.name; }, () => { $('#ktMsg').textContent = 'I couldn’t read that file.'; });
    });
    $('#content').addEventListener('input', e => { if (ui.view === 'korean' && (e.target.id === 'kaFront' || (e.target.id === 'kaEx' && !$('#kaFront').value.trim()))) { const d = $('#kaDup'), h = koDupHtml(e.target.value); if (d) { d.innerHTML = h; d.hidden = !h; } } });
    $('#content').addEventListener('click', e => { const b = e.target.closest('[data-kanear]'); if (b && ui.view === 'korean') { e.stopPropagation(); koTallyNear(b.dataset.kanear); } }, true);
    $('#content').addEventListener('input', e => { if (ui.view === 'korean' && e.target.closest && e.target.closest('.ko-addrow') && !ui.ko.pre) { const d = {}; ['kaFront', 'kaBack', 'kaEx', 'kaSrc'].forEach(id => { const n = $('#' + id); if (n) d[id] = n.value; }); ui.ko.draft = d; } });
    $('#sheet').addEventListener('change', e => { if (e.target.id === 'ko_front' && $('#ko_back') && !$('#ko_back').value.trim() && e.target.value.trim()) koFormLookup(e.target.value.trim()); });
    $('#sheet').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.ko-form input.ctl')) { e.preventDefault(); const s = $('[data-kosave]'); if (s) koSave(s.dataset.kosave); } });
    // Review keys: Space or Enter shows the answer (then Space = Got it), 1 didn’t get it, 2 got it, K = I know this (new cards), R plays it again
    document.addEventListener('keydown', e => {
      if (ui.view !== 'korean' || !(ui.ko.q || ui.ko.sort) || !$('#sheet').hidden || ui.search || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      if (ui.ko.sort) { // quick sort: K know it, L learn it, Space show the meaning, Z back, R say it, Esc done
        const st = ui.ko.sort, cur = taskById(st.ids[st.i]); let used = true;
        if ((e.key === 'k' || e.key === 'K' || e.key === 'ArrowLeft') && cur) koSortMark('know');
        else if ((e.key === 'l' || e.key === 'L' || e.key === 'ArrowRight' || e.key === 'Enter') && cur) koSortMark('learn');
        else if ((e.key === 'n' || e.key === 'N' || e.key === 'ArrowDown') && cur) koSortMark('later');
        else if (e.key === ' ' && cur) { st.peek = !st.peek; renderMain(); }
        else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') koSortBack();
        else if ((e.key === 'r' || e.key === 'R') && cur) koSpeak(cur.title);
        else if (e.key === 'Escape') koSortStop();
        else used = false;
        if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
        return;
      }
      const cur = koCur(); if (!cur) return;
      let hit = true;
      if ((e.key === ' ' || e.key === 'Enter') && !ui.ko.shown) { ui.ko.shown = true; renderMain(); }
      else if (e.key === ' ' && ui.ko.shown) koGrade(3);
      else if (/^[1-4]$/.test(e.key) && ui.ko.shown) koGrade(e.key === '1' ? 1 : 3); // two buttons: 1 didn't get it, 2 (or 3, 4) got it
      else if (e.key === 'k' || e.key === 'K') koKnow();
      else if ((e.key === 'n' || e.key === 'N') && K.isNewCard((taskById(cur.id).ko || {})[cur.dir === 2 ? 's2' : 's'])) koLater();
      else if (e.key === 'r' || e.key === 'R') koSpeak(taskById(cur.id).title);
      else if (e.key === 'Escape') koStop();
      else hit = false;
      if (hit) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  /* ---------- Payments (original site only): a private log of payments, payroll and a cash forecast ----------
     Each payment is an item with type:'payment'; the roster, repeating payments and bank balance are one item 'paycfg'.
     Both are always locked: everything about them sits in `body`, scrambled with the passphrase before it's saved or synced.
     Nothing about payments is in the code. Columns follow the cash-flow sheet:
     Date, Vendor/Customer, Check #, Project, Description, Deposit, Check, Balance, notes. */
  const PAY_ST = [['req', 'Pending'], ['sched', 'Scheduled'], ['paid', 'Paid']]; // you request, approve and pay yourself: just Pending or Paid ('ok' from before counts as Pending)
  const isPaid = p => p.status === 'paid';
  const isSched = p => p.status === 'sched';
  // Scheduled payments go out by themselves: on their date they become Paid
  function payAutoPaid() {
    const T = todayISO(), due = pays().filter(x => isSched(x.p) && x.p.date && x.p.date <= T); if (!due.length) return;
    due.forEach(x => { x.p.status = 'paid'; }); save();
    const runs = [...new Set(due.map(x => x.p.run).filter(Boolean))];
    setTimeout(() => toast((runs.length ? 'Payroll ' + runs.join(', ') + ' went out' : due.length + ' scheduled payment' + (due.length === 1 ? '' : 's') + ' went out') + ': marked Paid'), 300);
  }
  const PAY_NAME = Object.assign(Object.fromEntries(PAY_ST), { ok: 'Pending' });
  const payOf = t => ((vault.plain[t.id] || {}).body) || null;
  const pays = () => vault.key ? S.tasks.filter(isPay).map(t => ({ t, p: payOf(t) })).filter(x => x.p) : [];
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const money = n => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money0 = n => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const toNum = s => { const n = parseFloat(String(s == null ? '' : s).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? r2(n) : NaN; };
  // Dollars to dirhams, rounded half up to the fil like the books do (worked in whole cents, so no 1.005 surprises)
  const usdToAed = (usd, rate) => { const n = Number(usd); if (!isFinite(n)) return NaN; const c = Math.round(Math.abs(n) * 100), r = Math.round((rate || 3.67) * 100); return (n < 0 ? -1 : 1) * Math.round(c * r / 100) / 100; };
  const isUsd = s => /\$|\busd\b/i.test(String(s || ''));
  // An amount box: "500" is dirhams; "$500" or "500 usd" is dollars, turned into dirhams at the payroll rate (3.67)
  const amtIn = s => { const n = toNum(s); return isFinite(n) && isUsd(s) ? usdToAed(n, rateOf()) : n; };
  const isAmt = s => /^\(?-?(AED\s*|\$\s*)?[\d,]+(\.\d+)?\)?$/i.test(String(s || '').trim());
  const MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const monIx = s => MON3.indexOf(String(s || '').slice(0, 3).toLowerCase());
  function payDate(iso) { if (!iso) return ''; const d = D.fromISO(iso); return D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== new Date().getFullYear() ? ', ' + d.getFullYear() : ''); }
  function xlDate(iso) { if (!iso) return ''; const d = D.fromISO(iso); return String(d.getDate()).padStart(2, '0') + '-' + D.MON_SHORT[d.getMonth()] + '-' + String(d.getFullYear()).slice(2); } // like 13-Nov-26, as in the sheet
  const monthName = d => D.MON_SHORT[d.getMonth()] + ' ' + d.getFullYear();
  const lastOfMonth = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);
  // A date as Excel copies it: 13-Nov-26, 11/13/2026 (month/day), 2026-11-13
  function sheetDate(s) {
    s = String(s || '').trim(); let m, y, mo, d;
    if ((m = s.match(/^(\d{1,2})[- ]([A-Za-z]{3,9})[- ,]+(\d{2,4})$/))) { d = +m[1]; mo = monIx(m[2]); y = +m[3]; }
    else if ((m = s.match(/^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})$/))) { mo = monIx(m[1]); d = +m[2]; y = +m[3]; }
    else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/))) { mo = +m[1] - 1; d = +m[2]; y = +m[3]; }
    else if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) { y = +m[1]; mo = +m[2] - 1; d = +m[3]; }
    else return null;
    if (y < 100) y += 2000; if (mo < 0 || mo > 11 || !d || d > 31) return null;
    return D.toISO(new Date(y, mo, d));
  }
  // Pay periods written like "Oct 25 to Nov 7" or "October 11 to 24"
  const PERIOD_RE = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})\s+to\s+(?:([A-Za-z]{3,9})\.?\s+)?(\d{1,2})\b/i;
  const periodText = s => { const m = String(s || '').match(PERIOD_RE); return m && monIx(m[1]) >= 0 && (!m[3] || monIx(m[3]) >= 0) ? m[0] : ''; };
  function periodDates(name, paidISO) {
    const m = String(name || '').match(PERIOD_RE); if (!m) return null;
    const sm = monIx(m[1]), em = m[3] ? monIx(m[3]) : sm; if (sm < 0 || em < 0) return null;
    const paid = paidISO ? D.fromISO(paidISO) : new Date();
    let ey = paid.getFullYear(); if (em > paid.getMonth() + 1) ey--; // a December period paid in January
    return { start: new Date(sm > em ? ey - 1 : ey, sm, +m[2]), end: new Date(ey, em, +m[4]) };
  }
  const periodLabel = (s, e) => D.MON_SHORT[s.getMonth()] + ' ' + s.getDate() + ' to ' + D.MON_SHORT[e.getMonth()] + ' ' + e.getDate();
  const chaseWhy = p => [p.failed && !p.redone ? 'Didn’t go through' : '', p.receipt === 'no' ? 'Need receipt' : '', p.chase || ''].filter(Boolean);
  const payTabs = [['all', 'All'], ['topay', 'Pending'], ['runs', 'Payroll'], ['fc', 'Forecast'], ['spend', 'Spending'], ['chase', 'Chase'], ['sheet', 'Sheet']];
  function payFilter(tab, all) {
    if (tab === 'topay') return all.filter(x => !isPaid(x.p));
    if (tab === 'chase') return all.filter(x => chaseWhy(x.p).length);
    return all;
  }
  const BLANK_PAY = () => ({ date: '', twice: false, payee: '', check: '', site: '', what: '', amount: 0, dir: 'out', status: 'req', receipt: 'yes', run: '', extra: false, failed: false, redone: false, chase: '', note: '' });
  async function sealNew(t, body) { const p = { body }, j = JSON.stringify(p); t.sealed = await encStr(j); vault.plain[t.id] = p; vault.json[t.id] = j; vault.sealedAs[t.id] = t.sealed; return t; }
  const addPayment = fields => sealNew(newTask({ type: 'payment', locked: true }), Object.assign(BLANK_PAY(), fields));

  /* ---- settings: roster, repeating payments, bank balance (one locked item, the same on every device) ---- */
  const CFG0 = () => ({ rate: 3.67, roster: [], recurring: [], balance: null, balanceDate: '' });
  function payCfg() { const t = taskById('paycfg'), b = t && payOf(t); return b ? Object.assign(CFG0(), b) : CFG0(); }
  async function setPayCfg(patch) {
    const t = taskById('paycfg'), b = t && payOf(t);
    if (b) Object.assign(b, patch); else if (t) return toast('Unlock first'); else await sealNew(newTask({ id: 'paycfg', type: 'paycfg', locked: true }), Object.assign(CFG0(), patch));
    save();
  }
  const rateOf = () => payCfg().rate || 3.67;
  // Salary and housing on a day: from the person's salary history if they have one (src/salary.js), else the roster amounts
  const SAL = window.TallySalary;
  const salNow = (r, day) => SAL.at(r, day || todayISO());
  const annUSD = (r, day) => { const a = salNow(r, day); return a.usd + a.housing; };
  const perPay = (r, rate) => r2(annUSD(r) * (rate || rateOf()) / (r.freq === 'mo' ? 12 : 26)); // AED each payday, at today's salary
  const payName = r => r.name;
  // Is this payment's name this person? (an old alias still counts, so earlier payrolls stay matched)
  const isRosterMe = (r, payee) => { const n = normName(payee); return !!n && (n === normName(r.name) || (!!r.alias && n === normName(r.alias))); };
  const lastFor = (map, r) => { const k = Object.keys(map).find(k => isRosterMe(r, k)); return k === undefined ? undefined : map[k]; };
  // One pay period for a person: { amount, split (salary changed inside it), off (not paid in it) }
  const periodPay = (r, start, end, rate) => SAL.payFor(r, start ? D.toISO(start) : '', end ? D.toISO(end) : '', rate || rateOf(), r.freq === 'mo' ? 'mo' : '2w');
  // "4000 AED/mo" or "$80,000": the roster keeps a yearly USD amount
  function usdIn(s, rate) { const t = String(s || ''); let n = toNum(t); if (!isFinite(n)) return 0; if (/aed|dhs|dirham/i.test(t)) n = n / rate; if (/\/\s*m|month|monthly/i.test(t)) n = n * 12; return r2(n); }
  // Match a roster name to how the person is written in the payroll ("Jane Doe" → "Jane", "Jon Smyth" → "John Smith")
  const normName = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const toks = s => String(s || '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  function matchName(name, cands) {
    const n = normName(name); if (!n) return '';
    const ex = cands.find(c => normName(c) === n); if (ex) return ex;
    const ds = cands.map(c => [c, lev(n, normName(c))]).sort((a, b) => a[1] - b[1]);
    if (ds.length && ds[0][1] <= Math.max(2, Math.floor(n.length * 0.22)) && !(ds[1] && ds[1][1] === ds[0][1])) return ds[0][0];
    const a = toks(name), hit = cands.filter(c => { const b = toks(c); return b[0] && (b[0] === a[0] && (b.length === 1 || a.length === 1 || b[b.length - 1] === a[a.length - 1]) || (b[b.length - 1] === a[a.length - 1] && b[0][0] === a[0][0] && b.length > 1 && a.length > 1)); });
    return hit.length === 1 ? hit[0] : '';
  }

  function payRow(x, opts) {
    const p = x.p, why = chaseWhy(p), sel = ui.paySel && ui.paySel.has(x.t.id);
    const sub = [p.site, p.payee ? p.what : '', p.check ? 'Check ' + p.check : ''].filter(Boolean).map(esc).join(' · ') + (payRepeats(x.t.id) ? ' <span class="ptag">↻ ' + esc(payRepeats(x.t.id)) + '</span>' : '');
    return '<div class="prow' + (sel ? ' on' : '') + (p.failed && !p.redone ? ' bad' : '') + (opts && opts.drag ? ' pdrag" draggable="true" data-pdrag="' + x.t.id + '" title="Drag to change the order' : opts && opts.rdrag ? ' pdrag" draggable="true" data-rdrag="' + esc(p.payee) + '" title="Drag to change the payroll order (saved in the roster)' : '') + '">' + (opts && (opts.drag || opts.rdrag) ? '<span class="pgrip" aria-hidden="true">⋮⋮</span>' : '') +
      '<input type="checkbox" class="pchk" data-paysel="' + x.t.id + '"' + (sel ? ' checked' : '') + ' aria-label="Select">' +
      '<span class="pdate' + (isPaid(p) ? '' : isSched(p) ? ' sched' : ' pend') + '">' + (isPaid(p) || isSched(p) ? esc(payDate(p.date)) : 'Pending') + '</span>' +
      '<button type="button" class="pmain" data-payedit="' + x.t.id + '"><span class="pwho">' + esc(p.payee || (p.dir === 'in' ? 'Head office' : p.what) || '(no name)') + '</span>' + (sub ? '<span class="psub">' + sub + '</span>' : '') +
      (opts && opts.why && why.length ? '<span class="pwhy">' + why.map(esc).join(' · ') + '</span>' : '') + '</button>' +
      '<span class="pamt' + (p.dir === 'in' ? ' in' : '') + '">' + (p.dir === 'in' ? '+' : '') + money(p.amount) + '</span>' +
      '<button type="button" class="pst st-' + (isPaid(p) ? 'paid' : isSched(p) ? 'sched' : 'req') + '" data-paynext="' + x.t.id + '" title="Click to mark ' + (isPaid(p) ? 'Pending' : 'Paid now') + '">' + (isPaid(p) ? 'Paid' : isSched(p) ? 'Scheduled' : 'Pending') + '</button></div>';
  }
  // Order for lists and Excel: by date; on each date a person's lines stay together, regular pay first, then adjustments
  // The roster in its display order: A–Z by default, or the order you dragged; 2-week staff, then month-end
  function rosterList(cfg) {
    cfg = cfg || payCfg(); const rs = cfg.roster.slice();
    if (cfg.rosterSort !== 'custom') rs.sort((a, b) => payName(a).localeCompare(payName(b), undefined, { sensitivity: 'base' }));
    return rs.filter(r => r.freq !== 'mo').concat(rs.filter(r => r.freq === 'mo'));
  }
  function rosterRank() { const m = new Map(); rosterList().forEach((r, i) => { m.set(normName(r.name), i); if (r.alias) m.set(normName(r.alias), i); }); return m; }
  // Put people in a new order (names as written in payroll); others keep their places
  async function rosterReorder(names) {
    const L = rosterList(), idx = L.map((r, i) => names.some(n => isRosterMe(r, n)) ? i : -1).filter(i => i >= 0);
    const moved = names.map(n => L.find(r => isRosterMe(r, n))).filter(Boolean);
    if (moved.length !== idx.length) return;
    idx.forEach((i, k) => { L[i] = moved[k]; });
    snapshot(); await setPayCfg({ roster: L, rosterSort: 'custom' }); renderMain(); toast('Payroll order saved', true);
  }
  function payOrder(xs) {
    const pos = new Map(S.tasks.map((t, i) => [t.id, i])), at = x => pos.get(x.t.id) ?? 0, key = x => (x.p.date || '') + '|' + normName(x.p.payee); // the order they were added
    const first = {}; xs.forEach(x => { const k = key(x), c = at(x) + (x.p.extra ? 1e9 : 0); if (!(k in first) || c < first[k]) first[k] = c; });
    const rank = rosterRank(), R = x => x.p.run ? (rank.has(normName(x.p.payee)) ? rank.get(normName(x.p.payee)) : 1e5) : 2e5;
    const runDay = {}; xs.forEach(x => { if (x.p.run && !x.p.extra) { const c = runDay[x.p.run] = runDay[x.p.run] || {}; c[x.p.date || ''] = (c[x.p.date || ''] || 0) + 1; } });
    const D0 = x => { const c = x.p.run && runDay[x.p.run]; return c ? Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] : (x.p.date || ''); }; // a payroll's main pay date
    return xs.slice().sort((a, b) => D0(a).localeCompare(D0(b)) || R(a) - R(b) || (R(a) === 1e5 ? (a.p.payee || '').localeCompare(b.p.payee || '') : 0) || (R(a) === 2e5 ? first[key(a)] - first[key(b)] : 0) || (a.p.extra ? 1 : 0) - (b.p.extra ? 1 : 0) || at(a) - at(b));
  }
  // The filter box: a date (2026, 2026-11, 2026-11-01) filters by date; anything else searches the text
  function payFind(xs) {
    const q = (modQ('payments') || ui.payFind || '').toLowerCase().trim(); if (!q) return xs;
    if (/^\d{4}(-\d{2}){0,2}$/.test(q)) return xs.filter(x => (x.p.date || '').startsWith(q));
    return xs.filter(x => [x.p.payee, x.p.site, x.p.what, x.p.check, x.p.run, x.p.note, x.p.chase, money(x.p.amount), String(x.p.amount)].join(' ').toLowerCase().includes(q));
  }
  const payRepeats = id => { const r = payCfg().recurring.find(r => r.src === id); return r ? EVERY_NAME[r.every] : ''; };
  const payTotal = xs => xs.reduce((s, x) => s + (x.p.status === 'paid' && (x.p.failed || x.p.twice) ? 0 : (x.p.dir === 'in' ? -1 : 1) * (Number(x.p.amount) || 0)), 0); // a failed transfer or a row in both columns moved no money
  // Payrolls, newest first: { name, xs (regular lines), all (incl. added lines), date (pay date), two (a 2-week payroll) }
  function payRuns(all) {
    const m = new Map(); all.filter(x => x.p.run).forEach(x => { if (!m.has(x.p.run)) m.set(x.p.run, []); m.get(x.p.run).push(x); });
    return [...m].map(([name, xs]) => { const reg = xs.filter(x => !x.p.extra); const ds = (reg.length ? reg : xs).map(x => x.p.date).filter(Boolean).sort(); const date = ds[Math.floor(ds.length / 2)] || ''; return { name, all: xs, xs: reg, date, two: !!periodDates(name, date) }; })
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  // The next 2-week payroll: the period after the latest one, paid two weeks after it
  function nextPayroll(all) {
    const last = payRuns(all).find(r => r.two); if (!last) return null;
    const pd = periodDates(last.name, last.date);
    return { from: last.name, name: periodLabel(D.addDays(pd.end, 1), D.addDays(pd.end, 14)), start: D.addDays(pd.end, 1), end: D.addDays(pd.end, 14), date: D.toISO(D.addDays(D.fromISO(last.date), 14)) };
  }
  const monthEndName = d => D.MON_SHORT[d.getMonth()] + ' ' + d.getFullYear() + ' month-end';
  // Totals for the roster: every 2 weeks, per month, per year (AED and USD)
  function payrollTotals(cfg) {
    const rate = cfg.rate || 3.67, on = cfg.roster.filter(r => r.active !== false), two = on.filter(r => r.freq !== 'mo'), mo = on.filter(r => r.freq === 'mo');
    const yr = xs => xs.reduce((s, r) => s + annUSD(r), 0);
    return { rate, two, mo, twoPay: two.reduce((s, r) => s + perPay(r, rate), 0), moPay: mo.reduce((s, r) => s + perPay(r, rate), 0), yrTwo: yr(two), yrMo: yr(mo), yrAll: yr(on) };
  }
  // A whole roster payroll for one period, salary changes and starts/leavers split by days
  const rosterRunTotal = (cfg, start, end, freq) => cfg.roster.filter(r => r.active !== false && (freq === 'mo' ? r.freq === 'mo' : r.freq !== 'mo')).reduce((s, r) => s + periodPay(r, start, end, cfg.rate || 3.67).amount, 0);
  const changeNote = pp => pp.changes.map(e => ({ start: 'Starts ', raise: 'Raise from ', change: 'Change from ', left: 'Last day ' })[e.kind] + payDate(e.date)).join(', ') + ': split by days';
  const notOnTag = r => { const a = salNow(r); return a.on ? '' : '<span class="ptag dim">' + (a.left ? 'left ' + esc(payDate(a.entry.date)) : 'not started') + '</span>'; };
  const usdAed = (aed, rate, big) => '<b>AED ' + (big ? money0(aed) : money(aed)) + '</b><span>$' + (big ? money0(aed / rate) : money(aed / rate)) + '</span>';

  // Ticked rows: how many and how much (money out, less any money in)
  function selTotal() {
    const xs = pays().filter(x => ui.paySel.has(x.t.id)), t = payTotal(xs);
    return '<b>' + xs.length + ' selected</b> · ' + (t < 0 ? '+AED ' + money(-t) + ' in' : 'AED ' + money(t));
  }
  function renderPayments() {
    const title = 'Payments';
    if (vault.key) payAutoPaid();
    if (!vault.key) return { title, sub: 'Locked', actions: '', html: '<div class="empty"><strong>Payments are locked</strong>They’re scrambled with your passphrase, so only you can read them.<div style="margin-top:14px"><button type="button" class="chipbtn solid" data-payunlock="1">' + I.lock + (vaultItem() ? 'Unlock' : 'Choose a passphrase') + '</button></div></div>' };
    if (SP_ON) payBankCapture();
    const all = pays().sort((a, b) => (b.p.date || '').localeCompare(a.p.date || '') || (b.t.createdAt - a.t.createdAt));
    const bankTodo = SP_ON ? bankTextsTodo() : 0;
    const tab = modQ('payments') ? 'all' : ui.payTab || 'all'; if (!ui.paySel) ui.paySel = new Set();
    const n = { topay: payFilter('topay', all).length, chase: payFilter('chase', all).length };
    let html = '<div class="ntabs ptabs" role="tablist">' + payTabs.map(([k, l]) => '<button type="button" role="tab" class="ntab" data-paytab="' + k + '" aria-selected="' + (tab === k) + '">' + l + (n[k] ? ' <span class="cnt">' + n[k] + '</span>' : '') + '</button>').join('') + '</div>';
    const bar = extra => '<div class="paybar"><button type="button" class="chipbtn solid" data-paynew="1">' + I.plus + 'Payment</button><button type="button" class="chipbtn" data-payimport="1">Import from sheet</button><button type="button" class="chipbtn" data-bankcheck="1">Check bank statement</button>' + (SP_ON ? '<button type="button" class="chipbtn" data-banktexts="1" title="Texts from the company account, matched to your payments">Company account texts' + (bankTodo ? ' <span class="cnt">' + bankTodo + '</span>' : '') + '</button>' : '') + (extra || '') + '<span class="spacer"></span>' +
      (ui.paySel.size ? '<span class="psel">' + selTotal() + '</span><button type="button" class="chipbtn" data-paystatus="req">Mark pending</button><button type="button" class="danger-btn" data-paydelsel="1">Delete</button><button type="button" class="chipbtn" data-paystatus="paid">Mark paid</button><button type="button" class="chipbtn" data-paysel-clear="1">Clear</button>' : '') +
      '<button type="button" class="chipbtn" data-paycopy="' + (ui.paySel.size ? 'sel' : tab) + '" title="Copies rows in your sheet’s columns: Date, Vendor/Customer, Check #, Project, Description, Deposit, Check, Balance, notes">Copy for Excel' + (ui.paySel.size ? ' (' + ui.paySel.size + ')' : '') + '</button>' +
      (tab === 'all' || tab === 'sheet' ? '<button type="button" class="chipbtn" data-paybottom="1" title="Jump to the bottom, where new entries go">↓ Bottom</button>' : '') +
      (ui.paySel.size ? '' : (() => { const set = !!payCfg().xlDone, n = set ? xlNew().length : 0, up = set && xlUpTo(); return '<button type="button" class="chipbtn" data-paycopynew="1" title="Only the paid rows your shared Excel doesn’t have yet, then the Pending rows">Copy new' + (n ? ' <span class="cnt">' + n + '</span>' : '') + '</button>' + (up ? '<button type="button" class="linkbtn xlupto" data-payxlupto="1" title="Change where your Excel is up to">Excel has up to ' + esc(xlDate(up)) + '</button>' : ''); })()) + '</div>';
    const selOnly = ui.paySel.size ? '<div class="paybar"><span class="psel">' + selTotal() + '</span><span class="spacer"></span><button type="button" class="chipbtn" data-paystatus="paid">Mark paid</button><button type="button" class="chipbtn" data-paycopy="sel">Copy for Excel</button><button type="button" class="chipbtn" data-paysel-clear="1">Clear</button></div>' : '';
    html = '<div class="pstick">' + html + (tab === 'runs' || tab === 'fc' || tab === 'spend' ? selOnly : bar()) + '</div>'; // frozen on top while you scroll
    if (tab === 'runs') html += renderPayroll(all);
    else if (tab === 'sheet') html += renderSheet(all);
    else if (tab === 'fc') html += renderForecast(all);
    else if (tab === 'spend') html += renderSpending(all);
    else {
      let xs = payFilter(tab, all);
      if (tab === 'all') { html += '<input class="ctl pfind" id="payFind" placeholder="Filter by name, project, description or amount, or a date like 2026-11" value="' + esc(ui.payFind || '') + '" aria-label="Filter payments">'; xs = payFind(xs); }
      const lim = tab === 'all' ? (ui.payLimit || 200) : Infinity;
      if (tab === 'topay') { // group a payroll's lines into one row
        const runs = new Map(), loose = []; xs.forEach(x => { if (x.p.run) { if (!runs.has(x.p.run)) runs.set(x.p.run, []); runs.get(x.p.run).push(x); } else loose.push(x); });
        [...runs].sort((a, b) => (b[1].every(x => isSched(x.p)) - a[1].every(x => isSched(x.p)))).forEach(([name, rs]) => { // scheduled payrolls first html += '<div class="pnext"><div><b>Payroll ' + esc(name) + '</b><span class="psub">' + rs.length + ' people · AED ' + money(payTotal(rs)) + ' · ' + (rs.every(x => isSched(x.p)) ? '<b class="schedtxt">scheduled for ' + esc(payDate(rs[0].p.date)) + '</b>' : 'pay date ' + esc(payDate(rs[0].p.date))) + '</span></div><button type="button" class="chipbtn" data-paybasket="' + esc(name) + '">Edit basket</button>' + (rs.every(x => isSched(x.p)) ? '<button type="button" class="chipbtn" data-payrunall="' + esc(name) + '" data-to="req" title="Not set up at the bank after all: back to Pending to keep working on it">Unschedule</button>' : '<button type="button" class="chipbtn" data-payrunall="' + esc(name) + '" data-to="sched">Schedule for ' + esc(payDate(rs[0].p.date)) + '</button>') + '<button type="button" class="chipbtn solid" data-payrunall="' + esc(name) + '" data-to="paid">Mark all paid</button></div>' +
          '<div class="plist prunlines">' + payOrder(rs).map(x => payRow(x, { why: true, rdrag: true })).join('') + '</div>'; });
        xs = loose.slice().sort((a, b) => (isSched(b.p) - isSched(a.p)) || (isSched(a.p) ? (a.p.date || '').localeCompare(b.p.date || '') : 0) || (a.p.order ?? 1e9) - (b.p.order ?? 1e9) || (b.p.date || '').localeCompare(a.p.date || '')); // your dragged order; new ones after, newest first
      }
      if (tab === 'all' && xs.length && !(ui.payFind || '').trim()) { html += payByMonth(xs); xs = []; }
      else ui.payShown = xs.map(x => x.t.id);
      if (xs.length) html += '<div class="pselall"><label><input type="checkbox" data-payselall="1"' + (xs.every(x => ui.paySel.has(x.t.id)) ? ' checked' : '') + '> Select all ' + xs.length + '</label></div><div class="plist">' + xs.slice(0, lim).map(x => payRow(x, { why: true, drag: tab === 'topay' })).join('') + '</div>' + (xs.length > lim ? '<div class="more-wrap"><button type="button" class="chipbtn" data-paymore="1">Show older</button></div>' : '') + '<div class="ptotal">' + xs.length + ' payment' + (xs.length === 1 ? '' : 's') + ' · net out AED ' + money(payTotal(xs)) + '</div>';
      else if (tab !== 'all' || !all.length || (ui.payFind || '').trim()) if (!(tab === 'topay' && payFilter('topay', all).length)) html += empty({ topay: 'Nothing waiting to be paid', chase: 'Nothing to chase', all: all.length ? 'No matches' : 'No payments yet' }[tab], { topay: 'New requests, payrolls you set up, and Pending or Due items show up here.', chase: 'Missing receipts, transfers that didn’t go through and anything you’re following up show up here.', all: all.length ? 'Try a different word.' : 'Click “Import from sheet” to bring in rows from your Excel, or “+ Payment” to add one.' }[tab]);
    }
    const toPay = payFilter('topay', all);
    return { title, sub: toPay.length ? toPay.length + ' pending · AED ' + money(payTotal(toPay)) : 'Nothing pending', html, actions: lockBtn() };
  }

  // All payments folded by month (newest first); last year and before fold into one line per year. Pending stays on top.
  function payByMonth(xs) {
    const yNow = String(new Date().getFullYear()), pend = xs.filter(x => !isPaid(x.p) && !isSched(x.p) && !x.p.date), dated = xs.filter(x => !pend.includes(x));
    const months = new Map(); dated.forEach(x => { const k = (x.p.date || '').slice(0, 7) || 'none'; if (!months.has(k)) months.set(k, []); months.get(k).push(x); });
    const keys = [...months.keys()].sort().reverse();
    if (!ui.payOpenM) ui.payOpenM = new Set(keys.length ? ['m:' + keys[0]] : []); // the latest month starts open
    const op = ui.payOpenM, shown = [];
    const mName = k => k === 'none' ? 'No date' : D.MON_SHORT[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
    const sum = rs => rs.length + ' payment' + (rs.length === 1 ? '' : 's') + ' · net out AED ' + money(payTotal(rs));
    const head = (key, label, rs, cls) => '<button type="button" class="pmonth' + (cls ? ' ' + cls : '') + (op.has(key) ? ' open' : '') + '" data-paymonth="' + key + '" aria-expanded="' + op.has(key) + '">' + I.chev + '<b>' + label + '</b><span class="psub">' + sum(rs) + '</span></button>';
    const list = rs => { rs.forEach(x => shown.push(x.t.id)); return '<div class="plist">' + rs.map(x => payRow(x, { why: true })).join('') + '</div>'; };
    let h = '';
    if (pend.length) h += '<div class="pmgroup">' + head('m:pend', 'Pending, no date', pend) + (op.has('m:pend') ? list(pend) : '') + '</div>';
    const years = []; keys.forEach(k => { const y = k === 'none' ? yNow : k.slice(0, 4); if (!years.includes(y)) years.push(y); });
    years.forEach(y => {
      const ks = keys.filter(k => (k === 'none' ? yNow : k.slice(0, 4)) === y), monthsHtml = ks.map(k => '<div class="pmgroup">' + head('m:' + k, mName(k), months.get(k)) + (op.has('m:' + k) ? list(months.get(k)) : '') + '</div>').join('');
      if (y === yNow) { h += monthsHtml; return; }
      const rs = ks.flatMap(k => months.get(k));
      h += '<div class="pmgroup pyear">' + head('y:' + y, y + ' (archived)', rs, 'yr') + (op.has('y:' + y) ? '<div class="pmyear">' + monthsHtml + '</div>' : '') + '</div>';
    });
    ui.payShown = shown;
    return (shown.length ? '<div class="pselall"><label><input type="checkbox" data-payselall="1"' + (shown.every(id => ui.paySel.has(id)) ? ' checked' : '') + '> Select all ' + shown.length + ' shown</label><span class="spacer"></span><button type="button" class="linkbtn" data-paymonth="all">Open all months</button> · <button type="button" class="linkbtn" data-paymonth="none">Fold all</button></div>' : '<div class="pselall"><span class="hint">Click a month to see its payments.</span></div>') +
      '<div class="pmonths">' + h + '</div><div class="ptotal">' + xs.length + ' payment' + (xs.length === 1 ? '' : 's') + ' · net out AED ' + money(payTotal(xs)) + '</div>';
  }

  /* ---- Sheet: every payment as an editable spreadsheet, in the cash-flow sheet's columns ---- */
  const netOf = p => p.failed || p.twice ? 0 : (p.dir === 'in' ? 1 : -1) * (Number(p.amount) || 0);
  function sheetRowHtml(x, bal, proj) {
    const p = x.p, dep = p.dir === 'in' || p.failed || p.twice ? money(p.amount) : '', chk = p.dir === 'in' ? '' : money(p.amount);
    const cell = (k, v, cls, attrs) => '<td><input class="ctl s-' + k + (cls ? ' ' + cls : '') + '" value="' + esc(v == null ? '' : v) + '"' + (attrs || '') + '></td>';
    return '<tr data-sid="' + x.t.id + '" class="' + (p.failed && !p.redone ? 'bad' : '') + (proj ? ' proj' : '') + (ui.paySel && ui.paySel.has(x.t.id) ? ' on' : '') + '"' + (!isPaid(p) && !isSched(p) ? ' draggable="true" data-pdrag="' + x.t.id + '"' : '') + '>' + (isPaid(p) || isSched(p) ? cell('date', p.date || '', isSched(p) ? 'sched' : '', ' type="date"') : '<td class="spend" data-ssel="' + x.t.id + '" title="Drag to reorder. Click to pick, Shift-click to pick a range, then drag them together"><span class="pgrip">⋮⋮</span> Pending</td>') + cell('payee', p.payee) + cell('check', p.check, 'sm') + cell('site', p.site, 'sm', ' list="pfSites"') + cell('what', p.what, 'wide') +
      cell('dep', dep, 'r', ' inputmode="decimal"') + cell('chk', chk, 'r', ' inputmode="decimal"') + '<td class="r sbal' + (bal < 0 ? ' neg' : '') + '">' + (bal == null ? '' : money(bal)) + '</td>' + cell('note', p.note) +
      '<td><select class="ctl s-status sm">' + PAY_ST.map(([k, l]) => '<option value="' + k + '"' + ((isPaid(p) ? 'paid' : isSched(p) ? 'sched' : 'req') === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></td>' +
      '<td><button type="button" class="iconbtn" data-sdel="' + x.t.id + '" aria-label="Delete row" title="Delete row">' + I.x + '</button></td></tr>';
  }
  function renderSheet(all) {
    const cfg = payCfg(), paid = payOrder(all.filter(x => isPaid(x.p))).sort((a, b) => (a.p.date || '').localeCompare(b.p.date || '')); // paid: by date (payroll in roster order within a day)
    const po = payOrder(all.filter(x => !isPaid(x.p))), pi = new Map(po.map((x, i) => [x.t.id, i]));
    const open = po.filter(x => isSched(x.p)).sort((a, b) => (a.p.date || '').localeCompare(b.p.date || '') || pi.get(a.t.id) - pi.get(b.t.id))
      .concat(po.filter(x => !isSched(x.p)).sort((a, b) => (a.p.order ?? 1e9) - (b.p.order ?? 1e9) || pi.get(a.t.id) - pi.get(b.t.id))); // scheduled (by date), then pending in your order
    // Balance works back from the bank balance you entered (Forecast tab): the last paid row shows that balance
    const bal = new Map(); if (cfg.balance != null) {
      const asOf = cfg.balanceDate || todayISO(); let k = paid.length - 1; while (k >= 0 && (paid[k].p.date || '') > asOf) k--; // the last payment the entered balance includes
      let b = Number(cfg.balance); for (let i = k; i >= 0; i--) { bal.set(paid[i].t.id, b); b -= netOf(paid[i].p); }
      b = Number(cfg.balance); for (let i = k + 1; i < paid.length; i++) { b += netOf(paid[i].p); bal.set(paid[i].t.id, b); }
      open.forEach(x => { b += (x.p.dir === 'in' ? 1 : -1) * (Number(x.p.amount) || 0); bal.set(x.t.id, b); }); } // then on through scheduled and pending: can we afford them?
    const yNow = String(new Date().getFullYear()), years = [...new Set(paid.map(x => (x.p.date || '').slice(0, 4)).filter(Boolean))].sort(); if (!years.includes(yNow)) years.push(yNow);
    const yr = years.includes(ui.sheetYear) ? ui.sheetYear : yNow, q = (ui.payFind || '').trim(), cur = yr === yNow;
    const fp = payFind(q ? paid : paid.filter(x => (x.p.date || '').slice(0, 4) === yr)), fo = q || cur ? payFind(open) : [], lim = ui.sheetLimit || 150, shown = fp.slice(-lim);
    const first = shown[0], openBal = first && bal.has(first.t.id) ? bal.get(first.t.id) - netOf(first.p) : null;
    const yearBar = years.length > 1 ? '<div class="syears"><span class="hint">Year</span>' + years.map(y => '<button type="button" class="chipbtn' + (y === yr && !q ? ' solid' : '') + '" data-sheetyear="' + y + '">' + y + (y === yNow ? '' : ' · archived') + '</button>').join('') + (q ? '<span class="hint">Filtering every year</span>' : '') + '</div>' : '';
    const head = '<thead><tr><th>Date</th><th>Vendor/Customer</th><th>Check #</th><th>Project</th><th>Description/Invoice #</th><th class="r">Deposit</th><th class="r">Check</th><th class="r">Balance</th><th>Notes</th><th>Status</th><th></th></tr></thead>';
    let h = '<input class="ctl pfind" id="payFind" placeholder="Filter by name, project, description or amount, or a date like 2026-11" value="' + esc(ui.payFind || '') + '" aria-label="Filter payments">' +
      '<datalist id="pfSites">' + siteList().map(s => '<option value="' + esc(s) + '">').join('') + '</datalist>' +
      yearBar +
      (fp.length > shown.length ? '<div class="more-wrap"><button type="button" class="chipbtn" data-sheetmore="1">Show ' + Math.min(300, fp.length - shown.length) + ' older rows</button></div>' : '') +
      '<div class="pscroll sheetwrap"><table class="btable sheet">' + head + '<tbody>' + (!q && openBal != null && fp.length === shown.length ? '<tr class="sopenbal"><td colspan="7">' + (cur ? 'Brought forward from ' + (+yr - 1) : 'Opening balance ' + yr) + '</td><td class="r sbal">' + money(openBal) + '</td><td colspan="3"></td></tr>' : '') + shown.map(x => sheetRowHtml(x, bal.get(x.t.id))).join('') + '</tbody>' +
      (fo.length ? '<tbody class="sopen"><tr><td colspan="11" class="ssec">Scheduled and pending (' + fo.length + ') · balance shows what’s left after each · drag pending rows to reorder</td></tr>' + fo.map(x => sheetRowHtml(x, bal.get(x.t.id), true)).join('') + '</tbody>' : '') + '</table></div>' +
      '<div class="paybar"><button type="button" class="chipbtn" data-sadd="paid">' + I.plus + 'Row (paid)</button><button type="button" class="chipbtn" data-sadd="req">' + I.plus + 'Row (pending)</button><span class="spacer"></span><span class="hint">' + (cfg.balance == null ? 'Enter your bank balance in the Forecast tab to fill the Balance column.' : 'Balance ends at your bank balance of ' + money(cfg.balance) + ' (entered ' + esc(payDate(cfg.balanceDate)) + '). Enter moves down, like Excel.') + '</span></div>';
    return h;
  }
  // A cell was changed: write it to the payment
  function sheetCell(inp) {
    const tr = inp.closest('tr[data-sid]'), t = tr && taskById(tr.dataset.sid), p = t && payOf(t); if (!p) return;
    const k = [...inp.classList].find(c => c.startsWith('s-')).slice(2), v = inp.value.trim();
    snapshot();
    if (k === 'dep' || k === 'chk') {
      const dep = amtIn($('.s-dep', tr).value), chk = amtIn($('.s-chk', tr).value), d = dep > 0 ? dep : 0, c = chk > 0 ? chk : 0;
      if (!d && !c) { toast('Type an amount in Deposit or Check'); renderMain(); return; }
      if (d && c && Math.abs(d - c) < 0.01) { p.amount = c; p.dir = 'out'; if (!p.failed) p.twice = true; }
      else if (d && c) { p.amount = r2(Math.abs(c - d)); p.dir = c > d ? 'out' : 'in'; p.twice = false; p.failed = false; }
      else { p.amount = d || c; p.dir = d ? 'in' : 'out'; p.twice = false; p.failed = false; }
    } else if (k === 'status') { if (v === 'paid' && !isPaid(p)) { p.was = p.date || ''; p.date = todayISO(); } else if (v !== 'paid' && isPaid(p) && p.was !== undefined) { p.date = p.was; delete p.was; } if (v === 'sched' && !p.date) p.date = D.toISO(D.addDays(new Date(), 1)); p.status = v; } // paid today
    else p[{ date: 'date', payee: 'payee', check: 'check', site: 'site', what: 'what', note: 'note' }[k]] = v;
    save();
    if (/^(payee|dep|chk|date)$/.test(k)) { const d = payDup(p, t.id); if (d) toast('Possible duplicate: ' + unbr(d.payee) + ', AED ' + money(+d.amount) + (d.date ? ', ' + payDate(d.date) : '') + ' is already there.'); }
  }

  /* ---- Payroll tab: totals, what's next, roster, history ---- */
  function renderPayroll(all) {
    const cfg = payCfg(), T = payrollTotals(cfg), rate = T.rate, runs = payRuns(all);
    let h = '';
    if (cfg.roster.length) {
      const moYr = T.yrMo * rate, twoYr = T.yrTwo * rate;
      h += '<div class="pcards">' +
        '<div class="pcard"><small>Every 2 weeks</small>' + usdAed(T.twoPay, rate) + '<em>' + T.two.length + ' people</em></div>' +
        '<div class="pcard"><small>Per month</small>' + usdAed(twoYr / 12 + T.moPay, rate) + '<em>2-week staff ' + money0(twoYr / 12) + ' + month-end ' + money0(T.moPay) + '</em></div>' +
        '<div class="pcard"><small>Per year</small>' + usdAed(twoYr + moYr, rate, true) + '<em>2-week ' + money0(twoYr) + ' + month-end ' + money0(moYr) + '</em></div></div>' +
        '<p class="hint pcenter">AED at ' + rate + ' to the dollar. Monthly and yearly are from salaries in the roster (26 paydays a year for 2-week staff).</p>';
    }
    const nx = nextPayroll(all), today = new Date(), me = monthEndName(today);
    if (nx && !runs.some(r => r.name === nx.name)) h += '<div class="pnext"><div><b>Next payroll: ' + esc(nx.name) + '</b><span class="psub">Pay date about ' + esc(payDate(nx.date)) + (cfg.roster.length ? ' · AED ' + money(rosterRunTotal(cfg, nx.start, nx.end, '2w')) + ' from the roster' : ' · same people and amounts as ' + esc(nx.from)) + ', plus anything that didn’t go through</span></div><button type="button" class="chipbtn solid" data-paybasket="" data-kind="next">Set up basket</button></div>';
    if (T.mo.length && !runs.some(r => r.name === me)) h += '<div class="pnext"><div><b>Month-end: ' + esc(monthName(today)) + '</b><span class="psub">' + T.mo.map(r => esc(payName(r))).join(', ') + ' · AED ' + money(rosterRunTotal(cfg, new Date(today.getFullYear(), today.getMonth(), 1), lastOfMonth(today), 'mo')) + ' on ' + esc(payDate(D.toISO(lastOfMonth(today)))) + '</span></div><button type="button" class="chipbtn solid" data-paybasket="" data-kind="month">Set up basket</button></div>';
    // roster
    h += '<div class="psec"><h3>Roster <span class="n">' + cfg.roster.length + '</span></h3><span class="hint">' + (cfg.rosterSort === 'custom' ? 'Your order' : 'A–Z') + ' · hold a person, then drag to move them</span><span class="spacer"></span>' + (cfg.rosterSort === 'custom' ? '<button type="button" class="chipbtn" data-rosteraz="1">Sort A–Z</button>' : '') + '<button type="button" class="chipbtn" data-payrosterimport="1">Import roster</button><button type="button" class="chipbtn" data-payroster="1">Edit roster</button></div>';
    if (!cfg.roster.length) h += '<p class="hint pcenter">Copy your payroll list from Excel (Name to Housing Allowance) and click “Import roster”. Then Tally works out every payroll, month and year, and forecasts the next ones.</p>';
    else {
      const last = runs.find(r => r.two), lastPaid = {}; (last ? last.xs : []).forEach(x => { lastPaid[x.p.payee] = (lastPaid[x.p.payee] || 0) + x.p.amount; });
      const rows = rosterList(cfg);
      h += '<div class="pscroll"><table class="ptable"><thead><tr><th>Name</th><th>Project</th><th>Sponsor</th><th>Start</th><th class="r">Yearly $</th><th class="r">Each pay AED</th><th class="r">Monthly AED</th><th class="r">Yearly AED</th><th>Last paid</th></tr></thead><tbody>' +
        rows.map(r => {
          const pp = perPay(r, rate), lp = lastFor(lastPaid, r), off = r.freq !== 'mo' && lp !== undefined && Math.abs(lp - pp) > 1 && salNow(r).on;
          return '<tr class="' + (r.active === false ? 'off' : '') + '" data-rosteropen="' + r.id + '" data-rdrag="' + esc(payName(r)) + '" title="Click for their salary story · hold the mouse button, then drag to move"><td><b>' + esc(r.name) + '</b>' + (r.freq === 'mo' ? '<span class="ptag">month-end</span>' : '') + (SAL.has(r) ? notOnTag(r) : '<span class="ptag dim" title="No salary history yet: click to add it">no history</span>') + '</td><td>' + esc(r.site || '') + '</td><td>' + esc(r.sponsor || '') + '</td><td>' + esc(r.start ? (sheetDate(r.start) ? payDate(sheetDate(r.start)) : r.start) : '') + '</td>' +
            '<td class="r">' + money0(annUSD(r)) + '</td><td class="r"><b>' + money(pp) + '</b></td><td class="r">' + money(annUSD(r) * rate / 12) + '</td><td class="r">' + money0(annUSD(r) * rate) + '</td>' +
            '<td>' + (r.freq === 'mo' ? '' : lp === undefined ? '<span class="psub">' + (last ? 'not in last payroll' : '') + '</span>' : '<span class="' + (off ? 'badtxt' : 'psub') + '">' + money(lp) + (off ? ' (differs)' : '') + '</span>') + '</td></tr>';
        }).join('') + '</tbody><tfoot><tr><td colspan="5">2-week staff (' + T.two.length + ')</td><td class="r"><b>' + money(T.twoPay) + '</b></td><td class="r">' + money(T.yrTwo * rate / 12) + '</td><td class="r">' + money0(T.yrTwo * rate) + '</td><td></td></tr>' +
        (T.mo.length ? '<tr><td colspan="5">Month-end staff (' + T.mo.length + ')</td><td class="r"><b>' + money(T.moPay) + '</b></td><td class="r">' + money(T.moPay) + '</td><td class="r">' + money0(T.yrMo * rate) + '</td><td></td></tr>' : '') + '</tfoot></table></div>' +
        '<p class="hint pcenter">Click a person for their salary story: pay over time, raises and what they were paid. “Differs” means the last payroll paid a different amount than the roster (a raise mid-period does this too).</p>';
    }
    // history
    h += '<div class="psec"><h3>History <span class="n">' + runs.length + '</span></h3><span class="spacer"></span><button type="button" class="chipbtn" data-paybasket="" data-kind="blank">' + I.plus + 'Payroll from scratch</button></div>';
    const tw = runs.filter(r => r.two).slice(0, 12).reverse();
    if (tw.length > 1) { const mx = Math.max(...tw.map(r => payTotal(r.all))); h += '<div class="paychart" aria-label="2-week payroll totals">' + tw.map(r => '<div title="' + esc(r.name) + ': AED ' + money(payTotal(r.all)) + '"><i style="height:' + Math.max(4, Math.round(payTotal(r.all) / mx * 100)) + '%"></i><span>' + esc(payDate(r.date)) + '</span></div>').join('') + '</div>'; }
    if (!runs.length) h += empty('No payroll yet', 'Import your sheet (“Import from sheet” in the All tab) or set up a payroll from scratch.');
    runs.slice(0, ui.runLimit || 12).forEach(r => {
      const open = ui.payOpen === r.name, paid = r.all.filter(x => x.p.status === 'paid' && !x.p.failed).length, bad = r.all.filter(x => x.p.failed && !x.p.redone).length, added = r.all.length - r.xs.length;
      h += '<div class="prun' + (open ? ' open' : '') + '"><button type="button" class="prun-head" data-payopen="' + esc(r.name) + '">' + I.chev + '<span class="pwho">' + esc(r.name) + '</span><span class="psub">Paid ' + esc(payDate(r.date)) + ' · ' + r.xs.length + ' people' + (added ? ' + ' + added + ' added' : '') + ' · ' + (paid === r.all.length ? 'all paid' : paid + ' paid') + (bad ? ' · <b class="badtxt">' + bad + ' didn’t go through</b>' : '') + '</span><span class="pamt">' + money(payTotal(r.all)) + '</span></button>' +
        (open ? '<div class="prun-acts"><button type="button" class="chipbtn" data-paybasket="' + esc(r.name) + '">Edit basket</button><button type="button" class="chipbtn" data-payrunall="' + esc(r.name) + '" data-to="paid">Mark all paid</button><button type="button" class="chipbtn" data-paycopy="run" data-name="' + esc(r.name) + '">Copy for Excel</button></div><div class="plist">' + payOrder(r.all).map(x => payRow(x, { why: true })).join('') + '</div>' : '') + '</div>';
    });
    if (runs.length > (ui.runLimit || 12)) h += '<div class="more-wrap"><button type="button" class="chipbtn" data-runmore="1">Show older</button></div>';
    return h;
  }

  /* ---- the basket: a whole payroll in one table ---- */
  // kind: 'next' (2-week payroll from the roster), 'month' (month-end staff), 'blank', or an existing payroll's name
  function basketFor(kind) {
    const all = pays(), cfg = payCfg(), rate = cfg.rate || 3.67, runs = payRuns(all);
    if (kind !== 'next' && kind !== 'month' && kind !== 'blank') { // an existing payroll
      const r = runs.find(x => x.name === kind); if (!r) return null;
      return { name: r.name, date: r.date, edit: r.name, rows: payOrder(r.all).map(x => ({ id: x.t.id, on: true, payee: x.p.payee, site: x.p.site, amount: x.p.amount, what: x.p.extra ? x.p.what : '', info: x.p.status === 'paid' ? 'Paid' : '' })) };
    }
    if (kind === 'blank') return { name: '', date: todayISO(), rows: [] };
    const carry = all.filter(x => x.p.run && x.p.failed && !x.p.redone).map(x => ({ carry: x.t.id, on: true, payee: x.p.payee, site: x.p.site, amount: x.p.amount, what: (x.p.what || x.p.run) + ', ' + payDate(x.p.date) + ' payment did not go through', info: 'Didn’t go through' }));
    if (kind === 'month') {
      const d = lastOfMonth(new Date()), d1 = new Date(d.getFullYear(), d.getMonth(), 1);
      return { name: monthEndName(d), date: D.toISO(d), rows: cfg.roster.filter(r => r.active !== false && r.freq === 'mo').map(r => { const pp = periodPay(r, d1, d, rate); return { on: !pp.off, payee: payName(r), site: r.site || '', amount: pp.amount, what: '', info: pp.off ? 'Not working this month' : pp.split ? changeNote(pp) : 'Roster', warn: pp.off || pp.split }; }) };
    }
    const nx = nextPayroll(all), last = runs.find(r => r.two), lastPaid = {};
    (last ? last.xs : []).forEach(x => { lastPaid[x.p.payee] = x.p; });
    const rows = [], seen = [];
    rosterList(cfg).filter(r => r.active !== false && r.freq !== 'mo').forEach(r => {
      const nm = payName(r), lp = lastFor(lastPaid, r), st = sheetDate(r.start), hist = SAL.has(r); seen.push(r);
      const P = nx ? periodPay(r, nx.start, nx.end, rate) : { amount: perPay(r, rate), split: false, off: false, changes: [] }, pp = P.amount;
      const info = hist && P.off ? 'Not working this period' : hist && P.split ? changeNote(P) : /tbd/i.test(r.start || '') ? 'Start date TBD' : !hist && st && nx && st > D.toISO(nx.start) ? 'Starts ' + payDate(st) + ': full pay assumed' : !lp ? 'New: not in the last payroll' : Math.abs(lp.amount - pp) > 1 ? 'Last paid ' + money(lp.amount) : '';
      rows.push({ on: !/tbd/i.test(r.start || '') && !(hist && P.off), payee: nm, site: r.site || (lp && lp.site) || '', amount: pp, what: '', info, warn: !!info });
    });
    if (!cfg.roster.length) (last ? last.xs : []).forEach(x => rows.push({ on: true, payee: x.p.payee, site: x.p.site, amount: x.p.amount, what: '', info: '' }));
    else Object.values(lastPaid).forEach(p => { if (!seen.some(r => isRosterMe(r, p.payee))) rows.push({ on: false, payee: p.payee, site: p.site, amount: p.amount, what: '', info: 'Not on the roster', warn: true }); });
    carry.forEach(c => { const i = rows.findIndex(r => normName(r.payee) === normName(c.payee)); if (i >= 0) rows.splice(i + 1, 0, c); else rows.push(c); }); // right under the person
    return { name: nx ? nx.name : '', date: nx ? nx.date : todayISO(), rows };
  }
  function basketRowHtml(r, i) {
    return '<tr data-bi="' + i + '" class="' + (r.on ? '' : 'off') + (r.what ? ' badj' : '') + '"' + (r.id ? ' data-id="' + r.id + '"' : '') + (r.carry ? ' data-carry="' + r.carry + '"' : '') + '>' +
      '<td><input type="checkbox" class="b-on"' + (r.on ? ' checked' : '') + ' aria-label="Include"></td>' +
      '<td><input class="ctl b-payee" value="' + esc(r.payee) + '" aria-label="Name"></td>' +
      '<td><input class="ctl b-site" value="' + esc(r.site) + '" list="pfSites" aria-label="Project"></td>' +
      '<td><input class="ctl b-amt r" value="' + (r.amount === '' ? '' : money(r.amount)) + '" inputmode="decimal" aria-label="Amount"></td>' +
      '<td><input class="ctl b-what" value="' + esc(r.what) + '" placeholder="regular pay" aria-label="Note"></td>' +
      '<td class="b-info' + (r.warn ? ' warn' : '') + '">' + esc(r.info || '') + '</td>' +
      '<td class="bbtns"><button type="button" class="iconbtn" data-badj="1" aria-label="Add an adjustment for this person" title="Add an adjustment for this person (expense, missed pay…)">' + I.plus + '</button><button type="button" class="iconbtn" data-brm="1" aria-label="Remove line" title="Remove line">' + I.x + '</button></td></tr>';
  }
  function openBasket(kind) {
    const b = basketFor(kind); if (!b) return;
    ui.basket = { edit: b.edit || null, kind };
    $('#sheet').innerHTML = '<div class="sheet wide" role="dialog" aria-modal="true" aria-labelledby="bkTitle"><div class="sheet-head"><h2 id="bkTitle">' + (b.edit ? 'Edit payroll' : kind === 'month' ? 'Month-end payroll' : 'Payroll basket') + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body bform">' +
      '<datalist id="pfSites">' + siteList().map(s => '<option value="' + esc(s) + '">').join('') + '</datalist>' +
      '<div class="pgrid"><div class="field"><label for="bk_name">' + (kind === 'month' ? 'Name' : 'Pay period') + '</label><input class="ctl" id="bk_name" value="' + esc(b.name) + '" placeholder="Nov 8 to Nov 21" autocomplete="off"' + (b.edit ? ' readonly' : '') + '></div><div class="field"><label for="bk_date">Pay date</label><input class="ctl" type="date" id="bk_date" value="' + esc(b.date) + '"></div></div>' +
      (kind === 'next' ? '<p class="hint">Amounts come from the roster. Yellow notes need a look. Untick anyone not being paid. Add a line for an expense or a missed payment, and say what it’s for in Note.</p>' : '') +
      '<div class="pscroll"><table class="btable"><thead><tr><th></th><th>Name</th><th>Project</th><th class="r">Amount AED</th><th>Note (leave empty for regular pay)</th><th></th><th></th></tr></thead><tbody id="bkRows">' + b.rows.map(basketRowHtml).join('') + '</tbody></table></div>' +
      '<div class="pform-acts"><button type="button" class="chipbtn" data-badd="1">' + I.plus + 'Add line</button><button type="button" class="chipbtn" data-bpaste="1">Paste from Excel</button><span class="spacer"></span><b id="bkSum"></b></div>' +
      '<div id="bkPaste" hidden><textarea class="ctl" id="bk_paste" rows="5" placeholder="Copy rows from your sheet (Date to notes) or Name, Project, Amount lines, and paste here"></textarea><div class="pform-acts"><button type="button" class="chipbtn" data-bpasteadd="1">Add these lines</button></div></div>' +
      '<div class="pform-acts"><button type="button" class="chipbtn solid" data-bsave="sched" title="Set up at the bank to go out on the pay date: marked Paid on that day">Schedule for pay date</button><button type="button" class="chipbtn" data-bsave="req">' + (b.edit ? 'Save as pending' : 'Add to Pending') + '</button><button type="button" class="chipbtn" data-close="1">Cancel</button><span class="hint" id="bkMsg"></span></div></div></div>';
    $('#sheet').hidden = false; basketSum();
  }
  function basketRead() {
    return [...document.querySelectorAll('#bkRows tr')].map(tr => ({ id: tr.dataset.id || null, carry: tr.dataset.carry || null, on: $('.b-on', tr).checked, payee: $('.b-payee', tr).value.trim(), site: $('.b-site', tr).value.trim(), amount: toNum($('.b-amt', tr).value), what: $('.b-what', tr).value.trim() }));
  }
  function basketSum() {
    const el = $('#bkSum'); if (!el) return; const rs = basketRead().filter(r => r.on && r.amount > 0), tot = rs.reduce((s, r) => s + r.amount, 0);
    el.textContent = rs.length + ' paid · AED ' + money(tot) + ' · $' + money(tot / rateOf());
    document.querySelectorAll('#bkRows tr').forEach(tr => tr.classList.toggle('off', !$('.b-on', tr).checked));
  }
  async function basketSave(mode) {
    const name = $('#bk_name').value.trim(), date = $('#bk_date').value || todayISO(), rows = basketRead(), edit = ui.basket && ui.basket.edit;
    if (!name) { $('#bkMsg').textContent = 'Type the pay period, like Nov 8 to Nov 21.'; return; }
    if (!edit && pays().some(x => x.p.run === name)) { $('#bkMsg').textContent = 'There’s already a payroll with that name. Open it from History to edit it.'; return; }
    const use = rows.filter(r => r.on);
    if (use.some(r => !r.payee || !(r.amount > 0))) { $('#bkMsg').textContent = 'Every ticked line needs a name and an amount.'; return; }
    if (!use.length) { $('#bkMsg').textContent = 'Tick at least one person.'; return; }
    if (!(await needVault())) return;
    snapshot();
    const keep = new Set();
    for (const r of use) {
      const fields = { payee: r.payee, site: r.site, amount: r.amount, what: r.what || name, extra: !!r.what, run: name };
      const t = r.id && taskById(r.id), p = t && payOf(t);
      if (p) { Object.assign(p, fields); if (!isPaid(p)) { p.date = date; p.status = mode === 'sched' ? 'sched' : 'req'; } keep.add(t.id); }
      else keep.add((await addPayment(Object.assign({ date, status: mode === 'sched' ? 'sched' : 'req' }, fields))).id); // new lines stay when an existing payroll is edited
      if (r.carry) { const ct = taskById(r.carry), cp = ct && payOf(ct); if (cp) cp.redone = true; }
    }
    if (edit) pays().filter(x => x.p.run === edit && !keep.has(x.t.id)).forEach(x => trashTask(x.t));
    save(); closeSheet(); ui.basket = null; ui.payTab = 'topay'; render(); toast(mode === 'sched' ? 'Payroll scheduled for ' + payDate(date) + ': it will be marked Paid that day' : edit ? 'Payroll saved' : use.length + ' payments added to Pending', true);
  }
  // Payroll lines from Excel: the sheet's rows (Date … notes), or Name, Project, Amount[, what it's for]
  function parseRunLines(text) {
    return String(text || '').split(/\r?\n/).filter(l => l.trim()).map(l => {
      const raw = l.split('\t');
      if (raw.length >= 7 && (isAmt(raw[6]) || isAmt(raw[5]))) return { payee: raw[1].trim(), site: (raw[3] || '').trim(), what: '', amount: toNum(isAmt(raw[6]) ? raw[6] : raw[5]) };
      const cells = (raw.length > 1 ? raw : /\s{2,}/.test(l.trim()) ? l.split(/\s{2,}/) : l.split(',')).map(c => c.trim());
      let ai = -1; for (let i = 1; i < cells.length; i++) if (isAmt(cells[i])) { ai = i; break; }
      if (ai < 0) return null;
      return { payee: cells[0], site: cells.slice(1, ai).filter(Boolean)[0] || '', amount: toNum(cells[ai]), what: cells.slice(ai + 1).filter(Boolean).join(' ') };
    }).filter(Boolean);
  }

  /* ---- roster ---- */
  // Rows copied from the payroll list: Name, Start Date, Length of Service, Sponsor, Annual Salary, Housing Allowance (a row number first is fine)
  function parseRoster(text) {
    return String(text || '').split(/\r?\n/).map(l => l.split('\t').map(c => c.trim())).filter(c => c.some(Boolean) && !c.some(x => /^annual salary$/i.test(x))).map(c => {
      const si = c.findIndex((x, i) => i > 0 && /\$|^[\d,]+\.\d{2}$/.test(x) && toNum(x) > 500); if (si < 0) return null;
      const ni = c.findIndex(x => /[A-Za-z]{2}/.test(x) && !sheetDate(x) && !/^tbd$/i.test(x)); if (ni < 0 || ni >= si) return null;
      const di = c.findIndex((x, i) => i > ni && i < si && (sheetDate(x) || /^tbd$/i.test(x)));
      const sp = c.slice(ni + 1, si).filter(x => x && !sheetDate(x) && !/^tbd$/i.test(x) && !/year|month|day|#value/i.test(x)).pop() || '';
      return { name: c[ni], start: di >= 0 ? c[di] : '', sponsor: sp, usd: toNum(c[si]), housing: isAmt(c[si + 1]) ? toNum(c[si + 1]) : 0 };
    }).filter(Boolean);
  }
  function openRosterImport() {
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="riTitle"><div class="sheet-head"><h2 id="riTitle">Import roster</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body prform">' +
      '<ol class="howto"><li>In Excel, select the payroll list from <b>Name</b> across to <b>Housing Allowance</b> (the header row too is fine).</li><li>Press <b>Ctrl+C</b>, click the box below and press <b>Ctrl+V</b>.</li></ol>' +
      '<p class="hint">This replaces the 2-week staff in the roster. Month-end staff you’ve added stay. Each person is matched to how they’re written in past payrolls.</p>' +
      '<div class="field"><label for="ri_rows">Payroll list</label><textarea class="ctl" id="ri_rows" rows="10"></textarea></div><p class="hint" id="riSum"></p>' +
      '<div class="pform-acts"><button type="button" class="chipbtn solid" data-rosterimportgo="1">Import</button><button type="button" class="chipbtn" data-close="1">Cancel</button></div></div></div>';
    $('#sheet').hidden = false; setTimeout(() => $('#ri_rows') && $('#ri_rows').focus(), 30);
  }
  function rosterPlan() {
    const all = pays(), runs = payRuns(all), names = [...new Set(runs.filter(r => r.two).slice(0, 6).flatMap(r => r.xs.map(x => x.p.payee)))], last = runs.find(r => r.two);
    const siteOf = nm => { const x = last && last.xs.find(x => x.p.payee === nm) || all.find(x => x.p.payee === nm && x.p.site); return x ? x.p.site : ''; };
    const old = payCfg().roster;
    return parseRoster($('#ri_rows').value).map(r => {
      const was = old.find(o => normName(o.name) === normName(r.name)) || {}; const alias = was.alias || matchName(r.name, names);
      const out = Object.assign({ freq: '2w', active: true }, was, { id: was.id || uid(), site: was.site || siteOf(alias) }, r, { alias: alias && alias !== r.name ? alias : (was.alias || '') });
      if (SAL.has(was)) { const cur = salNow(was); out.hist = was.hist.slice(); if (Math.abs(cur.usd - r.usd) > 0.5 || Math.abs(cur.housing - r.housing) > 0.5) out.hist.push({ id: uid(), date: todayISO(), kind: r.usd + r.housing > cur.usd + cur.housing ? 'raise' : 'change', usd: r.usd, housing: r.housing, note: 'Roster import' }); }
      return out;
    });
  }
  function rosterImportSum() {
    const el = $('#riSum'); if (!el) return; const rs = rosterPlan(), rate = rateOf(), tot = rs.reduce((s, r) => s + perPay(r, rate), 0), unmatched = rs.filter(r => !r.alias && !pays().some(x => x.p.payee === r.name));
    el.innerHTML = rs.length ? '<b>' + rs.length + ' people</b> · every 2 weeks AED ' + money(tot) + ' · per year $' + money0(rs.reduce((s, r) => s + annUSD(r), 0)) + (unmatched.length ? '<br>Not found in past payrolls (new, or written differently): ' + unmatched.map(r => esc(r.name)).join(', ') + '.' : '') : '';
  }
  async function rosterImportSave() {
    const rs = rosterPlan(); if (!rs.length) return;
    if (!(await needVault())) return;
    snapshot(); await setPayCfg({ roster: payCfg().roster.filter(r => r.freq === 'mo').concat(rs) });
    closeSheet(); render(); toast(rs.length + ' people in the roster', true);
  }
  const ROSTER_COLS = [['name', 'Name'], ['site', 'Project'], ['sponsor', 'Sponsor'], ['start', 'Start'], ['freq', 'Paid'], ['usd', 'Yearly salary $'], ['housing', 'Housing $']];
  function rosterRowHtml(r) {
    if (SAL.has(r)) { const c = salNow(r); r = Object.assign({}, r, { usd: c.usd, housing: c.housing }); } // today's salary from the history
    return '<tr data-rid="' + (r.id || uid()) + '"' + (r.active === false ? ' class="off"' : '') + '><td><input type="checkbox" class="r-on"' + (r.active === false ? '' : ' checked') + ' aria-label="On payroll"></td>' +
      ROSTER_COLS.map(([k, l]) => '<td>' + (k === 'freq' ? '<select class="ctl r-freq" aria-label="' + l + '"><option value="2w"' + (r.freq !== 'mo' ? ' selected' : '') + '>Every 2 weeks</option><option value="mo"' + (r.freq === 'mo' ? ' selected' : '') + '>Month-end</option></select>' : '<input class="ctl r-' + k + ((k === 'usd' || k === 'housing') ? ' r' : '') + '" value="' + esc(k === 'usd' || k === 'housing' ? (r[k] ? money(r[k]) : '') : r[k] || '') + '"' + (k === 'site' ? ' list="pfSites"' : '') + ' aria-label="' + l + '">') + '</td>').join('') +
      '<td class="r-pay r"></td><td><button type="button" class="iconbtn" data-rrm="1" aria-label="Remove person" title="Remove person">' + I.x + '</button></td></tr>';
  }
  function openRoster() {
    const cfg = payCfg();
    $('#sheet').innerHTML = '<div class="sheet wide" role="dialog" aria-modal="true" aria-labelledby="roTitle"><div class="sheet-head"><h2 id="roTitle">Roster</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body bform">' +
      '<datalist id="pfSites">' + siteList().map(s => '<option value="' + esc(s) + '">').join('') + '</datalist>' +
      '<p class="hint">Salaries are yearly in US dollars, like your sheet. For someone paid a fixed amount in dirhams, type it like <b>4000 AED/mo</b>. A salary or housing change goes into the person’s salary history: you’ll be asked from which date. Untick someone who has left.</p><div id="roConf"></div>' +
      '<div class="pscroll"><table class="btable"><thead><tr><th></th>' + ROSTER_COLS.map(([k, l]) => '<th' + (k === 'usd' || k === 'housing' ? ' class="r"' : '') + '>' + l + '</th>').join('') + '<th class="r">Each pay AED</th><th></th></tr></thead><tbody id="roRows">' + rosterList(cfg).map(rosterRowHtml).join('') + '</tbody></table></div>' +
      '<div class="pform-acts"><button type="button" class="chipbtn" data-radd="1">' + I.plus + 'Add person</button><span class="spacer"></span><label class="hint">Dirhams per dollar <input class="ctl rate" id="ro_rate" value="' + (cfg.rate || 3.67) + '" inputmode="decimal"></label></div>' +
      '<div class="pform-acts"><button type="button" class="chipbtn solid" data-rsave="1">Save roster</button><button type="button" class="chipbtn" data-close="1">Cancel</button><span class="spacer"></span><b id="roSum"></b></div></div></div>';
    $('#sheet').hidden = false; rosterSum();
  }
  function rosterRead() {
    const rate = toNum($('#ro_rate').value) || 3.67;
    return [...document.querySelectorAll('#roRows tr')].map(tr => { const g = k => $('.r-' + k, tr).value.trim(); return { id: tr.dataset.rid, active: $('.r-on', tr).checked, name: g('name'), site: g('site'), sponsor: g('sponsor'), start: g('start'), freq: $('.r-freq', tr).value, usd: usdIn(g('usd'), rate), housing: usdIn(g('housing'), rate) }; });
  }
  function rosterSum() {
    const el = $('#roSum'); if (!el) return; const rate = toNum($('#ro_rate').value) || 3.67, rs = rosterRead();
    document.querySelectorAll('#roRows tr').forEach((tr, i) => { $('.r-pay', tr).textContent = rs[i].usd ? money(perPay(rs[i], rate)) : ''; tr.classList.toggle('off', !rs[i].active); });
    const on = rs.filter(r => r.active && r.name), two = on.filter(r => r.freq !== 'mo');
    el.textContent = two.length + ' every 2 weeks: AED ' + money(two.reduce((s, r) => s + perPay(r, rate), 0)) + ' · per year $' + money0(on.reduce((s, r) => s + annUSD(r), 0));
  }
  /* ---- A person's salary story: pay now, raises, the history (editable) and what they were paid ---- */
  const stDate = d => d ? payDate(d) : 'Before records';
  const pctTxt = v => v == null ? '' : (v >= 0 ? '+' : '') + (v * 100).toFixed(1) + '%';
  function storyChart(r) {
    const hs = SAL.sorted(r.hist).filter(e => e.date), today = todayISO();
    if (hs.length < 2 && !(hs.length === 1 && SAL.sorted(r.hist).length > 1)) return '';
    const x0 = hs[0].date, last = hs[hs.length - 1].date, x1 = SAL.addDays(last > today ? last : today, 30);
    const W = 1000, H = 170, L = 56, R = 12, T = 12, B = 26, span = SAL.days(x0, x1);
    const steps = []; // [from, to, salary, housing]
    const edges = [x0].concat(hs.map(e => SAL.from(e)).filter(d => d > x0)).concat([x1]).filter((d, i, a) => a.indexOf(d) === i).sort();
    for (let i = 0; i < edges.length - 1; i++) { const a = SAL.at(r, edges[i]); steps.push([edges[i], edges[i + 1], a.usd, a.housing]); }
    const top = Math.max(1, ...steps.map(s => s[2] + s[3])) * 1.12, X = d => L + (W - L - R) * (SAL.days(x0, d) - 1) / span, Y = v => T + (H - T - B) * (1 - v / top);
    const k = v => v >= 1e3 ? '$' + Math.round(v / 1e3) + 'k' : '$' + Math.round(v);
    let g = '<div class="stviz"><svg class="fcsvg stchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Salary and housing over time">';
    for (let i = 0; i <= 3; i++) { const v = top / 1.12 * i / 3; g += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + k(v) + '</text>'; }
    steps.forEach(([a, b, u, h]) => { const xa = X(a), xb = X(b); if (u > 0) g += '<rect class="s-pay" x="' + xa + '" y="' + Y(u) + '" width="' + Math.max(0, xb - xa) + '" height="' + (Y(0) - Y(u)) + '"/>'; if (h > 0) g += '<rect class="s-mo" x="' + xa + '" y="' + Y(u + h) + '" width="' + Math.max(0, xb - xa) + '" height="' + (Y(u) - Y(u + h)) + '"/>'; });
    hs.forEach(e => { const xe = X(SAL.from(e)); g += '<line class="base" x1="' + xe + '" x2="' + xe + '" y1="' + T + '" y2="' + Y(0) + '" stroke-dasharray="2 3"/>'; });
    const yrs = []; for (let y = +x0.slice(0, 4) + 1; y <= +x1.slice(0, 4); y++) yrs.push(y);
    const every = Math.ceil(yrs.length / 10) || 1;
    yrs.forEach((y, i) => { if (i % every) return; const xe = X(y + '-01-01'); g += '<text class="ax" x="' + xe + '" y="' + (H - 8) + '" text-anchor="middle">' + y + '</text>'; });
    if (today >= x0) g += '<line class="today" x1="' + X(today) + '" x2="' + X(today) + '" y1="' + T + '" y2="' + Y(0) + '"/>';
    return g + '<line class="base" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/></svg><div class="fclegend"><span><i class="s-pay"></i>Salary</span><span><i class="s-mo"></i>Housing</span><span class="psub">dashed: a change · solid: today</span></div></div>';
  }
  function storyRowHtml(e) {
    return '<tr data-hid="' + esc(e.id || uid()) + '"><td></td><td><input class="ctl h-date" type="date" value="' + esc(e.date || '') + '" aria-label="From"></td>' +
      '<td><select class="ctl h-kind" aria-label="What">' + SAL.KINDS.map(([k, l]) => '<option value="' + k + '"' + (e.kind === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></td>' +
      '<td><input class="ctl h-usd r" value="' + (e.kind === 'left' ? '' : e.usd ? money(e.usd) : '') + '" inputmode="decimal" aria-label="Yearly salary $"></td>' +
      '<td><input class="ctl h-housing r" value="' + (e.kind === 'left' ? '' : e.housing ? money(e.housing) : '') + '" inputmode="decimal" aria-label="Housing $"></td>' +
      '<td class="r h-tot"></td><td class="r h-pct"></td><td><input class="ctl h-note" value="' + esc(e.note || '') + '" aria-label="Note"></td>' +
      '<td><button type="button" class="iconbtn" data-hrm="1" aria-label="Remove line" title="Remove line">' + I.x + '</button></td></tr>';
  }
  function openStory(id) {
    const cfg = payCfg(), r = cfg.roster.find(x => x.id === id); if (!r) return;
    ui.story = { id, sure: false };
    const rate = cfg.rate || 3.67, today = todayISO(), now = salNow(r), tot = now.usd + now.housing, hs = SAL.sorted(r.hist), st = SAL.story(r);
    const started = (hs.find(e => e.kind === 'start' && e.date) || {}).date || sheetDate(r.start) || '', left = hs.find(e => e.kind === 'left');
    const lr = SAL.lastRaise(r, today), next = hs.filter(e => SAL.from(e) > today)[0];
    const per = r.freq === 'mo' ? 12 : 26;
    const pays_ = pays().filter(x => isRosterMe(r, x.p.payee)).sort((a, b) => (b.p.date || '').localeCompare(a.p.date || '')).slice(0, 12);
    const rows = hs.length ? hs : [{ id: uid(), date: started, kind: 'start', usd: Number(r.usd) || 0, housing: Number(r.housing) || 0, note: '' }];
    $('#sheet').innerHTML = '<div class="sheet wide" role="dialog" aria-modal="true" aria-labelledby="stTitle"><div class="sheet-head"><h2 id="stTitle">' + esc(r.name) + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body bform">' +
      '<p class="psub stsub">' + [r.site, r.sponsor, r.freq === 'mo' ? 'paid month-end' : 'paid every 2 weeks', started ? 'started ' + payDate(started) + ' · ' + SAL.span(started, left ? left.date : today) + (left ? ' (left ' + payDate(left.date) + ')' : '') : ''].filter(Boolean).map(esc).join(' · ') + '</p>' +
      (now.on ? '<div class="stnow"><div class="pcard stpaycard"><table class="stpay"><thead><tr><th>Pay now</th><th class="r">USD</th><th class="r">AED</th></tr></thead><tbody>' +
        '<tr><th>Per year</th><td class="r">' + money0(tot) + '</td><td class="r">' + money0(tot * rate) + '</td></tr>' +
        (r.freq === 'mo' ? '' : '<tr><th>Per month</th><td class="r">' + money(tot / 12) + '</td><td class="r">' + money(tot * rate / 12) + '</td></tr>') +
        '<tr class="payday"><th>' + (r.freq === 'mo' ? 'Each month-end' : 'Every 2 weeks') + '</th><td class="r">' + money(tot / per) + '</td><td class="r">' + money(tot * rate / per) + '</td></tr></tbody></table>' +
        '<em>' + (now.housing ? 'Salary $' + money0(now.usd) + ' + housing $' + money0(now.housing) + ' a year' : 'No housing') + ' · AED at ' + rate + '</em></div>' +
        '<div class="pcard"><small>Last raise</small>' + (lr ? '<b>' + pctTxt(lr.pct) + '</b><span>' + esc(payDate(lr.e.date)) + '</span><em>' + esc(SAL.span(lr.e.date, today) || 'today') + ' ago</em>' : '<b>None yet</b><span>' + (hs.length ? '' : 'add their history below') + '</span><em>' + (started ? 'same pay for ' + esc(SAL.span(started, today)) : '') + '</em>') + '</div></div>'
        : '<p class="hint pcenter">' + (left ? 'Left on ' + esc(payDate(left.date)) + ': not being paid.' : 'Not started yet.') + '</p>') +
      (next ? '<p class="stnext">Coming up: <b>' + esc(SAL.KIND_NAME[next.kind]) + ' ' + esc(next.kind === 'left' ? 'after ' + payDate(next.date) : 'on ' + payDate(next.date)) + '</b>' + (next.kind === 'left' ? '' : ' → $' + money0((Number(next.usd) || 0) + (Number(next.housing) || 0)) + ' a year') + '</p>' : '') +
      storyChart(r) +
      '<h3 class="sth">Salary history</h3><p class="hint">' + (hs.length ? 'Each line counts from its date until the next one. A date in the middle of a pay period is split by days in that payroll. “Left” is the last day worked.' : 'No history yet. Set the first line to their <b>start date and starting salary</b>, then add a line for each raise. Leave the date empty if you don’t know when it started.') + ' Amounts are yearly US dollars.</p>' +
      '<div class="pscroll"><table class="btable sttable"><thead><tr><th></th><th>From</th><th>What</th><th class="r">Salary $</th><th class="r">Housing $</th><th class="r">Total $</th><th class="r">Change</th><th>Note</th><th></th></tr></thead><tbody id="stRows">' + rows.map(storyRowHtml).join('') + '</tbody></table></div>' +
      '<div class="pform-acts"><button type="button" class="chipbtn" data-hadd="1">' + I.plus + 'Add line</button><span class="spacer"></span><button type="button" class="chipbtn solid" data-hsave="1">Save history</button><button type="button" class="chipbtn" data-close="1">Close</button></div><p class="hint" id="stMsg"></p>' +
      '<h3 class="sth">Recent payments</h3>' + (pays_.length ? '<div class="stpays">' + pays_.map(x => '<span>' + esc(payDate(x.p.date) || 'Pending') + ' · ' + esc(x.p.what || '') + ' · <b>' + money(x.p.amount) + '</b></span>').join('') + '</div>' : '<p class="psub">No payments to ' + esc(r.name) + ' yet.</p>') +
      '</div></div>';
    $('#sheet').hidden = false; storyCalc();
  }
  function storyRead() {
    return [...document.querySelectorAll('#stRows tr')].map(tr => { const kind = $('.h-kind', tr).value; return { id: tr.dataset.hid, date: $('.h-date', tr).value, kind, usd: kind === 'left' ? 0 : toNum($('.h-usd', tr).value) || 0, housing: kind === 'left' ? 0 : toNum($('.h-housing', tr).value) || 0, note: $('.h-note', tr).value.trim() }; });
  }
  function storyCalc() { // totals and the change from the line before, as you type
    const rs = storyRead(), st = SAL.story({ hist: rs }), byId = new Map(st.map(x => [x.e.id, x]));
    document.querySelectorAll('#stRows tr').forEach(tr => { const x = byId.get(tr.dataset.hid), left = $('.h-kind', tr).value === 'left';
      $('.h-usd', tr).disabled = left; $('.h-housing', tr).disabled = left;
      $('.h-tot', tr).textContent = left ? '' : x ? money0(x.total) : ''; const pc = $('.h-pct', tr); pc.textContent = x && x.pct != null ? pctTxt(x.pct) : ''; pc.className = 'r h-pct' + (x && x.pct > 0.0001 ? ' up' : x && x.pct < -0.0001 ? ' down' : ''); });
    if (ui.story) ui.story.sure = false;
  }
  async function storySave() {
    const cfg = payCfg(), r = cfg.roster.find(x => x.id === (ui.story && ui.story.id)), msg = $('#stMsg'); if (!r) return;
    const rows = storyRead().filter(e => e.date || e.usd || e.housing || e.kind === 'left' || e.note);
    if (rows.some(e => e.kind !== 'left' && !(e.usd > 0))) { msg.textContent = 'Every line needs a yearly salary (except “Left”).'; return; }
    if (rows.filter(e => !e.date).length > 1) { msg.textContent = 'Only one line can be without a date (the earliest).'; return; }
    if (rows.some(e => e.kind === 'left' && !e.date)) { msg.textContent = 'A “Left” line needs the last day worked.'; return; }
    const next = Object.assign({}, r, { hist: rows }), a = salNow(r), b = SAL.at(next, todayISO());
    if (Math.abs((a.usd + a.housing) - (b.usd + b.housing)) > 0.5 && !(ui.story && ui.story.sure)) {
      ui.story.sure = true; msg.innerHTML = '<b class="badtxt">This changes today’s pay from $' + money0(a.usd + a.housing) + ' to $' + money0(b.usd + b.housing) + ' a year' + (b.on ? '' : ' (not being paid)') + '.</b> Click Save history again if that’s right. If not, check the lines (a raise missing?) first.'; return;
    }
    if (!(await needVault())) return;
    snapshot();
    await setPayCfg({ roster: cfg.roster.map(x => x.id !== r.id ? x : Object.assign({}, x, { hist: rows, usd: rows.length ? b.usd : x.usd, housing: rows.length ? b.housing : x.housing })) });
    renderMain(); openStory(r.id); toast('Salary history saved', true);
  }
  // Who's salary or housing is different from today's: these go into their history from a date you pick
  function rosterChanges(rs) {
    const old = new Map(payCfg().roster.map(r => [r.id, r]));
    return rs.map(r => { const o = old.get(r.id); if (!o) return null; const c = salNow(o); return Math.abs(c.usd - r.usd) > 0.5 || Math.abs(c.housing - r.housing) > 0.5 ? { r, o, c } : null; }).filter(Boolean);
  }
  async function rosterSave(step) {
    const rate = toNum($('#ro_rate').value) || 3.67, rs = rosterRead().filter(r => r.name), ch = rosterChanges(rs), box = $('#roConf');
    if (ch.length && step !== 'go') { // first ask from when the new amounts count
      box.innerHTML = '<div class="roconf"><b>Salary changes go into history.</b> From which day does each count? A day in the middle of a pay period is split by days in that payroll.' +
        '<table class="btable"><tbody>' + ch.map(x => '<tr data-cid="' + esc(x.r.id) + '"><td><b>' + esc(x.r.name) + '</b></td><td class="psub">$' + money0(x.c.usd + x.c.housing) + ' → $' + money0(x.r.usd + x.r.housing) + '</td>' +
          '<td><select class="ctl c-kind" aria-label="Kind"><option value="raise"' + (x.r.usd + x.r.housing > x.c.usd + x.c.housing ? ' selected' : '') + '>Raise</option><option value="change"' + (x.r.usd + x.r.housing > x.c.usd + x.c.housing ? '' : ' selected') + '>Change</option></select></td>' +
          '<td><input class="ctl c-date" type="date" value="' + todayISO() + '" aria-label="From"></td><td><input class="ctl c-note" placeholder="note (optional)" aria-label="Note"></td></tr>').join('') + '</tbody></table>' +
        '<div class="pform-acts"><button type="button" class="chipbtn solid" data-rsave="go">Save with these dates</button></div></div>';
      box.scrollIntoView({ block: 'nearest' }); return;
    }
    const when = new Map([...document.querySelectorAll('#roConf tr[data-cid]')].map(tr => [tr.dataset.cid, { date: $('.c-date', tr).value || todayISO(), kind: $('.c-kind', tr).value, note: $('.c-note', tr).value.trim() }]));
    const old = new Map(payCfg().roster.map(r => [r.id, r]));
    const out = rs.map(r => {
      const o = old.get(r.id), keep = Object.assign({}, o || {}, r); // anything not in the editor (history, old payroll name) stays
      const x = ch.find(c => c.r.id === r.id);
      if (x) {
        const w = when.get(r.id) || { date: todayISO(), kind: 'change', note: '' }, h = SAL.has(o) ? o.hist.slice() : [];
        if (!h.length && x.c.usd + x.c.housing > 0) h.push({ id: uid(), date: sheetDate(o.start) && sheetDate(o.start) < w.date ? sheetDate(o.start) : '', kind: 'start', usd: x.c.usd, housing: x.c.housing, note: '' });
        h.push({ id: uid(), date: w.date, kind: w.kind, usd: r.usd, housing: r.housing, note: w.note });
        keep.hist = h; const now = SAL.at(keep, todayISO()); keep.usd = now.usd; keep.housing = now.housing; // a future date keeps today's pay until then
      } else if (!o && r.usd && sheetDate(r.start)) keep.hist = [{ id: uid(), date: sheetDate(r.start), kind: 'start', usd: r.usd, housing: r.housing, note: '' }]; // someone new: their start line
      else if (o && SAL.has(o)) { keep.usd = o.usd; keep.housing = o.housing; }
      return keep;
    });
    if (!(await needVault())) return;
    snapshot(); await setPayCfg({ roster: out, rate }); closeSheet(); render(); toast(ch.length ? 'Roster saved · ' + ch.length + ' salary change' + (ch.length === 1 ? '' : 's') + ' added to history' : 'Roster saved', true);
  }

  /* ---- Forecast: payroll from the roster, month-end staff, repeating payments, Pending items ---- */
  const EVERY = [['2w', 'Every 2 weeks'], ['mo', 'Monthly'], ['q', 'Every 3 months'], ['6m', 'Every 6 months'], ['y', 'Yearly'], ['once', 'Once']];
  const EVERY_NAME = Object.fromEntries(EVERY);
  const stepDate = (d, every) => every === '2w' ? D.addDays(d, 14) : D.addMonths(d, { mo: 1, q: 3, '6m': 6, y: 12 }[every] || 1);
  function forecastEvents(all, months) {
    const cfg = payCfg(), rate = cfg.rate || 3.67, T = payrollTotals(cfg), today = D.startOfDay(new Date()), endD = D.addMonths(today, months), runs = payRuns(all), ev = [];
    const add = (d, label, amt, kind) => { if (d >= today && d <= endD) ev.push({ d, label, amt, kind }); };
    // already set up and not paid yet (Pending), including Pending and Due rows from the sheet
    all.filter(x => !isPaid(x.p)).forEach(x => { const d = x.p.date ? D.fromISO(x.p.date) : today; add(d < today ? today : d, (x.p.payee || x.p.what || 'Payment') + (x.p.run ? ' (payroll ' + x.p.run + ')' : ''), (x.p.dir === 'in' ? 1 : -1) * x.p.amount, x.p.run ? 'pay' : 'other'); });
    // 2-week payroll: from the roster (new people at full pay), or the last payroll if there's no roster
    // (from the roster each period's pay follows the salary history, so a raise shows up from its date)
    const nx = nextPayroll(all), last = runs.find(r => r.two), lastAmt = last ? payTotal(last.xs) : 0;
    if (nx && (cfg.roster.length || lastAmt)) for (let d = D.fromISO(nx.date), k = 0; d <= endD; d = D.addDays(d, 14), k++) { const amt = cfg.roster.length ? rosterRunTotal(cfg, D.addDays(nx.start, 14 * k), D.addDays(nx.end, 14 * k), '2w') : lastAmt; if (amt && !runs.some(r => r.date && Math.abs(D.diffDays(D.fromISO(r.date), d)) <= 5)) add(d, 'Payroll (every 2 weeks)', -amt, 'pay'); }
    // month-end staff
    if (T.mo.length) for (let m = 0; m <= months; m++) { const d1 = D.addMonths(new Date(today.getFullYear(), today.getMonth(), 1), m), d = lastOfMonth(d1), amt = rosterRunTotal(cfg, d1, d, 'mo'); if (amt && !runs.some(r => r.name === monthEndName(d))) add(d, 'Month-end pay (' + T.mo.length + ')', -amt, 'mo'); }
    // repeating payments and money coming in
    cfg.recurring.forEach(r => { if (!r.next || !(r.amount > 0)) return; let d = D.fromISO(r.next); const until = r.until ? D.fromISO(r.until) : null; const amt = d => r.from && r.amount2 > 0 && D.toISO(d) >= r.from ? r.amount2 : r.amount; /* new amount from the change date on */ for (let n = 0; n < 400 && d <= endD && (!until || d <= until); n++) { add(d, r.name, (r.dir === 'in' ? 1 : -1) * amt(d), r.dir === 'in' ? 'in' : 'other'); if (r.every === 'once') break; d = stepDate(d, r.every); } });
    return ev.sort((a, b) => a.d - b.d);
  }
  function fcRegular() {
    const n = findRecurring().length;
    return n ? '<div class="pnext"><div><b>' + n + ' payment' + (n === 1 ? '' : 's') + ' in your history look' + (n === 1 ? 's' : '') + ' regular</b><span class="psub">Add them to the forecast, or dismiss them so they’re not suggested again</span></div><button type="button" class="chipbtn solid" data-recfind="1">Review</button></div>' : '';
  }
  // Dashboard: money out (by kind) and in per month, then the month-end balance: two charts, one scale each
  function fcCharts(rows, bal, rate) {
    if (!rows.length) return '';
    const W = 720, H = 220, L = 64, R = 12, T = 12, B = 28, cw = (W - L - R) / rows.length, bw = Math.min(26, cw * 0.32);
    const nice = v => { if (v <= 0) return 1; const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; };
    const k = v => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.abs(v) >= 1e3 ? Math.round(v / 1e3) + 'k' : String(Math.round(v));
    const mon = r => D.MON_SHORT[r.ms.getMonth()] + (r.ms.getMonth() === 0 ? ' ’' + String(r.ms.getFullYear()).slice(2) : '');
    const tip = r => esc(monthName(r.ms)) + '|Payroll ' + money0(-r.pay) + '|Month-end ' + money0(-r.mo) + '|Other ' + money0(-r.other) + '|Money in ' + money0(r.inn) + '|Net ' + money0(r.net) + (bal == null ? '' : '|Balance ' + money0(r.end) + ' ($' + money0(r.end / rate) + ')');
    // chart 1: stacked money out next to money in
    const top = nice(Math.max(1, ...rows.map(r => Math.max(-(r.pay + r.mo + r.other), r.inn)))), y = v => T + (H - T - B) * (1 - v / top);
    let a = '<svg class="fcsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Money out and in by month">';
    for (let i = 0; i <= 4; i++) { const v = top * i / 4; a += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + k(v) + '</text>'; }
    rows.forEach((r, i) => {
      const cx = L + cw * i + cw / 2, x1 = cx - bw - 1, x2 = cx + 1; let base = 0;
      [['pay', -r.pay], ['mo', -r.mo], ['other', -r.other]].forEach(([c, v], j, arr) => { if (v <= 0) return; const h = y(base) - y(base + v), last = arr.slice(j + 1).every(([, w]) => w <= 0); a += '<path class="s-' + c + '" d="' + barPath(x1, y(base + v) + (base ? 1 : 0), bw, Math.max(0, h - (base ? 1 : 0)), last) + '"/>'; base += v; });
      if (r.inn > 0) a += '<path class="s-in" d="' + barPath(x2, y(r.inn), bw, y(0) - y(r.inn), true) + '"/>';
      a += (rows.length <= 12 || i % 2 === 0 ? '<text class="ax" x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' + mon(r) + '</text>' : '') + '<rect class="fchit" x="' + (L + cw * i) + '" y="' + T + '" width="' + cw + '" height="' + (H - T - B) + '" data-tip="' + tip(r) + '"/>';
    });
    a += '<line class="base" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0) + '" y2="' + y(0) + '"/></svg>';
    const legend = '<div class="fclegend"><span><i class="s-pay"></i>Payroll</span><span><i class="s-mo"></i>Month-end</span><span><i class="s-other"></i>Other payments</span><span><i class="s-in"></i>Money in</span></div>';
    let h = '<div class="fcdash"><div class="fccard"><h4>Money out and in, by month (AED)</h4>' + legend + a + '</div>';
    // chart 2: balance at month end
    if (bal != null) {
      const vals = rows.map(r => r.end).concat([bal]), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), st = nice((hi - lo) / 4 || 1), y0 = Math.floor(lo / st) * st, y1 = Math.ceil(hi / st) * st, yy = v => T + (H - T - B) * (1 - (v - y0) / (y1 - y0 || 1));
      let b = '<svg class="fcsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Bank balance at the end of each month">';
      for (let v = y0; v <= y1 + 1e-6; v += st) b += '<line class="' + (Math.abs(v) < 1e-6 ? 'base' : 'grid') + '" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy(v) + '" y2="' + yy(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (yy(v) + 4) + '" text-anchor="end">' + k(v) + '</text>';
      const pts = rows.map((r, i) => [L + cw * i + cw / 2, yy(r.end)]);
      b += '<polyline class="bal" points="' + pts.map(q => q.join(',')).join(' ') + '"/>' + pts.map((q, i) => '<circle class="balpt" cx="' + q[0] + '" cy="' + q[1] + '" r="4"/>').join('');
      rows.forEach((r, i) => { b += (rows.length <= 12 || i % 2 === 0 ? '<text class="ax" x="' + pts[i][0] + '" y="' + (H - 8) + '" text-anchor="middle">' + mon(r) + '</text>' : '') + '<rect class="fchit" x="' + (L + cw * i) + '" y="' + T + '" width="' + cw + '" height="' + (H - T - B) + '" data-tip="' + tip(r) + '"/>'; });
      const last = rows[rows.length - 1]; b += '<text class="lbl" x="' + (pts[pts.length - 1][0] - 6) + '" y="' + (pts[pts.length - 1][1] - 10) + '" text-anchor="end">' + k(last.end) + '</text></svg>';
      h += '<div class="fccard"><h4>Bank balance at the end of each month (AED)</h4>' + b + '</div>';
    }
    return h + '<div class="fctip" hidden></div></div>';
  }
  // A bar with rounded top corners (only the top segment of a stack is rounded)
  function barPath(x, y, w, h, round) { if (h <= 0) return ''; const r = round ? Math.min(4, w / 2, h) : 0; return 'M' + x + ',' + (y + h) + 'V' + (y + r) + (r ? 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y : '') + 'H' + (x + w - r) + (r ? 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) : '') + 'V' + (y + h) + 'Z'; }

  /* ---- Spending: where the money went (paid payments), by category or by project ---- */
  const CATS = ['Payroll', 'Rent & housing', 'Insurance', 'Expense reports', 'Visas', 'Bonuses', 'Bank fees', 'Other'];
  // Your own categories (paycfg.payCats) sit before Other
  const payCats = () => CATS.slice(0, -1).concat((payCfg().payCats || []).filter(c => !CATS.includes(c))).concat(['Other']);
  function catOf(p, rosterSet) {
    if (p.cat && payCats().includes(p.cat)) return p.cat;
    const t = ((p.payee || '') + ' ' + (p.what || '')).toLowerCase();
    if (isFeePay(p)) return 'Bank fees';
    if (/\bbonus/.test(t)) return 'Bonuses';
    if (p.run || rosterSet.has(normName(p.payee))) return 'Payroll';
    if (/\brent\b|lease|housing/.test(t)) return 'Rent & housing';
    if (/insurance|premium/.test(t)) return 'Insurance';
    if (/\bvisa/.test(t)) return 'Visas';
    if (/report id|expense|petty cash/.test(t)) return 'Expense reports';
    return 'Other';
  }
  function renderSpending(all) {
    const cfg = payCfg(), rate = cfg.rate || 3.67, by = ui.spendBy || 'cat', per = ui.spendPer || '12', today = new Date();
    const start = per === 'all' ? '' : per === 'ytd' ? today.getFullYear() + '-01-01' : D.toISO(new Date(today.getFullYear(), today.getMonth() - (+per - 1), 1));
    const rosterSet = new Set(cfg.roster.flatMap(r => [normName(payName(r)), normName(r.name)]));
    const paid = all.filter(x => isPaid(x.p) && x.p.date && x.p.date >= start && x.p.date <= todayISO() && !(x.p.failed && !x.p.redone) && !x.p.twice);
    const out = paid.filter(x => x.p.dir !== 'in'), inn = paid.filter(x => x.p.dir === 'in');
    if (!out.length) return empty('Nothing paid in this period', 'Paid payments show up here, by category and by month.') + spendControls(by, per);
    // groups: categories in a fixed order, or projects (largest 7, the rest as Other)
    const keyOf = x => by === 'cat' ? catOf(x.p, rosterSet) : (x.p.site || '(no project)');
    let keys; if (by === 'cat') keys = payCats().filter(c => out.some(x => keyOf(x) === c));
    else { const tot = {}; out.forEach(x => { tot[keyOf(x)] = (tot[keyOf(x)] || 0) + x.p.amount; }); const ks = Object.keys(tot).sort((a, b) => tot[b] - tot[a]); keys = ks.length > 8 ? ks.slice(0, 7).concat(['Other']) : ks; }
    const grp = x => keys.includes(keyOf(x)) ? keyOf(x) : 'Other';
    const months = [...new Set(out.map(x => x.p.date.slice(0, 7)))].sort(), first = months[0], mlist = [];
    for (let d = D.fromISO(first + '-01'); D.toISO(d).slice(0, 7) <= todayISO().slice(0, 7); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) mlist.push(D.toISO(d).slice(0, 7));
    const cell = {}; out.forEach(x => { const k = grp(x) + '|' + x.p.date.slice(0, 7); cell[k] = (cell[k] || 0) + x.p.amount; });
    const tot = k => mlist.reduce((s, m) => s + (cell[k + '|' + m] || 0), 0), totOut = out.reduce((s, x) => s + x.p.amount, 0), totIn = inn.reduce((s, x) => s + x.p.amount, 0);
    const slot = k => 's' + ((by === 'cat' ? payCats().indexOf(k) : keys.indexOf(k)) % 8 + 1);
    const ranked = keys.slice().sort((a, b) => tot(b) - tot(a));
    let h = spendControls(by, per);
    h += '<div class="pcards">' + '<div class="pcard"><small>Paid out</small>' + usdAed(totOut, rate, true) + '<em>' + out.length + ' payments · ' + mlist.length + ' month' + (mlist.length === 1 ? '' : 's') + '</em></div>' +
      ranked.slice(0, 2).map(k => '<div class="pcard"><small>' + esc(k) + '</small>' + usdAed(tot(k), rate, true) + '<em>' + Math.round(tot(k) / totOut * 100) + '% of money out · ' + money0(tot(k) / mlist.length) + ' a month</em></div>').join('') + '</div>';
    // chart: money out per month, stacked by group
    const W = 900, H = 240, L = 64, R = 12, T = 12, B = 28, cw = (W - L - R) / mlist.length, bw = Math.min(34, cw * 0.6);
    const nice = v => { const e = Math.pow(10, Math.floor(Math.log10(v || 1))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; };
    const kf = v => v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : String(Math.round(v));
    const top = nice(Math.max(1, ...mlist.map(m => keys.reduce((s, k) => s + (cell[k + '|' + m] || 0), 0)))), y = v => T + (H - T - B) * (1 - v / top);
    let g = '<svg class="fcsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Money out by month">';
    for (let i = 0; i <= 4; i++) { const v = top * i / 4; g += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + kf(v) + '</text>'; }
    mlist.forEach((m, i) => {
      const x = L + cw * i + (cw - bw) / 2, d = D.fromISO(m + '-01'); let base = 0; const present = keys.filter(k => cell[k + '|' + m] > 0);
      present.forEach((k, j) => { const v = cell[k + '|' + m], hh = y(base) - y(base + v); g += '<path class="' + slot(k) + '" d="' + barPath(x, y(base + v) + (base ? 1 : 0), bw, Math.max(0, hh - (base ? 1 : 0)), j === present.length - 1) + '"/>'; base += v; });
      if (mlist.length <= 14 || i % 2 === 0) g += '<text class="ax" x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + D.MON_SHORT[d.getMonth()] + (d.getMonth() === 0 || i === 0 ? ' ’' + String(d.getFullYear()).slice(2) : '') + '</text>';
      g += '<rect class="fchit" x="' + (L + cw * i) + '" y="' + T + '" width="' + cw + '" height="' + (H - T - B) + '" data-tip="' + esc(monthName(d)) + '|' + ranked.filter(k => cell[k + '|' + m]).map(k => esc(k) + ' ' + money0(cell[k + '|' + m])).join('|') + '|Total ' + money0(base) + '"/>';
    });
    g += '<line class="base" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0) + '" y2="' + y(0) + '"/></svg>';
    const legend = '<div class="fclegend">' + keys.map(k => '<span><i class="' + slot(k) + '"></i>' + esc(k) + '</span>').join('') + '</div>';
    h += '<div class="fcdash spdash"><div class="fccard"><h4>Money out by month (AED)</h4>' + legend + g + '</div><div class="fctip" hidden></div></div>';
    // table: each group's total, share, monthly average; click to see its payments
    h += '<div class="pscroll"><table class="ptable spt"><thead><tr><th>' + (by === 'cat' ? 'Category' : 'Project') + '</th><th class="r">Total AED</th><th class="r">USD</th><th class="r">Share</th><th class="r">Per month</th><th class="r">Payments</th></tr></thead><tbody>' +
      ranked.map(k => { const xs = out.filter(x => grp(x) === k), open = ui.spendOpen === k; return '<tr data-spendopen="' + esc(k) + '" class="' + (open ? 'open' : '') + '"><td><i class="sw ' + slot(k) + '"></i><b>' + esc(k) + '</b></td><td class="r">' + money0(tot(k)) + '</td><td class="r">$' + money0(tot(k) / rate) + '</td><td class="r"><span class="spbar"><i class="' + slot(k) + '" style="width:' + Math.max(2, Math.round(tot(k) / totOut * 100)) + '%"></i></span>' + Math.round(tot(k) / totOut * 100) + '%</td><td class="r">' + money0(tot(k) / mlist.length) + '</td><td class="r">' + xs.length + '</td></tr>' +
        (open ? '<tr class="phist"><td colspan="6"><div class="plist">' + xs.sort((a, b) => b.p.date.localeCompare(a.p.date)).slice(0, 60).map(x => payRow(x, { why: true })).join('') + '</div>' + (xs.length > 60 ? '<p class="hint">Showing the latest 60 of ' + xs.length + '.</p>' : '') + '</td></tr>' : ''); }).join('') +
      '</tbody><tfoot><tr><td>Total paid out</td><td class="r">' + money0(totOut) + '</td><td class="r">$' + money0(totOut / rate) + '</td><td class="r">100%</td><td class="r">' + money0(totOut / mlist.length) + '</td><td class="r">' + out.length + '</td></tr>' +
      '<tr><td>Money in</td><td class="r in">+' + money0(totIn) + '</td><td class="r">$' + money0(totIn / rate) + '</td><td></td><td class="r">' + money0(totIn / mlist.length) + '</td><td class="r">' + inn.length + '</td></tr></tfoot></table></div>' +
      '<p class="hint pcenter">' + (by === 'cat' ? 'Categories are worked out from each payment (payroll, rent, insurance…). If one is wrong, open the payment and set its Category.' : 'Projects come from each payment’s Project.') + ' Click a row to see its payments. Payments that didn’t go through aren’t counted.</p>';
    return h;
  }
  function spendControls(by, per) {
    const opt = (id, cur, list) => '<select class="ctl" id="' + id + '">' + list.map(([k, l]) => '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
    return '<div class="pbal"><label>Group by</label>' + opt('spBy', by, [['cat', 'Category'], ['site', 'Project']]) + '<label>Period</label>' + opt('spPer', per, [['3', 'Last 3 months'], ['6', 'Last 6 months'], ['12', 'Last 12 months'], ['ytd', 'This year'], ['all', 'Everything']]) + '</div>';
  }

  function renderForecast(all) {
    const cfg = payCfg(), rate = cfg.rate || 3.67, months = ui.fcMonths || 12, ev = forecastEvents(all, months), today = D.startOfDay(new Date());
    const after = cfg.balance == null ? [] : all.filter(x => isPaid(x.p) && x.p.date && x.p.date > (cfg.balanceDate || todayISO())); // paid since the balance was entered
    const bal = cfg.balance == null ? null : Number(cfg.balance) + after.reduce((s, x) => s + netOf(x.p), 0);
    let h = '<div class="pbal"><label for="fcBal">Bank balance today (AED)</label><input class="ctl r" id="fcBal" inputmode="decimal" value="' + (cfg.balance == null ? '' : money(cfg.balance)) + '" placeholder="e.g. 218,713.45"><span class="hint">' + (cfg.balanceDate ? 'Entered ' + esc(payDate(cfg.balanceDate)) + (after.length ? ' · now about AED ' + money(bal) + ' after ' + after.length + ' payment' + (after.length === 1 ? '' : 's') + ' since' : '') : 'Type it from the bank or your sheet, then press Enter') + '</span><span class="spacer"></span><select class="ctl" id="fcMonths" aria-label="How far ahead">' + [3, 6, 12, 24].map(m => '<option value="' + m + '"' + (m === months ? ' selected' : '') + '>Next ' + m + ' months</option>').join('') + '</select></div>';
    // month by month
    const rows = []; let run = bal || 0;
    for (let m = 0; m < months; m++) {
      const ms = new Date(today.getFullYear(), today.getMonth() + m, 1), me = lastOfMonth(ms), es = ev.filter(e => e.d >= ms && e.d <= me);
      const sum = k => es.filter(e => e.kind === k).reduce((s, e) => s + e.amt, 0), net = es.reduce((s, e) => s + e.amt, 0); run += net;
      rows.push({ ms, pay: sum('pay'), mo: sum('mo'), other: sum('other'), inn: sum('in'), net, end: run });
    }
    h += fcRegular() + fcCharts(rows, bal, rate);
    h += '<div class="pscroll"><table class="ptable fc"><thead><tr><th>Month</th><th class="r">Payroll</th><th class="r">Month-end</th><th class="r">Other payments</th><th class="r">Money in</th><th class="r">Net</th><th class="r">' + (bal == null ? 'Running total' : 'Balance at month end') + '</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + esc(monthName(r.ms)) + '</td><td class="r">' + money0(-r.pay) + '</td><td class="r">' + money0(-r.mo) + '</td><td class="r">' + money0(-r.other) + '</td><td class="r in">' + money0(r.inn) + '</td><td class="r' + (r.net < 0 ? ' neg' : '') + '">' + money0(r.net) + '</td><td class="r' + (r.end < 0 ? ' neg' : '') + '"><b>' + money0(r.end) + '</b><span class="psub">$' + money0(r.end / rate) + '</span></td></tr>').join('') + '</tbody></table></div>' +
      '<p class="hint pcenter">Payroll uses the roster (new people at full 2-week pay). Payrolls and payments already in Pending are counted on their date instead.</p>';
    // repeating payments
    const rec = cfg.recurring.slice().sort((a, b) => (a.next || '').localeCompare(b.next || ''));
    h += '<div class="psec"><h3>Repeating payments <span class="n">' + rec.length + '</span></h3><span class="spacer"></span><button type="button" class="chipbtn" data-recfind="1">Find them in my history</button><button type="button" class="chipbtn" data-recedit="1">Edit</button></div>';
    h += rec.length ? '<div class="pscroll"><table class="ptable"><thead><tr><th>What</th><th>How often</th><th>Next</th><th class="r">AED</th></tr></thead><tbody>' + rec.map(r => '<tr><td>' + esc(r.name) + (r.until ? '<span class="psub">until ' + esc(payDate(r.until)) + '</span>' : '') + '</td><td>' + esc(EVERY_NAME[r.every] || '') + '</td><td>' + esc(payDate(r.next)) + '</td><td class="r' + (r.dir === 'in' ? ' in' : '') + '">' + (r.dir === 'in' ? '+' : '') + money(r.amount) + (r.from && r.amount2 ? '<span class="psub">' + money(r.amount2) + ' from ' + esc(payDate(r.from)) + '</span>' : '') + '</td></tr>').join('') + '</tbody></table></div>'
      : '<p class="hint pcenter">Add rents, allowances, insurance and money coming in. “Find them in my history” suggests the ones that repeat in your imported sheet.</p>';
    // the next 8 weeks, item by item
    const soon = ev.filter(e => e.d <= D.addDays(today, 56)); let b2 = bal || 0;
    h += '<div class="psec"><h3>Next 8 weeks</h3></div>' + (soon.length ? '<div class="plist">' + soon.map(e => { b2 += e.amt; return '<div class="prow fcrow"><span class="pdate">' + esc(payDate(D.toISO(e.d))) + '</span><span class="pmain"><span class="pwho">' + esc(e.label) + '</span></span><span class="pamt' + (e.amt > 0 ? ' in' : '') + '">' + (e.amt > 0 ? '+' : '') + money(e.amt) + '</span><span class="pamt psub' + (b2 < 0 ? ' neg' : '') + '">' + (bal == null ? '' : money(b2)) + '</span></div>'; }).join('') + '</div>' : '<p class="hint pcenter">Nothing coming up.</p>');
    return h;
  }
  function recRowHtml(r) {
    return '<tr data-rid="' + (r.id || uid()) + '"' + (r.src ? ' data-src="' + esc(r.src) + '"' : '') + '><td><input class="ctl c-name" value="' + esc(r.name || '') + '" placeholder="e.g. Quarterly rent" aria-label="What"></td>' +
      '<td><select class="ctl c-dir" aria-label="In or out"><option value="out"' + (r.dir !== 'in' ? ' selected' : '') + '>Out</option><option value="in"' + (r.dir === 'in' ? ' selected' : '') + '>In</option></select></td>' +
      '<td><input class="ctl c-amt r" value="' + (r.amount ? money(r.amount) : '') + '" inputmode="decimal" aria-label="Amount AED"></td>' +
      '<td><select class="ctl c-every" aria-label="How often">' + EVERY.map(([k, l]) => '<option value="' + k + '"' + ((r.every || 'mo') === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></td>' +
      '<td><input class="ctl c-next" type="date" value="' + esc(r.next || '') + '" aria-label="Next date"></td><td><input class="ctl c-until" type="date" value="' + esc(r.until || '') + '" aria-label="Until"></td>' +
      '<td><input class="ctl c-from" type="date" value="' + esc(r.from || '') + '" aria-label="New amount from"></td><td><input class="ctl c-amt2 r" value="' + (r.amount2 ? money(r.amount2) : '') + '" inputmode="decimal" aria-label="New amount"></td>' +
      '<td><button type="button" class="iconbtn" data-crm="1" aria-label="Remove" title="Remove">' + I.x + '</button></td></tr>';
  }
  function openRecurring(add) {
    const rs = payCfg().recurring.concat(add || []);
    $('#sheet').innerHTML = '<div class="sheet wide" role="dialog" aria-modal="true" aria-labelledby="reTitle"><div class="sheet-head"><h2 id="reTitle">Repeating payments</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body bform">' +
      '<p class="hint">Payroll comes from the roster, so don’t add it here. Add rents, allowances, insurance, fees, and money that comes in regularly. Leave Until empty if it keeps going. If the amount changes at a renewal, put the date in <b>Changes on</b> and the new amount next to it: the forecast uses the old amount before that date and the new one after.</p>' +
      '<div class="pscroll"><table class="btable"><thead><tr><th>What</th><th>In / out</th><th class="r">Amount AED</th><th>How often</th><th>Next date</th><th>Until</th><th>Changes on</th><th class="r">New amount</th><th></th></tr></thead><tbody id="reRows">' + (rs.length ? rs : [{}]).map(recRowHtml).join('') + '</tbody></table></div>' +
      '<div class="pform-acts"><button type="button" class="chipbtn" data-cadd="1">' + I.plus + 'Add line</button></div>' +
      '<div class="pform-acts"><button type="button" class="chipbtn solid" data-csave="1">Save</button><button type="button" class="chipbtn" data-close="1">Cancel</button><span class="hint" id="reMsg"></span></div></div></div>';
    $('#sheet').hidden = false;
  }
  async function recSave() {
    const rs = [...document.querySelectorAll('#reRows tr')].map(tr => ({ id: tr.dataset.rid, name: $('.c-name', tr).value.trim(), dir: $('.c-dir', tr).value, amount: toNum($('.c-amt', tr).value), every: $('.c-every', tr).value, next: $('.c-next', tr).value, until: $('.c-until', tr).value, from: $('.c-from', tr).value, amount2: toNum($('.c-amt2', tr).value) || 0, src: tr.dataset.src || undefined })).filter(r => r.name || r.amount > 0);
    if (rs.some(r => !r.name || !(r.amount > 0) || !r.next)) { $('#reMsg').textContent = 'Each line needs what it is, an amount and a next date.'; return; }
    if (!(await needVault())) return;
    snapshot(); await setPayCfg({ recurring: rs }); closeSheet(); render(); toast('Repeating payments saved', true);
  }
  // Suggest repeating payments from history: same name and amount, at a steady gap (2 weeks, a month, 3 or 6 months, a year)
  const recKey = v => normName(v.name) + '|' + v.dir + '|' + Math.round(v.amount);
  function findRecurring() {
    const cfg = payCfg(), have = new Set(cfg.recurring.map(r => normName(r.name) + '|' + Math.round(r.amount))), rosterNames = new Set(cfg.roster.map(r => normName(payName(r))));
    const g = new Map(); pays().filter(x => !x.p.run && x.p.date && x.p.amount >= 100 && x.p.status === 'paid' && !x.p.failed).forEach(x => { const nm = x.p.payee || (x.p.dir === 'in' ? 'Head office funding' : x.p.what) || 'Payment'; const k = normName(nm) + '|' + x.p.dir + '|' + Math.round(x.p.amount); if (!g.has(k)) g.set(k, { name: nm, dir: x.p.dir, amount: x.p.amount, ds: [] }); g.get(k).ds.push(x.p.date); });
    const today = D.startOfDay(new Date()), out = [];
    g.forEach(v => {
      const ds = [...new Set(v.ds)].sort(); if (ds.length < 2) return;
      const gaps = ds.slice(1).map((d, i) => D.diffDays(D.fromISO(d), D.fromISO(ds[i]))).slice(-4).sort((a, b) => a - b), gap = gaps[Math.floor((gaps.length - 1) / 2)]; // the recent pattern
      const every = gap >= 12 && gap <= 16 ? '2w' : gap >= 26 && gap <= 35 ? 'mo' : gap >= 80 && gap <= 100 ? 'q' : gap >= 170 && gap <= 195 ? '6m' : gap >= 350 && gap <= 380 ? 'y' : '';
      if (!every || (ds.length < 3 && (every === '2w' || every === 'mo'))) return;
      if (have.has(normName(v.name) + '|' + Math.round(v.amount)) || rosterNames.has(normName(v.name)) || (cfg.recIgnore || []).includes(recKey(v))) return;
      let nx = stepDate(D.fromISO(ds[ds.length - 1]), every); while (nx < today) nx = stepDate(nx, every);
      if (D.diffDays(today, D.fromISO(ds[ds.length - 1])) > 400) return; // stopped long ago
      out.push({ id: uid(), name: v.name, dir: v.dir, amount: v.amount, every, next: D.toISO(nx), until: '', seen: ds.length, last: ds[ds.length - 1] });
    });
    return out.sort((a, b) => b.amount - a.amount);
  }
  function openRecFind() {
    const fs = findRecurring(); ui.recFound = fs;
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="rfTitle"><div class="sheet-head"><h2 id="rfTitle">Repeating payments in your history</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body prform">' +
      (fs.length ? '<p class="hint">Tick the ones that will keep happening. The ones you leave unticked won’t be suggested again. You can change amounts and dates on the next screen.</p><div class="plist">' + fs.map((f, i) => '<label class="prow fcrow"><input type="checkbox" class="pchk" data-rf="' + i + '"><span class="pmain"><span class="pwho">' + esc(f.name) + '</span><span class="psub">' + esc(EVERY_NAME[f.every]) + ' · seen ' + f.seen + ' times, last ' + esc(payDate(f.last)) + ' · next ' + esc(payDate(f.next)) + '</span></span><span class="pamt' + (f.dir === 'in' ? ' in' : '') + '">' + (f.dir === 'in' ? '+' : '') + money(f.amount) + '</span></label>').join('') + '</div>' : '<p>Nothing repeats steadily in your history yet. Import more of your sheet, or add them by hand.</p>') +
      '<div class="pform-acts"><button type="button" class="chipbtn solid" data-rfgo="1"' + (fs.length ? '' : ' disabled') + '>Next</button><button type="button" class="chipbtn" data-close="1">Cancel</button></div></div></div>';
    $('#sheet').hidden = false;
  }


  /* ---- Bank statement check: match the bank's lines to Tally's payments ----
     The statement (Excel from the bank, or its rows pasted) is read here on this device only. */
  // A tiny .xlsx reader: the first sheet's cells as rows of text (needs no library)
  async function readXlsx(file) {
    const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer); let e = buf.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('not a zip');
    const files = {}; let q = dv.getUint32(e + 16, true);
    for (let i = 0, n = dv.getUint16(e + 10, true); i < n; i++) { const nl = dv.getUint16(q + 28, true), xl = dv.getUint16(q + 30, true), cl = dv.getUint16(q + 32, true); files[new TextDecoder().decode(buf.subarray(q + 46, q + 46 + nl))] = { m: dv.getUint16(q + 10, true), size: dv.getUint32(q + 20, true), at: dv.getUint32(q + 42, true) }; q += 46 + nl + xl + cl; }
    const get = async name => { const f = files[name]; if (!f) return null; const h = f.at, d = buf.subarray(h + 30 + dv.getUint16(h + 26, true) + dv.getUint16(h + 28, true)).subarray(0, f.size); if (!f.m) return new TextDecoder().decode(d); return new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
    const xml = s => new DOMParser().parseFromString(s, 'application/xml'), ss = await get('xl/sharedStrings.xml');
    const strs = ss ? [...xml(ss).getElementsByTagName('si')].map(si => si.textContent) : [];
    const sheet = Object.keys(files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0]; if (!sheet) throw new Error('no sheet');
    const col = r => { let n = 0; for (const ch of r.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
    return [...xml(await get(sheet)).getElementsByTagName('row')].map(row => { const out = []; [...row.getElementsByTagName('c')].forEach(c => { const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], is = c.getElementsByTagName('t')[0]; out[col(c.getAttribute('r') || 'A1')] = t === 's' ? strs[+(v && v.textContent)] || '' : t === 'inlineStr' ? (is ? is.textContent : '') : v ? v.textContent : ''; }); return Array.from(out, x => x == null ? '' : String(x)); });
  }
  const csvRows = text => String(text || '').split(/\r?\n/).map(l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; });
  // The bank writes dates day first (13-11-2026); Excel may give a date number
  function bankDate(s) { s = String(s || '').trim(); let m; if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/))) return D.toISO(new Date(+m[3], +m[2] - 1, +m[1])); if (/^\d{5}(\.\d+)?$/.test(s)) return D.toISO(new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5 + new Date().getTimezoneOffset() * 6e4)); return sheetDate(s); }
  function parseStatement(rows) {
    let bal = null; rows.forEach(r => r.forEach(c => { const m = String(c).match(/current balance\s*:\s*(-?[\d,]+(\.\d+)?)/i); if (m && bal == null) bal = toNum(m[1]); }));
    const hi = rows.findIndex(r => r.some(c => /narration|description/i.test(c)) && r.some(c => /debit/i.test(c))); if (hi < 0) return null;
    const H = rows[hi].map(c => String(c).toLowerCase()), at = re => H.findIndex(c => re.test(c));
    const ci = { date: at(/transaction date|^date/), text: at(/narration|description/), ref: at(/reference/), out: at(/debit/), inn: at(/credit/), bal: at(/balance/) };
    const tx = rows.slice(hi + 1).map(r => ({ date: bankDate(r[ci.date]), text: String(r[ci.text] || '').trim(), ref: String(r[ci.ref] || '').trim(), out: toNum(r[ci.out]) || 0, inn: toNum(r[ci.inn]) || 0, bal: ci.bal >= 0 ? toNum(r[ci.bal]) : NaN })).filter(t => t.date && (t.out > 0 || t.inn > 0));
    if (!tx.length) return null;
    const ds = tx.map(t => t.date).sort(), last = tx.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
    return { tx, from: ds[0], to: ds[ds.length - 1], bal: bal != null ? bal : isFinite(last.bal) ? last.bal : null };
  }
  const isFeeLine = t => /^(charges|value added tax|vat\b)/i.test(t.text);
  const isFeePay = p => { const w = p.what || ''; return /\bbank (fees?|charges?)\b|^charges|tt corr|value added tax/i.test(w) || (/\b(fees?|charges?|vat)\b/i.test(w) && (Number(p.amount) || 0) < 500); }; // bank charges, not an accountant's or agency fee
  const feeVendor = () => { const c = {}; pays().filter(x => isFeePay(x.p) && x.p.payee).forEach(x => { c[x.p.payee] = (c[x.p.payee] || 0) + 1; }); return (Object.entries(c).sort((a, b) => b[1] - a[1])[0] || [''])[0]; }; // the name you use on your bank-fee rows
  const near = (a, b, n) => Math.abs(D.diffDays(D.fromISO(a), D.fromISO(b))) <= n;
  /* ---- Company account texts: the work account's bank texts, checked like a statement ----
     Captured into paycfg.bankTexts (locked with the rest of Payments) so they outlast the texts list. */
  const BAL_RE = /(?:available|avl\.?|current)\s*(?:bal(?:ance)?|bal\.?)\s*(?:is|:)?\s*(?:AED|Dhs?\.?)\s?(-?[\d,]+(?:\.\d+)?)/i;
  function payBankCapture() {
    if (!vault.key || !SP_ON || !window.TallySpend || !taskById('paycfg')) return 0;
    const acc = spCfg().accts, cfg = payCfg(), have = new Set((cfg.bankTexts || []).map(b => b.k)), add = [];
    for (const t of S.tasks) {
      if (!isMsg(t) || t.person || t.src !== 'sms') continue;
      for (const m of t.msgs || []) {
        const k = t.id + ':' + m.at; if (have.has(k)) continue;
        const r = window.TallySpend.parseBank(m.text); if (!r || acc[r.acct] !== 'work' || (r.cur && r.cur !== 'AED')) continue;
        const b = BAL_RE.exec(m.text);
        add.push({ k, date: D.toISO(new Date(m.at)), at: m.at, text: r.name, ref: r.acctLabel, out: r.kind === 'out' ? r.amount : 0, inn: r.kind === 'in' ? r.amount : 0, bal: b ? toNum(b[1]) : null });
      }
    }
    for (const x of spCfg().toPay || []) { // texts you sent here with To Payments
      if (have.has(x.k) || add.some(a => a.k === x.k)) continue;
      const r = window.TallySpend.parseBank(x.text), b = BAL_RE.exec(x.text);
      let amt = r ? r.amount : 0, kind = r ? r.kind : '';
      if (!r) { const a = /(?:AED|Dhs?\.?)\s?([\d,]+(?:\.\d{1,2})?)/i.exec(x.text); amt = a ? toNum(a[1]) : 0; kind = /\b(credited|deposited|received|refund)\b/i.test(x.text) ? 'in' : 'out'; }
      if (!(amt > 0)) continue;
      add.push({ k: x.k, date: D.toISO(new Date(x.at)), at: x.at, text: r ? r.name : x.text.slice(0, 80), ref: r ? r.acctLabel : 'Text', out: kind === 'out' ? amt : 0, inn: kind === 'in' ? amt : 0, bal: b ? toNum(b[1]) : null });
    }
    if (!add.length) return 0;
    const cut = D.toISO(D.addDays(new Date(), -120));
    const keep = (cfg.bankTexts || []).concat(add).filter(b => b.date >= cut).sort((a, b) => a.at - b.at).slice(-500);
    setPayCfg({ bankTexts: keep });
    return add.length;
  }
  function bankTextsSt() {
    const cfg = payCfg(), ign = new Set(cfg.bankIgnore || []);
    const tx = (cfg.bankTexts || []).filter(b => !ign.has(b.k)).map(b => Object.assign({}, b));
    if (!tx.length) return null;
    const ds = tx.map(t => t.date).sort(), lastBal = tx.slice().reverse().find(t => t.bal != null);
    return { tx, from: ds[0], to: ds[ds.length - 1], bal: lastBal ? lastBal.bal : null, balDate: lastBal ? lastBal.date : null, texts: true };
  }
  // What the company account's texts still need from you: payments that left but are Pending in Tally, and lines Tally doesn't have
  function bankTextsTodo() { const st = bankTextsSt(); if (!st) return 0; const r = bankMatch(st); return r.toPaid.length + r.bankOnly.length; }
  function openBankTexts() {
    payBankCapture();
    const st = bankTextsSt();
    $('#sheet').innerHTML = '<div class="sheet wide" role="dialog" aria-modal="true" aria-labelledby="bcTitle"><div class="sheet-head"><h2 id="bcTitle">Company account texts</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body bform">' +
      (st ? '<p class="hint">Every text from the company account (the one you marked <b>work</b> in Spending) is matched to your payments, like a bank statement. A payroll the bank sends as two batches matches too.</p>'
        : '<p>No company account texts yet. They come in once the phone sends bank texts to Tally and the company account is marked <b>work</b> (Spending, the first time a text from it arrives).</p>') +
      '<div id="bcOut"></div></div></div>';
    $('#sheet').hidden = false;
    ui.bank = st; if (st) bankRender();
  }
  function bankMatch(st) {
    const used = new Set(), res = { single: [], basket: [], fees: [], bankOnly: [], tallyOnly: [], toPaid: [] };
    st.tx.forEach(t => { delete t.hit; }); // a fresh match every time
    const pool = pays().filter(x => !(x.p.failed && !x.p.redone) && !x.p.twice && (!isPaid(x.p) || (x.p.date && x.p.date >= D.toISO(D.addDays(D.fromISO(st.from), -10)) && x.p.date <= D.toISO(D.addDays(D.fromISO(st.to), 5)))));
    const dirOf = t => t.inn > 0 ? 'in' : 'out', amtOf = t => t.inn > 0 ? t.inn : t.out, same = (a, b) => Math.abs(a - b) < 0.01;
    const main = st.tx.filter(t => !isFeeLine(t)), fees = st.tx.filter(isFeeLine);
    // 0. a payroll the bank sent as two batches: two lines close together that add up to the whole payroll (checked first,
    //    so neither batch gets taken for one person's pay)
    const runFree = () => { const m = new Map(); pool.filter(x => !used.has(x.t.id) && x.p.dir === 'out' && x.p.run && !isFeePay(x.p)).forEach(x => { if (!m.has(x.p.run)) m.set(x.p.run, []); m.get(x.p.run).push(x); }); return [...m.values()]; };
    const loose = () => main.filter(t => !t.hit && t.out > 0);
    runFree().forEach(g => {
      const tot = r2(g.reduce((s, x) => s + x.p.amount, 0)), day = g.map(x => x.p.date).filter(Boolean).sort()[0];
      const ls = loose().filter(t => !day || near(day, t.date, 5));
      for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) {
        if (!near(ls[i].date, ls[j].date, 3) || !same(ls[i].out + ls[j].out, tot)) continue;
        ls[i].hit = ls[j].hit = true; g.forEach(x => used.add(x.t.id));
        res.basket.push({ t: ls[i], xs: g, batch: 1 }, { t: ls[j], xs: g, batch: 2 });
        const pend = g.filter(x => !isPaid(x.p)); if (pend.length) res.toPaid.push({ t: ls[i], xs: pend, both: ls[j] });
        return;
      }
    });
    // 1. one bank line = one payment (same amount and direction, nearest date within 10 days)
    main.forEach(t => {
      const c = pool.filter(x => !used.has(x.t.id) && x.p.dir === dirOf(t) && same(x.p.amount, amtOf(t)) && (!x.p.date || near(x.p.date, t.date, 10))).sort((a, b) => Math.abs(D.diffDays(D.fromISO(a.p.date || t.date), D.fromISO(t.date))) - Math.abs(D.diffDays(D.fromISO(b.p.date || t.date), D.fromISO(t.date))))[0];
      if (c) { used.add(c.t.id); t.hit = true; res.single.push({ t, x: c }); if (!isPaid(c.p)) res.toPaid.push({ t, xs: [c] }); }
    });
    // 2. a basket payment = several payments: a payroll, or everything paid that day (bank fees aside)
    main.filter(t => !t.hit && t.out > 0).forEach(t => {
      const free = pool.filter(x => !used.has(x.t.id) && x.p.dir === 'out' && !isFeePay(x.p) && (!x.p.date || near(x.p.date, t.date, 3)));
      const groups = []; const runs = new Map(), days = new Map();
      free.forEach(x => { if (x.p.run) { if (!runs.has(x.p.run)) runs.set(x.p.run, []); runs.get(x.p.run).push(x); } const d = x.p.date || ''; if (!days.has(d)) days.set(d, []); days.get(d).push(x); });
      runs.forEach(v => groups.push(v)); days.forEach(v => groups.push(v)); runs.forEach((v, n) => { const d = v[0].p.date; if (days.has(d)) groups.push([...new Set(days.get(d).concat(v))]); });
      const g = groups.find(xs => xs.length > 1 && same(xs.reduce((s, x) => s + x.p.amount, 0), t.out));
      if (g) { g.forEach(x => used.add(x.t.id)); t.hit = true; res.basket.push({ t, xs: g }); const pend = g.filter(x => !isPaid(x.p)); if (pend.length) res.toPaid.push({ t, xs: pend }); }
    });
    // 2b. a lone line smaller than a nearby payroll: probably its first batch, waiting for the second
    res.partial = [];
    runFree().forEach(g => {
      const tot = r2(g.reduce((s, x) => s + x.p.amount, 0)), day = g.map(x => x.p.date).filter(Boolean).sort()[0];
      loose().filter(t => (!day || near(day, t.date, 5)) && t.out < tot - 0.01 && !res.partial.some(q => q.t === t)).forEach(t => { if (st.texts || g.some(x => !isPaid(x.p))) res.partial.push({ t, run: g[0].p.run, tot }); });
    });
    // 3. bank fees: the day's fee lines against Tally's bank-fee payments around that day
    const fd = new Map(); fees.forEach(t => fd.set(t.date, (fd.get(t.date) || 0) + t.out));
    [...fd].sort().forEach(([d, amt]) => {
      const cand = pool.filter(x => !used.has(x.t.id) && x.p.dir === 'out' && isFeePay(x.p) && x.p.date && near(x.p.date, d, 3));
      const exact = cand.find(x => same(x.p.amount, amt)), sameDay = cand.filter(x => x.p.date === d), tot = sameDay.reduce((s, x) => s + x.p.amount, 0);
      if (exact) { used.add(exact.t.id); res.fees.push({ d, amt, ok: true }); }
      else if (sameDay.length && same(tot, amt)) { sameDay.forEach(x => used.add(x.t.id)); res.fees.push({ d, amt, ok: true }); }
      else { sameDay.forEach(x => used.add(x.t.id)); res.fees.push({ d, amt, have: tot, ok: false }); }
    });
    res.partial = res.partial.filter(q => !q.t.hit);
    res.bankOnly = main.filter(t => !t.hit && !res.partial.some(q => q.t === t));
    res.tallyOnly = pool.filter(x => isPaid(x.p) && !used.has(x.t.id) && x.p.date >= st.from && x.p.date <= st.to);
    return res;
  }
  function openBankCheck() {
    $('#sheet').innerHTML = '<div class="sheet wide" role="dialog" aria-modal="true" aria-labelledby="bcTitle"><div class="sheet-head"><h2 id="bcTitle">Check a bank statement</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body bform">' +
      '<ol class="howto"><li>In your online banking, download the account statement as <b>Excel</b>.</li><li>Choose the file below, or open it, copy the rows and paste them in the box.</li></ol>' +
      '<p class="hint">The statement is read here on this device. Nothing from it is kept unless you click a button below to add or update a payment.</p>' +
      '<div class="pform-acts"><label class="chipbtn solid bcfile">Choose statement file<input type="file" id="bc_file" accept=".xlsx,.csv,.txt" hidden></label><span class="hint" id="bcMsg"></span></div>' +
      '<details><summary class="hint">Or paste the rows</summary><textarea class="ctl" id="bc_rows" rows="6" placeholder="Transaction Date, Value Date, Narration, Transaction Reference, Debit, Credit, Running Balance"></textarea><div class="pform-acts"><button type="button" class="chipbtn" data-bcpaste="1">Check</button></div></details>' +
      '<div id="bcOut"></div></div></div>';
    $('#sheet').hidden = false;
  }
  function bankRender() {
    const st = ui.bank, el = $('#bcOut'); if (!st || !el) return;
    const r = bankMatch(st), cfg = payCfg(), line = t => '<span class="pdate">' + esc(payDate(t.date)) + '</span><span class="pmain"><span class="pwho">' + esc(t.text) + '</span><span class="psub">' + esc(t.ref) + '</span></span><span class="pamt' + (t.inn > 0 ? ' in' : '') + '">' + (t.inn > 0 ? '+' + money(t.inn) : money(t.out)) + '</span>';
    const nMatch = r.single.length + r.basket.length, badFees = r.fees.filter(f => !f.ok);
    let h = '<div class="bcsum"><b>' + esc(payDate(st.from)) + ' – ' + esc(payDate(st.to)) + '</b> · ' + st.tx.length + ' bank lines · <span class="ok">' + nMatch + ' matched</span>' + (r.basket.length ? ' (' + r.basket.length + ' basket' + (r.basket.length === 1 ? '' : 's') + ')' : '') + ' · ' + (r.bankOnly.length ? '<span class="bad">' + r.bankOnly.length + ' not in Tally</span>' : 'nothing missing') + (st.texts ? '' : ' · ' + (r.tallyOnly.length ? '<span class="bad">' + r.tallyOnly.length + ' in Tally but not at the bank</span>' : 'nothing extra')) + '</div>';
    if (st.bal != null) h += '<div class="pnext"><div><b>Bank balance: AED ' + money(st.bal) + '</b><span class="psub">From the ' + (st.texts ? 'latest text' : 'statement') + ', ' + esc(payDate(st.balDate || st.to)) + (cfg.balance != null ? ' · Tally has AED ' + money(cfg.balance) + ' entered ' + esc(payDate(cfg.balanceDate)) : '') + '</span></div>' + (cfg.balance != null && same2(cfg.balance, st.bal) && cfg.balanceDate === (st.balDate || st.to) ? '<span class="hint">Already in use</span>' : '<button type="button" class="chipbtn solid" data-bcbal="1">Use as bank balance</button>') + '</div>';
    if (r.toPaid.length) h += '<h3>Left the bank but still pending in Tally</h3><div class="plist">' + r.toPaid.map((m, i) => '<div class="prow bcrow">' + line(m.t) + '<button type="button" class="chipbtn" data-bcpaid="' + i + '">Mark ' + (m.xs.length > 1 ? m.xs.length + ' paid' : 'paid') + '</button></div>').join('') + '</div>';
    if (r.partial && r.partial.length) h += '<h3>First batch of a payroll?</h3><p class="hint">Smaller than the payroll it sits next to. When the bank’s second batch arrives and the two add up, it matches by itself.</p><div class="plist">' + r.partial.map(q => '<div class="prow bcrow">' + line(q.t) + '<span class="hint">Payroll ' + esc(q.run) + ': AED ' + money(q.tot) + ' in all, AED ' + money(r2(q.tot - q.t.out)) + ' to go</span></div>').join('') + '</div>';
    if (r.bankOnly.length > 1) h += '<div class="pform-acts" style="justify-content:flex-end"><button type="button" class="chipbtn solid" data-bcaddall="1">Add all ' + r.bankOnly.length + ' to Tally</button></div>';
    if (r.bankOnly.length) h += '<h3>At the bank, not in Tally</h3>' + (st.texts ? '<p class="hint">Not a payment you track (a transfer between your own accounts, say)? <b>Ignore</b> hides it for good.</p>' : '') + '<div class="plist">' + r.bankOnly.map((t, i) => '<div class="prow bcrow">' + line(t) + '<button type="button" class="chipbtn" data-bcadd="' + i + '">Add to Tally</button>' + (st.texts ? '<button type="button" class="chipbtn" data-bcign="' + i + '">Ignore</button>' : '') + '</div>').join('') + '</div>';
    if (badFees.length) h += '<h3>Bank fees that don’t match</h3><div class="plist">' + badFees.map((f, i) => '<div class="prow bcrow"><span class="pdate">' + esc(payDate(f.d)) + '</span><span class="pmain"><span class="pwho">Bank charged ' + money(f.amt) + '</span><span class="psub">Tally has ' + money(f.have || 0) + ' that day</span></span><span class="pamt">' + money(r2(f.amt - (f.have || 0))) + '</span><button type="button" class="chipbtn" data-bcfee="' + i + '">Add the difference</button></div>').join('') + '</div>';
    if (r.tallyOnly.length && !st.texts) h += '<h3>Paid in Tally, not on this statement</h3><p class="hint">It may still be on its way, or it didn’t go through. Open it to check.</p><div class="plist">' + r.tallyOnly.map(x => payRow(x, { why: true })).join('') + '</div>';
    h += '<details class="bcok"><summary class="hint">Matched (' + nMatch + ')</summary><div class="plist">' + r.single.map(m => '<div class="prow bcrow">' + line(m.t) + '<span class="hint">' + esc(m.x.p.payee || m.x.p.what || '') + (m.x.p.date && m.x.p.date !== m.t.date ? ' · Tally date ' + esc(payDate(m.x.p.date)) : '') + '</span></div>').join('') + r.basket.map(m => '<div class="prow bcrow">' + line(m.t) + '<span class="hint">' + (m.batch ? 'Batch ' + m.batch + (m.of ? ' (' + m.xs.length + ' of ' + m.of + ' people)' : ' of 2') + ' · ' : '') + m.xs.length + ' payments' + (m.xs[0] && m.xs[0].p.run ? ' · payroll ' + esc(m.xs[0].p.run) : '') + '</span></div>').join('') + '</div></details>';
    ui.bankRes = r; el.innerHTML = h;
  }
  const same2 = (a, b) => Math.abs(Number(a) - Number(b)) < 0.01;
  // Money into the company account is head office funding: written like your past deposits (their most common wording)
  function headOffice() {
    const xs = pays().filter(x => x.p.dir === 'in'), top = f => { const c = {}; xs.forEach(x => { const v = x.p[f] || ''; c[v] = (c[v] || 0) + 1; }); return (Object.entries(c).sort((a, b) => b[1] - a[1])[0] || [''])[0]; };
    return { payee: top('payee'), what: top('what') || 'Funds from head office', site: top('site') };
  }
  async function bankLoad(rows) {
    const st = parseStatement(rows); if (!st) { $('#bcMsg').textContent = 'That doesn’t look like a bank statement: I couldn’t find the Debit and Narration columns.'; return; }
    if (!(await needVault())) return; ui.bank = st; $('#bcMsg').textContent = ''; bankRender();
  }

  /* ---- Copy for Excel ---- */
  // The sheet's columns, in order: Date, Vendor/Customer, Check #, Project, Description, Deposit, Check, Balance, notes.
  // Balance is a formula that works on whatever row it's pasted into: the row above + Deposit - Check.
  // A transfer that didn't go through is written the sheet's way: the amount as both Deposit and Check, with a note.
  const XL_BAL = '=INDIRECT("R[-1]C",FALSE)+N(INDIRECT("RC[-2]",FALSE))-N(INDIRECT("RC[-1]",FALSE))';
  function payXlRow(p) {
    const notes = [], add = s => { if (s && !notes.some(n => n.toLowerCase().includes(s.toLowerCase()))) notes.push(s); };
    add(p.note); if (p.failed) add('payment did not go through'); if (p.receipt === 'no') add('Need receipt'); add(p.chase);
    const dep = p.dir === 'in' || p.failed || p.twice ? p.amount : '', chk = p.dir === 'in' ? '' : p.amount;
    return [isPaid(p) || isSched(p) ? xlDate(p.date) : 'Pending', p.payee, p.check, p.site, p.what, dep, chk, XL_BAL, notes.join('; ')].map(v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ')).join('\t');
  }
  // Rows with a date in the sheet (paid or scheduled) come first, in date order; Pending ones always go at the bottom
  const xlDated = p => isPaid(p) || isSched(p);
  const xlPend = xs => { const p = xs.filter(x => !xlDated(x.p)); return payOrder(p.filter(x => x.p.date)).concat(payOrder(p.filter(x => !x.p.date))); }; // pending: due-dated first, then no date
  const xlOrder = xs => payOrder(xs.filter(x => xlDated(x.p))).concat(xlPend(xs));
  // Copied twice over: plain text, plus a table that tells Excel to wrap text and center everything vertically
  function xlHtml(rows) {
    const cell = 'white-space:normal;vertical-align:middle;mso-vertical-align:middle';
    const td = v => /^=/.test(v) ? '<td style="' + cell + '" x:fmla="' + esc(v) + '">' + esc(v) + '</td>' : '<td style="' + cell + '">' + esc(v) + '</td>';
    return '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><body><table>' + rows.map(r => '<tr>' + r.split('\t').map(td).join('') + '</tr>').join('') + '</table></body></html>';
  }
  function xlClip(rows, msg, then) {
    if (!(navigator.clipboard && navigator.clipboard.writeText)) { toast('Copying isn’t available here.'); return; }
    const text = rows.join('\r\n'), done = () => { if (then) then(); toast(msg); }, plain = () => navigator.clipboard.writeText(text).then(done, () => toast('Couldn’t copy. Try again.'));
    if (window.ClipboardItem && navigator.clipboard.write) navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([xlHtml(rows)], { type: 'text/html' }) })]).then(done, plain);
    else plain();
  }
  function payCopy(xs) {
    const rows = xlOrder(xs).map(x => payXlRow(x.p));
    if (!rows.length) { toast('Nothing to copy'); return; }
    xlClip(rows, rows.length + ' row' + (rows.length === 1 ? '' : 's') + ' copied. In Excel, click the Date cell of the first empty row and press Ctrl+V.');
  }
  /* Copy new: only the dated rows that aren't in your Excel yet, then every Pending row at the bottom.
     paycfg.xlDone = ids of rows already copied this way (synced, locked with the rest of Payments). */
  const xlDoneSet = () => new Set(payCfg().xlDone || []);
  const xlNew = () => { const d = xlDoneSet(); return pays().filter(x => xlDated(x.p) && !d.has(x.t.id)); };
  function xlUpTo() { const d = xlDoneSet(); let m = ''; pays().forEach(x => { if (d.has(x.t.id) && (x.p.date || '') > m) m = x.p.date; }); return m; }
  function payCopyNew() {
    if (!payCfg().xlDone) { openXlUpTo(); return; }
    const fresh = xlNew(), pend = pays().filter(x => !xlDated(x.p));
    if (!fresh.length && !pend.length) { toast('Nothing new since your last copy'); return; }
    const rows = payOrder(fresh).concat(xlPend(pend)).map(x => payXlRow(x.p));
    xlClip(rows, (fresh.length ? fresh.length + ' new row' + (fresh.length === 1 ? '' : 's') : 'No new paid rows') + (pend.length ? ' + ' + pend.length + ' Pending' : '') + ' copied. In Excel, delete the old Pending rows at the bottom, click the first empty Date cell and press Ctrl+V.',
      async () => { await setPayCfg({ xlDone: [...xlDoneSet()].concat(fresh.map(x => x.t.id)) }); renderMain(); });
  }
  // First time (or to fix it): everything paid up to this date is already in the Excel
  function openXlUpTo() {
    const last = xlUpTo() || pays().filter(x => xlDated(x.p) && x.p.date <= todayISO()).reduce((m, x) => x.p.date > m ? x.p.date : m, '');
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="xlTitle"><div class="sheet-head"><h2 id="xlTitle">What’s already in your Excel?</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<p>Copy new copies only the paid rows your Excel doesn’t have yet, then the Pending rows. Tell it where your Excel is up to:</p>' +
      '<div class="field"><label for="xlUpTo">Everything paid up to and including</label><input class="ctl" type="date" id="xlUpTo" value="' + esc(last) + '"></div>' +
      '<p class="hint">Rows dated after this count as new.</p>' +
      '<div class="pform-acts"><button type="button" class="chipbtn solid" id="xlSet">Save</button><button type="button" class="chipbtn" data-close="1">Cancel</button></div></div></div>';
    $('#sheet').hidden = false;
    $('#xlSet').onclick = async () => { const d = $('#xlUpTo').value; await setPayCfg({ xlDone: pays().filter(x => xlDated(x.p) && d && x.p.date <= d).map(x => x.t.id) }); closeSheet(); renderMain(); toast('Saved. Copy new now copies what’s dated after ' + (d ? xlDate(d) : 'nothing') + '.'); };
  }
  // Names you removed with the little × stay out of the suggestions (old payments keep them); using one again brings it back
  const hidOf = k => new Set((payCfg()[k] || []).map(v => v.toLowerCase()));
  const siteList = () => { const h = hidOf('hideSites'); return [...new Set(pays().map(x => x.p.site).filter(Boolean).concat(payCfg().roster.map(r => r.site).filter(Boolean), payCfg().projects || []))].filter(v => !h.has(v.toLowerCase())).sort(); };
  async function hideName(k, v) { const cfg = payCfg(), lo = v.toLowerCase(); await setPayCfg({ [k]: [...new Set((cfg[k] || []).concat([v]))], ...(k === 'hideSites' ? { projects: (cfg.projects || []).filter(x => x.toLowerCase() !== lo) } : {}) }); toast('Removed from suggestions: ' + v); }
  async function unhideName(k, v) { const cfg = payCfg(), lo = (v || '').toLowerCase(); if (lo && (cfg[k] || []).some(x => x.toLowerCase() === lo)) await setPayCfg({ [k]: cfg[k].filter(x => x.toLowerCase() !== lo) }); }
  // Past vendors, most used first (for type-ahead)
  function payeeList() { const c = new Map(), h = hidOf('hidePayees'); pays().filter(x => !h.has((x.p.payee || '').trim().toLowerCase())).forEach(x => { const n = (x.p.payee || '').trim(); if (n) c.set(n, (c.get(n) || 0) + 1); }); return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(e => e[0]); }
  /* Type-ahead: a list under the box of past entries that start with what you've typed ("N", then "Ne"…).
     ↑ ↓ to move, Enter or Tab to pick, Esc to close. extra(q) can add a last row like "Add a new project". */
  function typeAhead(inp, listFn, onPick, extra, onRemove) {
    if (!inp) return;
    inp.removeAttribute('list');
    let box = null, items = [], at = -1;
    const close = () => { if (box) box.remove(); box = null; items = []; at = -1; };
    const pick = i => { const it = items[i]; if (!it) return; close(); if (it.act) it.act(); else { inp.value = it.v; if (onPick) onPick(it.v); } };
    const words = s => s.toLowerCase().split(/[\s\-&(/,.]+/).filter(Boolean);
    const show = () => {
      const q = inp.value.trim().toLowerCase(); close(); if (!q) return;
      const all = listFn();
      const starts = all.filter(v => v.toLowerCase().startsWith(q)), inWord = all.filter(v => !v.toLowerCase().startsWith(q) && words(v).some(w => w.startsWith(q)));
      items = starts.concat(inWord).slice(0, 8).map(v => ({ v }));
      if (items.length === 1 && items[0].v.toLowerCase() === q) items = [];
      const ex = extra && extra(inp.value.trim(), all); if (ex) items.push(ex);
      if (!items.length) return;
      box = document.createElement('div'); box.className = 'tabox'; box.setAttribute('role', 'listbox');
      box.innerHTML = items.map((it, i) => '<div class="taopt' + (it.act ? ' new' : '') + '" role="option" data-i="' + i + '">' + (it.act ? esc(it.label) : it.v.toLowerCase().startsWith(q) ? '<b>' + esc(it.v.slice(0, q.length)) + '</b>' + esc(it.v.slice(q.length)) : esc(it.v)) + (onRemove && !it.act ? '<button type="button" class="tax" data-tax="' + i + '" aria-label="Remove ' + esc(it.v) + ' from suggestions" title="Remove from suggestions">×</button>' : '') + '</div>').join('');
      const r = inp.getBoundingClientRect(); Object.assign(box.style, { left: r.left + 'px', top: (r.bottom + 2) + 'px', width: Math.max(r.width, 220) + 'px' });
      box.addEventListener('mousedown', e => { const x = e.target.closest('[data-tax]'); if (x) { e.preventDefault(); e.stopPropagation(); const v = items[+x.dataset.tax].v; Promise.resolve(onRemove(v)).then(show); return; } const o = e.target.closest('.taopt'); if (o) { e.preventDefault(); pick(+o.dataset.i); } });
      document.body.appendChild(box);
    };
    const mark = () => { if (!box) return; box.querySelectorAll('.taopt').forEach((o, i) => o.classList.toggle('on', i === at)); };
    inp.addEventListener('input', show);
    inp.addEventListener('blur', () => setTimeout(close, 150));
    inp.addEventListener('keydown', e => {
      if (!box) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); at = Math.min(items.length - 1, at + 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(-1, at - 1); mark(); }
      else if ((e.key === 'Enter' || e.key === 'Tab') && at >= 0) { e.preventDefault(); e.stopPropagation(); pick(at); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
  }

  /* ---- one payment ---- */
  function openPayForm(id) {
    const raw = id && taskById(id), p = raw ? payOf(raw) : Object.assign(BLANK_PAY(), { amount: '' });
    if (!p) return;
    const opt = (list, v) => list.map(([k, l]) => '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + l + '</option>').join('');
    const f = (key, label, inner) => '<div class="field"><label for="pf_' + key + '">' + label + '</label>' + inner + '</div>';
    const inp = (key, label, attrs) => f(key, label, '<input class="ctl" id="pf_' + key + '" value="' + esc(p[key] == null ? '' : p[key]) + '" ' + (attrs || '') + '>');
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="pfTitle"><div class="sheet-head"><h2 id="pfTitle">' + (raw ? 'Payment' : 'New payment') + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body pform" data-payid="' + (raw ? raw.id : '') + '">' +
      '<datalist id="pfSites">' + siteList().map(s => '<option value="' + esc(s) + '">').join('') + '</datalist>' +
      '<div class="pgrid">' + inp('payee', 'Vendor / Customer', 'autocomplete="off"') + f('amount', 'Amount (AED)', '<input class="ctl" id="pf_amount" value="' + esc(p.amount == null ? '' : p.amount) + '" inputmode="decimal" autocomplete="off"><div class="usdline"><span>or USD $</span><input class="ctl" id="pf_usd" value="' + esc(p.usd == null ? '' : p.usd) + '" inputmode="decimal" autocomplete="off" aria-label="Amount in US dollars"><span>× ' + rateOf() + '</span></div>') +
      f('date', 'Date', '<input class="ctl" type="date" id="pf_date" value="' + esc(p.date || '') + '">') + f('dir', 'Column', '<select class="ctl" id="pf_dir">' + opt([['out', 'Check (money out)'], ['in', 'Deposit (money in)']], p.dir) + '</select>') +
      inp('site', 'Project', 'list="pfSites" autocomplete="off"') + inp('check', 'Check #', 'autocomplete="off"') + '</div>' +
      inp('what', 'Description / Invoice #', 'autocomplete="off"') +
      '<div class="pgrid">' + f('status', 'Status', '<select class="ctl" id="pf_status">' + opt(PAY_ST, p.status) + '</select>') + f('receipt', 'Receipt', '<select class="ctl" id="pf_receipt">' + opt([['yes', 'Have it'], ['no', 'Missing'], ['na', 'Not needed']], p.receipt) + '</select>') + '</div>' +
      f('cat', 'Category (for Spending)', '<select class="ctl" id="pf_cat">' + opt([['', 'Automatic']].concat(payCats().map(c => [c, c]), [['+new', '+ New category…']]), p.cat || '') + '</select><div class="row" id="pfCatNew" hidden style="gap:8px;margin-top:6px"><input class="ctl" id="pf_catname" placeholder="New category, e.g. Office supplies" autocomplete="off"><button type="button" class="chipbtn solid" id="pfCatAdd">Add</button></div>') +
      f('note', 'Notes (copied to the sheet)', '<textarea class="ctl" id="pf_note" rows="2">' + esc(p.note || '') + '</textarea>') +
      (p.run ? '<p class="hint">Part of payroll ' + esc(p.run) + '.</p>' : '') +
      '<div class="pform-acts"><button type="button" class="chipbtn solid" data-paysave="1">Save</button><button type="button" class="chipbtn" data-close="1">Cancel</button><span class="hint" id="pfMsg"></span><span class="spacer"></span>' + (raw ? '<button type="button" class="danger-btn" data-paydel="' + raw.id + '">Delete</button>' : '') + '</div></div></div>';
    $('#sheet').hidden = false; setTimeout(() => $('#pf_payee') && $('#pf_payee').focus(), 30);
    // Vendor: past names as you type; picking one fills the project, check # and category from their last payment when those are empty
    typeAhead($('#pf_payee'), payeeList, name => {
      const last = pays().filter(x => x.p.payee === name).sort((a, b) => (b.p.date || '').localeCompare(a.p.date || '') || b.t.createdAt - a.t.createdAt)[0]; if (!last) return;
      if (!$('#pf_site').value.trim() && last.p.site) $('#pf_site').value = last.p.site;
      if (!$('#pf_check').value.trim() && last.p.check) $('#pf_check').value = last.p.check;
      if (!$('#pf_cat').value && last.p.cat && payCats().includes(last.p.cat)) $('#pf_cat').value = last.p.cat;
      $('#pf_amount').focus();
    }, null, v => hideName('hidePayees', v));
    // USD typed: AED fills in at the rate. AED typed by hand: the USD box empties (it no longer matches)
    $('#pf_usd').addEventListener('input', () => { const u = toNum($('#pf_usd').value); $('#pf_amount').value = isFinite(u) && u > 0 ? usdToAed(u, rateOf()).toFixed(2) : ''; });
    $('#pf_amount').addEventListener('input', () => { if (isUsd($('#pf_amount').value)) return; $('#pf_usd').value = ''; });
    $('#pf_amount').addEventListener('change', () => { const a = $('#pf_amount'); if (isUsd(a.value)) { const u = toNum(a.value); if (isFinite(u) && u > 0) { $('#pf_usd').value = u.toFixed(2); a.value = usdToAed(u, rateOf()).toFixed(2); } } });
    typeAhead($('#pf_site'), siteList, null, (q, all) => q && !all.some(v => v.toLowerCase() === q.toLowerCase()) ? { label: '+ Add “' + q + '” as a new project', act: async () => { $('#pf_site').value = q; await unhideName('hideSites', q); await setPayCfg({ projects: [...new Set((payCfg().projects || []).concat([q]))] }); toast('Project added: ' + q); } } : null, v => hideName('hideSites', v));
    const cs = $('#pf_cat'); let prevCat = cs.value;
    cs.addEventListener('change', () => { if (cs.value === '+new') { $('#pfCatNew').hidden = false; cs.value = prevCat; $('#pf_catname').focus(); } else prevCat = cs.value; });
    const addCat = async () => {
      const n = $('#pf_catname').value.trim().replace(/\s+/g, ' '); if (!n) return;
      const have = payCats().find(c => c.toLowerCase() === n.toLowerCase());
      if (!have) await setPayCfg({ payCats: (payCfg().payCats || []).concat([n]) });
      const name = have || n; if (![...cs.options].some(o => o.value === name)) cs.querySelector('option[value="+new"]').insertAdjacentHTML('beforebegin', '<option value="' + esc(name) + '">' + esc(name) + '</option>');
      cs.value = name; prevCat = name; $('#pfCatNew').hidden = true; $('#pf_catname').value = ''; toast(have ? 'Picked ' + name : 'Category added: ' + name);
    };
    $('#pfCatAdd').onclick = addCat; $('#pf_catname').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addCat(); } });
  }
  // Another payment with the same vendor, amount and date (or both with no date yet)
  function payDup(f, selfId) {
    const who = (f.payee || '').trim().toLowerCase(); if (!who || !(f.amount > 0)) return null;
    const hit = pays().find(x => x.t.id !== selfId && (x.p.payee || '').trim().toLowerCase() === who && Math.abs((+x.p.amount || 0) - f.amount) < 0.005 && (x.p.date || '') === (f.date || ''));
    return hit ? hit.p : null;
  }
  const dupLine = d => esc(d.payee) + ', AED ' + money(+d.amount) + (d.date ? ', ' + esc(payDate(d.date)) : ', no date');
  async function savePayForm() {
    const form = $('.pform'); if (!form) return;
    const v = k => $('#pf_' + k).value.trim(), usd = toNum(v('usd')), amt = isFinite(usd) && usd > 0 && !v('amount') ? usdToAed(usd, rateOf()) : amtIn(v('amount'));
    if (!v('payee') && !v('what')) { $('#pfMsg').textContent = 'Add who it’s for or a description.'; return; }
    if (!isFinite(amt) || amt <= 0) { $('#pfMsg').textContent = 'Type the amount, like 1500.00'; return; }
    if (!(await needVault())) return;
    if (v('status') === 'sched' && !v('date')) { $('#pfMsg').textContent = 'Pick the date it goes out.'; return; }
    const fields = { date: v('date') || (v('status') === 'paid' ? todayISO() : ''), payee: v('payee'), check: v('check'), site: v('site'), what: v('what'), amount: amt, dir: v('dir'), status: v('status'), receipt: v('receipt'), note: v('note'), cat: $('#pf_cat').value === '+new' ? '' : $('#pf_cat').value, usd: isFinite(usd) && usd > 0 && Math.abs(usdToAed(usd, rateOf()) - amt) < 0.005 ? usd : null }; // the USD it came from, while the AED still matches
    const dup = payDup(fields, form.dataset.payid), dupKey = [fields.payee.toLowerCase(), fields.amount, fields.date].join('|');
    if (dup && form.dataset.dupok !== dupKey) { form.dataset.dupok = dupKey; $('#pfMsg').innerHTML = '<b>Possible duplicate:</b> ' + dupLine(dup) + ' is already there. Press Save again to keep both.'; $('[data-paysave]').textContent = 'Save anyway'; return; }
    if (!form.dataset.payid) Object.assign(fields, { failed: false, redone: false, chase: '' }); // these left the form (Dec 2026); an existing payment keeps what it had
    await unhideName('hidePayees', fields.payee); await unhideName('hideSites', fields.site);
    snapshot();
    const raw = form.dataset.payid && taskById(form.dataset.payid);
    const t = raw || await addPayment(fields); if (raw) Object.assign(payOf(raw), fields);
    // Repeats: no longer in the form (Dec 2026); set up repeating payments in the Forecast tab
    const every = '', cfg = payCfg(), had = null;
    if (every) { let nx = stepDate(fields.date ? D.fromISO(fields.date) : D.startOfDay(new Date()), every); while (nx < D.startOfDay(new Date())) nx = stepDate(nx, every);
      const rec = Object.assign(had || { id: uid(), src: t.id, until: '' }, { name: fields.payee || fields.what, dir: fields.dir, amount: fields.amount, every, next: had && had.every === every && had.next > D.toISO(nx) ? had.next : D.toISO(nx) });
      await setPayCfg({ recurring: had ? cfg.recurring : cfg.recurring.concat([rec]) }); }
    else if (had) await setPayCfg({ recurring: cfg.recurring.filter(r => r !== had) });
    save(); closeSheet(); render(); toast((raw ? 'Payment saved' : 'Payment added') + (every ? ' · repeats ' + EVERY_NAME[every].toLowerCase() + ' in the forecast' : ''), true);
  }

  /* ---- import rows from the cash-flow sheet ---- */
  // Blank dates carry down from the row above (as in the sheet). "Pending" or "Due" rows come in as Pending; the rest are already paid.
  // Rows copied from Excel: tabs between cells, a new line between rows. A cell with line breaks inside comes wrapped in quotes ("" is a quote).
  function tsvRows(text) {
    const t = String(text || ''), rows = []; let row = [], cell = '', i = 0, q = false;
    while (i < t.length) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i += 2; continue; } q = false; i++; continue; } cell += ch; i++; continue; }
      if (ch === '"' && cell === '') { q = true; i++; continue; }
      if (ch === '\t') { row.push(cell); cell = ''; i++; continue; }
      if (ch === '\r' || ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i += ch === '\r' && t[i + 1] === '\n' ? 2 : 1; continue; }
      cell += ch; i++;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function parseSheetRows(text) {
    const out = [], soon = D.toISO(D.addDays(new Date(), 7)); let lastDate = null, lastVendor = '', ctx = null, plan = false; out.skipped = 0;
    tsvRows(text).forEach(cells => {
      const c = cells.map(x => x.replace(/\s*[\r\n]+\s*/g, ' ').trim()); if (!c.some(Boolean)) return; // a cell with line breaks becomes one line
      if (/^date$/i.test(c[0])) return; // header
      const dt = sheetDate(c[0]);
      if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?$/i.test(c[0])) plan = true; // a month heading starts the sheet's forecast: the rest are plans, not payments
      if (plan) { if (isAmt(c[5]) || isAmt(c[6])) out.skipped++; return; }
      if (c[0]) { ctx = dt ? (dt > soon ? 'skip' : 'date') : /^(pending|due)\b/i.test(c[0]) ? 'pend' : 'skip'; if (dt) lastDate = dt; } // a month heading like "SEP", or a date more than a week ahead, is a forecast: skipped
      const pending = ctx === 'pend';
      if (!ctx || ctx === 'skip') { if (isAmt(c[5]) || isAmt(c[6])) out.skipped++; return; }
      const dep = isAmt(c[5]) ? toNum(c[5]) : NaN, chk = isAmt(c[6]) ? toNum(c[6]) : NaN, note = c[8] || '';
      const vendor = c[1] || (!c[0] && lastVendor && !(dep > 0 && !(chk > 0)) ? lastVendor : ''); if (c[1]) lastVendor = c[1]; else if (c[0]) lastVendor = ''; // money in with no vendor is head office funding: it never borrows a name
      if (!(dep > 0) && !(chk > 0)) return;
      if (/^rounding\b/i.test(c[4] || '') || /^rounding\b/i.test(c[1] || '')) { out.rounding = (out.rounding || 0) + 1; return; } // Excel's leftover decimals, not money
      const failed = dep > 0 && chk > 0 && Math.abs(dep - chk) < 0.01 && /not go through|didn.?t go through|did not go/i.test(note);
      const same = dep > 0 && chk > 0 && !failed && Math.abs(dep - chk) < 0.01, both = dep > 0 && chk > 0 && !failed && !same;
      const desc = c[4] || '', isRun = !!(c[3] && periodText(desc));
      out.push({ date: (pending ? '' : dt || lastDate || todayISO()), /* a Pending or Due row has no date until it's paid */ payee: vendor, check: c[2] || '', site: c[3] || '', what: desc, amount: both ? Math.abs(r2(chk - dep)) : (chk > 0 ? chk : dep), twice: same, dir: (chk > 0 && !(both && dep > chk)) ? 'out' : 'in',
        status: pending ? 'req' : (dt || lastDate || '') > todayISO() ? 'sched' : 'paid', /* dated after today: set up with the bank, not paid yet */ receipt: /need receipt/i.test(note) ? 'no' : 'yes', failed, note: note.replace(/need receipt/i, '').replace(/^[\s;,.-]+|[\s;,.-]+$/g, '') + (pending && c[0] ? (note ? '; ' : '') + c[0] : ''), run: isRun ? periodText(desc) : '' });
    });
    // One payroll per pay date: rows paid that day for an earlier period (a missed payment paid late) are added lines
    const byDate = {}; out.filter(r => r.run).forEach(r => { (byDate[r.date] = byDate[r.date] || {})[r.run] = ((byDate[r.date] || {})[r.run] || 0) + 1; });
    out.filter(r => r.run).forEach(r => { const m = Object.entries(byDate[r.date]).sort((a, b) => b[1] - a[1])[0][0]; if (r.run === m) return; const a = periodDates(r.run, r.date), z = periodDates(m, r.date); if (!(a && z && a.end.getTime() === z.end.getTime())) r.extra = true; r.run = m; });
    // a payroll's main pay date is the one with the most people; lines paid on other days (a top-up a week later) are added lines
    const runDay = {}; out.filter(r => r.run).forEach(r => { const k = r.run; runDay[k] = runDay[k] || {}; runDay[k][r.date] = (runDay[k][r.date] || 0) + 1; });
    out.filter(r => r.run && !r.extra).forEach(r => { const main = Object.entries(runDay[r.run]).sort((a, b) => b[1] - a[1])[0][0]; if (r.date !== main) r.extra = true; });
    // a failed transfer that was paid again further down is done
    out.forEach(r => { if (r.failed && out.some(o => o !== r && !o.failed && o.payee === r.payee && Math.abs(o.amount - r.amount) < 0.01 && o.date >= r.date)) r.redone = true; });
    return out;
  }
  // Rows already in Tally are skipped. A row matches one payment in Tally with the same date (or both pending), column and amount,
  // and the same vendor or description (a blank vendor matches any). Each payment in Tally matches once, so two equal rows on one day both count.
  function importFresh(rows) {
    const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), pool = pays().map(x => x.p);
    const amtEq = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.005;
    const who = (p, r) => !r.payee || !p.payee || norm(p.payee) === norm(r.payee) || norm(p.what) === norm(r.what);
    const take = test => { const i = pool.findIndex(test); if (i < 0) return false; pool.splice(i, 1); return true; };
    // 1. the same row: same amount, same date (or both Pending), same person
    let left = rows.filter(r => !take(p => p.dir === r.dir && amtEq(p.amount, r.amount) && (r.date ? p.date === r.date : !isPaid(p) && !isSched(p)) && who(p, r)));
    // 2. the same payment with its date moved a few days, in either place (same person, same amount)
    left = left.filter(r => !(r.date && (r.payee || r.what) && take(p => p.dir === r.dir && amtEq(p.amount, r.amount) && p.date && near(p.date, r.date, 4) && (norm(p.payee) && norm(p.payee) === norm(r.payee) || norm(p.what) && norm(p.what) === norm(r.what)))));
    // 3. bank fees written as several lines in one place and one line in the other (105 + 52.50 = 157.50)
    const fee = r => isFeePay(r) || /charges|tt corr|bank fee/i.test((r.payee || '') + ' ' + (r.what || ''));
    const days = [...new Set(left.filter(r => r.date && fee(r)).map(r => r.date))];
    days.forEach(d => {
      const mine = left.filter(r => r.date === d && fee(r)), tot = mine.reduce((s, r) => s + (Number(r.amount) || 0), 0);
      const one = pool.findIndex(p => isFeePay(p) && p.date && near(p.date, d, 1) && amtEq(p.amount, tot));
      if (mine.length > 1 && one >= 0) { pool.splice(one, 1); left = left.filter(r => !mine.includes(r)); return; }
      mine.forEach(r => { const pp = pool.filter(p => isFeePay(p) && p.date === d), ps = pp.reduce((s, p) => s + (Number(p.amount) || 0), 0);
        if (pp.length > 1 && amtEq(ps, r.amount)) { pp.forEach(p => pool.splice(pool.indexOf(p), 1)); left = left.filter(x => x !== r); } });
    });
    return left;
  }
  function openImport() {
    $('#sheet').innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="piTitle"><div class="sheet-head"><h2 id="piTitle">Import from your sheet</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body prform">' +
      '<ol class="howto"><li>In Excel, select rows from the <b>Date</b> column across to the <b>notes</b> column (A to I).</li><li>Press <b>Ctrl+C</b>.</li><li>Click the box below and press <b>Ctrl+V</b>.</li></ol>' +
      '<p class="hint">Rows marked Pending or Due come in as Pending. Rows dated after today come in as Scheduled; everything else comes in as already paid. Rows already in Tally are skipped, so pasting the same rows twice is safe. That includes a payment dated a few days differently, and bank fees written as several lines in one place and one in the other. You see the new rows and can untick any before they’re added. The data is scrambled on this device before it syncs.</p>' +
      '<div class="field"><label for="pi_rows">Rows from the sheet</label><textarea class="ctl" id="pi_rows" rows="10"></textarea></div>' +
      '<div class="hint" id="piSum"></div><div class="pform-acts"><button type="button" class="chipbtn solid" data-payimportgo="1">Import</button><button type="button" class="chipbtn" data-close="1">Cancel</button><span class="hint" id="piMsg"></span></div></div></div>';
    $('#sheet').hidden = false; setTimeout(() => $('#pi_rows') && $('#pi_rows').focus(), 30);
  }
  function importSum() {
    const el = $('#piSum'); if (!el) return;
    const rows = parseSheetRows($('#pi_rows').value), fresh = importFresh(rows);
    const runs = new Set(fresh.filter(r => r.run).map(r => r.run)).size, tp = fresh.filter(r => r.status === 'req').length, bad = fresh.filter(r => r.failed && !r.redone).length;
    const list = fresh.length ? '<p class="hint" style="margin-top:8px">Untick anything Tally already has under a different name or date.</p><div class="plist impl">' + fresh.slice(0, 400).map((r, i) => '<label class="prow"><input type="checkbox" class="pchk" data-imp="' + i + '" checked><span class="pdate">' + esc(r.date ? payDate(r.date) : 'Pending') + '</span><span class="pmain"><span class="pwho">' + esc(r.payee || r.what || '') + '</span><span class="psub">' + esc([r.payee ? r.what : '', r.site].filter(Boolean).join(' · ')) + '</span></span><span class="pamt' + (r.dir === 'in' ? ' in' : '') + '">' + (r.dir === 'in' ? '+' : '') + money(r.amount) + '</span></label>').join('') + '</div>' : '';
    el.innerHTML = rows.length ? list + '<b>' + fresh.length + ' to import</b>' + (rows.length > fresh.length ? ' (' + (rows.length - fresh.length) + ' already in Tally)' : '') + ' · ' + runs + ' payroll' + (runs === 1 ? '' : 's') + ' · ' + tp + ' pending' + (bad ? ' · ' + bad + ' didn’t go through' : '') + (rows.skipped ? ' · ' + rows.skipped + ' skipped (forecast rows, or no date above them)' : '') + (rows.rounding ? ' · ' + rows.rounding + ' rounding rows left out' : '') + ' · out AED ' + money(fresh.filter(r => r.dir === 'out').reduce((s, r) => s + r.amount, 0)) + ', in AED ' + money(fresh.filter(r => r.dir === 'in').reduce((s, r) => s + r.amount, 0)) : '';
  }
  async function saveImport() {
    const all = importFresh(parseSheetRows($('#pi_rows').value)), off = new Set([...document.querySelectorAll('[data-imp]')].filter(b => !b.checked).map(b => +b.dataset.imp));
    const rows = all.filter((r, i) => !off.has(i));
    if (!rows.length) { $('#piMsg').textContent = 'Nothing new to import.'; return; }
    if (!(await needVault())) return;
    $('#piMsg').textContent = 'Importing…'; snapshot();
    for (const r of rows) await addPayment(r);
    save(); closeSheet(); ui.payTab = 'all'; render(); toast(rows.length + ' rows imported', true);
  }

  // Re-draw without jumping: the page and the sheet stay where you were
  function keepScroll(fn) {
    const c = $('#content'), w = $('.sheetwrap'), y = c ? c.scrollTop : 0, wy = w ? w.scrollTop : 0, wx = w ? w.scrollLeft : 0;
    fn();
    const c2 = $('#content'), w2 = $('.sheetwrap'); if (c2) c2.scrollTop = y; if (w2) { w2.scrollTop = wy; w2.scrollLeft = wx; }
  }
  function bindPay() {
    if (!PAY_ON) return;
    const go = () => needVault().then(ok => { if (ok) render(); });
    $('#content').addEventListener('mousemove', e => {
      const hit = e.target.closest && e.target.closest('.fcsvg .fchit'), tip = $('.fctip'); if (!tip) return;
      if (!hit) { tip.hidden = true; document.querySelectorAll('.fcsvg .fchit.on').forEach(x => x.classList.remove('on')); return; }
      document.querySelectorAll('.fcsvg .fchit.on').forEach(x => x !== hit && x.classList.remove('on')); hit.classList.add('on');
      const [t, ...ls] = hit.dataset.tip.split('|'); tip.innerHTML = '<b>' + t + '</b>' + ls.map(l => '<span>' + l + '</span>').join('');
      tip.hidden = false; const box = $('.fcdash').getBoundingClientRect(); tip.style.left = Math.min(box.width - 180, e.clientX - box.left + 14) + 'px'; tip.style.top = (e.clientY - box.top + 14) + 'px';
    });
    $('#content').addEventListener('mousedown', e => { if (e.shiftKey && e.target.matches && e.target.matches('[data-paysel]')) e.preventDefault(); }); // no text highlighting on Shift-click
    $('#content').addEventListener('click', e => {
      if (ui.view !== 'payments') return;
      const b = e.target.closest('[data-payunlock],[data-paytab],[data-paybottom],[data-paynew],[data-payimport],[data-paybasket],[data-payedit],[data-paynext],[data-paysel],[data-paysel-clear],[data-paystatus],[data-paycopy],[data-paycopynew],[data-payxlupto],[data-payopen],[data-payrunall],[data-paymore],[data-payselall],[data-paydelsel],[data-rosteraz],[data-bankcheck],[data-banktexts],[data-ssel],[data-spendopen],[data-sheetmore],[data-sadd],[data-sdel],[data-runmore],[data-payroster],[data-payrosterimport],[data-rosteropen],[data-recedit],[data-recfind],[data-paymonth],[data-sheetyear]'); if (!b) return;
      const d = b.dataset;
      if (d.payunlock) return go();
      if (!vault.key) return go();
      if (d.paytab) { ui.payTab = d.paytab; ui.paySel = new Set(); renderMain(); if (d.paytab === 'sheet') requestAnimationFrame(() => { const w = $('.sheetwrap'); if (w) w.scrollTop = w.scrollHeight; }); return; } // the sheet opens at the bottom: scheduled and pending
      if (d.paybottom) { const c = $('#content'), w = $('.sheetwrap'); if (w) w.scrollTo({ top: w.scrollHeight, behavior: 'smooth' }); c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' }); return; }
      if (d.paynew) return openPayForm(null);
      if (d.payimport) return openImport();
      if (d.paybasket !== undefined) return openBasket(d.paybasket || d.kind);
      if (d.payroster) return openRoster();
      if (d.payrosterimport) return openRosterImport();
      if (d.recedit) return openRecurring();
      if (d.recfind) return openRecFind();
      if (d.rosteropen) { if (Date.now() - (ui.rhDone || 0) < 500) return; return openStory(d.rosteropen); } // not right after a hold-and-drag
      if (d.payedit) return openPayForm(d.payedit);
      if (d.paysel) { // Shift-click ticks (or unticks) everything between the last box you clicked and this one
        const boxes = [...document.querySelectorAll('#content [data-paysel]')].map(x => x.dataset.paysel), i = boxes.indexOf(d.paysel), j = boxes.indexOf(ui.payLast);
        const ids = e.shiftKey && j >= 0 && i >= 0 ? boxes.slice(Math.min(i, j), Math.max(i, j) + 1) : [d.paysel];
        ids.forEach(id => b.checked ? ui.paySel.add(id) : ui.paySel.delete(id)); ui.payLast = d.paysel;
        const y = $('#content').scrollTop; renderMain(); $('#content').scrollTop = y; return;
      }
      if (d.payselClear) { ui.paySel = new Set(); renderMain(); return; }
      if (d.ssel) { // Sheet: click a pending row's grip to pick it, Shift-click for everything in between
        const ids = [...document.querySelectorAll('#content [data-ssel]')].map(x => x.dataset.ssel), i = ids.indexOf(d.ssel), j = ids.indexOf(ui.payLast);
        if (e.shiftKey && j >= 0 && i >= 0) ids.slice(Math.min(i, j), Math.max(i, j) + 1).forEach(id => ui.paySel.add(id));
        else if (ui.paySel.has(d.ssel)) ui.paySel.delete(d.ssel); else ui.paySel.add(d.ssel);
        ui.payLast = d.ssel; keepScroll(renderMain); return;
      }
      if (d.bankcheck) return openBankCheck();
      if (d.banktexts) return openBankTexts();
      if (d.spendopen !== undefined) { ui.spendOpen = ui.spendOpen === d.spendopen ? null : d.spendopen; const y = $('#content').scrollTop; renderMain(); $('#content').scrollTop = y; return; }
      if (d.rosteraz) { (async () => { snapshot(); await setPayCfg({ rosterSort: 'alpha' }); renderMain(); toast('Payroll order: A–Z', true); })(); return; }
      if (d.sheetyear) { ui.sheetYear = d.sheetyear; ui.sheetLimit = 150; ui.payFind = ''; renderMain(); return; }
      if (d.sheetmore) { ui.sheetLimit = (ui.sheetLimit || 150) + 300; renderMain(); return; }
      if (d.sadd) { (async () => { snapshot(); const t = await addPayment({ status: d.sadd, date: d.sadd === 'paid' ? todayISO() : '' }); save(); ui.payFind = ''; renderMain(); const f = document.querySelector('tr[data-sid="' + t.id + '"] .s-payee'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } })(); return; }
      if (d.sdel) { if (!b.dataset.sure) { b.dataset.sure = '1'; b.classList.add('danger-btn'); b.title = 'Click again to delete'; return; } const t = taskById(d.sdel); if (t) { snapshot(); trashTask(t); save(); renderMain(); toast('Row moved to Recently deleted', true); } return; }
      if (d.payselall) { const ids = ui.payShown || []; if (b.checked) ids.forEach(id => ui.paySel.add(id)); else ids.forEach(id => ui.paySel.delete(id)); renderMain(); return; }
      if (d.paydelsel) {
        if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Click again to delete ' + ui.paySel.size; return; }
        const xs = S.tasks.filter(t => isPay(t) && ui.paySel.has(t.id)); snapshot(); xs.forEach(t => trashTask(t)); ui.paySel = new Set(); save(); render(); toast(xs.length + ' payment' + (xs.length === 1 ? '' : 's') + ' moved to Recently deleted', true); return;
      }
      if (d.paymonth) { const op = ui.payOpenM || (ui.payOpenM = new Set());
        if (d.paymonth === 'all') { const ks = new Set(pays().map(x => 'm:' + ((x.p.date || '').slice(0, 7) || 'none'))); ks.add('m:pend'); pays().forEach(x => x.p.date && ks.add('y:' + x.p.date.slice(0, 4))); ui.payOpenM = ks; }
        else if (d.paymonth === 'none') ui.payOpenM = new Set();
        else op.has(d.paymonth) ? op.delete(d.paymonth) : op.add(d.paymonth);
        const y = $('#content').scrollTop; renderMain(); $('#content').scrollTop = y; return; }
      if (d.paymore) { ui.payLimit = (ui.payLimit || 200) + 300; renderMain(); return; }
      if (d.runmore) { ui.runLimit = (ui.runLimit || 12) + 24; renderMain(); return; }
      if (d.payopen) { ui.payOpen = ui.payOpen === d.payopen ? null : d.payopen; renderMain(); return; }
      const set = (xs, st) => { if (!xs.length) return; snapshot(); xs.forEach(x => { if (st === 'paid' && !isPaid(x.p)) { x.p.was = x.p.date || ''; x.p.date = todayISO(); } else if (st !== 'paid' && isPaid(x.p) && x.p.was !== undefined) { x.p.date = x.p.was; delete x.p.was; } if (st === 'sched' && !x.p.date) x.p.date = todayISO(); x.p.status = st; }); /* marked paid: paid today */ save(); render(); toast(xs.length + ' marked ' + PAY_NAME[st], true); };
      if (d.paynext) { const t = taskById(d.paynext), p = t && payOf(t); if (p) set([{ p }], isPaid(p) ? 'req' : 'paid'); return; } // Scheduled or Pending → Paid now; Paid → Pending
      if (d.paystatus) { set(pays().filter(x => ui.paySel.has(x.t.id)), d.paystatus); ui.paySel = new Set(); renderMain(); return; }
      if (d.payrunall) { set(pays().filter(x => x.p.run === d.payrunall && !x.p.failed && !isPaid(x.p)), d.to); return; }
      if (d.paycopynew) { payCopyNew(); return; }
      if (d.payxlupto) { openXlUpTo(); return; }
      if (d.paycopy) { const all = pays(); payCopy(d.paycopy === 'sel' ? all.filter(x => ui.paySel.has(x.t.id)) : d.paycopy === 'run' ? all.filter(x => x.p.run === d.name) : payFilter(d.paycopy, all)); return; }
    });
    // Pending: drag a row to change the order (saved with the payment)
    const content = $('#content');
    const DRAG = '.prow[data-pdrag], .prow[data-rdrag], tr[data-rdrag], tr[data-pdrag]';
    const dragKey = el => el.dataset.pdrag ? 'p:' + el.dataset.pdrag : 'r:' + el.dataset.rdrag;
    content.addEventListener('dragstart', e => { const r = ui.view === 'payments' && e.target.closest && e.target.closest(DRAG); if (!r) return; ui.payDrag = { key: dragKey(r), kind: r.dataset.pdrag ? 'p' : 'r', box: r.parentElement }; r.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', ui.payDrag.key); e.dataTransfer.effectAllowed = 'move'; } catch (err) { } });
    const clearMarks = () => document.querySelectorAll('.drop-before,.drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
    content.addEventListener('dragover', e => {
      const d = ui.payDrag; if (!d) return; const r = e.target.closest(DRAG); if (!r || r.parentElement !== d.box) return;
      e.preventDefault(); clearMarks(); if (dragKey(r) !== d.key) r.classList.add(e.clientY > r.getBoundingClientRect().top + r.offsetHeight / 2 ? 'drop-after' : 'drop-before');
    });
    content.addEventListener('drop', e => {
      const d = ui.payDrag; if (!d) return; const r = e.target.closest(DRAG); if (!r || r.parentElement !== d.box) return; e.preventDefault();
      const after = r.classList.contains('drop-after'), order = [...new Set([...d.box.children].filter(x => x.matches(DRAG)).map(dragKey))];
      // dragging one of the rows you picked moves all the picked ones in this list, in their order
      const moving = d.kind === 'p' && ui.paySel && ui.paySel.has(d.key.slice(2)) ? order.filter(k => ui.paySel.has(k.slice(2))) : [d.key];
      if (moving.includes(dragKey(r))) { ui.payDrag = null; clearMarks(); return; }
      const keys = order.filter(k => !moving.includes(k));
      keys.splice(keys.indexOf(dragKey(r)) + (after ? 1 : 0), 0, ...moving);
      ui.payDrag = null; clearMarks();
      if (d.kind === 'p') { snapshot(); keys.forEach((k, i) => { const t = taskById(k.slice(2)), p = t && payOf(t); if (p) p.order = i; }); save(); keepScroll(renderMain); if (moving.length > 1) toast(moving.length + ' rows moved', true); }
      else rosterReorder(keys.map(k => k.slice(2)));
    });
    // Roster: hold the mouse button on a person (about a quarter second), then drag up or down; let go to drop
    let rh = null;
    const rhStop = () => { if (!rh) return; clearTimeout(rh.t); if (rh.on) { rh.tr.classList.remove('dragging'); document.body.classList.remove('rdragging'); ui.rhDone = Date.now(); } clearMarks(); rh = null; };
    content.addEventListener('pointerdown', e => {
      if (ui.view !== 'payments' || e.button !== 0) return; const tr = e.target.closest && e.target.closest('tbody tr[data-rdrag]'); if (!tr) return;
      rhStop(); const me = rh = { tr, x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
      me.t = setTimeout(() => { if (rh !== me) return; me.on = true; tr.classList.add('dragging'); document.body.classList.add('rdragging'); try { tr.setPointerCapture(me.id); } catch (err) { } }, 250);
    });
    content.addEventListener('pointermove', e => {
      if (!rh || e.pointerId !== rh.id) return;
      if (!rh.on) { if (Math.abs(e.clientY - rh.y) > 6 || Math.abs(e.clientX - rh.x) > 6) rhStop(); return; } // moved before the hold: not a drag
      e.preventDefault(); clearMarks();
      const box = content.getBoundingClientRect(); if (e.clientY < box.top + 50) content.scrollTop -= 14; else if (e.clientY > box.bottom - 50) content.scrollTop += 14;
      const over = [...rh.tr.parentElement.querySelectorAll('tr[data-rdrag]')].find(r => { const b = r.getBoundingClientRect(); return e.clientY >= b.top && e.clientY < b.bottom; });
      if (over && over !== rh.tr) over.classList.add(e.clientY > over.getBoundingClientRect().top + over.offsetHeight / 2 ? 'drop-after' : 'drop-before');
    });
    content.addEventListener('pointerup', e => {
      if (!rh || e.pointerId !== rh.id) return; const h = rh, mark = h.on && h.tr.parentElement.querySelector('.drop-before, .drop-after');
      const names = mark ? [...h.tr.parentElement.querySelectorAll('tr[data-rdrag]')].map(r => r.dataset.rdrag).filter(n => n !== h.tr.dataset.rdrag) : null;
      if (names) names.splice(names.indexOf(mark.dataset.rdrag) + (mark.classList.contains('drop-after') ? 1 : 0), 0, h.tr.dataset.rdrag);
      rhStop(); if (names) rosterReorder(names);
    });
    content.addEventListener('pointercancel', rhStop);
    content.addEventListener('dragend', () => { if (!ui.payDrag) return; ui.payDrag = null; clearMarks(); document.querySelectorAll('.dragging').forEach(x => x.classList.remove('dragging')); });
    $('#content').addEventListener('input', e => { if (e.target.id === 'payFind') { ui.payFind = e.target.value; ui.paySel = new Set(); const pos = e.target.selectionStart; renderMain(); const f = $('#payFind'); if (f) { f.focus(); f.setSelectionRange(pos, pos); } } });
    $('#content').addEventListener('change', e => {
      if (!e.target.closest || !e.target.closest('table.sheet')) return;
      sheetCell(e.target);
      setTimeout(() => { const a = document.activeElement, tr = a && a.closest && a.closest('tr[data-sid]'), cls = tr && [...a.classList].find(c => c.startsWith('s-')), id = tr && tr.dataset.sid, wrap = $('.sheetwrap'), top = wrap ? wrap.scrollTop : 0, y = $('#content').scrollTop;
        renderMain(); $('#content').scrollTop = y; if ($('.sheetwrap')) $('.sheetwrap').scrollTop = top; if (id && cls) { const n = document.querySelector('tr[data-sid="' + id + '"] .' + cls); if (n) n.focus(); } }, 0);
    });
    $('#content').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest && e.target.closest('table.sheet') && e.target.matches('input')) { e.preventDefault(); const tr = e.target.closest('tr'), cls = [...e.target.classList].find(c => c.startsWith('s-')), nx = tr.nextElementSibling; e.target.blur(); if (nx && cls && $('.' + cls, nx)) $('.' + cls, nx).focus(); } });
    $('#content').addEventListener('change', async e => {
      if (e.target.id === 'fcMonths') { ui.fcMonths = +e.target.value; renderMain(); }
      if (e.target.id === 'spBy') { ui.spendBy = e.target.value; ui.spendOpen = null; renderMain(); }
      if (e.target.id === 'spPer') { ui.spendPer = e.target.value; renderMain(); }
      if (e.target.id === 'fcBal') { const v = e.target.value.trim(), n = toNum(v); if (!(await needVault())) return; await setPayCfg({ balance: v === '' ? null : n, balanceDate: todayISO() }); renderMain(); }
    });
    $('#content').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'fcBal') e.target.blur(); });
    $('#sheet').addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-paysave]')) return savePayForm();
      if (t.closest('[data-payimportgo]')) return saveImport();
      if (t.closest('[data-bsave]')) return basketSave(t.closest('[data-bsave]').dataset.bsave);
      if (t.closest('[data-badd]')) { const tb = $('#bkRows'); tb.insertAdjacentHTML('beforeend', basketRowHtml({ on: true, payee: '', site: '', amount: '', what: '', info: '' }, tb.children.length)); $('.b-payee', tb.lastElementChild).focus(); basketSum(); return; }
      if (t.closest('[data-brm]')) { t.closest('tr').remove(); basketSum(); return; }
      if (t.closest('[data-badj]')) { const tr = t.closest('tr'); tr.insertAdjacentHTML('afterend', basketRowHtml({ on: true, payee: $('.b-payee', tr).value, site: $('.b-site', tr).value, amount: '', what: '', info: 'Adjustment' }, 0)); const nr = tr.nextElementSibling; nr.classList.add('badj'); $('.b-what', nr).placeholder = 'what it’s for, e.g. expense report'; $('.b-amt', nr).focus(); basketSum(); return; }
      if (t.closest('[data-bpaste]')) { $('#bkPaste').hidden = !$('#bkPaste').hidden; if (!$('#bkPaste').hidden) $('#bk_paste').focus(); return; }
      if (t.closest('[data-bpasteadd]')) { const txt = $('#bk_paste').value, rs = parseRunLines(txt), tb = $('#bkRows'); rs.forEach(r => tb.insertAdjacentHTML('beforeend', basketRowHtml(Object.assign({ on: true, info: '' }, r), tb.children.length))); if (!$('#bk_name').value) { const first = (txt.split(/\r?\n/).find(l => l.split('\t').length >= 7) || '').split('\t'); const pt = periodText(first[4] || ''); if (pt) $('#bk_name').value = pt; const d = sheetDate(first[0] || ''); if (d) $('#bk_date').value = d; } $('#bk_paste').value = ''; $('#bkPaste').hidden = true; basketSum(); toast(rs.length + ' lines added'); return; }
      if (t.closest('[data-rosterimportgo]')) return rosterImportSave();
      if (t.closest('[data-radd]')) { $('#roRows').insertAdjacentHTML('beforeend', rosterRowHtml({ freq: '2w' })); $('.r-name', $('#roRows').lastElementChild).focus(); return; }
      if (t.closest('[data-rrm]')) { t.closest('tr').remove(); rosterSum(); return; }
      if (t.closest('[data-rsave]')) return rosterSave(t.closest('[data-rsave]').dataset.rsave);
      if (t.closest('[data-hadd]')) { const tb = $('#stRows'), rs = storyRead(), lastE = rs[rs.length - 1] || {}; tb.insertAdjacentHTML('beforeend', storyRowHtml({ date: todayISO(), kind: 'raise', usd: lastE.kind === 'left' ? 0 : lastE.usd, housing: lastE.kind === 'left' ? 0 : lastE.housing })); $('.h-usd', tb.lastElementChild).focus(); storyCalc(); return; }
      if (t.closest('[data-hrm]')) { t.closest('tr').remove(); storyCalc(); return; }
      if (t.closest('[data-hsave]')) return storySave();
      if (t.closest('[data-cadd]')) { $('#reRows').insertAdjacentHTML('beforeend', recRowHtml({})); $('.c-name', $('#reRows').lastElementChild).focus(); return; }
      if (t.closest('[data-crm]')) { t.closest('tr').remove(); return; }
      if (t.closest('[data-csave]')) return recSave();
      if (t.closest('[data-bcpaste]')) { const v = $('#bc_rows').value; bankLoad(v.includes('\t') ? v.split(/\r?\n/).map(l => l.split('\t')) : csvRows(v)); return; }
      const bc = t.closest('[data-bcbal],[data-bcpaid],[data-bcadd],[data-bcaddall],[data-bcfee],[data-bcign]');
      if (bc && ui.bank && ui.bankRes) { (async () => {
        const st = ui.bank, r = ui.bankRes, d = bc.dataset; snapshot();
        if (d.bcbal) { await setPayCfg({ balance: st.bal, balanceDate: st.balDate || st.to }); toast('Bank balance set to AED ' + money(st.bal)); }
        if (d.bcpaid) { const m = r.toPaid[+d.bcpaid]; m.xs.forEach(x => { x.p.status = 'paid'; x.p.date = m.t.date; }); save(); toast(m.xs.length + ' marked paid on ' + payDate(m.t.date), true); }
        if (d.bcadd) { const tx = r.bankOnly[+d.bcadd], ho = tx.inn > 0 && /^money in$/i.test(tx.text) ? headOffice() : null; await addPayment({ date: tx.date, payee: ho ? ho.payee : '', what: ho ? ho.what : tx.text, site: ho ? ho.site : '', amount: tx.inn > 0 ? tx.inn : tx.out, dir: tx.inn > 0 ? 'in' : 'out', status: 'paid', note: tx.ref }); save(); toast('Added to Tally', true); }
        if (d.bcaddall) { for (const tx of r.bankOnly) { const ho = tx.inn > 0 && /^money in$/i.test(tx.text) ? headOffice() : null, f = !ho && (isFeeLine(tx) || /charges|tt corr|fee|value added tax/i.test(tx.text)); await addPayment({ date: tx.date, payee: ho ? ho.payee : f ? feeVendor() : '', what: ho ? ho.what : f ? 'bank fees' : tx.text, site: ho ? ho.site : '', amount: tx.inn > 0 ? tx.inn : tx.out, dir: tx.inn > 0 ? 'in' : 'out', status: 'paid', note: f ? tx.text : tx.ref || '' }); } save(); toast(r.bankOnly.length + ' added to Tally', true); }
        if (d.bcign) { const tx = r.bankOnly[+d.bcign]; await setPayCfg({ bankIgnore: (payCfg().bankIgnore || []).concat([tx.k]).slice(-500) }); ui.bank = bankTextsSt(); if (!ui.bank) { closeSheet(); renderMain(); toast('Ignored', true); return; } toast('Ignored', true); }
        if (d.bcfee) { const f = r.fees.filter(f => !f.ok)[+d.bcfee]; await addPayment({ date: f.d, payee: feeVendor(), what: 'bank fees', amount: r2(f.amt - (f.have || 0)), dir: 'out', status: 'paid' }); save(); toast('Bank fees added', true); }
        bankRender(); renderMain();
      })(); return; }
      if (t.closest('[data-rfgo]')) { const bx = [...document.querySelectorAll('[data-rf]')], pick = bx.filter(x => x.checked).map(x => ui.recFound[+x.dataset.rf]), skip = bx.filter(x => !x.checked).map(x => recKey(ui.recFound[+x.dataset.rf])); (async () => { if (skip.length) await setPayCfg({ recIgnore: [...new Set((payCfg().recIgnore || []).concat(skip))] }); if (pick.length) openRecurring(pick); else { closeSheet(); renderMain(); toast('Got it: those won’t be suggested again'); } })(); return; }
      const del = t.closest('[data-paydel]');
      if (del) {
        if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Click again to delete'; return; }
        const x = taskById(del.dataset.paydel); if (x) { snapshot(); trashTask(x); save(); } closeSheet(); render(); toast('Payment moved to Recently deleted', true);
      }
    });
    $('#sheet').addEventListener('input', e => {
      if (e.target.closest('#bkRows')) basketSum();
      if (e.target.closest('#roRows') || e.target.id === 'ro_rate') rosterSum();
      if (e.target.closest('#stRows')) storyCalc();
      if (e.target.id === 'pi_rows') importSum();
      if (e.target.id === 'ri_rows') rosterImportSum();
    });
    $('#sheet').addEventListener('change', e => { if (e.target.id === 'bc_file' && e.target.files[0]) { const f = e.target.files[0]; $('#bcMsg').textContent = 'Reading…'; (/\.xlsx$/i.test(f.name) ? readXlsx(f) : f.text().then(csvRows)).then(bankLoad).catch(() => { $('#bcMsg').textContent = 'I couldn’t read that file. Try copying the rows and pasting them instead.'; }); e.target.value = ''; } });
    $('#sheet').addEventListener('change', e => { if (e.target.closest('#bkRows')) basketSum(); if (e.target.closest('#roRows')) rosterSum(); if (e.target.closest('#stRows')) storyCalc(); });
    $('#sheet').addEventListener('focusout', e => { if (e.target.matches('.b-amt, .r-usd, .r-housing, .c-amt, .h-usd, .h-housing')) { const n = toNum(e.target.value); if (isFinite(n) && !/aed|\/|mo/i.test(e.target.value)) e.target.value = money(n); } });
    $('#sheet').addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.matches('.pform input')) { e.preventDefault(); savePayForm(); }
      if (e.key === 'Enter' && e.target.matches('#bkRows input')) { e.preventDefault(); const tr = e.target.closest('tr'), nx = tr.nextElementSibling, cls = [...e.target.classList].find(c => c.startsWith('b-')); if (nx && cls) $('.' + cls, nx).focus(); } // Enter moves down a column, like Excel
    });
  }

  // ---- local file store (IndexedDB): originals + previews; synced to Supabase Storage when signed in
  let fdbP = null;
  function fdb() {
    if (!fdbP) fdbP = new Promise((res, rej) => { const r = indexedDB.open('tally-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    return fdbP;
  }
  async function fput(k, blob) { const db = await fdb(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(blob, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
  async function fget(k) { const db = await fdb(); return new Promise(res => { const r = db.transaction('files').objectStore('files').get(k); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); }
  async function fdel(k) { try { const db = await fdb(); db.transaction('files', 'readwrite').objectStore('files').delete(k); } catch (e) { } }
  const urlCache = {}, encUrls = new Set();
  // raw = true returns the stored bytes as they are (scrambled for locked items)
  async function blobFor(a, thumb, raw) {
    const key = a.id + (thumb ? '_t' : '');
    let b = await fget(key);
    if (!b && syncReady()) {
      try { const { data } = await sync.client.storage.from('attachments').download(sync.user.id + '/' + key); if (data) { b = data; fput(key, b); } } catch (e) { }
    }
    if (!b && thumb) return raw ? null : blobFor(a, false);
    if (b && a.enc && !raw) {
      if (!vault.key) return null;
      try { b = new Blob([await decBytes(new Uint8Array(await b.arrayBuffer()))], { type: thumb ? 'image/jpeg' : a.mime }); } catch (e) { return null; }
    }
    return b;
  }
  async function urlFor(a, thumb) {
    const key = a.id + (thumb ? '_t' : '');
    if (urlCache[key]) return urlCache[key];
    const b = await blobFor(a, thumb); if (!b) return null;
    if (a.enc) encUrls.add(key);
    return (urlCache[key] = URL.createObjectURL(b));
  }
  function hydrate(root) {
    (root || document).querySelectorAll('img[data-att]:not([data-done])').forEach(async img => {
      img.dataset.done = '1';
      const n = taskById(img.dataset.note); const a = n && (n.attachments || []).find(x => x.id === img.dataset.att);
      if (!a) return;
      const u = await urlFor(a, img.dataset.thumb === '1');
      if (u) img.src = u; else { const w = img.closest('.attwrap, .ncell'); if (w) w.classList.add('missing'); }
    });
  }

  // ---- making previews
  function loadImage(blob) { return new Promise((res, rej) => { const u = URL.createObjectURL(blob); const im = new Image(); im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); }; im.onerror = rej; im.src = u; }); }
  function canvasBlob(src, w, h, max, q, type) {
    const s = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(b => res(b), type || 'image/jpeg', q));
  }
  let pdfLib = null;
  async function loadPdf() {
    if (!pdfLib) { pdfLib = await import(new URL('vendor/pdf.min.mjs', location.href).href); pdfLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', location.href).href; }
    return pdfLib;
  }
  async function pdfPageCanvas(doc, n, size) {
    const page = await doc.getPage(n); const vp0 = page.getViewport({ scale: 1 }); const vp = page.getViewport({ scale: size / Math.max(vp0.width, vp0.height) });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: vp }).promise;
    return c;
  }
  async function pdfThumb(blob) {
    try {
      const lib = await loadPdf();
      const doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      const c = await pdfPageCanvas(doc, 1, 1000);
      const pages = doc.numPages; doc.destroy && doc.destroy();
      return { thumb: await new Promise(res => c.toBlob(b => res(b), 'image/jpeg', .82)), pages };
    } catch (e) { return { thumb: null, pages: null }; }
  }
  // Photos and PDFs get a preview; anything else (Word, Excel…) is kept as a plain file you can share or download
  const isMedia = a => a.mime === 'application/pdf' || (/^image\//.test(a.mime) && !/heic|heif/i.test(a.mime));
  const fileExt = a => ((a.name || '').match(/\.([a-z0-9]{1,5})$/i) || [, 'FILE'])[1].toUpperCase();
  const fileKind = a => { const x = fileExt(a); return /^DOC|^RTF|^ODT|^PAGES/.test(x) ? 'word' : /^XL|^CSV|^ODS|^NUMBERS/.test(x) ? 'excel' : /^PPT|^ODP|^KEY/.test(x) ? 'ppt' : 'other'; };
  const fileFace = (a, small) => '<span class="fface ' + fileKind(a) + (small ? ' small' : '') + '">' + I.note + '<b>' + esc(fileExt(a)) + '</b>' + (small ? '<em>' + esc(a.name) + '</em>' : '') + '</span>';
  // Add photos/PDFs (or any other file) to any item (note, document, task, event). Large photos are resized to 2400px so they sync quickly.
  async function addFiles(n, files, quiet) {
    n = taskById(n.id) || n;
    let added = 0, skipped = 0;
    for (const f of files) {
      const mime = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.(jpe?g)$/i.test(f.name) ? 'image/jpeg' : /\.png$/i.test(f.name) ? 'image/png' : 'application/octet-stream');
      if (f.size > 40 * 1048576) { skipped++; continue; }
      const a = { id: uid(), name: f.name || (mime === 'application/pdf' ? 'Document.pdf' : 'Photo.jpg'), mime, size: f.size };
      try {
        let full = f, thumb = null;
        if (mime === 'application/pdf') {
          const r = await pdfThumb(f); thumb = r.thumb; if (r.pages) a.pages = r.pages;
        } else if (!/^image\//.test(mime) || /heic|heif/i.test(mime)) {
          a.ocr = true; // a Word file, spreadsheet or anything else: kept as it is, no preview, not read for search
        } else {
          const im = await loadImage(f); a.w = im.naturalWidth; a.h = im.naturalHeight;
          const MAXD = n.type === 'daynote' ? 1600 : 2400; // journal photos are kept smaller
          if ((Math.max(a.w, a.h) > MAXD || f.size > (n.type === 'daynote' ? 1 : 3) * 1048576) && mime !== 'image/gif') { full = await canvasBlob(im, a.w, a.h, MAXD, n.type === 'daynote' ? .8 : .86) || f; a.mime = 'image/jpeg'; a.name = a.name.replace(/\.(png|jpe?g|webp|heic)$/i, '') + '.jpg'; }
          thumb = await canvasBlob(im, a.w, a.h, 800, .82);
        }
        a.size = full.size;
        if (n.locked && vault.key) {
          await fput(a.id, new Blob([await encBytes(new Uint8Array(await full.arrayBuffer()))]));
          if (thumb) await fput(a.id + '_t', new Blob([await encBytes(new Uint8Array(await thumb.arrayBuffer()))]));
          a.enc = true; a.ocr = true;
        } else { await fput(a.id, full); if (thumb) await fput(a.id + '_t', thumb); }
        if (thumb) a.thumb = true;
        n.attachments = (n.attachments || []).concat([a]); added++;
      } catch (e) { skipped++; }
    }
    touchNote(n); save();
    if (!quiet && skipped) toast(added + ' added. ' + skipped + ' skipped (files up to 40 MB).');
    uploadPending(); setTimeout(runOcr, 3000);
    return added;
  }
  const unfocusOl = () => { const a = document.activeElement; if (a && a.matches && a.matches('.ol-in')) a.blur(); };
  async function addFilesUI(n, files) {
    toast('Adding ' + files.length + ' file' + (files.length === 1 ? '' : 's') + '…');
    const k = await addFiles(n, files); unfocusOl(); render(); if (k) toast(k + ' file' + (k === 1 ? '' : 's') + ' added', true);
  }

  // ---- upload pending files to Supabase Storage (needs the storage setup once)
  let uploading = false, uploadErr = '';
  async function uploadPending() {
    if (uploading || !syncReady()) return;
    uploading = true;
    try {
      for (const n of allItems()) {
        for (const a of n.attachments || []) {
          for (const [key, flag] of [[a.id, 'up'], [a.id + '_t', 'upT']]) {
            if (a[flag] || (flag === 'upT' && !a.thumb)) continue;
            const b = await fget(key); if (!b) continue;
            const { error } = await sync.client.storage.from('attachments').upload(sync.user.id + '/' + key, b, { upsert: true, contentType: a.enc ? 'application/octet-stream' : flag === 'upT' ? 'image/jpeg' : a.mime });
            if (error) { uploadErr = error.message || String(error); throw error; }
            a[flag] = true; uploadErr = ''; save();
          }
        }
      }
    } catch (e) { } finally { uploading = false; if (paperView(ui.view)) renderMain(); }
  }
  const pendingUploads = () => S.tasks.reduce((s, n) => s + (n.attachments || []).filter(a => !a.up).length, 0);
  // Remove stored files nothing points to any more (after permanent delete or removing a file).
  async function gcFiles() {
    const keep = new Set();
    allItems().forEach(n => (n.attachments || []).forEach(a => { keep.add(a.id); keep.add(a.id + '_t'); }));
    try {
      const db = await fdb();
      const keys = await new Promise(res => { const r = db.transaction('files').objectStore('files').getAllKeys(); r.onsuccess = () => res(r.result || []); r.onerror = () => res([]); });
      keys.filter(k => !keep.has(k)).forEach(fdel);
    } catch (e) { }
    if (!syncReady() || !sync.meta.lastPull) return;
    try {
      const { data } = await sync.client.storage.from('attachments').list(sync.user.id, { limit: 1000 });
      const old = Date.now() - 30 * 86400000; // grace period, so a restored backup still finds its files
      const gone = (data || []).filter(o => o.id && !keep.has(o.name) && new Date(o.created_at || 0).getTime() < old).map(o => sync.user.id + '/' + o.name);
      if (gone.length) await sync.client.storage.from('attachments').remove(gone);
    } catch (e) { }
  }

  // ---- file tiles (used in notes, documents, tasks and events)
  function attGrid(t) {
    const all = t.attachments || []; if (!all.length) return '';
    const live = all.filter(a => !a.arch), old = all.filter(a => a.arch);
    return tiles(t, live, false) + (old.length ? '<details class="attarch"' + (ui.showArchFiles === t.id ? ' open' : '') + '><summary data-archsum="' + t.id + '">Archived files (' + old.length + ')</summary>' + tiles(t, old, true) + '</details>' : '');
  }
  function tiles(t, atts, arch) {
    if (!atts.length) return '';
    return '<div class="attgrid">' + atts.map(a => '<div class="attwrap' + (a.mime === 'application/pdf' ? ' pdf' : '') + (isMedia(a) ? '' : ' plain') + '"><button type="button" class="attopen" data-attopen="' + a.id + '" title="' + (isMedia(a) ? 'Open ' : 'Download ') + esc(a.name) + '">' + (isMedia(a) ? '<img alt="' + esc(a.name) + '" data-att="' + a.id + '" data-note="' + t.id + '" data-thumb="' + (isDoc(t) && a.mime !== 'application/pdf' ? '0' : '1') + '">' : fileFace(a)) + (a.mime === 'application/pdf' ? '<span class="pdftag">PDF' + (a.pages ? ' · ' + a.pages + ' p' : '') + '</span>' : '') + '</button><span class="attname">' + esc(a.name) + '</span><span class="attbtns"><button type="button" class="attact" data-attarch="' + a.id + '" aria-label="' + (arch ? 'Bring back ' : 'Archive ') + esc(a.name) + '" title="' + (arch ? 'Bring back' : 'Archive (keep it, but out of the way)') + '">' + (arch ? I.restore : I.archive) + '</button><button type="button" class="attact" data-attdel="' + a.id + '" aria-label="Remove ' + esc(a.name) + '" title="Delete">' + I.x + '</button></span></div>').join('') + '</div>';
  }
  const dropZone = small => '<div class="ndrop' + (small ? ' small' : '') + '" data-ndropzone="1">' + I.image + '<span>Drop photos, PDFs or other files here, paste with Ctrl+V, or <button type="button" class="linkbtn" data-pickfiles="1">choose files</button></span></div>';
  // For the task and event panels
  function attField(t) { return '<div class="field"><span class="field-label">Files</span>' + attGrid(t) + dropZone(true) + '</div>'; }
  async function removeAttachment(raw, attId) { unfocusOl(); snapshot(); raw.attachments = (raw.attachments || []).filter(a => a.id !== attId); touchNote(raw); save(); render(); toast('Removed', true); }

  // ---- expiry dates (documents and notes): one task "<name> expires" on the date, with a heads-up some time before
  // Whose and which: "Sam's passport", "car registration"
  // A name goes in front only when Tally named the document itself ("Aidan's Passport"); a title you wrote is used as is
  function docName(item) { const v = E(item), t = noteTitle(item), h = (v.holder || '').trim(), yours = v.title && !v.titleAuto && !KIND_NAMES.includes(v.title); return h && !yours && !isMe(h) && !t.toLowerCase().includes(h.toLowerCase()) ? h + '\u2019s ' + t : t; }
  // Linked task: once ticked off or deleted it stays that way, until the expiry date changes
  function linked(id, forDate, curFor) {
    if (!id) return { t: null, keep: false };
    const t = taskById(id);
    if (t && !t.done) return { t, keep: true };
    if (curFor === forDate && (t || S.trash.tasks.some(x => x.id === id))) return { t: null, keep: true };
    return { t: null, keep: false };
  }
  const LEADS = [[120, '4 months before'], [90, '3 months before'], [60, '2 months before'], [30, '1 month before'], [14, '2 weeks before'], [7, '1 week before'], [0, 'On the day only']];
  const leadOf = item => item.lead ?? 60;
  // Heads-ups for an expiry task (at 6am, not shown on the task): the chosen lead time, 1 week before, and the day itself
  const expTaskStages = t => [...new Set([t.lead ?? 60, 7, 0])].filter(d => d <= (t.lead ?? 60)).sort((a, b) => b - a).map(d => D.toISO(D.addDays(D.fromISO(t.due), -d)) + AM);
  function expTask(item) { const t = item.expTaskId && taskById(item.expTaskId); return t && !t.done ? t : null; }
  function placeExpTask(item) {
    const cur = expTask(item);
    if (!item.expires || item.expires < todayISO()) { if (cur) trashTask(cur); return; }
    const L = linked(item.expTaskId, item.expires, item.expTaskFor); if (!L.t && L.keep) return;
    let t = L.t; if (!t) { t = newTask({ renewFor: item.id, expFor: item.id }); item.expTaskId = t.id; }
    item.expTaskFor = item.expires;
    if (t.due !== item.expires || t.lead !== leadOf(item)) { t.due = item.expires; t.lead = leadOf(item); t.remindedFor = null; }
    const now = D.toLocalDT(new Date());
    t.reminder = expTaskStages(t).find(s => s > (t.remindedFor && t.remindedFor > now ? t.remindedFor : now)) || null;
    t.time = null; t.title = docName(item) + ' expires';
  }
  const retitleTasks = item => { if (item.expires) placeExpTask(item); };
  function setLead(item, days) { item.lead = days; placeExpTask(item); }
  function setExpiry(raw, iso) {
    raw.expires = iso || null;
    delete raw.reminder; delete raw.remindedFor; delete raw.renew;
    placeExpTask(raw);
  }
  const fmtLong = iso => { const d = D.fromISO(iso); return D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); };
  function expInfo(iso) {
    if (!iso) return null;
    const d = D.diffDays(D.fromISO(iso), D.fromISO(todayISO()));
    if (d < 0) return { cls: 'expired', text: 'Expired ' + fmtLong(iso) };
    if (d === 0) return { cls: 'expired', text: 'Expires today' };
    if (d <= 60) return { cls: 'soon', text: 'Expires in ' + d + ' day' + (d === 1 ? '' : 's') };
    return { cls: '', text: 'Expires ' + fmtLong(iso) };
  }
  function renewRow(t) {
    const et = expTask(t); if (!et) return '';
    return '<div class="renewrow"><span>' + I.bell + 'Remind me</span><select class="ctl" id="nLead" aria-label="When to remind you">' + LEADS.map(([d, n]) => '<option value="' + d + '"' + (leadOf(t) === d ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
      '<button type="button" class="linkbtn" data-openitem="' + et.id + '" title="Open the task">Open task</button></div>';
  }
  // Notes have no expiry date field. A license, visa or passport found in a note's photos or PDFs still gets its
  // "… expires" task (on the calendar and in tasks); the note just says what was found, with a way to undo it.
  function noteExpLine(raw) {
    const n = E(raw), rows = [];
    const row = (date, what, from, btn) => { const x = expInfo(date); return '<div class="nexp' + (x ? ' ' + x.cls : '') + '">' + I.cal + '<span><b>' + esc(what) + '</b>' + (from ? ' <span class="nexp-from">(' + esc(from) + ')</span>' : '') + ': ' + (x ? esc(x.text) : '') + '. ' + btn + '</span></div>'; };
    if (n.expires) rows.push(row(n.expires, docName(raw), '', '<button type="button" class="example" data-ndact="clearexp">Remove</button>'));
    (raw.expDocs || []).filter(e => !e.no).forEach(e => rows.push(row(e.date, expDocName(raw, e), e.k === 'note' ? 'from the note text' : e.file, '<button type="button" class="example" data-ndact="expno:' + esc(e.k) + '">Not right? Remove</button>')));
    if (!rows.length) return '';
    return '<div class="nexps"><div class="nexp-head">Expiry dates found · each one is on your calendar and tasks, with reminders</div>' + rows.join('') + '</div>';
  }
  function expField(t) {
    const x = expInfo(t.expires);
    return '<div class="field expfield"><label for="nExp">Expiry date</label><div class="row2"><input type="date" class="ctl" id="nExp" value="' + (t.expires || '') + '">' + (t.expires ? '<button type="button" class="chipbtn" data-ndact="clearexp">Clear</button>' : '') + '</div>' +
      (x ? '<span class="hint exphint ' + x.cls + '">' + esc(x.text) + (t.expAuto ? ' \u00b7 found in the photo, change it if it\u2019s wrong' : '') + '</span>' + renewRow(t) : '<span class="hint">Optional. You’ll get reminders before it expires, and it shows on the calendar.</span>') + '</div>';
  }

  // ---- spotting expiry dates in photo text and notes (passports, Emirates ID, visas, licenses, car registration)
  const MONS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function mkISO(y, mo, d) { if (y < 100) y += 2000; if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100)) return null; const dt = new Date(y, mo - 1, d); return dt.getMonth() === mo - 1 ? D.toISO(dt) : null; }
  // Reads a date at the start of s. Numbers like 05/03/2027 are day-first on UAE documents (dayFirst), month-first in your own typing.
  function readDate(s, dayFirst) {
    let m;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/))) return mkISO(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})\s?[-\/.]\s?(\d{1,2})\s?[-\/.]\s?(\d{4}|\d{2})(?!\d)/))) {
      const a = +m[1], b = +m[2];
      const [d, mo] = a > 12 ? [a, b] : b > 12 ? [b, a] : dayFirst ? [a, b] : [b, a];
      return mkISO(+m[3], mo, d);
    }
    if ((m = s.match(/^(\d{1,2})\s*[-\/.]?\s*([a-z]{3,9})\.?(?:\s*\/\s*[a-z]{3,9}\.?)?\s*[-\/.,]?\s*(\d{4}|\d{2})(?!\d)/i))) { const mo = MONS[m[2].slice(0, 3).toLowerCase()]; return mo ? mkISO(+m[3], mo, +m[1]) : null; }
    if ((m = s.match(/^([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})(?!\d)/i))) { const mo = MONS[m[1].slice(0, 3).toLowerCase()]; return mo ? mkISO(+m[3], mo, +m[2]) : null; }
    return null;
  }
  const EXP_WORDS = /(date\s+of\s+expiry|expiry\s+date|expiration\s+date|date\s+of\s+expiration|expiration|expiry|expires?|exp\.?(?=[\s:.])|valid\s+(?:until|till|thru|through|to)|validity)/gi;
  function expiryDatesIn(text, dayFirst) {
    const out = []; if (!text) return out;
    let m; EXP_WORDS.lastIndex = 0;
    while ((m = EXP_WORDS.exec(text))) {
      // Every date just after the word; the latest is the expiry (cards often print "Issue Date  Expiry Date"
      // with both dates on the line below, so the first date there is the issue date)
      const win = text.slice(m.index + m[0].length, m.index + m[0].length + 70), got = [];
      for (let i = 0; i < win.length; i++) {
        if (i && /[a-z0-9]/i.test(win[i - 1])) continue; // start at a word boundary
        const d = readDate(win.slice(i), dayFirst); if (d) got.push(d);
      }
      if (got.length) out.push(got.sort().pop());
    }
    // Passport machine-readable line: ...<birth YYMMDD><check><sex><expiry YYMMDD><check>
    const mrz = text.toUpperCase().replace(/[ \t]/g, '').match(/[A-Z0-9<]{9}\d[A-Z<]{3}\d{6}\d[MF<](\d{2})(\d{2})(\d{2})\d/);
    if (mrz) { const d = mkISO(2000 + +mrz[1], +mrz[2], +mrz[3]); if (d) out.push(d); }
    return out;
  }
  const KINDS = [[/passport|passeport|reisepass|여권|^P<[A-Z<]{3}/im, 'Passport'], [/establishment\s*card|immigration\s*(establishment\s*)?card|est(ablishment)?\.?\s*card\s*no/i, 'Establishment card'], [/labou?r\s*card|work\s*permit/i, 'Labour card'], [/ejari|tenancy\s*contract/i, 'Tenancy contract'], [/emirates\s*id|identity\s*card|resident\s*identity|بطاقة الهوية/i, 'Emirates ID'], [/driving\s*licen[cs]e|driver'?s?\s*licen[cs]e/i, 'Driver’s license'], [/trade\s*licen[cs]e|economic\s*licen[cs]e/i, 'Trade license'], [/vehicle|registration|mulkiya|traffic\s*plate/i, 'Car registration'], [/residen(ce|t)\s*(visa|permit)|entry\s*permit|\bvisa\b/i, 'Visa'], [/insurance/i, 'Insurance']];
  const guessKind = text => { for (const [re, name] of KINDS) if (re.test(text)) return name; return ''; };
  const KIND_NAMES = KINDS.map(k => k[1]);
  const COUNTRY = { USA: 'US', KOR: 'Korean', ARE: 'UAE', GBR: 'UK', IND: 'Indian', PHL: 'Philippine', PAK: 'Pakistani', CAN: 'Canadian', AUS: 'Australian', NZL: 'New Zealand', JPN: 'Japanese', CHN: 'Chinese', FRA: 'French', DEU: 'German', D: 'German', ITA: 'Italian', ESP: 'Spanish', IRL: 'Irish', EGY: 'Egyptian', JOR: 'Jordanian', LBN: 'Lebanese', SAU: 'Saudi', LKA: 'Sri Lankan', NPL: 'Nepali', BGD: 'Bangladeshi', IDN: 'Indonesian', RUS: 'Russian', ZAF: 'South African' };
  const COUNTRY_WORDS = [[/united\s+states\s+of\s+america/i, 'US'], [/republic\s+of\s+korea|대한민국/i, 'Korean'], [/united\s+kingdom/i, 'UK'], [/republic\s+of\s+india/i, 'Indian'], [/philippines/i, 'Philippine'], [/canada/i, 'Canadian'], [/united\s+arab\s+emirates/i, 'UAE']];
  const CAR_MODELS = ['LAND CRUISER', 'PRADO', 'FORTUNER', 'INNOVA', 'CAMRY', 'COROLLA', 'HILUX', 'RAV4', 'YARIS', 'HIACE', 'PATROL', 'SUNNY', 'ALTIMA', 'X-TRAIL', 'PAJERO', 'TUCSON', 'SANTA FE', 'ELANTRA', 'SONATA', 'PALISADE', 'SPORTAGE', 'SORENTO', 'EXPLORER', 'TAHOE', 'WRANGLER', 'CIVIC', 'ACCORD', 'CR-V'];
  const CAR_MAKES = 'TOYOTA|LEXUS|NISSAN|INFINITI|HONDA|MITSUBISHI|MAZDA|SUBARU|SUZUKI|HYUNDAI|KIA|GENESIS|FORD|CHEVROLET|GMC|CADILLAC|JEEP|DODGE|BMW|MERCEDES-BENZ|MERCEDES|AUDI|VOLKSWAGEN|PORSCHE|LAND ROVER|RANGE ROVER|VOLVO|TESLA|GEELY|CHERY|JETOUR';
  // A real first name: letters only, 2-15 long, no "<<<" filler misread as KKK/LLL
  function plausibleName(w) {
    if (!w || !/^[A-Za-z][A-Za-z'\-]{1,14}$/.test(w)) return false;
    if (/^(issue[ds]?|issuing|expiry|expires?|expiration|date|place|number|no|nos|licen[cs]e|type|status|address|company|trade|legal|card|id|owner|manager|holder|name|names|surname|given|nationality|sex|gender|birth|valid|validity|from|to|of|the|and|for|by|in|on|at|activity|activities|category|class|code|ref|reference|registration|certificate|authority|branch|unit|emirate|emirates|state|country|republic|kingdom|united|federal|government|ministry|department|office|page|signature|photo|mobile|phone|tel|email|fax|po|box|zone|free|dubai|uae)$/i.test(w)) return false; // label words a scan can be misread as a name
    if (/(.)\1\1/i.test(w)) return false;
    const kl = (w.match(/[KL]/gi) || []).length; return !(w.length > 6 && kl / w.length > 0.6);
  }
  const nameCase = s => s.toLowerCase().replace(/(^|[\s\-])[a-z]/g, c => c.toUpperCase());
  function carName(up) {
    const m = up.match(new RegExp('\\b(' + CAR_MAKES + ')\\b[\\s:]+([A-Z0-9][A-Z0-9\\-]{1,12})'));
    if (m && /\d/.test(m[2])) return nameCase(m[1]) + ' ' + m[2]; // Genesis G70
    const known = CAR_MODELS.find(x => up.includes(x)); if (known) return nameCase(known);
    if (m && !/^(MODEL|COLOR|COLOUR|TYPE|YEAR)$/.test(m[2])) return nameCase(m[2]);
    const mk = up.match(new RegExp('\\b(' + CAR_MAKES + ')\\b')); return mk ? nameCase(mk[1]) : '';
  }
  // What a document is and whose it is: "passport" + "Sam", "car registration", "Emirates ID" + "Sam"
  function describeDoc(text) {
    const kind = guessKind(text), out = { kind, title: kind, holder: '' };
    if (!kind) return out;
    const up = text.toUpperCase(), flat = up.replace(/[ \t]/g, '');
    const firstName = re => { const m = text.match(re); const w = m && m[1].trim().split(/\s+/)[0]; return plausibleName(w) && !/^(name|surname|given|nationality|sex|date)$/i.test(w) ? nameCase(w) : ''; };
    if (kind === 'Passport') {
      const m = flat.match(/P[<A-Z]([A-Z]{3}|D<<)([A-Z]+(?:<[A-Z]+)*)<<([A-Z]+)/);
      let c = m && COUNTRY[m[1].replace(/</g, '')];
      if (!c) { const w = COUNTRY_WORDS.find(([re]) => re.test(text)); c = w && w[1]; }
      if (c) out.title = c + ' passport';
      // The coded line pads names with <<<<, which the reader often turns into letters (JINO<<< → JINOS, JINOKKK).
      // So the printed name wins; the coded line is only used when it matches a word printed on the page.
      const printedText = text.split('\n').filter(l => !/<<|[A-Z0-9<]{25,}/.test(l.replace(/\s/g, ''))).join('\n');
      const printed = firstName(/given\s*names?[^\n]*\n\s*([^\n]+)/i) || firstName(/given\s*names?\s*[:\/]?\s*([A-Za-z][^\n]{1,40})/i);
      let g = m ? m[3].replace(/[KL<]{3,}.*$/, '') : '';
      if (g) {
        const G = g.toUpperCase(), words = printedText.toUpperCase().match(/\b[A-Z]{2,15}\b/g) || [];
        if (printed && G.startsWith(printed.toUpperCase())) g = printed;
        else if (!words.includes(G)) { const w = words.filter(x => G.startsWith(x) && x.length >= Math.max(2, G.length - 2)).sort((a, b) => b.length - a.length)[0]; g = w || g; }
      }
      out.holder = g && plausibleName(g) ? nameCase(g) : printed;
      const l2 = flat.match(/[A-Z0-9<]{9}\d[A-Z<]{3}(\d{6})\d[MF<]\d{6}\d/); if (l2) out.dob = l2[1];
    } else if (kind === 'Car registration' || kind === 'Insurance') {
      const car = carName(up); if (car) out.title = car + (kind === 'Insurance' ? ' insurance' : ' registration');
    } else if (kind === 'Establishment card' || kind === 'Trade license') {
      // a company, not a person: use its full name ("Acme Trading LLC")
      const m = text.match(/(?:establishment|company|trade)\s*name\s*[:.\-]?\s*([A-Za-z0-9][^\n]{1,60})/i) || text.match(/\bname\s*[:.\-]?\s*([A-Za-z0-9][^\n]{1,60})/i);
      const co = m ? m[1].replace(/\s{2,}.*$/, '').trim() : '';
      if (co && /[A-Za-z]{2}/.test(co)) out.holder = nameCase(co).replace(/\b(Llc|Fze|Fzco|Fzc|Fz-llc|Dmcc|Plc|Ltd)\b/g, w => w.toUpperCase()).slice(0, 40);
    } else {
      out.holder = firstName(/\bname\s*[:.\-]?\s*([A-Za-z][^\n]{1,40})/i);
    }
    return out;
  }
  function detectExpiry(t) {
    const v = E(t), atts = (t.attachments || []).filter(a => !a.arch);
    const dates = [].concat(...atts.map(a => expiryDatesIn(a.text || '', true)), expiryDatesIn([v.title, v.body].filter(Boolean).join('\n'), false));
    const T = todayISO(), future = dates.filter(d => d >= T).sort();
    const past = dates.filter(d => d < T && d >= String(+T.slice(0, 4) - 10) + T.slice(4)).sort();
    return { date: future[0] || past[past.length - 1] || null, desc: describeDoc(atts.map(a => a.text || '').join('\n') + '\n' + (v.title || '') + '\n' + (v.body || '')) };
  }
  // Fills in expiry dates nobody set by hand; the renewal task and calendar follow from setExpiry
  // Your own name isn't put in front of your documents ("Passport", not "Jino's passport"). Tally knows it from
  // names you cleared from "Belongs to", and from the email you sync with (jino_kim@… → Jino).
  const myNames = () => { const out = (S.settings.meNames || []).map(x => x.toLowerCase()); const em = sync && sync.user && sync.user.email; if (em) { const first = em.split('@')[0].split(/[._\-+0-9]+/).filter(x => x.length >= 2)[0]; if (first) out.push(first.toLowerCase()); } return out; };
  const isMe = name => !!name && myNames().includes(name.trim().split(/\s+/)[0].toLowerCase());
  // ---- Notes: every photo or PDF (and the note's own text) is read on its own, so a note holding a passport,
  // a visa and an establishment card gets three "… expires" tasks, each named after its own document.
  // Entries live in note.expDocs: { k: file id or 'note', file, date, title, holder, taskId, taskFor, no }.
  function noteSources(t) {
    const v = E(t), out = (t.attachments || []).filter(a => !a.arch && a.text).map(a => ({ k: a.id, file: a.name || 'file', text: a.text, dayFirst: true }));
    const own = [v.title, v.body].filter(Boolean).join('\n'); if (own.trim()) out.push({ k: 'note', file: '', text: own, dayFirst: false });
    return out;
  }
  function pickExpiry(dates) {
    const T = todayISO(), future = dates.filter(d => d >= T).sort();
    const past = dates.filter(d => d < T && d >= String(+T.slice(0, 4) - 10) + T.slice(4)).sort();
    return future[0] || past[past.length - 1] || null;
  }
  function expDocName(note, e) {
    // one document in a note you titled: your title; several: what each one is (Visa, Emirates ID…)
    const many = (note.expDocs || []).filter(x => !x.no).length > 1, own = E(note).title;
    const base = (!many && own) ? own : (e.title || noteTitle(note)), h = (!many && own) ? '' : (e.holder || '').trim();
    return h && !isMe(h) && !base.toLowerCase().includes(h.toLowerCase()) ? h + '\u2019s ' + base : base;
  }
  function placeDocTask(note, e, dup) {
    const cur = e.taskId && taskById(e.taskId), live = cur && !cur.done ? cur : null;
    if (dup || e.no || !e.date || e.date < todayISO()) { if (live) trashTask(live); if (dup) { e.taskId = null; e.taskFor = null; } return; }
    const L = linked(e.taskId, e.date, e.taskFor); if (!L.t && L.keep) return;
    let t = L.t; if (!t) { t = newTask({ renewFor: note.id, expFor: note.id, expKey: e.k }); e.taskId = t.id; }
    e.taskFor = e.date;
    if (t.due !== e.date || t.lead === undefined) { t.due = e.date; t.lead = t.lead ?? 60; t.remindedFor = null; }
    const now = D.toLocalDT(new Date());
    t.reminder = expTaskStages(t).find(x => x > (t.remindedFor && t.remindedFor > now ? t.remindedFor : now)) || null;
    t.time = null; t.title = expDocName(note, e) + ' expires';
  }
  function scanNoteDocs(t) {
    const list = t.expDocs || (t.expDocs = []), found = [], seen = new Set();
    for (const src of noteSources(t)) {
      const date = pickExpiry(expiryDatesIn(src.text, src.dayFirst)); if (!date) continue;
      const d = describeDoc(src.text); let hold = d.holder; if (isMe(hold)) hold = '';
      seen.add(src.k);
      let e = list.find(x => x.k === src.k);
      if (!e) { e = { k: src.k, file: src.file, date, title: d.kind ? d.title : '', holder: hold }; list.push(e); found.push({ name: expDocName(t, e), date, k: src.k }); }
      else if (!e.no && (e.date !== date || (d.kind && e.title !== d.title) || (hold && e.holder !== hold))) { e.date = date; if (d.kind) e.title = d.title; if (hold) e.holder = hold; e.file = src.file; found.push({ name: expDocName(t, e), date, k: src.k }); }
    }
    list.forEach(e => { if (e.holder && isMe(e.holder)) e.holder = ''; }); // your own name isn't shown
    // a file that was deleted or archived takes its task with it
    for (const e of list.slice()) if (!seen.has(e.k)) { const x = e.taskId && taskById(e.taskId); if (x && !x.done) trashTask(x); list.splice(list.indexOf(e), 1); }
    // From before: one expiry date for the whole note. Its task carries on as the matching document's task.
    if (t.expAuto && t.expires) {
      const m = list.find(e => e.date === t.expires && !e.taskId);
      if (m) { m.taskId = t.expTaskId; m.taskFor = t.expTaskFor; } else { const old = expTask(t); if (old) trashTask(old); }
      t.expires = null; t.expTaskId = null; t.expTaskFor = null; t.expAuto = false;
    }
    // the same document photographed twice (front and back) gets one task
    list.forEach((e, i) => placeDocTask(t, e, !e.no && list.slice(0, i).some(o => !o.no && o.date === e.date && expDocName(t, o) === expDocName(t, e))));
    if (list.length) t.expDocs = list; else delete t.expDocs;
    // Only announce a document's expiry date once, even if it's worked out again later (a name read differently, a file seen again)
    const told = t.expTold || {}, fresh = found.filter(f => told[f.k] !== f.date);
    found.forEach(f => { told[f.k] = f.date; }); t.expTold = told;
    return fresh;
  }
  function autoExpiryScan() {
    const found = [], backOnly = []; let moved = 0, fixed = 0;
    const foundNotes = [];
    for (const t of S.tasks.slice()) if (t.type === 'note' && !t.archived && !shut(t) && !t.expNo && (!t.expires || t.expAuto)) foundNotes.push(...scanNoteDocs(t));
    for (let pass = 0; pass < 2; pass++) for (const t of S.tasks) { // second pass: names borrowed from a twin passport
      if (!isDoc(t) || t.archived || shut(t) || t.expNo || (t.expires && !t.expAuto)) continue; // notes too: a passport or visa photo in a note still gets its expiry task
      if (t.expAuto && t.titleAuto === undefined && KIND_NAMES.includes(t.title)) t.titleAuto = true; // named by an earlier version
      if (t.holderAuto && t.holder && isMe(t.holder)) { t.holder = ''; t.holderAuto = false; retitleTasks(t); fixed++; }
      if (t.holderAuto && t.holder && !plausibleName(t.holder.trim().split(/\s+/)[0])) { t.holder = ''; t.holderAuto = false; retitleTasks(t); fixed++; } // a misread name from before
      if (isDoc(t) && t.keepId && t.expAuto && !t.docByHand && !t.movedBack) { t.type = 'note'; t.movedBack = true; moved++; backOnly.push(t); } // an earlier version moved these on its own; the user moves them by hand
      const r = detectExpiry(t); if (!r.date) continue;
      const d = r.desc; let changed = false;
      if (d.kind && d.title && (!t.title || t.titleAuto) && d.title !== t.title) { t.title = d.title; t.titleAuto = true; changed = true; }
      if (d.dob && t.dob !== d.dob) { t.dob = d.dob; changed = true; }
      // No readable first name? Another passport with the same birth date is the same person
      const twin = !d.holder && t.dob && S.tasks.find(x => x !== t && isPaper(x) && x.dob === t.dob && (x.holder || '').trim());
      let hold = d.holder || (twin ? twin.holder.trim() : ''); if (isMe(hold)) hold = '';
      if (hold && plausibleName(hold.split(/\s+/)[0]) && (!t.holder ? !t.holderAuto || twin : t.holderAuto) && hold !== t.holder) { t.holder = hold; t.holderAuto = true; changed = true; }
      if (r.date === t.expires && !changed && (t.expTaskId || r.date < todayISO())) continue;
      setExpiry(t, r.date); t.expAuto = true; if (!found.includes(t)) found.push(t);
    }
    if (foundNotes.length) { save(); render(); toast((foundNotes.length === 1 ? 'Found ' + foundNotes[0].name + ': expires ' + fmtLong(foundNotes[0].date) : 'Found ' + foundNotes.length + ' expiry dates') + '. Tasks added.', true); }
    if ((fixed || moved) && !found.length) { save(); render(); }
    if (moved && !found.length) toast(moved + ' note' + (moved === 1 ? ' was' : 's were') + ' put back in Notes. Move them to Important Documents yourself if you want.', true);
    if (found.length) { save(); render(); }
    const news = found.filter(t => t.expTold !== t.expires); found.forEach(t => { t.expTold = t.expires; }); // announced once per date
    if (news.length) { save(); toast((news.length === 1 ? 'Found ' + docName(news[0]) + ': expires ' + fmtLong(news[0].expires) : 'Found ' + news.length + ' expiry dates') + '. Tasks added' + (moved ? '. Notes moved to Important Documents earlier were put back in Notes' : '') + '.', true); }
    return found.length + foundNotes.length;
  }

  // ---- names and search
  function noteTitle(n) {
    const v = E(n);
    return (v.title || (shut(n) ? '' : ((v.body || '').trim().split('\n')[0] || (v.items && v.items[0] && v.items[0].text))) || ((v.attachments || [])[0] || {}).name || (isDoc(n) ? 'Untitled document' : 'Untitled note')).slice(0, 80);
  }
  function paperText(n) {
    const v = E(n), p = vault.plain[n.id];
    return [v.title, v.holder, shut(n) ? '' : v.body, shut(n) ? '' : v.number].concat(shut(n) ? [] : (v.items || []).map(i => i.text), (v.attachments || []).map(a => a.name + ' ' + (a.text || (p && p.texts && p.texts[a.id]) || ''))).join('\n').toLowerCase();
  }
  const attHit = (t, q) => (t.attachments || []).some(a => (a.name + ' ' + (a.text || '')).toLowerCase().includes(q));

  // ---- cards
  function collage(n) {
    const atts = (n.attachments || []).filter(a => !a.arch); if (!atts.length) return '';
    if (shut(n) && atts.some(a => a.enc)) return '<div class="nlocked">' + I.lock + '<span>' + atts.length + ' file' + (atts.length === 1 ? '' : 's') + '</span></div>';
    const shown = atts.slice(0, 6), extra = atts.length - shown.length, k = shown.length;
    const rows = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3] }[k];
    const whole = isDoc(n) && k === 1 && isMedia(atts[0]); // a single document picture: show the whole page, not a crop
    const ar = a => !isMedia(a) ? (k === 1 ? 2.6 : 1.1) : whole && a.w && a.h ? a.w / a.h : a.mime === 'application/pdf' ? 0.78 : (a.w && a.h ? Math.min(2.2, Math.max(k === 1 ? 0.8 : 0.6, a.w / a.h)) : 1.33);
    let i = 0, h = '<div class="ncollage' + (whole ? ' whole' : '') + '">';
    rows.forEach(r => {
      h += '<div class="nrow">';
      for (let c = 0; c < r; c++, i++) {
        const a = shown[i], pdf = a.mime === 'application/pdf', last = i === k - 1 && extra > 0;
        h += '<div class="ncell' + (pdf ? ' pdf' : '') + (isMedia(a) ? '' : ' plain') + '" style="flex:' + Math.round(ar(a) * 1000) + ' 1 0;aspect-ratio:' + ar(a).toFixed(3) + ';--ar:' + ar(a).toFixed(3) + '">' + (isMedia(a) ? '<img alt="" data-att="' + a.id + '" data-note="' + n.id + '" data-thumb="' + (isDoc(n) && !pdf ? '0' : '1') + '">' : fileFace(a, true)) + (pdf ? '<span class="pdftag">PDF</span>' : '') + (last ? '<span class="moreover">+' + extra + '</span>' : '') + '</div>';
      }
      h += '</div>';
    });
    return h + '</div>';
  }

  // ---- checkboxes and bullets inside a text note ("[ ] " / "[x] " / "• " at the start of a line)
  const NCHK = /^(\s*)\[( |x|X)\]\s?/, NBUL = /^(\s*)[•\-*]\s+/;
  const hasRich = t => /^\s*(\[( |x|X)\]|[•\-*]\s)/m.test(t || '');
  // Indent levels: 4 spaces (or a tab) per level, from Tab / Shift+Tab in the note
  const NMAX = 8; // deepest indent, in notes and checklists
  const nLvl = ws => Math.min(NMAX, Math.floor(ws.replace(/\t/g, '    ').length / 4));
  function richBody(text, id) {
    return '<div class="nrich">' + (text || '').split('\n').map((l, i) => {
      let m;
      if ((m = l.match(NCHK))) { const done = m[2] !== ' '; return '<div class="nr-l chk' + (done ? ' done' : '') + '" style="--ind:' + nLvl(m[1]) + '"><button type="button" class="nbox' + (done ? ' on' : '') + '" data-nchk="' + id + ':' + i + '" aria-label="' + (done ? 'Uncheck' : 'Check') + '">' + I.check + '</button><span>' + linkify(l.slice(m[0].length), true) + '</span></div>'; }
      if ((m = l.match(NBUL))) return '<div class="nr-l bul" style="--ind:' + nLvl(m[1]) + '"><span class="nbul l' + (nLvl(m[1]) % 3) + '"></span><span>' + linkify(l.slice(m[0].length), true) + '</span></div>';
      const ws = l.match(/^\s*/)[0];
      return '<div class="nr-l"' + (l.trim() && nLvl(ws) ? ' style="--ind:' + nLvl(ws) + '"' : '') + '>' + (l.trim() ? '<span>' + linkify(l.slice(ws.length), true) + '</span>' : '&nbsp;') + '</div>';
    }).join('') + '</div>';
  }
  // Checklist items can sit under one another (lvl 0, 1, 2…). Shown no deeper than one under the item above it.
  const ilvl = i => Math.max(0, Math.min(NMAX, i.lvl | 0));
  const showLvls = xs => { let prev = -1; return xs.map(i => { const l = Math.min(ilvl(i), prev + 1); prev = l; return l; }); };
  const kidsOf = (items, idx) => { const out = [], L = ilvl(items[idx]); for (let j = idx + 1; j < items.length && ilvl(items[j]) > L; j++) out.push(items[j]); return out; };
  const noteTools = () => '<div class="ntools"><button type="button" class="chipbtn" data-nins="chk" title="Checkbox on this line">' + I.check + 'Checkbox</button><button type="button" class="chipbtn" data-nins="bul" title="Bullet on this line"><span class="nbul"></span>Bullet</button></div>';
  function noteCard(raw) {
    const n = E(raw), items = n.items || [], s = shut(raw);
    return '<div class="ncard' + (n.pinned ? ' pinned' : '') + (ui.selected === n.id ? ' sel' : '') + '" data-note="' + n.id + '" tabindex="0" role="button" aria-label="' + esc(noteTitle(raw)) + '">' +
      collage(raw) +
      ((n.title || n.body || items.length || s) ? '<div class="nbody">' +
        (n.title ? '<div class="ntitle">' + linkify(n.title) + '</div>' : '') +
        (s ? '<div class="nlockline">' + I.lock + 'Locked</div>'
          : n.kind === 'list' ? '<ul class="nlist">' + (xs => { const ls = showLvls(xs); return xs.slice(0, 8).map((i, k) => '<li style="--ind:' + ls[k] + '"><span class="box"></span><span>' + linkify(i.text) + '</span></li>').join(''); })(items.filter(i => !i.done)) + (items.filter(i => i.done).length ? '<li class="donecount">+ ' + items.filter(i => i.done).length + ' checked</li>' : '') + '</ul>'
            : (n.body ? (hasRich(n.body) ? richBody(n.body.split('\n').slice(0, 14).join('\n'), n.id) : '<div class="ntext">' + linkify(n.body.slice(0, 400), true) + '</div>') : '')) +
        (n.expires ? '<div class="expbadge ' + expInfo(n.expires).cls + '">' + esc(expInfo(n.expires).text) + '</div>' : '') + '</div>' : '') +
      '<button type="button" class="npin" data-npin="' + n.id + '" aria-label="' + (n.pinned ? 'Unpin' : 'Pin') + '" title="' + (n.pinned ? 'Unpin' : 'Pin to top') + '">' + I.pin + '</button></div>';
  }
  function docCard(raw) {
    const d = E(raw), x = expInfo(d.expires), sel = ui.docSel && ui.docSel.has(d.id);
    return '<div class="ncard dcard' + (ui.selected === d.id ? ' sel' : '') + (sel ? ' picked' : '') + '" data-note="' + d.id + '" tabindex="0" role="button" aria-label="' + esc(noteTitle(raw)) + '">' +
      ((d.attachments || []).some(a => !a.arch) ? collage(raw) : '<div class="dempty">' + I.idcard + '</div>') +
      '<div class="nbody"><div class="ntitle">' + (raw.locked ? '<span class="lockmini">' + I.lock + '</span>' : '') + linkify(noteTitle(raw)) + '</div>' +
      (d.holder ? '<div class="dholder">' + esc(d.holder) + '</div>' : '') +
      (x ? '<div class="expbadge ' + x.cls + '">' + esc(x.text) + '</div>' : '') + '</div>' +
      (ui.docSel ? '<span class="dpick" aria-hidden="true">' + I.check + '</span>' : ((raw.attachments || []).some(x => !x.arch) ? '<button type="button" class="npin dshare ddown" data-ddown="' + d.id + '" aria-label="Download ' + esc(noteTitle(raw)) + '" title="Download">' + I.download + '</button>' : '') + '<button type="button" class="npin dshare" data-dshare="' + d.id + '" aria-label="Share ' + esc(noteTitle(raw)) + '" title="Share">' + I.share + '</button>') + '</div>';
  }

  // ---- views
  function renderNotes(arch) {
    const all = S.tasks.filter(arch ? isPaper : isKNote);
    const ns = all.filter(n => !!n.archived === arch).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.editedAt || b.createdAt) - (a.editedAt || a.createdAt));
    const nArch = all.filter(n => n.archived).length;
    let html = noteTabs();
    if (!arch) html += '<div class="ncapture"><input id="nNew" placeholder="Take a note or paste one… (Enter saves a typed line as the title)" autocomplete="off" aria-label="Take a note"><button type="button" class="chipbtn nnewlist" data-nnew="list" title="New checklist note">' + I.check + 'Checklist</button><button type="button" class="iconbtn" data-nnew="files" title="New note with photos or PDFs" aria-label="New note with photos or PDFs">' + I.image + '</button></div>' +
      '<p class="hint ndrophint">Drop photos, PDFs or other files anywhere here to make a note, or onto a note to add them.</p>';
    html += syncHint();
    const pinned = ns.filter(n => n.pinned), rest = ns.filter(n => !n.pinned);
    if (pinned.length && rest.length) html += '<div class="nlabel">Pinned</div><div class="ngrid">' + pinned.map(n => isDoc(n) ? docCard(n) : noteCard(n)).join('') + '</div><div class="nlabel">Others</div>';
    html += '<div class="ngrid">' + (pinned.length && rest.length ? rest : ns).map(n => isDoc(n) ? docCard(n) : noteCard(n)).join('') + '</div>';
    if (!arch) html = expiredBanner() + html;
    if (!ns.length) html += empty(arch ? 'Nothing archived' : 'No notes yet', arch ? 'Archive a note to tuck it away here.' : 'Type above, or drop a photo or PDF here.');
    const actions = lockBtn();
    return { title: 'Notes', sub: ns.length + ' note' + (ns.length === 1 ? '' : 's'), html, actions };
  }
  // Expired and not archived: always shown at the top of Notes until you archive it or enter the new date
  const expiredItems = () => S.tasks.filter(t => isPaper(t) && !t.archived && t.expires && t.expires < todayISO()).sort((a, b) => a.expires.localeCompare(b.expires));
  function expiredBanner() {
    const xs = expiredItems(); if (!xs.length) return '';
    return '<div class="expbanner" role="status"><div class="expbhead">' + I.bell + '<b>' + xs.length + ' expired</b><span>Renewed? Open it and add the new photo and date. Otherwise archive it.</span></div>' +
      xs.map(t => '<div class="expbrow"><button type="button" class="linkbtn" data-opennote="' + t.id + '">' + esc(docName(t)) + '</button><span class="hint">expired ' + esc(fmtLong(t.expires)) + '</span><span class="spacer"></span><button type="button" class="chipbtn" data-exparch="' + t.id + '">' + I.archive + 'Archive</button></div>').join('') + '</div>';
  }
  function expiredNotice() {
    const n = expiredItems().length, key = 'tally.expnotice';
    if (!n || localStorage.getItem(key) === todayISO()) return;
    localStorage.setItem(key, todayISO());
    toast(n + ' document' + (n === 1 ? ' has' : 's have') + ' expired. See the top of Notes.');
  }
  function syncHint() {
    let h = '';
    const pend = pendingUploads();
    if (pend && syncReady()) h += '<p class="hint">' + pend + ' file' + (pend === 1 ? '' : 's') + ' waiting to sync' + (uploadErr ? ': ' + esc(uploadErr) + (/bucket/i.test(uploadErr) ? ' (run the photo storage setup in Supabase)' : '') : '…') + '</p>';
    if (ocr.busy && ocr.left) h += '<p class="hint">Reading the text in ' + ocr.left + ' photo' + (ocr.left === 1 ? '' : 's') + ' so search can find it…</p>';
    return h;
  }
  const lockBtn = () => vault.key ? '<button type="button" class="chipbtn" data-vlock="1" title="Lock items again now">' + I.lock + 'Lock now</button>' : '';
  function noteTabs() {
    const nArch = S.tasks.filter(n => isPaper(n) && n.archived).length, nDocs = S.tasks.filter(n => isDoc(n) && !n.archived).length;
    const tab = (v, label, n) => '<button type="button" role="tab" class="ntab" data-nview="' + v + '" aria-selected="' + (ui.view === v) + '">' + label + (n ? ' <span class="cnt">' + n + '</span>' : '') + '</button>';
    return '<div class="ntabs" role="tablist">' + tab('notes', 'Notes') + tab('docs', I.idcard + 'Important Documents', nDocs) + tab('notes-archive', I.archive + 'Archive', nArch) + '</div>';
  }
  function renderDocs() {
    const ds = S.tasks.filter(n => isDoc(n) && !n.archived);
    let html = noteTabs() + expiredBanner() + '<div class="ncapture"><input id="dNew" placeholder="Add a document, e.g. Passport (Enter)" autocomplete="off" aria-label="Add a document"><button type="button" class="iconbtn" data-dnew="files" title="New document from photos or PDFs" aria-label="New document from photos or PDFs">' + I.image + '</button></div>' +
      '<p class="hint ndrophint">Drop a scan or photo here to add a document. Click ' + I.share + ' on a card to send it by WhatsApp or email.</p>' + syncHint();
    if (ui.docSel) html += '<div class="selbar"><span>' + ui.docSel.size + ' selected</span><span class="spacer"></span><button type="button" class="chipbtn solid" data-dsharesel="1"' + (ui.docSel.size ? '' : ' disabled') + '>' + I.share + 'Share</button><button type="button" class="chipbtn" data-dselcancel="1">Cancel</button></div>';
    // one grid, A to Z: no groups by who it belongs to (the name still shows on the card)
    if (ds.length) html += '<div class="ngrid">' + ds.slice().sort((a, b) => noteTitle(a).localeCompare(noteTitle(b))).map(docCard).join('') + '</div>';
    if (!ds.length) html += empty('No important documents yet', 'Add your passport, Emirates ID, visa, driver’s license or trade license, with a photo or PDF of each. Then they’re one click away when someone asks for a copy.');
    const soon = ds.filter(d => { const x = expInfo(d.expires); return x && x.cls; }).length;
    const actions = (ds.length ? '<button type="button" class="chipbtn" data-dselect="1">' + I.share + 'Share several</button>' : '') + lockBtn();
    return { title: 'Notes', sub: ds.length + ' important document' + (ds.length === 1 ? '' : 's') + (soon ? ' · ' + soon + ' expiring or expired' : ''), html, actions };
  }
  function noteRowForSearch(raw) {
    const n = E(raw);
    return '<div class="task knote" data-id="' + n.id + '"><span class="evicon">' + (isDoc(raw) ? I.idcard : I.note) + '</span><div class="tbody" data-opennote="' + n.id + '" role="button" tabindex="0"><div class="ttitle">' + linkify(noteTitle(raw)) + '</div><div class="tmeta"><span>' + (isDoc(raw) ? 'Important document' : 'Note') + (n.archived ? ' (archived)' : '') + '</span>' + ((n.attachments || []).length ? '<span>' + I.image + (n.attachments.length) + '</span>' : '') + '</div></div></div>';
  }

  // ---- editors (right panel)
  function lockedPanel(raw) {
    return '<div class="d-scroll noteedit" data-notepanel="' + raw.id + '"><div class="d-title"><span class="ntitle-in">' + esc(noteTitle(raw)) + '</span><button type="button" class="iconbtn" data-ndact="close" aria-label="Close">' + I.x + '</button></div>' +
      '<div class="lockedbox">' + I.lock + '<p>This ' + (isDoc(raw) ? 'document' : 'note') + ' is locked.</p><button type="button" class="chipbtn solid" data-vunlock="1">Unlock with passphrase</button></div></div>';
  }
  function noteEditor(raw) {
    if (shut(raw)) return lockedPanel(raw);
    const n = E(raw), items = n.items || [];
    const open_ = items.filter(i => !i.done), done_ = items.filter(i => i.done), lv = new Map(); [open_, done_].forEach(xs => showLvls(xs).forEach((l, k) => lv.set(xs[k].id, l)));
    const itemRow = i => '<div class="nitem' + (i.done ? ' done' : '') + '" style="--ind:' + (lv.get(i.id) || 0) + '" data-nitemrow="' + i.id + '"><button type="button" class="check small" data-nitemdone="' + i.id + '" aria-label="' + (i.done ? 'Uncheck' : 'Check') + '">' + I.check + '</button>' + (linkish(i.text) ? '<div class="nitext nview" data-nitemedit="' + i.id + '" title="Click to edit">' + linkify(i.text) + '</div>' : '') + '<input class="nitext" data-nitem="' + i.id + '" value="' + esc(i.text) + '" aria-label="List item" title="Tab: move under the item above · Shift+Tab: move back out"' + (linkish(i.text) ? ' hidden' : '') + '><button type="button" class="iconbtn" data-nitemdel="' + i.id + '" aria-label="Delete item">' + I.x + '</button></div>';
    return '<div class="d-scroll noteedit" data-notepanel="' + n.id + '">' +
      '<div class="d-title"><input id="nTitle" class="ntitle-in" placeholder="Title" value="' + esc(n.title || '') + '" aria-label="Note title"><button type="button" class="iconbtn' + (n.pinned ? ' on' : '') + '" data-ndact="pin" title="' + (n.pinned ? 'Unpin' : 'Pin to top') + '">' + I.pin + '</button><button type="button" class="iconbtn" data-ndact="close" aria-label="Close">' + I.x + '</button></div>' +
      (raw.locked ? '<div class="lockednote">' + I.lock + 'Locked · scrambled before it syncs</div>' : '') +
      (n.kind === 'list'
        ? '<div class="ntools"><button type="button" class="chipbtn" data-ndact="totext" title="Turn the items back into plain lines">Hide checkboxes</button><span class="hint">Tab puts an item under the one above it; Shift+Tab moves it back out.</span></div><div class="nitems">' + items.filter(i => !i.done).map(itemRow).join('') + '<input id="nNewItem" class="nitext add" placeholder="+ List item" aria-label="Add list item">' + (items.some(i => i.done) ? '<div class="nlabel">' + items.filter(i => i.done).length + ' checked</div>' + items.filter(i => i.done).map(itemRow).join('') : '') + '</div>'
        : noteTools().replace('</div>', '<button type="button" class="chipbtn" data-ndact="tolist" title="Every line becomes a tick box; ticked ones drop to the bottom">' + I.check + 'Make it a checklist</button></div>') + ((hasRich(n.body) || hasUrl(n.body)) && ui.nRaw !== n.id ? '<div class="nrich-wrap" data-nraw="1" title="Click to edit">' + richBody(n.body, n.id) + '</div><textarea id="nBody" class="ctl nbody-in" hidden aria-label="Note">' + esc(n.body || '') + '</textarea>' : '<textarea id="nBody" class="ctl nbody-in" placeholder="Note" aria-label="Note">' + esc(n.body || '') + '</textarea>')) +
      '<div class="links" id="dLinks">' + linksHtml({ title: n.title, notes: n.kind === 'list' ? items.map(i => i.text).join(' ') : n.body }) + '</div>' +
      attGrid(n) + dropZone() + noteExpLine(raw) +
      
      '</div><div class="d-foot nfoot"><button type="button" class="chipbtn" data-ndact="archive">' + I.archive + (n.archived ? 'Unarchive' : 'Archive') + '</button><button type="button" class="chipbtn" data-ndact="lock">' + I.lock + (raw.locked ? 'Unlock' : 'Lock') + '</button><button type="button" class="chipbtn" data-ndact="move">Move to Important Documents</button><span class="spacer"></span><button type="button" class="danger-btn" data-ndact="del">Delete</button></div>';
  }
  function docEditor(raw) {
    if (shut(raw)) return lockedPanel(raw);
    const d = E(raw), hasFiles = (d.attachments || []).some(a => !a.arch), hasImg = (d.attachments || []).some(a => !a.arch && /^image\//.test(a.mime));
    const holders = [...new Set(S.tasks.filter(isDoc).map(x => (x.holder || '').trim()).filter(Boolean))];
    return '<div class="d-scroll noteedit docedit" data-notepanel="' + d.id + '">' +
      '<div class="d-title"><input id="nTitle" class="ntitle-in" placeholder="Document name, e.g. Passport" value="' + esc(d.title || '') + '" aria-label="Document name"><button type="button" class="iconbtn" data-ndact="close" aria-label="Close">' + I.x + '</button></div>' +
      (raw.locked ? '<div class="lockednote">' + I.lock + 'Locked · scrambled before it syncs</div>' : '') +
      '<div class="sharebar"><button type="button" class="chipbtn solid" data-dact2="share"' + (hasFiles ? '' : ' disabled') + '>' + I.share + 'Share</button><button type="button" class="chipbtn" data-dact2="copy"' + (hasImg ? '' : ' disabled') + ' title="Copy the picture, then paste it into WhatsApp or an email">' + I.copy + 'Copy picture</button><button type="button" class="chipbtn" data-dact2="download"' + (hasFiles ? '' : ' disabled') + '>' + I.download + 'Download</button><button type="button" class="chipbtn" data-dact2="details" title="Copy the name, number and expiry as text">' + I.copy + 'Copy details</button></div>' +
      attGrid(d) + dropZone() +
      '<div class="field"><label for="dHolder">Belongs to</label><input class="ctl" id="dHolder" list="dHolders" placeholder="Leave empty if it’s yours" value="' + esc(d.holder || '') + '"><datalist id="dHolders">' + holders.map(h => '<option value="' + esc(h) + '">').join('') + '</datalist></div>' +
      '<div class="field"><label for="dNumber">Number</label><div class="row2"><input class="ctl" id="dNumber" placeholder="e.g. 784-1990-1234567-1" value="' + esc(d.number || '') + '" autocomplete="off"><button type="button" class="chipbtn" data-dact2="copynum"' + (d.number ? '' : ' disabled') + '>Copy</button></div></div>' +
      expField(d) +
      '<div class="field"><label for="nBody">Notes</label>' + noteTools() + '<textarea id="nBody" class="ctl" placeholder="Issue date, where to renew, anything else">' + esc(d.body || '') + '</textarea></div>' +
      '</div><div class="d-foot nfoot"><button type="button" class="chipbtn" data-ndact="archive">' + I.archive + (d.archived ? 'Unarchive' : 'Archive') + '</button><button type="button" class="chipbtn" data-ndact="lock">' + I.lock + (raw.locked ? 'Unlock' : 'Lock') + '</button><button type="button" class="chipbtn" data-ndact="move">Move to Notes</button><span class="spacer"></span><button type="button" class="danger-btn" data-ndact="del">Delete</button></div>';
  }
  function newNote(o) { return newTask(Object.assign({ type: 'note', title: '', body: '', kind: 'text', listId: 'inbox', attachments: [], editedAt: Date.now() }, o)); }
  function newDoc(o) { return newTask(Object.assign({ type: 'doc', title: '', body: '', holder: '', number: '', expires: null, listId: 'inbox', attachments: [], editedAt: Date.now() }, o)); }
  function openNote(id) {
    const n = taskById(id); ui.selected = id; ui.dayPanel = null;
    const want = n && n.archived ? 'notes-archive' : n && isDoc(n) ? 'docs' : 'notes';
    if (!paperView(ui.view) || ui.search || ui.view !== want) ui.view = want;
    if (ui.search) { ui.search = ''; $('#search').value = ''; }
    render();
  }

  // ---- sharing and copying documents
  function downloadBlob(b, name) { const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  const safeName = s => (s || 'Document').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Document';
  async function filesOf(items) {
    const files = [];
    for (const raw of items) {
      const atts = (raw.attachments || []).filter(a => !a.arch);
      for (let i = 0; i < atts.length; i++) {
        const a = atts[i], b = await blobFor(a, false); if (!b) continue;
        const ext = (a.name.match(/\.[a-z0-9]{2,4}$/i) || [a.mime === 'application/pdf' ? '.pdf' : a.mime === 'image/png' ? '.png' : '.jpg'])[0];
        files.push(new File([b], safeName(noteTitle(raw)) + (atts.length > 1 ? ' ' + (i + 1) : '') + ext, { type: a.mime }));
      }
    }
    return files;
  }
  async function shareItems(items) {
    if (items.some(shut) && !(await needVault())) return;
    const files = await filesOf(items);
    if (!files.length) { toast('Nothing to send yet: add a file first.'); return; }
    const title = items.map(noteTitle).join(', ');
    if (navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, title }); }
      catch (e) {
        if (e.name === 'NotAllowedError') { ui.shareReady = { files, title }; openShareReady(); }
        else if (e.name !== 'AbortError') toast('Couldn’t open sharing: ' + e.message);
      }
      return;
    }
    files.forEach(f => downloadBlob(f, f.name));
    toast('Sharing isn’t available here, so the files were downloaded. Attach them to your email or WhatsApp.');
  }
  function openShareReady() {
    const el = $('#sheet'), r = ui.shareReady;
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true"><div class="sheet-head"><h2>Ready to send</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body"><p>' + r.files.length + ' file' + (r.files.length === 1 ? '' : 's') + ': ' + esc(unbr(r.title)) + '</p><button type="button" class="chipbtn solid" id="shareNow">' + I.share + 'Share</button></div></div>';
    el.hidden = false;
  }
  async function copyPicture(raw) {
    const a = (raw.attachments || []).find(x => !x.arch && /^image\//.test(x.mime)); if (!a) return;
    try {
      const b = await blobFor(a, false); const im = await loadImage(b);
      const png = await canvasBlob(im, im.naturalWidth, im.naturalHeight, 2400, 1, 'image/png');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      toast('Picture copied. Paste it into WhatsApp or an email with Ctrl+V.');
    } catch (e) { toast('Couldn’t copy the picture here. Use Share or Download instead.'); }
  }
  function detailsText(raw) {
    const d = E(raw), x = expInfo(d.expires);
    return [noteTitle(raw) + (d.holder ? ' (' + d.holder + ')' : ''), d.number ? 'Number: ' + d.number : '', d.expires ? 'Expiry: ' + fmtLong(d.expires) : ''].filter(Boolean).join('\n');
  }
  async function copyText(s, msg) { try { await navigator.clipboard.writeText(s); toast(msg || 'Copied'); } catch (e) { toast('Couldn’t copy here'); } }

  // ---- lightbox for photos and PDFs
  async function openLightbox(n, a) {
    if (!a) return;
    if (!isMedia(a)) {
      const b = await blobFor(a, false);
      if (!b) { toast(a.enc && !vault.key ? 'Unlock first to open this file.' : 'That file isn’t on this computer yet and couldn’t be downloaded.'); return; }
      downloadBlob(new File([b], a.name, { type: a.mime }), a.name); toast('Downloading ' + a.name); return;
    }
    const el = $('#lightbox'); const u = await urlFor(a, false);
    if (!u) { toast(a.enc && !vault.key ? 'Unlock first to open this file.' : 'That file isn’t on this computer yet and couldn’t be downloaded.'); return; }
    const atts = (n.attachments || []).filter(isMedia), i = atts.indexOf(a);
    el.innerHTML = '<div class="lb-bar"><span>' + esc(a.name) + '</span><span class="spacer"></span>' + (atts.length > 1 ? '<button type="button" class="iconbtn" data-lb="' + ((i - 1 + atts.length) % atts.length) + '" aria-label="Previous">' + I.left + '</button><button type="button" class="iconbtn" data-lb="' + ((i + 1) % atts.length) + '" aria-label="Next">' + I.right + '</button>' : '') + '<a class="chipbtn" href="' + u + '" download="' + esc(a.name) + '">Download</a><button type="button" class="iconbtn" data-lbclose="1" aria-label="Close">' + I.x + '</button></div>' +
      (a.mime === 'application/pdf' && drawPdf ? '<div class="lb-body lb-pages"><div class="lb-load">Opening ' + esc(a.name) + '…</div></div>' :
      '<div class="lb-body" data-lbclose="1">' + (a.mime === 'application/pdf' ? '<iframe src="' + u + '" title="' + esc(a.name) + '"></iframe>' : '<img src="' + u + '" alt="' + esc(a.name) + '">') + '</div>');
    el.hidden = false; el.dataset.note = n.id;
    if (a.mime === 'application/pdf' && drawPdf) showPdfPages(el, a);
  }
  // The phone app (and phone browsers) can't show a PDF inside the page, so it hung on a blank white sheet.
  // There Tally draws the pages itself, one under the other, sharp enough to zoom.
  const drawPdf = IN_APP || navigator.pdfViewerEnabled === false;
  let pdfShowing = 0;
  async function showPdfPages(el, a) {
    const me = ++pdfShowing, box = $('.lb-pages', el), live = () => me === pdfShowing && !el.hidden && box.isConnected;
    try {
      const b = await blobFor(a, false); if (!b) throw new Error('no file');
      const lib = await loadPdf();
      const doc = await lib.getDocument({ data: new Uint8Array(await b.arrayBuffer()) }).promise;
      if (!live()) { doc.destroy && doc.destroy(); return; }
      box.innerHTML = '';
      const cssW = Math.min(1000, box.clientWidth - 8 || 360), dpr = Math.min(3, window.devicePixelRatio || 1);
      for (let n = 1; n <= doc.numPages; n++) {
        if (!live()) break;
        const page = await doc.getPage(n), vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: cssW * dpr / vp0.width });
        const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.style.width = cssW + 'px';
        c.setAttribute('aria-label', 'Page ' + n + ' of ' + doc.numPages);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        box.appendChild(c);
        await page.render({ canvasContext: g, viewport: vp }).promise;
      }
      doc.destroy && doc.destroy();
    } catch (e) { if (live()) box.innerHTML = '<div class="lb-load">Couldn’t show this PDF here. Use Download to open it in another app.</div>'; }
  }

  // ---- Keep-style staggered columns: each card goes into the shortest column, in order
  function masonry() {
    document.querySelectorAll('#content .ngrid').forEach(g => {
      const cards = [...g.querySelectorAll('.ncard')]; if (!cards.length) return;
      const w = g.clientWidth || 800, n = Math.max(1, Math.floor((w + 12) / 232));
      if (g.classList.contains('masonry') && g.children.length === n) return;
      g.innerHTML = ''; g.classList.add('masonry');
      const cols = Array.from({ length: n }, () => { const c = document.createElement('div'); c.className = 'ncol'; g.appendChild(c); return c; });
      cards.forEach(c => { cols.reduce((a, b) => b.offsetHeight < a.offsetHeight ? b : a).appendChild(c); });
    });
  }
  let mTimer; window.addEventListener('resize', () => { clearTimeout(mTimer); mTimer = setTimeout(() => { if (paperView(ui.view) && !ui.search) renderMain(); }, 150); });
  // ---- shared from another app on the phone (Android share sheet → Tally)
  async function takeShared() {
    try {
      const c = await caches.open('tally-share'); const m = await c.match('/__share/meta'); if (!m) return;
      const meta = await m.json(); const files = [];
      for (let i = 0; i < meta.n; i++) { const r = await c.match('/__share/' + i); if (r) files.push(new File([await r.blob()], decodeURIComponent(r.headers.get('X-Name') || 'file'), { type: r.headers.get('Content-Type') || '' })); }
      await caches.delete('tally-share');
      const body = [meta.title, meta.text, meta.url].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join('\n');
      if (!files.length) { askTaskOrNote({ title: meta.title, text: meta.text, url: meta.url, from: 'shared' }); return; } // text only (an email, a message, a link): a task or a note, you choose
      snapshot(); const n = newNote({ body }); save();
      ui.view = 'notes'; ui.selected = n.id; render();
      if (files.length) await addFiles(n, files, true);
      render(); toast('Saved to Notes. Tap “Move to Important Documents” if it’s an ID or license.', true);
    } catch (e) { }
  }

  /* ---- Emails (or anything) into tasks: shared from the phone's Outlook app (Share → Tally), or the "+ Task" bookmark on a computer
     (Outlook on the web: takes the open email's subject and a link back to it; on any page, the text you've selected or the page's title) ---- */
  function askTaskOrNote(x) {
    const clean = v => String(v || '').replace(/\r/g, '').trim();
    let title = clean(x.title), text = clean(x.text), url = clean(x.url);
    if (!title) { const first = text.split('\n').find(l => l.trim()) || ''; title = first.length <= 120 ? first : first.slice(0, 100) + '…'; }
    title = title.replace(/^(re|fw|fwd)\s*:\s*/i, '').slice(0, 200);
    const notes = [text && text !== title ? text : '', url].filter(Boolean).join('\n').slice(0, 4000);
    ui.share = { title, notes, body: [x.title, x.text, x.url].map(clean).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join('\n') };
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="shTitle"><div class="sheet-head"><h2 id="shTitle">Add to Tally</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<label class="field"><span class="field-label">Task</span><input class="ctl" id="shName" value="' + esc(title) + '" placeholder="What to do" autocomplete="off"></label>' +
      (notes ? '<label class="field"><span class="field-label">Notes</span><textarea class="ctl" id="shNotes" rows="4">' + esc(notes) + '</textarea></label>' : '') +
      '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" data-shgo="today">' + I.sun + 'Add for today</button><button type="button" class="chipbtn" data-shgo="task">' + I.plus + 'Add task</button><span class="spacer"></span><button type="button" class="linkbtn" data-shgo="note">Save as a note</button></div></div></div>';
    el.hidden = false; setTimeout(() => { const n = $('#shName'); if (n) { n.focus(); n.select(); } }, 40);
    el.querySelectorAll('[data-shgo]').forEach(b => b.onclick = () => {
      const how = b.dataset.shgo, sh = ui.share; ui.share = null;
      const name = ($('#shName').value || '').trim(), nts = $('#shNotes') ? $('#shNotes').value.trim() : '';
      snapshot();
      if (how === 'note') { const n = newNote({ body: sh.body }); save(); closeSheet(); ui.view = 'notes'; ui.selected = n.id; render(); toast('Saved to Notes', true); return; }
      if (!name) { $('#shName').focus(); return; }
      const t = newTask({ title: name, notes: nts, due: how === 'today' ? todayISO() : null, myDay: how === 'today' ? todayISO() : null });
      save(); closeSheet(); ui.view = how === 'today' ? 'myday' : 'all'; ui.selected = t.id; render(); toast('Task added: ' + name, true);
    });
    $('#shName').onkeydown = e => { if (e.key === 'Enter') el.querySelector('[data-shgo="today"]').click(); };
  }
  function taskFromLink() {
    let qs; try { qs = new URLSearchParams(location.search); } catch (e) { return; }
    const title = qs.get('task'); if (title === null) return;
    history.replaceState(null, '', location.pathname);
    askTaskOrNote({ title, text: qs.get('notes') || '', url: qs.get('url') || '' });
  }
  function taskBookmarklet() {
    return 'javascript:(()=>{const q=s=>document.querySelector(s),j=e=>e?e.innerText.replace(/\\s+/g,\' \').trim():\'\';' +
      'let t=String(getSelection()).trim(),n=\'\';if(!t&&/outlook|office|live\\.com/.test(location.host)){t=j(q(\'[role=main] [role=heading][aria-level="2"]\'))||j(q(\'[role=main] [role=heading]\'))||j(q(\'[role=heading][aria-level="2"]\'));}' +
      'if(t.length>200){n=t;t=t.slice(0,120)}if(!t)t=document.title.replace(/\\s*[-|]\\s*(Outlook|Mail).*$/i,\'\');' +
      'window.open(' + JSON.stringify(location.origin + location.pathname).replace(/"/g, "'") + '+\'?task=\'+encodeURIComponent(t)+\'&notes=\'+encodeURIComponent(n.slice(0,1500))+\'&url=\'+encodeURIComponent(location.href),\'tally\')})()';
  }
  function openEmailTasks() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="etTitle"><div class="sheet-head"><h2 id="etTitle">Turn emails into tasks</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<p>Tally isn’t connected to your inbox. You pick the emails, one at a time.</p>' +
      '<h3>On your phone</h3><ol class="howto"><li>In the Outlook app, open the email.</li><li>Press and hold the subject (or any lines you want to keep) to select it, then tap <b>Share</b> → <b>Tally</b>.</li><li>Tally opens with it as the task. Tap <b>Add for today</b> or <b>Add task</b>.</li></ol>' +
      '<p class="hint">Tally needs to be installed on the phone (it is if it’s on your home screen). Gmail and other apps work the same way.</p>' +
      (isPhone() ? '' : '<h3>On this computer</h3><p>Drag this button to your bookmarks bar (Ctrl+Shift+B shows the bar): <a class="ko-bmbtn" href="' + esc(taskBookmarklet()) + '" data-tbm="1" title="Drag me to your bookmarks bar">+ Task</a> <button type="button" class="linkbtn" data-tbmcopy="1">or copy it</button></p>' +
        '<p>In Outlook on the web (outlook.office.com or outlook.com), open an email and click <b>+ Task</b>. Tally opens with the subject and a link back to the email. If it doesn’t pick up the subject, select it (or any text) first. It works on any web page the same way.</p>' +
        '<p class="hint">The Outlook desktop app has no bookmarks: open the email in Outlook on the web instead, or copy the subject into the add box.</p>') + '</div></div>';
    el.hidden = false;
    const bm = el.querySelector('[data-tbm]'); if (bm) bm.onclick = e => { e.preventDefault(); toast('Drag this button up to your bookmarks bar. Clicking it here does nothing.'); };
    const cp = el.querySelector('[data-tbmcopy]'); if (cp) cp.onclick = () => copyText(taskBookmarklet(), 'Bookmark');
  }

  // ---- reading the text in photos and PDFs, so search finds it (runs quietly on computers, one file at a time)
  const ocr = { worker: null, busy: false, left: 0, skip: new Set() };
  const absUrl = p => new URL(p, location.href).href;
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
  async function ocrImage(blob) {
    if (!window.Tesseract) await loadScript('vendor/ocr/tesseract.min.js');
    if (!ocr.worker) ocr.worker = await window.Tesseract.createWorker('eng', 1, { workerPath: absUrl('vendor/ocr/worker.min.js'), corePath: absUrl('vendor/ocr/'), langPath: absUrl('vendor/ocr/lang'), gzip: false });
    const { data } = await ocr.worker.recognize(blob);
    return data.text || '';
  }
  async function pdfText(blob) {
    const lib = await loadPdf();
    const doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    let text = '';
    for (let p = 1; p <= Math.min(doc.numPages, 5); p++) { const tc = await (await doc.getPage(p)).getTextContent(); text += tc.items.map(i => i.str).join(' ') + '\n'; }
    if (text.replace(/\s/g, '').length < 20) { // a scan: read page 1 as a picture
      const c = await pdfPageCanvas(doc, 1, 2000);
      text = await ocrImage(await new Promise(res => c.toBlob(res, 'image/png')));
    }
    doc.destroy && doc.destroy();
    return text;
  }
  const ocrQueue = () => { const q = []; S.tasks.forEach(t => (t.attachments || []).forEach(a => { if (!a.ocr && !a.enc && !t.locked && isMedia(a) && !ocr.skip.has(a.id)) q.push([t.id, a.id]); })); return q; };
  async function runOcr() {
    if (ocr.busy || IS_ANDROID || document.hidden) return;
    const q = ocrQueue(); ocr.left = q.length;
    if (!q.length) { if (ocr.worker) { ocr.worker.terminate(); ocr.worker = null; } return; }
    ocr.busy = true;
    const [tid, aid] = q[0];
    try {
      const t = taskById(tid), a = t && (t.attachments || []).find(x => x.id === aid);
      const b = a && await blobFor(a, false);
      if (!b) { ocr.skip.add(aid); }
      else {
        const text = (a.mime === 'application/pdf' ? await pdfText(b) : await ocrImage(b)).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, t && t.type === 'daynote' ? 1000 : 3000);
        const t2 = taskById(tid), a2 = t2 && !t2.locked && (t2.attachments || []).find(x => x.id === aid);
        if (a2) { a2.text = text; a2.ocr = true; persistLocal(); schedulePush(); autoExpiryScan(); }
      }
    } catch (e) { ocr.skip.add(aid); }
    finally { ocr.busy = false; ocr.left = Math.max(0, ocr.left - 1); if (paperView(ui.view) && !document.activeElement.closest('#detail')) { const el = $('#content'); const st = el.scrollTop; renderMain(); el.scrollTop = st; } setTimeout(runOcr, 800); }
  }

  // ---- automatic weekly backup, kept in your private storage (last 8)
  const BK_KEY = 'tally.backup.last';
  const bkDir = () => sync.user.id + '/backups';
  async function listBackups() {
    const { data, error } = await sync.client.storage.from('attachments').list(bkDir(), { limit: 100 });
    if (error) throw error;
    return (data || []).filter(o => /^\d{4}-\d\d-\d\d\.json$/.test(o.name)).sort((a, b) => b.name.localeCompare(a.name));
  }
  async function weeklyBackup(force) {
    if (!syncReady()) return false;
    const last = Number(localStorage.getItem(BK_KEY) || 0);
    if (!force && Date.now() - last < 7 * 86400000) return false;
    try {
      const files = await listBackups();
      const newest = files[0] ? D.fromISO(files[0].name.slice(0, 10)).getTime() : 0;
      if (!force && newest && Date.now() - newest < 7 * 86400000) { localStorage.setItem(BK_KEY, String(newest)); return false; }
      const name = todayISO() + '.json';
      const { error } = await sync.client.storage.from('attachments').upload(bkDir() + '/' + name, new Blob([JSON.stringify(S)], { type: 'application/json' }), { upsert: true, contentType: 'application/json' });
      if (error) throw error;
      localStorage.setItem(BK_KEY, String(Date.now()));
      const old = files.filter(o => o.name !== name).slice(7).map(o => bkDir() + '/' + o.name);
      if (old.length) await sync.client.storage.from('attachments').remove(old);
      return true;
    } catch (e) { return false; }
  }
  /* ---- backups on this computer: a file each week in a folder you pick (last 13 kept, about 3 months) ---- */
  // The folder is remembered (IndexedDB). Chrome may ask once per start to allow saving there; picking
  // "Allow on every visit" makes it fully automatic. Phones (no folder access) download a file instead.
  const LB = { KEEP: 13, LAST: 'tally.localbackup.last', RX: /^Tally backup (\d{4}-\d\d-\d\d)\.json$/, dir: null, loaded: false };
  const folderOK = () => typeof window.showDirectoryPicker === 'function' && !isPhone();
  async function lbDir() { if (!LB.loaded) { LB.loaded = true; try { LB.dir = STORE.off ? null : await dbGet('backupDir'); } catch (e) { } } return LB.dir; }
  function blobToDataUrl(b) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); }); }
  // Everything in one file: your data, plus photos and PDFs (as stored; locked ones stay scrambled)
  async function backupBlob() {
    const files = {}, atts = [];
    S.tasks.concat((S.trash && S.trash.tasks) || []).forEach(t => (t.attachments || []).forEach(a => atts.push(a)));
    for (const a of atts) for (const thumb of [false, true]) {
      try { const b = await blobFor(a, thumb, true); if (b) files[a.id + (thumb ? '_t' : '')] = await blobToDataUrl(b); } catch (e) { }
    }
    return new Blob([JSON.stringify({ tally: 'backup', version: 1, made: new Date().toISOString(), data: S, files })], { type: 'application/json' });
  }
  const backupName = () => 'Tally backup ' + todayISO() + '.json';
  async function downloadBackup() {
    const b = await backupBlob(), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = backupName(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    try { localStorage.setItem(LB.LAST, String(Date.now())); } catch (e) { }
  }
  async function writeToFolder(dir) {
    const fh = await dir.getFileHandle(backupName(), { create: true }), w = await fh.createWritable();
    await w.write(await backupBlob()); await w.close();
    const old = [];
    for await (const [name, h] of dir.entries()) if (h.kind === 'file' && LB.RX.test(name)) old.push(name);
    old.sort().reverse().slice(LB.KEEP).forEach(n => dir.removeEntry(n).catch(() => { }));
    try { localStorage.setItem(LB.LAST, String(Date.now())); } catch (e) { }
  }
  // One click when Chrome wants permission again
  function lbAsk(dir) {
    if (document.getElementById('lbAsk')) return;
    const el = document.createElement('div'); el.id = 'lbAsk'; el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9000;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:10px 12px;box-shadow:var(--shadow);display:flex;gap:10px;align-items:center;font:14px var(--font-body)';
    el.innerHTML = '<span>Time for this week’s backup.</span><button type="button" class="chipbtn solid" id="lbGo">Save it</button><button type="button" class="iconbtn" id="lbLater" aria-label="Later">' + I.x + '</button>';
    document.body.appendChild(el);
    $('#lbLater').onclick = () => el.remove();
    $('#lbGo').onclick = async () => {
      try { if ((await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') { toast('Not saved: Tally wasn’t allowed to use the folder'); return; } await writeToFolder(dir); el.remove(); toast('Backup saved to your folder'); }
      catch (e) { toast('Couldn’t save the backup: ' + (e.message || e)); }
    };
  }
  // The Windows program saves straight to Documents\Tally backups: no folder to pick, nothing to allow
  async function deskBackup() {
    const path = await DESK.invoke('save_backup', { name: backupName(), content: await (await backupBlob()).text() });
    try { localStorage.setItem(LB.LAST, String(Date.now())); } catch (e) { }
    return path;
  }
  async function weeklyLocal(force) {
    const last = Number(localStorage.getItem(LB.LAST) || 0);
    if (!force && Date.now() - last < 7 * 86400000) return;
    if (DESK) { try { await deskBackup(); } catch (e) { } return; }
    const dir = folderOK() && await lbDir(); if (!dir) return;
    try {
      const perm = await dir.queryPermission({ mode: 'readwrite' });
      if (perm === 'granted') await writeToFolder(dir); else lbAsk(dir);
    } catch (e) { }
  }
  async function pickBackupFolder() {
    try {
      const dir = await window.showDirectoryPicker({ id: 'tally-backups', mode: 'readwrite', startIn: 'documents' });
      LB.dir = dir; LB.loaded = true; await dbPut([['backupDir', dir]]);
      await writeToFolder(dir); toast('Backup saved. A new one is added every week.'); openBackups();
    } catch (e) { if (e && e.name !== 'AbortError') toast('Couldn’t use that folder: ' + (e.message || e)); }
  }
  async function openBackups() {
    const el = $('#sheet');
    const head = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="bkTitle"><div class="sheet-head"><h2 id="bkTitle">Backups</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">';
    const dir = folderOK() ? await lbDir() : null, last = Number(localStorage.getItem(LB.LAST) || 0);
    const local = '<h3>On this ' + (isPhone() ? 'phone' : 'computer') + '</h3>' + (DESK
      ? '<p>Every week the Tally program saves a backup file, with your photos and PDFs, to <b>Documents\\Tally backups</b>. The last ' + LB.KEEP + ' are kept (about 3 months).' + (last ? ' Last one: ' + esc(fmtLong(D.toISO(new Date(last)))) + '.' : '') + '</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="chipbtn solid" id="lbDeskNow">Back up now</button><button type="button" class="chipbtn" id="lbDeskOpen">Open the folder</button></div>'
      : folderOK()
      ? (dir ? '<p>Every week Tally saves a backup file, with your photos and PDFs, to the folder <b>' + esc(dir.name) + '</b>. The last ' + LB.KEEP + ' are kept (about 3 months).' + (last ? ' Last one: ' + esc(fmtLong(D.toISO(new Date(last)))) + '.' : '') + '</p><p class="hint">If Chrome asks whether Tally may save to the folder, choose <b>Allow on every visit</b> so it happens on its own.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="chipbtn solid" id="lbNow">Back up now</button><button type="button" class="chipbtn" id="lbPick">Change folder</button></div>'
        : '<p>Pick a folder (for example a new <b>Tally backups</b> folder in Documents, or in OneDrive). Tally then saves a backup file there every week, photos and PDFs included, and keeps the last ' + LB.KEEP + ' (about 3 months).</p><button type="button" class="chipbtn solid" id="lbPick">Choose a folder…</button>')
      : '<p>Download a backup file (photos and PDFs included). It goes to your Downloads.</p><button type="button" class="chipbtn solid" id="lbDown">Download backup</button>') +
      '<p class="hint" style="margin-top:10px">To restore one: Settings → Restore from a backup → Choose the backup file.</p>';
    if (!syncReady()) { el.innerHTML = head + local + '<h3>Online</h3><p>Online backups need sync. Turn on sync to also get a weekly copy in your private storage.</p></div></div>'; el.hidden = false; return; }
    el.innerHTML = head + local + '<h3>Online</h3><p>Once a week Tally saves a full copy of your tasks, notes and documents to your private storage. The last 8 are kept. Photos and PDFs aren’t copied again; they stay in storage for 30 days after you delete them, so a restore can still show them.</p><div id="bkList" class="hint">Loading…</div><div style="margin-top:12px"><button type="button" class="chipbtn" id="bkNow">Back up online now</button></div></div></div>';
    el.hidden = false;
    try {
      const files = await listBackups();
      $('#bkList').outerHTML = files.length ? '<div class="bklist">' + files.map(o => '<div class="bkrow"><span>' + esc(fmtLong(o.name.slice(0, 10))) + (o.metadata && o.metadata.size ? ' <span class="hint">' + Math.max(1, Math.round(o.metadata.size / 1024)) + ' KB</span>' : '') + '</span><button type="button" class="chipbtn" data-bkrestore="' + esc(o.name) + '">Restore</button></div>').join('') + '</div>' : '<p class="hint" id="bkList">No backups yet. The first one is made automatically within an hour, or click Back up now.</p>';
    } catch (e) { $('#bkList').textContent = 'Couldn’t read backups: ' + (e.message || e) + (/bucket/i.test(e.message || '') ? ' (run the photo storage setup in Supabase)' : ''); }
  }
  async function restoreBackup(name, btn) {
    if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Click again to replace everything'; return; }
    try {
      const { data, error } = await sync.client.storage.from('attachments').download(bkDir() + '/' + name); if (error) throw error;
      const d = JSON.parse(await data.text());
      if (!d || d.version !== 1 || !Array.isArray(d.tasks) || !Array.isArray(d.lists)) throw new Error('not a Tally backup');
      snapshot(); S = d; S.trash = S.trash || { tasks: [], lists: [] }; S.groups = S.groups || [];
      ui.selected = null; vault.plain = {}; vault.json = {}; vault.sealedAs = {}; if (vault.key) openPlain();
      save(); applyTheme(); render(); closeSheet(); toast('Restored the backup from ' + fmtLong(name.slice(0, 10)), true);
    } catch (e) { toast('Couldn’t restore: ' + (e.message || e)); }
  }

  // ---- events (bound once)
  function bindNotes() {
    const content = $('#content'), det = $('#detail');
    const selRaw = () => { const t = ui.selected && taskById(ui.selected); return t || null; };
    content.addEventListener('keydown', e => {
      if (e.target.id === 'nNew' && e.key === 'Enter' && e.target.value.trim()) {
        const v = e.target.value.trim(); snapshot(); newNote({ title: v }); save(); e.target.value = ''; renderMain(); $('#nNew').focus(); toast('Note saved', true);
      }
      if (e.target.id === 'dNew' && e.key === 'Enter' && e.target.value.trim()) {
        const v = e.target.value.trim(); snapshot(); const d = newDoc({ title: v }); save(); e.target.value = ''; openNote(d.id); toast('Now add a photo or PDF of it', true);
      }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ncard')) { e.preventDefault(); cardClick(e.target.dataset.note); }
    });
    function cardClick(id) {
      if (ui.docSel) { ui.docSel.has(id) ? ui.docSel.delete(id) : ui.docSel.add(id); renderMain(); return; }
      openNote(id);
    }
    // sub-steps shown under tasks: tick them right in the list (runs before the row opens the task)
    content.addEventListener('click', e => {
      const sd = e.target.closest('[data-stepdone]');
      if (sd) { e.stopPropagation(); const [tid, sid] = sd.dataset.stepdone.split(':'); const t = taskById(tid); const s = t && t.steps.find(x => x.id === sid); if (s) { s.done = !s.done; save(); render(); } return; }
      const sf = e.target.closest('[data-stepfold]');
      if (sf) { e.stopPropagation(); const t = taskById(sf.dataset.stepfold); if (t) { t.fold = !t.fold; save(); renderMain(); } }
    }, true);
    document.addEventListener('click', e => { const xd = e.target.closest && e.target.closest('[data-expdoc]'); if (xd) { e.stopPropagation(); e.preventDefault(); ui.selected = xd.dataset.expdoc; ui.dayPanel = null; render(); } }, true);
    content.addEventListener('click', e => {
      const oi = e.target.closest('[data-openitem]'); if (oi) { ui.selected = oi.dataset.openitem; ui.dayPanel = null; render(); return; }
      if (e.target.closest('[data-vunlock]')) { needVault(); return; }
      const xa = e.target.closest('[data-exparch]'); if (xa) { snapshot(); const t = taskById(xa.dataset.exparch); t.archived = true; t.pinned = false; save(); render(); toast('Archived ' + docName(t), true); return; }
      const ds = e.target.closest('[data-dshare]'); if (ds) { e.stopPropagation(); shareItems([taskById(ds.dataset.dshare)]); return; }
      const dd = e.target.closest('[data-ddown]'); if (dd) { e.stopPropagation(); const r = taskById(dd.dataset.ddown); if (r && r.locked && !vault.key) { toast('Unlock it first'); return; } if (r) filesOf([r]).then(fs => { if (!fs.length) { toast('Nothing to download yet'); return; } fs.forEach(f => downloadBlob(f, f.name)); toast(fs.length === 1 ? 'Downloaded' : fs.length + ' files downloaded'); }, () => toast('Couldn’t download it')); return; }
      if (e.target.closest('[data-dsharesel]')) { shareItems([...ui.docSel].map(taskById).filter(Boolean)); return; }
      if (e.target.closest('[data-dselcancel]')) { ui.docSel = null; renderMain(); return; }
      const pn = e.target.closest('[data-npin]'); if (pn) { e.stopPropagation(); const n = taskById(pn.dataset.npin); n.pinned = !n.pinned; save(); renderMain(); return; }
      const nn = e.target.closest('[data-nnew]');
      if (nn) {
        if (nn.dataset.nnew === 'list') { snapshot(); const n = newNote({ kind: 'list', items: [] }); save(); openNote(n.id); setTimeout(() => $('#nNewItem') && $('#nNewItem').focus(), 30); }
        else pickFiles(null, 'note');
        return;
      }
      if (e.target.closest('[data-dnew]')) { pickFiles(null, 'doc'); return; }
      const nv = e.target.closest('.ntab[data-nview]'); if (nv) { setView(nv.dataset.nview); return; }
      const on = e.target.closest('[data-opennote]'); if (on) { openNote(on.dataset.opennote); return; }
      if (e.target.closest('a.nurl')) return; // a web link on a note card opens the link, not the note
      const card = e.target.closest('.ncard[data-note]'); if (card) { cardClick(card.dataset.note); return; }
    });
    $('#viewActions').addEventListener('click', e => {
      const nv = e.target.closest('[data-nview]'); if (nv) { setView(nv.dataset.nview); return; }
      if (e.target.closest('[data-vlock]')) lockVault();
      if (e.target.closest('[data-dselect]')) { ui.docSel = new Set(); ui.selected = null; render(); }
    });
    // right panel: files on any item, plus the note/document editors
    det.addEventListener('click', async e => {
      const raw = selRaw(); if (!raw) return;
      const ao = e.target.closest('[data-attopen]'); if (ao) { openLightbox(raw, raw.attachments.find(a => a.id === ao.dataset.attopen)); return; }
      const ad = e.target.closest('[data-attdel]'); if (ad) { removeAttachment(raw, ad.dataset.attdel); return; }
      const aa = e.target.closest('[data-attarch]'); if (aa) { snapshot(); const a = raw.attachments.find(x => x.id === aa.dataset.attarch); a.arch = !a.arch; if (!a.arch) delete a.arch; touchNote(raw); save(); if (raw.expAuto) autoExpiryScan(); render(); toast(a.arch ? 'File archived' : 'File brought back', true); return; }
      const sm = e.target.closest('[data-archsum]'); if (sm) { ui.showArchFiles = ui.showArchFiles === sm.dataset.archsum ? null : sm.dataset.archsum; }
      if (e.target.closest('[data-pickfiles]')) { pickFiles(raw); return; }
      if (e.target.closest('[data-vunlock]')) { needVault(); return; }
      const oi = e.target.closest('[data-openitem]'); if (oi) { ui.selected = oi.dataset.openitem; render(); return; }
      if (!isPaper(raw)) return;
      const n = E(raw);
      const k = e.target.closest('[data-ndact]');
      if (k) {
        const a = k.dataset.ndact;
        if (a === 'close') { ui.selected = null; render(); }
        if (a === 'pin') { raw.pinned = !raw.pinned; touchNote(raw); save(); render(); }
        if (a === 'archive') { snapshot(); raw.archived = !raw.archived; raw.pinned = raw.archived ? false : raw.pinned; touchNote(raw); ui.selected = null; save(); render(); toast(raw.archived ? 'Archived' : 'Brought back from the archive', true); }
        if (a === 'lock') { raw.locked ? unlockItem(raw) : lockItem(raw); }
        if (a === 'tolist' && isKNote(raw)) { // Keep-style: each line becomes an item ("[x] " lines start ticked)
          const tb = $('#nBody'); if (tb && !tb.hidden) n.body = tb.value;
          snapshot(); n.items = (n.body || '').split('\n').map(l => { const m = l.match(NCHK); const t = (m ? l.slice(m[0].length) : l.replace(NBUL, '')).trim(); return t ? { id: uid(), text: t, done: !!(m && m[2] !== ' '), lvl: nLvl(l.match(/^\s*/)[0]) } : null; }).filter(Boolean);
          n.body = ''; raw.kind = 'list'; touchNote(raw); save(); render(); setTimeout(() => $('#nNewItem') && $('#nNewItem').focus(), 30); return;
        }
        if (a === 'totext' && isKNote(raw)) { snapshot(); n.body = (n.items || []).map(i => '    '.repeat(ilvl(i)) + i.text).join('\n'); n.items = undefined; raw.kind = 'text'; touchNote(raw); save(); render(); return; }
        if (a === 'move') {
          snapshot();
          if (isKNote(raw)) { if (n.kind === 'list') { n.body = (n.items || []).map(i => (i.done ? '[x] ' : '') + i.text).join('\n'); n.items = undefined; } raw.kind = 'text'; raw.type = 'doc'; raw.docByHand = true; raw.archived = false; raw.pinned = false; ui.view = 'docs'; }
          else { raw.type = 'note'; raw.kind = 'text'; ui.view = 'notes'; }
          touchNote(raw); save(); render(); toast(isDoc(raw) ? 'Moved to Important Documents' : 'Moved to Notes', true);
        }
        if (a.startsWith('expno:')) { const e = (raw.expDocs || []).find(x => x.k === a.slice(6)); if (e) { e.no = true; placeDocTask(raw, e); } touchNote(raw); save(); render(); return; }
        if (a === 'clearexp') { raw.expAuto = false; raw.expNo = true; setExpiry(raw, null); touchNote(raw); save(); render(); }
        if (a === 'del') { snapshot(); trashTask(raw); save(); render(); toast((isDoc(raw) ? 'Document' : 'Note') + ' moved to Recently deleted', true); }
        return;
      }
      const d2 = e.target.closest('[data-dact2]');
      if (d2) {
        const a = d2.dataset.dact2;
        if (a === 'share') shareItems([raw]);
        if (a === 'copy') copyPicture(raw);
        if (a === 'download') { (await filesOf([raw])).forEach(f => downloadBlob(f, f.name)); }
        if (a === 'details') copyText(detailsText(raw), 'Details copied');
        if (a === 'copynum') copyText(n.number || '', 'Number copied');
        return;
      }
      const ne = e.target.closest('[data-nitemedit]'); if (ne && !e.target.closest('[data-jlink], a')) { const inp = ne.parentElement.querySelector('input[data-nitem]'); ne.hidden = true; inp.hidden = false; hlAll(); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); return; }
      const it = e.target.closest('[data-nitemdone]'); if (it) { const ix = n.items.findIndex(i => i.id === it.dataset.nitemdone), x = n.items[ix], to = !x.done; x.done = to; kidsOf(n.items, ix).forEach(k => { k.done = to; }); touchNote(raw); save(); renderDetail(); renderMain(); return; }
      const idl = e.target.closest('[data-nitemdel]'); if (idl) { n.items = n.items.filter(i => i.id !== idl.dataset.nitemdel); touchNote(raw); save(); renderDetail(); renderMain(); return; }
    });
    det.addEventListener('input', e => {
      const raw = selRaw(); if (!raw || !isPaper(raw)) return; const n = E(raw);
      if (e.target.id === 'nTitle') { raw.title = e.target.value; raw.titleAuto = false; retitleTasks(raw); touchNote(raw); save(); renderMain(); }
      if (e.target.id === 'nBody') { n.body = e.target.value; touchNote(raw); save(); renderMain(); autosize(e.target); const l = $('#dLinks'); if (l) l.innerHTML = linksHtml({ notes: n.body, title: raw.title }); }
      if (e.target.id === 'dHolder') { if (raw.holderAuto && raw.holder) ui.autoHolder = { id: raw.id, name: raw.holder.trim() }; if (!e.target.value.trim() && ui.autoHolder && ui.autoHolder.id === raw.id) { const m = S.settings.meNames || (S.settings.meNames = []); if (!isMe(ui.autoHolder.name)) m.push(ui.autoHolder.name); ui.autoHolder = null; } raw.holder = e.target.value; raw.holderAuto = false; retitleTasks(raw); touchNote(raw); save(); }
      if (e.target.id === 'dNumber') { n.number = e.target.value; touchNote(raw); save(); }
      if (e.target.dataset.nitem) { const x = n.items.find(i => i.id === e.target.dataset.nitem); if (x) { x.text = e.target.value; touchNote(raw); save(); renderMain(); const l = $('#dLinks'); if (l) l.innerHTML = linksHtml({ title: raw.title, notes: n.items.map(i => i.text).join(' ') }); } }
    });
    det.addEventListener('focusout', e => { // done editing an item with links: show the links again
      const inp = e.target.dataset && e.target.dataset.nitem && e.target, v = inp && inp.parentElement.querySelector('[data-nitemedit]'); if (!inp) return;
      if (linkish(inp.value)) { let w = v; if (!w) { w = document.createElement('div'); w.className = 'nitext nview'; w.dataset.nitemedit = inp.dataset.nitem; w.title = 'Click to edit'; inp.parentElement.insertBefore(w, inp.parentElement.querySelector('.hl-back') || inp); } w.innerHTML = linkify(inp.value); w.hidden = false; inp.hidden = true; }
    });
    det.addEventListener('change', e => {
      const raw = selRaw(); if (!raw || !isPaper(raw)) return;
      if (e.target.id === 'nExp') { raw.expAuto = false; raw.expNo = !e.target.value; setExpiry(raw, e.target.value || null); touchNote(raw); save(); render(); }
      if (e.target.id === 'nLead') { setLead(raw, Number(e.target.value)); touchNote(raw); save(); render(); }
      if (e.target.id === 'dHolder') renderMain();
    });
    det.addEventListener('keydown', e => {
      const raw = selRaw(); if (!raw || !isPaper(raw)) return; const n = E(raw);
      if (sug && sug.inp === e.target && sug.sel >= 0 && (e.key === 'Enter' || e.key === 'Tab')) return; // the [[ list takes the keys
      if (e.target.id === 'nNewItem' && e.key === 'Enter' && e.target.value.trim()) { n.items = (n.items || []).concat([{ id: uid(), text: e.target.value.trim(), done: false }]); touchNote(raw); save(); renderDetail(); renderMain(); $('#nNewItem').focus(); }
      if (e.target.dataset.nitem && e.key === 'Enter') { e.preventDefault(); const idx = n.items.findIndex(i => i.id === e.target.dataset.nitem); const ni = { id: uid(), text: '', done: false, lvl: ilvl(n.items[idx]) }; n.items.splice(idx + 1, 0, ni); save(); renderDetail(); const inp = det.querySelector('[data-nitem="' + ni.id + '"]'); inp && inp.focus(); }
      if (e.target.dataset.nitem && e.key === 'Tab') { // under the item above (one level at most), or back out
        e.preventDefault(); const idx = n.items.findIndex(i => i.id === e.target.dataset.nitem), x = n.items[idx]; if (!x) return;
        const above = n.items.slice(0, idx).filter(i => i.done === x.done).pop();
        x.lvl = e.shiftKey ? Math.max(0, ilvl(x) - 1) : Math.min(NMAX, above ? ilvl(above) + 1 : 0, ilvl(x) + 1);
        touchNote(raw); save(); renderDetail(); renderMain(); const inp = det.querySelector('[data-nitem="' + x.id + '"]'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } return;
      }
      if (e.target.dataset.nitem && e.key === 'Backspace' && !e.target.value) { e.preventDefault(); const idx = n.items.findIndex(i => i.id === e.target.dataset.nitem); n.items.splice(idx, 1); save(); renderDetail(); renderMain(); const prev = det.querySelectorAll('[data-nitem]')[Math.max(0, idx - 1)]; prev ? prev.focus() : $('#nNewItem').focus(); }
    });
    // drag & drop files: onto the open panel or a card adds them; elsewhere on Notes/Documents makes a new one
    const dtTypes = e => [...((e.dataTransfer && e.dataTransfer.types) || [])];
    const hasFiles = e => dtTypes(e).includes('Files');
    // drags that start inside Tally (moving tasks, calendar chips, payments…) are left to their own handlers
    // (a drop inside re-draws the page, so the dragged row is gone and its dragend never reaches here:
    // clear the flag on every drop too, and a drag that carries files always came from outside)
    let dragInside = false;
    document.addEventListener('dragstart', () => { dragInside = true; }, true);
    document.addEventListener('dragend', () => { dragInside = false; }, true);
    document.addEventListener('drop', e => { if (!hasFiles(e)) setTimeout(() => { dragInside = false; }); }, true);
    const editable = el => el && el.closest && el.closest('input, textarea, [contenteditable=""], [contenteditable="true"]');
    const dropTarget = e => {
      if (!$('#sheet').hidden) return null;
      const inPanel = e.target.closest('#detail') && selRaw();
      if (inPanel) return { item: selRaw() };
      const card = e.target.closest('.ncard[data-note]');
      if (card) return { item: taskById(card.dataset.note) };
      const ji = e.target.closest('.jitem[data-jid]');
      if (ji) return { jid: ji.dataset.jid };
      const je = e.target.closest('.jentry[data-jiso]');
      if (je) return { jiso: je.dataset.jiso };
      if (paperView(ui.view) && !ui.search) return { make: ui.view === 'docs' ? 'doc' : 'note' };
      return null;
    };
    // what an outside drop lands on: files go anywhere that holds files; links (Outlook on the web, pictures from pages)
    // only onto an open item, a card or the journal, and never into a text box, where they paste as text
    const outsideTarget = e => {
      if (dragInside && !hasFiles(e)) return null;
      if (!hasFiles(e) && editable(e.target)) return null;
      const tg = dropTarget(e); return tg && (hasFiles(e) || !tg.make) ? tg : false;
    };
    const clearOver = () => { document.body.classList.remove('filedrag'); document.querySelectorAll('.ncard.over, .ndrop.over').forEach(x => x.classList.remove('over')); };
    document.addEventListener('dragover', e => {
      if (e.defaultPrevented) return;
      const tg = outsideTarget(e); if (tg === null) return;
      e.preventDefault(); // Chrome never opens what's dropped on Tally
      if (!tg) { e.dataTransfer.dropEffect = 'none'; clearOver(); return; }
      e.dataTransfer.dropEffect = 'copy';
      document.querySelectorAll('.ncard.over, .ndrop.over').forEach(x => x.classList.remove('over'));
      const c = e.target.closest('.ncard'); if (c) c.classList.add('over');
      if (e.target.closest('#detail')) { const dz = det.querySelector('.ndrop'); if (dz) dz.classList.add('over'); }
      document.body.classList.add('filedrag');
    });
    document.addEventListener('dragleave', e => { if (!e.relatedTarget) clearOver(); });
    // turn a dropped link into a file, when the site allows it
    const urlsIn = dt => {
      const out = []; let name = '', mime = '';
      const du = dt.getData('DownloadURL') || dt.getData('downloadurl');
      if (du) { const m = du.match(/^([^:]*):([^:]*):(.+)$/); if (m) { mime = m[1]; name = m[2]; out.push(m[3]); } }
      (dt.getData('text/uri-list') || '').split(/\r?\n/).forEach(x => { if (x && !x.startsWith('#')) out.push(x.trim()); });
      const html = dt.getData('text/html') || '';
      if (html) { const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('img[src], a[href]').forEach(x => out.push(x.getAttribute('src') || x.getAttribute('href'))); }
      const txt = (dt.getData('text/plain') || '').trim(); if (/^https?:\/\/\S+$/i.test(txt)) out.push(txt);
      return { urls: [...new Set(out.filter(u => /^(https?:|blob:|data:)/i.test(u)))], name, mime };
    };
    async function linkFiles(found) {
      for (const url of found.urls) {
        try {
          const r = await fetch(url, { credentials: 'include' }); if (!r.ok) continue;
          const bl = await r.blob(); const mime = bl.type || found.mime;
          if (!bl.size || /^text\/html/i.test(mime)) continue; // a sign-in or web page, not the attachment
          let name = found.name;
          if (!name) { const cd = r.headers.get('content-disposition') || ''; const m = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i); try { name = m ? decodeURIComponent(m[1]) : decodeURIComponent(new URL(url, location.href).pathname.split('/').pop()); } catch (_) { } }
          return [new File([bl], name || 'file', { type: mime })];
        } catch (_) { }
      }
      return null;
    }
    const NOT_FILE = 'Outlook only passed a link to that attachment, not the file. Click the attachment’s ⋯ → Download, then drag it in from Chrome’s downloads (top right).';
    document.addEventListener('drop', async e => {
      if (e.defaultPrevented) return;
      const tg = outsideTarget(e); if (tg === null) return;
      e.preventDefault(); clearOver();
      if (!tg) { toast('Drop files on a task’s Files box, a note, or a journal day.'); return; }
      const types = dtTypes(e);
      let files = [...(e.dataTransfer.files || [])];
      if (!files.length) {
        const found = urlsIn(e.dataTransfer); // read before waiting: the drop's data is gone afterwards
        if (found.urls.length) { toast('Getting the file…'); files = (await linkFiles(found)) || []; }
        if (!files.length) { toast(NOT_FILE + ' (Tally received: ' + (types.join(', ') || 'nothing') + ')'); return; }
      }
      let n = tg.item || (tg.jid ? (tg.jid.startsWith('new:') ? newEntry(tg.jid.slice(4)) : taskById(tg.jid)) : tg.jiso ? ensureDayNote(tg.jiso) : null);
      if (n && shut(n)) { if (!(await needVault())) return; }
      snapshot();
      if (!n) { n = tg.make === 'doc' ? newDoc({ title: files[0].name.replace(/\.[a-z0-9]+$/i, '') }) : newNote({}); ui.selected = n.id; }
      addFilesUI(n, files);
    });
    // pasting a longer note into the one-line "Take a note…" box: open it as a full note (a one-line box would squash it into a title)
    content.addEventListener('paste', e => {
      if (e.target.id !== 'nNew' || !e.clipboardData || (e.clipboardData.files && e.clipboardData.files.length)) return;
      const text = String(e.clipboardData.getData('text/plain') || '').replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '');
      if (!text.includes('\n') && text.length <= 120) return; // short one-liner: let it paste into the box as usual
      e.preventDefault(); e.stopPropagation();
      const typed = e.target.value.trim(); e.target.value = '';
      snapshot(); const n = newNote({ title: typed, body: text }); save(); openNote(n.id);
      setTimeout(() => { const ta = $('#nBody'); if (ta && !ta.hidden) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); autosize(ta); } }, 40);
      toast('Note saved', true);
    });
    document.addEventListener('paste', e => {
      const n = selRaw(); if (!n || shut(n)) return;
      const files = [...(e.clipboardData && e.clipboardData.files || [])]; if (!files.length) return;
      e.preventDefault(); addFilesUI(n, files);
    });
    $('#lightbox').addEventListener('click', e => {
      if (e.target.closest('[data-lbclose]') && !e.target.closest('img, iframe')) { $('#lightbox').hidden = true; pdfShowing++; return; }
      const nx = e.target.closest('[data-lb]'); if (nx) { const n = taskById($('#lightbox').dataset.note); openLightbox(n, n.attachments.filter(isMedia)[Number(nx.dataset.lb)]); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#lightbox').hidden) { e.stopPropagation(); $('#lightbox').hidden = true; } }, true);
    $('#filePick').addEventListener('change', e => {
      const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
      let n = ui.pickFor ? taskById(ui.pickFor) : null;
      snapshot(); if (!n) { n = ui.pickMake === 'doc' ? newDoc({ title: files[0].name.replace(/\.[a-z0-9]+$/i, '') }) : newNote({}); ui.selected = n.id; }
      addFilesUI(n, files);
    });
    $('#sheet').addEventListener('click', e => {
      if (e.target.id === 'vGo') vaultSubmit();
      if (e.target.id === 'bkNow') { e.target.disabled = true; e.target.textContent = 'Backing up…'; weeklyBackup(true).then(ok => { toast(ok ? 'Backup saved' : 'Backup didn’t work. Is sync on?'); openBackups(); }); }
      const br = e.target.closest('[data-bkrestore]'); if (br) restoreBackup(br.dataset.bkrestore, br);
      if (e.target.closest('#lbPick')) pickBackupFolder();
      if (e.target.closest('#lbDeskOpen')) DESK.invoke('open_backup_folder').catch(err => toast('Couldn’t open it: ' + (err.message || err)));
      if (e.target.closest('#lbDeskNow')) { const b = e.target.closest('#lbDeskNow'); b.disabled = true; b.textContent = 'Saving…'; deskBackup().then(() => { toast('Backup saved to Documents\\Tally backups'); openBackups(); }, err => { toast('Couldn’t save: ' + (err.message || err)); openBackups(); }); }
      if (e.target.closest('#lbDown')) downloadBackup().then(() => toast('Backup downloaded'), err => toast('Couldn’t make the backup: ' + (err.message || err)));
      if (e.target.closest('#lbNow')) { const b = e.target.closest('#lbNow'); b.disabled = true; b.textContent = 'Saving…'; lbDir().then(async dir => { try { if ((await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('not allowed to use the folder'); await writeToFolder(dir); const a = document.getElementById('lbAsk'); if (a) a.remove(); toast('Backup saved to ' + dir.name); } catch (err) { toast('Couldn’t save: ' + (err.message || err)); } openBackups(); }); }
      if (e.target.closest('#shareNow') && ui.shareReady) { const r = ui.shareReady; ui.shareReady = null; closeSheet(); navigator.share({ files: r.files, title: r.title }).catch(() => { }); }
    });
    $('#sheet').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'vPass' || e.target.id === 'vPass2')) vaultSubmit(); });
    $('#menu').addEventListener('click', e => { if (e.target.closest('[data-mact="backups"]')) { e.stopPropagation(); ui.menu = null; renderMenu(); openBackups(); } }, true);
    // auto-lock after 10 minutes without use, or 5 minutes in the background (with the app lock on: only after 15 minutes in the background)
    document.addEventListener('keydown', e => { if (document.body.classList.contains('applocked') && !(e.target.closest && e.target.closest('#applock'))) { e.stopPropagation(); e.preventDefault(); } }, true);
    ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (vault.key) armAutoLock(); }, true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) vault.hiddenAt = Date.now();
      else setTimeout(runOcr, 2000);
    });
  }

  // checkboxes/bullets in notes: tick, edit, insert, keep the list going on Enter
  function bindNoteLists() {
    const lineAt = (v, pos) => { const a = v.lastIndexOf('\n', pos - 1) + 1, b = v.indexOf('\n', pos); return { a, b: b < 0 ? v.length : b }; };
    const fire = ta => ta.dispatchEvent(new Event('input', { bubbles: true }));
    document.addEventListener('mousedown', e => { if (e.target.closest('[data-nins]')) e.preventDefault(); });
    document.addEventListener('click', e => {
      const ck = e.target.closest('[data-nchk]');
      if (ck) {
        e.stopPropagation(); e.preventDefault();
        const [id, i] = ck.dataset.nchk.split(':'), raw = taskById(id); if (!raw || shut(raw)) return;
        const n = E(raw), ls = (n.body || '').split('\n'), m = ls[+i] && ls[+i].match(NCHK); if (!m) return;
        ls[+i] = m[1] + (m[2] === ' ' ? '[x] ' : '[ ] ') + ls[+i].slice(m[0].length);
        n.body = ls.join('\n'); touchNote(raw); save(); render(); return;
      }
      if (e.target.closest('[data-nraw]') && !e.target.closest('.jlink, a')) { ui.nRaw = ui.selected; renderDetail(); const ta = $('#nBody'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); autosize(ta); } return; }
      const ins = e.target.closest('[data-nins]');
      if (ins) {
        let ta = $('#nBody'); if (!ta) return;
        const pre = ins.dataset.nins === 'chk' ? '[ ] ' : '• ';
        if (ta.hidden || document.activeElement !== ta) { // add a new line at the end
          if (ta.hidden) { ui.nRaw = ui.selected; renderDetail(); ta = $('#nBody'); }
          ta.focus(); const v = ta.value; ta.value = v + (v && !v.endsWith('\n') ? '\n' : '') + pre; ta.setSelectionRange(ta.value.length, ta.value.length); fire(ta); return;
        }
        const v = ta.value, pos = ta.selectionStart, { a } = lineAt(v, pos), line = v.slice(a);
        const m = line.match(NCHK) || line.match(NBUL), same = m && (pre === '[ ] ' ? NCHK.test(line) : NBUL.test(line));
        const cut = m ? m[0].length - m[1].length : 0, ind = m ? m[1].length : 0;
        const add = same ? '' : pre;
        ta.setRangeText(add, a + ind, a + ind + cut, 'end');
        const c = Math.max(a, pos + add.length - cut); ta.setSelectionRange(c, c); fire(ta);
      }
    }, true);
    // Tab / Shift+Tab: indent or outdent the line (or every selected line) by one level (4 spaces)
    document.addEventListener('keydown', e => {
      if (e.target.id !== 'nBody' || e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey || (sug && sug.inp === e.target)) return;
      e.preventDefault();
      const ta = e.target, v = ta.value, s0 = ta.selectionStart, s1 = ta.selectionEnd;
      const a = v.lastIndexOf('\n', s0 - 1) + 1, bi = v.indexOf('\n', Math.max(s1 - (s1 > s0 && v[s1 - 1] === '\n' ? 1 : 0), s0)), b = bi < 0 ? v.length : bi;
      const lines = v.slice(a, b).split('\n'); let d0 = 0, dAll = 0;
      const out = lines.map((l, k) => {
        if (!e.shiftKey) { if (nLvl(l.match(/^\s*/)[0]) >= NMAX) return l; if (k === 0) d0 = 4; dAll += 4; return '    ' + l; }
        const cut = (l.match(/^( {1,4}|\t)/) || [''])[0].length; if (k === 0) d0 = -cut; dAll -= cut; return l.slice(cut);
      });
      ta.setRangeText(out.join('\n'), a, b, 'preserve');
      if (s0 === s1) { const c = Math.max(a, s0 + d0); ta.setSelectionRange(c, c); } else ta.setSelectionRange(Math.max(a, s0 + d0), s1 + dAll);
      fire(ta); autosize(ta);
    });
    document.addEventListener('keydown', e => {
      if (e.target.id !== 'nBody' || e.key !== 'Enter' || e.shiftKey || (sug && sug.inp === e.target)) return;
      const ta = e.target, v = ta.value, pos = ta.selectionStart, { a } = lineAt(v, pos), line = v.slice(a, pos);
      const m = line.match(NCHK) || line.match(NBUL); if (!m) return;
      e.preventDefault();
      if (!line.slice(m[0].length).trim()) { // empty item: a sub-item moves out a level; a top item ends the list
        if (m[1]) { const cut = (m[1].match(/( {1,4}|\t)$/) || [''])[0].length; ta.setRangeText(line.slice(0, m[1].length - cut) + line.slice(m[1].length), a, pos, 'end'); fire(ta); return; }
        ta.setRangeText('', a, pos, 'end'); fire(ta); return;
      }
      const next = NCHK.test(line) ? m[1] + '[ ] ' : m[1] + '• ';
      ta.setRangeText('\n' + next, pos, ta.selectionEnd, 'end'); fire(ta); autosize(ta);
    });
    document.addEventListener('focusout', e => {
      if (e.target.id !== 'nBody') return;
      setTimeout(() => { if (document.activeElement && document.activeElement.id === 'nBody') return; const raw = ui.selected && taskById(ui.selected); const was = ui.nRaw; ui.nRaw = null; if (raw && isKNote(raw) && raw.kind !== 'list' && (was || hasRich(E(raw).body) || hasUrl(E(raw).body))) { const a = document.activeElement, id = a && a.id; renderDetail(); if (id && $('#' + id)) $('#' + id).focus(); } }, 120);
    });
  }
  function pickFiles(n, make) { ui.pickFor = n ? n.id : null; ui.pickMake = make || 'note'; $('#filePick').click(); }



  /* ====================== Journal: separate entries per day, each an outline with its own photos ====================== */
  // An entry is a day note: one line per bullet, a tab per indent level, "[ ] "/"[x] " for a task line. [[Name]] links things.
  const TASK_RE = /^\[( |x|X)\]\s?/;
  const parseOutline = text => { const ls = (text || '').split('\n').map(l => { const m = l.match(/^(\t*)(.*)$/); const tm = m[2].match(TASK_RE); return tm ? { lvl: m[1].length, text: m[2].slice(tm[0].length), task: true, done: tm[1] !== ' ' } : { lvl: m[1].length, text: m[2] }; }); return ls.length ? ls : [{ lvl: 0, text: '' }]; };
  const serializeOutline = lines => lines.map(l => '\t'.repeat(l.lvl) + (l.task ? (l.done ? '[x] ' : '[ ] ') : '') + l.text).join('\n').replace(/\s+$/, '');
  const entriesFor = iso => S.tasks.filter(t => isNote(t) && t.due === iso).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const newEntry = (iso, o) => newTask(Object.assign({ type: 'daynote', due: iso, listId: 'inbox', title: '', notes: '' }, o));
  function ensureDayNote(iso) { const es = entriesFor(iso); return es[es.length - 1] || newEntry(iso); }
  const isPage = t => t.type === 'page';
  const pageFor = name => S.tasks.find(t => isPage(t) && t.title.toLowerCase() === name.trim().toLowerCase());
  const LINK_RE = /\[\[([^\[\]\n]{1,60})\]\]/g;
  const linksIn = text => [...new Set([...(text || '').matchAll(LINK_RE)].map(m => m[1].trim()).filter(Boolean))];
  const jlinkBtn = (x, label) => '<button type="button" class="jlink" data-jlink="' + esc(x) + '">' + esc(label || x) + '</button>';
  // Auto-links: a name you've put in [[ ]] once (or that has a page) shows as a link wherever it's written later.
  // Whole words. A capitalized name matches only as written ("Will", never "will"); a name you linked in lowercase
  // ([[timecode]]) is a plain word, so it matches however it's capitalized ("Timecode" too); a lone first name is skipped when two linked names share it
  // ("Tim" when there's [[Tim Khan]] and [[Tim Ross]]); each page can turn it off (page.noAuto).
  let autoCache = { ver: -1, re: null, names: null };
  function autoLinkRe() {
    if (autoCache.ver === dataVer && autoCache.names) return autoCache.re;
    const seen = new Map(), off = new Set();
    const add = x => { x = (x || '').trim(); if (x && x.length >= 2 && /[A-Za-z]/.test(x) && !seen.has(x.toLowerCase())) seen.set(x.toLowerCase(), x); };
    S.tasks.forEach(t => {
      if (isPage(t)) { if (t.noAuto) off.add(t.title.trim().toLowerCase()); else add(t.title); }
      [t.title, t.notes, t.meet, isPaper(t) && !shut(t) ? [E(t).body || ''].concat((E(t).items || []).map(i => i.text)).join('\n') : ''].concat((t.steps || []).map(st => st.title)).forEach(v => { if (v && v.includes('[[')) linksIn(v).forEach(add); });
    });
    let names = [...seen.values()].filter(x => !off.has(x.toLowerCase()));
    names = names.filter(x => x.includes(' ') || names.filter(y => y.startsWith(x + ' ')).length < 2);
    names.sort((a, b) => b.length - a.length);
    const re = names.length ? new RegExp('(^|[^A-Za-z0-9_])(' + names.map(x => { const q = x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return /^[a-z]/.test(x) ? q.replace(/[a-z]/gi, c => '[' + c.toLowerCase() + c.toUpperCase() + ']') : q; }).join('|') + ')(?![A-Za-z0-9_])', 'g') : null;
    autoCache = { ver: dataVer, re, names, canon: new Map(names.map(x => [x.toLowerCase(), x])) };
    return re;
  }
  function autoLinkText(t) { // t: plain (not escaped) text without [[ ]]
    const re = autoLinkRe(); if (!re) return esc(t);
    let out = '', last = 0, m; re.lastIndex = 0;
    while ((m = re.exec(t))) { const at = m.index + m[1].length; out += esc(t.slice(last, at)) + jlinkBtn(autoCache.canon.get(m[2].toLowerCase()) || m[2], m[2]); last = at + m[2].length; }
    return out + esc(t.slice(last));
  }
  const autoHit = t => { const re = autoLinkRe(); if (!re || !t) return false; re.lastIndex = 0; const r = re.test(t); re.lastIndex = 0; return r; };
  const linkish = t => /\[\[|https?:\/\//.test(t || '') || autoHit(t); // something in it shows as a link
  // urls: true makes web addresses real links (used in notes); elsewhere they stay plain text inside clickable rows
  const urlLink = u => { const tail = (u.match(/[.,;:!?)\]'"]+$/) || [''])[0], core = u.slice(0, u.length - tail.length), href = /^https?:/i.test(core) ? core : 'https://' + core; return '<a class="nurl" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(core) + '</a>' + esc(tail); };
  const linkify = (s, urls) => {
    s = String(s ?? ''); let out = '', last = 0; const re = /\[\[([^\[\]\n]{1,60})\]\]|\b(?:https?:\/\/|www\.)\S+/g; let m;
    while ((m = re.exec(s))) { out += autoLinkText(s.slice(last, m.index)) + (m[1] ? jlinkBtn(m[1].trim()) : urls === true ? urlLink(m[0]) : esc(m[0])); last = m.index + m[0].length; }
    return out + autoLinkText(s.slice(last));
  };
  const hasUrl = t => /\b(?:https?:\/\/|www\.)\S/i.test(t || '');
  const entryTitle = lines => (lines.find(l => l.text.trim()) || { text: '' }).text.trim().slice(0, 80);
  const tKey = s => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const kids = (ls, i) => !!(ls[i + 1] && ls[i + 1].lvl > ls[i].lvl);
  const foldKey = l => tKey(l.text);
  // Which lines are hidden by a folded parent
  function hiddenSet(ls, folds) {
    const out = new Set(), f = new Set(folds || []);
    ls.forEach((l, i) => { if (out.has(i) || !f.has(foldKey(l)) || !kids(ls, i)) return; for (let j = i + 1; j < ls.length && ls[j].lvl > l.lvl; j++) out.add(j); });
    return out;
  }
  const linkedTask = (n, l) => n && l.task ? S.tasks.find(t => t.jFrom === n.id && t.jKey === tKey(l.text)) : null;
  function taskChip(t) { if (!t || !t.due) return ''; const over = isLate(t); return '<span class="jtchip' + (over ? ' over' : '') + '">' + I.cal + esc(D.dueLabel(t.due)) + (t.time ? ' ' + D.fmtTime(t.time) : '') + (t.recur ? ' ' + I.repeat : '') + '</span>'; }
  function lineHtml(l, i, ph, o) {
    o = o || {};
    const dot = o.hasKids ? '<button type="button" class="ol-dot fold' + (o.folded ? ' folded' : '') + '" data-olfold="' + i + '" title="' + (o.folded ? 'Show details' : 'Hide details') + '" aria-label="' + (o.folded ? 'Show details' : 'Hide details') + '"></button>' : '<span class="ol-dot"></span>';
    const box = l.task ? '<button type="button" class="check small jt' + (l.done ? ' on' : '') + '" data-jtick="' + i + '" aria-label="' + (l.done ? 'Mark not done' : 'Done') + '">' + I.check + '</button>' : '';
    return '<div class="ol-line' + (o.hidden ? ' hid' : '') + (l.task ? ' istask' + (l.done ? ' isdone' : '') : '') + '" data-lvl="' + l.lvl + '"' + (l.task ? ' data-task="1"' + (l.done ? ' data-done="1"' : '') : '') + ' style="--lvl:' + l.lvl + '">' + dot + box + '<textarea class="ol-in" rows="1" data-oli="' + i + '"' + (ph ? ' placeholder="' + ph + '"' : '') + ' autocomplete="off" autocapitalize="sentences" enterkeyhint="enter" spellcheck="true" aria-label="Journal line">' + esc(l.text) + '</textarea>' + (o.chip || '') + '</div>';
  }
  function linesHtml(n, lines, ph) {
    const hid = hiddenSet(lines, n && n.folds), f = new Set((n && n.folds) || []);
    return lines.map((l, i) => lineHtml(l, i, i === 0 && lines.length === 1 && !l.text ? ph : '', { hasKids: kids(lines, i), folded: f.has(foldKey(l)) && kids(lines, i), hidden: hid.has(i), chip: l.task ? taskChip(linkedTask(n, l)) : evLineChip(linkedEvent(n, l), n) })).join('');
  }
  function olEditor(id, iso, lines, ph, page) { const n = taskById(id); return '<div class="ol" data-olid="' + id + '" data-oliso="' + iso + '"' + (page ? ' data-olpage="' + esc(page) + '"' : '') + '>' + linesHtml(n, lines, ph) + '</div>'; }
  function olView(n) {
    const ls = parseOutline(n.notes), hid = hiddenSet(ls, n.folds), f = new Set(n.folds || []);
    return '<div class="ol ro" data-olid="' + n.id + '">' + ls.map((l, i) => {
      if (!l.text.trim() || hid.has(i)) return '';
      const k = kids(ls, i), t = linkedTask(n, l), done = t ? !!t.done : l.done;
      return '<div class="ol-line' + (l.task ? ' istask' + (done ? ' isdone' : '') : '') + '" style="--lvl:' + l.lvl + '">' + (k ? '<button type="button" class="ol-dot fold' + (f.has(foldKey(l)) ? ' folded' : '') + '" data-olfold="' + i + '" aria-label="Show or hide details"></button>' : '<span class="ol-dot"></span>') +
        (l.task ? '<button type="button" class="check small jt' + (done ? ' on' : '') + '" data-jtick="' + i + '" aria-label="' + (done ? 'Mark not done' : 'Done') + '">' + I.check + '</button>' : '') + '<span class="ol-txt">' + linkify(l.text) + '</span>' + (l.task ? taskChip(t) : evLineChip(linkedEvent(n, l), n)) + '</div>';
    }).join('') + '</div>';
  }
  const tools = (iso, opts) => '<div class="ol-tools">' + (isPhone() ? '<button type="button" class="chipbtn" data-olind="-1" aria-label="Move left a level">' + I.left + '</button><button type="button" class="chipbtn" data-olind="1" aria-label="Move right a level">' + I.right + '</button>' : '') + '<button type="button" class="chipbtn" data-oltask="1" title="Make this line a task (or type [ ] first)">' + I.check + 'Task</button><button type="button" class="chipbtn" data-ollink="1" title="Link a person or thing">' + I.link + 'Link</button>' +
    (opts && opts.page ? '' : '<button type="button" class="chipbtn" data-jnew="' + iso + '" title="Start a separate entry">' + I.plus + 'New entry</button><button type="button" class="chipbtn" data-jmeet="' + iso + '" title="Start notes for a meeting">' + I.meet + 'Meeting</button>' + (opts && opts.split > 1 ? '<button type="button" class="chipbtn" data-jsplit="1" title="Each top-level bullet becomes its own entry (sub-bullets go with it)">Split into ' + opts.split + ' entries</button>' : '')) + '</div>';
  // A meeting entry starts with its name; the name opens the page with every meeting of that name
  const meetNames = () => [...new Set(S.tasks.filter(t => isMeet(t) && mName(t)).map(t => mName(t)))];
  const isMeetName = name => S.tasks.some(t => isMeet(t) && mName(t).toLowerCase() === (name || '').trim().toLowerCase());
  // "8pm Ops sync", "Ops sync 8pm", "Ops sync at 2:30pm", "14:00 Ops sync" → name + time
  function splitMeetTime(n, inp) {
    const T = '(noon|(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)|(\\d{1,2}):(\\d{2}))';
    const m = n.meet.match(new RegExp('^(?:at\\s+|@\\s*)?' + T + '\\s+', 'i')) || n.meet.match(new RegExp('\\s+(?:at\\s+|@\\s*)?' + T + '$', 'i')); if (!m) return;
    let h, mi = 0;
    if (/^noon$/i.test(m[1])) h = 12; else if (m[4]) { h = +m[2] % 12 + (/pm/i.test(m[4]) ? 12 : 0); mi = +(m[3] || 0); } else { h = +m[5]; mi = +m[6]; }
    if (h > 23 || mi > 59) return;
    n.meet = (n.meet.slice(0, m.index) + ' ' + n.meet.slice(m.index + m[0].length)).trim(); n.time = String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0'); n.title = mName(n) || n.title;
    if (inp) { inp.value = n.meet; const c = inp.closest('.jmeet').querySelector('.jmeet-clock'); if (c) { c.classList.add('on'); c.querySelector('input').value = n.time; } }
  }
  function meetHead(n, editing) {
    if (!n || !isMeet(n)) return '';
    const time = n.time ? '<span class="jmeet-time">' + D.fmtTime(n.time) + '</span>' : '';
    if (editing) return '<div class="jmeet">' + I.meet + '<textarea class="jmeet-in" rows="1" data-jmeetname="' + n.id + '" placeholder="Meeting name and time, e.g. Ops sync 10am" autocomplete="off" spellcheck="false" aria-label="Meeting name">' + esc(n.meet) + '</textarea>' +
      '<label class="jmeet-clock' + (n.time ? ' on' : '') + '" title="Meeting time">' + I.clock + '<input type="time" class="jmeet-tin" data-jmeettime="' + n.id + '" value="' + (n.time || '') + '" aria-label="Meeting time"></label>' +
      (mName(n) ? '<button type="button" class="jlink jmeet-all" data-jlink="' + esc(mName(n)) + '" title="Every ' + esc(mName(n)) + ' meeting">All</button>' : '') + '</div>';
    return '<div class="jmeet">' + I.meet + time + (mName(n) ? '<button type="button" class="jlink" data-jlink="' + esc(mName(n)) + '">' + esc(mName(n)) + '</button>' : '<span>Meeting</span>') + '</div>';
  }
  // One day: its entries (separate, each with its own photos) + the tools when editing
  function jEntry(iso, editing) {
    const es = entriesFor(iso), d = D.fromISO(iso), T = todayISO();
    const items = es.map(n => ({ id: n.id, n }));
    if (editing && (!items.length || ui.jNewFor === iso)) items.push({ id: 'new:' + iso, n: null });
    const links = [...new Set([].concat(...es.map(n => linksIn((n.meet || '') + '\n' + n.notes))))];
    return '<div class="jentry' + (editing ? ' editing' : '') + '" data-jiso="' + iso + '"><div class="jhead"><button type="button" class="jdate" data-jedit="' + iso + '">' + D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== new Date().getFullYear() ? ', ' + d.getFullYear() : '') + '</button>' + (!editing && es.some(n => !isMeet(n) && parseOutline(n.notes).filter(l => l.lvl === 0 && l.text.trim()).length > 1) ? '<button type="button" class="chipbtn jsplit-h" data-jsplitday="' + iso + '" title="Each top-level bullet becomes its own entry">Split into entries</button>' : '') + (iso === T ? '<span class="jtoday">Today</span>' : iso > T ? '<span class="jtoday jfuture">' + (D.diffDays(d, D.fromISO(T)) === 1 ? 'Tomorrow' : 'In ' + D.diffDays(d, D.fromISO(T)) + ' days') + '</span>' : '') + '</div>' +
      items.map(({ id, n }, k) => '<div class="jitem' + (n && isMeet(n) ? ' ismeet' : '') + (k === items.length - 1 ? ' jlast' : '') + '" data-jid="' + id + '">' + meetHead(n, editing) +
        (editing ? '<button type="button" class="jcam" data-jphoto="' + id + '" title="Add a photo to this entry" aria-label="Add a photo to this entry">' + I.image + '</button>' + (n ? '<button type="button" class="jcam jdel" data-jdel="' + id + '" title="Delete this entry" aria-label="Delete this entry">' + I.trash + '</button>' : '') + olEditor(id, iso, n && n.notes ? parseOutline(n.notes) : [{ lvl: 0, text: '' }], n && isMeet(n) ? 'Notes, decisions, [ ] to-dos, [[people]]' : k === 0 && !es.length ? 'What happened? [ ] = task' : 'New entry')
          : (n.notes ? '<div class="jbody" data-jedit="' + iso + '">' + olView(n) + '</div>' : isMeet(n) ? '<div class="jbody hint" data-jedit="' + iso + '">No notes yet</div>' : '')) +
        (n ? attGrid(n) : '') + '</div>').join('') +
      (editing ? tools(iso, { split: Math.max(0, ...es.map(n => isMeet(n) ? 0 : parseOutline(n.notes).filter(l => l.lvl === 0 && l.text.trim()).length)) }) : '') +
      (links.length && editing ? '<div class="jlinks">' + I.link + links.map(x => '<button type="button" class="jlink" data-jlink="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>' : '') + '</div>';
  }
  // Small month calendar for the Journal's side panel: dots on days with entries; any day (past or future) opens it
  function jMiniCal(ed) {
    const T = todayISO(), base = ui.jMonth || D.fromISO(ed), y = base.getFullYear(), m = base.getMonth();
    const has = new Set(S.tasks.filter(isNote).map(t => t.due));
    const WS = S.settings.weekStart === 1 ? 1 : 0, first = new Date(y, m, 1), lead = (first.getDay() - WS + 7) % 7, n = new Date(y, m + 1, 0).getDate();
    let h = '<div class="jcal"><div class="jcal-head"><button type="button" class="iconbtn" data-jmonth="-1" aria-label="Previous month">' + I.left + '</button><b>' + D.MON_SHORT[m] + ' ' + y + '</b><button type="button" class="iconbtn" data-jmonth="1" aria-label="Next month">' + I.right + '</button></div><div class="jcal-grid">';
    for (let k = 0; k < 7; k++) h += '<span class="jcal-wd">' + 'SMTWTFS'[(k + WS) % 7] + '</span>';
    for (let k = 0; k < lead; k++) h += '<span></span>';
    for (let dd = 1; dd <= n; dd++) {
      const iso = D.toISO(new Date(y, m, dd));
      h += '<button type="button" class="jcal-d' + (iso === T ? ' today' : '') + (iso === ed ? ' sel' : '') + (has.has(iso) ? ' has' : '') + (iso > T ? ' fut' : '') + '" data-jopen="' + iso + '" title="' + esc(D.dueLabel(iso)) + '">' + dd + '</button>';
    }
    return h + '</div></div>';
  }
  function renderJournal() {
    const T = todayISO(), ed = ui.jEdit || T, tmr = D.toISO(D.addDays(D.fromISO(T), 1));
    const notes = S.tasks.filter(isNote);
    let days = [...new Set([T, ed].concat(notes.map(t => t.due)))].sort().reverse();
    const lim = ui.jLimit || 30, more = days.length > lim;
    if (more) days = days.slice(0, lim).concat(days.slice(lim).includes(ed) ? [ed] : []);
    const ahead = [...new Set(notes.filter(t => t.due > T).map(t => t.due))].sort();
    const firstLine = iso => { const n = entriesFor(iso)[0]; if (!n) return ''; if (isMeet(n)) return mName(n) || 'Meeting'; const l = parseOutline(n.notes).find(x => x.text.trim()); return l ? plainLinks(l.text).replace(/^\[[ x]\]\s*/, '') : ''; };
    const side = '<aside class="jside">' + jMiniCal(ed) +
      '<button type="button" class="chipbtn jplan" data-jopen="' + tmr + '">' + I.plus + 'Plan tomorrow</button>' +
      '<div class="jside-head">Coming up</div>' + (ahead.length ? '<div class="jahead">' + ahead.map(iso => { const d = D.fromISO(iso); return '<button type="button" class="jahead-row" data-jopen="' + iso + '"><b>' + D.WD_LONG[d.getDay()].slice(0, 3) + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + '</b><span>' + esc(firstLine(iso)) + '</span></button>'; }).join('') + '</div>' : '<p class="hint jside-none">Nothing planned yet. Pick a day above, or Plan tomorrow, and write in it the same way.</p>') +
      '<p class="hint jside-none">Ctrl+O jumps to anything.</p></aside>';
    const html = '<datalist id="meetNames">' + meetNames().map(x => '<option value="' + esc(x) + '">').join('') + '</datalist><div class="jlayout"><div class="jmain"><div class="jtop"><button type="button" class="chipbtn jtmr" data-jopen="' + tmr + '">' + I.plus + 'Tomorrow</button><label class="hint" for="jDate">Go to a day</label><input type="date" class="ctl" id="jDate" value="' + ed + '"></div>' +
      days.map(iso => jEntry(iso, iso === ed)).join('') + (more ? '<button type="button" class="chipbtn jmore" data-jmore="1">Show earlier days</button>' : '') + '</div>' + side + '</div>';
    return { title: 'Journal', sub: '', html, actions: '' };
  }
  // A page for a person or thing: standing facts on top, then every mention (Obsidian-style backlinks)
  function renderLinkPage(name) {
    const pg = pageFor(name), low = name.toLowerCase(), word = new RegExp('(^|[^a-z0-9])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').toLowerCase() + '($|[^a-z0-9])');
    const hits = s => (s || '').toLowerCase().includes('[[' + low + ']]') || word.test((s || '').toLowerCase());
    const pid = pg ? pg.id : 'newp:' + name;
    const meets = S.tasks.filter(t => isMeet(t) && mName(t).toLowerCase() === low).sort((a, b) => (b.due || '').localeCompare(a.due || '') || (b.createdAt || 0) - (a.createdAt || 0));
    let html = '<div class="jentry editing jpage" data-jiso=""><div class="jhead"><span class="jdate">About ' + esc(name) + '</span></div><div class="jitem" data-jid="' + esc(pid) + '"><button type="button" class="jcam" data-jphoto="' + esc(pid) + '" title="Add a photo" aria-label="Add a photo">' + I.image + '</button>' +
      olEditor(pid, '', pg && pg.notes ? parseOutline(pg.notes) : [{ lvl: 0, text: '' }], (meets.length ? 'Standing notes about this meeting: who comes, what it\u2019s for…' : 'Facts to keep about ' + esc(name) + ': school, doctor, sizes, plate number…'), name) + (pg ? attGrid(pg) : '') + '</div>' + tools('', { page: true }) + '</div>';
    let count = 0, body = '';
    if (meets.length) {
      body += '<div class="section-head jmeets-head">' + I.meet + 'Meetings <span class="n">' + meets.length + '</span></div>' + meets.map(t => { const d = D.fromISO(t.due);
        return '<div class="jentry jmeetrow"><div class="jhead"><button type="button" class="jdate" data-jopen="' + t.due + '">' + D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + '</button>' + (t.time ? '<span class="jmeet-time">' + D.fmtTime(t.time) + '</span>' : '') + '</div><div class="jitem" data-jid="' + t.id + '">' + (t.notes ? olView(t) : '<p class="hint">No notes</p>') + attGrid(t) + '</div></div>'; }).join('');
      count += meets.length;
    }
    const owe = S.tasks.filter(t => isWaiting(t) && t.waiting.who.toLowerCase() === low);
    if (owe.length) { body += section('Waiting on ' + name, owe, { showList: true }); count += owe.length; }
    const byDay = {};
    S.tasks.filter(t => isNote(t) && !meets.includes(t) && (hits(t.notes) || (isMeet(t) && hits(t.meet)))).forEach(t => (byDay[t.due] = byDay[t.due] || []).push(t));
    Object.keys(byDay).sort().reverse().forEach(iso => {
      const out = [];
      byDay[iso].forEach(t => { const ls = parseOutline(t.notes), mine = []; ls.forEach((l, i) => { if (hits(l.text)) { mine.push(l); for (let j = i + 1; j < ls.length && ls[j].lvl > l.lvl; j++) mine.push(ls[j]); } }); count += mine.length; if ((mine.length || hits(t.meet || '')) && isMeet(t)) { if (!mine.length) count++; out.push({ meetHdr: mName(t) || 'Meeting' }); } out.push(...mine); });
      const d = D.fromISO(iso);
      body += '<div class="jentry"><div class="jhead"><button type="button" class="jdate" data-jopen="' + iso + '">' + D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + '</button></div><div class="ol ro">' +
        out.map(l => l.meetHdr ? '<div class="jmeet sm">' + I.meet + '<button type="button" class="jlink" data-jlink="' + esc(l.meetHdr) + '">' + esc(l.meetHdr) + '</button></div>' : '<div class="ol-line' + (l.task ? ' istask' + (l.done ? ' isdone' : '') : '') + '" style="--lvl:' + l.lvl + '"><span class="ol-dot"></span>' + (l.task ? '<span class="check small jt' + (l.done ? ' on' : '') + '">' + I.check + '</span>' : '') + '<span class="ol-txt">' + linkify(l.text) + '</span></div>').join('') + '</div></div>';
    });
    const pages = S.tasks.filter(t => isPage(t) && t !== pg && hits(t.notes));
    const papers = S.tasks.filter(t => isPaper(t) && !shut(t) && (noteTitle(t).toLowerCase() === low || hits(paperText(t))));
    const tasks = S.tasks.filter(t => !t.type && !t.jFrom && !owe.includes(t) && (hits(t.title) || hits(t.notes)));
    const evs = S.tasks.filter(t => isEvent(t) && !t.holiday && (hits(t.title) || hits(t.notes))).sort((a, b) => (a.due || '').localeCompare(b.due || ''));
    if (pages.length) body += '<div class="section"><div class="section-head">Pages <span class="n">' + pages.length + '</span></div><div class="tasks">' + pages.map(pageRow).join('') + '</div></div>';
    if (papers.length) body += '<div class="section"><div class="section-head">Notes <span class="n">' + papers.length + '</span></div><div class="tasks">' + papers.map(noteRowForSearch).join('') + '</div></div>';
    if (evs.length) body += section('Events', evs, {});
    if (tasks.length) body += section('Tasks', tasks, { showList: true });
    count += pages.length + papers.length + tasks.length + evs.length;
    html += count ? '<div class="nlabel jmentions">Mentions</div>' + body : '<p class="hint jnone">No mentions yet. Write [[' + esc(name) + ']] in the journal, a note or a task and it shows up here.</p>';
    return { title: name, sub: meets.length ? meets.length + ' meeting' + (meets.length === 1 ? '' : 's') : count + ' mention' + (count === 1 ? '' : 's'), html, actions: '<button type="button" class="chipbtn" data-jauto="' + esc(name) + '" title="When on, “' + esc(name) + '” written anywhere shows as a link without [[ ]]">Auto-link: ' + (pg && pg.noAuto ? 'off' : 'on') + '</button>' + '<button type="button" class="chipbtn" data-jback="1">' + I.left + 'Journal</button>' };
  }
  const pageRow = p => '<div class="task knote"><span class="evicon">' + I.journal + '</span><div class="tbody" data-jlink="' + esc(p.title) + '" role="button" tabindex="0"><div class="ttitle">' + esc(p.title) + '</div><div class="tmeta"><span>Page</span></div></div></div>';

  // ---- tasks written in the journal ([ ] lines) ↔ real tasks
  // A journal line's date: what it says, or else the journal day it's written on (for a time or a repeat with no date)
  function parseOnDay(n, text, lists) {
    const opts = { noRange: true };
    let p = D.parseQuick(text, lists || [], new Date(), opts);
    if (!p.dateTyped && n && isNote(n) && n.due && (p.time || p.recur || p.reminder)) {
      const p2 = D.parseQuick(text + ' ' + n.due, lists || [], new Date(), opts);
      if (p2.due === n.due) p = Object.assign(p2, { title: p.title });
    }
    if (p.due && p.recur && p.recur.byDay && p.recur.byDay.length && !p.recur.byDay.includes(D.fromISO(p.due).getDay())) p.due = D.nextOccurrence(p.due, p.recur); // "every mon" written on a Thursday starts Monday
    return p;
  }
  // A top-level journal line that starts with a time ("1pm Show") or says "every …" is put on the calendar as an event
  const START_TIME = /^\s*(?:at\s+)?(?:noon|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2})\b/i;
  function isEvLine(n, l) {
    if (!n || !isNote(n) || isMeet(n) || !n.due || l.task || l.lvl !== 0 || !l.text.trim()) return false;
    const txt = plainLinks(l.text);
    if (START_TIME.test(txt)) return !!parseOnDay(n, l.text).time;
    return /\bevery\b/i.test(txt) && !!parseOnDay(n, l.text).recur;
  }
  const linkedEvent = (n, l) => n ? S.tasks.find(t => t.jFrom === n.id && isEvent(t) && t.jKey === tKey(l.text)) : null;
  function evLineChip(t, n) {
    if (!t) return '';
    return '<span class="jtchip jevchip" title="On your calendar">' + I.clock + (n && t.due !== n.due ? esc(D.dueLabel(t.due)) + ' ' : '') + (t.time ? D.fmtTime(t.time) : '') + (t.recur ? ' ' + I.repeat + esc(D.recurText(t.recur).toLowerCase()) : '') + '</span>';
  }
  function commitEvents(n) {
    if (!n || !isNote(n)) return false;
    const ls = parseOutline(n.notes).filter(l => isEvLine(n, l));
    const linked = S.tasks.filter(t => t.jFrom === n.id && isEvent(t)), used = new Set(), pend = []; let ch = false;
    ls.forEach(l => { const t = linked.find(x => !used.has(x) && x.jKey === tKey(l.text)); if (t) used.add(t); else pend.push(l); });
    const free = linked.filter(t => !used.has(t));
    pend.forEach(l => {
      if (S.trash.tasks.some(x => x.jFrom === n.id && x.jKey === tKey(l.text))) return; // deleted on purpose
      const t = free.shift() || newTask({ jFrom: n.id }); // an edited line updates its event
      if (!S.tasks.includes(t)) S.tasks.push(t);
      const p = parseOnDay(n, l.text);
      Object.assign(t, { type: 'event', listId: 'inbox', title: unbr(p.title || l.text).trim(), jKey: tKey(l.text), due: p.due || n.due, time: p.time || null, recur: p.recur || null, reminder: p.reminder || null, remindedFor: null });
      used.add(t); ch = true;
    });
    free.forEach(t => { S.tasks = S.tasks.filter(x => x !== t); ch = true; }); // its line is gone, or no longer has a time
    return ch;
  }
  function commitTasks(n) {
    if (!n || (!isNote(n) && !isPage(n))) return false;
    const evCh = commitEvents(n);
    const ls = parseOutline(n.notes).filter(l => l.task && l.text.trim());
    const linked = S.tasks.filter(t => t.jFrom === n.id && !t.type), used = new Set(); let ch = evCh, rewrite = false;
    const pend = [];
    ls.forEach(l => { const t = linked.find(x => !used.has(x) && x.jKey === tKey(l.text)); if (t) { used.add(t); pair(l, t); } else pend.push(l); });
    const free = linked.filter(t => !used.has(t) && !t.done);
    pend.forEach(l => {
      const t = free.shift(); // the line was edited: update its task
      if (t) { used.add(t); fill(t, l); pair(l, t); return; }
      if (S.trash.tasks.some(x => x.jFrom === n.id && x.jKey === tKey(l.text))) return; // deleted on purpose
      const nt = newTask({ jFrom: n.id }); fill(nt, l); ch = true; pair(l, nt);
    });
    free.forEach(t => { S.tasks = S.tasks.filter(x => x !== t); ch = true; }); // its line is gone
    function fill(t, l) { const wt = parseWaiting(l.text); const p = parseOnDay(n, wt ? wt.rest : l.text, S.lists); if (wt && !(t.waiting && t.waiting.who.toLowerCase() === wt.who.toLowerCase())) t._wt = wt; Object.assign(t, { title: (p.title || l.text.trim()).replace(/\[\[([^\[\]]*)\]\]/g, '$1'), jKey: tKey(l.text), due: p.due || null, time: p.end ? null : (p.time || null), recur: p.recur || null, reminder: p.reminder || null, listId: p.listId || t.listId || 'inbox' }); if (t._wt) { setWaiting(t, t._wt.who, 3); delete t._wt; } ch = true; }
    function pair(l, t) {
      if (l.done && !t.done) { finishTask(t); ch = true; if (!t.done) { l.done = false; rewrite = true; } } // repeating: moves to the next date
      else if (!l.done && t.done) { t.done = false; t.doneAt = null; ch = true; }
    }
    if (rewrite) { const all = parseOutline(n.notes); let k = 0; all.forEach(x => { if (x.task && x.text.trim()) { x.done = ls[k++].done; } }); n.notes = serializeOutline(all); }
    if (ch || rewrite) save();
    return ch || rewrite;
  }
  // A journal task ticked off somewhere else: tick its line too
  function syncJournalTicks() {
    let ch = false;
    S.tasks.forEach(t => {
      if (!t.jFrom || !t.jKey) return;
      if (/\[\[/.test(t.title)) { t.title = t.title.replace(/\[\[([^\[\]]*)\]\]/g, '$1'); ch = true; }
      const n = taskById(t.jFrom); if (!n) return;
      const ls = parseOutline(n.notes); let hit = false;
      ls.forEach(l => { if (l.task && tKey(l.text) === t.jKey && !!l.done !== !!t.done && !t.recur) { l.done = !!t.done; hit = true; } });
      if (hit) { n.notes = serializeOutline(ls); ch = true; }
    });
    if (ch) persistLocal(), schedulePush();
  }

  // ---- editing
  function olRead(ol) { return [...ol.querySelectorAll('.ol-line')].map(div => { const l = { lvl: Number(div.dataset.lvl) || 0, text: div.querySelector('.ol-in').value }; if (div.dataset.task) { l.task = true; l.done = !!div.dataset.done; } return l; }); }
  function olSave(ol, lines) {
    const iso = ol.dataset.oliso, id = ol.dataset.olid, page = ol.dataset.olpage, text = serializeOutline(lines);
    let n = /^new[p]?:/.test(id) ? null : taskById(id);
    if (!text.trim() || lines.every(l => !l.text.trim())) {
      if (n && isMeet(n) && (mName(n) || (n.attachments || []).length)) { n.notes = ''; commitTasks(n); save(); return n; }
      if (n && !(n.attachments || []).length) { S.tasks = S.tasks.filter(x => x !== n); const nid = page ? 'newp:' + page : 'new:' + iso; ol.dataset.olid = nid; setJid(ol, nid); save(); }
      return null;
    }
    if (!n) { n = page ? newTask({ type: 'page', title: page, listId: 'inbox', notes: '' }) : newEntry(iso); ol.dataset.olid = n.id; setJid(ol, n.id); if (ui.jNewFor === iso) ui.jNewFor = null; }
    n.notes = text; if (!page) n.title = isMeet(n) && mName(n) ? mName(n) : entryTitle(lines); save();
    return n;
  }
  function setJid(ol, id) { const it = ol.closest('.jitem'); if (it) { it.dataset.jid = id; const cam = it.querySelector('[data-jphoto]'); if (cam) cam.dataset.jphoto = id; } }
  function olRedraw(ol, lines, focus, caret) {
    const n = olSave(ol, lines); if (n) commitTasks(n);
    ol.innerHTML = linesHtml(n || taskById(ol.dataset.olid), lines);
    const inp = ol.querySelectorAll('.ol-in')[focus];
    if (inp) { inp.focus(); const c = Math.min(caret ?? inp.value.length, inp.value.length); inp.setSelectionRange(c, c); }
    ui.olFocus = { id: ol.dataset.olid, iso: ol.dataset.oliso, i: focus };
    if (ui.view === 'calendar') renderMain();
    renderSide();
  }
  function olShift(lines, i, dir) {
    const l = lines[i], prev = lines[i - 1];
    if (dir > 0 && (!prev || l.lvl > prev.lvl)) return false;
    if (dir < 0 && l.lvl === 0) return false;
    const base = l.lvl; l.lvl += dir;
    for (let j = i + 1; j < lines.length && lines[j].lvl > base; j++) lines[j].lvl += dir; // children move along
    return true;
  }
  const focusedOl = () => { const f = ui.olFocus; return f && (document.querySelector('.ol[data-olid="' + f.id + '"]:not(.ro)') || null); };
  function splitEntry(n) {
    const ls = parseOutline(n.notes), groups = [];
    ls.forEach(l => { if (l.lvl === 0 && l.text.trim() || !groups.length) groups.push([l]); else groups[groups.length - 1].push(l); });
    const real = groups.filter(g => g.some(l => l.text.trim())); if (real.length < 2) return 0;
    snapshot();
    n.notes = serializeOutline(real[0]); n.title = entryTitle(real[0]);
    real.slice(1).forEach((g, k) => { const e = newEntry(n.due, { notes: serializeOutline(g), title: entryTitle(g), createdAt: (n.createdAt || Date.now()) + k + 1 }); S.tasks.forEach(t => { if (t.jFrom === n.id && g.some(l => l.task && tKey(l.text) === t.jKey)) t.jFrom = e.id; }); });
    save(); return real.length;
  }
  function toggleFold(n, i) { if (!n) return; const ls = parseOutline(n.notes), k = foldKey(ls[i]); const f = new Set(n.folds || []); f.has(k) ? f.delete(k) : f.add(k); n.folds = [...f]; if (!n.folds.length) delete n.folds; save(); }

  // Enter in a journal line: everything after the cursor moves to a new line below, starting with a capital
  function olSplit(inp) {
    const ol = inp.closest('.ol'); if (!ol) return;
    const lines = olRead(ol), i = Number(inp.dataset.oli), pos = inp.selectionStart, end = inp.selectionEnd, l = lines[i];
    if (!l) return;
    const after = capFirst(l.text.slice(end).replace(/^\s+/, '')); l.text = l.text.slice(0, pos).replace(/\s+$/, '');
    const nl = { lvl: (lines[i + 1] && lines[i + 1].lvl > l.lvl && !after) ? l.lvl + 1 : l.lvl, text: after };
    if (l.task && (l.text.trim() || after)) { nl.task = true; } else if (l.task && !l.text.trim()) { delete l.task; delete l.done; }
    lines.splice(i + 1, 0, nl); olRedraw(ol, lines, nl.task || !lines[i].task ? i + 1 : i, 0);
  }
  const capFirst = t => t.replace(/^([^\p{L}\[]*)(\p{Ll})/u, (m, a, c) => a + c.toUpperCase());

  // ---- [[ suggestions (journal lines, notes, task notes) and a Link button for phone keyboards
  function linkNames() {
    const c = {};
    const add = (x, w) => { x = (x || '').trim(); if (x && !/\[\[|\]\]/.test(x)) c[x] = (c[x] || 0) + w; }; // never a half-typed name with brackets in it
    S.tasks.forEach(t => {
      if (isNote(t) || isPage(t) || isPaper(t) || !t.type) linksIn(isPaper(t) ? E(t).body : t.notes).forEach(x => add(x, 2));
      if (isPage(t)) add(t.title, 3);
      if (!isNote(t) && !isPage(t) && !isPaper(t)) linksIn(t.title).forEach(x => add(x, 2)); // [[Name]] in a task or event title
      (t.steps || []).forEach(st => linksIn(st.title).forEach(x => add(x, 2)));
      if (isPaper(t)) (E(t).items || []).forEach(i => linksIn(i.text).forEach(x => add(x, 2)));
      if (isMeet(t)) { add(mName(t), 3); linksIn(t.meet).forEach(x => add(x, 2)); }
      if (isDoc(t)) { add(t.holder, 1); add(noteTitle(t), 1); }
      if (isKNote(t) && t.title) add(t.title, 0.5);
    });
    return Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b));
  }
  let sug = null;
  const SUG_FIELDS = '.ol-in, #nBody, #dNotes, .jmeet-in, #qa, #dTitle, #nTitle, .nitext, .stepin, #dStep';
  function hideSuggest() { sug = null; const b = $('#jsug'); if (b) b.hidden = true; }
  // [[links]] in journal lines, meeting names, task and note titles and notes show in the link color while you write, and clicking one opens its page.
  // The box's own text turns see-through and a copy behind it, with the links colored, shows through (same font, so they line up).
  const HL_FIELDS = '.ol-in, .jmeet-in, #dTitle, #nTitle, #dNotes, #nBody, input.nitext, .stepin, #dStep';
  const growMeet = el => { if (!el.matches('.jmeet-in') || !el.isConnected) return; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }; // the meeting name wraps onto more lines instead of running off the edge
  function hlSync(el) {
    growMeet(el);
    const has = /\[\[[^\[\]\n]{1,60}\]\]/.test(el.value) || autoHit(el.value), host = el.parentElement; let bk = el._hl;
    if (!has) { if (bk) { bk.remove(); el._hl = null; el.classList.remove('hl-on'); } return; }
    if (!bk || !bk.isConnected) {
      if (!el._hlInk) { const cs = getComputedStyle(el); el._hlInk = { color: cs.color, deco: cs.textDecorationLine, bg: cs.backgroundColor }; }
      bk = el._hl = document.createElement('div'); bk.className = 'hl-back'; bk.setAttribute('aria-hidden', 'true'); host.insertBefore(bk, el);
      const cs = getComputedStyle(el);
      ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'paddingTop', 'paddingLeft', 'paddingRight', 'paddingBottom', 'borderTopWidth', 'borderLeftWidth', 'borderRightWidth', 'borderBottomWidth', 'boxSizing', 'wordSpacing', 'textTransform'].forEach(k => bk.style[k] = cs[k]);
      Object.assign(bk.style, { background: el._hlInk.bg, borderRadius: cs.borderRadius, color: el._hlInk.color, textDecorationLine: el._hlInk.deco, whiteSpace: el.tagName === 'TEXTAREA' ? 'pre-wrap' : 'pre', overflowWrap: el.tagName === 'TEXTAREA' ? 'anywhere' : 'normal' });
      el.classList.add('hl-on');
    }
    bk.innerHTML = hlHtml(el.value) + '​';
    const cs2 = getComputedStyle(el), sb = el.offsetWidth - el.clientWidth - (parseFloat(cs2.borderLeftWidth) || 0) - (parseFloat(cs2.borderRightWidth) || 0); // room a scrollbar takes
    Object.assign(bk.style, { left: el.offsetLeft + 'px', top: el.offsetTop + 'px', width: el.offsetWidth + 'px', height: el.offsetHeight + 'px', paddingRight: ((parseFloat(cs2.paddingRight) || 0) + Math.max(0, sb)) + 'px' });
    bk.scrollLeft = el.scrollLeft; bk.scrollTop = el.scrollTop;
  }
  // [[Name]] with faint brackets; names linked before (written plain) colored the same, so you see they're links
  function hlHtml(v) {
    const re = autoLinkRe(), auto = s => {
      if (!re) return esc(s); let o = '', l = 0, m; re.lastIndex = 0;
      while ((m = re.exec(s))) { const at = m.index + m[1].length; o += esc(s.slice(l, at)) + '<span class="hl-link" data-hl="' + esc(m[2]) + '">' + esc(m[2]) + '</span>'; l = at + m[2].length; }
      return o + esc(s.slice(l));
    };
    const br = /\[\[([^\[\]\n]{1,60})\]\]/g; let out = '', last = 0, m;
    while ((m = br.exec(v))) { out += auto(v.slice(last, m.index)) + '<span class="hl-br">[[</span><span class="hl-link" data-hl="' + esc(m[1].trim()) + '">' + esc(m[1]) + '</span><span class="hl-br">]]</span>'; last = m.index + m[0].length; }
    return out + auto(v.slice(last));
  }
  let hlPending = false;
  const hlAll = () => { if (hlPending) return; hlPending = true; requestAnimationFrame(() => { hlPending = false; document.querySelectorAll(HL_FIELDS).forEach(hlSync); }); };
  new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches(HL_FIELDS) || n.querySelector(HL_FIELDS))))) hlAll(); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches(HL_FIELDS)) hlAll(); }, true);
  document.addEventListener('scroll', e => { const el = e.target; if (el.matches && el.matches(HL_FIELDS) && el._hl) { el._hl.scrollLeft = el.scrollLeft; el._hl.scrollTop = el.scrollTop; } }, true);
  window.addEventListener('resize', hlAll);
  const hlAt = (el, x, y) => el._hl && el._hl.isConnected ? [...el._hl.querySelectorAll('.hl-link')].find(sp => [...sp.getClientRects()].some(r => x >= r.left - 1 && x <= r.right + 1 && y >= r.top && y <= r.bottom)) : null;
  // Click a link to open its page. While you're already typing on that line, a plain click just places the cursor; Ctrl+click still opens.
  document.addEventListener('mousedown', e => {
    const el = e.target; if (e.button !== 0 || !el.matches || !el.matches(HL_FIELDS)) return;
    const sp = hlAt(el, e.clientX, e.clientY); if (!sp || (document.activeElement === el && !e.ctrlKey && !e.metaKey)) return;
    e.preventDefault(); e.stopPropagation(); hideSuggest(); openLink(sp.dataset.hl);
  }, true);
  document.addEventListener('mousemove', e => { const el = e.target; if (!el.matches || !el.matches(HL_FIELDS) || !el._hl) return; el.style.cursor = hlAt(el, e.clientX, e.clientY) && (document.activeElement !== el || e.ctrlKey || e.metaKey) ? 'pointer' : ''; });
  // Select some words and type "[": they become a [[link]] (no list pops up)
  document.addEventListener('keydown', e => {
    const el = e.target;
    if (e.key !== '[' || e.ctrlKey || e.metaKey || e.altKey || !el.matches || !el.matches('#nBody, #dNotes, #dTitle, #nTitle, #qa, .ol-in, .nitext, .stepin, #dStep')) return;
    const a = el.selectionStart, b = el.selectionEnd; if (a === b) return;
    const sel = el.value.slice(a, b), lead = sel.match(/^\s*/)[0], trail = sel.match(/\s*$/)[0], word = sel.trim();
    if (!word || word.includes('\n') || word.length > 60 || /[\[\]]/.test(word)) return;
    e.preventDefault();
    el.setRangeText(lead + '[[' + word + ']]' + trail, a, b, 'end');
    const c = a + lead.length + word.length + 4; el.setSelectionRange(c, c);
    el.dispatchEvent(new Event('input', { bubbles: true })); hideSuggest();
  }, true);
  // Screen position of the text cursor in an input or textarea (a hidden copy with the same styling measures it)
  function caretRect(inp) {
    const r = inp.getBoundingClientRect();
    try {
      const cs = getComputedStyle(inp), d = document.createElement('div'), span = document.createElement('span');
      ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'paddingTop', 'paddingLeft', 'paddingRight', 'paddingBottom', 'borderTopWidth', 'borderLeftWidth', 'boxSizing', 'tabSize', 'textTransform', 'wordSpacing'].forEach(k => d.style[k] = cs[k]);
      Object.assign(d.style, { position: 'fixed', visibility: 'hidden', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', whiteSpace: inp.tagName === 'TEXTAREA' ? 'pre-wrap' : 'pre', wordWrap: 'break-word', overflow: 'hidden' });
      d.textContent = inp.value.slice(0, inp.selectionStart); span.textContent = '\u200b'; d.appendChild(span); document.body.appendChild(d);
      const sr = span.getBoundingClientRect(); d.remove();
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
      return { left: Math.min(sr.left - inp.scrollLeft, r.right), top: sr.top - inp.scrollTop, bottom: sr.top - inp.scrollTop + lh };
    } catch (e) { return { left: r.left, top: r.top, bottom: r.bottom }; }
  }
  // The list sits just above the line being typed (so the text around it stays visible); below only if there's no room
  function placeSuggest(b, inp) {
    const c = caretRect(inp), h = b.offsetHeight || 180, above = c.top - h - 6 > 8;
    b.style.left = Math.max(8, Math.min(c.left - 12, window.innerWidth - b.offsetWidth - 8)) + 'px';
    b.style.bottom = 'auto'; b.style.top = (above ? c.top - h - 6 : c.bottom + 6) + 'px';
  }
  function updateSuggest(inp) {
    const pos = inp.selectionStart, m = inp.value.slice(0, pos).match(/\[\[([^\[\]\n]{0,40})$/);
    if (!m && inp.matches('.jmeet-in')) { meetSuggest(inp); return; }
    if (!m) { hideSuggest(); return; }
    if (!m[1].trim()) { hideSuggest(); return; } // wait for a letter after [[
    const own = inp.matches('.jmeet-in') && taskById(inp.dataset.jmeetname), q = m[1].trim().toLowerCase(), names = linkNames().filter(x => !own || x !== mName(own)); // a meeting's own name is never offered inside itself
    const items = names.filter(x => x.toLowerCase().includes(q)).sort((a, b) => (b.toLowerCase().startsWith(q) ? 1 : 0) - (a.toLowerCase().startsWith(q) ? 1 : 0)).slice(0, 5);
    if (q && !names.some(x => x.toLowerCase() === q)) items.push({ create: m[1].trim() });
    if (!items.length) {
      if (q) { hideSuggest(); return; }
      // Nothing linked yet: say how it works instead of showing nothing
      let h = $('#jsug'); if (!h) { h = document.createElement('div'); h.id = 'jsug'; h.className = 'jsug'; h.setAttribute('role', 'listbox'); document.body.appendChild(h); }
      sug = null; h.innerHTML = '<div class="jsug-i jsug-hint">' + I.link + 'Type a name to link it, e.g. [[Ahmed]]</div>';
      const r0 = inp.getBoundingClientRect(); h.style.left = Math.max(8, Math.min(r0.left, window.innerWidth - 260)) + 'px';
      const below0 = window.innerHeight - r0.bottom > 220; h.style.top = below0 ? (r0.bottom + 4) + 'px' : 'auto'; h.style.bottom = below0 ? 'auto' : (window.innerHeight - r0.top + 4) + 'px';
      h.hidden = false; return;
    }
    let b = $('#jsug'); if (!b) { b = document.createElement('div'); b.id = 'jsug'; b.className = 'jsug'; b.setAttribute('role', 'listbox'); document.body.appendChild(b); }
    sug = { inp, start: pos - m[0].length, end: pos, items, sel: 0 };
    drawSuggest();
    b.hidden = false; placeSuggest(b, inp);
  }
  // The meeting name box offers earlier meeting names (so meetings of the same name group together). Nothing is picked unless you click one or use the arrow keys.
  function meetSuggest(inp) {
    const q = inp.value.trim().toLowerCase();
    if (!q || inp.value.includes('[[')) { hideSuggest(); return; }
    const items = meetNames().filter(x => x.toLowerCase().includes(q) && x.toLowerCase() !== q).sort((a, b) => (b.toLowerCase().startsWith(q) ? 1 : 0) - (a.toLowerCase().startsWith(q) ? 1 : 0)).slice(0, 5);
    if (!items.length) { hideSuggest(); return; }
    let b = $('#jsug'); if (!b) { b = document.createElement('div'); b.id = 'jsug'; b.className = 'jsug'; b.setAttribute('role', 'listbox'); document.body.appendChild(b); }
    sug = { inp, whole: true, start: 0, end: inp.value.length, items, sel: -1 };
    drawSuggest(); b.hidden = false; placeSuggest(b, inp);
  }
  function drawSuggest() {
    const b = $('#jsug'); if (!b || !sug) return;
    b.innerHTML = sug.items.map((x, k) => '<button type="button" role="option" class="jsug-i' + (k === sug.sel ? ' on' : '') + '" data-sug="' + k + '">' + (typeof x === 'string' ? I.link + esc(x) : I.plus + 'Link “' + esc(x.create) + '”') + '</button>').join('');
  }
  function pickSuggest(k) {
    if (!sug) return;
    const it = sug.items[k], name = typeof it === 'string' ? it : it.create, inp = sug.inp;
    if (sug.whole) { inp.value = name; inp.focus(); inp.setSelectionRange(name.length, name.length); hideSuggest(); inp.dispatchEvent(new Event('input', { bubbles: true })); hideSuggest(); return; }
    const rest = inp.value.slice(sug.end).replace(/^[^\[\]\n]*\]\]/, '');
    inp.value = inp.value.slice(0, sug.start) + '[[' + name + ']] ' + rest.replace(/^ /, '');
    const c = sug.start + name.length + 5; inp.focus(); inp.setSelectionRange(c, c);
    hideSuggest(); inp.dispatchEvent(new Event('input', { bubbles: true })); hideSuggest();
  }
  // Clicking a link: a note or document with that exact name opens directly; anything else opens its page
  function openLink(name) {
    const paper = !pageFor(name) && S.tasks.find(t => isPaper(t) && noteTitle(t).toLowerCase() === name.toLowerCase());
    ui.selected = null; ui.dayPanel = null;
    if (paper) { openNote(paper.id); return; }
    ui.jlink = name; setView('jlink');
  }

  // ---- Ctrl+O: jump to anything
  function openJump() {
    let el = $('#jump');
    if (!el) { el = document.createElement('div'); el.id = 'jump'; el.className = 'sheet-bg'; document.body.appendChild(el); }
    el.innerHTML = '<div class="jumpbox" role="dialog" aria-label="Jump to"><input id="jumpIn" class="ctl" placeholder="Jump to a day, person, note, document or task…" autocomplete="off"><div id="jumpList" class="jumplist"></div><div class="jsug-hint">↑↓ to choose, Enter to open, Esc to close</div></div>';
    el.hidden = false; ui.jump = { sel: -1, items: [] }; drawJump(''); // nothing picked until you type or use the arrows
    setTimeout(() => $('#jumpIn').focus(), 20);
  }
  function closeJump() { const el = $('#jump'); if (el) el.hidden = true; ui.jump = null; }
  function jumpItems(q) {
    const low = q.trim().toLowerCase(), out = [], score = s => { s = (s || '').toLowerCase(); return !low ? 1 : s.startsWith(low) ? 3 : s.split(/\s+/).some(w => w.startsWith(low)) ? 2 : s.includes(low) ? 1 : 0; };
    if (low) { // a date: open the journal on that day (past dates win, since the journal looks back)
      let due = low === 'yesterday' ? D.toISO(D.addDays(new Date(), -1)) : null;
      if (!due) { const p = D.parseQuick(q, [], new Date(), { noRange: true }); if (p.due && (!p.title || p.title.trim().toLowerCase() === low)) due = p.due; }
      if (due && due > todayISO() && !/\b\d{4}\b/.test(q)) { const d = D.fromISO(due); due = D.toISO(new Date(d.getFullYear() - 1, d.getMonth(), d.getDate())); }
      if (due) { const d = D.fromISO(due); out.push({ s: 9, icon: I.journal, label: 'Journal · ' + D.WD_LONG[d.getDay()] + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(), go: () => { ui.jEdit = due; setView('journal'); focusJournal(); } }); }
    }
    [['calendar', 'Calendar'], ['all', 'All tasks'], ['myday', 'My Day'], ['notes', 'Notes'], ['docs', 'Important Documents'], ['journal', 'Journal']].forEach(([v, n]) => { const s = score(n); if (s && low) out.push({ s: s + 0.5, icon: VIEWS[v].icon, label: n, go: () => setView(v) }); });
    const paperNames = new Set(S.tasks.filter(t => isPaper(t) && !shut(t)).map(t => noteTitle(t).toLowerCase()));
    linkNames().forEach(n => { if (paperNames.has(n.toLowerCase()) && !pageFor(n) && !isMeetName(n)) return; const s = score(n); if (s) out.push({ s: s + (pageFor(n) || isMeetName(n) ? 1 : 0.6), icon: isMeetName(n) ? I.meet : I.link, label: n, sub: isMeetName(n) ? 'Meetings' : pageFor(n) ? 'Page' : 'Mentions', go: () => openLink(n) }); });
    S.tasks.filter(isPaper).forEach(t => { const s = score(noteTitle(t)); if (s && low) out.push({ s, icon: isDoc(t) ? I.idcard : I.note, label: noteTitle(t), sub: isDoc(t) ? 'Important document' : 'Note', go: () => openNote(t.id) }); });
    S.tasks.filter(t => !t.type && !t.done).forEach(t => { const s = score(t.title); if (s && low) out.push({ s: s - 0.2, icon: I.check, label: t.title, sub: t.due ? D.dueLabel(t.due) : 'Task', go: () => { ui.dayPanel = null; setView('all'); ui.selected = t.id; render(); } }); });
    const seen = new Set();
    return out.sort((a, b) => b.s - a.s).filter(x => { const k = x.label + '|' + (x.sub || ''); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 9);
  }
  function drawJump(q) {
    if (!ui.jump) return;
    ui.jump.items = jumpItems(q); ui.jump.sel = Math.min(ui.jump.sel, Math.max(0, ui.jump.items.length - 1));
    $('#jumpList').innerHTML = ui.jump.items.length ? ui.jump.items.map((x, k) => '<button type="button" class="jsug-i' + (k === ui.jump.sel ? ' on' : '') + '" data-jumpi="' + k + '">' + x.icon + '<span>' + esc(x.label) + '</span>' + (x.sub ? '<span class="hint">' + esc(x.sub) + '</span>' : '') + '</button>').join('') : '<p class="hint" style="padding:8px 10px">Nothing matches. Try a name, a note title, or a date like “nov 20”.</p>';
  }
  function goJump(k) { const it = ui.jump && ui.jump.items[k]; closeJump(); if (it) it.go(); }

  // What goes first in a calendar day (a full day hides from the bottom, so journal lines fold away first):
  // holidays, birthdays/anniversaries, other events, tasks (timed, then untimed, done last), skipped, expiry dates,
  // meeting notes, journal lines. Same rank: earlier time first.
  function calRank(x) {
    const t = x.t;
    if (x.kind === 'event') return t.holiday ? 0 : isYearly(t) ? 1 : 2;
    if (x.kind === 'task') return t.expFor ? 6 : t.done ? 4 : 3;
    if (x.kind === 'skip') return 5;
    if (x.kind === 'expiry') return 6;
    if (x.kind === 'note') return x.meet || isMeet(t) ? 7 : 8;
    return 9;
  }
  const calOrder = (a, b) => calRank(a) - calRank(b) || (a.t.time || '99').localeCompare(b.t.time || '99') || (a.t.createdAt || 0) - (b.t.createdAt || 0);
  // Month view: when a day has more than fits, show what fits plus "+N more" (opens the day)
  // Weeks share the month's height by need: quiet weeks shrink to what they hold, busy weeks get the room
  function sizeWeeks() {
    const weeks = [...document.querySelectorAll('#content .cal-week')]; if (!weeks.length) return;
    weeks.forEach(w => { w.style.flexGrow = ''; });
    const H = weeks.reduce((a, w) => a + w.getBoundingClientRect().height, 0);
    const info = weeks.map(w => {
      const min = parseFloat(getComputedStyle(w).minHeight) || 0;
      let need = min;
      w.querySelectorAll('.cal-day').forEach(day => {
        const box = day.querySelector(".cal-items"), last = box && box.lastElementChild; if (!last) return; // offsets are from the day (position: relative)
        need = Math.max(need, last.offsetTop + last.offsetHeight + (parseFloat(getComputedStyle(day).paddingBottom) || 0) + 2);
      });
      return { w, min, need };
    });
    const total = info.reduce((a, x) => a + x.need, 0);
    if (total <= H) { const extra = (H - total) / info.length; info.forEach(x => { x.h = x.need + extra; }); }
    else { // the busiest weeks are cut to the same height, as high as the room allows
      const asc = info.map(x => x.need).sort((a, b) => a - b); let left = H, cap = 0;
      for (let i = 0; i < asc.length; i++) { const each = left / (asc.length - i); if (asc[i] >= each) { cap = each; break; } left -= asc[i]; cap = asc[i]; }
      info.forEach(x => { x.h = Math.max(x.min, Math.min(x.need, cap)); });
    }
    info.forEach(x => { x.w.style.flexGrow = String(Math.max(1, Math.round(x.h))); });
  }
  function fitCal() {
    if (isPhone()) return;
    document.querySelectorAll('#content .cal-week .cal-day .cal-items').forEach(box => { box.querySelectorAll('.cmore').forEach(x => x.remove()); [...box.children].forEach(k => { k.style.display = ''; }); });
    sizeWeeks();
    document.querySelectorAll('#content .cal-week .cal-day').forEach(day => {
      const box = day.querySelector('.cal-items'); if (!box) return;
      const kids = [...box.children];
      if (box.scrollHeight <= box.clientHeight + 1) return;
      const more = document.createElement('button'); more.type = 'button'; more.className = 'cmore'; more.dataset.dayopen = day.dataset.day; box.appendChild(more);
      let hid = 0;
      for (let i = kids.length - 1; i >= 0 && box.scrollHeight > box.clientHeight + 1; i--) { kids[i].style.display = 'none'; hid++; more.textContent = '+' + hid + ' more'; }
      if (!hid) more.remove();
    });
  }
  function setupCalFit() {
    const c = $('#content'); if (!c) return;
    let raf = 0; const go = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitCal); };
    new MutationObserver(go).observe(c, { childList: true });
    window.addEventListener('resize', go);
    go();
  }
  function bindJournal() {
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'o' || e.key === 'O')) { e.preventDefault(); openJump(); return; }
      if (ui.jump && e.target.id === 'jumpIn') {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = ui.jump.items.length; if (n) { ui.jump.sel = ui.jump.sel < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (ui.jump.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; drawJump(e.target.value); } return; }
        if (e.key === 'Enter') { e.preventDefault(); if (ui.jump.sel >= 0) goJump(ui.jump.sel); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeJump(); return; }
        return;
      }
      if (sug && sug.inp === e.target) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sug.sel = sug.sel < 0 ? (e.key === 'ArrowDown' ? 0 : sug.items.length - 1) : (sug.sel + (e.key === 'ArrowDown' ? 1 : -1) + sug.items.length) % sug.items.length; drawSuggest(); return; }
        if ((e.key === 'Enter' || e.key === 'Tab') && sug.sel >= 0) { e.preventDefault(); pickSuggest(sug.sel); return; }
        if (e.key === 'Enter' || e.key === 'Tab') hideSuggest();
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hideSuggest(); return; }
      }
      if (e.key === 'Enter' && e.target.matches && e.target.matches('.jmeet-in')) { e.preventDefault(); const it = e.target.closest('.jitem'), f = it && it.querySelector('.ol-in'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } return; }
      const inp = e.target.closest && e.target.closest('.ol-in'); if (!inp) return;
      const ol = inp.closest('.ol'), lines = olRead(ol), i = Number(inp.dataset.oli), pos = inp.selectionStart, end = inp.selectionEnd;
      if (e.key === 'Enter' || e.keyCode === 13) {
        e.preventDefault();
        // Phone keyboards may still be finishing the word you tapped into: let them, then split where the cursor really is
        if (e.isComposing || e.keyCode === 229 || IS_ANDROID) { setTimeout(() => { if (inp.isConnected) olSplit(inp); }, 0); return; }
        olSplit(inp); return;
      }
      if (e.key === 'Tab') { e.preventDefault(); if (olShift(lines, i, e.shiftKey ? -1 : 1)) olRedraw(ol, lines, i, pos); return; }
      if (e.key === 'Backspace' && pos === 0 && end === 0) {
        if (lines[i].task) { e.preventDefault(); delete lines[i].task; delete lines[i].done; olRedraw(ol, lines, i, 0); return; } // first Backspace: back to a plain bullet
        if (lines[i].lvl > 0 && !lines[i].text) { e.preventDefault(); olShift(lines, i, -1); olRedraw(ol, lines, i, 0); return; }
        if (i > 0) { e.preventDefault(); const p = lines[i - 1], c = p.text.length; p.text += lines[i].text; lines.splice(i, 1); olRedraw(ol, lines, i - 1, c); }
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const wrapped = inp.scrollHeight > inp.clientHeight + 2 || inp.scrollHeight > 40;
        if (wrapped && (e.key === 'ArrowUp' ? pos > 0 : end < inp.value.length)) return; // long line shown on several rows: move inside it first
        const all = [...document.querySelectorAll('.jentry.editing .ol-line:not(.hid) .ol-in')], j = all.indexOf(inp) + (e.key === 'ArrowUp' ? -1 : 1);
        if (all[j]) { e.preventDefault(); all[j].focus(); const c = Math.min(pos, all[j].value.length); all[j].setSelectionRange(c, c); }
      }
    });
    document.addEventListener('input', e => {
      if (e.target.id === 'jumpIn') { ui.jump.sel = e.target.value.trim() ? 0 : -1; drawJump(e.target.value); return; }
      if (e.target.matches && e.target.matches('#nBody, #dNotes, #qa, #dTitle, #nTitle, .nitext, .stepin, #dStep')) { updateSuggest(e.target); return; }
      if (e.target.matches && e.target.matches('.jmeet-in')) { if (/\n/.test(e.target.value)) { const c = e.target.selectionStart; e.target.value = e.target.value.replace(/\r?\n/g, ' '); e.target.setSelectionRange(c, c); } growMeet(e.target); const n = taskById(e.target.dataset.jmeetname); if (n) { n.meet = e.target.value; n.title = mName(n) || entryTitle(parseOutline(n.notes)); save(); renderSide(); updateSuggest(e.target); refreshLinksRow(e.target.closest('.jentry'));
        const hd = e.target.closest('.jmeet'), nm = mName(n); let all = hd.querySelector('.jmeet-all');
        if (!nm) { if (all) all.remove(); } else { if (!all) { all = document.createElement('button'); all.type = 'button'; all.className = 'jlink jmeet-all'; all.textContent = 'All'; hd.appendChild(all); } all.dataset.jlink = nm; all.title = 'Every ' + nm + ' meeting'; } if (ui.view === 'calendar' && e.target.closest('#detail')) renderMain(); } return; }
      const inp = e.target.closest && e.target.closest('.ol-in'); if (!inp) return;
      if (/\n/.test(inp.value)) { const c = inp.selectionStart; inp.value = inp.value.replace(/\r?\n/g, ' '); inp.setSelectionRange(c, c); }
      const ol = inp.closest('.ol'), line = inp.closest('.ol-line');
      // typing "[ ]" or "[]" at the start makes it a task line
      const m = !line.dataset.task && inp.value.match(/^\[ ?\]\s/);
      if (m) { const lines = olRead(ol), i = Number(inp.dataset.oli); lines[i].text = inp.value.slice(m[0].length); lines[i].task = true; olRedraw(ol, lines, i, 0); return; }
      if (!e.isComposing && e.inputType === 'insertText' && inp.value.length === 1 && /\p{Ll}/u.test(inp.value)) { inp.value = inp.value.toUpperCase(); inp.setSelectionRange(1, 1); }
      olSave(ol, olRead(ol));
      ui.olFocus = { id: ol.dataset.olid, iso: ol.dataset.oliso, i: Number(inp.dataset.oli) };
      updateSuggest(inp); refreshLinksRow(inp.closest('.jentry'));
      if (ui.view === 'calendar' && inp.closest('#detail')) renderMain();
    });
    document.addEventListener('focusin', e => { const inp = e.target.closest && e.target.closest('.ol-in'); if (inp) { const ol = inp.closest('.ol'); ui.olFocus = { id: ol.dataset.olid, iso: ol.dataset.oliso, i: Number(inp.dataset.oli) }; } });
    document.addEventListener('focusout', e => {
      const inp = e.target.closest && e.target.closest('.ol-in');
      if (inp) { const n = taskById(inp.closest('.ol').dataset.olid); if (n && commitTasks(n)) { save(); const ol = inp.closest('.ol'); setTimeout(() => { if (!ol.isConnected) return; const ls = olRead(ol); ol.querySelectorAll('.ol-line').forEach(div => { const i = Number(div.querySelector('.ol-in').dataset.oli), l = ls[i]; if (!l) return; const c = div.querySelector('.jtchip'); const html = l.task ? taskChip(linkedTask(n, l)) : evLineChip(linkedEvent(n, l), n); if (c) c.outerHTML = html || ''; else if (html) div.insertAdjacentHTML('beforeend', html); }); renderSide(); if (ui.view === 'calendar') renderMain(); }, 0); } }
      if (e.target.matches && e.target.matches('.jmeet-in')) { const n = taskById(e.target.dataset.jmeetname); if (n) { n.meet = n.meet.trim(); splitMeetTime(n, e.target); if (!n.meet && !n.notes && !(n.attachments || []).length) setTimeout(() => { if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.jitem[data-jid="' + n.id + '"]')) return; S.tasks = S.tasks.filter(x => x !== n); save(); render(); }, 150); else { save(); if (ui.view === 'journal') setTimeout(renderMain, 150); } } }
      if (e.target.matches && e.target.matches(SUG_FIELDS)) setTimeout(() => { if (!document.activeElement || !document.activeElement.matches(SUG_FIELDS)) hideSuggest(); }, 150);
    });
    document.addEventListener('mousedown', e => { if (e.target.closest('[data-olind], [data-ollink], [data-oltask], .jsug')) e.preventDefault(); });
    document.addEventListener('click', e => {
      const sg = e.target.closest('[data-sug]'); if (sg) { pickSuggest(Number(sg.dataset.sug)); return; }
      const ji = e.target.closest('[data-jumpi]'); if (ji) { goJump(Number(ji.dataset.jumpi)); return; }
      if (e.target.id === 'jump') { closeJump(); return; }
      const ind = e.target.closest('[data-olind]');
      if (ind) { const ol = focusedOl(); if (!ol) return; const f = ui.olFocus, lines = olRead(ol), inp = ol.querySelectorAll('.ol-in')[f.i]; if (olShift(lines, f.i, Number(ind.dataset.olind))) olRedraw(ol, lines, f.i, inp ? inp.selectionStart : 0); return; }
      if (e.target.closest('[data-oltask]')) { const ol = focusedOl(); if (!ol) return; const f = ui.olFocus, lines = olRead(ol); const l = lines[f.i]; if (l.task) { delete l.task; delete l.done; } else l.task = true; olRedraw(ol, lines, f.i); return; }
      if (e.target.closest('[data-ollink]')) {
        const ol = focusedOl() || document.querySelector('.jentry.editing .ol'); if (!ol) return;
        const ins = ol.querySelectorAll('.ol-in'), inp = ins[(ui.olFocus && ui.olFocus.id === ol.dataset.olid) ? ui.olFocus.i : ins.length - 1] || ins[0];
        inp.focus(); const s0 = inp.selectionStart ?? inp.value.length, pre = s0 > 0 && !/\s$/.test(inp.value.slice(0, s0)) ? ' ' : '';
        inp.setRangeText(pre + '[[', s0, inp.selectionEnd ?? s0, 'end');
        inp.dispatchEvent(new Event('input', { bubbles: true })); return;
      }
      const tk = e.target.closest('[data-jtick]');
      if (tk) {
        e.stopPropagation();
        const ol = tk.closest('.ol'), n = taskById(ol.dataset.olid), i = Number(tk.dataset.jtick);
        if (ol.classList.contains('ro')) { if (!n) return; const ls = parseOutline(n.notes), t = linkedTask(n, ls[i]); ls[i].done = !(t ? t.done : ls[i].done); if (ls[i].done) playDone(); n.notes = serializeOutline(ls); commitTasks(n); save(); render(); }
        else { const lines = olRead(ol); lines[i].done = !lines[i].done; if (lines[i].done) playDone(); olRedraw(ol, lines, i); }
        return;
      }
      const fo = e.target.closest('[data-olfold]');
      if (fo) {
        e.stopPropagation(); const ol = fo.closest('.ol'), n = taskById(ol.dataset.olid); if (!n) return;
        if (!ol.classList.contains('ro')) olSave(ol, olRead(ol));
        toggleFold(n, Number(fo.dataset.olfold));
        if (ol.classList.contains('ro')) render(); else ol.innerHTML = linesHtml(n, parseOutline(n.notes));
        return;
      }
      const jl = e.target.closest('[data-jlink]'); if (jl) { e.stopPropagation(); openLink(jl.dataset.jlink); return; }
      if (e.target.closest('[data-jback]')) { setView('journal'); return; }
      const ja = e.target.closest('[data-jauto]'); if (ja) { const nm = ja.dataset.jauto; const pg = pageFor(nm) || newTask({ type: 'page', title: nm, listId: 'inbox', notes: '' }); pg.noAuto = !pg.noAuto; if (!pg.noAuto) delete pg.noAuto; save(); render(); toast(pg.noAuto ? '“' + nm + '” only links when written as [[' + nm + ']]' : '“' + nm + '” now links everywhere it’s written', true); return; }
      const jmo = e.target.closest('[data-jmonth]'); if (jmo) { e.stopPropagation(); const b = ui.jMonth || D.fromISO(ui.jEdit || todayISO()); ui.jMonth = new Date(b.getFullYear(), b.getMonth() + Number(jmo.dataset.jmonth), 1); renderMain(); return; }
      const jo = e.target.closest('[data-jopen]'); if (jo) { ui.jMonth = null; e.stopPropagation(); ui.jEdit = jo.dataset.jopen; ui.selected = null; ui.dayPanel = null; setView('journal'); focusJournal(); return; }
      if (e.target.matches && e.target.matches('.ol:not(.ro)')) { const ins = e.target.querySelectorAll('.ol-line:not(.hid) .ol-in'), last = ins[ins.length - 1]; if (last) { last.focus(); last.setSelectionRange(last.value.length, last.value.length); } return; }
      const jc = e.target.closest('.jmeet-clock'); if (jc && !e.target.matches('.jmeet-tin')) { const ti = jc.querySelector('input'); ti.focus(); try { ti.showPicker(); } catch (x) { } return; }
      const jd = e.target.closest('[data-jdel]'); if (jd) { e.stopPropagation(); const n = taskById(jd.dataset.jdel); if (!n) return; snapshot(); unfocusOl(); trashTask(n); save(); render(); toast((isMeet(n) ? 'Meeting notes' : 'Entry') + ' moved to Recently deleted', true); return; }
      const jm = e.target.closest('[data-jmeet]'); if (jm) { e.stopPropagation(); unfocusOl(); const m = newEntry(jm.dataset.jmeet, { meet: '', title: '' }); save(); render(); focusMeet(m.id, true); return; }
      const jn = e.target.closest('[data-jnew]'); if (jn) { e.stopPropagation(); ui.jNewFor = jn.dataset.jnew; unfocusOl(); if (ui.view === 'calendar') renderDetail(); else renderMain(); focusJournal(true); return; }
      const jsd = e.target.closest('[data-jsplitday]'); if (jsd) { e.stopPropagation(); let k = 0; entriesFor(jsd.dataset.jsplitday).filter(n => !isMeet(n)).forEach(n => { const r = splitEntry(n); if (r) k += r; }); render(); if (k) toast('Split into separate entries', true); return; }
      if (e.target.closest('[data-jsplit]')) {
        e.stopPropagation(); const ent = e.target.closest('.jentry'); const f = ui.olFocus;
        const es = entriesFor(ent.dataset.jiso); const target = (f && es.find(x => x.id === f.id)) || es.find(x => parseOutline(x.notes).filter(l => l.lvl === 0 && l.text.trim()).length > 1);
        const k = target ? splitEntry(target) : 0; unfocusOl(); render(); if (k) toast('Split into ' + k + ' entries', true); return;
      }
      const je = e.target.closest('[data-jedit]'); if (je && !e.target.closest('.jlink, [data-jtick], [data-olfold]')) { if (ui.jEdit !== je.dataset.jedit) { ui.jEdit = je.dataset.jedit; ui.jNewFor = null; renderMain(); } focusJournal(); return; }
      if (e.target.closest('[data-jmore]')) { ui.jLimit = (ui.jLimit || 30) + 30; renderMain(); return; }
      const jp = e.target.closest('[data-jphoto]');
      if (jp) { const id = jp.dataset.jphoto; const n = id.startsWith('newp:') ? newTask({ type: 'page', title: id.slice(5), listId: 'inbox', notes: '' }) : id.startsWith('new:') ? newEntry(id.slice(4)) : taskById(id); if (n) pickFiles(n, 'note'); return; }
      // files on an entry or page
      const it = e.target.closest('.jitem[data-jid]'); if (!it) return;
      const n = taskById(it.dataset.jid); if (!n) return;
      const ao = e.target.closest('[data-attopen]'); if (ao) { e.stopPropagation(); openLightbox(n, n.attachments.find(a => a.id === ao.dataset.attopen)); return; }
      const ad = e.target.closest('[data-attdel]'); if (ad) { e.stopPropagation(); removeAttachment(n, ad.dataset.attdel); return; }
      const aa = e.target.closest('[data-attarch]'); if (aa) { e.stopPropagation(); const a = n.attachments.find(x => x.id === aa.dataset.attarch); a.arch = !a.arch; if (!a.arch) delete a.arch; unfocusOl(); save(); render(); return; }
    }, true);
    document.addEventListener('change', e => { if (e.target.matches && e.target.matches('.jmeet-tin')) { const n = taskById(e.target.dataset.jmeettime); if (n) { n.time = e.target.value || null; save(); e.target.closest('.jmeet-clock').classList.toggle('on', !!n.time); if (ui.view === 'calendar') renderMain(); } return; }
      if (e.target.id === 'jDate' && e.target.value) { ui.jEdit = e.target.value; ui.jNewFor = null; renderMain(); focusJournal(); } });
    window.addEventListener('resize', hideSuggest);
  }
  // keep the "Linked:" row under a day up to date while typing
  function refreshLinksRow(ent) {
    if (!ent || !ent.dataset.jiso) return;
    const links = [...new Set([].concat(...entriesFor(ent.dataset.jiso).map(n => linksIn((n.meet || '') + '\n' + n.notes))))];
    let row = ent.querySelector('.jlinks');
    const html = links.length ? I.link + links.map(x => '<button type="button" class="jlink" data-jlink="' + esc(x) + '">' + esc(x) + '</button>').join('') : '';
    if (!html) { if (row) row.remove(); return; }
    if (!row) { row = document.createElement('div'); row.className = 'jlinks'; ent.appendChild(row); }
    if (row.innerHTML !== html) row.innerHTML = html;
  }
  function focusJournal(newest) {
    setTimeout(() => {
      const root = ui.view === 'calendar' ? $('#detail') : $('#content');
      const els = root.querySelectorAll('.jentry.editing:not(.jpage) .ol');
      const ol = els[els.length - 1]; if (!ol) return;
      const ins = ol.querySelectorAll('.ol-line:not(.hid) .ol-in'), last = ins[ins.length - 1];
      if (last) { last.focus(); last.setSelectionRange(last.value.length, last.value.length); last.scrollIntoView({ block: 'center' }); }
    }, 30);
  }


  /* ====================== Waiting on someone (GTD "waiting for") ====================== */
  const WAIT_DAYS = [[1, 'day'], [2, '2 days'], [3, '3 days'], [5, '5 days'], [7, '1 week'], [14, '2 weeks']];
  // every 0 = "it's on them": no nudges, folded away at the bottom of All tasks until they come back to you
  const WAIT_OPTS = WAIT_DAYS.concat([[0, 'never: it’s on them']]);
  const onThem = t => isWaiting(t) && !t.waiting.every;
  const isWaiting = t => !!(t && t.waiting && !t.done);
  const nudgeRem = t => !!(t && t.waiting && t.reminder && t.reminder.slice(0, 10) === t.waiting.nudge);
  const nudgeDue = t => isWaiting(t) && !!t.waiting.nudge && t.waiting.nudge <= todayISO();
  // Past its date but not overdue while you're waiting on someone: the nudge decides when to chase (Follow up in My Day)
  const isLate = t => !!(t && t.due && !t.done && t.due < todayISO() && !isWaiting(t));
  const shortDate = iso => { const d = D.fromISO(iso); return D.MON_SHORT[d.getMonth()] + ' ' + d.getDate(); };
  // "waiting on Axl: EID copy", "waiting for [[Axl]] EID copy", "wf Axl - quote" → { who, rest }
  const WAIT_RE = /^\s*(?:waiting\s+(?:on|for)|wf)\s+(?:\[\[([^\[\]]+)\]\]|([^\s:,\-–]+))\s*[:,\-–]?\s*/i;
  function parseWaiting(text) { const m = (text || '').match(WAIT_RE); if (!m) return null; const who = (m[1] || m[2]).trim(); const rest = text.slice(m[0].length).trim(); return { who, rest: rest || 'Reply from ' + who }; }
  function setWaiting(t, who, days) {
    who = (who || '').replace(/^\[\[|\]\]$/g, '').trim(); if (!who) return;
    days = days === 0 ? 0 : days || (t.waiting && t.waiting.every) || 3;
    const T = todayISO(), keepSince = t.waiting && t.waiting.who.toLowerCase() === who.toLowerCase(), hadNudge = nudgeRem(t);
    t.waiting = { who, since: keepSince ? t.waiting.since : T, every: days, nudge: days ? D.toISO(D.addDays(D.fromISO(T), days)) : null, count: keepSince ? (t.waiting.count || 0) : 0 };
    if (days) { t.reminder = t.waiting.nudge + AM; t.remindedFor = null; } else if (hadNudge) { t.reminder = null; t.remindedFor = null; }
  }
  function followedUp(t) {
    if (!isWaiting(t)) return;
    t.waiting.count = (t.waiting.count || 0) + 1; t.waiting.last = todayISO();
    if (!t.waiting.every) return;
    t.waiting.nudge = D.toISO(D.addDays(new Date(), t.waiting.every || 3));
    t.reminder = t.waiting.nudge + AM; t.remindedFor = null;
  }
  function stopWaiting(t) { if (!t.waiting) return; if (nudgeRem(t)) { t.reminder = null; t.remindedFor = null; } delete t.waiting; }
  function waitChip(t) {
    if (!isWaiting(t)) return '';
    const w = t.waiting, days = D.diffDays(D.fromISO(todayISO()), D.fromISO(w.since));
    if (!w.every) return '<span class="waitchip">' + I.clock + 'On <b class="jlink" data-jlink="' + esc(w.who) + '">' + esc(w.who) + '</b>' + (days > 0 ? ' · since ' + esc(shortDate(w.since)) : ' · since today') + '</span>';
    return '<span class="waitchip' + (nudgeDue(t) ? ' due' : '') + '">' + I.clock + (nudgeDue(t) ? 'Follow up with ' : 'Waiting on ') + '<b class="jlink" data-jlink="' + esc(w.who) + '">' + esc(w.who) + '</b>' + (days > 0 ? ' · for ' + days + ' day' + (days === 1 ? '' : 's') : ' · since today') + (w.count ? ' · nudged ' + w.count + '×' : '') + '</span>';
  }
  function waitingField(t) {
    const names = linkNames().slice(0, 40);
    if (!isWaiting(t)) {
      if (ui.waitForm !== t.id) return '<button type="button" class="toggle-row" data-wait="open">' + I.clock + 'Waiting on someone…</button>';
      return '<div class="field waitform"><label for="wWho">Waiting on</label><div class="row2"><input class="ctl" id="wWho" list="wNames" placeholder="Who? e.g. Axl" autocomplete="off"><select class="ctl" id="wDays" aria-label="Remind me to follow up after">' + WAIT_OPTS.map(([d, n]) => '<option value="' + d + '"' + (d === 3 ? ' selected' : '') + '>' + (d === 1 ? 'Follow up tomorrow, then daily' : d ? 'Follow up in ' + n : 'Don’t nudge me: it’s on them') + '</option>').join('') + '</select></div><datalist id="wNames">' + names.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
        '<div class="row-btns"><button type="button" class="chipbtn solid" data-wait="set">Start waiting</button><button type="button" class="chipbtn" data-wait="cancel">Cancel</button></div></div>';
    }
    const w = t.waiting;
    return '<div class="field waitbox' + (nudgeDue(t) ? ' due' : '') + '"><span class="field-label">' + I.clock + 'Waiting on <button type="button" class="jlink" data-jlink="' + esc(w.who) + '">' + esc(w.who) + '</button> since ' + esc(shortDate(w.since)) + '</span>' +
      '<div class="hint">' + (!w.every ? 'No nudges: it’s on them. It sits folded under <b>On them</b> at the bottom of All tasks until they get back to you.' : nudgeDue(t) ? 'Time to follow up.' : 'Next nudge ' + esc(D.dueLabel(w.nudge)) + '.') + (w.count ? ' Followed up ' + w.count + ' time' + (w.count === 1 ? '' : 's') + (w.last ? ', last ' + esc(shortDate(w.last)) : '') + '.' : '') + '</div>' +
      '<div class="row-btns"><button type="button" class="chipbtn' + (nudgeDue(t) ? ' solid' : '') + '" data-wait="nudged">Followed up</button><select class="ctl" id="wEvery" aria-label="Nudge every">' + WAIT_OPTS.map(([d, n]) => '<option value="' + d + '"' + ((w.every || 0) === d ? ' selected' : '') + '>' + (d ? 'Nudge every ' + n : 'No nudges: on them') + '</option>').join('') + '</select><button type="button" class="chipbtn" data-wait="stop">Stop waiting</button></div></div>';
  }
  /* ---------- Texts in My Day ----------
     The Tally Android app sends each new message to /api/msg; the server files one item per sender
     (type:'msg': src 'sms'|'wa', from, name, person, msgs [{at, text}], last, reminder = a nudge an hour later).
     People: "Reply to Ravi" at the top of My Day until Replied. Businesses: a folded "Other texts" list, gone after 7 days. */
  const msgLast = t => { const m = (t.msgs || [])[(t.msgs || []).length - 1]; return m ? String(m.text || '') : ''; };
  function msgWhen(ms) {
    const d = new Date(ms), T = todayISO(), iso = D.toISO(d), hm = D.fmtTime(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
    return iso === T ? hm : iso === D.toISO(D.addDays(new Date(), -1)) ? 'Yesterday ' + hm : D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + ', ' + hm;
  }
  const msgSrc = t => t.src === 'wa' ? 'WhatsApp' : t.src === 'kt' ? 'KakaoTalk' : 'Text';
  function msgRow(t) {
    const ms = t.msgs || [], open = ui.msgOpen === t.id, shown = open ? ms : ms.slice(-1);
    const num = t.src === 'sms' && t.person && /^[\d\s+()-]{8,}$/.test(t.from || '') ? t.from.replace(/[^\d+]/g, '') : '';
    const spBtn = SP_ON ? '<button type="button" class="chipbtn" data-msgact="spend" title="Open Spending with this filled in, as money spent or a credit">' + I.wallet + 'Add to spending</button>' : '';
    const ignBtn = '<button type="button" class="chipbtn msg-ign" data-msgact="ignore" title="Spam or not needed: texts from ' + esc(t.name || t.title) + ' skip My Day from now on and go straight to Cleared (kept ' + MSG_KEEP_DAYS + ' days). Undo any time.">' + I.x + 'Ignore from now on</button>';
    const payBtn = SP_ON && !t.person ? '<button type="button" class="chipbtn" data-msgact="pay" title="Work money: send it to Payments (Company account texts, on the computer)">' + I.pay + 'To Payments</button>' : '';
    return '<div class="msg' + (t.person ? '' : ' biz') + '" data-msg="' + esc(t.id) + '">' +
      '<div class="msg-head">' + I.chat + '<b>' + esc(t.title) + '</b><span class="msg-when">' + esc(msgSrc(t)) + ' · ' + esc(msgWhen(t.last || (ms[ms.length - 1] || {}).at || Date.now())) + (ms.length > 1 ? ' · ' + ms.length + ' messages' : '') + '</span>' +
      (t.person ? '' : '<button type="button" class="iconbtn" data-msgact="drop" aria-label="Remove" title="Remove">' + I.x + '</button>') + '</div>' +
      shown.map(m => '<div class="msg-text">' + (open && ms.length > 1 ? '<span class="msg-at">' + esc(msgWhen(m.at)) + '</span>' : '') + linkText(m.text) + '</div>').join('') +
      (ms.length > 1 ? '<button type="button" class="linkbtn msg-more" data-msgact="more">' + (open ? 'Show only the latest' : 'Show all ' + ms.length) + '</button>' : '') +
      (t.person ? '<div class="msg-btns"><button type="button" class="chipbtn solid" data-msgact="replied">' + I.check + 'Replied</button>' +
        (num && IS_ANDROID ? '<a class="chipbtn" href="sms:' + esc(num) + '">Text back</a>' : '') +
        '<button type="button" class="chipbtn" data-msgact="task" title="Make it a task for today and clear it from here">Make a task</button>' + spBtn + ignBtn + '</div>' : '<div class="msg-btns"><button type="button" class="chipbtn" data-msgact="task" title="Make it a task for today and clear it from here">Make a task</button>' + spBtn + payBtn + ignBtn + '</div>') +
      '</div>';
  }
  // Message text with web links clickable, nothing else interpreted
  function linkText(s) { return esc(s).replace(/https?:\/\/[^\s<]+/g, u => '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>').replace(/\n/g, '<br>'); }
  // Texts still waiting, newest first. Bank texts already turned into expenses (or skipped as work or money in) are left out.
  function msgWaiting(which) {
    let ms = S.tasks.filter(isMsg).sort((a, b) => (b.last || 0) - (a.last || 0));
    const tq = modQ('texts'); if (tq) ms = ms.filter(t => [t.name, t.from, t.title].concat((t.msgs || []).map(m => m.text)).join(' ').toLowerCase().includes(tq));
    if (which === 'people') return ms.filter(t => t.person);
    if (SP_ON) { const spent = spendSeen(); ms = ms.map(t => t.person ? t : Object.assign({}, t, { msgs: (t.msgs || []).filter(m => !spent.has(t.id + ':' + m.at)) })).filter(x => x.person || x.msgs.length); }
    return which === 'biz' ? ms.filter(t => !t.person) : ms;
  }
  function msgSections(which, page) {
    const ppl = which === 'people' || which === 'all' ? msgWaiting('people') : [], biz = which === 'biz' || which === 'all' ? msgWaiting('biz') : [];
    let h = '';
    if (ppl.length) h += '<div class="section"><div class="section-head">Messages to answer <span class="n">' + ppl.length + '</span></div><div class="msgs">' + ppl.map(msgRow).join('') + '</div></div>';
    if (biz.length) {
      const shown = page || ui.showDone.msgbiz !== false; // open unless you fold it (always open on the Texts page)
      h += '<div class="section"><div class="section-head">' + (page ? 'Other texts <span class="n">' + biz.length + '</span>' : '<button type="button" data-done-toggle="msgbiz" aria-expanded="' + shown + '">' + I.chev + 'Other texts <span class="n">' + biz.length + '</span></button>') +
        (shown ? '<button type="button" class="sect-act" data-msgclear="1">Clear all</button>' : '') + '</div>' + (shown ? '<div class="msgs">' + biz.map(msgRow).join('') + '</div>' : '') + '</div>';
    }
    return h;
  }
  // More → Texts: every text still waiting, in one place, to decide what each one becomes
  function renderTexts() {
    const html = msgSections('all', true), old = renderOldMsgs();
    return { title: 'Texts', sub: 'Make a task, add to spending or payments, or clear', actions: '', html: (html || empty('No texts waiting', 'New texts from your phone land here and in My Day until you deal with them.')) + old + renderIgnored() };
  }
  // A text → the Spending add row, filled in from the text (amount, shop, money in or out, date). Adding it clears the text.
  function msgToSpend(t) {
    const live = msgWaiting().find(x => x.id === t.id) || t, m = (live.msgs || [])[(live.msgs || []).length - 1]; if (!m) return;
    const r = SP && SP.parseBank(m.text);
    let amt = r ? r.amount : '', cur = r ? r.cur : 'AED';
    if (!r) { const a = /(AED|USD|Dhs?\.?|\$)\s?([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s?(AED|USD|Dhs?)\b/i.exec(m.text); if (a) { const c = (a[1] || a[4] || '').toUpperCase(); cur = c === 'USD' || c === '$' ? 'USD' : 'AED'; amt = Number((a[2] || a[3]).replace(/,/g, '')) || ''; } }
    const kind = r ? r.kind : /\b(refund|refunded|credited|reversal|cashback|cash back)\b/i.test(m.text) ? 'in' : 'out';
    const what = r ? r.name : (t.person ? '' : t.name || '');
    try { localStorage.setItem(SP_DRAFT, JSON.stringify({ amt: amt ? String(amt) : '', what, cur: ['AED', 'USD'].includes(cur) ? cur : 'AED', kind, day: D.toISO(new Date(m.at)), at: Date.now(), from: { id: t.id, key: t.id + ':' + m.at, person: !!t.person } })); } catch (e) { }
    ui.spMonth = D.toISO(new Date(m.at)).slice(0, 7); ui.spCatPicked = false;
    setView('spend');
    setTimeout(() => { const a = $(amt ? (what ? '#saCat' : '#saWhat') : '#saAmt'); if (a) a.focus(); }, 40);
    toast('Check it, pick a category, then Add. The text clears when you add it.');
  }
  /* Cleared texts are kept 30 days (type:'msgold', one item per text, synced): Texts → "Cleared in the last 30 days" → Bring back.
     Every way a text leaves the list goes through here: Remove, Replied, Clear all, Make a task, Top up, and the weekly tidy. */
  const MSG_KEEP_DAYS = 30;
  function archiveMsgs(t, ms, why) {
    (ms || t.msgs || []).forEach(m => {
      const id = 'mo-' + spHash(t.id + ':' + m.at); if (taskById(id)) return;
      newTask({ id, type: 'msgold', title: t.name || t.title || 'Text', msgId: t.id, src: t.src || 'sms', from: t.from || '', name: t.name || '', person: !!t.person, at: m.at, text: m.text, why: why || 'Cleared', gone: Date.now(), createdAt: m.at });
    });
  }
  function msgBack(o) {
    let t = taskById(o.msgId);
    if (t && isMsg(t)) { if (!(t.msgs || []).some(m => m.at === o.at)) t.msgs = (t.msgs || []).concat([{ at: o.at, text: o.text }]).sort((a, b) => a.at - b.at); }
    else t = newTask({ id: o.msgId, type: 'msg', title: (o.person ? 'Reply to ' : '') + (o.name || 'Text'), src: o.src, from: o.from, name: o.name, person: o.person, msgs: [{ at: o.at, text: o.text }], last: o.at, createdAt: o.at });
    t.keepUntil = Date.now() + 7 * 86400000; // not tidied away again straight off
    const key = o.msgId + ':' + o.at;
    if (SP_ON) { const cfg = spCfg(); if ((cfg.skipped || []).includes(key) || (cfg.toPay || []).some(x => x.k === key)) spSetCfg({ skipped: (cfg.skipped || []).filter(k => k !== key), toPay: (cfg.toPay || []).filter(x => x.k !== key) }); }
    S.tasks = S.tasks.filter(x => x !== o);
  }
  /* Ignored senders (spam, or texts you never need): kept in the synced 'appcfg' item as cfg.msgIgnore [{id, name, at}].
     Their texts never wait in My Day: ignoreScan moves each one straight to "Cleared in the last 30 days" (why 'Ignored'),
     so nothing is lost. Texts → Ignored senders → Stop ignoring; bringing back an ignored text also stops ignoring its sender. */
  function msgIgnored() { return (((appCfgItem() || {}).cfg || {}).msgIgnore || []); }
  function setMsgIgnored(xs) { const it = appCfgItem(true); it.cfg = Object.assign({}, it.cfg, { msgIgnore: xs }); }
  function ignoreMsg(t) {
    if (!t) return;
    snapshot(); clearReminder(t);
    if (!msgIgnored().some(x => x.id === t.id)) setMsgIgnored(msgIgnored().concat([{ id: t.id, name: t.name || t.title || 'Text', at: Date.now() }]));
    archiveMsgs(t, null, 'Ignored');
    S.tasks = S.tasks.filter(x => x !== t);
    if (ui.msgOpen === t.id) ui.msgOpen = null;
    save(); render(); toast('Ignoring ' + (t.name || t.title) + ' from now on. Their texts go straight to Cleared (Texts page).', true);
  }
  function unignoreMsg(id) { setMsgIgnored(msgIgnored().filter(x => x.id !== id)); }
  function ignoreScan() {
    const ids = new Set(msgIgnored().map(x => x.id)); if (!ids.size) return;
    const xs = S.tasks.filter(t => isMsg(t) && ids.has(t.id)); if (!xs.length) return;
    xs.forEach(t => { clearReminder(t); archiveMsgs(t, null, 'Ignored'); });
    S.tasks = S.tasks.filter(t => !xs.includes(t)); save();
    if (ui.view === 'myday' || ui.view === 'texts') renderMain(); renderSide();
  }
  function renderIgnored() {
    const xs = msgIgnored(); if (!xs.length) return '';
    const shown = !!ui.showDone.msgign;
    return '<div class="section"><div class="section-head"><button type="button" data-done-toggle="msgign" aria-expanded="' + shown + '">' + I.chev + 'Ignored senders <span class="n">' + xs.length + '</span></button></div>' +
      (shown ? '<div class="msgs">' + xs.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).map(x => '<div class="msg biz"><div class="msg-head">' + I.chat + '<b>' + esc(x.name) + '</b><span class="msg-when">Ignored since ' + esc(shortDate(D.toISO(new Date(x.at || Date.now())))) + '</span></div><div class="msg-btns"><button type="button" class="chipbtn" data-msgunign="' + esc(x.id) + '">' + I.restore + 'Stop ignoring</button></div></div>').join('') + '</div>' : '') + '</div>';
  }
  function renderOldMsgs() {
    const xs = S.tasks.filter(t => t.type === 'msgold').sort((a, b) => (b.gone || 0) - (a.gone || 0) || b.at - a.at); if (!xs.length) return '';
    const shown = !!ui.showDone.msgold;
    return '<div class="section"><div class="section-head"><button type="button" data-done-toggle="msgold" aria-expanded="' + shown + '">' + I.chev + 'Cleared in the last ' + MSG_KEEP_DAYS + ' days <span class="n">' + xs.length + '</span></button></div>' +
      (shown ? '<div class="msgs">' + xs.slice(0, 300).map(o => '<div class="msg biz"><div class="msg-head">' + I.chat + '<b>' + esc(o.name || o.title) + '</b><span class="msg-when">' + esc(msgWhen(o.at)) + ' · ' + esc(o.why || 'Cleared') + '</span></div><div class="msg-text">' + linkText(o.text) + '</div><div class="msg-btns"><button type="button" class="chipbtn" data-msgback="' + esc(o.id) + '">' + I.restore + 'Bring back</button></div></div>').join('') + '</div>' : '') + '</div>';
  }
  // A work text → Payments. Payments live on the computer only, so it waits in Spending's settings (synced) until Payments opens there.
  function msgToPay(t) {
    const live = msgWaiting().find(x => x.id === t.id) || t, m = (live.msgs || [])[(live.msgs || []).length - 1]; if (!m) return;
    const cfg = spCfg(), key = t.id + ':' + m.at; snapshot();
    spSetCfg({ toPay: (cfg.toPay || []).filter(x => x.k !== key).concat([{ k: key, at: m.at, text: m.text }]).slice(-200), skipped: (cfg.skipped || []).concat([key]).slice(-1500) });
    save(); render(); toast(PAY_ON ? 'Sent to Payments: Company account texts' : 'Sent to Payments. It’s under Company account texts on the computer.', true);
  }
  function dropMsg(t, msg) {
    if (!t) return;
    snapshot(); clearReminder(t);
    archiveMsgs(t, null, /replied/i.test(msg || '') ? 'Replied' : 'Removed');
    S.tasks = S.tasks.filter(x => x !== t);
    if (ui.msgOpen === t.id) ui.msgOpen = null;
    save(); render(); if (msg) toast(msg, true);
  }
  function msgToTask(t) {
    const lines = (t.msgs || []).map(m => msgWhen(m.at) + ': ' + m.text).join('\n');
    snapshot(); clearReminder(t); archiveMsgs(t, null, 'Made a task');
    const nt = newTask({ title: t.person ? t.title : 'Deal with text from ' + t.name, due: todayISO(), notes: msgSrc(t) + ' from ' + t.name + (t.from && t.from !== t.name ? ' (' + t.from + ')' : '') + '\n' + lines });
    S.tasks = S.tasks.filter(x => x !== t);
    ui.selected = nt.id; // opens it, so you can rename it or change the date
    save(); render(); toast('Added to today: ' + nt.title, true);
  }
  // Opened from a notification or the reminder pop-up: My Day, with that message unfolded
  function showMsg(t) {
    ui.dayPanel = null; ui.awayPanel = false; ui.selected = null; ui.search = '';
    ui.msgOpen = t.id; if (!t.person) ui.showDone.msgbiz = true;
    document.querySelector('.app').classList.remove('nav-open');
    setView('myday');
    setTimeout(() => { const el = document.querySelector('[data-msg="' + CSS.escape(t.id) + '"]'); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }, 60);
  }
  // Business texts go after a week; unanswered ones from people after 30 days
  function tidyMsgs() {
    const now = Date.now(), old = S.tasks.filter(t => isMsg(t) && (t.src === 'wa' || t.src === 'kt' || ((t.last || 0) < now - (t.person ? 30 : 7) * 86400000 && !((t.keepUntil || 0) > now)))); // WhatsApp and KakaoTalk were dropped (Nov 2026): texts only
    const gone = S.tasks.filter(t => t.type === 'msgold' && (t.gone || 0) < now - MSG_KEEP_DAYS * 86400000);
    if (!old.length && !gone.length) return;
    old.forEach(t => archiveMsgs(t, null, 'Tidied after ' + (t.person ? 30 : 7) + ' days'));
    S.tasks = S.tasks.filter(t => !old.includes(t) && !gone.includes(t)); save(); if (ui.view === 'myday' || ui.view === 'texts') renderMain();
  }

  // Settings → Texts in My Day: the phone's private link, and switching on text reading in the Android app
  async function getMsgToken(reset) {
    const tbl = () => sync.client.from('msg_tokens');
    const { data, error } = await tbl().select('token,tz').maybeSingle();
    if (error) throw error;
    if (!data) { const token = newToken(); const r = await tbl().insert({ user_id: sync.user.id, token, tz: myTz() }); if (r.error) throw r.error; return token; }
    if (reset || data.tz !== myTz()) {
      const token = reset ? newToken() : data.token;
      const r = await tbl().update({ token, tz: myTz() }).eq('user_id', sync.user.id); if (r.error) throw r.error; return token;
    }
    return data.token;
  }
  /* The Android app reads texts itself: android-app/.../TallySmsPlugin.java.
     It sends each text to the same private link, even when Tally is closed. */
  function nativeSmsOk() { try { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform() && ((C.Plugins && C.Plugins.TallySms) || (C.PluginHeaders || []).some(h => h.name === 'TallySms'))); } catch (e) { return false; } }
  function nativeSms(method, opts) {
    if (!nativeSmsOk()) return Promise.reject(new Error('Not in the Tally app'));
    const C = window.Capacitor, P = C.Plugins && C.Plugins.TallySms;
    if (P && typeof P[method] === 'function') return P[method](opts || {});
    return C.nativePromise('TallySms', method, opts || {});
  }
  const msgLinkFor = token => location.origin + '/api/msg?t=' + token;
  // Each time Tally opens: hand the app the current link (it changes if you make a new one)
  // Android app, Dec 2026: about every 15 minutes the phone fetches the next 14 days of reminders by itself (TallyBgPlugin.java),
  // so one added on the laptop rings on the phone even if Tally wasn't opened there. Uses the private calendar-link token.
  let bgSig = null, bgTok = null;
  function nativeBgOk() { try { const C = window.Capacitor; return !!(NATIVE_LN && C && ((C.Plugins && C.Plugins.TallyBg) || (C.PluginHeaders || []).some(h => h.name === 'TallyBg'))); } catch (e) { return false; } }
  async function nativeBgRefresh() {
    if (!nativeBgOk() || !syncReady()) return;
    try {
      const on = !(QUIET && !phoneNotifOn());
      if (on && !bgTok) bgTok = await getFeedToken(false);
      const url = on ? location.origin + '/api/feed?t=' + bgTok + '&fmt=rem&auto=' + (S.settings.autoRemind ? 1 : 0) + '&bday=' + (S.settings.bdayRemind !== false ? 1 : 0) : '';
      const sig = on + '|' + url; if (sig === bgSig) return;
      const C = window.Capacitor, P = C.Plugins && C.Plugins.TallyBg;
      await (P && P.configure ? P.configure({ url, on }) : C.nativePromise('TallyBg', 'configure', { url, on }));
      bgSig = sig;
    } catch (e) { console.warn('background reminders', e); } // no calendar-link table yet, or an older app: the app still schedules when it opens
  }
  async function nativeSmsRefresh() {
    if (!nativeSmsOk() || !syncReady()) return;
    try { const st = await nativeSms('getStatus'); if (!st.on) return; await nativeSms('setLink', { url: msgLinkFor(await getMsgToken(false)) }); } catch (e) { }
  }
  function nativeSmsBox(st) {
    const when = st.lastSent ? msgWhen(st.lastSent) : '';
    let h = '<h3>This phone</h3>';
    if (st.on && st.sms) {
      h += '<p style="margin-top:0"><b>On.</b> The Tally app reads your texts itself, even when it’s closed.' + (when ? ' Last text sent ' + esc(when) + '.' : '') +
        (st.queued ? ' <b>' + st.queued + ' waiting to send</b>' + (st.lastError === 'offline' ? ' (no internet when they arrived; they go next time a text arrives or Tally opens)' : '') + '.' : '') + '</p>' +
        (st.contacts ? '' : '<p class="hint">Names: allow <b>Contacts</b> so texts from people show their name (phone Settings → Apps → Tally → Permissions → Contacts).</p>') +
        '<p><button type="button" class="chipbtn" id="msNatOff">Stop reading texts</button></p>';
    } else if (st.on && !st.sms) {
      h += '<p style="margin-top:0"><b>Waiting for permission.</b> Android didn’t let Tally read texts. If <b>SMS</b> is greyed out in the Tally app’s permissions: phone <b>Settings → Apps → Tally</b>, tap <b>⋮</b> (top right) → <b>Allow restricted settings</b>, then come back and tap the button below.</p>' +
        '<p><button type="button" class="chipbtn solid" id="msNatOn">Allow texts</button> <button type="button" class="chipbtn" id="msNatOff">Cancel</button></p>';
    } else {
      h += '<p style="margin-top:0">The Tally app can read your texts, even when it’s closed. It skips one-time codes on the phone; they never leave it.</p>' +
        '<p><button type="button" class="chipbtn solid" id="msNatOn">Read texts with this app</button></p>';
    }
    return h;
  }
  function copyText(v, what) { try { navigator.clipboard.writeText(v).then(() => toast(what + ' copied'), () => toast('Couldn’t copy. Press and hold to copy instead.')); } catch (e) { toast('Couldn’t copy. Press and hold to copy instead.'); } }
  async function openMsgSetup() {
    const el = $('#sheet');
    const shell = inner => '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="msTitle"><div class="sheet-head"><h2 id="msTitle">Texts in My Day</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' + inner + '</div></div>';
    if (!syncReady()) { el.innerHTML = shell('<p>Messages arrive through your synced account, so turn on sync first (bottom left). Then come back here.</p>'); el.hidden = false; return; }
    el.innerHTML = shell('<p>Getting your private link…</p>'); el.hidden = false;
    let token;
    try { token = await getMsgToken(false); }
    catch (err) {
      const missing = /msg_tokens|does not exist|schema cache|relation/i.test(err.message || '');
      el.innerHTML = shell(missing
        ? '<p>One-time setup in Supabase first (about a minute):</p><ol class="howto"><li><button type="button" class="chipbtn solid" id="msSql">Copy the setup SQL</button></li><li>Open <b>supabase.com</b> → your Tally project → <b>SQL Editor</b> → <b>New query</b>.</li><li>Paste, then click <b>Run</b>. It should say <b>Success</b>.</li><li>Come back here and <button type="button" class="linkbtn" id="msRetry">try again</button>.</li></ol>'
        : '<p>Couldn’t get your link: ' + esc(err.message || String(err)) + '</p><p><button type="button" class="linkbtn" id="msRetry">Try again</button></p>');
      const sq = $('#msSql'); if (sq) sq.onclick = async () => { try { const r = await fetch('/supabase/messages.sql', { cache: 'no-store' }); if (!r.ok) throw 0; copyText(await r.text(), 'Setup SQL'); } catch (e) { toast('Couldn’t load the SQL. Reload Tally and try again.'); } };
      $('#msRetry').onclick = () => openMsgSetup();
      return;
    }
    const link = msgLinkFor(token);
    let nat = null;
    if (nativeSmsOk()) { try { nat = await nativeSms('getStatus'); } catch (e) { nat = null; } }
    el.innerHTML = shell(
      '<p>New texts show up at the top of <b>My Day</b>. From a person: <b>Reply to …</b> until you tap Replied, with a reminder an hour later (overnight ones at 6am). From businesses (banks, deliveries, du): a folded <b>Other texts</b> list that clears itself after a week. One-time codes are thrown away by Tally’s server, never saved.</p>' +
      (nat ? nativeSmsBox(nat)
        : '<h3>Your phone</h3><p style="margin-top:0">Texts come in through the <b>Tally app on your Android phone</b>. On the phone: open Tally → <b>☰ → Settings → Texts in My Day</b> → <b>Read texts with this app</b>.</p>') +
      '<h3>Check it</h3><p style="margin-top:0"><button type="button" class="chipbtn" id="msTest">Send a test message</button> <span class="hint" id="msMsg"></span></p>' +
      '<h3>Start fresh</h3><p style="margin-top:0">The phone sends texts to Tally with a private link. <button type="button" class="linkbtn" id="msReset">Make a new link</button> if you think someone else has it. The old one stops working right away and the Tally app picks up the new one the next time it opens.</p>');
    const natOn = $('#msNatOn'), natOff = $('#msNatOff');
    if (natOn) natOn.onclick = async () => {
      try { const st = await nativeSms('enable', { url: link }); openMsgSetup(); toast(st.sms ? 'Tally now reads your texts.' : 'Texts aren’t allowed yet. See the steps.', true); }
      catch (e) { toast('Couldn’t switch it on: ' + (e.message || e)); }
    };
    if (natOff) natOff.onclick = async () => { try { await nativeSms('disable'); openMsgSetup(); toast('Stopped reading texts', true); } catch (e) { toast(e.message || String(e)); } };
    $('#msTest').onclick = async () => {
      const m = $('#msMsg'); m.textContent = 'Sending…';
      try {
        const r = await fetch(link, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ src: 'sms', from: '+10000000000', name: 'Tally test', text: 'This is a test. Tap Replied to clear it.' }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
        m.textContent = 'Sent. It should appear in My Day in a few seconds.'; setTimeout(refreshPull, 1500);
      } catch (e) { m.textContent = 'Didn’t work: ' + (e.message || e); }
    };
    $('#msReset').onclick = async () => {
      if (!$('#msReset').dataset.sure) { $('#msReset').dataset.sure = '1'; $('#msReset').textContent = 'Click again to confirm: make a new link'; return; }
      try { const nt = await getMsgToken(true); if (nat && nat.on) await nativeSms('setLink', { url: msgLinkFor(nt) }).catch(() => { }); openMsgSetup(); toast('New link made. The Tally app uses it from now on.'); } catch (err) { toast(err.message || String(err)); }
    };
  }
  function bindMsgs() {
    $('#content').addEventListener('click', e => {
      if (e.target.closest('[data-msgclear]')) { const xs = S.tasks.filter(t => isMsg(t) && !t.person); snapshot(); xs.forEach(clearReminder); xs.forEach(t => archiveMsgs(t, null, 'Cleared')); S.tasks = S.tasks.filter(t => !xs.includes(t)); save(); render(); toast('Cleared ' + xs.length + ' text' + (xs.length === 1 ? '' : 's'), true); return; }
      const bb = e.target.closest('[data-msgback]'); if (bb) { const o = taskById(bb.dataset.msgback); if (o) { snapshot(); const ign = msgIgnored().some(x => x.id === o.msgId); if (ign) unignoreMsg(o.msgId); msgBack(o); save(); render(); toast(ign ? 'Text brought back. No longer ignoring ' + (o.name || o.title) : 'Text brought back', true); } return; }
      const ub = e.target.closest('[data-msgunign]'); if (ub) { const x = msgIgnored().find(y => y.id === ub.dataset.msgunign); snapshot(); unignoreMsg(ub.dataset.msgunign); save(); render(); toast('No longer ignoring ' + (x ? x.name : 'them') + '. Their old texts are still under Cleared if you want any back.', true); return; }
      const b = e.target.closest('[data-msgact]'); if (!b) return;
      const t = taskById(b.closest('[data-msg]').dataset.msg); if (!t) return;
      const a = b.dataset.msgact;
      if (a === 'more') { ui.msgOpen = ui.msgOpen === t.id ? null : t.id; renderMain(); return; }
      if (a === 'replied') dropMsg(t, 'Marked as replied');
      else if (a === 'drop') dropMsg(t, 'Removed');
      else if (a === 'ignore') ignoreMsg(t);
      else if (a === 'task') msgToTask(t);
      else if (a === 'spend') msgToSpend(t);
      else if (a === 'pay') msgToPay(t);
    });
    $('#menu').addEventListener('click', e => { if (e.target.closest('[data-mact="msgs"]')) { e.stopPropagation(); ui.menu = null; renderMenu(); openMsgSetup(); } }, true);
    setTimeout(tidyMsgs, 5000); setInterval(tidyMsgs, 3600000);
    setTimeout(lowBalScan, 2500); setInterval(lowBalScan, 60000);
    setTimeout(ignoreScan, 1500); setInterval(ignoreScan, 60000);
  }

  /* ---------- Spending (personal; original site only, api/_cfg.js features 'spending') ----------
     Each expense is an item type:'spend': title (shop or what), amt, cur, cat, day (ISO), kind 'out'|'in', via, note;
     from a bank text also acct (how the bank names the card/account) and key (the text it came from).
     One item type:'spendcfg' holds cfg: accts {acct: 'personal'|'work'}, labels {acct: 'Debit card …8938'}, cats {shop name: category}.
     Bank texts arrive as "Other texts" (Texts in My Day); spendScan turns them into expenses. Work cards and accounts are skipped;
     a card or account seen for the first time waits for you to say which it is. Ids come from the text, so two devices never double up. */
  const SP = window.TallySpend;
  function spCfg(create) {
    let c = S.tasks.filter(t => t.type === 'spendcfg').sort((a, b) => a.createdAt - b.createdAt)[0];
    if (!c && create) c = newTask({ id: 'spendcfg', type: 'spendcfg', title: 'Spending settings', cfg: {} });
    return Object.assign({ accts: {}, labels: {}, cats: {} }, c ? c.cfg : {}, { item: c || null });
  }
  function spSetCfg(patch) { const c = spCfg(true).item; c.cfg = Object.assign({}, c.cfg, patch); }
  const spItems = () => S.tasks.filter(isSpend);
  const spHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  // Keys of bank texts already turned into expenses (or skipped as work): hidden from Other texts
  function spendSeen() { const cfg = spCfg(); return new Set(spItems().filter(t => t.key).map(t => t.key).concat(cfg.skipped || [])); }
  function spendScan() {
    if (!SP_ON || !SP) return;
    const cfg = spCfg(), have = new Set(spItems().map(t => t.id)), skipped = new Set(cfg.skipped || []);
    let added = 0, skip = 0;
    for (const t of S.tasks) {
      if (!isMsg(t) || t.person || t.src !== 'sms') continue;
      for (const m of t.msgs || []) {
        const key = t.id + ':' + m.at, id = 'sp-' + spHash(key);
        if (have.has(id) || skipped.has(key)) continue;
        const r = SP.parseBank(m.text); if (!r) continue;
        if (r.kind === 'in' && !/^card:/.test(r.acct)) { skipped.add(key); skip++; continue; } // money into an account (salary…) isn't tracked; a card refund is a credit
        if (cfg.accts[r.acct] === 'work') { skipped.add(key); skip++; continue; }
        const st = enbdSmsDup(r, D.toISO(new Date(m.at))); if (st) { st.smsKey = key; skipped.add(key); skip++; continue; } // already in from the Emirates NBD statement
        const cat = cfg.cats[r.name.toLowerCase()] || (r.kind === 'in' && (spItems().find(o => o.kind !== 'in' && (o.title || '').toLowerCase() === r.name.toLowerCase()) || {}).cat) || spCatFor(r.cat); // a refund goes back to where the purchase was
        newTask({ id, type: 'spend', title: r.name, amt: r.amount, cur: r.cur, cat, day: D.toISO(new Date(m.at)), kind: r.kind, via: r.acctLabel, acct: r.acct, key, bank: t.name, createdAt: m.at });
        have.add(id); added++;
        if (!cfg.labels[r.acct]) { cfg.labels[r.acct] = r.acctLabel; spSetCfg({ labels: Object.assign({}, cfg.labels) }); }
      }
    }
    if (skip) spSetCfg({ skipped: [...skipped].slice(-1500) });
    if (added || skip) { save(); if (ui.view === 'spend' || ui.view === 'myday') renderMain(); renderSide(); }
  }
  // Salik, Darb (and Nol, Mawaqif) "balance is low" texts → a "Top up Salik" task for today, one at a time per service.
  // The text itself is cleared. The id comes from the text, so two devices never double up.
  function lowBalScan() {
    const SPX = window.TallySpend; if (!SPX || !SPX.lowBalance) return;
    let ch = 0;
    for (const t of S.tasks.slice()) {
      if (!isMsg(t) || t.person || t.src !== 'sms') continue;
      const hit = (t.msgs || []).filter(m => SPX.lowBalance(m.text, (t.from || '') + ' ' + (t.name || '')));
      if (!hit.length) continue;
      for (const m of hit) {
        const svc = SPX.lowBalance(m.text, (t.from || '') + ' ' + (t.name || '')).service;
        const open = S.tasks.find(x => x.topup === svc && !x.done);
        if (open) { if (!(open.notes || '').includes(m.text)) open.notes = ((open.notes || '') + '\n' + msgWhen(m.at) + ': ' + m.text).trim(); }
        else if (!taskById('topup-' + spHash(t.id + ':' + m.at))) newTask({ id: 'topup-' + spHash(t.id + ':' + m.at), topup: svc, title: 'Top up ' + svc, due: todayISO(), myDay: todayISO(), notes: msgWhen(m.at) + ': ' + m.text, createdAt: m.at });
      }
      archiveMsgs(t, hit, 'Top-up task'); t.msgs = (t.msgs || []).filter(m => !hit.includes(m)); ch++;
      if (!t.msgs.length) { clearReminder(t); S.tasks = S.tasks.filter(x => x !== t); }
    }
    if (ch) { save(); renderMain(); renderSide(); }
  }
  // Cards and accounts you haven't sorted yet hold their expenses back from the totals
  const spMine = t => !t.acct || spCfg().accts[t.acct] === 'personal';
  function spSetAcct(acct, who) {
    const cfg = spCfg(); snapshot();
    spSetCfg({ accts: Object.assign({}, cfg.accts, { [acct]: who }) });
    if (who === 'work') { const xs = spItems().filter(t => t.acct === acct); spSetCfg({ skipped: (cfg.skipped || []).concat(xs.map(t => t.key)).slice(-1500) }); S.tasks = S.tasks.filter(t => !xs.includes(t)); }
    save(); render(); toast((cfg.labels[acct] || 'That card') + (who === 'work' ? ' is work: its texts are skipped from now on' : ' is personal: its spending is counted'), true);
  }
  const spMoney = (n, cur) => (cur || 'AED') + ' ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const spMonth = () => ui.spMonth || todayISO().slice(0, 7);
  function spMonthName(ym) { const [y, m] = ym.split('-').map(Number); return D.MON_SHORT[m - 1] + ' ' + y; }
  function spShiftMonth(ym, n) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function spDayLabel(iso) { const T = todayISO(); if (iso === T) return 'Today'; if (iso === D.toISO(D.addDays(new Date(), -1))) return 'Yesterday'; const d = D.fromISO(iso); return D.WD_LONG[d.getDay()].slice(0, 3) + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate(); }
  // Category colors: the 7 biggest categories in the chart get their own color, the rest share the 8th
  // Dollars count at the fixed rate (the dirham is pegged); other currencies are shown apart
  const SP_USD = 3.67;
  const spAed0 = t => { const c = t.cur || 'AED', a = Number(t.amt || 0); return c === 'AED' ? a : c === 'USD' ? Math.round(a * SP_USD * 100) / 100 : null; };
  // Credits (refunds, money back) count against spending: kind 'in' is negative in every total and chart
  const spIn = t => t.kind === 'in';
  const spAed = t => { const v = spAed0(t); return v === null ? null : spIn(t) ? -v : v; };
  // Your categories (Spending → Edit categories). Bank texts are sorted into the built-in kinds, then mapped to yours.
  const abc = a => a.slice().sort((x, y) => x.localeCompare(y, undefined, { sensitivity: 'base' }));
  const spCats = () => { const l = spCfg().catList; return abc(Array.isArray(l) && l.length ? l : SP.CATS); }; // always A to Z
  // Paid with: A to Z (Cash, BofA Visa, Bank transfer, and your personal bank cards)
  const spVias = cfg => abc([...new Set(['Bank transfer', 'BofA Visa', 'Cash'].concat(Object.entries(cfg.labels).filter(([a]) => cfg.accts[a] === 'personal').map(([, l]) => l)))]);
  function spCatFor(c) {
    const cfg = spCfg(), list = spCats(); let x = c;
    for (let i = 0; i < 5 && cfg.catMap && cfg.catMap[x]; i++) x = cfg.catMap[x]; // renamed or merged
    return list.includes(x) ? x : 'Uncategorized';
  }
  function openSpendCats() {
    const el = $('#sheet'), n = c => spItems().filter(t => t.cat === c).length;
    const draw = () => {
      const list = spCats(), un = n('Uncategorized');
      el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="scTitle"><div class="sheet-head"><h2 id="scTitle">Categories</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
        '<p class="hint" style="margin-top:0">Rename by typing over a name. Bank texts follow your names. Anything Tally can’t place goes in <b>Uncategorized</b> for you to sort.</p>' +
        '<div class="sc-list">' + list.map((c, i) => '<div class="sc-row" data-sc="' + i + '"><input class="ctl sc-name" value="' + esc(c) + '" aria-label="Category name"><span class="hint">' + (n(c) || '') + '</span>' +
          (ui.scDel === c ? '<span class="sc-del">' + (n(c) ? 'Move ' + n(c) + ' to <select class="ctl sc-to">' + list.filter(x => x !== c).concat(['Uncategorized']).map(x => '<option>' + esc(x) + '</option>').join('') + '</select>' : '') + '<button type="button" class="chipbtn danger" data-scgo="' + i + '">Remove</button><button type="button" class="linkbtn" data-scno="1">Cancel</button></span>'
            : '<button type="button" class="iconbtn" data-scdel="' + i + '" aria-label="Remove ' + esc(c) + '" title="Remove">' + I.trash + '</button>') + '</div>').join('') + '</div>' +
        (un ? '<p class="hint">' + un + ' expense' + (un === 1 ? ' is' : 's are') + ' Uncategorized. Open one in Spending to give it a category.</p>' : '') +
        '<div class="sc-add"><input class="ctl" id="scNew" placeholder="New category" autocomplete="off"><button type="button" class="chipbtn solid" id="scAdd">' + I.plus + 'Add</button></div></div></div>';
      el.hidden = false;
      $('#scAdd').onclick = add; $('#scNew').onkeydown = e => { if (e.key === 'Enter') add(); };
      el.querySelectorAll('.sc-name').forEach(inp => inp.onchange = () => rename(Number(inp.closest('[data-sc]').dataset.sc), inp.value.trim()));
      el.querySelectorAll('[data-scdel]').forEach(b => b.onclick = () => { ui.scDel = spCats()[Number(b.dataset.scdel)]; draw(); });
      el.querySelectorAll('[data-scno]').forEach(b => b.onclick = () => { ui.scDel = null; draw(); });
      el.querySelectorAll('[data-scgo]').forEach(b => b.onclick = () => { const c = spCats()[Number(b.dataset.scgo)], to = el.querySelector('.sc-to'); remove(c, to ? to.value : 'Uncategorized'); });
    };
    const keep = (list, map) => { spSetCfg(Object.assign({ catList: list }, map ? { catMap: map } : {})); save(); renderMain(); setTimeout(draw, 0); }; // after the box that was being edited has let go
    function add() { const v = $('#scNew').value.trim(); if (!v) return; if (spCats().some(c => c.toLowerCase() === v.toLowerCase())) { toast(v + ' is already there'); return; } snapshot(); keep(spCats().concat([v])); setTimeout(() => $('#scNew') && $('#scNew').focus(), 20); }
    function rename(i, v) {
      const list = spCats().slice(), old = list[i]; if (!v || v === old) return;
      if (list.some(c => c.toLowerCase() === v.toLowerCase())) { toast(v + ' is already there'); setTimeout(draw, 0); return; }
      snapshot(); list[i] = v;
      spItems().forEach(t => { if (t.cat === old) t.cat = v; });
      const cfg = spCfg(), cats = Object.assign({}, cfg.cats); Object.keys(cats).forEach(k => { if (cats[k] === old) cats[k] = v; });
      const map = Object.assign({}, cfg.catMap || {}); Object.keys(map).forEach(k => { if (map[k] === old) map[k] = v; }); map[old] = v;
      spSetCfg({ cats }); keep(list, map); toast('Renamed to ' + v, true);
    }
    function remove(c, to) {
      snapshot(); ui.scDel = null;
      spItems().forEach(t => { if (t.cat === c) { t.cat = to; t.catHand = true; } });
      const cfg = spCfg(), cats = Object.assign({}, cfg.cats); Object.keys(cats).forEach(k => { if (cats[k] === c) cats[k] = to; });
      const map = Object.assign({}, cfg.catMap || {}); Object.keys(map).forEach(k => { if (map[k] === c) delete map[k]; }); delete map[c]; // new texts of that kind go to Uncategorized
      spSetCfg({ cats }); keep(spCats().filter(x => x !== c), map); toast(c + ' removed', true);
    }
    draw();
  }
  function spSlots(xs) {
    const tot = {}; xs.forEach(t => { tot[t.cat || 'Other'] = (tot[t.cat || 'Other'] || 0) + spAed(t); });
    const ks = Object.keys(tot).sort((a, b) => tot[b] - tot[a]), keys = ks.length > 8 ? ks.slice(0, 7).concat(['Everything else']) : ks;
    const grp = c => keys.includes(c || 'Other') ? (c || 'Other') : 'Everything else';
    return { keys, grp, slot: k => 's' + (keys.indexOf(k) + 1) };
  }
  // The add row: amount, what, category (guessed from what you type until you pick one), paid with, date
  // What you've typed in the add row is kept (on this device) until you add it, so switching apps or a refresh doesn't lose it
  const SP_DRAFT = 'tally-sp-draft';
  const spDraft = () => { try { return JSON.parse(localStorage.getItem(SP_DRAFT) || 'null') || {}; } catch (e) { return {}; } };
  function spDraftSave() {
    const v = id => ($('#' + id) ? $('#' + id).value : '');
    const d = { amt: v('saAmt'), what: v('saWhat'), cat: v('saCat'), via: v('saVia'), day: v('saDay'), cur: v('saCur'), kind: v('saKind'), picked: !!ui.spCatPicked, at: Date.now(), from: spDraft().from };
    try { if (d.amt || d.what || d.from) localStorage.setItem(SP_DRAFT, JSON.stringify(d)); else localStorage.removeItem(SP_DRAFT); } catch (e) { }
  }
  function spAddHtml() {
    const cfg = spCfg(), vias = spVias(cfg);
    let dr = spDraft(); if (dr.at && Date.now() - dr.at > 3 * 86400000) dr = {}; // a draft from days ago: start fresh
    if (dr.picked) ui.spCatPicked = true;
    const last = dr.via || ui.spVia || 'Cash', day = dr.day || (spMonth() === todayISO().slice(0, 7) ? todayISO() : spMonth() + '-01'), cur = dr.cur || ui.spCur || 'AED';
    const kind = dr.kind === 'in' ? 'in' : 'out', fromMsg = dr.from && taskById(dr.from.id);
    return (fromMsg ? '<div class="sp-from">' + I.chat + '<span>From a text by <b>' + esc(fromMsg.name || fromMsg.title) + '</b></span> <button type="button" class="linkbtn" data-sanofrom="1">Cancel</button></div>' : '') + '<div class="sp-addrow' + (kind === 'in' ? ' credit' : '') + '">' +
      '<select class="ctl" id="saKind" aria-label="Spent or credit"><option value="out"' + (kind === 'out' ? ' selected' : '') + '>Spent</option><option value="in"' + (kind === 'in' ? ' selected' : '') + '>Credit</option></select>' +
      '<div class="sa-amt"><select class="ctl" id="saCur" aria-label="Currency">' + ['AED', 'USD'].map(c => '<option' + (c === cur ? ' selected' : '') + '>' + c + '</option>').join('') + '</select><input class="ctl" id="saAmt" type="number" inputmode="decimal" step="0.01" min="0" placeholder="Amount" aria-label="Amount" value="' + esc(dr.amt || '') + '"></div>' +
      '<input class="ctl" id="saWhat" placeholder="What or where" autocomplete="off" aria-label="What or where" value="' + esc(dr.what || '') + '">' +
      '<select class="ctl" id="saCat" aria-label="Category"><option value="">Category\u2026</option>' + spCats().map(c => '<option' + (c === dr.cat ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
      '<select class="ctl" id="saVia" aria-label="Paid with">' + vias.map(v => '<option' + (v === last ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select>' +
      '<input class="ctl" id="saDay" type="date" value="' + esc(day) + '" aria-label="Date">' +
      '<button type="button" class="chipbtn solid" data-saadd="1">' + I.plus + 'Add</button></div>';
  }
  function spAddFromRow() {
    const amt = Number($('#saAmt').value), what = $('#saWhat').value.trim();
    if (!(amt > 0)) { $('#saAmt').focus(); toast('Enter the amount'); return; }
    if (!what) { $('#saWhat').focus(); toast('What was it for?'); return; }
    const cat = $('#saCat').value; if (!cat) { $('#saCat').focus(); toast('Pick a category'); return; }
    snapshot(); ui.spVia = $('#saVia').value; ui.spCur = $('#saCur').value;
    const kind = $('#saKind') && $('#saKind').value === 'in' ? 'in' : 'out', from = spDraft().from;
    newTask(Object.assign({ type: 'spend', title: what.charAt(0).toUpperCase() + what.slice(1), amt, cur: ui.spCur, cat, day: $('#saDay').value || todayISO(), kind, via: ui.spVia }, from && from.key ? { key: from.key } : {}));
    if (from) { const m = taskById(from.id); if (m && from.person) { clearReminder(m); S.tasks = S.tasks.filter(x => x !== m); } } // a business text hides itself by its key; a person's text is cleared
    if (ui.spCatPicked) spSetCfg({ cats: Object.assign({}, spCfg().cats, { [what.toLowerCase()]: cat }) }); // you chose it: next time it's guessed
    ui.spCatPicked = false; try { localStorage.removeItem(SP_DRAFT); } catch (e) { } save(); render(); toast((kind === 'in' ? 'Credit added: ' : 'Added ') + what.charAt(0).toUpperCase() + what.slice(1) + ', ' + spMoney(amt, ui.spCur), true);
    setTimeout(() => { const a = $('#saAmt'); if (a) a.focus(); }, 30);
  }
  // How many bars the Spending chart shows, per Daily / Weekly / Monthly; the mouse wheel on the chart changes it (remembered on this device)
  const SP_ZOOM = 'tally-sp-zoom', SP_ZR = { day: [7, 14, 92], week: [4, 12, 104], month: [3, 6, 36] };
  function spZoom(by) { let z = {}; try { z = JSON.parse(localStorage.getItem(SP_ZOOM) || '{}') || {}; } catch (e) { } const [lo, def, hi] = SP_ZR[by]; const n = Number(z[by]) || def; return Math.min(hi, Math.max(lo, n)); }
  function spSetZoom(by, n) { let z = {}; try { z = JSON.parse(localStorage.getItem(SP_ZOOM) || '{}') || {}; } catch (e) { } const [lo, , hi] = SP_ZR[by]; z[by] = Math.min(hi, Math.max(lo, n)); try { localStorage.setItem(SP_ZOOM, JSON.stringify(z)); } catch (e) { } return z[by]; }
  function renderSpend() {
    const spq = modQ('spend'), ym = spMonth(), cfg = spCfg(), all = spItems().filter(t => !spq || [t.title, t.cat, t.via, t.bank, t.note, t.notes, String(t.amt)].join(' ').toLowerCase().includes(spq));
    let html = '<div class="sp-top"><div class="sp-nav"><button type="button" class="iconbtn" data-spm="-1" aria-label="Previous month">' + I.left + '</button><span>' + esc(spMonthName(ym)) + '</span><button type="button" class="iconbtn" data-spm="1" aria-label="Next month"' + (ym >= todayISO().slice(0, 7) ? ' disabled' : '') + '>' + I.right + '</button></div><span class="sp-topbtns"><button type="button" class="chipbtn" data-spimport="1" title="Add a Bank of America card statement (CSV)">Import BofA statement</button><button type="button" class="chipbtn" data-spenbd="1" title="Add an Emirates NBD account statement (PDF)">Import Emirates NBD statement</button><button type="button" class="chipbtn" data-spcats="1">Edit categories</button></span></div>';
    html += spAddHtml();
    // New cards and accounts from the bank: yours or work?
    const ask = [...new Set(all.filter(t => t.acct && !cfg.accts[t.acct]).map(t => t.acct))];
    ask.forEach(a => {
      const xs = all.filter(t => t.acct === a).sort((x, y) => y.createdAt - x.createdAt), l = xs[0];
      html += '<div class="sp-ask"><div><b>' + esc(cfg.labels[a] || l.via) + '</b> from ' + esc(l.bank || 'your bank') + ': ' + xs.length + ' transaction' + (xs.length === 1 ? '' : 's') + ', latest ' + esc(l.title) + ' ' + esc(spMoney(l.amt, l.cur)) + '. Is this card or account yours or work?</div>' +
        '<div class="row-btns"><button type="button" class="chipbtn solid" data-spacct="' + esc(a) + '" data-who="personal">Personal</button><button type="button" class="chipbtn" data-spacct="' + esc(a) + '" data-who="work">Work (skip it)</button></div></div>';
    });
    const mine = all.filter(spMine), aed = t => spAed(t) !== null;
    const xs = mine.filter(t => (t.day || '').slice(0, 7) === ym);
    const total = xs.filter(aed).reduce((a, t) => a + spAed(t), 0), credits = -xs.filter(t => aed(t) && spIn(t)).reduce((a, t) => a + spAed(t), 0); const gross = total + credits; // percentages are of what was spent, before money back
    const curs = [...new Set(xs.filter(t => !aed(t)).map(t => t.cur))]; // currencies without a rate: shown apart
    // 6 months up to the one you're looking at
    const months = []; for (let i = 5; i >= 0; i--) months.push(spShiftMonth(ym, -i));
    const range = mine.filter(t => aed(t) && months.includes((t.day || '').slice(0, 7)));
    const S6 = spSlots(range), mTot = m => range.filter(t => t.day.slice(0, 7) === m).reduce((a, t) => a + spAed(t), 0);
    const used = months.filter(m => mTot(m) > 0), avg = used.length ? used.reduce((a, m) => a + mTot(m), 0) / used.length : 0;
    const byCat = {}; xs.filter(aed).forEach(t => { byCat[t.cat || 'Other'] = (byCat[t.cat || 'Other'] || 0) + spAed(t); });
    const cats = Object.entries(byCat).filter(([, v]) => Math.abs(v) >= 0.005).sort((a, b) => b[1] - a[1]);
    html += '<div class="pcards sp-pcards"><div class="pcard"><small>Spent in ' + esc(spMonthName(ym)) + '</small><b>' + esc(spMoney(total)) + '</b><em>' + xs.length + ' item' + (xs.length === 1 ? '' : 's') + (credits ? ' · after ' + esc(spMoney(credits)) + ' back' : '') + (curs.length ? ' · plus ' + curs.map(c => esc(spMoney(xs.filter(t => t.cur === c).reduce((a, t) => a + Number(t.amt || 0), 0), c))).join(', ') : '') + '</em></div>' +
      '<div class="pcard"><small>Monthly average</small><b>' + esc(spMoney(avg)) + '</b><em>' + (used.length ? 'over ' + used.length + ' month' + (used.length === 1 ? '' : 's') : 'not enough yet') + '</em></div>' +
      '<div class="pcard"><small>Biggest category</small><b>' + esc(cats.length ? cats[0][0] : '—') + '</b><em>' + (cats.length && gross ? esc(spMoney(cats[0][1])) + ' · ' + Math.round(cats[0][1] / (gross || 1) * 100) + '% of the month' : 'nothing yet') + '</em></div></div>';
    // Chart: spending per day, week or month, stacked by category (same look as Payments)
    const by = ui.spBy || 'month', T0 = todayISO(), N = spZoom(by);
    // The chart ends today (this month) or on the last day of the month you're looking at, and reaches back N days, weeks or months (scroll on it to change N)
    const endIso = ym === T0.slice(0, 7) ? T0 : (() => { const [yy, mm] = ym.split('-').map(Number); return D.toISO(new Date(yy, mm, 0)); })();
    const lblEvery = Math.max(1, Math.ceil(N / (isPhone() ? 7 : 15)));
    let buckets;
    if (by === 'day') {
      const end = D.fromISO(endIso); let named = false;
      buckets = []; for (let i = N - 1; i >= 0; i--) {
        const dt = D.addDays(end, -i), iso = D.toISO(dt), d = dt.getDate(), show = i % lblEvery === 0;
        const withMonth = show && (!named || d <= lblEvery); if (show) named = true; // first label, and the first label of each month, carry the month name
        buckets.push({ test: x => x === iso, axis: show ? (withMonth ? D.MON_SHORT[dt.getMonth()] + ' ' + d : String(d)) : '', name: D.WD_LONG[dt.getDay()].slice(0, 3) + ', ' + D.MON_SHORT[dt.getMonth()] + ' ' + d, cur: iso === T0 });
      }
    } else if (by === 'week') { // N weeks (Monday to Sunday)
      const end = D.fromISO(endIso), mon = D.addDays(end, -((end.getDay() + 6) % 7));
      buckets = []; for (let i = N - 1; i >= 0; i--) { const s0 = D.addDays(mon, -7 * i), a = D.toISO(s0), z = D.toISO(D.addDays(s0, 6)); buckets.push({ test: x => x >= a && x <= z, axis: D.MON_SHORT[s0.getMonth()] + ' ' + s0.getDate(), name: 'Week of ' + D.MON_SHORT[s0.getMonth()] + ' ' + s0.getDate(), cur: T0 >= a && T0 <= z }); }
      buckets.forEach((bk, i) => { if ((N - 1 - i) % lblEvery) bk.axis = ''; });
    } else buckets = (() => { const ms = []; for (let i = N - 1; i >= 0; i--) ms.push(spShiftMonth(ym, -i)); return ms; })().map((m, i) => { const [yy, mm] = m.split('-').map(Number); return { test: x => x.slice(0, 7) === m, axis: (N - 1 - i) % lblEvery ? '' : D.MON_SHORT[mm - 1] + (mm === 1 || i === 0 ? ' ’' + String(yy).slice(2) : ''), name: spMonthName(m), cur: m === ym, go: m }; });
    const inB = mine.filter(t => aed(t) && t.day && buckets.some(bk => bk.test(t.day)));
    if (mine.some(aed)) {
      const SB = spSlots(inB), bTot = bk => inB.filter(t => bk.test(t.day)).reduce((a, t) => a + spAed(t), 0);
      const ph = isPhone(), W = ph ? 420 : 900, H = ph ? 230 : 220, L = ph ? 40 : 56, R = 8, T = 12, B = 28, cw = (W - L - R) / buckets.length, bw = Math.max(2, Math.min(46, cw * (by === 'day' ? 0.7 : 0.55)));
      const nice = v => { const e = Math.pow(10, Math.floor(Math.log10(v || 1))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; };
      const kf = v => v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(Math.round(v));
      const m0 = n => Math.round(n).toLocaleString('en-US');
      const tots = buckets.map(bTot), top = nice(Math.max(1, ...tots)), y = v => T + (H - T - B) * (1 - v / top);
      let g = '<svg class="fcsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Spending by ' + by + '">';
      const steps = /^5/.test(String(top)) ? 5 : 4; // round numbers on the side: 1k, 2k… for a 5k top
      for (let i = 0; i <= steps; i++) { const v = top * i / steps; g += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + kf(v) + '</text>'; }
      buckets.forEach((bk, i) => {
        const x = L + cw * i + (cw - bw) / 2, cell = {};
        inB.filter(t => bk.test(t.day)).forEach(t => { const k = SB.grp(t.cat); cell[k] = (cell[k] || 0) + spAed(t); });
        // money back in a category with nothing spent that day/week/month comes off the biggest ones, so the bar is the net amount
        let back = 0; Object.keys(cell).forEach(k => { if (cell[k] < 0) { back -= cell[k]; delete cell[k]; } });
        Object.keys(cell).sort((a, b) => cell[b] - cell[a]).forEach(k => { const c = Math.min(cell[k], back); cell[k] -= c; back -= c; });
        const present = SB.keys.filter(k => cell[k] > 0); let base = 0;
        present.forEach((k, j) => { const v = cell[k], hh = y(base) - y(base + v); g += '<path class="' + SB.slot(k) + '" d="' + barPath(x, y(base + v) + (base ? 1 : 0), bw, Math.max(0, hh - (base ? 1 : 0)), j === present.length - 1) + '"/>'; base += v; });
        if (bk.axis) g += '<text class="ax' + (bk.cur ? ' cur' : '') + '" x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(bk.axis) + '</text>';
        g += '<rect class="fchit"' + (bk.go ? ' data-spgo="' + bk.go + '"' : '') + ' x="' + (L + cw * i) + '" y="' + T + '" width="' + cw + '" height="' + (H - T - B) + '" data-tip="' + esc(bk.name) + '|' + present.slice().sort((a, b) => cell[b] - cell[a]).map(k => esc(k) + ' ' + m0(cell[k])).join('|') + (present.length ? '|Total ' + m0(base) : '|Nothing spent') + '"/>';
      });
      g += '<line class="base" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0) + '" y2="' + y(0) + '"/></svg>';
      const used = tots.filter(v => v > 0), avgB = used.length ? used.reduce((a, v) => a + v, 0) / (by === 'month' ? used.length : buckets.length) : 0;
      const legend = '<div class="fclegend">' + SB.keys.map(k => '<span><i class="' + SB.slot(k) + '"></i>' + esc(k) + '</span>').join('') + '</div>';
      const seg = '<div class="seg sp-by" role="group" aria-label="Show by">' + [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']].map(([k, n]) => '<button type="button" data-spby="' + k + '" aria-pressed="' + (by === k) + '">' + n + '</button>').join('') + '</div>';
      const ttl = by === 'day' ? 'Each day, the last ' + N : by === 'week' ? 'Each week, the last ' + N : 'Each month, the last ' + N;
      html += '<div class="fcdash spdash sp-dash"><div class="fccard"><div class="sp-charthead"><h4>' + esc(ttl) + ' (AED)</h4>' + seg + '</div>' + (inB.length ? legend + g + '<p class="hint sp-avg">' + (by === 'day' ? 'Average ' + esc(spMoney(avgB)) + ' a day' : by === 'week' ? 'Average ' + esc(spMoney(avgB)) + ' a week' : '') + (isPhone() ? '' : '<span class="sp-zoomhint">Scroll on the chart to see more or fewer ' + { day: 'days', week: 'weeks', month: 'months' }[by] + '</span>') + '</p>' : '<p class="hint">Nothing spent in this stretch yet.</p>') + '</div><div class="fctip" hidden></div></div>';
    }
    if (!xs.length) {
      html += '<div class="empty"><strong>Nothing for ' + esc(spMonthName(ym)) + ' yet</strong>Bank texts for your personal cards land here by themselves. For cash, fill in the boxes above.</div>';
      return { title: 'Spending', sub: '', actions: '', html };
    }
    // This month by category: click one to see just those
    const slotOf = c => S6.keys.includes(c) ? S6.slot(c) : 's8', topC = cats.length ? cats[0][1] : 1;
    html += '<div class="section"><div class="section-head">' + esc(spMonthName(ym)) + ' by category</div><div class="sp-cats spt">' + cats.map(([c, v]) =>
      '<button type="button" class="sp-cat' + (ui.spCat === c ? ' on' : '') + '" data-spcat="' + esc(c) + '"><span class="sp-cname"><i class="sw ' + slotOf(c) + '"></i>' + esc(c) + '</span><span class="sp-bar"><i class="' + slotOf(c) + '" style="width:' + (v > 0 ? Math.max(2, Math.round(v / (topC || 1) * 100)) : 0) + '%"></i></span><span class="sp-pct">' + (v > 0 ? Math.round(v / (gross || 1) * 100) + '%' : '') + '</span><span class="sp-amt' + (v < 0 ? ' in' : '') + '">' + (v < 0 ? '+ ' + esc(spMoney(-v)) + ' back' : esc(spMoney(v))) + '</span></button>').join('') + '</div></div>';
    // The list, by day
    const shown = xs.filter(t => !ui.spCat || (t.cat || 'Other') === ui.spCat).sort((a, b) => (b.day || '').localeCompare(a.day || '') || b.createdAt - a.createdAt);
    const days = [...new Set(shown.map(t => t.day))];
    html += '<div class="section"><div class="section-head">' + (ui.spCat ? esc(ui.spCat) + ' <button type="button" class="sect-act" data-spcat="">Show all</button>' : 'Every expense') + '</div>' + days.map(d => {
      const ds = shown.filter(t => t.day === d), tot = ds.filter(aed).reduce((a, t) => a + spAed(t), 0);
      return '<div class="sp-day"><div class="sp-dayhead"><span>' + esc(spDayLabel(d)) + '</span>' + (tot ? '<span>' + esc(spMoney(tot)) + '</span>' : '') + '</div>' + ds.map(t =>
        '<button type="button" class="sp-row" data-spedit="' + esc(t.id) + '"><span class="sp-what"><b>' + esc(t.title) + '</b><small>' + (spIn(t) ? 'Credit · ' : '') + esc(t.cat || 'Other') + (t.via ? ' · ' + esc(t.via) : '') + (t.note ? ' · ' + esc(t.note) : '') + '</small></span><span class="sp-amt' + (spIn(t) ? ' in' : '') + '">' + (spIn(t) ? '+ ' : '') + esc(spMoney(t.amt, t.cur)) + ((t.cur || 'AED') !== 'AED' && spAed0(t) !== null ? '<small>\u2248 ' + esc(spMoney(spAed0(t))) + '</small>' : '') + '</span></button>').join('') + '</div>';
    }).join('') + '</div>';
    return { title: 'Spending', sub: '', actions: '', html };
  }
  function openSpendEdit(id) {
    const t = id === 'new' ? null : taskById(id), x = t || { title: '', amt: '', cur: 'AED', cat: spCats()[0], day: todayISO(), kind: 'out', via: 'Cash', note: '' };
    const cfg = spCfg(), vias = spVias(cfg);
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="spTitle"><div class="sheet-head"><h2 id="spTitle">' + (t ? 'Edit' : 'Add spending') + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">' +
      '<div class="field"><label for="spKind">Type</label><select class="ctl" id="spKind"><option value="out"' + (x.kind !== 'in' ? ' selected' : '') + '>Spent</option><option value="in"' + (x.kind === 'in' ? ' selected' : '') + '>Credit (refund, money back)</option></select></div>' +
      '<div class="field"><label for="spAmt">Amount</label><div style="display:flex;gap:8px"><select class="ctl" id="spCur" style="width:auto">' + ['AED', 'USD'].concat(['AED', 'USD'].includes(x.cur) ? [] : [x.cur]).map(c => '<option' + (c === x.cur ? ' selected' : '') + '>' + c + '</option>').join('') + '</select><input class="ctl" id="spAmt" type="number" inputmode="decimal" step="0.01" min="0" value="' + esc(x.amt) + '"></div></div>' +
      '<div class="field"><label for="spWhat">What or where</label><input class="ctl" id="spWhat" value="' + esc(x.title) + '" placeholder="Lunch, Carrefour…"></div>' +
      '<div class="field"><label for="spCatSel">Category</label><select class="ctl" id="spCatSel">' + spCats().concat(spCats().includes(x.cat) ? [] : [x.cat || 'Uncategorized']).map(c => '<option' + (c === x.cat ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' + (t && t.key ? '<span class="hint">Changing it also sorts future ' + (t.bofaRef || t.enbdRef ? 'statement lines' : 'texts') + ' from ' + esc(x.title) + '.</span>' : '') + '</div>' +
      '<div class="field"><label for="spDay">Date</label><input class="ctl" id="spDay" type="date" value="' + esc(x.day) + '"></div>' +
      '<div class="field"><label for="spVia">Paid with</label><input class="ctl" id="spVia" list="spVias" value="' + esc(x.via || '') + '"><datalist id="spVias">' + vias.map(v => '<option value="' + esc(v) + '">').join('') + '</datalist></div>' +
      '<div class="field"><label for="spNote">Note</label><input class="ctl" id="spNote" value="' + esc(x.note || '') + '"></div>' +
      (t && t.bofaRef && t.key ? '<p class="hint">From your BofA statement.</p>' : t && t.enbdRef && /^enbd:/.test(t.key || '') ? '<p class="hint">From your Emirates NBD statement' + (t.smsKey ? ' (and its text)' : '') + '.</p>' : t && t.key ? '<p class="hint">From a text by ' + esc(t.bank || 'your bank') + '.</p>' : '') +
      '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="spSave">Save</button>' + (t ? '<button type="button" class="chipbtn danger" id="spDel">Delete</button>' : '') + '</div></div></div>';
    el.hidden = false; setTimeout(() => (t ? $('#spWhat') : $('#spAmt')).focus(), 30);
    $('#spSave').onclick = () => {
      const amt = Number($('#spAmt').value); if (!(amt > 0)) { $('#spAmt').focus(); toast('Enter an amount'); return; }
      const what = $('#spWhat').value.trim() || 'Expense', cat = $('#spCatSel').value;
      snapshot();
      const it = t || newTask({ type: 'spend' });
      if (t && t.key && cat !== t.cat) { // learn: this shop goes in this category from now on, here and in your other texts from it
        spSetCfg({ cats: Object.assign({}, spCfg().cats, { [what.toLowerCase()]: cat }) });
        spItems().forEach(o => { if (o !== t && o.key && !o.catHand && (o.title || '').toLowerCase() === what.toLowerCase()) o.cat = cat; });
      }
      if (t && cat !== t.cat) it.catHand = true;
      Object.assign(it, { title: what, amt, cur: $('#spCur').value, cat, day: $('#spDay').value || todayISO(), kind: $('#spKind').value === 'in' ? 'in' : 'out', via: $('#spVia').value.trim(), note: $('#spNote').value.trim() });
      closeSheet(); save(); render(); toast(t ? 'Saved' : 'Added ' + what, true);
    };
    if (t) $('#spDel').onclick = () => {
      snapshot();
      if (t.key) spSetCfg({ skipped: (spCfg().skipped || []).concat(t.key).slice(-1500) }); // a deleted bank text doesn't come back
      S.tasks = S.tasks.filter(o => o !== t); closeSheet(); save(); render(); toast('Deleted', true);
    };
  }
  /* ---- Import a Bank of America card statement (the CSV from online banking, pasted or as a file) ----
     Each line becomes an expense paid with BofA Visa, in USD, id 'sp-bofa-<reference number>': the same statement twice, or two that overlap,
     never doubles up (on any device). A line that matches an expense you typed yourself (TallySpend.bofaMatch: about the same amount,
     a few days apart) shows as "Already in", unticked. Card payments are left out. Read on this device only. */
  function bofaPlan(text) {
    const r = SP.parseBofA(text); if (!r) return null;
    const cfg = spCfg(), all = spItems(), skipped = new Set(cfg.skipped || []);
    const have = new Set(all.map(t => t.id).concat(all.filter(t => t.bofaRef).map(t => 'sp-bofa-' + t.bofaRef)));
    const typed = all.filter(t => !t.bofaRef && !t.acct && /bofa|visa|^card$/i.test(t.via || '')), used = new Set();
    const rows = []; let dup = 0;
    for (const x of r.rows) {
      const id = 'sp-bofa-' + x.ref;
      if (have.has(id) || skipped.has('bofa:' + x.ref)) { dup++; continue; }
      have.add(id);
      const m = SP.bofaMatch(x, typed, used); if (m) used.add(m.id);
      rows.push(Object.assign({ id, match: m, on: !m, cat: cfg.cats[x.name.toLowerCase()] || spCatFor(x.cat) }, x));
    }
    return { rows, dup, pay: r.skipped.length };
  }
  function openBofaImport() {
    const el = $('#sheet'); let plan = null;
    const head = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="biTitle"><div class="sheet-head"><h2 id="biTitle">Import BofA statement</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">';
    const ask = msg => {
      el.innerHTML = head + '<p class="hint" style="margin-top:0">In Bank of America online banking, open the card, click <b>Download</b> and pick <b>Microsoft Excel (CSV)</b>. Choose the file here, drop it on this box, or open it in Notepad and paste it all.</p>' +
        '<div class="field"><input type="file" id="biFile" accept=".csv,text/csv,text/plain"></div>' +
        '<textarea class="ctl" id="biText" rows="8" placeholder="Posted Date,Reference Number,Payee,Address,Amount…" style="font:12px ui-monospace,Consolas,monospace"></textarea>' +
        (msg ? '<p class="hint" style="color:var(--danger)">' + esc(msg) + '</p>' : '') +
        '<p class="hint">Lines you’ve already imported are skipped, and so are ones you typed in yourself as BofA Visa. Card payments aren’t counted as spending.</p>' +
        '<div class="row-btns"><button type="button" class="chipbtn solid" id="biGo">Check it</button></div></div></div>';
      el.hidden = false;
      const go = text => { plan = bofaPlan(text); if (!plan) return ask('That doesn’t look like a BofA card CSV. It should start with “Posted Date,Reference Number,Payee”.'); show(); };
      $('#biGo').onclick = () => go($('#biText').value);
      $('#biFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(go); };
      const ta = $('#biText');
      ta.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); });
      ta.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); e.stopPropagation(); f.text().then(go); });
      setTimeout(() => ta.focus(), 30);
    };
    const show = () => {
      const { rows, dup, pay } = plan, nNew = rows.filter(x => !x.match).length, nMatch = rows.length - nNew;
      const sum = () => rows.filter(x => x.on).reduce((a, x) => a + (x.kind === 'in' ? -x.amount : x.amount), 0);
      const notes = [nNew ? nNew + ' new' : '', nMatch ? nMatch + ' already typed in by you' : '', dup ? dup + ' already imported' : '', pay ? pay + ' card payment' + (pay === 1 ? '' : 's') + ' left out' : ''].filter(Boolean).join(' · ');
      el.innerHTML = head + '<p class="hint" style="margin-top:0">' + esc(notes) + (rows.length ? '. Untick anything you don’t want.' : '.') + '</p>' +
        (rows.length ? '<div class="bi-list">' + rows.map((x, i) => '<label class="bi-row' + (x.match ? ' bi-have' : '') + '"><input type="checkbox" data-bi="' + i + '"' + (x.on ? ' checked' : '') + '><span class="sp-what"><b>' + esc(x.name) + '</b><small>' + esc(spDayLabel(x.day)) + ' · ' + esc(x.cat) + (x.kind === 'in' ? ' · Credit' : '') +
          (x.match ? ' · <span class="bi-tag">Already in: ' + esc(x.match.title) + ', ' + esc(spMoney(x.match.amt, x.match.cur)) + ', ' + esc(spDayLabel(x.match.day)) + '</span>' : '') + '</small></span><span class="sp-amt' + (x.kind === 'in' ? ' in' : '') + '">' + (x.kind === 'in' ? '+ ' : '') + esc(spMoney(x.amount, 'USD')) + '</span></label>').join('') + '</div>'
          : '<p><b>Nothing new.</b> Everything on this statement is already in Spending.</p>') +
        '<div class="row-btns" style="margin-top:12px">' + (rows.length ? '<button type="button" class="chipbtn solid" id="biAdd"></button>' : '') + '<button type="button" class="chipbtn" id="biBack">Another statement</button></div></div></div>';
      const label = () => { const b = $('#biAdd'); if (!b) return; const n = rows.filter(x => x.on).length; b.textContent = n ? 'Add ' + n + ' (' + spMoney(sum(), 'USD') + ')' : 'Nothing ticked'; b.disabled = !n; };
      el.querySelectorAll('[data-bi]').forEach(c => c.onchange = () => { rows[Number(c.dataset.bi)].on = c.checked; label(); });
      label();
      $('#biBack').onclick = () => ask();
      if ($('#biAdd')) $('#biAdd').onclick = () => {
        snapshot(); let n = 0;
        for (const x of rows) {
          if (x.match && !x.match.bofaRef) x.match.bofaRef = x.ref; // the one you typed is that line: next time it's skipped straight away
          if (!x.on) continue;
          newTask({ id: x.id, type: 'spend', title: x.name, amt: x.amount, cur: 'USD', cat: x.cat, day: x.day, kind: x.kind, via: 'BofA Visa', bofaRef: x.ref, key: 'bofa:' + x.ref, bank: 'Bank of America', note: x.raw !== x.name ? x.raw : '' });
          n++;
        }
        const last = rows.filter(x => x.on).map(x => x.day).sort().pop(); if (last) ui.spMonth = last.slice(0, 7);
        closeSheet(); save(); render(); toast('Added ' + n + ' from your BofA statement', true);
      };
    };
    ask();
  }
  /* ---- Import an Emirates NBD account statement (the PDF from online banking or the app) ----
     The PDF is read on this device (pdf.js, the same one that makes PDF previews); TallySpend.parseEnbd finds the rows.
     Each line becomes an expense in AED, id 'sp-enbd-<hash of the line's reference>' (card lines: card + approval code + amount),
     so the same statement twice, or two that overlap, never double up on any device. A line that's already in Spending from a
     bank text or typed in yourself (TallySpend.enbdMatch: same amount, a few days apart) shows as "Already in", unticked, and is
     tied to that expense so it's skipped straight away next time. Money into the account isn't spending, so it's left out. */
  async function pdfWords(file, password) {
    const lib = await loadPdf();
    const doc = await lib.getDocument(Object.assign({ data: new Uint8Array(await file.arrayBuffer()) }, password ? { password } : {})).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) { const tc = await (await doc.getPage(p)).getTextContent(); for (const it of tc.items) if (it.str && it.str.trim()) out.push({ p, x: it.transform[4], y: it.transform[5], w: it.width, s: it.str }); }
    doc.destroy && doc.destroy();
    return out;
  }
  const enbdId = ref => 'sp-enbd-' + spHash(ref);
  // A bank text for a purchase that's already in from the statement → that expense (the text is then skipped)
  function enbdSmsDup(r, day) {
    if (!SP.enbdMatch) return null;
    for (const o of spItems()) {
      if (!o.enbdRef || o.smsKey || !/^enbd:/.test(o.key || '')) continue;
      const card = /^card:(\d{4})$/.exec(o.acct || '');
      if (SP.enbdMatch({ kind: o.kind === 'in' ? 'in' : 'out', amount: Number(o.amt), day: o.stDay || o.day, txDay: o.txDay ? o.day : null, card: card && card[1] }, [{ id: 'x', kind: r.kind, amt: r.amount, cur: r.cur, day, acct: r.acct }])) return o;
    }
    return null;
  }
  function enbdPlan(st) {
    const cfg = spCfg(), all = spItems(), skipped = new Set(cfg.skipped || []);
    const work = st.acctNo && Object.keys(cfg.accts).some(k => /^acct:/.test(k) && cfg.accts[k] === 'work' && SP.acctLike(k.slice(5), st.acctNo));
    const have = new Set(all.map(t => t.id).concat(all.filter(t => t.enbdRef).map(t => enbdId(t.enbdRef))));
    const others = all.filter(t => !t.enbdRef && !t.bofaRef && !/^(cash|bofa visa)$/i.test(t.via || '')), used = new Set();
    const rows = []; let dup = 0, workCard = 0;
    for (const x of st.rows) {
      if (x.card && cfg.accts['card:' + x.card] === 'work') { workCard++; continue; }
      const id = enbdId(x.ref);
      if (have.has(id) || skipped.has('enbd:' + x.ref)) { dup++; continue; }
      have.add(id);
      const m = SP.enbdMatch(x, others, used); if (m) used.add(m.id);
      rows.push(Object.assign({}, x, { id, match: m, on: !m, cat: cfg.cats[x.name.toLowerCase()] || spCatFor(x.cat) }));
    }
    const cards = [...new Set(st.rows.map(x => x.card).filter(Boolean))];
    return { rows, dup, workCard, work, moneyIn: st.moneyIn.length, newCards: cards.filter(c => !cfg.accts['card:' + c]), st };
  }
  function openEnbdImport() {
    const el = $('#sheet'); let plan = null, file = null;
    const head = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="eiTitle"><div class="sheet-head"><h2 id="eiTitle">Import Emirates NBD statement</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">';
    const ask = (msg, pw) => {
      el.innerHTML = head + (pw ? '<p class="hint" style="margin-top:0">This statement has a password. Type it to open it (it isn’t kept).</p>' +
          '<div class="field"><input class="ctl" type="password" id="eiPw" autocomplete="off" aria-label="Statement password"></div>' +
          (msg ? '<p class="hint" style="color:var(--danger)">' + esc(msg) + '</p>' : '') +
          '<div class="row-btns"><button type="button" class="chipbtn solid" id="eiOpen">Open</button><button type="button" class="chipbtn" id="eiOther">Another file</button></div></div></div>'
        : '<p class="hint" style="margin-top:0">In Emirates NBD online banking or the app, open the account, pick the dates under <b>Statement</b> and download it as <b>PDF</b>. Choose the file here or drop it on this box.</p>' +
          '<label class="ei-drop" id="eiDrop"><input type="file" id="eiFile" accept=".pdf,application/pdf"><span>Choose or drop the PDF</span></label>' +
          (msg ? '<p class="hint" style="color:var(--danger)">' + esc(msg) + '</p>' : '') +
          '<p class="hint">The PDF is read here on this device and not kept. Lines already in Spending, from a bank text or typed in by you, are flagged and left unticked. Money coming in isn’t counted.</p></div></div>');
      el.hidden = false;
      if (pw) {
        $('#eiOpen').onclick = () => go(file, $('#eiPw').value); $('#eiPw').onkeydown = e => { if (e.key === 'Enter') go(file, $('#eiPw').value); };
        $('#eiOther').onclick = () => ask(); setTimeout(() => $('#eiPw').focus(), 30); return;
      }
      $('#eiFile').onchange = e => { const f = e.target.files[0]; if (f) go(f); };
      const dz = $('#eiDrop');
      dz.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); dz.classList.add('over'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('over'));
      dz.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); e.stopPropagation(); go(f); });
    };
    const go = async (f, password) => {
      file = f; const s = el.querySelector('.ei-drop span, #eiOpen'); if (s) s.textContent = 'Reading…';
      let words;
      try { words = await pdfWords(f, password); }
      catch (e) {
        if (e && e.name === 'PasswordException') return ask(password ? 'That password didn’t open it.' : '', true);
        return ask('Couldn’t read that file. It should be the statement PDF from Emirates NBD.');
      }
      const st = SP.parseEnbd(words);
      if (!st) return ask(words.length ? 'That doesn’t look like an Emirates NBD account statement: I couldn’t find the Date, Description, Debits, Credits and Balance columns.' : 'There’s no text in that PDF (a scan or a photo?). Download the statement from online banking instead.');
      plan = enbdPlan(st); show();
    };
    const show = () => {
      const { rows, dup, workCard, work, moneyIn, newCards, st } = plan, nNew = rows.filter(x => !x.match).length, nMatch = rows.length - nNew;
      const period = st.from && st.to ? spDayLabel(st.from) + ' to ' + spDayLabel(st.to) : '';
      if (work) {
        el.innerHTML = head + '<p style="margin-top:0"><b>This is your work account.</b> You marked it work in Spending, so nothing from it is added here.</p><div class="row-btns"><button type="button" class="chipbtn" id="eiBack">Another statement</button></div></div></div>';
        $('#eiBack').onclick = () => ask(); return;
      }
      const sum = () => rows.filter(x => x.on).reduce((a, x) => a + (x.kind === 'in' ? -x.amount : x.amount), 0);
      const notes = [nNew ? nNew + ' new' : '', nMatch ? nMatch + ' already in Spending' : '', dup ? dup + ' already imported' : '', moneyIn ? moneyIn + ' money in left out' : '', workCard ? workCard + ' on a work card left out' : ''].filter(Boolean).join(' · ');
      const src = m => m.key && !/^enbd:|^bofa:/.test(m.key) ? 'from a text' : 'you typed it';
      el.innerHTML = head + (period ? '<p class="hint" style="margin-top:0">Statement ' + esc(period) + (st.acctNo ? ', account …' + esc(st.acctNo.slice(-4)) : '') + '</p>' : '') +
        '<p class="hint"' + (period ? '' : ' style="margin-top:0"') + '>' + esc(notes || 'No spending on this statement') + (rows.length ? '. Untick anything you don’t want.' : '.') + '</p>' +
        (newCards.length && rows.length ? '<p class="hint">Card …' + newCards.map(esc).join(', …') + ' will be marked as personal.</p>' : '') +
        (rows.length ? '<div class="bi-list">' + rows.map((x, i) => '<label class="bi-row' + (x.match ? ' bi-have' : '') + '"><input type="checkbox" data-ei="' + i + '"' + (x.on ? ' checked' : '') + '><span class="sp-what"><b>' + esc(x.name) + '</b><small>' + esc(spDayLabel(x.txDay || x.day)) + ' · ' + esc(x.cat) + (x.kind === 'in' ? ' · Credit' : '') + (x.fx ? ' · ' + esc(x.fx) : '') +
          '</small>' + (x.match ? '<small class="bi-tag bi-dup">Duplicate? Already in (' + src(x.match) + '): ' + esc(x.match.title) + ', ' + esc(spMoney(x.match.amt, x.match.cur)) + ', ' + esc(spDayLabel(x.match.day)) + '</small>' : '') + '</span><span class="sp-amt' + (x.kind === 'in' ? ' in' : '') + '">' + (x.kind === 'in' ? '+ ' : '') + esc(spMoney(x.amount, 'AED')) + '</span></label>').join('') + '</div>'
          : '<p><b>Nothing new.</b> Everything on this statement is already in Spending.</p>') +
        '<div class="row-btns" style="margin-top:12px">' + (rows.length ? '<button type="button" class="chipbtn solid" id="eiAdd"></button>' : '') + '<button type="button" class="chipbtn" id="eiBack">Another statement</button></div></div></div>';
      const label = () => { const b = $('#eiAdd'); if (!b) return; const n = rows.filter(x => x.on).length; b.textContent = n ? 'Add ' + n + ' (' + spMoney(sum(), 'AED') + ')' : 'Nothing ticked'; b.disabled = !n; };
      el.querySelectorAll('[data-ei]').forEach(c => c.onchange = () => { rows[Number(c.dataset.ei)].on = c.checked; label(); });
      label();
      $('#eiBack').onclick = () => ask();
      if ($('#eiAdd')) $('#eiAdd').onclick = () => {
        snapshot(); let n = 0; const cfg = spCfg();
        for (const x of rows) {
          if (x.match && !x.match.enbdRef) x.match.enbdRef = x.ref; // the one already in is that line: next time it's skipped straight away
          if (!x.on) continue;
          const acct = x.card ? 'card:' + x.card : null;
          newTask(Object.assign({ id: x.id, type: 'spend', title: x.name, amt: x.amount, cur: 'AED', cat: x.cat, day: x.txDay || x.day, stDay: x.day, txDay: !!x.txDay, kind: x.kind, via: acct ? (cfg.labels[acct] || 'Debit card …' + x.card) : 'Bank transfer', enbdRef: x.ref, key: 'enbd:' + x.ref, bank: 'Emirates NBD', note: x.raw + (x.fx ? ' (' + x.fx + ')' : '') }, acct ? { acct } : {}));
          n++;
        }
        if (n && newCards.length) spSetCfg({ accts: Object.assign({}, cfg.accts, ...newCards.map(c => ({ ['card:' + c]: 'personal' }))), labels: Object.assign({}, ...newCards.map(c => ({ ['card:' + c]: 'Debit card …' + c })), cfg.labels) });
        const last = rows.filter(x => x.on).map(x => x.txDay || x.day).sort().pop(); if (last) ui.spMonth = last.slice(0, 7);
        closeSheet(); save(); render(); toast('Added ' + n + ' from your Emirates NBD statement', true);
      };
    };
    ask();
  }
  /* ---------- Insurance (More → Insurance): staff health insurance, one item per person ----------
     type:'ins' { title: name, exp: 'YYYY-MM-DD' (expiry), cost: yearly cost in AED, note, hist: [{ exp, cost }] earlier years, left: 'YYYY-MM-DD' when removed }
     Removed people stay (folded) so the cost of past years still adds up. Due ones (expired or within INS_DAYS) show in My Day: no pop-ups. */
  const INS_DAYS = 30;
  const insItems = () => S.tasks.filter(isIns);
  const insLive = () => insItems().filter(t => !t.left);
  const insDaysLeft = t => t.exp ? Math.round((D.fromISO(t.exp) - D.fromISO(todayISO())) / 864e5) : null;
  const insDue = t => !t.left && t.exp && insDaysLeft(t) <= INS_DAYS;
  const insDueList = () => insLive().filter(insDue).sort((a, b) => a.exp.localeCompare(b.exp));
  const insYear = (iso, n) => { const d = D.fromISO(iso); d.setFullYear(d.getFullYear() + n); return D.toISO(d); };
  const insMoney = n => 'AED ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const insDate = iso => iso ? D.fromISO(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No expiry date';
  function insWhen(t) {
    if (!t.exp) return 'No expiry date';
    const n = insDaysLeft(t);
    return (n < 0 ? 'Expired ' + insDate(t.exp) + ' · ' + (-n) + ' day' + (n === -1 ? '' : 's') + ' ago' : 'Expires ' + insDate(t.exp) + ' · ' + (n === 0 ? 'today' : 'in ' + n + ' day' + (n === 1 ? '' : 's')));
  }
  // A person's policy years, newest first: { from, exp, cost, now } (from = a year before it expires)
  const insPeriods = t => [].concat(t.hist || [], t.exp ? [{ exp: t.exp, cost: t.cost, now: !t.left }] : []).filter(p => p.exp).map(p => Object.assign({ from: insYear(p.exp, -1) }, p, { cost: Number(p.cost) || 0 })).sort((a, b) => b.exp.localeCompare(a.exp));
  const insPct = (a, b) => b > 0 ? Math.round((a - b) / b * 1000) / 10 : null;
  const insChg = pct => pct === null || !isFinite(pct) ? '' : '<span class="ins-chg' + (pct > 0 ? ' up' : pct < 0 ? ' down' : '') + '">' + (pct > 0 ? '+' : '') + pct + '%</span>';
  // Each year's cost: a policy's cost goes to the year it started (a year before it expires). Each year lists who it was for.
  function insByYear() {
    const y = {};
    insItems().forEach(t => insPeriods(t).forEach((p, i, ps) => {
      if (!(p.cost > 0)) return;
      const k = p.from.slice(0, 4); y[k] = y[k] || { cost: 0, n: 0, rows: [] }; y[k].cost += p.cost; y[k].n++;
      const prev = ps[i + 1]; y[k].rows.push({ t, p, pct: prev ? insPct(p.cost, prev.cost) : null });
    }));
    return Object.entries(y).sort((a, b) => b[0].localeCompare(a[0]));
  }
  function insRow(t) {
    const n = insDaysLeft(t), cls = t.left ? '' : n !== null && n < 0 ? ' ins-bad' : insDue(t) ? ' ins-soon' : '';
    return '<button type="button" class="sp-row ins-row' + cls + '" data-insedit="' + esc(t.id) + '"><span class="sp-what"><b>' + esc(t.title) + '</b><small>' +
      (t.left ? 'Removed ' + esc(insDate(t.left)) + (t.exp ? ' · was covered to ' + esc(insDate(t.exp)) : '') : esc(insWhen(t))) + (t.note ? ' · ' + esc(t.note) : '') + '</small></span>' +
      (!t.left && insDue(t) ? '<span class="chipbtn" data-insrenew="' + esc(t.id) + '">Renew</span>' : '') +
      '<span class="sp-amt">' + (t.cost ? esc(insMoney(t.cost)) + '<small>a year</small>' : '') + '</span></button>';
  }
  // My Day: who needs renewing (expired, or expiring within 30 days). This is the reminder.
  function insMyDay() {
    if (!INS_ON) return '';
    const xs = insDueList(); if (!xs.length) return '';
    return '<div class="section"><div class="section-head">Insurance to renew <span class="n">' + xs.length + '</span><button type="button" class="sect-act" data-view="insure">Open Insurance</button></div><div class="ins-list">' + xs.map(insRow).join('') + '</div></div>';
  }
  function renderInsurance() {
    const iq = modQ('insure'), im = t => !iq || [t.title, t.note, t.notes].join(' ').toLowerCase().includes(iq);
    const live = insLive().filter(im).sort((a, b) => (a.exp || '9999').localeCompare(b.exp || '9999') || a.title.localeCompare(b.title)), gone = insItems().filter(t => t.left && im(t)).sort((a, b) => b.left.localeCompare(a.left));
    const due = live.filter(insDue), ok = live.filter(t => !insDue(t)), bad = due.filter(t => insDaysLeft(t) < 0), soon = due.filter(t => insDaysLeft(t) >= 0);
    const yearly = live.reduce((a, t) => a + (Number(t.cost) || 0), 0), years = insByYear();
    let h = '<div class="sp-addrow ins-addrow">' +
      '<input class="ctl" id="iaName" placeholder="Name" autocomplete="off">' +
      '<input class="ctl" id="iaCost" type="number" inputmode="decimal" step="0.01" min="0" placeholder="Cost a year (AED)">' +
      '<input class="ctl" id="iaExp" type="date" title="Expiry date">' +
      '<button type="button" class="chipbtn solid" data-insadd="1">' + I.plus + 'Add</button></div>' +
      '<div class="sp-top"><span class="hint">Expiry date and the yearly cost. Renewing keeps last year’s cost.</span><span><button type="button" class="chipbtn" data-inspaste="1">Paste a list</button> <button type="button" class="chipbtn" data-inscopy="1">' + I.copy + 'Copy for Excel</button></span></div>' +
      '<div class="pcards sp-pcards">' +
      '<div class="pcard"><small>Covered</small><b>' + live.length + ' ' + (live.length === 1 ? 'person' : 'people') + '</b><em>' + (gone.length ? gone.length + ' removed' : '&nbsp;') + '</em></div>' +
      '<div class="pcard"><small>Cost a year</small><b>' + esc(insMoney(yearly)) + '</b><em>everyone covered now</em></div>' +
      '<div class="pcard"><small>To renew</small><b>' + due.length + '</b><em>' + (bad.length ? bad.length + ' expired · ' : '') + 'next ' + INS_DAYS + ' days</em></div></div>';
    const sec = (title, xs) => xs.length ? '<div class="sp-day"><div class="sp-dayhead"><span>' + title + ' (' + xs.length + ')</span><span>' + esc(insMoney(xs.reduce((a, t) => a + (Number(t.cost) || 0), 0))) + '</span></div>' + xs.map(insRow).join('') + '</div>' : '';
    h += sec('Expired', bad) + sec('Expiring in the next ' + INS_DAYS + ' days', soon) + sec('Covered', ok);
    if (years.length) h += '<div class="sp-day"><div class="sp-dayhead"><span>Cost by year (the year each policy started) · click a year</span></div><div class="ins-years">' + years.map(([y, v]) => {
      const open = ui.insYear === y;
      return '<button type="button" class="ins-yr' + (open ? ' on' : '') + '" data-insyear="' + y + '" aria-expanded="' + open + '">' + I.chev + '<span>' + y + '</span><small>' + v.n + ' ' + (v.n === 1 ? 'policy' : 'policies') + '</small><b>' + esc(insMoney(v.cost)) + '</b></button>' +
        (open ? '<div class="ins-yrlist">' + v.rows.sort((a, b) => b.p.cost - a.p.cost).map(r => '<button type="button" data-insedit="' + esc(r.t.id) + '"><span>' + esc(r.t.title) + (r.t.left ? ' <em>(removed)</em>' : '') + '</span><small>' + esc(insDate(r.p.from)) + ' to ' + esc(insDate(r.p.exp)) + '</small>' + (insChg(r.pct) || '<span class="ins-chg"></span>') + '<b>' + esc(insMoney(r.p.cost)) + '</b></button>').join('') + '</div>' : '');
    }).join('') + '</div></div>';
    if (gone.length) { const shown = ui.showDone.insgone === true; h += '<div class="section"><div class="section-head"><button type="button" data-done-toggle="insgone" aria-expanded="' + shown + '">' + I.chev + 'Removed <span class="n">' + gone.length + '</span></button></div>' + (shown ? gone.map(insRow).join('') : '') + '</div>'; }
    if (!insItems().length) h += empty('No one here yet', 'Add each person with their expiry date and yearly cost, or paste your list from Excel.');
    return { title: 'Insurance', sub: 'Staff health insurance', actions: '', html: h };
  }
  function insAdd() {
    const name = $('#iaName').value.trim(), cost = Number($('#iaCost').value), exp = $('#iaExp').value;
    if (!name) { $('#iaName').focus(); toast('Enter a name'); return; }
    snapshot(); newTask({ type: 'ins', title: name, cost: cost > 0 ? cost : 0, exp: exp || '', hist: [] });
    save(); render(); toast('Added ' + name, true); setTimeout(() => { const a = $('#iaName'); if (a) a.focus(); }, 30);
  }
  function openInsEdit(id, renew) {
    const t = taskById(id); if (!t) return;
    const el = $('#sheet'), nextExp = t.exp ? insYear(t.exp, 1) : insYear(todayISO(), 1);
    const per = insPeriods(t), paid = per.reduce((a, p) => a + p.cost, 0);
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="insTitle"><div class="sheet-head"><h2 id="insTitle">' + (renew ? 'Renew ' + esc(t.title) : esc(t.title)) + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">' +
      (renew ? '<p class="hint">Now covered to ' + esc(insDate(t.exp)) + (t.cost ? ' at ' + esc(insMoney(t.cost)) : '') + '. That year is kept in the history.</p>' +
        '<div class="field"><label for="inExp">New expiry date</label><input class="ctl" id="inExp" type="date" value="' + esc(nextExp) + '"></div>' +
        '<div class="field"><label for="inCost">Cost for the new year (AED)</label><input class="ctl" id="inCost" type="number" inputmode="decimal" step="0.01" min="0" value="' + esc(t.cost || '') + '"></div>' +
        '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="inRenewSave">Renew</button></div>'
      : '<div class="field"><label for="inName">Name</label><input class="ctl" id="inName" value="' + esc(t.title) + '"></div>' +
        '<div class="field"><label for="inExp">Expiry date</label><input class="ctl" id="inExp" type="date" value="' + esc(t.exp || '') + '"></div>' +
        '<div class="field"><label for="inCost">Cost a year (AED)</label><input class="ctl" id="inCost" type="number" inputmode="decimal" step="0.01" min="0" value="' + esc(t.cost || '') + '"></div>' +
        '<div class="field"><label for="inNote">Note</label><input class="ctl" id="inNote" value="' + esc(t.note || '') + '" placeholder="Policy number, insurer…"></div>' +
        (per.length ? '<div class="field"><label>Cost by year</label><div class="ins-hist">' + per.map((p, i) => '<div><span>' + esc(insDate(p.from)) + ' to ' + esc(insDate(p.exp)) + (p.now ? ' <em>(now)</em>' : '') + '</span>' + (per[i + 1] ? insChg(insPct(p.cost, per[i + 1].cost)) : '') + '<b>' + esc(insMoney(p.cost)) + '</b></div>').join('') +
          (per.length > 1 ? '<div class="ins-histtot"><span>Total, ' + per.length + ' years</span><b>' + esc(insMoney(paid)) + '</b></div>' : '') + '</div>' +
          '<button type="button" class="linkbtn" id="inAddYear">Add an earlier year</button><div id="inYearRow" hidden class="ins-yearrow"><input class="ctl" id="inYExp" type="date" title="That year’s expiry date"><input class="ctl" id="inYCost" type="number" inputmode="decimal" step="0.01" min="0" placeholder="Cost (AED)"><button type="button" class="chipbtn" id="inYSave">Add</button></div></div>' : '') +
        '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="inSave">Save</button>' +
        (t.left ? '<button type="button" class="chipbtn" id="inBack">Put back</button><button type="button" class="chipbtn danger" id="inDel">Delete for good</button>'
          : '<button type="button" class="chipbtn" id="inRenew">Renew</button><button type="button" class="chipbtn danger" id="inLeft" title="They’re no longer covered. Kept under Removed, so past costs still count.">Remove</button>') + '</div>') +
      '</div></div>';
    el.hidden = false; setTimeout(() => { const f = $(renew ? '#inCost' : '#inExp'); if (f) f.focus(); }, 30);
    const done = msg => { closeSheet(); save(); render(); toast(msg, true); };
    if (renew) { $('#inRenewSave').onclick = () => {
      const exp = $('#inExp').value; if (!exp) { $('#inExp').focus(); toast('Pick the new expiry date'); return; }
      snapshot(); if (t.exp) t.hist = (t.hist || []).concat({ exp: t.exp, cost: Number(t.cost) || 0 });
      t.exp = exp; t.cost = Number($('#inCost').value) || 0; done('Renewed ' + t.title + ' to ' + insDate(exp));
    }; return; }
    if ($('#inAddYear')) {
      $('#inAddYear').onclick = () => { $('#inYearRow').hidden = false; $('#inYExp').value = per.length ? insYear(per[per.length - 1].exp, -1) : ''; $('#inYCost').focus(); };
      $('#inYSave').onclick = () => {
        const exp = $('#inYExp').value, cost = Number($('#inYCost').value); if (!exp || !(cost > 0)) { toast('Enter that year’s expiry date and cost'); return; }
        if (t.exp && exp >= t.exp) { toast('Pick a date before the current expiry'); return; }
        snapshot(); t.hist = (t.hist || []).filter(p => p.exp !== exp).concat({ exp, cost }); save(); render(); openInsEdit(id); toast('Added the year to ' + insDate(exp));
      };
    }
    $('#inSave').onclick = () => { snapshot(); t.title = $('#inName').value.trim() || t.title; t.exp = $('#inExp').value || ''; t.cost = Number($('#inCost').value) || 0; t.note = $('#inNote').value.trim(); done('Saved'); };
    if (t.left) {
      $('#inBack').onclick = () => { snapshot(); delete t.left; done(t.title + ' is back'); };
      $('#inDel').onclick = () => { snapshot(); S.tasks = S.tasks.filter(o => o !== t); done('Deleted ' + t.title); };
    } else {
      $('#inRenew').onclick = () => openInsEdit(id, true);
      $('#inLeft').onclick = () => { snapshot(); t.left = todayISO(); done('Removed ' + t.title + ' (kept under Removed)'); };
    }
  }
  // Paste rows from Excel or Google Sheets: name, expiry, cost, in any order on the line. Dates like 02/24/27 are month/day/year.
  function insParse(text) {
    const out = [];
    text.split(/\r?\n/).forEach(line => {
      const cells = line.split(/\t|\s{2,}|,(?=\s*\S)(?![\d]{3}\b)/).map(c => c.trim()).filter(Boolean); if (!cells.length) return;
      let name = '', exp = '', cost = 0;
      cells.forEach(c => {
        let m;
        if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/.exec(c))) { const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]); exp = y + '-' + String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0'); }
        else if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c))) exp = c;
        else if (/^(AED\s*)?[\d,]+(\.\d+)?$/i.test(c)) cost = Number(c.replace(/[^\d.]/g, ''));
        else if (!name && /[a-z]/i.test(c)) name = c;
      });
      if (name && !/^name$/i.test(name)) out.push({ name, exp, cost });
    });
    return out;
  }
  function openInsPaste() {
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="ipTitle"><div class="sheet-head"><h2 id="ipTitle">Paste a list</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">' +
      '<p class="hint">Copy the rows in Excel (name, expiry date, yearly cost) and paste them here. Dates like 02/24/27 are read as month/day/year. A name that’s already here is updated.</p>' +
      '<textarea class="ctl" id="ipText" rows="10" placeholder="Sadique Shaikh&#9;02/01/27&#9;7626.22"></textarea><div id="ipPrev" class="hint"></div>' +
      '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="ipGo" disabled>Add</button></div></div></div>';
    el.hidden = false; setTimeout(() => $('#ipText').focus(), 30);
    const prev = () => { const r = insParse($('#ipText').value), have = new Set(insItems().map(t => t.title.toLowerCase())), upd = r.filter(x => have.has(x.name.toLowerCase())).length; $('#ipGo').disabled = !r.length; $('#ipPrev').textContent = r.length ? r.length + ' ' + (r.length === 1 ? 'person' : 'people') + (upd ? ' (' + upd + ' already here, will be updated)' : '') + (r.some(x => !x.exp) ? ' · ' + r.filter(x => !x.exp).length + ' without a date' : '') : ''; };
    $('#ipText').oninput = prev;
    $('#ipGo').onclick = () => {
      const r = insParse($('#ipText').value); if (!r.length) return;
      snapshot();
      r.forEach(x => { const t = insItems().find(o => o.title.toLowerCase() === x.name.toLowerCase()); if (t) { if (x.exp) t.exp = x.exp; if (x.cost) t.cost = x.cost; delete t.left; } else newTask({ type: 'ins', title: x.name, exp: x.exp, cost: x.cost, hist: [] }); });
      closeSheet(); save(); render(); toast('Added ' + r.length + ' ' + (r.length === 1 ? 'person' : 'people'), true);
    };
  }
  /* ---------- Investments (personal; original site only, api/_cfg.js features 'invest') ----------
     Tally never signs in to Schwab. You export the Positions page as a CSV and import it here (TallyInvest.parseSchwab);
     re-importing the same account replaces its holdings. Live prices come from /api/stocks (public quotes by ticker, about 15 minutes delayed).
     One item type:'invacct' per account: { title, key (the account name in Schwab's file), asOf, positions [{sym, desc, qty, cost, price, value, type}], cash, hist [{d, total, cost}] }. */
  const IV = window.TallyInvest;
  const ivAccts = () => S.tasks.filter(t => t.type === 'invacct').sort((a, b) => a.createdAt - b.createdAt);
  function ivCur() { const xs = ivAccts(); return xs.find(t => t.id === ui.ivAcct) || xs[0] || null; }
  const ivMoney = (x, sign) => x == null || !isFinite(x) ? '–' : (sign && x > 0.005 ? '+' : x < -0.005 ? '−' : '') + '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ivPct = x => x == null || !isFinite(x) ? '' : (x > 0.005 ? '+' : x < -0.005 ? '−' : '') + Math.abs(x).toFixed(2) + '%';
  const ivCls = x => x == null ? '' : x > 0.005 ? ' iv-up' : x < -0.005 ? ' iv-down' : '';
  const ivQty = q => Number(q).toLocaleString('en-US', { maximumFractionDigits: 4 });
  const ivDay = d => { if (!d) return ''; const t = new Date(d + 'T12:00:00'); return t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: t.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
  // Live prices for every holding in every account, 12 tickers per request (what /api/stocks takes). Kept for 2 minutes.
  async function ivPrices(force) {
    const iv = ui.iv || (ui.iv = { quotes: {}, at: 0 });
    if (iv.loading || (!force && Date.now() - iv.at < 120000)) return;
    const syms = [...new Set(ivAccts().flatMap(a => (a.positions || []).map(p => p.sym)))].filter(s => /^[A-Z0-9.^=-]{1,12}$/.test(s));
    if (!syms.length) return;
    iv.loading = true; if (force && ui.view === 'invest') renderMain();
    let got = 0;
    for (let i = 0; i < syms.length; i += 12) {
      try {
        const r = await fetch('/api/stocks?s=' + encodeURIComponent(syms.slice(i, i + 12).join(',')), { cache: 'no-store' });
        const j = r.ok ? await r.json() : null;
        if (j && j.quotes) { Object.assign(iv.quotes, j.quotes); got += Object.keys(j.quotes).length; }
      } catch (e) { }
    }
    iv.loading = false; iv.at = Date.now(); iv.err = !got;
    if (got) ivRecord();
    if (ui.view === 'invest') renderMain();
  }
  function renderInvest() {
    const accts = ivAccts(), a = ivCur(), iv = ui.iv || { quotes: {} };
    let h = '<div class="sp-top"><span class="iv-tabs">' + (accts.length > 1 ? accts.map(x => '<button type="button" class="chipbtn' + (a && x.id === a.id ? ' solid' : '') + '" data-ivacct="' + esc(x.id) + '">' + esc(x.title) + '</button>').join('') : '') + '</span>' +
      '<span class="sp-topbtns"><button type="button" class="chipbtn" data-ivimport="1" title="Read the Positions export from Schwab (CSV)">Import Schwab positions</button>' +
      (a ? '<button type="button" class="chipbtn" data-ivrefresh="1"' + (iv.loading ? ' disabled' : '') + '>' + I.restore + (iv.loading ? 'Getting prices…' : 'Refresh prices') + '</button><button type="button" class="chipbtn" data-ivacctedit="1">' + I.edit + 'Account</button>' : '') + '</span></div>';
    if (!a) {
      h += empty('No investments yet', 'In Schwab, open Accounts → Positions and click Export to download a CSV. Then click Import Schwab positions above. Tally reads the file; it never signs in to Schwab.');
      h += '<div class="row-btns" style="justify-content:center"><button type="button" class="chipbtn" data-ivnew="1">' + I.plus + 'Or type holdings in by hand</button></div>';
      return { title: 'Investments', sub: '', actions: '', html: h };
    }
    const v = IV.value(a.positions || [], iv.quotes, a.cash || 0);
    const state = (v.rows.map(r => iv.quotes[r.sym]).find(Boolean) || {}).state;
    h += '<div class="pcards sp-pcards">' +
      '<div class="pcard"><small>Value</small><b>' + esc(ivMoney(v.total)) + '</b><em>' + (v.cash ? esc(ivMoney(v.cash)) + ' cash · ' : '') + (v.allLive ? 'live prices' : v.live ? 'some prices from the file' : 'prices from the file') + '</em></div>' +
      '<div class="pcard"><small>Unrealized gain/loss</small><b class="' + ivCls(v.gain).trim() + '">' + esc(ivMoney(v.gain, true)) + '</b><em class="' + ivCls(v.gain).trim() + '">' + esc(ivPct(v.gainPct)) + (v.cost ? ' on ' + esc(ivMoney(v.cost)) + ' cost' : '') + '</em></div>' +
      '<div class="pcard"><small>Today</small><b class="' + ivCls(v.day).trim() + '">' + (v.day == null ? '–' : esc(ivMoney(v.day, true))) + '</b><em class="' + ivCls(v.day).trim() + '">' + (v.day == null ? (iv.loading ? 'getting prices…' : iv.err ? 'couldn’t get prices' : '&nbsp;') : esc(ivPct(v.dayPct))) + '</em></div></div>';
    const ivq = modQ('invest'), rows = v.rows.filter(r => !ivq || (r.sym + ' ' + (r.desc || '')).toLowerCase().includes(ivq)).sort((x, y) => (y.val || 0) - (x.val || 0));
    h += ivChartsHtml(a, v, rows);
    h += '<div class="sp-day"><div class="sp-dayhead"><span>Holdings (' + rows.length + ')</span><span>Value · gain/loss</span></div>' +
      rows.map(r => '<button type="button" class="sp-row iv-row" data-ivedit="' + esc(r.sym) + '"><span class="iv-sym">' + esc(r.sym) + '</span><span class="sp-what"><b>' + esc(r.desc || r.sym) + '</b><small>' + esc(ivQty(r.qty)) + ' share' + (r.qty === 1 ? '' : 's') + (r.price != null ? ' × ' + esc(ivMoney(r.price)) : '') + (r.weight != null ? ' · ' + r.weight.toFixed(1) + '%' : '') +
        (r.day != null ? ' · <span class="' + ivCls(r.day).trim() + '">today ' + esc(ivMoney(r.day, true)) + '</span>' : r.price == null ? ' · no price yet' : r.stale && iv.at ? ' · price from the file' : '') + '</small></span>' +
        '<span class="sp-amt iv-amt">' + esc(ivMoney(r.val)) + '<small class="' + ivCls(r.gain).trim() + '">' + (r.gain == null ? (r.val == null ? '' : 'no cost basis') : esc(ivMoney(r.gain, true)) + ' (' + esc(ivPct(r.gainPct)) + ')') + '</small></span></button>').join('') +
      (v.cash ? '<div class="sp-row iv-row iv-cash"><span class="iv-sym">$</span><span class="sp-what"><b>Cash</b><small>Cash & money market</small></span><span class="sp-amt iv-amt">' + esc(ivMoney(v.cash)) + '</span></div>' : '') + '</div>';
    h += '<div class="sp-addrow iv-addrow"><input class="ctl" id="ivSym" placeholder="Ticker" autocomplete="off" autocapitalize="characters"><input class="ctl" id="ivQty" type="number" inputmode="decimal" step="any" min="0" placeholder="Shares"><input class="ctl" id="ivCost" type="number" inputmode="decimal" step="0.01" min="0" placeholder="Cost basis, total ($)"><button type="button" class="chipbtn solid" data-ivadd="1">' + I.plus + 'Add</button></div>';
    h += '<p class="hint iv-foot">' + (a.asOf ? 'Shares and cost basis from Schwab, ' + esc(ivDay(a.asOf)) + '. ' : '') + 'After you buy or sell, export Positions again and import it; it replaces this account’s holdings. ' +
      'Prices are public quotes, about 15 minutes behind' + (state ? ' (' + esc(state) + ')' : '') + '. Gain/loss doesn’t include dividends you took as cash.</p>';
    if (!iv.at && !iv.loading) setTimeout(() => ivPrices(), 0);
    return { title: 'Investments', sub: a.title, actions: '', html: h };
  }

  /* ---- Charts: value over time, allocation, gain/loss by holding ----
     Value over time = today's shares × each day's closing price (+ today's cash), from /api/stocks?h=<range>.
     Tally also records the real value once a day while prices load (a.hist, synced), shown as dots: real history that builds up. */
  const IV_RANGES = [['1mo', '1M'], ['3mo', '3M'], ['6mo', '6M'], ['ytd', 'YTD'], ['1y', '1Y'], ['5y', '5Y']];
  function ivRecord() { // today's value for each account whose prices are all live; at most one write an hour
    const T = todayISO(); let ch = false;
    ivAccts().forEach(a => {
      if (!(a.positions || []).length) return;
      const v = IV.value(a.positions, (ui.iv || {}).quotes, a.cash || 0); if (!v.allLive) return;
      const hist = (a.hist || []).slice(), i = hist.findIndex(x => x.d === T), row = { d: T, total: Math.round(v.total * 100) / 100, cost: Math.round(v.cost * 100) / 100, cash: a.cash || 0 };
      if (i >= 0 && (Math.abs(hist[i].total - row.total) < 1 || Date.now() - (a.histAt || 0) < 3600000)) return;
      if (i >= 0) hist[i] = row; else hist.push(row);
      a.hist = hist.sort((x, y) => x.d.localeCompare(y.d)).slice(-2000); a.histAt = Date.now(); ch = true;
    });
    if (ch) save();
  }
  async function ivLoadHist(range) {
    const iv = ui.iv || (ui.iv = { quotes: {}, at: 0 }); iv.hist = iv.hist || {};
    const a = ivCur(); if (!a) return;
    const syms = (a.positions || []).map(p => p.sym).filter(x => /^[A-Z0-9.^=-]{1,12}$/.test(x)), key = range + ':' + syms.slice().sort().join(',');
    if (!syms.length || iv.hist[key]) return;
    iv.hist[key] = { loading: true };
    const out = {};
    for (let i = 0; i < syms.length; i += 12) {
      try { const r = await fetch('/api/stocks?h=' + range + '&s=' + encodeURIComponent(syms.slice(i, i + 12).join(',')), { cache: 'no-store' }); const j = r.ok ? await r.json() : null; if (j && j.hist) Object.assign(out, j.hist); } catch (e) { }
    }
    iv.hist[key] = { data: out, err: !Object.keys(out).length };
    if (ui.view === 'invest') ivDraw();
  }
  function ivChartsHtml(a, v, rows) {
    const range = ui.ivRange || '1y';
    let h = '<div class="iv-card"><div class="iv-chead"><b>Value over time</b><span class="iv-ranges" role="group" aria-label="Time range">' + IV_RANGES.map(([k, l]) => '<button type="button" class="iv-rng" data-ivrange="' + k + '" aria-pressed="' + (k === range) + '">' + l + '</button>').join('') + '</span></div>' +
      '<div id="ivChart" class="iv-chart" aria-label="Value over time"></div>' +
      '<p class="iv-cap">The line is what today’s shares were worth each day. Shares you bought or sold along the way aren’t in it. Dots are values Tally recorded on days you opened this page.</p></div>';
    const held = rows.filter(r => (r.val || 0) > 0), total = v.total || 1;
    // Allocation: one 100% bar, holdings biggest first in the fixed color order; past 7, the rest fold into Other
    let parts = held.slice(0, held.length > 8 ? 7 : 8).map((r, i) => ({ name: r.sym, val: r.val, c: i + 1 }));
    if (held.length > 8) parts.push({ name: 'Other', val: held.slice(7).reduce((x, r) => x + r.val, 0), c: 0 });
    if (v.cash > 0.005) parts.push({ name: 'Cash', val: v.cash, c: 0, cash: true });
    const pct = x => x / total * 100;
    h += '<div class="iv-two"><div class="iv-card"><div class="iv-chead"><b>Allocation</b></div><div class="iv-alloc">' +
      parts.map(p => '<span class="iv-seg" style="flex-basis:' + pct(p.val).toFixed(3) + '%;background:' + (p.c ? 'var(--iv-c' + p.c + ')' : 'var(--iv-other)') + '" title="' + esc(p.name + ': ' + ivMoney(p.val) + ' (' + pct(p.val).toFixed(1) + '%)') + '"></span>').join('') + '</div>' +
      '<div class="iv-legend">' + parts.map(p => '<div class="iv-leg"><i style="background:' + (p.c ? 'var(--iv-c' + p.c + ')' : 'var(--iv-other)') + '"></i><span>' + esc(p.name) + '</span><b>' + pct(p.val).toFixed(1) + '%</b><em>' + esc(ivMoney(p.val)) + '</em></div>').join('') + '</div></div>';
    // Gain/loss by holding: bars from a zero line, gains right (blue), losses left (red), each labeled with its sign
    const gl = rows.filter(r => r.gain != null).sort((x, y) => y.gain - x.gain), mx = Math.max(1, ...gl.map(r => Math.abs(r.gain)));
    h += '<div class="iv-card"><div class="iv-chead"><b>Gain/loss by holding</b><span class="iv-sub">unrealized</span></div>' + (gl.length ? '<div class="iv-gl">' + gl.map(r => {
      const w = Math.abs(r.gain) / mx * 50, up = r.gain >= 0;
      return '<div class="iv-glrow" title="' + esc(r.sym + ': ' + ivMoney(r.gain, true) + ' (' + ivPct(r.gainPct) + ') on ' + ivMoney(r.cost) + ' cost') + '"><span class="iv-glsym">' + esc(r.sym) + '</span><span class="iv-gltrack"><span class="iv-glbar ' + (up ? 'up' : 'down') + '" style="' + (up ? 'left:50%' : 'right:50%') + ';width:' + w.toFixed(2) + '%"></span></span><span class="iv-glval">' + esc(ivMoney(r.gain, true)) + '<small>' + esc(ivPct(r.gainPct)) + '</small></span></div>';
    }).join('') + '</div>' : '<p class="hint">Add cost basis to see gain/loss.</p>') + '</div></div>';
    return h;
  }
  // Draws the value chart at the box's real width (so the text stays readable on a phone), with a crosshair and tooltip
  function ivDraw() {
    const box = $('#ivChart'), a = ivCur(); if (!box || !a) return;
    const range = ui.ivRange || '1y', iv = ui.iv || {}, syms = (a.positions || []).map(p => p.sym).sort().join(','), got = (iv.hist || {})[range + ':' + syms];
    if (!got) { box.innerHTML = '<div class="iv-cmsg">Getting prices…</div>'; ivLoadHist(range); return; }
    if (got.loading) { box.innerHTML = '<div class="iv-cmsg">Getting prices…</div>'; return; }
    if (got.err) { box.innerHTML = '<div class="iv-cmsg">Couldn’t get past prices. <button type="button" class="linkbtn" data-ivhretry="1">Try again</button></div>'; return; }
    const { points, missing } = IV.series(a.positions, a.cash || 0, got.data);
    if (points.length < 2) { box.innerHTML = '<div class="iv-cmsg">Not enough price history for this range.</div>'; return; }
    // Today's live value as the last point, so the line ends where the cards are
    const v = IV.value(a.positions.filter(p => !missing.includes(p.sym)), iv.quotes, a.cash || 0), T = todayISO();
    if (v.allLive) { if (points[points.length - 1].d === T) points[points.length - 1].v = v.total; else points.push({ d: T, v: v.total }); }
    const first = points[0].d, rec = (a.hist || []).filter(x => x.d >= first && x.d <= T && !missing.length);
    const cost = missing.length ? null : v.cost + (a.cash || 0);
    const W = Math.max(280, box.clientWidth), H = W < 500 ? 200 : 240, padL = 8, padR = W < 500 ? 8 : 12, padT = 14, padB = 26;
    const vals = points.map(p => p.v).concat(rec.map(x => x.total), cost != null ? [cost] : []);
    const k = IV.ticks(Math.min(...vals), Math.max(...vals), 4), lo = k.lo, hi = k.hi;
    const fmtAx = x => '$' + (hi >= 1e6 ? (x / 1e6).toFixed(x % 1e6 ? 1 : 0) + 'M' : hi >= 1e4 ? Math.round(x / 1000) + 'k' : x.toLocaleString('en-US'));
    const axW = Math.max(...k.ticks.map(t => fmtAx(t).length)) * 7 + 6, x0 = padL + axW, x1 = W - padR, y0 = padT, y1 = H - padB;
    const t0 = Date.parse(first), tN = Date.parse(points[points.length - 1].d), X = d => x0 + (tN > t0 ? (Date.parse(d) - t0) / (tN - t0) : 0) * (x1 - x0), Y = val => y1 - (val - lo) / (hi - lo) * (y1 - y0);
    const path = points.map((p, i) => (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
    // x labels on real boundaries (each year, month or Monday), thinned to fit; tick marks show exactly where each starts
    const xl = IV.xTicks(first, points[points.length - 1].d, x1 - x0);
    let svg = '<svg style="width:' + W + 'px;height:' + H + 'px" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Value from ' + esc(ivDay(first)) + ' to today">';
    k.ticks.forEach(t => { const y = Y(t).toFixed(1); svg += '<line class="iv-grid" x1="' + x0 + '" x2="' + x1 + '" y1="' + y + '" y2="' + y + '"/><text class="iv-ax" x="' + (x0 - 6) + '" y="' + y + '" text-anchor="end" dominant-baseline="middle">' + fmtAx(t) + '</text>'; });
    xl.forEach(p => { const x = X(p.d); svg += '<line class="iv-grid" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + y1 + '" y2="' + (y1 + 4) + '"/><text class="iv-ax" x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (x - x0 < 24 ? 'start' : x1 - x < 24 ? 'end' : 'middle') + '">' + esc(p.label) + '</text>'; });
    svg += '<path class="iv-line" d="' + path + '"/>';
    if (cost != null && cost >= lo && cost <= hi) svg += '<line class="iv-cost" x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(cost).toFixed(1) + '" y2="' + Y(cost).toFixed(1) + '"/><text class="iv-costlbl" x="' + (x0 + 4) + '" y="' + (Y(cost) - 5).toFixed(1) + '">What you paid ' + esc(ivMoney(cost)) + '</text>';
    rec.forEach(x => { svg += '<circle class="iv-dot" cx="' + X(x.d).toFixed(1) + '" cy="' + Y(x.total).toFixed(1) + '" r="4"/>'; });
    svg += '<line class="iv-xh" id="ivXh" x1="0" x2="0" y1="' + y0 + '" y2="' + y1 + '" visibility="hidden"/><circle class="iv-xdot" id="ivXd" r="4" visibility="hidden"/>';
    svg += '<rect x="' + x0 + '" y="0" width="' + (x1 - x0) + '" height="' + H + '" fill="transparent" id="ivHit"/></svg>';
    const chg = points[points.length - 1].v - points[0].v, chgPct = points[0].v ? chg / points[0].v * 100 : null;
    box.innerHTML = '<div class="iv-csum"><span class="' + ivCls(chg).trim() + '">' + esc(ivMoney(chg, true)) + ' (' + esc(ivPct(chgPct)) + ')</span> since ' + esc(ivDay(first)) + (missing.length ? ' · leaves out ' + esc(missing.join(', ')) + ' (no price history)' : '') + '</div>' + svg + '<div class="iv-tip" id="ivTip" hidden></div>';
    const hit = $('#ivHit'), tip = $('#ivTip'), xh = $('#ivXh'), xd = $('#ivXd');
    const show = e => {
      const r = hit.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * (x1 - x0) + x0;
      let best = 0, bd = 1e9; points.forEach((p, i) => { const dd = Math.abs(X(p.d) - px); if (dd < bd) { bd = dd; best = i; } });
      const p = points[best], cx = X(p.d), cy = Y(p.v), r2 = rec.find(x => x.d === p.d);
      xh.setAttribute('x1', cx); xh.setAttribute('x2', cx); xh.setAttribute('visibility', 'visible'); xd.setAttribute('cx', cx); xd.setAttribute('cy', cy); xd.setAttribute('visibility', 'visible');
      tip.innerHTML = '<b>' + esc(new Date(p.d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })) + '</b><span>Value <b>' + esc(ivMoney(p.v)) + '</b></span>' + (cost != null ? '<span>Gain/loss <b>' + esc(ivMoney(p.v - cost, true)) + '</b></span>' : '') + (r2 ? '<span>Recorded <b>' + esc(ivMoney(r2.total)) + '</b></span>' : '');
      tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.min(Math.max(0, cx - tw / 2), W - tw) + 'px'; tip.style.top = Math.max(0, cy - tip.offsetHeight - 14 + 22) + 'px';
    };
    const hide = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); xd.setAttribute('visibility', 'hidden'); };
    hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show); hit.addEventListener('pointerleave', hide);
  }
  function ivEnsure() { return ivCur() || newTask({ type: 'invacct', title: 'Schwab', key: '', positions: [], cash: 0, hist: [] }); }
  function ivAdd() {
    const sym = ($('#ivSym').value || '').trim().toUpperCase(), qty = Number($('#ivQty').value), cost = $('#ivCost').value === '' ? null : Number($('#ivCost').value);
    if (!/^[A-Z0-9.^=-]{1,12}$/.test(sym)) { toast('Type a ticker, like VOO'); $('#ivSym').focus(); return; }
    if (!(qty > 0)) { toast('How many shares?'); $('#ivQty').focus(); return; }
    snapshot(); const a = ivEnsure(); a.positions = (a.positions || []).slice();
    const p = a.positions.find(x => x.sym === sym);
    if (p) { p.qty += qty; p.cost = p.cost != null || cost != null ? (p.cost || 0) + (cost || 0) : null; p.price = null; p.value = null; }
    else a.positions.push({ sym, desc: '', qty, cost, price: null, value: null, type: '' });
    a.updatedAt = Date.now(); ui.ivAcct = a.id; save(); renderMain(); ivPrices(true); toast((p ? 'Added to ' : 'Added ') + sym, true);
  }
  function openIvEdit(sym) {
    const a = ivCur(); if (!a) return; const p = (a.positions || []).find(x => x.sym === sym); if (!p) return;
    const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="ivTitle"><div class="sheet-head"><h2 id="ivTitle">' + esc(sym) + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">' +
      (p.desc ? '<p class="hint" style="margin-top:0">' + esc(p.desc) + '</p>' : '') +
      '<div class="field"><label for="ieQty">Shares</label><input class="ctl" id="ieQty" type="number" inputmode="decimal" step="any" min="0" value="' + esc(p.qty) + '"></div>' +
      '<div class="field"><label for="ieCost">Cost basis, total ($)</label><input class="ctl" id="ieCost" type="number" inputmode="decimal" step="0.01" min="0" value="' + esc(p.cost != null ? p.cost : '') + '"><span class="hint">What you paid for all the shares together. Schwab shows it on the Positions page.</span></div>' +
      '<p class="hint"><a href="https://finance.yahoo.com/quote/' + encodeURIComponent(sym) + '" target="_blank" rel="noopener noreferrer">' + esc(sym) + ' on Yahoo Finance</a></p>' +
      '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="ieSave">Save</button><button type="button" class="chipbtn danger" id="ieDel">Remove</button></div></div></div>';
    el.hidden = false; setTimeout(() => $('#ieQty').focus(), 30);
    $('#ieSave').onclick = () => {
      const qty = Number($('#ieQty').value), cost = $('#ieCost').value === '' ? null : Number($('#ieCost').value);
      if (!(qty > 0)) { toast('Shares must be more than 0'); return; }
      snapshot(); a.positions = a.positions.map(x => x.sym === sym ? Object.assign({}, x, { qty, cost, value: x.qty === qty ? x.value : null }) : x); a.updatedAt = Date.now();
      closeSheet(); save(); renderMain(); toast('Saved ' + sym, true);
    };
    $('#ieDel').onclick = () => { snapshot(); a.positions = a.positions.filter(x => x.sym !== sym); a.updatedAt = Date.now(); closeSheet(); save(); renderMain(); toast('Removed ' + sym, true); };
  }
  function openIvAcct() {
    const a = ivCur(); if (!a) return; const el = $('#sheet');
    el.innerHTML = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="iaTitle"><div class="sheet-head"><h2 id="iaTitle">Account</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">' +
      '<div class="field"><label for="iaNm">Name</label><input class="ctl" id="iaNm" value="' + esc(a.title) + '"></div>' +
      (a.key ? '<p class="hint">Imports from Schwab’s “' + esc(a.key) + '” update this account.</p>' : '<p class="hint">Typed in by hand. Importing a Schwab file adds it as its own account.</p>') +
      '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="iaSave">Save</button><button type="button" class="chipbtn" id="iaNew">' + I.plus + 'New account</button><button type="button" class="chipbtn danger" id="iaDel">Delete account</button></div></div></div>';
    el.hidden = false;
    $('#iaSave').onclick = () => { const n = $('#iaNm').value.trim(); if (!n) return; a.title = n; a.updatedAt = Date.now(); closeSheet(); save(); render(); };
    $('#iaNew').onclick = () => { const n = prompt('Name for the new account (for example, my son’s custodial account):'); if (!n || !n.trim()) return; const x = newTask({ type: 'invacct', title: n.trim(), key: '', positions: [], cash: 0, hist: [] }); ui.ivAcct = x.id; closeSheet(); save(); render(); };
    $('#iaDel').onclick = () => { if (!confirm('Delete ' + a.title + ' and its ' + (a.positions || []).length + ' holdings from Tally? Nothing changes at Schwab.')) return; snapshot(); S.tasks = S.tasks.filter(t => t !== a); ui.ivAcct = null; closeSheet(); save(); render(); toast('Deleted ' + a.title, true); };
  }
  // What a re-import changes for one account: new, sold, and share changes
  function ivDiff(old, neu) {
    const o = new Map((old || []).map(p => [p.sym, p])), n = new Map(neu.map(p => [p.sym, p])), out = [];
    neu.forEach(p => { const q = o.get(p.sym); if (!q) out.push('new ' + p.sym); else if (Math.abs(q.qty - p.qty) > 1e-9) out.push(p.sym + ' ' + ivQty(q.qty) + ' → ' + ivQty(p.qty) + ' shares'); });
    (old || []).forEach(p => { if (!n.has(p.sym)) out.push(p.sym + ' gone'); });
    return out;
  }
  function openIvImport() {
    const el = $('#sheet'); let found = null;
    const head = '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="iiTitle"><div class="sheet-head"><h2 id="iiTitle">Import Schwab positions</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body sp-form">';
    const ask = msg => {
      el.innerHTML = head + '<p class="hint" style="margin-top:0">On schwab.com, open <b>Accounts → Positions</b> and click <b>Export</b> (top right) to download a CSV. Choose the file here, drop it on this box, or open it in Notepad and paste it all.</p>' +
        '<div class="field"><input type="file" id="iiFile" accept=".csv,text/csv,text/plain"></div>' +
        '<textarea class="ctl" id="iiText" rows="8" placeholder="&quot;Positions for account …&quot;" style="font:12px ui-monospace,Consolas,monospace"></textarea>' +
        (msg ? '<p class="hint" style="color:var(--danger)">' + esc(msg) + '</p>' : '') +
        '<div class="row-btns"><button type="button" class="chipbtn solid" id="iiGo">Check it</button></div></div></div>';
      el.hidden = false;
      const go = text => { found = IV.parseSchwab(text); if (!found) return ask('That doesn’t look like Schwab’s Positions export. It should start with “Positions for account …” and have a Symbol column.'); show(); };
      $('#iiGo').onclick = () => go($('#iiText').value);
      $('#iiFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(go); };
      const ta = $('#iiText');
      ta.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); });
      ta.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); e.stopPropagation(); f.text().then(go); });
      setTimeout(() => ta.focus(), 30);
    };
    const show = () => {
      const have = ivAccts(), plan = found.accounts.map(x => {
        const into = have.find(t => t.key && t.key === x.name) || (have.length === 1 && !have[0].key ? have[0] : null);
        const v = IV.value(x.positions, {}, x.cash);
        return { x, into, v, diff: into ? ivDiff(into.positions, x.positions) : [], older: into && into.asOf && x.asOf && x.asOf < into.asOf };
      });
      el.innerHTML = head + plan.map(p => '<div class="iv-plan"><b>' + esc(p.into ? p.into.title : p.x.name) + '</b><small>' + p.x.positions.length + ' holding' + (p.x.positions.length === 1 ? '' : 's') + ' · ' + esc(ivMoney(p.v.total)) + (p.x.asOf ? ' on ' + esc(ivDay(p.x.asOf)) : '') + ' · gain/loss ' + esc(ivMoney(p.v.gain, true)) + '</small>' +
        '<small>' + (p.into ? (p.diff.length ? 'Updates it: ' + esc(p.diff.join(', ')) : 'Updates it (same shares as before)') : 'New account in Tally') + '</small>' +
        (p.older ? '<small style="color:var(--danger)">This file is older than what’s in Tally (' + esc(ivDay(p.into.asOf)) + ').</small>' : '') + '</div>').join('') +
        '<div class="row-btns" style="margin-top:12px"><button type="button" class="chipbtn solid" id="iiAdd">' + (plan.some(p => p.into) ? 'Update' : 'Add') + '</button><button type="button" class="chipbtn" id="iiBack">Another file</button></div></div></div>';
      $('#iiBack').onclick = () => ask();
      $('#iiAdd').onclick = () => {
        snapshot(); let last = null;
        plan.forEach(p => {
          const a = p.into || newTask({ type: 'invacct', title: p.x.name, key: p.x.name, positions: [], cash: 0, hist: [] });
          a.key = p.x.name; a.positions = p.x.positions; a.cash = p.x.cash; a.asOf = p.x.asOf || todayISO(); a.updatedAt = Date.now();
          const hist = (a.hist || []).filter(x => x.d !== a.asOf).concat([{ d: a.asOf, total: Math.round(p.v.total * 100) / 100, cost: Math.round(p.v.cost * 100) / 100, cash: p.x.cash }]).sort((x, y) => x.d.localeCompare(y.d));
          a.hist = hist.slice(-2000); last = a;
        });
        if (last) ui.ivAcct = last.id;
        closeSheet(); save(); render(); ivPrices(true); toast(plan.some(p => p.into) ? 'Updated from Schwab' : 'Added from Schwab', true);
      };
    };
    ask();
  }
  function bindInvest() {
    const c = $('#content');
    c.addEventListener('click', e => {
      if (ui.view !== 'invest') return;
      const ac = e.target.closest('[data-ivacct]'); if (ac) { ui.ivAcct = ac.dataset.ivacct; renderMain(); return; }
      const ed = e.target.closest('[data-ivedit]'); if (ed) { openIvEdit(ed.dataset.ivedit); return; }
      if (e.target.closest('[data-ivimport]')) { openIvImport(); return; }
      if (e.target.closest('[data-ivrefresh]')) { ivPrices(true); return; }
      const rg = e.target.closest('[data-ivrange]'); if (rg) { ui.ivRange = rg.dataset.ivrange; renderMain(); return; }
      if (e.target.closest('[data-ivhretry]')) { const iv = ui.iv || {}; iv.hist = {}; ivDraw(); return; }
      if (e.target.closest('[data-ivacctedit]')) { openIvAcct(); return; }
      if (e.target.closest('[data-ivadd]')) { ivAdd(); return; }
      if (e.target.closest('[data-ivnew]')) { ivEnsure(); save(); renderMain(); setTimeout(() => { const f = $('#ivSym'); if (f) f.focus(); }, 30); return; }
    });
    c.addEventListener('keydown', e => { if (ui.view === 'invest' && e.key === 'Enter' && e.target.closest('.iv-addrow')) { e.preventDefault(); ivAdd(); } });
    try { let w = 0; new ResizeObserver(() => { const b = $('#ivChart'); if (ui.view === 'invest' && b && Math.abs(b.clientWidth - w) > 4) { w = b.clientWidth; ivDraw(); } }).observe(c); } catch (e) { }
    // Prices again every 5 minutes while the page is open and the window is in front
    setInterval(() => { if (ui.view === 'invest' && !document.hidden) ivPrices(); }, 300000);
  }

  /* ---------- Wishlist (More → Wishlist; personal: original site only, api/_cfg.js features 'wishlist') ----------
     Things you want to buy, from your Amazon wishlist(s) and any store link you add, with price history and alerts.
     Prices are read by the Tally Windows app every hour in a hidden window on your computer (wish_scan → scan.js), because
     stores block servers but not a normal browser on your own connection. Alerts go to Telegram.
     Data lives in Supabase tables wish_links / wish_prices / wish_config (supabase/wish.sql), NOT in the synced items,
     so it only loads when this page opens (or the hourly check runs) and never slows the rest of Tally. Logic: src/wish.js. */
  const WI = window.TallyWish;
  const WI_HOUR = 3600000;
  const wiDev = (() => { try { let d = localStorage.getItem('tally-wish-dev'); if (!d) { d = uid(); localStorage.setItem('tally-wish-dev', d); } return d; } catch (e) { return 'x'; } })();
  const wi = () => ui.wish || (ui.wish = { links: [], hist: new Map(), cfg: {}, loaded: false, loading: false, err: '', open: null, filter: 'all', sort: 'deal', panel: null, running: false, prog: '' });
  const wiAgo = t => { if (!t) return 'never'; const m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); return h < 36 ? h + ' h ago' : Math.round(h / 24) + ' days ago'; };
  const wiDate = t => t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) : '';
  const wiMoney = (v, c) => WI.money(v, c);
  const wiSql = () => toast('The Wishlist needs its tables in Supabase first: SQL Editor → paste supabase/wish.sql from the Tally repo → Run.');

  async function wiPaged(q) { // Supabase returns 1000 rows at a time
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await q().range(from, from + 999);
      if (error) throw error;
      out.push(...data); if (data.length < 1000) break;
    }
    return out;
  }
  async function wiLoad() {
    const w = wi(); if (!sync.client || !sync.user) { w.err = 'Sign in to use the Wishlist.'; return; }
    w.loading = true;
    try {
      const [links, prices, cfg] = await Promise.all([
        wiPaged(() => sync.client.from('wish_links').select('*').order('id')),
        wiPaged(() => sync.client.from('wish_prices').select('link,at,price,in_stock,suspect').order('at')),
        sync.client.from('wish_config').select('data').maybeSingle()
      ]);
      if (cfg.error) throw cfg.error;
      w.links = links.map(l => Object.assign(l, { meta: l.meta || {}, price: l.price == null ? null : +l.price, low: l.low == null ? null : +l.low }));
      w.hist = new Map();
      prices.forEach(p => { const a = w.hist.get(p.link) || []; a.push({ at: Date.parse(p.at), price: p.price == null ? null : +p.price, inStock: p.in_stock, suspect: p.suspect }); w.hist.set(p.link, a); });
      w.cfg = (cfg.data && cfg.data.data) || {};
      w.loaded = true; w.err = '';
    } catch (e) {
      w.err = /relation .*wish_|does not exist|schema cache/i.test(e.message || '') ? 'setup' : 'Couldn’t load the Wishlist: ' + (e.message || e);
    }
    w.loading = false;
  }
  async function wiCfgSave(patch) {
    const w = wi(); w.cfg = Object.assign({}, w.cfg, patch);
    const { error } = await sync.client.from('wish_config').upsert({ user_id: sync.user.id, data: w.cfg, updated_at: new Date().toISOString() });
    if (error) throw error;
  }
  async function wiUpsert(rows) {
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await sync.client.from('wish_links').upsert(rows.slice(i, i + 200).map(r => Object.assign({ user_id: sync.user.id }, r)), { onConflict: 'user_id,id' });
      if (error) throw error;
    }
  }
  async function wiAddPrices(rows) {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sync.client.from('wish_prices').upsert(rows.slice(i, i + 500).map(r => Object.assign({ user_id: sync.user.id }, r)), { onConflict: 'user_id,link,at', ignoreDuplicates: true });
      if (error) throw error;
    }
  }
  const wiRow = l => ({ id: l.id, item: l.item, url: l.url, store: l.store, name: l.name, img: l.img, currency: l.currency, price: l.price, in_stock: l.in_stock, checked_at: l.checked_at, low: l.low, low_at: l.low_at, err: l.err, meta: l.meta || {} });
  async function wiSaveLinks(ls) { await wiUpsert(ls.map(wiRow)); }

  async function wiTelegram(text) {
    const t = wi().cfg.telegram || {};
    if (!t.token || !t.chat) return false;
    // A simple form post: Telegram accepts it from any page; no-cors because we don't need to read the reply
    await fetch('https://api.telegram.org/bot' + encodeURIComponent(t.token).replace(/%3A/gi, ':') + '/sendMessage', { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ chat_id: String(t.chat), text, disable_web_page_preview: 'true' }) });
    return true;
  }

  /* ---- Groups: links that share "item". The link whose id is the item holds the group's target, notes, codes and name. ---- */
  function wiGroups() {
    const w = wi(), by = new Map();
    w.links.forEach(l => { const g = by.get(l.item) || []; g.push(l); by.set(l.item, g); });
    return [...by.entries()].map(([item, ls]) => {
      const head = ls.find(l => l.id === item) || ls[0], m = head.meta || {};
      const live = ls.filter(l => l.price != null && l.in_stock !== false);
      const best = live.slice().sort((a, b) => a.price - b.price)[0] || null;
      const hs = ls.map(l => w.hist.get(l.id) || []);
      const st = ls.map((l, i) => WI.stats(hs[i]));
      const lows = st.map(s => s.low).filter(x => x != null), typ = st.map(s => s.typical).filter(x => x != null);
      const low = lows.length ? Math.min(...lows) : null, typical = typ.length ? Math.min(...typ) : null;
      // A current price far below the usual one (different seller, variant, used) isn't a deal until a person checks it
      const lastRow = best ? (w.hist.get(best.id) || []).slice(-1)[0] : null, odd = !!(lastRow && lastRow.suspect && lastRow.price === best.price);
      const deal = best && typical && !odd ? (typical - best.price) / typical * 100 : 0;
      const high = Math.max(0, ...st.map(s => s.high || 0));
      return { item, links: ls, head, meta: m, name: m.name || head.name || head.url, best, low, typical, deal, odd, atLow: !!(best && !odd && low != null && best.price <= low * 1.005 && high > low * 1.02),
        target: m.target != null ? +m.target : null, hidden: !!m.hidden, off: ls.every(l => (l.meta || {}).off), manual: ls.some(l => (l.meta || {}).src === 'manual'),
        sale: Math.max(0, ...ls.map(l => (l.price != null && (l.meta || {}).disc) || 0)),
        changed: Math.max(0, ...hs.map(h => h.length ? h[h.length - 1].at : 0)), img: (ls.find(l => l.img) || {}).img || null, cur: (best || head).currency || 'AED' };
    });
  }
  const wiFilters = [['all', 'All'], ['deal', 'Deals'], ['low', 'At lowest'], ['target', 'Target reached'], ['na', 'Unavailable'], ['steam', 'Steam'], ['other', 'Other stores'], ['off', 'Off Amazon list'], ['hidden', 'Hidden']];
  function wiFilter(gs, f) {
    const vis = gs.filter(g => f === 'hidden' ? g.hidden : !g.hidden);
    if (f === 'deal') return vis.filter(g => g.deal >= 10 || g.atLow || g.sale);
    if (f === 'low') return vis.filter(g => g.atLow);
    if (f === 'target') return vis.filter(g => g.target != null && g.best && g.best.price <= g.target);
    if (f === 'na') return vis.filter(g => !g.best);
    if (f === 'steam') return vis.filter(g => g.links.some(l => /^steam:/.test(l.id)));
    if (f === 'other') return vis.filter(g => g.links.some(l => !/^(amz|steam):/.test(l.id)));
    if (f === 'off') return vis.filter(g => g.off);
    return vis;
  }
  function wiSort(gs, s) {
    const by = { deal: (a, b) => (!!b.best - !!a.best) || (b.deal - a.deal), name: (a, b) => a.name.localeCompare(b.name), price: (a, b) => (a.best ? a.best.price : 1e12) - (b.best ? b.best.price : 1e12), recent: (a, b) => b.changed - a.changed };
    return gs.slice().sort(by[s] || by.deal);
  }

  function wiSpark(ls, w, h) {
    const hs = ls.map(l => (wi().hist.get(l.id) || []).filter(p => !p.suspect));
    const main = hs.slice().sort((a, b) => b.length - a.length)[0] || [];
    const p = WI.sparkPath(main, w, h, 2);
    if (!p) return '<span class="wi-spark wi-nospark" style="width:' + w + 'px"></span>';
    return '<svg class="wi-spark" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true"><path d="' + p.d + '"/></svg>';
  }
  // The bigger chart in an open item: one stepped line per store, a dashed line at the target, the lowest point marked
  function wiChart(g) {
    const W = 640, H = 150, pad = { l: 8, r: 96, t: 12, b: 20 };
    const series = g.links.map((l, i) => ({ l, i, pts: (wi().hist.get(l.id) || []).filter(p => p.price != null && !p.suspect) })).filter(s => s.pts.length);
    if (!series.length || series.every(s => s.pts.length < 2)) return '<p class="hint">The chart appears once there are a few prices.</p>';
    const all = series.flatMap(s => s.pts), t0 = Math.min(...all.map(p => p.at)), t1 = Math.max(Date.now(), ...all.map(p => p.at));
    let lo = Math.min(...all.map(p => p.price)), hi = Math.max(...all.map(p => p.price));
    if (g.target != null) { lo = Math.min(lo, g.target); hi = Math.max(hi, g.target); }
    if (hi === lo) { hi += 1; lo -= 1; }
    const X = t => pad.l + (t - t0) / (t1 - t0 || 1) * (W - pad.l - pad.r), Y = v => pad.t + (hi - v) / (hi - lo) * (H - pad.t - pad.b);
    let s = '<svg class="wi-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Price history">';
    s += '<text x="' + (W - 2) + '" y="' + (pad.t + 4) + '" text-anchor="end">' + esc(wiMoney(hi, g.cur)) + '</text><text x="' + (W - 2) + '" y="' + (H - pad.b + 3) + '" text-anchor="end">' + esc(wiMoney(lo, g.cur)) + '</text>';
    s += '<text x="' + pad.l + '" y="' + (H - 4) + '">' + esc(wiDate(t0)) + '</text><text x="' + (W - pad.r) + '" y="' + (H - 4) + '" text-anchor="end">today</text>';
    if (g.target != null) s += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + Y(g.target).toFixed(1) + '" y2="' + Y(g.target).toFixed(1) + '" class="wi-target"/>';
    series.forEach(({ pts, i }) => {
      let d = 'M' + X(pts[0].at).toFixed(1) + ' ' + Y(pts[0].price).toFixed(1);
      for (let k = 1; k < pts.length; k++) d += 'H' + X(pts[k].at).toFixed(1) + 'V' + Y(pts[k].price).toFixed(1);
      d += 'H' + X(t1).toFixed(1);
      s += '<path d="' + d + '" class="wi-line c' + (i % 4) + '"/>';
    });
    const m = all.reduce((a, b) => b.price < a.price ? b : a);
    s += '<circle cx="' + X(m.at).toFixed(1) + '" cy="' + Y(m.price).toFixed(1) + '" r="3.5" class="wi-lowdot"/>';
    return s + '</svg>' + (series.length > 1 ? '<div class="wi-legend">' + series.map(({ l, i }) => '<span><i class="c' + (i % 4) + '"></i>' + esc(l.store) + '</span>').join('') + '</div>' : '');
  }

  function renderWish() {
    const w = wi();
    if (!w.loaded && !w.loading && !w.err) { wiLoad().then(() => { if (ui.view === 'wish') renderMain(); }); }
    const actions = '';
    if (w.err === 'setup') return { title: 'Wishlist', sub: '', actions, html: empty('One setup step first', 'In Supabase, open SQL Editor → New query, paste the contents of supabase/wish.sql from the Tally repo, and click Run. Then come back here.') + '<div class="row-btns" style="justify-content:center"><button type="button" class="chipbtn" data-wireload="1">' + I.restore + 'Try again</button></div>' };
    if (w.err) return { title: 'Wishlist', sub: '', actions, html: empty('Wishlist', w.err) + '<div class="row-btns" style="justify-content:center"><button type="button" class="chipbtn" data-wireload="1">' + I.restore + 'Try again</button></div>' };
    if (!w.loaded) return { title: 'Wishlist', sub: '', actions, html: '<p class="hint" style="padding:20px">Loading…</p>' };
    const cfg = w.cfg, run = cfg.lastRun || {}, gs = wiGroups();
    let h = '<div class="sp-top"><span class="wi-status">' + wiStatus(cfg, run) + '</span><span class="sp-topbtns">' +
      (DESK ? '<button type="button" class="chipbtn" data-wirun="1"' + (w.running ? ' disabled' : '') + '>' + I.restore + (w.running ? esc(w.prog || 'Checking…') : 'Check now') + '</button>' : '') +
      '<button type="button" class="chipbtn' + (w.panel === 'settings' ? ' solid' : '') + '" data-wipanel="settings">' + I.gear + 'Settings</button></span></div>';
    h += '<div class="sp-addrow wi-addrow"><input class="ctl" id="wiUrl" placeholder="Paste a product link from any store (or an Amazon wishlist link)" autocomplete="off" inputmode="url"><button type="button" class="chipbtn solid" data-wiadd="1">' + I.plus + 'Add</button></div>';
    if (w.panel === 'settings') h += wiSettingsHtml(cfg);
    if (!gs.length) {
      h += empty('Nothing here yet', 'Add your Amazon wishlist link in Settings (or import the old price watcher’s history there), or paste a product link above.');
      return { title: 'Wishlist', sub: '', actions, html: h };
    }
    const sugg = WI.suggestGroups(w.links.filter(l => !(l.meta || {}).hidden).map(l => ({ id: l.id, item: l.item, name: l.id === l.item ? ((l.meta || {}).name || l.name) : l.name })), cfg.groupsNo || []);
    if (sugg.length && w.filter === 'all') {
      const name = id => { const g = gs.find(x => x.item === id); return g ? g.name : id; };
      h += '<div class="wi-sugg"><b>These look like the same thing.</b> Group them to compare prices side by side:' + sugg.slice(0, 3).map(g => '<div class="wi-sugrow"><span>' + g.map(id => esc(name(id).slice(0, 60))).join(' <i>·</i> ') + '</span><button type="button" class="chipbtn solid" data-wigroup="' + esc(g.join('|')) + '">Group</button><button type="button" class="chipbtn" data-wino="' + esc(g.slice().sort().join('|')) + '">Not the same</button></div>').join('') + (sugg.length > 3 ? '<small>' + (sugg.length - 3) + ' more after these</small>' : '') + '</div>';
    }
    const counts = Object.fromEntries(wiFilters.map(([k]) => [k, wiFilter(gs, k).length]));
    h += '<div class="wi-bar"><span class="wi-chips">' + wiFilters.filter(([k]) => k === 'all' || counts[k] || w.filter === k).map(([k, l]) => '<button type="button" class="chipbtn' + (w.filter === k ? ' solid' : '') + '" data-wifilter="' + k + '">' + l + ' <small>' + counts[k] + '</small></button>').join('') + '</span>' +
      '<select class="ctl wi-sort" id="wiSort" aria-label="Sort">' + [['deal', 'Best deals first'], ['recent', 'Recently changed'], ['price', 'Price, low to high'], ['name', 'Name']].map(([k, l]) => '<option value="' + k + '"' + (w.sort === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>';
    const wq = modQ('wish'), wm = g => !wq || [g.name, g.meta.notes, (g.meta.codes || []).join(' ')].concat(g.links.map(l => l.store + ' ' + (l.name || ''))).join(' ').toLowerCase().includes(wq);
    const list = wiSort(wiFilter(gs, w.filter).filter(wm), w.sort);
    if (w.filter === 'na' && list.length) h += '<div class="row-btns"><button type="button" class="chipbtn" data-wicleanup="1">Hide the ones unavailable for 30+ days</button></div>';
    h += '<div class="wi-list">' + (list.length ? list.map(g => wiRowHtml(g, w.open === g.item)).join('') : '<p class="hint" style="padding:14px">Nothing in this view.</p>') + '</div>';
    if (!DESK) h += '<p class="hint wi-foot">Prices are checked every hour by the Tally Windows app on your computer (stores block servers). This page shows what it found.</p>';
    return { title: 'Wishlist', sub: '', actions, html: h };
  }
  function wiStatus(cfg, run) {
    const w = wi();
    if (w.running) return esc(w.prog || 'Checking prices…');
    if (run.at && !(run.ok + run.fail)) return 'Nothing to check yet: import your history or add your Amazon wishlist in Settings';
    if (!run.at) return (cfg.lists || []).length || w.links.length ? 'Not checked yet' + (DESK ? '' : ' — open the Tally Windows app to start checking') : '';
    const late = Date.now() - run.at > 3 * WI_HOUR;
    return '<span class="' + (late ? 'wi-warn' : '') + '">Checked ' + esc(wiAgo(run.at)) + '</span> · ' + run.ok + ' of ' + (run.ok + run.fail) + ' priced' + (run.blocked ? ' · <span class="wi-warn" title="' + esc(run.blockInfo ? (run.blockInfo.title + ': ' + run.blockInfo.text) : '') + '">Amazon asked for a robot check</span>' + (DESK ? ' <button type="button" class="linkbtn" data-wiclear="1">Open Amazon and clear it</button>' : '') : '') + (run.alerts ? ' · ' + run.alerts + ' alert' + (run.alerts === 1 ? '' : 's') : '') +
      (run.steam && run.steam.err ? ' · <span class="wi-warn">Steam: ' + esc(run.steam.err) + '</span>' : run.steam && !run.steam.count ? ' · <span class="wi-warn">Steam wishlist is empty or private</span>' : '') +
      (late ? ' · <span class="wi-warn">the Windows app may be closed</span>' : '');
  }
  function wiRowHtml(g, open) {
    const b = g.best, cur = g.cur;
    const tags = [];
    if (!b) tags.push(g.links.some(l => (l.meta || {}).free) ? '<em class="wi-tag">Free</em>' : g.links.some(l => /^steam:/.test(l.id)) ? '<em class="wi-tag">No price yet</em>' : '<em class="wi-tag na">Unavailable</em>');
    else {
      if (g.odd) tags.push('<em class="wi-tag na" title="Far below its usual price: maybe another seller, a variant or a used one">Check price</em>');
      if (g.atLow) tags.push('<em class="wi-tag low">Lowest</em>');
      if (g.sale) tags.push('<em class="wi-tag deal">On sale −' + g.sale + '%</em>');
      if (g.deal >= 10) tags.push('<em class="wi-tag deal">−' + Math.round(g.deal) + '%</em>');
      if (g.target != null && b.price <= g.target) tags.push('<em class="wi-tag tgt">Target</em>');
    }
    if (g.off) tags.push('<em class="wi-tag">Off list</em>');
    if (g.links.length > 1) tags.push('<em class="wi-tag">' + g.links.length + ' stores</em>');
    const sub = [];
    if (g.low != null) sub.push('lowest ' + wiMoney(g.low, cur));
    if (g.typical != null && b && Math.abs(g.typical - b.price) > 0.5) sub.push('usually ' + wiMoney(g.typical, cur));
    if (g.target != null) sub.push('target ' + wiMoney(g.target, cur));
    if (b && g.links.length > 1) sub.push('best at ' + b.store);
    let h = '<div class="wi-item' + (open ? ' open' : '') + '"><button type="button" class="wi-row" data-wiopen="' + esc(g.item) + '">' +
      (g.img ? '<img class="wi-img" src="' + esc(g.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="wi-img"></span>') +
      '<span class="wi-what"><b>' + esc(g.name) + '</b><small>' + tags.join('') + esc(sub.join(' · ')) + '</small></span>' + wiSpark(g.links, 90, 26) +
      '<span class="wi-price">' + (b ? esc(wiMoney(b.price, cur)) : '–') + '</span></button>';
    if (open) h += wiDetailHtml(g);
    return h + '</div>';
  }
  function wiDetailHtml(g) {
    const m = g.meta, cur = g.cur, hs = g.links.map(l => wi().hist.get(l.id) || []);
    const st = WI.stats([].concat(...hs).sort((a, b) => a.at - b.at));
    let h = '<div class="wi-detail" data-wiitem="' + esc(g.item) + '">' + wiChart(g);
    h += '<div class="pcards wi-stats">' + [['Lowest seen', st.low, st.lowAt ? wiDate(st.lowAt) : ''], ['Lowest, 30 days', st.low30, ''], ['Lowest, 90 days', st.low90, ''], ['Usual price', st.typical, st.since ? 'since ' + wiDate(st.since) : '']].map(([k, v, e]) => '<div class="pcard"><small>' + k + '</small><b>' + esc(wiMoney(v, cur)) + '</b><em>' + esc(e) + '</em></div>').join('') + '</div>';
    h += '<div class="wi-links">' + g.links.map(l => {
      const lm = l.meta || {};
      return '<div class="wi-link"><span class="wi-store">' + esc(l.store || '') + (lm.src === 'list' ? ' <small>wishlist</small>' : '') + '</span><span class="wi-lp">' + (l.price != null && l.in_stock !== false ? esc(wiMoney(l.price, l.currency || cur)) : 'Unavailable') + '<small>' + (l.err ? '<span class="wi-warn">' + esc(l.err) + '</span> · ' : '') + 'checked ' + esc(wiAgo(l.checked_at ? Date.parse(l.checked_at) : 0)) + '</small></span>' +
        '<a class="chipbtn" href="' + esc(l.url) + '" target="_blank" rel="noopener">Open</a>' + (g.links.length > 1 ? '<button type="button" class="chipbtn" data-wisplit="' + esc(l.id) + '" title="Make this its own item">Split</button>' : '') +
        (lm.src === 'manual' ? '<button type="button" class="chipbtn" data-wirm="' + esc(l.id) + '">Remove</button>' : '') + '</div>';
    }).join('') + '<div class="sp-addrow"><input class="ctl wi-morelink" placeholder="Same thing at another store? Paste its link" autocomplete="off" inputmode="url"><button type="button" class="chipbtn" data-wiaddlink="1">' + I.plus + 'Add store</button></div></div>';
    h += '<div class="wi-fields"><label class="field"><span class="field-label">Tell me when it’s at or under (' + esc(cur) + ')</span><input class="ctl" type="number" inputmode="decimal" min="0" step="0.01" data-wif="target" value="' + (m.target != null ? esc(m.target) : '') + '" placeholder="e.g. ' + (g.low != null ? Math.floor(g.low) : 100) + '"></label>' +
      '<label class="field"><span class="field-label">Discount codes</span><input class="ctl" data-wif="codes" value="' + esc((m.codes || []).join(', ')) + '" placeholder="SAVE10, WELCOME15"></label>' +
      '<label class="field"><span class="field-label">Name in Tally</span><input class="ctl" data-wif="name" value="' + esc(m.name || '') + '" placeholder="' + esc(g.head.name || '') + '"></label>' +
      '<label class="field wi-notes"><span class="field-label">Notes</span><textarea class="ctl" rows="2" data-wif="notes" placeholder="Size, color, which model…">' + esc(m.notes || '') + '</textarea></label></div>';
    const others = wiGroups().filter(x => x.item !== g.item && !x.hidden).sort((a, b) => a.name.localeCompare(b.name));
    h += '<div class="row-btns wi-acts"><select class="ctl" data-wimerge="1"><option value="">Group with…</option>' + others.map(x => '<option value="' + esc(x.item) + '">' + esc(x.name.slice(0, 70)) + '</option>').join('') + '</select>' +
      '<button type="button" class="chipbtn" data-wihide="1">' + (g.hidden ? 'Show again' : 'Hide') + '</button>' + (g.links.every(l => (l.meta || {}).src === 'manual') ? '<button type="button" class="chipbtn danger" data-wirmall="1">Delete</button>' : '') + '</div>';
    if (g.links.some(l => (l.meta || {}).src === 'list')) h += '<p class="hint">From your Amazon wishlist: remove it there to drop it from Tally, or Hide it here.</p>';
    return h + '</div>';
  }
  function wiSettingsHtml(cfg) {
    const t = cfg.telegram || {}, r = Object.assign({}, WI.RULES, cfg.rules), sc = cfg.storeCodes || {};
    return '<div class="iv-card wi-settings">' +
      '<label class="field"><span class="field-label">Amazon wishlists to follow (one link per line; the list must be Public or Shared)</span><textarea class="ctl" rows="2" id="wiLists">' + esc((cfg.lists || []).join('\n')) + '</textarea></label>' +
      '<label class="field"><span class="field-label">Steam wishlist: your Steam profile link (Steam → Edit Profile → Privacy → Game details: Public)</span><input class="ctl" id="wiSteam" value="' + esc(cfg.steam || '') + '" placeholder="https://steamcommunity.com/profiles/7656…" inputmode="url"></label>' +
      '<div class="wi-two"><label class="field"><span class="field-label">Telegram bot token</span><input class="ctl" type="password" id="wiTgTok" value="' + esc(t.token || '') + '" autocomplete="off" placeholder="from @BotFather"></label>' +
      '<label class="field"><span class="field-label">Telegram chat ID</span><input class="ctl" id="wiTgChat" value="' + esc(t.chat || '') + '" inputmode="numeric"></label></div>' +
      '<div class="wi-two"><label class="field"><span class="field-label">Alert when the price drops at least (%)</span><input class="ctl" type="number" min="0" step="0.5" id="wiMinPct" value="' + r.minPct + '"></label>' +
      '<label class="field"><span class="field-label">…and at least (AED)</span><input class="ctl" type="number" min="0" step="1" id="wiMinAmt" value="' + r.minAmt + '"></label></div>' +
      '<p class="hint" style="margin-top:-4px">You’re also told when something beats its lowest price, reaches your target, or comes back in stock. A price that bounces up and down is only reported again if it goes lower.</p>' +
      '<label class="field"><span class="field-label">Store-wide discount codes (one per line: store code note)</span><textarea class="ctl" rows="2" id="wiStoreCodes" placeholder="noon.com SAVE10 10% off electronics">' + esc(Object.entries(sc).map(([s, cs]) => cs.map(c => s + ' ' + c).join('\n')).filter(Boolean).join('\n')) + '</textarea></label>' +
      '<div class="row-btns"><button type="button" class="chipbtn solid" data-wisave="1">Save settings</button><button type="button" class="chipbtn" data-witest="1">Send a test alert</button>' +
      '<button type="button" class="chipbtn" data-wiimport="1">Import old price watcher history</button></div>' +
      '<p class="hint">Checks run every hour from the Tally Windows app on ' + (cfg.runner && cfg.runner.dev === wiDev ? 'this computer' : 'your computer') + '. Keep it running (it sits in the tray).' + (cfg.runner && cfg.runner.dev !== wiDev && DESK ? ' Another computer is doing the checks; this one takes over if that one stops for 3 hours.' : '') + '</p></div>';
  }

  /* ---- Adding things ---- */
  async function wiAddUrl(raw, toItem) {
    const w = wi(), url = WI.cleanUrl(raw);
    if (!url) { toast('That doesn’t look like a web link'); return; }
    if (WI.isSteamProfile(raw)) {
      await wiCfgSave({ steam: raw.trim() }); toast('Following that Steam wishlist. Its games appear after the next check.'); renderMain();
      if (DESK) wiRun(true);
      return;
    }
    if (WI.isAmazonList(raw)) {
      const lists = (w.cfg.lists || []).slice(); const clean = raw.trim();
      if (!lists.includes(clean)) lists.push(clean);
      await wiCfgSave({ lists }); toast('Following that Amazon wishlist. Its items appear after the next check.'); renderMain();
      if (DESK) wiRun(true);
      return;
    }
    const id = WI.linkKey(url);
    if (w.links.some(l => l.id === id)) { toast('Already on your Wishlist'); const l = w.links.find(x => x.id === id); w.open = l.item; renderMain(); return; }
    const l = { id, item: toItem || id, url, store: WI.storeOf(url), name: null, img: null, currency: null, price: null, in_stock: null, checked_at: null, low: null, low_at: null, err: null, meta: { src: 'manual' } };
    w.links.push(l);
    try { await wiSaveLinks([l]); } catch (e) { toast('Couldn’t save it: ' + (e.message || e)); return; }
    w.open = l.item; renderMain();
    if (DESK) { toast('Added. Reading its price…'); await wiCheckLinks([l], { alerts: false }); renderMain(); }
    else toast('Added. Its price is read on the next hourly check from the Tally Windows app.');
  }

  /* ---- The check: run by the Tally Windows app, every hour ---- */
  async function wiScan(url, visible) {
    try { return JSON.parse(await DESK.invoke('wish_scan', { url, visible: !!(visible || wi().cfg.scanVisible) })); } catch (e) { return { ok: false, error: String(e && e.message || e).slice(0, 200) }; }
  }
  const wiPause = ms => new Promise(r => setTimeout(r, ms));
  // Turn one reading into history, link updates and maybe an alert
  function wiApply(l, rd, now, out) {
    const w = wi(), hist = w.hist.get(l.id) || [], rules = w.cfg.rules || {};
    const clean = hist.filter(h => h.price != null && !h.suspect);
    const prevGood = clean.length ? clean[clean.length - 1].price : null, st = WI.stats(hist);
    const price = rd.price != null && rd.price > 0 ? Math.round(rd.price * 100) / 100 : null, inStock = price != null && rd.inStock !== false;
    const suspect = price != null && WI.isSuspect(price, clean.map(h => h.price), rules);
    const head = w.links.find(x => x.id === l.item) || l, hm = head.meta || {};
    const a = WI.decide({ price, inStock, prev: prevGood, wasInStock: l.checked_at ? l.in_stock !== false : null, low: st.low, target: hm.target != null && hm.target !== '' ? +hm.target : null, suspect, lastAlert: (l.meta || {}).lastAlert, now, rules });
    const last = hist[hist.length - 1];
    if (WI.shouldStore(last, { price, inStock }, now)) {
      const row = { at: now, price, inStock, suspect };
      hist.push(row); w.hist.set(l.id, hist);
      out.prices.push({ link: l.id, at: new Date(now).toISOString(), price, in_stock: inStock, suspect, src: rd.src || 'page' });
    }
    if (rd.name && !l.name) l.name = rd.name; else if (rd.name && (l.meta || {}).src === 'list') l.name = rd.name;
    if (rd.img) l.img = rd.img;
    if (rd.currency) l.currency = String(rd.currency).toUpperCase().slice(0, 3);
    if (!l.currency) l.currency = /^amz:ae:/.test(l.id) ? 'AED' : null;
    l.price = price; l.in_stock = inStock; l.checked_at = new Date(now).toISOString(); l.err = null;
    if (price != null && !suspect && (l.low == null || price < l.low)) { l.low = price; l.low_at = new Date(now).toISOString(); }
    l.meta = Object.assign({}, l.meta);
    if (a) {
      const codes = (hm.codes || []).concat((w.cfg.storeCodes || {})[l.store] || []);
      out.alerts.push(WI.message(a, { name: hm.name || l.name, url: l.url, price, prev: prevGood, low: st.low, since: st.since, target: hm.target, currency: l.currency, codes }));
      l.meta.lastAlert = { kind: a.kind, price, at: now };
    }
    out.links.push(l);
  }
  async function wiCheckLinks(ls, opt) {
    const now0 = Date.now(), out = { links: [], prices: [], alerts: [] };
    let ok = 0, fail = 0, blocked = 0;
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]; wi().prog = 'Checking ' + (i + 1) + ' of ' + ls.length + '…'; if (ui.view === 'wish') { const s = $('.wi-status'); if (s) s.textContent = wi().prog; }
      if (i) await wiPause(3000 + Math.random() * 4000);
      const r = await wiScan(l.url);
      if (r.ok && r.kind === 'product' && (r.price != null || r.name)) { wiApply(l, { price: r.price, inStock: r.inStock, name: r.name, img: r.img, currency: r.currency, src: 'page' }, Date.now(), out); ok++; }
      else { if (r.blocked) blocked++; fail++; l.err = r.blocked ? 'store asked for a robot check' : r.error === 'timeout' ? 'page took too long' : (r.error || 'couldn’t find a price'); l.checked_at = new Date().toISOString(); out.links.push(l); }
    }
    await wiFlush(out, opt);
    return { ok, fail, blocked, alerts: out.alerts.length, ms: Date.now() - now0 };
  }
  async function wiFlush(out, opt) {
    if (out.links.length) await wiSaveLinks(out.links);
    if (out.prices.length) await wiAddPrices(out.prices);
    if (!opt || opt.alerts !== false) for (const t of out.alerts) { try { await wiTelegram(t); } catch (e) { } await wiPause(400); }
  }
  async function wiRun(manual) {
    const w = wi(); if (!DESK || w.running || !sync.client || !sync.user) return;
    w.running = true; w.prog = 'Checking prices…'; if (ui.view === 'wish') renderMain();
    const now = Date.now(); let ok = 0, fail = 0, blocked = 0, alerts = 0;
    try {
      await wiLoad(); if (w.err) throw new Error(w.err);
      await wiCfgSave({ runner: { dev: wiDev, at: now } });
      const out = { links: [], prices: [], alerts: [] }, recheck = []; let blockInfo = null;
      for (const listUrl of (w.cfg.lists || [])) {
        w.prog = 'Reading your Amazon wishlist…'; if (ui.view === 'wish') { const s = $('.wi-status'); if (s) s.textContent = w.prog; }
        let r = await wiScan(listUrl);
        // A hidden window can look like a robot to Amazon: try once in a real (off-screen) window, and keep that if it works
        if (r.blocked && !w.cfg.scanVisible) { const r2 = await wiScan(listUrl, true); if (r2.ok && r2.items) { r = r2; await wiCfgSave({ scanVisible: true }); } else if (r2.blocked) r = r2; }
        if (!r.ok || !r.items) { if (r.blocked) { blocked++; blockInfo = { title: r.title || '', text: r.text || '', url: listUrl }; } fail++; continue; }
        const dom = WI.amazonDomain(listUrl) || 'ae', host = new URL(WI.parseUrl(listUrl).href).hostname, seen = new Set();
        for (const it of r.items) {
          const id = 'amz:' + dom + ':' + it.asin; seen.add(id);
          let l = w.links.find(x => x.id === id);
          if (!l) { l = { id, item: id, url: 'https://' + host + '/dp/' + it.asin, store: host.replace(/^www\./, ''), name: it.name, img: it.img, currency: 'AED', price: null, in_stock: null, checked_at: null, low: null, low_at: null, err: null, meta: { src: 'list' } }; w.links.push(l); }
          l.meta = Object.assign({}, l.meta, { off: false, src: (l.meta || {}).src === 'manual' ? 'manual' : 'list' });
          const clean = (w.hist.get(id) || []).filter(h => h.price != null && !h.suspect).map(h => h.price);
          if (it.price != null && WI.isSuspect(it.price, clean, w.cfg.rules) && recheck.length < 6) { recheck.push(l); continue; }
          wiApply(l, { price: it.price, inStock: it.price != null, name: it.name, img: it.img, currency: 'AED', src: 'list' }, now, out); ok++;
        }
        // Items that left the Amazon list: kept (with their history), marked "off the list"
        const known = w.links.filter(l => (l.meta || {}).src === 'list' && l.id.startsWith('amz:' + dom + ':') && !(l.meta || {}).off).length;
        if (r.endOfList || r.items.length >= known * 0.8) w.links.filter(l => (l.meta || {}).src === 'list' && l.id.startsWith('amz:' + dom + ':') && !seen.has(l.id) && !(l.meta || {}).off).forEach(l => { l.meta = Object.assign({}, l.meta, { off: true }); out.links.push(l); });
      }
      await wiFlush(out); alerts += out.alerts.length;
      // Steam: the wishlist and today's prices come from Tally's server (/api/steam), since Steam refuses calls from web pages
      let steam = null;
      if (w.cfg.steam) {
        w.prog = 'Reading your Steam wishlist…'; if (ui.view === 'wish') { const s = $('.wi-status'); if (s) s.textContent = w.prog; }
        try {
          const r = await fetch('/api/steam?cc=ae&p=' + encodeURIComponent(w.cfg.steam), { cache: 'no-store' }), j = await r.json();
          if (!r.ok) throw new Error(j.error || ('error ' + r.status));
          const out2 = { links: [], prices: [], alerts: [] }, seen = new Set();
          for (const g of j.items || []) {
            const id = 'steam:' + g.appid; seen.add(id);
            let l = w.links.find(x => x.id === id);
            if (!l) { l = { id, item: id, url: g.url, store: 'steam', name: g.name, img: g.img, currency: g.currency || 'AED', price: null, in_stock: null, checked_at: null, low: null, low_at: null, err: null, meta: { src: 'steam' } }; w.links.push(l); }
            l.meta = Object.assign({}, l.meta, { off: false, disc: g.discount || 0, free: !!g.free, src: (l.meta || {}).src === 'manual' ? 'manual' : 'steam' });
            wiApply(l, { price: g.price, inStock: g.price != null, name: g.name, img: g.img, currency: g.currency || 'AED', src: 'steam' }, now, out2); ok++;
          }
          if (j.count) w.links.filter(l => (l.meta || {}).src === 'steam' && !seen.has(l.id) && !(l.meta || {}).off).forEach(l => { l.meta = Object.assign({}, l.meta, { off: true }); out2.links.push(l); });
          await wiFlush(out2); alerts += out2.alerts.length;
          steam = { count: j.count || 0 };
        } catch (e) { fail++; steam = { err: String(e.message || e).slice(0, 160) }; }
      }
      // Wishlist prices that look far too low get a second look on the product page
      const manual = w.links.filter(l => (l.meta || {}).src === 'manual' && !(((w.links.find(x => x.id === l.item) || l).meta || {}).hidden));
      const r2 = await wiCheckLinks(recheck.concat(manual));
      ok += r2.ok; fail += r2.fail; blocked += r2.blocked; alerts += r2.alerts;
      await wiCfgSave({ lastRun: { at: now, ok, fail, blocked, blockInfo, alerts, steam, ms: Date.now() - now, manual: !!manual }, runner: { dev: wiDev, at: Date.now() } });
    } catch (e) {
      try { await wiCfgSave({ lastRun: Object.assign({}, w.cfg.lastRun, { error: String(e.message || e).slice(0, 200), errAt: now }) }); } catch (x) { }
      if (manual) toast('The check stopped: ' + (e.message || e));
    }
    w.running = false; w.prog = '';
    if (ui.view === 'wish') renderMain();
  }
  // Every 5 minutes: is a check due, and is this the computer that does them?
  async function wiTick() {
    if (!DESK || !WI_ON || !sync.client || !sync.user || wi().running) return;
    try {
      const { data, error } = await sync.client.from('wish_config').select('data').maybeSingle();
      if (error) return;
      const cfg = (data && data.data) || {};
      const run = cfg.lastRun || {}, rn = cfg.runner || {};
      if (rn.dev && rn.dev !== wiDev && Date.now() - (rn.at || 0) < 3 * WI_HOUR) return; // another computer is on it
      if (Date.now() - (run.at || 0) < WI_HOUR - 4 * 60000) return;
      wiRun(false);
    } catch (e) { }
  }

  /* ---- Import the old price watcher (C:\AmazonPriceWatcher) ---- */
  async function wiImport(file) {
    let data; try { data = JSON.parse(await file.text()); } catch (e) { toast('That isn’t the history file'); return; }
    if (!data || !Array.isArray(data.readings)) { toast('That isn’t the history file'); return; }
    const w = wi(), r = WI.fromV1(data);
    const keep = new Map(w.links.map(l => [l.id, l]));
    const links = r.links.map(l => keep.has(l.id) ? Object.assign({}, keep.get(l.id), { low: keep.get(l.id).low != null ? Math.min(keep.get(l.id).low, l.low) : l.low }) : l);
    try {
      toast('Importing ' + r.prices.length + ' prices for ' + r.links.length + ' items…');
      await wiUpsert(links); await wiAddPrices(r.prices);
      const patch = {};
      if (data.list && !(w.cfg.lists || []).includes(data.list)) patch.lists = (w.cfg.lists || []).concat(data.list);
      if (data.telegram && data.telegram.token && !(w.cfg.telegram || {}).token) patch.telegram = data.telegram;
      if (Object.keys(patch).length) await wiCfgSave(patch);
      await wiLoad(); renderMain();
      toast('Imported ' + r.links.length + ' items and ' + r.prices.length + ' prices' + (patch.telegram ? ', plus your Telegram bot' : '') + '.');
    } catch (e) { toast('Import stopped: ' + (e.message || e)); }
  }

  /* ---- Page events ---- */
  function bindWish() {
    const c = $('#content');
    const group = id => wiGroups().find(g => g.item === id);
    const save = async ls => { try { await wiSaveLinks(ls); } catch (e) { toast('Couldn’t save: ' + (e.message || e)); } };
    c.addEventListener('click', async e => {
      if (ui.view !== 'wish') return;
      const w = wi(), t = e.target;
      if (t.closest('[data-wireload]')) { w.err = ''; w.loaded = false; renderMain(); return; }
      if (t.closest('[data-wirun]')) { wiRun(true); return; }
      // Amazon's check: you clear it yourself in a normal window (same browser data as the hourly checks), then Tally checks again
      if (t.closest('[data-wiclear]')) {
        const run = w.cfg.lastRun || {}, url = (run.blockInfo && run.blockInfo.url) || (w.cfg.lists || [])[0] || 'https://www.amazon.ae/';
        toast('Do what Amazon asks in the window that opens (e.g. “Continue shopping”), then close it. Tally checks again after.');
        try { await DESK.invoke('wish_show', { url }); } catch (err) { toast('Reinstall Tally for Windows (same download link) to get this button working.'); return; }
        wiRun(true); return;
      }
      const pn = t.closest('[data-wipanel]'); if (pn) { w.panel = w.panel === pn.dataset.wipanel ? null : pn.dataset.wipanel; renderMain(); return; }
      if (t.closest('[data-wiadd]')) { const f = $('#wiUrl'); const v = f.value; f.value = ''; wiAddUrl(v); return; }
      const fl = t.closest('[data-wifilter]'); if (fl) { w.filter = fl.dataset.wifilter; w.open = null; renderMain(); return; }
      const op = t.closest('[data-wiopen]'); if (op) { w.open = w.open === op.dataset.wiopen ? null : op.dataset.wiopen; renderMain(); return; }
      const gp = t.closest('[data-wigroup]'); if (gp) { const ids = gp.dataset.wigroup.split('|'), head = ids[0], ls = w.links.filter(l => ids.includes(l.item)); ls.forEach(l => { l.item = head; }); await save(ls); renderMain(); toast('Grouped'); return; }
      const no = t.closest('[data-wino]'); if (no) { await wiCfgSave({ groupsNo: (w.cfg.groupsNo || []).concat(no.dataset.wino) }); renderMain(); return; }
      const sp = t.closest('[data-wisplit]'); if (sp) {
        const l = w.links.find(x => x.id === sp.dataset.wisplit); if (!l) return;
        const old = l.item, rest = w.links.filter(x => x.item === old && x.id !== l.id), ch = [l];
        if (old === l.id && rest.length) { // the group's details (target, notes, codes, name) move to the next link
          const nh = rest[0], keep = ['target', 'notes', 'codes', 'name', 'hidden'];
          nh.meta = Object.assign({}, nh.meta); keep.forEach(k => { if (l.meta && l.meta[k] != null) nh.meta[k] = l.meta[k]; });
          rest.forEach(x => { x.item = nh.id; ch.push(x); });
        }
        l.item = l.id; await save(ch); renderMain(); return;
      }
      const rm = t.closest('[data-wirm]'); if (rm) { const id = rm.dataset.wirm; if (!confirm('Remove this store link and its price history?')) return; await sync.client.from('wish_prices').delete().eq('link', id); await sync.client.from('wish_links').delete().eq('id', id); w.links = w.links.filter(l => l.id !== id); w.hist.delete(id); renderMain(); return; }
      const det = t.closest('[data-wiitem]'), g = det && group(det.dataset.wiitem);
      if (g && t.closest('[data-wirmall]')) { if (!confirm('Delete this item and its price history?')) return; for (const l of g.links) { await sync.client.from('wish_prices').delete().eq('link', l.id); await sync.client.from('wish_links').delete().eq('id', l.id); w.hist.delete(l.id); } w.links = w.links.filter(l => l.item !== g.item); w.open = null; renderMain(); return; }
      if (g && t.closest('[data-wihide]')) { g.head.meta = Object.assign({}, g.head.meta, { hidden: !g.hidden }); await save([g.head]); w.open = null; renderMain(); toast(g.hidden ? 'Showing it again' : 'Hidden (see the Hidden filter)'); return; }
      if (g && t.closest('[data-wiaddlink]')) { const f = det.querySelector('.wi-morelink'); const v = f.value; f.value = ''; wiAddUrl(v, g.item); return; }
      if (t.closest('[data-wicleanup]')) { const old = wiGroups().filter(x => !x.hidden && !x.best && x.links.every(l => { const h = w.hist.get(l.id) || []; const lastOk = h.filter(p => p.price != null).pop(); return !lastOk || Date.now() - lastOk.at > 30 * WI.DAY; })); old.forEach(x => { x.head.meta = Object.assign({}, x.head.meta, { hidden: true }); }); await save(old.map(x => x.head)); renderMain(); toast('Hid ' + old.length + ' item' + (old.length === 1 ? '' : 's')); return; }
      if (t.closest('[data-wisave]')) {
        const lists = $('#wiLists').value.split(/\s+/).map(x => x.trim()).filter(Boolean);
        const storeCodes = {}; $('#wiStoreCodes').value.split('\n').map(x => x.trim()).filter(Boolean).forEach(line => { const [s, ...rest] = line.split(/\s+/); const st = WI.storeOf(s) || s.toLowerCase(); if (rest.length) (storeCodes[st] = storeCodes[st] || []).push(rest.join(' ')); });
        const steamP = $('#wiSteam').value.trim();
        if (steamP && !WI.isSteamProfile(steamP) && !/^\d{17}$/.test(steamP)) { toast('That doesn’t look like a Steam profile link (steamcommunity.com/profiles/… or /id/…)'); return; }
        try { await wiCfgSave({ lists, steam: steamP, telegram: { token: $('#wiTgTok').value.trim(), chat: $('#wiTgChat').value.trim() }, rules: { minPct: Math.max(0, +$('#wiMinPct').value || 0), minAmt: Math.max(0, +$('#wiMinAmt').value || 0) }, storeCodes }); toast('Saved'); w.panel = null; renderMain(); if (DESK && steamP && !w.links.some(l => /^steam:/.test(l.id))) wiRun(true); } catch (err) { toast('Couldn’t save: ' + (err.message || err)); }
        return;
      }
      // The file picker lives outside the page: Tally redraws the page when its window gets focus back, which would
      // swap out an input inside it before its "change" fires (the import then silently did nothing)
      if (t.closest('[data-wiimport]')) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.onchange = () => { if (inp.files && inp.files[0]) wiImport(inp.files[0]); }; inp.click(); return; }
      if (t.closest('[data-witest]')) { try { const sent = await wiTelegram('Tally Wishlist: test alert. Price alerts will arrive here.'); toast(sent ? 'Sent. Check Telegram.' : 'Add the bot token and chat ID first, then Save.'); } catch (err) { toast('Couldn’t send: ' + (err.message || err)); } return; }
    });
    c.addEventListener('change', async e => {
      if (ui.view !== 'wish') return;
      const w = wi(), t = e.target;
      if (t.id === 'wiSort') { w.sort = t.value; renderMain(); return; }
      const det = t.closest('[data-wiitem]'), g = det && wiGroups().find(x => x.item === det.dataset.wiitem); if (!g) return;
      if (t.dataset.wimerge && t.value) { const into = t.value, ls = w.links.filter(l => l.item === g.item); ls.forEach(l => { l.item = into; }); try { await wiSaveLinks(ls); } catch (err) { toast('Couldn’t save: ' + (err.message || err)); } w.open = into; renderMain(); toast('Grouped'); return; }
      const f = t.dataset.wif; if (!f) return;
      const m = Object.assign({}, g.head.meta);
      if (f === 'target') { const v = parseFloat(t.value); if (isFinite(v) && v > 0) m.target = v; else delete m.target; }
      else if (f === 'codes') m.codes = t.value.split(/[,\s]+/).map(x => x.trim()).filter(Boolean);
      else if (f === 'name') { if (t.value.trim()) m.name = t.value.trim(); else delete m.name; }
      else if (f === 'notes') m.notes = t.value;
      g.head.meta = m;
      try { await wiSaveLinks([g.head]); } catch (err) { toast('Couldn’t save: ' + (err.message || err)); return; }
      if (f !== 'notes') renderMain();
    });
    c.addEventListener('keydown', e => { if (ui.view === 'wish' && e.key === 'Enter' && (e.target.id === 'wiUrl' || e.target.classList.contains('wi-morelink'))) { e.preventDefault(); (e.target.id === 'wiUrl' ? $('[data-wiadd]') : e.target.closest('.wi-detail').querySelector('[data-wiaddlink]')).click(); } });
    // The Windows app checks prices every hour (only one computer does it; see wiTick)
    if (DESK) { setTimeout(wiTick, 90000); setInterval(wiTick, 5 * 60000); }
  }

  function bindInsurance() {
    $('#content').addEventListener('click', e => {
      if (e.target.closest('[data-view="insure"]')) { setView('insure'); return; }
      const rn = e.target.closest('[data-insrenew]'); if (rn) { e.stopPropagation(); openInsEdit(rn.dataset.insrenew, true); return; }
      const ed = e.target.closest('[data-insedit]'); if (ed) { openInsEdit(ed.dataset.insedit); return; }
      if (ui.view !== 'insure') return;
      const yr = e.target.closest('[data-insyear]'); if (yr) { ui.insYear = ui.insYear === yr.dataset.insyear ? null : yr.dataset.insyear; renderMain(); return; }
      if (e.target.closest('[data-insadd]')) { insAdd(); return; }
      if (e.target.closest('[data-inspaste]')) { openInsPaste(); return; }
      if (e.target.closest('[data-inscopy]')) {
        const rows = [['Name', 'Expiry', 'Cost a year (AED)', 'Note']].concat(insLive().sort((a, b) => (a.exp || '').localeCompare(b.exp || '')).map(t => [t.title, t.exp || '', t.cost || '', t.note || '']));
        const txt = rows.map(r => r.join('\t')).join('\n');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copied ' + (rows.length - 1) + ' rows: paste into Excel'), () => toast('Couldn’t copy'));
      }
    });
    $('#content').addEventListener('keydown', e => { if (ui.view === 'insure' && e.key === 'Enter' && e.target.closest('.ins-addrow')) { e.preventDefault(); insAdd(); } });
  }

  function bindSpend() {
    $('#content').addEventListener('click', e => {
      if (ui.view !== 'spend') return;
      const m = e.target.closest('[data-spm]'); if (m) { ui.spMonth = spShiftMonth(spMonth(), Number(m.dataset.spm)); ui.spCat = null; renderMain(); return; }
      const c = e.target.closest('[data-spcat]'); if (c) { ui.spCat = c.dataset.spcat && ui.spCat !== c.dataset.spcat ? c.dataset.spcat : null; renderMain(); return; }
      const a = e.target.closest('[data-spacct]'); if (a) { spSetAcct(a.dataset.spacct, a.dataset.who); return; }
      const ed = e.target.closest('[data-spedit]'); if (ed) { openSpendEdit(ed.dataset.spedit); return; }
      if (e.target.closest('[data-saadd]')) { spAddFromRow(); return; }
      if (e.target.closest('[data-sanofrom]')) { try { localStorage.removeItem(SP_DRAFT); } catch (x) { } renderMain(); return; }
      if (e.target.closest('[data-spcats]')) { openSpendCats(); return; }
      if (e.target.closest('[data-spimport]')) { openBofaImport(); return; }
      if (e.target.closest('[data-spenbd]')) { openEnbdImport(); return; }
      const sb = e.target.closest('[data-spby]'); if (sb) { ui.spBy = sb.dataset.spby; renderMain(); return; }
      const go = e.target.closest('[data-spgo]'); if (go) { ui.spMonth = go.dataset.spgo; ui.spCat = null; renderMain(); return; }
    });
    let wheelAcc = 0, wheelT = 0;
    $('#content').addEventListener('wheel', e => {
      if (ui.view !== 'spend' || !e.target.closest || !e.target.closest('.sp-dash .fcsvg')) return;
      e.preventDefault();
      wheelAcc += e.deltaMode ? e.deltaY * 40 : e.deltaY; // lines → pixels
      const now = Date.now(); if (Math.abs(wheelAcc) < 60 || now - wheelT < 70) return; wheelT = now;
      const by = ui.spBy || 'month', n = spZoom(by), out = wheelAcc > 0; wheelAcc = 0; // scroll down (toward you) = see more, up = see fewer
      const next = spSetZoom(by, out ? Math.max(n + 1, Math.round(n * 1.25)) : Math.min(n - 1, Math.round(n * 0.8)));
      if (next === n) return;
      const el = $('#content'), st = el.scrollTop; renderMain(); el.scrollTop = st;
    }, { passive: false });
    $('#content').addEventListener('keydown', e => { if (ui.view === 'spend' && e.key === 'Enter' && e.target.closest && e.target.closest('.sp-addrow')) { e.preventDefault(); spAddFromRow(); } });
    $('#content').addEventListener('change', e => { if (ui.view === 'spend' && e.target.id === 'saCat') ui.spCatPicked = true; if (ui.view === 'spend' && e.target.id === 'saKind') e.target.closest('.sp-addrow').classList.toggle('credit', e.target.value === 'in'); if (ui.view === 'spend' && e.target.closest && e.target.closest('.sp-addrow')) spDraftSave(); });
    $('#content').addEventListener('input', e => { if (ui.view === 'spend' && e.target.closest && e.target.closest('.sp-addrow')) setTimeout(spDraftSave, 0); });
    // What you type guesses the category, until you pick one yourself
    $('#content').addEventListener('input', e => {
      if (ui.view !== 'spend' || e.target.id !== 'saWhat' || ui.spCatPicked) return;
      const w = e.target.value.trim().toLowerCase(); if (!w) return;
      const learned = spCfg().cats[w], g = learned && spCats().includes(learned) ? learned : spCatFor(SP.categorize(w)); $('#saCat').value = g === 'Uncategorized' ? '' : g;
    });
    if (!PAY_ON) $('#content').addEventListener('mousemove', e => { // the chart's tooltip (Payments has the same one where it's on)
      if (ui.view !== 'spend') return;
      const hit = e.target.closest && e.target.closest('.fcsvg .fchit'), tip = $('.fctip'); if (!tip) return;
      if (!hit) { tip.hidden = true; document.querySelectorAll('.fcsvg .fchit.on').forEach(x => x.classList.remove('on')); return; }
      document.querySelectorAll('.fcsvg .fchit.on').forEach(x => x !== hit && x.classList.remove('on')); hit.classList.add('on');
      const [t, ...ls] = hit.dataset.tip.split('|'); tip.innerHTML = '<b>' + t + '</b>' + ls.map(l => '<span>' + l + '</span>').join('');
      tip.hidden = false; const box = $('.fcdash').getBoundingClientRect(); tip.style.left = Math.min(box.width - 180, e.clientX - box.left + 14) + 'px'; tip.style.top = (e.clientY - box.top + 14) + 'px';
    });
    setTimeout(() => { // "Card" became "BofA Visa" (Nov 2026): expenses you added by hand follow
      const xs = spItems().filter(t => t.via === 'Card' && !t.acct); if (xs.length) { xs.forEach(t => { t.via = 'BofA Visa'; }); save(); if (ui.view === 'spend') renderMain(); }
      if (ui.spVia === 'Card') ui.spVia = 'BofA Visa';
      try { const d = JSON.parse(localStorage.getItem(SP_DRAFT) || 'null'); if (d && d.via === 'Card') { d.via = 'BofA Visa'; localStorage.setItem(SP_DRAFT, JSON.stringify(d)); } } catch (e) { }
    }, 6000);
    setTimeout(spendScan, 3000); setInterval(spendScan, 60000);
  }

  function bindWaiting() {
    const det = $('#detail');
    det.addEventListener('click', e => {
      const b = e.target.closest('[data-wait]'); if (!b) return;
      const t = ui.selected && taskById(ui.selected); if (!t) return;
      const a = b.dataset.wait;
      if (a === 'open') { ui.waitForm = t.id; renderDetail(); setTimeout(() => $('#wWho') && $('#wWho').focus(), 20); return; }
      if (a === 'cancel') { ui.waitForm = null; renderDetail(); return; }
      if (a === 'set') { const who = $('#wWho').value.trim(); if (!who) { $('#wWho').focus(); return; } snapshot(); setWaiting(t, who, Number($('#wDays').value)); ui.waitForm = null; save(); render(); toast(t.waiting.every ? 'Waiting on ' + who + '. Tally will nudge you ' + D.dueLabel(t.waiting.nudge) + '.' : 'On ' + who + ': no nudges. It’s folded under On them in All tasks.', true); return; }
      if (a === 'nudged') { snapshot(); followedUp(t); save(); render(); toast(t.waiting.nudge ? 'Nice. Next nudge ' + D.dueLabel(t.waiting.nudge) + '.' : 'Noted.', true); return; }
      if (a === 'stop') { snapshot(); stopWaiting(t); save(); render(); toast('No longer waiting', true); }
    });
    det.addEventListener('change', e => { if (e.target.id !== 'wEvery') return; const t = taskById(ui.selected); if (!isWaiting(t)) return; const had = nudgeRem(t); t.waiting.every = Number(e.target.value); if (!t.waiting.every) { t.waiting.nudge = null; if (had) { t.reminder = null; t.remindedFor = null; } save(); render(); return; } t.waiting.nudge = D.toISO(D.addDays(D.fromISO(t.waiting.last || t.waiting.since), t.waiting.every)); if (t.waiting.nudge < todayISO()) t.waiting.nudge = todayISO(); t.reminder = t.waiting.nudge + AM; t.remindedFor = null; save(); render(); });
    det.addEventListener('keydown', e => { if (e.target.id === 'wWho' && e.key === 'Enter') { e.preventDefault(); det.querySelector('[data-wait="set"]').click(); } });
  }


  /* ====================== Pages & swiping (per device): opening page, swipe order ====================== */
  const PAGE_DEFS = [['myday', 'My Day'], ['calendar', 'Calendar'], ['journal', 'Journal'], ['all', 'All tasks'], ['notes', 'Notes'], ['docs', 'Important Documents']];
  const PAGE_NAME = Object.fromEntries(PAGE_DEFS);
  function swipeOrder() {
    const def = PAGE_DEFS.map(p => p[0]), s = S.settings.swipe || {};
    const order = (s.order || []).filter(v => def.includes(v)); def.forEach(v => { if (!order.includes(v)) order.push(v); });
    const off = new Set(s.off || []);
    return { order, off, list: order.filter(v => !off.has(v)) };
  }
  const startView = () => PAGE_NAME[S.settings.startView] ? S.settings.startView : 'calendar';
  function pagesSheetHtml() {
    const { order, off, list } = swipeOrder(), st = startView(), i = list.indexOf(st);
    const left = i > 0 ? list[i - 1] : null, right = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
    return '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="pgTitle"><div class="sheet-head"><h2 id="pgTitle">Pages & swiping</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      '<div class="field"><label for="pgStart">Tally opens on</label><select class="ctl" id="pgStart">' + PAGE_DEFS.map(([v, n]) => '<option value="' + v + '"' + (v === st ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></div>' +
      '<div class="field"><span class="field-label">Swipe order</span><p class="hint" style="margin:0 0 6px">Swipe left for the next page, right for the one before. Untick a page to skip it when swiping.</p><div class="pglist">' +
      order.map((v, k) => '<div class="pgrow' + (off.has(v) ? ' off' : '') + (v === st ? ' start' : '') + '"><label class="chk"><input type="checkbox" data-pgon="' + v + '"' + (off.has(v) ? '' : ' checked') + '> ' + PAGE_NAME[v] + (v === st ? ' <span class="pgtag">Opens here</span>' : '') + '</label><span class="spacer"></span>' +
        '<button type="button" class="iconbtn" data-pgmove="' + v + ':-1"' + (k === 0 ? ' disabled' : '') + ' aria-label="Move ' + PAGE_NAME[v] + ' up">' + I.chev + '</button><button type="button" class="iconbtn down" data-pgmove="' + v + ':1"' + (k === order.length - 1 ? ' disabled' : '') + ' aria-label="Move ' + PAGE_NAME[v] + ' down">' + I.chev + '</button></div>').join('') + '</div></div>' +
      '<div class="pgpreview">' + (i < 0 ? 'Your opening page is skipped when swiping, so swiping starts from whichever included page you are on.'
        : 'From <b>' + PAGE_NAME[st] + '</b>: swipe right → <b>' + (left ? PAGE_NAME[left] : 'nothing') + '</b>, swipe left → <b>' + (right ? PAGE_NAME[right] : 'nothing') + '</b>.') + '</div>' +
      '<p class="hint">These settings are just for this device, so your phone and computer can differ.</p><button type="button" class="linkbtn" data-pgreset="1">Back to the standard order</button></div></div>';
  }
  function openPages() { const el = $('#sheet'); el.innerHTML = pagesSheetHtml(); el.hidden = false; }
  function bindPages() {
    const el = $('#sheet');
    const redraw = () => { save(); el.innerHTML = pagesSheetHtml(); };
    el.addEventListener('click', e => {
      const mv = e.target.closest('[data-pgmove]');
      if (mv) { const [v, d] = mv.dataset.pgmove.split(':'); const { order, off } = swipeOrder(); const i = order.indexOf(v), j = i + Number(d); if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; S.settings.swipe = { order, off: [...off] }; redraw(); return; }
      if (e.target.closest('[data-pgreset]')) { delete S.settings.swipe; S.settings.startView = 'calendar'; redraw(); }
    });
    el.addEventListener('change', e => {
      if (e.target.dataset.pgon) { const { order, off } = swipeOrder(); e.target.checked ? off.delete(e.target.dataset.pgon) : off.add(e.target.dataset.pgon); S.settings.swipe = { order, off: [...off] }; redraw(); }
      if (e.target.id === 'pgStart') { S.settings.startView = e.target.value; redraw(); }
    });
    $('#menu').addEventListener('click', e => { if (e.target.closest('[data-mact="pages"]')) { e.stopPropagation(); ui.menu = null; renderMenu(); openPages(); } }, true);
  }

  // Typing a year into a date box: Chrome reports each digit as a whole date ("2" = year 0002), and saving that
  // redraws the panel and throws away the rest of the year. Ignore dates before 1900 until the year is complete.
  ['change', 'input'].forEach(type => document.addEventListener(type, e => {
    const el = e.target;
    if (el && el.type === 'date' && el.value && Number(el.value.slice(0, 4)) < 1900) e.stopImmediatePropagation();
  }, true));

  /* ---------- import a calendar file (.ics) ---------- */
  // Events come in as Tally events (with their notes, place and reminder). Each keeps the file's id (icsUid) and the
  // calendar's name (icsFrom), so importing a newer version of the same file updates them instead of adding copies.
  // A timed event that runs past midnight stays on the day it starts; the end time goes in its notes.
  function parseIcs(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    const cal = { name: '', events: [] }; let ev = null, inAlarm = false;
    const unesc = v => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    for (const line of lines) {
      const m = line.match(/^([A-Za-z0-9-]+)((?:;[^:]*)?):(.*)$/); if (!m) continue;
      const name = m[1].toUpperCase(), params = m[2] || '', val = m[3];
      if (name === 'BEGIN' && val === 'VEVENT') { ev = {}; continue; }
      if (name === 'END' && val === 'VEVENT') { if (ev && ev.start) cal.events.push(ev); ev = null; continue; }
      if (name === 'BEGIN' && val === 'VALARM') { inAlarm = true; continue; }
      if (name === 'END' && val === 'VALARM') { inAlarm = false; continue; }
      if (!ev) { if (name === 'X-WR-CALNAME') cal.name = unesc(val).trim(); continue; }
      if (inAlarm) { if (name === 'TRIGGER' && !/VALUE=DATE-TIME/i.test(params) && ev.alarm == null) ev.alarm = icsDur(val); continue; }
      if (name === 'SUMMARY') ev.title = unesc(val).trim();
      else if (name === 'DESCRIPTION') ev.desc = unesc(val).trim();
      else if (name === 'LOCATION') ev.loc = unesc(val).trim();
      else if (name === 'UID') ev.uid = val.trim();
      else if (name === 'RRULE') ev.rrule = val;
      else if (name === 'STATUS' && /CANCELLED/i.test(val)) ev.cancelled = true;
      else if (name === 'DTSTART' || name === 'DTEND') {
        const tz = (params.match(/TZID=([^;:]+)/i) || [])[1], allDay = /VALUE=DATE(?!-)/i.test(params) || /^\d{8}$/.test(val);
        ev[name === 'DTSTART' ? 'start' : 'end'] = icsTime(val, tz && tz.replace(/^"|"$/g, ''), allDay);
      }
    }
    return cal;
  }
  function icsDur(v) { // "-PT2H" → minutes before (positive)
    const m = v.match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i); if (!m) return null;
    const mins = (+m[2] || 0) * 10080 + (+m[3] || 0) * 1440 + (+m[4] || 0) * 60 + (+m[5] || 0);
    return m[1] === '-' ? mins : -mins;
  }
  // A time in the file, turned into this computer's local date and time
  function icsTime(v, tz, allDay) {
    const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
    const [y, mo, d, h, mi] = [+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0)];
    if (allDay || !m[4]) return { allDay: true, date: m[1] + '-' + m[2] + '-' + m[3] };
    let ms;
    if (m[7]) ms = Date.UTC(y, mo - 1, d, h, mi);
    else if (tz) {
      try { // wall time in that zone → the moment it is
        const guess = Date.UTC(y, mo - 1, d, h, mi);
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess)).map(x => [x.type, x.value]));
        const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
        ms = guess - (shown - guess);
      } catch (e) { ms = new Date(y, mo - 1, d, h, mi).getTime(); }
    } else ms = new Date(y, mo - 1, d, h, mi).getTime();
    const L = new Date(ms);
    return { allDay: false, date: D.toISO(L), time: String(L.getHours()).padStart(2, '0') + ':' + String(L.getMinutes()).padStart(2, '0'), ms };
  }
  function icsRecur(rr, startISO) {
    if (!rr) return null;
    const f = (rr.match(/FREQ=(\w+)/i) || [])[1], n = +((rr.match(/INTERVAL=(\d+)/i) || [])[1] || 1), d = D.fromISO(startISO);
    const freq = { DAILY: 'day', WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' }[(f || '').toUpperCase()];
    return freq ? { freq, interval: n, anchorDay: d.getDate() } : null;
  }
  let icsPending = null;
  function icsToItems(cal) {
    return cal.events.filter(e => !e.cancelled && e.start && e.start.date).map((e, k) => {
      const s = e.start, en = e.end; const it = { uid: e.uid || ('noid:' + (e.title || '') + s.date + (s.time || '')), title: e.title || 'Untitled event', due: s.date, time: s.allDay ? null : s.time, notes: '', alarm: e.alarm, recur: icsRecur(e.rrule, s.date), on: true, k };
      if (s.allDay && en && en.allDay) { const last = D.toISO(D.addDays(D.fromISO(en.date), -1)); if (last > s.date) it.end = last; }
      const extra = [];
      // the end time goes in the notes ("until 11:59pm" says nothing, so that one is left out)
      if (!s.allDay && en && !en.allDay && !(en.date === s.date && en.time >= '23:59')) { const mins = Math.round((en.ms - s.ms) / 60000); extra.push('Until ' + D.fmtTime(en.time) + (en.date !== s.date ? ' (next day)' : '') + (mins > 0 ? ', ' + (mins >= 60 ? Math.floor(mins / 60) + 'h' + (mins % 60 ? ' ' + (mins % 60) + 'm' : '') : mins + 'm') : '')); }
      if (e.loc) extra.push('Place: ' + e.loc);
      it.notes = [extra.join('\n'), e.desc || ''].filter(Boolean).join('\n\n');
      if (e.rrule && !it.recur) it.notes += (it.notes ? '\n\n' : '') + '(Repeats in the original calendar; imported once.)';
      return it;
    }).sort((a, b) => (a.due + (a.time || '')).localeCompare(b.due + (b.time || '')));
  }
  function icsSheetHtml() {
    const p = icsPending, n = p.items.filter(x => x.on).length;
    const have = new Map(S.tasks.filter(t => t.icsUid).map(t => [t.icsUid, t]));
    const gone = p.cal ? S.tasks.filter(t => t.icsFrom && t.icsFrom === p.cal && !p.items.some(x => x.uid === t.icsUid)) : [];
    const row = it => { const d = D.fromISO(it.due); return '<label class="icsrow' + (it.on ? '' : ' off') + '"><input type="checkbox" data-icson="' + it.k + '"' + (it.on ? ' checked' : '') + '><span class="icsd">' + D.WD_LONG[d.getDay()].slice(0, 3) + ', ' + D.MON_SHORT[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== new Date().getFullYear() ? ', ' + d.getFullYear() : '') + '</span><span class="icst">' + (it.time ? D.fmtTime(it.time) : it.end ? 'to ' + D.dueLabel(it.end) : 'All day') + '</span><span class="icsn">' + esc(it.title) + (have.has(it.uid) ? ' <em>update</em>' : '') + '</span></label>'; };
    return '<div class="sheet narrow" role="dialog" aria-modal="true" aria-labelledby="icsTitle"><div class="sheet-head"><h2 id="icsTitle">Import ' + esc(p.cal || p.file) + '</h2><button type="button" class="iconbtn" data-close="1" aria-label="Close">' + I.x + '</button></div><div class="sheet-body">' +
      (p.items.length ? '<p>' + p.items.length + ' event' + (p.items.length === 1 ? '' : 's') + ' in the file. Untick any you don’t want. They come in as events, with their notes and reminders.' + (p.items.some(x => have.has(x.uid)) ? ' Ones marked <em>update</em> are already in Tally and will be updated.' : '') + '</p>' +
        '<div class="icsall"><button type="button" class="linkbtn" data-icsall="1">Tick all</button> · <button type="button" class="linkbtn" data-icsall="0">Untick all</button></div><div class="icslist">' + p.items.map(row).join('') + '</div>' : '<p>No events found in this file.</p>') +
      (gone.length ? '<label class="chk icsgone"><input type="checkbox" id="icsGone"' + (p.dropGone !== false ? ' checked' : '') + '> Also remove ' + gone.length + ' event' + (gone.length === 1 ? '' : 's') + ' from an earlier import of “' + esc(p.cal) + '” that ' + (gone.length === 1 ? 'is' : 'are') + ' no longer in this file</label>' : '') +
      '<p class="hint">Events Tally sends to Outlook include these too, so there’s no need to import the same file into Outlook as well.</p>' +
      '<div class="row" style="gap:8px;margin-top:10px"><button type="button" class="chipbtn solid" data-icsgo="1"' + (n || gone.length ? '' : ' disabled') + '>Import ' + n + ' event' + (n === 1 ? '' : 's') + '</button><button type="button" class="chipbtn" data-close="1">Cancel</button></div></div></div>';
  }
  function openIcsPicker() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.ics,text/calendar'; inp.hidden = true; document.body.appendChild(inp);
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      try {
        const cal = parseIcs(await f.text());
        icsPending = { file: f.name, cal: cal.name || f.name.replace(/\.ics$/i, ''), items: icsToItems(cal) };
        const el = $('#sheet'); el.innerHTML = icsSheetHtml(); el.hidden = false;
      } catch (e) { toast('That file couldn’t be read as a calendar.'); }
    });
    inp.click();
  }
  function doIcsImport() {
    const p = icsPending; if (!p) return; snapshot();
    const byUid = new Map(S.tasks.filter(t => t.icsUid).map(t => [t.icsUid, t]));
    let added = 0, updated = 0, removed = 0;
    for (const it of p.items.filter(x => x.on)) {
      let t = byUid.get(it.uid);
      if (t) updated++; else { t = newTask({ type: 'event', listId: 'inbox', icsUid: it.uid }); added++; }
      Object.assign(t, { title: it.title, due: it.due, time: it.time, notes: it.notes, recur: it.recur, icsFrom: p.cal });
      if (it.end) t.end = it.end; else delete t.end;
      t.reminder = it.alarm != null && it.time ? D.toLocalDT(new Date(D.parseLocalDT(it.due + 'T' + it.time).getTime() - it.alarm * 60000)) : null; t.remindedFor = null;
    }
    const chk = $('#icsGone');
    if (chk && chk.checked) S.tasks.filter(t => t.icsFrom === p.cal && !p.items.some(x => x.uid === t.icsUid)).forEach(t => { trashTask(t); removed++; });
    icsPending = null; closeSheet(); save(); render();
    toast([added && added + ' added', updated && updated + ' updated', removed && removed + ' removed'].filter(Boolean).join(', ') + (added + updated + removed ? '' : 'Nothing imported'), true);
  }
  function bindIcs() {
    const el = $('#sheet');
    el.addEventListener('change', e => { if (!icsPending || !$('#icsTitle')) return; if (e.target.dataset.icson != null) { icsPending.items[icsPending.items.findIndex(x => x.k === +e.target.dataset.icson)].on = e.target.checked; el.innerHTML = icsSheetHtml(); } if (e.target.id === 'icsGone') icsPending.dropGone = e.target.checked; });
    el.addEventListener('click', e => {
      if (!icsPending || !$('#icsTitle')) return;
      const a = e.target.closest('[data-icsall]'); if (a) { icsPending.items.forEach(x => x.on = a.dataset.icsall === '1'); el.innerHTML = icsSheetHtml(); return; }
      if (e.target.closest('[data-icsgo]')) doIcsImport();
    });
    $('#menu').addEventListener('click', e => { if (e.target.closest('[data-mact="icsimport"]')) { e.stopPropagation(); ui.menu = null; renderMenu(); openIcsPicker(); } }, true);
    $('#menu').addEventListener('click', e => { if (e.target.closest('[data-mact="outlook"]')) { e.stopPropagation(); ui.menu = null; renderMenu(); openOutlook(); } }, true);
  }

  /* ---------- boot ---------- */
  (async () => {
  await loadStored(); persistLocal(); applyTheme(); applyTypeColors();
  ui.view = startView(); // Settings → Pages & swiping
  bind(); if (isPhone()) $('#qa').placeholder = 'Add a task'; updatePreview(); render();
  const runReminders = () => { nativeSchedule(); return loadPushed().then(checkReminders, checkReminders); };
  runReminders(); setInterval(runReminders, 15000);
  refreshNews(); setInterval(() => { refreshNews(); if ($('#newsBox')) drawNews(); }, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshNews(); });
  bindSide();
  if (PHONE_MQ && PHONE_MQ.addEventListener) PHONE_MQ.addEventListener('change', () => refreshNews());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) runReminders(); });
  // Opened from a notification: show that task
  const openTask = id => { if (!id || !taskById(id)) return; if (isMsg(taskById(id))) { showMsg(taskById(id)); return; } ui.dayPanel = null; ui.awayPanel = false; ui.selected = id; ui.confirmDelete = false; document.querySelector('.app').classList.remove('nav-open'); render(); };
  // The Done / Snooze buttons on a notification
  function notifAction(act, id) {
    const t = taskById(id); if (!t) return;
    if (act === 'done' && isMsg(t)) dropMsg(t, 'Marked as replied');
    else if (act === 'done') { if (!t.done && !t.type) completeTask(t); else toast('Already done'); }
    else if (act === 'snooze') { const d = new Date(Date.now() + 60 * 60000); d.setSeconds(0, 0); snapshot(); clearReminder(t); t.reminder = D.toLocalDT(d); t.remRule = null; t.remindedFor = null; save(); render(); toast('Snoozed until ' + D.fmtTime(t.reminder.slice(11)), true); }
    const i = alarmQueue.indexOf(id); if (i >= 0) { alarmQueue.splice(i, 1); renderAlarm(); }
  }
  // Android app: tapping a phone notification (or its Done / Snooze button)
  if (NATIVE_LN) try { NATIVE_LN.addListener('localNotificationActionPerformed', a => { const id = a && a.notification && a.notification.extra && a.notification.extra.id; if (!id) return; if (a.actionId === 'done' || a.actionId === 'snooze') notifAction(a.actionId, id); else { openTask(id); setTimeout(() => openTask(id), 2500); } }); } catch (e) { }
  try {
    const qs = new URLSearchParams(location.search), q = qs.get('open'), act = qs.get('act');
    if (q) { history.replaceState(null, '', location.pathname); if (act) notifAction(act, q); else { openTask(q); setTimeout(() => openTask(q), 2500); } }
  } catch (e) { }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.tallyOpen) openTask(e.data.tallyOpen);
    if (e.data && e.data.tallyAct) notifAction(e.data.tallyAct, e.data.id);
    if (e.data && e.data.tallyClear) { const i = alarmQueue.indexOf(e.data.tallyClear); if (i >= 0) { alarmQueue.splice(i, 1); renderAlarm(); } } // dealt with on another device
  });
  setTimeout(() => refreshOutlook(), 1500); setInterval(() => refreshOutlook(), 30 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshOutlook(); });
  rollEvents(); purgeTrash(); refreshHolidays(); setInterval(() => { rollEvents(); purgeTrash(); updateBadge(); refreshHolidays(); uploadPending(); gcFiles(); runOcr(); autoExpiryScan(); }, 3600000);
  bindMoreDrag(); setTimeout(dropReview, 5000); bindNotes(); bindJournal(); bindPay(); bindKorean(); bindMsgs(); if (SP_ON) bindSpend(); if (INS_ON) bindInsurance(); if (WI_ON) bindWish(); if (IV_ON) bindInvest(); setupCalFit(); bindNoteLists(); bindWaiting(); bindPages(); bindIcs(); setTimeout(gcFiles, 60000); setTimeout(runOcr, 20000); setTimeout(() => {
    let ch = 0;
    const gone = S.tasks.filter(t => (t.renewFor && !t.expFor && !t.done) || (isNote(t) && !(t.attachments || []).length && !(isMeet(t) && mName(t)) && parseOutline(t.notes).every(l => !l.text.trim()))); // separate "Renew …" tasks; journal entries left completely blank
    if (gone.length) { S.tasks = S.tasks.filter(t => !gone.includes(t)); ch++; }
    S.tasks.forEach(t => { if (isMeet(t) && !t.time) { const was = t.meet; splitMeetTime(t); if (t.meet !== was) ch++; } });
    S.tasks.forEach(t => { if ((t.expFor || t.waiting) && t.reminder && /T09:00$/.test(t.reminder) && t.remindedFor !== t.reminder) { t.reminder = t.reminder.slice(0, 10) + AM; ch++; } });
    S.tasks.forEach(t => {
      if (t.expFor && t.notes && /^Expiry date of /.test(t.notes)) { t.notes = ''; ch++; }
      if (isPaper(t) && (t.renew || t.reminder)) { if (t.renew && t.lead === undefined) t.lead = t.renew.days; delete t.renew; delete t.reminder; delete t.remindedFor; if (t.expires) placeExpTask(t); ch++; }
      if (isPaper(t) && t.expires && expTask(t) && expTask(t).lead === undefined) { placeExpTask(t); ch++; }
      if (isPaper(t) && t.expires && expTask(t) && expTask(t).title !== docName(t) + ' expires') { placeExpTask(t); ch++; } // names follow the current naming rules
    });
    if (ch) { save(); render(); }
    S.tasks.filter(t => isNote(t) && t.due >= todayISO() && !isMeet(t)).forEach(n => { if (commitEvents(n)) ch++; }); // today's and upcoming journal lines with a time go on the calendar
    if (ch) { save(); render(); }
    autoExpiryScan(); expiredNotice(); }, 4000); setTimeout(weeklyBackup, 90000); setInterval(weeklyBackup, 3600000); setTimeout(weeklyLocal, 20000); setInterval(weeklyLocal, 3600000);
  if (/[?&]share=1/.test(location.search)) { history.replaceState(null, '', location.pathname); takeShared(); }
  if (KO_ON && /[?&]ko=/.test(location.search)) koFromLink();
  if (/[?&]task=/.test(location.search)) taskFromLink();
  startLock();
  setTimeout(sideMigrate, 8000);
  startSync();
  })(); // end of start-up (waits for the saved data)
})();
