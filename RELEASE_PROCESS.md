# CE Ops Portal — Mobile Release Process

How a new app version is proven stable enough before everyone gets it.
Self-hosted updates only (no Google Play): APK via `/mobile/version.json`,
live web bundles via Capgo (`/api/mobile/live-update`). There is currently
**no beta-tester group**, so the gates are automated tests + staged rollout.

## Release gates (all must pass before publishing)

1. **Syntax + smoke suites for what changed**
   - `node --check` on every touched JS file under `js/`.
   - Relevant suites, e.g. `npm run test:public-cell-report`,
     `npm run test:e2e-cell-report`, `node scripts/smoke-dashboard-enhancements.mjs`.
   - Never disturb Cell Ministry submissions: keep changes additive,
     bump cache-busters (`index.html`, `sw.js`) with every web change.
2. **Rollout logic tests** — `npm run test:mobile-rollout`
   (deterministic bucketing, percent edges, stable fallback).
3. **Emulator gates** — `scripts/test-mobile-emulator.sh`
   Fresh/upgrade install, 5× repeat launches (blank-screen guard),
   kill + relaunch. Prints `SKIP` (exit 0) with install instructions when
   the emulator package is absent — run it wherever an emulator exists.
4. **APK integrity** (full releases)
   - `versionCode` strictly increases; `versionName` matches `package.json`.
   - Same signing certificate as the previous release
     (`apksigner verify --print-certs`, SHA-256 fingerprint unchanged;
     key lives outside the repo at `~/.ce-portal-signing/` — back it up).
   - `sha256`/`size` in `mobile/version.json` match the published APK.
   - `curl -r 0-511 https://portal.embaixadadecristo.org/mobile/<apk>` → HTTP 206.

## Publishing with staged rollout

```bash
# Bundle-only (web fix, no new APK — most releases):
node scripts/mobile-release.mjs 0.2.35 --bundle-only --rollout 10 --notes "fix|fix"

# Full APK + bundle:
node scripts/mobile-release.mjs 0.2.36 --rollout 10 --notes "fix|improvement"
```

`--rollout <percent>` (default 100) writes `mobile/rollout.json`. The
previous manifests are snapshotted to `mobile/live-stable.json` /
`mobile/version-stable.json`. Devices are bucketed deterministically by
`hash(deviceId + version) % 100` (`server/rollout.mjs`):

| Stage | Command | Hold |
|---|---|---|
| 1 | `--rollout 10` at publish | ≥ 24 h soak |
| 2 | `node scripts/mobile-rollout.mjs 50` | ≥ 24 h soak |
| 3 | `node scripts/mobile-rollout.mjs 100` | done |

Changes apply immediately (endpoints read `rollout.json` per request;
no restart, no new release needed to advance a stage).

## Rollback

- **Bundle misbehaving:** `node scripts/mobile-rollout.mjs 0` stops new
  devices receiving it instantly. Devices that already applied it roll
  back automatically if the bundle fails `notifyAppReady()`; otherwise
  publish a hotfix bundle (higher version) with `--rollout 100`.
- **APK misbehaving:** Android cannot downgrade. Publish a hotfix APK
  with a higher `versionCode` (every APK is kept in `mobile/` + `exports/`).
  Keep DB/schema changes backward-compatible so old bundles still work.
- **Triggers to roll back:** reports of blank screen, crash loops, failed
  update prompts, or login/session failures from any device in the wave.

## Notes / honest limits

- Play Protect scanning on sideloaded installs cannot be bypassed; the
  update modal warns users it is normal. Consistent signing stabilises it.
- Web-only fixes reach installed apps silently via Capgo bundles; the
  sidebar version label only changes on a new APK. Publish an APK
  periodically so the label/native side stay current.
- Emulator + staged rollout reduce risk but cannot prove every device;
  when trusted testers exist, add a Capgo `beta` channel (device channel
  served from `mobile/beta.json`) before the 10% wave.
- Record each release here: version, date, gates run, rollout stages
  and verdicts.
