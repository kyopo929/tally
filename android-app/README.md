# Tally Android app

The app opens the live Tally site, so ordinary Tally updates show up without rebuilding.
Rebuild only when files in this folder change.

## Get it without a laptop (GitHub builds it)
Every change in this folder is built by GitHub (`.github/workflows/android-apk.yml`) and put at
https://github.com/kyopo929/tally/releases/download/android/tally.apk. Open that on the phone and install.
It needs one secret, `TALLY_KEY_PASSWORD` (repo Settings → Secrets and variables → Actions). The first build makes the
signing key in `signing/`, locked with that password; every later build installs over the last one.
A copy built on the laptop (below) is signed differently: uninstall it before installing GitHub's, and the other way round.

## Reading texts (replaces MacroDroid)
Tally → ☰ → Settings → **Texts in My Day…** → **Read texts with this app**. The app sends each incoming text to the
same private link MacroDroid used (`/api/msg`), even when Tally is closed, and drops one-time codes on the phone.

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
