# Tally

A personal to-do app to replace Microsoft To Do: lists in groups, quick add in plain English ("pay rent every 1st 9am #bills"), repeating tasks, reminders, My Day, Upcoming and a calendar. Installs as an app on Windows (Chrome or Edge) and Android (Chrome).

## How it's built
- `src/` — the source: `parser.js` (quick-add language and date math), `app.js` (the app), `app.css`, `shell.html`.
- `python3 build.py` combines them into `index.html`, the file that gets served.
- `manifest.webmanifest`, `sw.js`, `icons/` — make it installable and usable offline.

## Status
- Done: lists, groups, headings inside lists, per-list sort, start dates, events (incl. multi-day, color-coded), day notes, quick add, repeats, reminders, calendar view (finished tasks show on the day you ticked them off; drag across days to add a multi-day event; the day panel has its own add-an-event box), search, right-click task menu, multi-select (Ctrl/Shift-click), drag to move/reorder, keyboard shortcuts, My Day suggestions, Completed history, Recently deleted (30 days), taskbar badge, clickable links in notes, [[links]] shown in the link color while writing in the journal, task and note titles, task notes and note bodies (click one to open its page; Ctrl+click while typing on that line), 15 color themes, backup/restore.
- Sync between computers via Supabase (sign in with an email link). Live updates, works offline and catches up.
- Phone layout (≤600px wide): add box docked at the bottom, compact month calendar with dots and the picked day's agenda (swipe to change months), full-screen task panel, menus as bottom sheets, Back button closes panels.
- Reminders when the app is closed: web push. `api/push.js` sends them; Supabase's pg_cron calls it every minute. One-time setup at `/setup-push.html` (makes the keys in your browser, gives the Vercel values and the Supabase SQL). Without that setup, reminders still work while the app is open.
- Outlook meetings in the calendar (read-only, per device): Settings → Show my Outlook meetings → paste Outlook's published ICS link. `api/outlook.js` reads it (Outlook/Google links only) and `api/_outlook.js` expands repeats, skipped and moved meetings, and Windows time-zone names.
- Dismissing a reminder on one device clears it on the others (`/api/push` `{dismiss}`); notifications have Done and Snooze 1 hour buttons.
- Texts in My Day: Settings → Texts in My Day. The Tally Android app posts each new SMS to `/api/msg?t=<token>` (`api/msg.js`, reading and sorting in `api/_msg.js`; one-time codes dropped). `msg_in` (`supabase/messages.sql`, run once) files one `type:'msg'` item per sender with a nudge an hour later (overnight → 6am). People: "Reply to …" at the top of My Day (Replied / Make a task); businesses: folded "Other texts", removed after 7 days.
- Spending (original site only, `features: ['spending']` in `api/_cfg.js`): personal expenses, separate from Payments. Bank texts that arrive as "Other texts" are read by `src/spend.js` (`parseBank`; Emirates NBD card purchases, account debits and credits, fees) and become `type:'spend'` items with ids from the text (no doubles across devices). Each card or account is marked once as Personal or Work (work texts are skipped). Cash: the add row on the Spending page (amount, what, category guessed from what you type, paid with, date). Only spending is tracked (money-in texts are skipped). Chart: the last 6 months stacked by category, same style as Payments. Settings live in one `spendcfg` item (accounts, learned shop → category). Statements: Bank of America card CSV and Emirates NBD account PDF (see December 7).
- Calendar link: Settings → Show tasks in Outlook or Google. `/feed/<token>.ics` (also `-work`/`-personal`) served by `api/feed.js`; needs `supabase/feed.sql` run once.

## Copies stay bare bones
Copies of Tally (Byron's and any other) show only the base sidebar: My Day, Calendar, All tasks, Notes, Journal. Payments, Spending, Korean, Shifts, Vacation and ONI are original-site only (`api/_cfg.js` `ORIGINAL_ONLY`), with no setting to turn them on in a copy. **Rule: anything new that isn't part of the base goes behind a feature name in `ORIGINAL_ONLY`.**

## December 14, 2026 changes
- **Spending chart: one big payment no longer flattens the rest.** When one day, week or month is more than 3 times the next-biggest, the scale fits the others and that bar is cut off at the top with a break mark and its real total above it ("25.6k"); the note under the chart names it. Hovering still shows the full amounts.
- **Spending: each category keeps one color** in the chart, its legend and the "by category" list (they used to be colored by rank in each, so Dining Out could be orange in one and yellow in the other). Colors follow your all-time biggest categories (`spSlots(xs, pref)`).
- **Wishlist: click a listing to open it on the store's site**, in Google Chrome in the Windows program (Chrome if it's installed, otherwise the normal browser; `open_link` with `browser: 'chrome'`, links marked `data-chrome`; needs the new installer, older ones open the normal browser). Steam rows and each store's Open button too. The arrow at the end of a row opens the details (chart, target, notes) as before.
- **Wishlist: How much you want it**: Need it / Want it / Someday in an item's details (`meta.prio`), shown as a tag, with **Need it first** in the sort menu.
- **Wishlist: price since you added it**: "down 14% since added" / "up 3% since added", from the first price Tally saw (`TallyWish.sinceAdded`; Amazon list items keep Amazon's own "since added" tag).
- **Wishlist: total under the list**: what the items shown come to at today's prices, and how much less that is than usual (`TallyWish.totals`).
- **Shifts: new printout.** Titled WET Shift Roster (tick **Mark it DRAFT** to say so). Only the dates you pick (no more whole months), landscape, sized to fit one page. **By shift (like Excel)** is the default: a table per week with the roster's colors (Day yellow, Evening green, Night lavender, Comp orange). **Calendar** prints just those weeks as one grid, with the same colors.
- **Vacation** under More → Work (original site only, `features: ['vacation']` in `api/_cfg.js`, signed in only): each person's **start date** and **unused vacation days**, for the final payout. One synced item per person, `type:'vacp'` (`src/vacation.js`, `node tests/vacation.test.js`).
  - **22 days a year**, added each month on the person's start-date day (the old sheet's rule since March 2023). A vacation counts **Mon–Fri, 5 days a week**, or type the number of days. It comes off the balance on its first day; ones still ahead show as **Booked**.
  - **Import file**: one JSON file made from the old Excel workbook (`{ people: [{ name, hired, open: { d, bal }, hist, leaves }] }`, kept out of the repo). Each person carries the balance on the sheet's last row, and the sheet's rows stay readable under **Show the old sheet**. Importing again updates people with the same name and keeps vacations added in Tally.
  - People whose sheet stopped being kept up are listed first: their days keep adding up since the last row until you add what they took and click **Mark as checked**.
  - Each person: unused today, **Unused on** any date (their last day, for a payout), time worked here, every vacation since the sheet (click one to change it), **They've left…** (kept under Left with the balance on their last day). **Copy for Excel** copies everyone's start date and balance.
  - **Calendar**: vacations show as bars (Vacation in the legend, its own color in Settings). Click one to open that person.
  - **Shifts**: a person is matched to the roster by first name (or picked under **On the shift roster as**). Their vacations are their time off there (read-only, **Change in Vacation**). Time off added in Shifts after the sheet's last row becomes a vacation here. Earlier time off in Shifts is left alone, because the sheet already counted it.

- **Shifts: final days.** Lock a finished schedule so nothing changes it by accident: **Mark final** on each week (week view), or **More → Mark days final…** for any range. Final days show a lock and faint stripes; Fill in, Paste from Excel, Clear, Make all Auto and the vacation list skip them, and the day opens read-only with **Unlock this day** / **Unlock the week**.
- **Shifts: the days around the month show who's working**, faded (Nov 29–30 and Jan 1–2 on the December page, say). Click one to open it. Their problems are listed in their own month.
- **Shifts: Undo and Redo buttons** at the top of the page (same as Ctrl+Z / Ctrl+Y).
- **Days off stand out**: comp days, vacation and sick show as small colored tags in the calendar and day list (and a tinted row in the weekly tables) instead of looking like another shift.
- **One shift in between is enough rest**: a night followed by the evening shift the next day (10 hours off) is no longer a rule or a note. An evening followed by a day shift the next morning still is (Try to).
- **Paste from Excel matches first names**: "Byron" in the sheet is Byron Vournazos in Tally when only one person has that first name.
- **Shifts: four kinds of day off.** **Weekend** (their usual days off; "Off" is now called Weekend), **Comp day**, **Vacation** and **Sick** (new: put it on the day afterwards; never planned by Fill in). Comp days, vacation and sick days count as working days.
- **Comp days are an allowance**: everyone gets **Comp days a month** (default 1) to take or not. People & rules shows "1 of 1 taken" for this month; taking more than the allowance in a month is a note; the day pop-up shows how many they've taken that month.
- **Days off owed** replaces "earned comp days": a week where someone works more than their days a week isn't a problem, they're owed those days off; a later short week takes them back (a note, not a problem). A short week with nothing owed is still a problem. Shown as **Owed** in People & rules and **Days off owed** in the summary. "Comp days carried in" is gone.
- **Shifts: several people on a shift is normal.** Fill in now puts people on their first-choice shift even when it's already covered, instead of moving the extra people to Flex. Flex is for someone who can't be on their own shift that day (after nights, say) but still needs their 5 days: cheap for people whose first choice it is, otherwise a last resort. Adding a person in People & rules fills in their days straight away (from today on), and weeks before the one they joined don't count toward their days a week (`since`).
- **Shifts tidy-up**: one month fills the window (each week gets an equal share of the height); each day writes out its notes ("Byron works more than 6 days in a row") instead of "2 notes", and the day pop-up lists that day's problems and notes at the top; public holidays from Settings show in the day (e.g. Eid Al Etihad); the calendar uses first names (full names if two people share one) and lists names alphabetically; **Hide Flex / Show Flex**.
- **People & rules is a table**: one row per person, alphabetical (name, days a week, each shift's first choice / if needed / never, usual days off, keep, comp days, time off; Time off opens under the row). On a phone each person is a compact card.
- **Shifts: Normal week.** A button next to People & rules: each person's usual shift for each day of the week (Day / Evening / Night / Flex / Off, or — for no preference), with **Copy the week of …** and **Save and fill in**. Fill in follows it every week and only changes a day when it has to (a vacation, a comp day, a night that's needed, a rule); it's stored in `cfg.pattern`. Fill in now only changes days from today on: earlier days are history (and their gaps aren't listed as problems).
- **Comp days are earned**: a week where someone works more than their days a week isn't a problem when **A day over someone's days a week earns them a comp day** is on (the default). It's a note, and each extra day earns a comp day. People & rules shows each person's comp days earned, taken and left (plus **Carried in** for ones they already had); the summary table has **Comp days left**, and the day pop-up shows how many someone has left next to Comp day. Working fewer days is still a problem. No overtime anywhere: everyone is salaried.
- **Back-to-back shifts are allowed but rare**: the two rest rules (an evening or night then a day shift, a night then an evening) now default to **Try to**, which for these two costs Fill in far more than other Try to rules, so it only does it when there's no other way. Set them to Must in People & rules to make them problems again.
- **Pop-ups no longer close when a drag ends outside them**: selecting text in a box and letting go of the mouse past the pop-up's edge used to close it. A click on the dimmed backdrop now closes a pop-up (and the search box) only if the click also started there.
- **Shifts: Month and 3-month calendars** (the new default) next to the weekly tables: **Week / Month / 3 months**, ‹ Today ›. Each day lists who's on Day, Evening (and Night, Flex, Comp day, Vacation when there are any); a red edge marks a day with a problem. A month view counts whole weeks for "days a week" but only flags days in its months. On a phone the days are a list starting today (**Show earlier days**).
- **Night only when needed**: each shift has **Show: Always / Only when needed** (Night defaults to Only when needed), so the Night row and lines only appear where a night is needed or someone's on it.
- **Comp day** replaces PTO in everything you see (stored as `PTO`), and **Vacation** is its own kind: Time off ranges are Vacation (`VAC`). Both count as working days and Fill in never moves them. Paste from Excel reads "Comp" and "Vacation" rows.
- **Print**: pick from and to dates, Calendar or By shift (weekly), with or without notes and problems; prints just the roster in black and white.
- Calmer colors: one accent and red for problems only; Flex, Off, Comp day and Vacation are grey. Paste from Excel, Copy for Excel, Make all Auto and Clear what Fill in chose moved under **More**.
- **Shifts: how strict each rule is.** People & rules → Rules lists each rule with **Must** (a problem if broken), **Try to** (Fill in avoids it, but it's only a note under the day) or **Ignore**: everyone works their days a week (counted Sun–Sat, or from the day you pick in Weeks start on), no day shift the morning after an evening or a night, no evening shift the day after a night (10 hours off), and at most N days in a row (default 6, Try to). A shift with nobody on it is always a problem. The old "allow a night then an evening" box becomes that rule set to Ignore.
- **Allow one exception**: each problem has **Allow**. That one stops counting (Fill in leaves it alone too) and moves to "N exceptions allowed", where **Undo** counts it again. Kept in `cfg.ok` by rule, date and person.
- **Shifts on a phone**: each week is a list of days (Day / Evening / Night / Flex / Off / PTO with names) instead of a wide table; tap a day to change it. People & rules and the day sheet fit the screen.
- **Time off** in People & rules: add vacation or leave per person, from–to with a note. Every working day in the range is PTO (their usual days off stay off) and kept like a cell you set; take it out of the list and those days are free again.

## December 13, 2026 changes
- **Shifts** under More → Work (original site only, `features: ['shifts']` in `api/_cfg.js`, signed in only): a crew roster by shift, laid out like the Excel roster. Each week is a table: the days across, **Day / Evening / Night / Flex / Off / PTO** down the side, with a label row ("Rehearsal night") under the dates. Night shift starts on the date shown and ends the next morning. Flex = in as needed, no fixed hours.
- **People & rules**: for each person and each shift, **First choice**, **If needed** (only when a first-choice person is off) or **Never**; their usual days off and **Always keep these days off**; days a week (default 5). Shift names, hours and how many each needs every day (Night: 0, so only on days you mark). Rule: **Allow a night, then the evening shift the next day (10 hours off)** (off by default). Always kept: no day shift the morning after an evening or a night. PTO counts as a working day.
- Click a day: its label and note, how many each shift needs that day (Night 1 on a rehearsal night), and who works what. **Auto** leaves a person to Fill in; anything else is kept as you set it (shown in **bold**). **All Auto**, **Save and fill in**.
- **Fill in**: fills every Auto cell so each shift is covered, everyone works their days a week, first choices get their shift, usual days off are kept, and nobody comes in straight after a night or an evening; extra people go to Flex, nights are spread out. It runs in the browser in about a second (`TallyShifts.solve` in `src/shifts.js`: a search that tries thousands of swaps and keeps the roster that breaks the fewest rules).
- The box at the top lists what's still wrong (a shift not covered, someone not at 5 days in a week, a short turnaround, a day off broken); click one to open that day. The Notes row under each week repeats them. A table at the bottom counts each person's days per week and their Day / Evening / Night / Flex / PTO.
- **Paste from Excel**: copy a roster in the same layout (several weeks at once) and paste it. Names become people (first choice for the shift they're on most), their usual days off are guessed, the cells are kept as yours, and a day with someone on Night (or labeled rehearsal/night) needs a night. **Make all Auto** then lets Fill in redo everything from today (PTO stays). **Copy for Excel** copies the roster back in the same layout. **Clear filled-in** empties what Fill in chose.
- One synced item `type:'shiftcfg'` holds it all (`cfg`, replaced whole on each change so the item-by-item save sees it). Rules and the search are pure functions in `src/shifts.js` (`node tests/shifts.test.js`).

## December 11, 2026 changes
- Waiting on someone: **Nudge every day** (and "Follow up tomorrow, then daily" when you set it up), next to 2 days, 3 days and the rest.
- Forms don't lose what you typed: a click outside a form you've changed (Spending, Payments, Insurance, Korean cards, roster… every pop-up form uses `#sheet`) no longer closes it. It shakes and says "You have unsaved changes. Save them, or **Discard**". Escape or the phone's Back button close it on the second press (within 4 seconds). ✕, Cancel and Save work as before, and a form you haven't touched still closes on an outside click. `dismissSheet` / `watchSheetEdits` in `src/app.js`; `ui.sheetDirty` is set by your typing only.
- My Day: **Hide from My Day for today** (the eye button on a task in My Day, or the task's ⋯ menu). The task leaves My Day, its count, the overdue count and the taskbar badge until tomorrow, when it comes back if it's still due or late. Its date, reminder and lists don't change. Hidden ones sit folded under **Hidden for today** at the bottom of My Day with a sun button to bring them back; Undo is in the message. Stored as `t.mdHide` (the day), so it's the same on every device. "Move all to today" leaves hidden ones alone.
- Events too: the eye button on an event under **Today's events** (or its ⋯ menu), and a small eye next to each multi-day bar. Public holidays and Outlook meetings aren't saved items, so theirs are kept for the day in the synced `appcfg` item (`cfg.mdHide = { day, ids }`).
- Hidden means quiet: no reminder for it goes off for the rest of that day, in Tally, the Windows program, the phone's notifications or web push (`quietToday` in `src/app.js` and `api/_reminders.js`). Reminders on later days are untouched.
- Changing a hidden task's date (or its My Day or start date) brings it back, even if you move it back to today (`t.mdHideSig`, checked on each save).

## December 10, 2026 changes
- **Undo and Redo, many steps**: Ctrl+Z goes back one change at a time (up to 30), Ctrl+Y or Ctrl+Shift+Z goes forward again. The message after a change has **Undo**; after undoing it says what was undone ("Undone: Moved to Wed, Dec 9") and has **Redo**. A new change clears Redo. If another device changed an item in the meantime, undo keeps that device's version of it.
- **Calendar drag keeps everything but the date**: time, length, reminder (same lead time), notes and color stay as they were.
- Repeating **events**: dragging one date moves just that date. It's left out of the series (`t.skip`, not shown at all, unlike a canceled date) and a one-time copy goes on the new day. The message offers **Move all of them** to shift the whole series instead (the old behavior). The calendar link leaves moved dates out too (EXDATE).
- Finished tasks (crossed out) sit on the day you ticked them off, so dragging one changes that day (same time of day); its due date stays.
- Repeating **tasks**: dragging one keeps its repeat rule, so a monthly bill on the 10th moved to the 9th is still due on the 10th next month ("Later repeats stay on schedule"). Repeats counted from the last date (every 3 days…) follow from the new date, and the message says so.

## December 8, 2026 changes
- **Fixed the big phone lag**: with More open, the Korean count in the sidebar looked up each of ~9,300 cards by searching all ~10,400 items (from "New cards from", #78), on every redraw: 6 to 18 seconds per tap on a phone. Cards now carry their pack name in the review list, and `taskById` uses an index (checked on each use, rebuilt when needed).
- Storage item by item (phone lag with ~16,000 items after the Everyday phrases pack): in IndexedDB each item is its own record (`v2d:<kind>:<id>` plus `v2d:rest` for settings and order) and the sync shadow too (`v2s:<key>`, `v2s:meta`). A save checks items quickly (values compared three levels deep, no text) and writes only the changed ones; sync checks only items changed since its last check. A full check runs every 5 minutes and when Tally is put away. The old single copy `tally.v1` is still written at most every 10 minutes when Tally is put away (backup, and for an old copy opened offline). Without IndexedDB it all works the old way.
- Korean: **I know this** on every card while reviewing (before and after the answer), small and on the left, away from the right thumb. K on a keyboard.
- Faster on the phone with lots of data: Undo reuses the copy that was just saved instead of copying everything on each tap; sync skips comparing every item when nothing changed (and after an empty pull); phone reminders aren't handed to Android again when they haven't changed (rechecked every 10 minutes).
- Android app: Korean sound now works. The in-app browser has no speech, so the app has its own `TallySpeech` plugin (`android-app/.../TallySpeechPlugin.java`) using the phone's text-to-speech. Needs the new APK; the voice picker on the Korean page lists the phone's Korean voices.
- My Day: completed tasks leave My Day right away (no more **Completed today** section there). They're still in their list's Completed section, in search and on the calendar.
- My Day: a canceled date of a repeating event no longer shows under **Today's events** (it still shows crossed out on the Calendar, where you can put it back).
- Texts: **Ignore from now on** on every text (people and businesses), for spam or texts you never need. That text and every later one from the same sender skip My Day and go straight to **Cleared in the last 30 days** (marked "Ignored"), so nothing is lost. Undo is in the toast. The list is kept in the synced `appcfg` item (`cfg.msgIgnore`); `ignoreScan` runs when texts sync in, before Spending reads bank texts.
- Texts page: **Ignored senders** (folded) with **Stop ignoring**. Bringing back an ignored text also stops ignoring its sender.
- Korean: Quick sort no longer has the **All known** button (too easy to hit by mistake). Words are marked known one at a time.
- Korean: two buttons after the answer, **Didn’t get it** (1: again today) and **Got it** (2, or Space: the old Good). Hard and Easy are gone. English → Korean is gone too (the review button, the Directions setting and the card's checkbox); reviews are Korean → English only. Earlier English → Korean progress is kept in the cards (`s2`) but no longer used.

## December 7, 2026 changes
- Lock screen: on a computer that asks for the passphrase, Tally now covers itself from the first moment (`#preLock` in `src/shell.html`, remembered with `tally-applock-seen`), so the empty calendar no longer shows for a few seconds before the passphrase box.
- ONI feed farms: the chart goes farm → critters directly, and a line says it in words ("8 Mealwood plants keep 8 Glossy Dreckos fed. Each eats 33% of a plant's growth a cycle and a Mealwood regrows 33% a cycle…").
- ONI: no add-a-task box on the page. Parts of the chain that don't connect (a Puft ranch and an unrelated Pearl goal) are separate charts, each titled. A critter's page shows its own chain: a full 96-tile stable of it (or as many as your ranch has) with its feed farm, and **Add N to ranch**.
- ONI **Goals**: add what you want each cycle (e.g. 100 kg of Pearl). It shows short until something makes it; **Find a way** lists every source worked out for that amount. **Use this** adds a building or plant step; for a critter it's **Add N to ranch**.
- ONI **feed farms**: critters that graze plants (Bammoths on Plume Squash, Dreckos on Mealwood…) get the plants grown for them in the chain automatically, with the plants' own water, dirt or ethanol as needs. **Feed farm · stop** on the plant turns it off.
- ONI **plants**: a plant's page shows how to grow it (temperature, cycles to grow, light or darkness, the air or liquid it needs, pressure), its seed, and what that many plants take in and yield a cycle (e.g. 16 Clampums: 560 kg Sand → 100 kg Pearl). Growing conditions are in `plant` in `oni/data.json` (`GROW` in `tools/build_oni.py`; decor plants and a few new ones have none yet).
- The lock screen (passphrase when Tally opens) and the Turn on sync sheet say when the app was last updated ("App last updated today at 10:45 AM"). `build.py` stamps the build time into `BUILT` in `src/app.js`.
- ONI: picking a critter (or Add critter / Add to ranch) fills in the most that fit in one 96-tile stable.
- Journal meetings: the meeting name box now wraps onto more lines instead of running off the edge (a one-line textarea that grows). Earlier meeting names still come up as you type, but only get picked if you click one or arrow to it, so Enter just moves you to the notes and never swaps in a different name.
- **ONI** under More (original site only, `features: ['oni']` in `api/_cfg.js`, signed in only): an Oxygen Not Included ranch planner. Pick critters (all 61 from the base game and every DLC, grouped by pack), how many, and what they eat. It shows what they eat and make per cycle, stables (96 tiles each), eggs a cycle and replacements, and the production chain as clickable boxes.
- Click any box, ingredient or building, or type in **Look up anything**: every way to get it (buildings, critters, plants, geysers) and everything it turns into, worked out for the amount your ranch needs or spares (or any amount you type): how many buildings, critters or plants, and what goes in and out. **Use this** adds that step to the chain (e.g. Salt from a Desalinator on Brine, Slogo Molt into Lime at the Rock Crusher), and the new step's own needs show up to follow on.
- Every item, critter and building shows the game's own description. Critters are grouped by family in the list (Hatch and variants, Pacu and variants…); a critter's page shows how to breed it (what raises its egg chance, from the wiki's Critter Morphs page), its family, what one eats and makes a cycle, and its egg.
- Each critter row says how many fit in a 96-tile stable (96 ÷ the critter's space, e.g. 6 Bammoths, 8 Slogos) and, when you have more, how many stables they need or that they'll get Cramped, with **Set to** the most that fit.
- Options: Happy and fed (molts, milk, shearing and groomed eggs need it), and for Slogos/Gildgos the time spent below 100% moisture (Mucin, up to 30 kg a cycle each).
- The ranch is one synced item (`type:'onicfg'`), so it's the same on every device. Maths in `src/oni.js` (`node tests/oni.test.js`); game data in `oni/data.json`, built by `tools/build_oni.py` from [ONI.guide](https://github.com/robprane/oni-guide)'s export of the game files (MIT License, © 2026 robprane), loaded only when the page opens. To refresh it after a game update: clone that repo and run `python3 tools/build_oni.py path/to/oni-guide/data`.
- Spending: **Import Emirates NBD statement**, next to Import BofA statement. Choose or drop the account statement PDF from Emirates NBD online banking or the app (a password-protected one asks for its password, which isn't kept). The PDF is read on the device with pdf.js; `TallySpend.parseEnbd` finds the rows by the Date · Description · Debits · Credits · Balance columns on each page.
- Each line becomes an expense in AED with the shop name tidied ("CARREFOUR MARKET BURJ DAI DX AE" → Carrefour), the shop's own date when the statement shows it, the card (…8938) as Paid with, and id `sp-enbd-<hash>` from the card, approval code and amount, so importing the same or an overlapping statement never doubles up on any device.
- Duplicates: a line already in Spending from a bank text or typed in by you (`TallySpend.enbdMatch`: same amount, up to 5 days before the bank posted it, same card preferred; cash isn't checked) shows **Duplicate? Already in …**, unticked. A bank text that arrives after its line was imported is skipped too.
- Money into the account (transfers, salary) is left out; card refunds come in as credits. A statement for an account you marked work, or lines on a work card, add nothing. A card seen for the first time is marked personal.

## December 6, 2026 changes
- Remind me: new **5 min before** button.
- The unlock screen on computers no longer says "Asked each time you open Tally on a computer."
- Windows program: links that wouldn't open now fall back to Windows' own link handler (`rundll32 url.dll,FileProtocolHandler`), and the error message says what went wrong. Needs the new installer.
- Android app: `USE_EXACT_ALARM`, so reminders fire at the exact minute even when Tally is closed, without the user having to allow it. Needs the new APK.
- Typing a time or date in the task panel (e.g. 4:30) no longer throws you out of the box after one digit. A typed value is saved when you leave the box or press Enter; picking from the calendar or clock still saves straight away.
- Phone notifications are back, in the Android app only. With no pop-ups (`nopopups`) the computers stay quiet, but the app hands the next 14 days of reminders to Android's own notification system, so they arrive in the phone's notification shade even when Tally is closed. Nothing pops up inside Tally and there's no chime. No app rebuild needed (the app loads the live site).
- Each notification has **Done** and **Snooze 1 hour** (events and other non-task items: Snooze only). Tapping it opens the task. Completing or deleting a task anywhere takes its notification away on the phone.
- Settings → Reminders (Android app only): **Phone notifications: on / off** (per phone, localStorage `tally.phoneNotif`), the due-time and birthday reminder switches, and, if Android hasn't allowed exact alarms, **allow exact times…** (otherwise a reminder can come a few minutes late).
- A reminder whose time has just passed but which Android hasn't shown yet is no longer cancelled by a save from another device.

## December 3, 2026 changes
- Notes: web links typed or pasted into a note are now real links, underlined, in the open note and on its card. Click the link to open it; click elsewhere on the text to edit.
- Notes: pasting a longer note (more than one line) into the "Take a note…" box now saves it straight away as a full note and opens it, with the cursor at the end. Anything already typed in the box becomes its title. Short one-line pastes still go into the box as before.

## December 2, 2026 changes (5)
- Korean: Set aside is no longer on the study card (too easy to hit by mistake on the phone). It's in the card's Edit sheet.

## December 2, 2026 changes (4)
- Payments → Pending: a scheduled payroll has **Unschedule** (back to Pending, to keep working on it). Edit basket → Save as pending does the same.
- Insurance: click a year under Cost by year to see each person's policy that year (dates, cost, change on their year before). A person's sheet shows Cost by year (all their years, % change, total) and **Add an earlier year** to back-fill history.

## December 2, 2026 changes (3)
- Payments → Copy for Excel: rows with a date (Paid, Scheduled) first in date order, then every Pending row at the bottom (pending with a date first, then no date). No more Pending rows in between.
- Payments → **Copy new**: only the paid/scheduled rows your shared Excel doesn't have yet, then the current Pending rows. In Excel: delete the old Pending rows at the bottom, click the first empty Date cell, Ctrl+V. The first time it asks where your Excel is up to (everything paid up to a date); the link "Excel has up to …" changes it. Copied ids are kept in `paycfg.xlDone` (locked and synced with the rest of Payments). A row edited after it was copied isn't copied again: fix it in Excel by hand.

## December 2, 2026 changes (2)
- **Insurance** page under More (original site only, feature `insurance` in `api/_cfg.js`): staff health insurance, one item per person (`type:'ins'`: name, expiry `exp`, yearly cost `cost` in AED, `note`, `hist` of earlier years, `left` when removed).
- Add a person in the row at the top, or **Paste a list** from Excel (name, date as month/day/year, cost; a name already there is updated). **Copy for Excel** copies everyone covered.
- Sections: Expired, Expiring in the next 30 days, Covered (by expiry date), Cost by year (each policy counted in the year it started), Removed (folded; kept so past years still add up, with Put back / Delete for good).
- **Renew** sets the next expiry (a year on) and the new cost; last year's period goes into the history shown in the person's sheet.
- The reminder: anyone expired or expiring within 30 days shows in My Day under "Insurance to renew", with a Renew button, and as the count next to Insurance. No pop-ups.

## December 2, 2026 changes
- No reminder pop-ups (original site only, feature `nopopups` in `api/_cfg.js`): no in-app pop-up, no chime, no phone or Windows notifications (phone notifications came back in the Android app on Dec 6). Each device unsubscribes from web push and cancels the Android app's scheduled alarms the next time Tally opens there. Reminders are seen in My Day. The reminder lines in Settings are hidden. Copies keep reminders as before.
- **Texts** page under More (original site only, feature `texts`): every text still waiting (Messages to answer, Other texts) in one place. Each text: Replied / Make a task / **Add to spending** / remove. The same buttons are on the texts in My Day.
- Add to spending: opens Spending with the add row filled in from the text (amount, shop, date, Spent or Credit; bank texts read by `parseBank`, others by the first amount and words like "refund"). Adding it clears the text (a business text by its `key`, a person's text is removed). "Cancel" above the row drops the link.
- Spending credits: the add row and the edit sheet have **Spent / Credit**. Credits (`kind:'in'`) count against spending everywhere: month total ("after AED … back"), categories, chart (a credit in a category with nothing spent comes off the biggest category), day totals. Card refund texts ("Refund of AED … with Credit Card ending …") from personal cards become credits by themselves, in the category of the original purchase. Money into an account (salary…) is still skipped.

## December 1, 2026 changes
- Task steps can be edited: click a step's text in the task panel and type (Enter or click away saves, Esc undoes, emptying it deletes the step).
- All tasks number (sidebar and page header) leaves out tasks due more than 7 days from now; the header says how many are later ("17 open · 30 later").
- Spending chart: Daily shows the last 14 days (across months), Weekly the last 12 weeks, Monthly the last 6 months. Scrolling the mouse wheel on the chart shows more or fewer (days 7–92, weeks 4–104, months 3–36), remembered per device (localStorage `tally-sp-zoom`).
- Korean, borrowed from how people run Anki:
  - **Not now** (N) on a new card, in reviews and in Quick sort: it goes to the back of the line of new words (`ko.later`) and the next new word takes its place today.
  - **Set aside** (Anki's suspend, `ko.aside`): out of reviews until brought back (review screen, card editor, or Korean → Set aside → Bring back / Bring all back).
  - Leeches: a card forgotten 8 times is set aside by itself, with a message.
  - Sibling burying: on a day a card is reviewed Korean → English, its English → Korean side waits for another day.

## November 30, 2026: salary history (Payments)
- Each roster person can have a salary history (`hist` on the roster row in the locked `paycfg` item): lines of { date, kind: start / raise / change / left, usd, housing (yearly US dollars), note }. The math is in `src/salary.js` (pure functions, `node tests/salary.test.js`).
- Pay follows the history: each pay period is worked out day by day (yearly ÷ 26 for 2-week staff, ÷ 12 for month-end, split over the days of the period), so a raise, a start or a last day in the middle of a period is split correctly in the payroll basket, the Next payroll card and the Forecast. People without history are paid exactly as before.
- Click a person in the roster for their salary story: pay now (yearly, monthly, each payday, USD and AED), last raise and how long ago, a chart of salary and housing over time, the editable history, and recent payments.
- Changing a salary or housing in Edit roster asks from which day it counts and adds the line to history; a roster import that changes a salary adds a line dated that day.
- "Name in payroll" is gone from the roster; old payroll names still match earlier payments in the background.

## November 29, 2026 changes
- Sidebar: My Day, Calendar, All tasks, Notes, Journal; Payments, Spending and Korean folded under **More** (open/closed remembered per device). New list, Completed and Recently deleted are buttons at the top of All tasks.
- App lock: on computers, where a passphrase exists (the locked-items one, which Payments uses), Tally asks for it once per browser session (session cookie `tally_unl`); never again while the browser stays open. Phones: no lock on opening; the passphrase is asked once (Payments, locked notes) and remembered. The key is kept in IndexedDB `tally-key` as a non-extractable CryptoKey; "Lock now" forgets it. Settings → Passphrase when Tally opens. Payments stay encrypted as before.
- Pages under More can be dragged into any order (hold, then drag on a phone); kept in the synced item `appcfg` (`moreOrder`).
- Translations: `/api/translate` tries Google then MyMemory; if the server can't, the browser tries both directly. Failures show "Try again".
- Sidebar boxes (weather, stocks, clocks…) are saved in a synced item `sidecfg`, so a browser clearing its storage no longer wipes them.
- Spending: the add row keeps what you typed (localStorage `tally-sp-draft`) until you add it; the chart has Daily / Weekly / Monthly.
- Texts: "Make a task" on business texts too; the new task opens so you can rename it.
- Emails to tasks: share text to Tally from the phone (it asks: task for today, task, or note), or the "+ Task" bookmark (Settings → Turn emails into tasks) on Outlook on the web or any page (`/?task=…&notes=…&url=…`).
- Korean: no card count in My Day; "+ Heard it" removed; meanings filled in automatically (your cards and the word packs, matched to the dictionary form by `stems()` in `src/korean.js`, else `/api/translate`), example sentences translated and saved on the card (`ko.exEn`); Directions setting (both ways) and an "English → Korean" session button.

- Weekly review: one repeating task (id `weekly-review`, Thursday 9am to start, made once per account; the flag is in `appcfg`). Its "Start review" button (also All tasks and Settings) opens a page of overdue, undated, waiting and next-7-days tasks; day and time are changed there. "Finish review" moves it to the next week.
- The computer passphrase is asked each time Tally opens (sessionStorage mark, so a refresh doesn't ask). More starts folded each time.
- Texts in My Day are SMS only.
- Spending categories and "Paid with" are A to Z; "Card" is now "BofA Visa" (also `visa`/`bofa`/`card` in the add box).

Live app: https://tally-ntqo.vercel.app (Vercel redeploys on every push to `main`).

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
`Ctrl K` / `Q` add a task · `/` or `Ctrl F` search · `↑ ↓` (or `J K`) move between tasks · `Space` / `X` complete · `Delete` delete · `Ctrl Z` undo · `?` typing examples · `Esc` close

## Tests
`node tests/parser.test.js` checks the quick-add language (dates, repeats, tags, start dates, reminders).
`node tests/push.test.js` checks which reminders the server sends and when (time zones, per-device settings, no repeats, clearing on other devices).
`node tests/outlook.test.js` checks reading Outlook's calendar (repeats, exceptions, time zones).
`node tests/salary.test.js` checks salary history: pay on a given day, raises and last days in the middle of a pay period.
`node tests/korean.test.js` checks Korean flashcards (reading card lines, scheduling, streaks).
`node tests/oni.test.js` checks the ONI ranch planner (amounts per cycle, chosen steps, building counts).
`node tests/spend.test.js` checks reading bank texts and the Spending add box.
`node tests/msg.test.js` checks reading and sorting texts from the phone (broken JSON, one-time codes, people vs businesses, only SMS accepted).

## Notes, Documents, locks, backups
- Notes (`type:'note'`) and Documents (`type:'doc'`: holder, number, expires) are task rows. Any item can have `attachments`.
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
- Sheet tab: paid rows by date; then scheduled (by date) and pending (drag to reorder, shared with the Pending tab); the balance runs on through them. Opens at the bottom.
- Forecast: dashboard of two charts (money out by kind and money in per month; month-end balance), month-by-month table, repeating payments with an optional change of amount from a date (renewals). Payments that look regular are flagged to add or dismiss (`recIgnore`). A payment's Repeats setting keeps one linked repeating payment (`src`).
- Bank statement check: drop the bank's Excel export (read in the browser by a small .xlsx reader) or paste its rows. Lines are matched one-to-one, as baskets (a payroll or a day's payments), and fees per day; it lists what's missing on either side, payments still pending, and offers the statement's balance.
- Spending tab: paid payments by category (automatic, or set per payment) or by project, per month (stacked chart) and in total, for a chosen period; click a row for its payments.
