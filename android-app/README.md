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

## Known for stage 1
- Notifications from inside the app don't work yet (Android's in-app browser doesn't support web push). Keep the old Chrome-installed Tally for reminders until stage 2 adds native notifications.
