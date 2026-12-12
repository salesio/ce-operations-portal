# Android APK (Capacitor)

The portal is packaged as a native Android app with [Capacitor](https://capacitorjs.com/).
App id: `org.embaixadadecristo.portal` · Name: **CE Ops Portal** · minSdk 23 (Android 6+) · targetSdk 35.

## Build

```bash
npm run mobile:apk          # stage web assets, sync, assembleRelease
cp android/app/build/outputs/apk/release/app-release.apk exports/CE-Ops-Portal-$(node -p "require('./package.json').version").apk
```

Manual steps (what `mobile:apk` does):
1. `node scripts/build-mobile-web.mjs` — copies the static portal (`index.html`, `js/`, `css/`, `assets/`, …) into `mobile-web/` and downloads Bootstrap CSS/JS into `mobile-web/vendor/` so the shell works offline (Supabase data still needs internet).
2. `npx cap sync android` — copies `mobile-web/` into the Android project.
3. `cd android && ./gradlew assembleRelease`

Requirements: JDK 21 and the Android SDK (`~/Android/Sdk`, platform 35, build-tools 35).

## Signing

Release builds are signed with a keystore kept **outside** the repo:
`~/.ce-portal-signing/release.keystore` + `signing.properties` (chmod 600).
`android/app/build.gradle` reads that file if present; without it the release APK is unsigned.
**Back up `~/.ce-portal-signing/`** — losing it means future updates can't be installed over this app.

## Notes

- The app loads the same static portal from the APK bundle (`https://localhost` origin in WebView) and talks to the live Supabase API (`https://api.embaixadadecristo.org`) — login works as on the web.
- Version: `versionName` in `android/app/build.gradle` (currently `0.2.0`), `versionCode` 200. Bump both for each upload; code must always increase.
- Debug build: `./gradlew assembleDebug` (signed with the standard debug key).

## Self-hosted updates (APK + live web bundles)

Two layers, both served from this VPS (`/var/www/ce-portal/mobile/`, no Play Store):

1. **APK self-update** — `mobile/version.json` describes the latest APK. The app
   checks it at launch (and every 6h), compares `versionCode`, downloads via
   Android `DownloadManager` (background notification + progress), verifies
   SHA-256, then opens the Android installer. Builds below
   `minSupportedVersionCode` get a forced-update modal (no "Later").
   Logic: `js/mobile-app-updater.js` + native `AppUpdaterPlugin.java`.
2. **Live web updates** — `@capgo/capacitor-updater` polls
   `POST /api/mobile/live-update` (Vite middleware reading `mobile/live.json`),
   downloads the zip bundle in the background and applies it on next launch.
   Use this for portal-only changes so leaders don't reinstall.

Publish a release with:

```bash
npm run mobile:release -- 0.2.1 --notes "notes|separated|by|pipes"
npm run mobile:release -- 0.2.2 --bundle-only --notes "web fixes only"
```

> First-time note: builds ≤ 0.2.0 predate the updater, so install the first
> updater-enabled APK (0.2.1+) manually once — after that, updates are automatic.

> Server note: `/mobile/*` must be served with `Access-Control-Allow-Origin: *`
> (see the `/mobile/*` handle in `/etc/caddy/Caddyfile`), because the app
> WebView origin is `https://localhost`. The app also fetches the manifest via
> CapacitorHttp as a fallback.
