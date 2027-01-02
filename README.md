# Tally

A personal to-do app to replace Microsoft To Do: lists in groups, quick add in plain English ("pay rent every 1st 9am #bills"), repeating tasks, reminders, My Day, Upcoming and a calendar. Installs as an app on Windows (Chrome or Edge) and Android (Chrome).

## How it's built
- `src/` — the source: `parser.js` (quick-add language and date math), `app.js` (the app), `app.css`, `shell.html`.
- `node build.js` combines them into `index.html` (and copies the Wishlist scanner to `scan.js`), the files that get served. **Vercel runs it on every deploy** (`buildCommand` in `vercel.json`), so `index.html` and `scan.js` are not kept in the repo (`.gitignore`): a change only touches `src/`, and two pull requests no longer clash over the built file. Run it yourself only to try the app locally.
- What changed and when: each pull request says it; older notes are in `docs/CHANGES.md`. Don't add dated change notes to this README.
- `manifest.webmanifest`, `sw.js`, `icons/` — make it installable and usable offline.

## Status
- Done: lists, groups, headings inside lists, per-list sort, start dates, events (incl. multi-day, color-coded), day notes, quick add, repeats, reminders, calendar view (finished tasks show on the day you ticked them off; drag across days to add a multi-day event; the day panel has its own add-an-event box), search, right-click task menu, multi-select (Ctrl/Shift-click), drag to move/reorder, keyboard shortcuts, My Day suggestions, Completed history, Recently deleted (30 days), taskbar badge, clickable links in notes, [[links]] shown in the link color while writing in the journal, task and note titles, task notes and note bodies (click one to open its page; Ctrl+click while typing on that line), 32 color themes (15 "bold" ones that also change fonts, borders and shapes, plus Hanji and Paper with small touches of their own: `src/skins.css`), backup/restore.
- Sync between computers via Supabase (sign in with an email link). Live updates, works offline and catches up.
- Phone layout (≤600px wide): add box docked at the bottom, compact month calendar with dots and the picked day's agenda (swipe to change months), full-screen task panel, menus as bottom sheets, Back button closes panels.
- Reminders when the app is closed: web push. `api/push.js` sends them; Supabase's pg_cron calls it every minute. One-time setup at `/setup-push.html` (makes the keys in your browser, gives the Vercel values and the Supabase SQL). Without that setup, reminders still work while the app is open.
- Outlook meetings in the calendar (read-only, per device): Settings → Show my Outlook meetings → paste Outlook's published ICS link. `api/outlook.js` reads it (Outlook/Google links only) and `api/_outlook.js` expands repeats, skipped and moved meetings, and Windows time-zone names.
- Dismissing a reminder on one device clears it on the others (`/api/push` `{dismiss}`); notifications have Done and Snooze 1 hour buttons.
- Texts in My Day: Settings → Texts in My Day. The Tally Android app posts each new SMS to `/api/msg?t=<token>` (`api/msg.js`, reading and sorting in `api/_msg.js`; one-time codes dropped). `msg_in` (`supabase/messages.sql`, run once) files one `type:'msg'` item per sender with a nudge an hour later (overnight → 6am). People: "Reply to …" at the top of My Day (Replied / Make a task); businesses: folded "Other texts", removed after 7 days.
- Bank texts that aren't spending (original site only): a bank sends offers and spending from one number, so its texts are judged one by one (`ignoreText` in `src/spend.js`, `junkScan` in `src/app.js`). **Ignore all but spending** on a bank's text sends the rest to Cleared; texts like ones you cleared before go there too, ones like those you kept, made a task of or brought back stay. Spending is never ignored; declined, due, blocked and card or account texts only when you press Ignore on that kind. Remembered in `appcfg` as `cfg.msgLearn`.
- Spending (original site only, `features: ['spending']` in `api/_cfg.js`): personal expenses, separate from Payments. Bank texts that arrive as "Other texts" are read by `src/spend.js` (`parseBank`; Emirates NBD card purchases, account debits and credits, fees) and become `type:'spend'` items with ids from the text (no doubles across devices). Each card or account is marked once as Personal or Work (work texts are skipped). Cash: the add row on the Spending page (amount, what, category guessed from what you type, paid with, date). Only spending is tracked (money-in texts are skipped). Chart: the last 6 months stacked by category, same style as Payments. Settings live in one `spendcfg` item (accounts, learned shop → category). Statements: Bank of America card CSV and Emirates NBD account PDF (see December 7).
- Jot (`jot-app/`): the sticky-note program for Windows, its own installer (`.github/workflows/jot-app.yml`, release `jot`) and its own updates, signed with the same key as Tally. Notes stay on the computer (`notes.json` in `%APPDATA%\app.tally.jot`, never in the repo or Supabase). **Send to Tally** leaves a file in Tally's own folder (`%APPDATA%\app.tally.desktop\jot-inbox`); Tally for Windows looks every 2 seconds (`jot_list`, `jot_done`), the page makes the tasks (`window.tallyJot`, `'jot'` in `api/_cfg.js`) and deletes the file, and then the note goes. Checks: `node tests/jot.test.js`, `cargo test` in `jot-app/src-tauri`.
- Calendar link: Settings → Show tasks in Outlook or Google. `/feed/<token>.ics` (also `-work`/`-personal`) served by `api/feed.js`; needs `supabase/feed.sql` run once.
- Claude connector (original site only, `claude` in `api/_cfg.js`): Settings → Connect Claude makes a private key; `/mcp` (`api/mcp.js`, tools in `api/_mcp.js`) lets Claude read and change tasks and calendar events. `supabase/claude.sql` (run once) enforces the limits in the database: only plain tasks and events, never tasks made from Staff or Insurance, only listed fields, no permanent deletes, and no overwriting something changed meanwhile. A new private kind of item is safe as long as it has its own `type`; a plain task that carries private data must be added to `claude_staff`.
- Staff (original site only): a person's page starts with one slim line; everything else is on its sub page, **Staff details**. The visa and Emirates ID share one expiry; two different dates are flagged as a mistake. ID numbers and private details are locked with the Payments passphrase. Paste a list reads Excel or SharePoint rows by their headings (`src/staff.js`, `tests/staff.test.js`) and only fills blanks unless told to replace. **Missing info** on the Staff page lists what isn't filled in (`TallyStaff.missing`; documents only for DULSCO), with snooze; it never makes tasks or reminders.
- Uncluttered pages: a page shows its numbers and lists. Its other buttons and what the numbers mean are in its **More** menu (`moreMenu` in `src/app.js`), sections used now and then start folded (`foldSec`, keys starting with `f-` are remembered per device), and in the task and event panel only what's set shows, the rest under **More options** (`dFold`). **A new import, export, setting or explanation goes in one of these, not on the page.**
- Boxes: a number at the top of a page (`pbox` in `src/app.js`) opens the list it counts (`ui.box`, `boxOn`, `boxPage`), with Back returning to the page. **A new box should open its list too.**
- Staff by project: a person's `site` is the name of their project or of a part of it; the projects and their parts (Downtown → TDF, BK, Opera) are in `appcfg` as `cfg.staffProj` (`projects`, `place`, `editProjects` in `src/staff.js`).
- Payslips (`openPayslip` in `src/app.js`, drawn by `src/payslip.js`): a PDF, one page per pay period, for one person, from payrolls already paid. Opened from Staff details or a person in Payroll. Company, logo and bank details are entered once and kept locked in `paycfg.slip`. **This repo is public: none of them in it, tests included.**
- Salaries (a tab in Payments): everyone on the roster today with start date, length of service, visa sponsor, yearly salary, housing and total, with the payroll total; **Copy for Excel or email** copies it as a table. Nothing is typed there: it's worked out from the roster, the salary history and Staff (`salRows` in `src/app.js`).
- BK Orders (original site only, `bk` in `api/_cfg.js`): the BK Tracker, moved in December 2026. Built around what was ordered, delivered and outstanding, and for how long: Outstanding (the page it opens on), Orders, Deliveries, with problems, invoices, documents, parts, shipping's list and history under More. Code in `src/bk` (built into `bk.html`, shown in a frame that only loads when you open the page), tables `bk_*` from `supabase/bk.sql` (run once; every change is kept in `bk_history`). Worked out, never typed: outstanding = ordered − shipped. A backup file (gear → Download a full backup) can be brought into an empty BK Orders. **This repo is public: no real order data in it, examples included.**
- Paste (original site only, `apptpaste` in `api/_cfg.js`): copy an appointment message from anyone and click **Paste** in the add box. `src/appt.js` finds the date, time and name wherever they are in the text (day first for 05/01/2027, with the other reading offered); a form opens to check before it's saved. All on the device.
- The viewer (`openLightbox` in `src/app.js`): every file opens inside Tally. Photos, PDFs (drawn page by page with pdf.js, words selectable), video, sound, Word (`vendor/docx`, loaded only when a .docx is opened), Excel (`src/sheet.js`), CSV and text; anything else shows its name and a Download button. `kindOf` decides which.
- Mulkiyas (UAE vehicle licenses, `isCarCard`): only the date on the Exp. Date line counts (`carExpiry`), never the insurance or registration date. The dates sit in a table the text reader trips over, so these photos get a closer look (`ocrCarCard`). Several in one document or note: one date, name and task each (`expDocs` with `car: true`). A date that can't be read is listed at the top of Notes and Important Documents until it's typed in (`undatedBanner`).
- Dragging files out (Tally for Windows only): a picture, file tile, file row, whole card (all its files), or the file name in the viewer, into an email, WhatsApp or a folder. `dragFilesOut` in `src/app.js` hands a copy to the program (`drag_put`), which starts Windows' own drag (`drag_out`); copies are removed after an hour. Anything new that shows a file should be draggable too (`DRAGS`, `dragPick`).

## Copies stay bare bones
Copies of Tally (Byron's and any other) show only the base sidebar: My Day, Calendar, All tasks, Notes, Journal. Payments, Spending, Korean, Shifts, Vacation and ONI are original-site only (`api/_cfg.js` `ORIGINAL_ONLY`), with no setting to turn them on in a copy. **Rule: anything new that isn't part of the base goes behind a feature name in `ORIGINAL_ONLY`.**

## Your own copy
A copy needs its own Supabase project. In Vercel → Settings → Environment Variables, set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (Supabase → Project Settings → API Keys), then redeploy. Without them, sync stays off; a copy never uses the original project. Then follow the steps below with your own address in place of `tally-ntqo.vercel.app`.

## Sync setup (one time, in Supabase)
1. SQL Editor → run `supabase/schema.sql`.
2. Authentication → URL Configuration: Site URL `https://tally-ntqo.vercel.app`, add redirect URL `https://tally-ntqo.vercel.app/**`.
3. Sign-in uses the email link (editing email templates needs custom SMTP, so the default template is used).
4. SQL Editor → run `supabase/storage.sql` (private `attachments` bucket for note photos and PDFs; each user can only reach their own folder).

`vendor/supabase.js` is @supabase/supabase-js 2.118.0 (UMD build). `vendor/pdf.min.mjs` + `pdf.worker.min.mjs` are pdfjs-dist 6.4.299 (Apache-2.0), used for PDF previews. It loads only when needed. `vendor/ocr/` is tesseract.js 7 + tesseract.js-core 7 (Apache-2.0) with English `eng.traineddata` (4.0.0_best_int, uncompressed), used to read text in photos for search (computers only, in the background).

Saving on the device: IndexedDB `tally-data` (keys `tally.v1` = your data, `tally.sync.v1` = sync bookkeeping), moved over from localStorage on first start. A failed save shows a red banner and retries. Edits made on two devices at once are merged field by field; a push that would delete more than a quarter of your items asks first.

Notes: stored as items with `type:'note'`. Photos and PDFs live in IndexedDB (`tally-files`) on each computer and in Supabase Storage at `attachments/<user id>/<file id>` (`_t` = preview). Photos are resized to 2400px on the way in.

## Keyboard
`Ctrl K` / `Q` add a task · `/` or `Ctrl F` search · `↑ ↓` (or `J K`) move between tasks · `Space` / `X` complete · `Delete` delete · `Ctrl Z` undo · `?` typing examples · `Esc` close · mouse side buttons or `Alt ←` / `Alt →` back and forward through pages

## Tests
`node tests/parser.test.js` checks the quick-add language (dates, repeats, tags, start dates, reminders).
`node tests/appt.test.js` checks reading pasted appointment messages.
`node tests/expiry.test.js` checks finding expiry dates in the text of cards and documents.
`node tests/push.test.js` checks which reminders the server sends and when (time zones, per-device settings, no repeats, clearing on other devices).
`node tests/outlook.test.js` checks reading Outlook's calendar (repeats, exceptions, time zones).
`node tests/salary.test.js` checks salary history: pay on a given day, raises and last days in the middle of a pay period.
`node tests/korean.test.js` checks Korean flashcards (reading card lines, scheduling, streaks).
`node tests/oni.test.js` checks the ONI ranch planner (amounts per cycle, chosen steps, building counts).
`node tests/spend.test.js` checks reading bank texts and the Spending add box.
`node tests/staff.test.js` checks reading pasted staff lists and matching names.
`node tests/watch.test.js` checks news alerts (what counts as serious, merging the same story, keywords).
`node tests/msg.test.js` checks reading and sorting texts from the phone (broken JSON, one-time codes, people vs businesses, only SMS accepted).

## Notes, Documents, locks, backups
- Notes (`type:'note'`) and Documents (`type:'doc'`: holder, number, expires) are task rows. Any item can have `attachments`.
- Notes work like Google Keep: "Take a note…" opens a fresh note (closed empty, it's removed), `color` (one of `NCOLORS`, a light and a dark shade), `labels` (array of names; filter chips above the grid), hover buttons on cards, and pop-ups for colors, labels and More (`bindKeep`). The viewer zooms photos and drawn PDF pages (`lbz`: wheel, pinch, double-click/tap, + − 0).
- Downloads in the Windows program go through its `save_download` command (Downloads folder, then File Explorer shows the file); the Android app uses `TallyFiles.save`.
- Expiry: setting `expires` sets `reminder` to the next of 60/30/7/0 days before at 9am; after each fires the app moves `reminder` on (server push needs no SQL change).
- Locked items: `locked:true`, `sealed` = AES-GCM(JSON {body, items, number, texts}) with a PBKDF2 key from the passphrase; the `vault` row holds salt + check. Locked files are stored and uploaded encrypted (`enc:true`). Auto-locks after 10 min idle / 5 min hidden.
- Weekly backup: `attachments/<uid>/backups/YYYY-MM-DD.json`, last 8 kept (Settings → Automatic backups). Unreferenced files are removed from Storage after 30 days.
- Android share sheet: manifest `share_target` → POST `/share-in` handled by sw.js (cache `tally-share`) → app opens `?share=1` and makes a note.

## Korean flashcards (original site only)
- Shown only where `/config.js` lists `features: ['korean']`: the original site by default (`api/_cfg.js` `featuresFor`); copies never get it. Even there it only shows while signed in (sync on). Works on the phone too.
- Cards are items with `type:'kocard'` (title = the Korean; `ko` = meaning, example line, source, note, tally count, known, schedules). Settings and the daily review log are one item `kocfg`. They sync like everything else and stay out of task lists, search and the calendar.
- Spaced repetition like Anki (Again / Hard / Good / Easy, new cards per day), in `src/korean.js`. "I know this" (K) on a new card takes it out of reviews. Optional English → Korean direction per card.
- Word packs, added one pack at a time. Small hand-made ones in `src/korean-packs.js` (about 490 cards). Big ones in `korean/*.json` (about 7,000 cards: intermediate, idioms, common advanced, beginner; conversational only: technical, formal and old-fashioned words left out, see `tools/ko_drop_words.json` and `tools/ko_keep_idioms.json`), loaded only when added, built by `tools/build_ko_packs.py` from NIKL's 한국어기초사전 (국립국어원, CC BY-SA 2.0 KR: meanings and example sentences) ordered by NIKL's 한국어 학습용 어휘 목록 frequency rank (KOGL type 1). The `korean/` files are under CC BY-SA 2.0 KR.
- Quick sort: new words one at a time, K = I know it, L = learn it (Space shows the meaning, Z goes back); "All known" for the rest of one pack.
- Cards without a meaning: "Copy for Claude" copies them with instructions; "Paste meanings" reads `Korean = meaning | note` lines back.
- Tap a word in a card's line (in reviews or the card) to make it its own card, with the line as its example.
- When a pack's list changes (its `v` in `src/korean-packs.js`), the Korean page offers to remove the words taken out (not ones you tallied or made notes on).
- Reset progress: every card back to new, streak cleared (cards, meanings, tally marks stay).
- "+ Tally" bookmark (drag it from the Korean page): on Netflix or YouTube it takes the subtitle on screen and the show's name and opens `/?ko=<line>&src=<show>&from=<site>`, which fills in the add boxes. Enter with no word saves the whole line.
- Paste a YouTube transcript (…more → Show transcript) or open an .srt/.vtt file, tap the lines you didn't catch, and they become cards.
- Add on the Korean page with four boxes (Korean, English, the full line, show; the main add box is hidden there), or from other pages with `ko:` in front in the add box: `ko: 어차피 = anyway | 어차피 늦었으니까 천천히 가자 #Squid Game`. A word you already have gets a tally mark instead. A word list can be pasted too.
- Audio uses the device's own Korean voice (speechSynthesis), male when there is one (Edge on Windows: InJoon). The choice is saved per device.
- My Day shows "Korean · N cards to review" when cards are due.

## News alerts (original site only)
- More → News alerts: serious news near your places, major world news, and keywords. `features: ['newsalerts']`, signed in only. Places and keywords are synced (`cfg.newsAlerts` in the `appcfg` item).
- `api/_watchfeeds.js` reads the feeds (Google News searches, BBC, Al Jazeera, The National, The Guardian) and `api/_watch.js` sorts them, so the rules can change without a new app. Near you: one known outlet, or any two. World: two outlets, one of them known. `node tests/watch.test.js`.
- Only the Android app alerts (`NewsService.java`, a foreground service, asks every 2–15 minutes). One alert rings, then more of the same kind arrive without a sound for 10 minutes (30 for world news). If no check works for 15 minutes it says so. Computers never pop up.
- It reads news sites, so it is always later than the government's own phone alerts.

## Payments (original site only)
- Shown only where `/config.js` lists `features: ['payments']`: the original site by default (`api/_cfg.js` `featuresFor`); copies never get it.
- Always locked: payments are items with `type:'payment'`; the roster, repeating payments and bank balance are one item `paycfg`. Everything is in `body`, sealed with the locked-items passphrase before saving or syncing. No payment data is ever in this repo (not in tests or comments either).
- Columns follow the cash-flow sheet: Date, Vendor/Customer, Check #, Project, Description, Deposit, Check, Balance, notes.
- Tabs: To pay (payrolls grouped), Payroll, Forecast, Chase, All.
- Payroll: roster imported from the payroll list (Name … Housing Allowance), yearly USD; each pay = (salary + housing) × rate ÷ 26 (2-week) or ÷ 12 (month-end). Rate defaults to 3.67. Roster names are matched to how people appear in past payrolls ("Name in payroll"). Totals every 2 weeks / per month / per year in AED and USD; history with a chart; click a person for their payments.
- Basket: a whole payroll as one table (tick, name, project, amount, note). The next 2-week payroll comes from the roster, flags anyone whose last pay differs, and adds transfers that didn't go through. Month-end staff get their own basket. Any payroll can be edited as a basket later.
- Forecast: bank balance + 2-week payroll from the roster (new people at full pay) + month-end staff + repeating payments (suggested from history using the recent gap) + To pay items; month by month and the next 8 weeks.
- Import from sheet: paste rows A to I. Blank dates carry down; Pending/Due rows go to To pay; month headings and rows dated more than a week ahead (the sheet's forecast) are skipped; rows already in Tally are skipped.
- Copy for Excel writes the sheet's columns; Balance is a formula that works on any row (row above + Deposit - Check); a transfer that didn't go through is the amount in both Deposit and Check with a note.
- Sheet tab: paid rows by date; then scheduled (by date) and pending (drag to reorder, shared with the Pending tab); the balance runs on through them. Opens at the bottom. Paid rows fold by month (`ui.sheetM`): only the latest month starts open, and each month's line shows its totals and closing balance. Filtering shows every match unfolded.
- Forecast: dashboard of two charts (money out by kind and money in per month; month-end balance), month-by-month table, repeating payments with an optional change of amount from a date (renewals). Payments that look regular are flagged to add or dismiss (`recIgnore`). A payment's Repeats setting keeps one linked repeating payment (`src`).
- Payment form: **Paid by** is Online transfer or Check (with its number). Both are kept in the sheet's Check # column (`check`: `Online`, the number, or `Check` before there is one).
- Categories: Tally fills one in from the vendor and the words; `No category` when it can't tell. There is no Other. Your own are added with + New category.
- Texts: only credits to the company account (marked work in Spending) are offered, above the list, to Add or Ignore. Payments are never taken from texts.
- Money boxes put commas in as you type: add `data-money` to the input and read it with `toNum`, never `Number` or `parseFloat`.
- Bank statement check: drop the bank's Excel export (read in the browser by a small .xlsx reader) or paste its rows. Lines are matched one-to-one, as baskets (a payroll or a day's payments), and fees per day; it lists what's missing on either side, payments still pending, and offers the statement's balance.
- Spending tab: paid payments by category (automatic, or set per payment) or by project, per month (stacked chart) and in total, for a chosen period; click a row for its payments.
