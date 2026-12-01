# Tally Android app (stage 1: app shell)

The app opens the live Tally site, so ordinary Tally updates show up without rebuilding.
Rebuild only when files in this folder change.

## Build and install (laptop, phone plugged in with USB debugging on)
In PowerShell:
```
cd C:\dev\tally
git fetch
git checkout android-app
git pull
cd android-app
npm install
npx cap sync android
npx cap open android
```
Android Studio opens. Wait for "Gradle sync" at the bottom to finish (first time: several minutes).
At the top, pick your phone in the device box, then click the green ▶ (Run). Tally installs and opens on the phone.

Sign in to sync once inside the app (same as before).

## Reminders (stage 2)
Needs the reminder code on main (merge the android-app branch into main first, since the app loads the live site).
The app asks to allow notifications the first time it opens: tap **Allow**.
It hands the next 14 days of reminders to Android, so they arrive even when Tally is closed.
Test: add a task with a time 3 minutes away, close the app, wait.

## Home-screen widget (stage 3)
Touch and hold an empty spot on the home screen → **Widgets** → **Tally** → drag **Tally: Today** onto the screen.
It lists open tasks due today or overdue (overdue marked "!"); tap it to open Tally.
It refreshes whenever Tally saves, and every 30 minutes so it rolls over at midnight.
