#!/usr/bin/env node
/**
 * Unit tests for staged-rollout selection (server/rollout.mjs).
 * Run: node scripts/test-mobile-rollout.mjs   (or: npm run test:mobile-rollout)
 * Exit code 0 = all pass. No network, no device needed.
 */
import {
  bucketSha,
  bucketDjb2,
  normalizePercent,
  inRollout,
  selectBundleManifest,
  selectApkManifest,
} from "../server/rollout.mjs";

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log(`PASS  ${name}`); }
  else { failed++; console.log(`FAIL  ${name}`); }
}

// Buckets: deterministic, in [0,100), stable per device+version
check("bucketSha deterministic", bucketSha("dev-1", "0.2.34") === bucketSha("dev-1", "0.2.34"));
check("bucketDjb2 deterministic", bucketDjb2("dev-1", "0.2.34") === bucketDjb2("dev-1", "0.2.34"));
check("bucketSha changes with version", bucketSha("dev-1", "0.2.34") !== bucketSha("dev-1", "0.2.35") || bucketSha("dev-2", "0.2.34") !== bucketSha("dev-2", "0.2.35"));
check("buckets in range", [0, 1, 50, 99, 100].every((n) => bucketSha(`d${n}`, "0.2.34") >= 0 && bucketSha(`d${n}`, "0.2.34") < 100 && bucketDjb2(`d${n}`, "0.2.34") >= 0 && bucketDjb2(`d${n}`, "0.2.34") < 100));

// Percent edges
check("percent 100 -> everyone in", inRollout(99, 100) && inRollout(0, 100));
check("percent 0 -> nobody in", !inRollout(0, 0) && !inRollout(99, 0));
check("percent 10 -> bucket 9 in, 10 out", inRollout(9, 10) && !inRollout(10, 10));
check("percent clamps >100", normalizePercent(140) === 100);
check("percent clamps <0", normalizePercent(-5) === 0);
check("percent garbage -> 100 (serve target)", normalizePercent("abc") === 100);

// Distribution sanity over many synthetic devices (~10% at percent=10)
const devices = Array.from({ length: 2000 }, (_, i) => `device-${i}`);
const inAt10 = devices.filter((d) => inRollout(bucketSha(d, "0.2.34"), 10)).length / devices.length;
check(`sha bucket ~10% at percent=10 (got ${(inAt10 * 100).toFixed(1)}%)`, inAt10 > 0.07 && inAt10 < 0.13);
const inAt10djb2 = devices.filter((d) => inRollout(bucketDjb2(d, "0.2.34"), 10)).length / devices.length;
check(`djb2 bucket ~10% at percent=10 (got ${(inAt10djb2 * 100).toFixed(1)}%)`, inAt10djb2 > 0.05 && inAt10djb2 < 0.15);

// Bundle selection
const target = { version: "0.2.34", url: "https://x/mobile-web-0.2.34.zip", checksum: "a" };
const stable = { version: "0.2.33", url: "https://x/mobile-web-0.2.33.zip", checksum: "b" };
check("bundle: percent 100 serves target", selectBundleManifest({ target, stable, rollout: { percent: 100, targetVersion: "0.2.34" }, deviceId: "dev-9" }) === target);
check("bundle: percent 0 serves stable", selectBundleManifest({ target, stable, rollout: { percent: 0, targetVersion: "0.2.34" }, deviceId: "dev-9" }) === stable);
const picks = devices.slice(0, 400).map((d) => selectBundleManifest({ target, stable, rollout: { percent: 10, targetVersion: "0.2.34" }, deviceId: d }));
check("bundle: percent 10 mixes target+stable (not all/none)", picks.some((p) => p === target) && picks.some((p) => p === stable));
check("bundle: no deviceId at <100 serves stable", selectBundleManifest({ target, stable, rollout: { percent: 50, targetVersion: "0.2.34" }, deviceId: "" }) === stable);
check("bundle: no rollout file serves target", selectBundleManifest({ target, stable, rollout: null, deviceId: "dev-9" }) === target);
check("bundle: rollout for other version serves stable", selectBundleManifest({ target, stable, rollout: { percent: 50, targetVersion: "0.2.99" }, deviceId: "dev-9" }) === stable);
check("bundle: missing target falls back to stable", selectBundleManifest({ target: null, stable, rollout: { percent: 100 }, deviceId: "dev-9" }) === stable);
check("bundle: missing both -> null", selectBundleManifest({ target: null, stable: null, rollout: null, deviceId: "dev-9" }) === null);

// APK selection
const apkTarget = { versionName: "0.2.34", versionCode: 234, apkUrl: "https://x/CE-0.2.34.apk" };
const apkStable = { versionName: "0.2.32", versionCode: 232, apkUrl: "https://x/CE-0.2.32.apk" };
check("apk: percent 100 serves target", selectApkManifest({ target: apkTarget, stable: apkStable, rollout: { percent: 100, targetVersion: "0.2.34" }, deviceId: "dev-9" }) === apkTarget);
check("apk: bundle-only rollout (targetVersion != apk) serves target", selectApkManifest({ target: apkTarget, stable: apkStable, rollout: { percent: 10, targetVersion: "0.2.35" }, deviceId: "dev-9" }) === apkTarget);
check("apk: percent 0 at target serves stable", selectApkManifest({ target: apkTarget, stable: apkStable, rollout: { percent: 0, targetVersion: "0.2.34" }, deviceId: "dev-9" }) === apkStable);
const apkPicks = devices.slice(0, 400).map((d) => selectApkManifest({ target: apkTarget, stable: apkStable, rollout: { percent: 10, targetVersion: "0.2.34" }, deviceId: d }));
check("apk: percent 10 mixes target+stable", apkPicks.some((p) => p === apkTarget) && apkPicks.some((p) => p === apkStable));
check("apk: missing target falls back to stable", selectApkManifest({ target: null, stable: apkStable, rollout: { percent: 100 }, deviceId: "dev-9" }) === apkStable);

// Channel-split percents + early access (CE Portal v2.0 owner-first flow)
check("bundle: bundlePercent 0 overrides legacy percent 100", selectBundleManifest({ target, stable, rollout: { percent: 100, bundlePercent: 0, targetVersion: "0.2.34" }, deviceId: "dev-9" }) === stable);
check("bundle: bundlePercent 100 overrides legacy percent 0", selectBundleManifest({ target, stable, rollout: { percent: 0, bundlePercent: 100, targetVersion: "0.2.34" }, deviceId: "dev-9" }) === target);
check("apk: apkPercent 0 overrides legacy percent 100", selectApkManifest({ target: apkTarget, stable: apkStable, rollout: { percent: 100, apkPercent: 0, targetVersion: "0.2.34" }, deviceId: "dev-9" }) === apkStable);
check("apk: early access receives target even at apkPercent 0", selectApkManifest({ target: apkTarget, stable: apkStable, rollout: { apkPercent: 0, targetVersion: "0.2.34" }, deviceId: "dev-9", early: true }) === apkTarget);
check("apk: early access receives target with no rollout file", selectApkManifest({ target: apkTarget, stable: apkStable, rollout: null, deviceId: "", early: true }) === apkTarget);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
