/**
 * Staged-rollout selection for self-hosted mobile updates.
 *
 * No beta channel for now (no beta testers): safety comes from
 * deterministic percentage rollout + instant bundle rollback.
 *
 * Semantics:
 * - rollout.json: { percent, targetVersion, stableVersion }
 * - A device is "in" the rollout when bucket(deviceId, targetVersion) < percent.
 *   The bucket is deterministic per device+version, so a device never flips
 *   back and forth between stages. percent 0 = nobody (target held back),
 *   100 = everybody (current default behaviour).
 * - Out-of-rollout devices keep the stable manifest (previous bundle/APK).
 *
 * Two bucket functions exist because the two channels supply different ids:
 * - Capgo requests carry the plugin's device_id  -> bucketSha (node:crypto)
 * - Our APK updater JS sends a persisted localStorage id -> bucketDjb2
 *   (tiny string hash, mirrored in js/mobile-app-updater.js deviceBucket();
 *   keep the two implementations in sync — see scripts/test-mobile-rollout.mjs)
 */
import { createHash } from "node:crypto";

export function bucketSha(deviceId, version) {
  const seed = `${String(deviceId || "")}:${String(version || "")}`;
  const hex = createHash("sha256").update(seed).digest("hex");
  return parseInt(hex.slice(0, 8), 16) % 100;
}

export function bucketDjb2(deviceId, version) {
  const seed = `${String(deviceId || "")}:${String(version || "")}`;
  let h = 5381;
  for (let i = 0; i < seed.length; i++) {
    h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0;
  }
  return h % 100;
}

export function normalizePercent(value, fallback = 100) {
  const n = parseInt(String(value), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, n));
}

export function inRollout(bucket, percent) {
  const p = normalizePercent(percent, 100);
  if (p >= 100) return true;
  if (p <= 0) return false;
  return Number(bucket) % 100 < p;
}

/**
 * Pick the bundle manifest for a Capgo device.
 * target/stable: parsed live.json / live-stable.json (either may be null).
 * Returns the manifest object, or null when nothing should be served.
 * Channel percent: rollout.bundlePercent wins, then legacy rollout.percent.
 */
export function selectBundleManifest({ target, stable, rollout, deviceId }) {
  if (!target || !target.version || !target.url) return stable || null;
  const percent = normalizePercent(rollout?.bundlePercent ?? rollout?.percent, 100);
  // Rollout only gates the version it was written for; anything else is fully out.
  if (rollout?.targetVersion && rollout.targetVersion !== target.version) {
    return stable || target;
  }
  if (!deviceId) return percent >= 100 ? target : (stable || target);
  return inRollout(bucketSha(deviceId, target.version), percent) ? target : (stable || target);
}

/**
 * Pick the APK manifest for our updater JS.
 * target/stable: parsed version.json / version-stable.json.
 * The percent gate applies only while the APK is the rollout target;
 * bundle-only releases leave the APK manifest fully served.
 * Channel percent: rollout.apkPercent wins, then legacy rollout.percent.
 * `early` (owner early-access devices, see mobile-app-updater.js) always
 * receives the target — this is how the owner tests a new APK before the
 * staged rollout opens to anyone else. It is a rollout convenience, not
 * a security boundary (the APK URL is public anyway).
 */
export function selectApkManifest({ target, stable, rollout, deviceId, early = false }) {
  if (!target || !target.versionName) return stable || null;
  if (early) return target;
  const percent = normalizePercent(rollout?.apkPercent ?? rollout?.percent, 100);
  if (percent >= 100) return target;
  if (rollout?.targetVersion && rollout.targetVersion === target.versionName) {
    if (!deviceId) return stable || target;
    return inRollout(bucketDjb2(deviceId, target.versionName), percent) ? target : (stable || target);
  }
  return target;
}
