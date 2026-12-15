#!/usr/bin/env node
/**
 * CE Ops Portal — mobile release publisher (self-hosted updates, no Play Store).
 *
 * Full APK release:
 *   node scripts/mobile-release.mjs 0.2.1 --notes "fix|improvement" [--min-supported 200]
 * Web-bundle-only release (no new APK needed; existing apps live-update):
 *   node scripts/mobile-release.mjs 0.2.2 --bundle-only --notes "..."
 *
 * Staged rollout: add --rollout <percent> (default 100) to hold the new
 * version back to that % of devices; advance later with
 *   node scripts/mobile-rollout.mjs 50   (then 100)
 * Previous manifests are kept as mobile/*-stable.json for the held-back
 * devices and for instant bundle rollback. See RELEASE_PROCESS.md.
 *
 * Steps (full): bump package.json + android version, stage mobile-web,
 * cap sync, gradle assembleRelease, copy APK to mobile/, sha256, zip the web
 * bundle, atomically write mobile/version.json + mobile/live.json.
 *
 * Served by Caddy/Vite from https://portal.embaixadadecristo.org/mobile/ …
 * Signing key must exist at ~/.ce-portal-signing/ (see ANDROID_BUILD.md).
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const version = args.find((a) => /^\d+\.\d+\.\d+$/.test(a));
const bundleOnly = args.includes("--bundle-only");
const minSupportedArg = args[args.indexOf("--min-supported") + 1];
const notesArg = args[args.indexOf("--notes") + 1];
const rolloutArg = args[args.indexOf("--rollout") + 1];
const bundleRolloutArg = args[args.indexOf("--bundle-rollout") + 1];
const apkRolloutArg = args[args.indexOf("--apk-rollout") + 1];
const clampPercent = (v, fallback = 100) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : fallback;
};
const rolloutPercent = clampPercent(rolloutArg, 100);
const bundleRolloutPercent = clampPercent(bundleRolloutArg, rolloutPercent);
const apkRolloutPercent = clampPercent(apkRolloutArg, rolloutPercent);

if (!version) {
  console.error("Usage: node scripts/mobile-release.mjs <x.y.z> [--bundle-only] [--min-supported <code>] [--notes \"a|b|c\"]");
  process.exit(1);
}
const [maj, min, patch] = version.split(".").map(Number);
const versionCode = maj * 10000 + min * 100 + patch;
const notes = (notesArg && !notesArg.startsWith("--") ? notesArg : "")
  .split("|").map((s) => s.trim()).filter(Boolean);
const mobileDir = join(root, "mobile");
const bundlesDir = join(mobileDir, "bundles");
mkdirSync(bundlesDir, { recursive: true });

function run(cmd, cmdArgs, opts = {}) {
  console.log(`\n$ ${cmd} ${cmdArgs.join(" ")}`);
  const res = spawnSync(cmd, cmdArgs, { stdio: "inherit", cwd: root, ...opts });
  if (res.status !== 0) throw new Error(`Command failed (${res.status}): ${cmd} ${cmdArgs.join(" ")}`);
}
function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = createHash("sha256");
    const s = createReadStream(file);
    s.on("data", (d) => h.update(d));
    s.on("end", () => resolve(h.digest("hex")));
    s.on("error", reject);
  });
}
function writeJsonAtomic(file, obj) {
  const tmp = file + ".tmp";
  writeFileSync(tmp, JSON.stringify(obj, null, 2) + "\n");
  renameSync(tmp, file);
  console.log(`  wrote ${file.replace(root + "/", "")}`);
}
function readJsonSafe(file) {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return null; }
}
// Snapshot the currently-served manifests as the stable fallback used by
// staged rollout (server/rollout.mjs). Done before anything is overwritten.
const prevLive = readJsonSafe(join(mobileDir, "live.json"));
const prevVersion = readJsonSafe(join(mobileDir, "version.json"));
if (prevLive) writeJsonAtomic(join(mobileDir, "live-stable.json"), prevLive);
// The APK stable snapshot must rotate only on full releases — a
// bundle-only publish leaves version.json untouched, and snapshotting
// it here would silently turn "stable APK" into the current target.
if (prevVersion && !bundleOnly) writeJsonAtomic(join(mobileDir, "version-stable.json"), prevVersion);

// 1) Version bumps
if (!bundleOnly) {
  const pkgPath = join(root, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  pkg.version = version;
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

  const gradlePath = join(root, "android/app/build.gradle");
  let gradle = readFileSync(gradlePath, "utf8");
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  writeFileSync(gradlePath, gradle);
  console.log(`Version -> ${version} (${versionCode})`);
} else {
  console.log(`Bundle-only release -> web version ${version}`);
}

// CapacitorUpdater plugin config must carry the bundled version (full releases).
const capConfigPath = join(root, "capacitor.config.json");
const capConfig = JSON.parse(readFileSync(capConfigPath, "utf8"));
capConfig.plugins = capConfig.plugins || {};
capConfig.plugins.CapacitorUpdater = {
  ...(capConfig.plugins.CapacitorUpdater || {}),
  appId: "org.embaixadadecristo.portal",
  version: bundleOnly ? (capConfig.plugins.CapacitorUpdater?.version || version) : version,
  updateUrl: "https://portal.embaixadadecristo.org/api/mobile/live-update",
  // Capgo v9: autoUpdate mode string ("onLaunch"); the old directUpdate key was removed.
  autoUpdate: "onLaunch",
  autoSplashscreen: false,
  resetWhenUpdate: true,
};
writeFileSync(capConfigPath, JSON.stringify(capConfig, null, 2) + "\n");

// 2) Stage web assets + sync into Android project
run("node", ["scripts/build-mobile-web.mjs"]);
run("npx", ["cap", "sync", "android"]);

// 3) Build APK (full releases only)
let versionJson = null;
if (!bundleOnly) {
  const env = { ...process.env, ANDROID_HOME: join(process.env.HOME || "", "Android/Sdk") };
  env.ANDROID_SDK_ROOT = env.ANDROID_HOME;
  run("./gradlew", ["assembleRelease", "--console=plain"], { cwd: join(root, "android"), env });
  const apkSrc = join(root, "android/app/build/outputs/apk/release/app-release.apk");
  if (!existsSync(apkSrc)) throw new Error(`APK not found: ${apkSrc}`);
  const apkName = `CE-Ops-Portal-${version}.apk`;
  const apkDest = join(mobileDir, apkName);
  writeFileSync(apkDest, readFileSync(apkSrc));
  const sha256 = await sha256File(apkDest);
  const size = readFileSync(apkDest).length;

  const prevMin = (() => {
    try { return JSON.parse(readFileSync(join(mobileDir, "version.json"), "utf8")).minSupportedVersionCode || 0; }
    catch { return 0; }
  })();
  versionJson = {
    versionCode,
    versionName: version,
    apkUrl: `https://portal.embaixadadecristo.org/mobile/${apkName}`,
    sha256,
    size,
    minSupportedVersionCode: minSupportedArg ? parseInt(minSupportedArg, 10) : prevMin,
    releaseNotes: notes,
    publishedAt: new Date().toISOString(),
  };
  writeJsonAtomic(join(mobileDir, "version.json"), versionJson);
  const exportsApk = join(root, "exports", apkName);
  mkdirSync(join(root, "exports"), { recursive: true });
  writeFileSync(exportsApk, readFileSync(apkSrc));
  console.log(`APK published: mobile/${apkName} (${(size / 1048576).toFixed(1)} MB, sha256 ${sha256.slice(0, 12)}…)`);
}

// 4) Web bundle zip (contents of mobile-web/ at zip root) + live.json
const zipName = `mobile-web-${version}.zip`;
const zipPath = join(bundlesDir, zipName);
const py = `
import zipfile, os, sys
src, dest = sys.argv[1], sys.argv[2]
count = 0
with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
    for dirpath, dirnames, filenames in os.walk(src):
        for f in filenames:
            full = os.path.join(dirpath, f)
            z.write(full, os.path.relpath(full, src))
            count += 1
print(f"zipped {count} files")
`;
run("python3", ["-c", py, join(root, "mobile-web"), zipPath]);
const zipSha = await sha256File(zipPath);
writeJsonAtomic(join(mobileDir, "live.json"), {
  version,
  url: `https://portal.embaixadadecristo.org/mobile/bundles/${zipName}`,
  checksum: zipSha,
});

// Staged rollout config (see RELEASE_PROCESS.md). Percent gates the new
// target version; devices outside it keep the stable manifests above.
// Raise later without a new release: node scripts/mobile-rollout.mjs 50
writeJsonAtomic(join(mobileDir, "rollout.json"), {
  percent: bundleRolloutPercent,
  bundlePercent: bundleRolloutPercent,
  apkPercent: apkRolloutPercent,
  targetVersion: version,
  stableVersion: prevLive?.version || null,
  updatedAt: new Date().toISOString(),
});

console.log("\nRelease published.");
console.log("  APK manifest : mobile/version.json");
console.log("  Live bundle  : mobile/live.json ->", zipName);
console.log(`  Rollout      : bundle ${bundleRolloutPercent}%, APK ${apkRolloutPercent}% (mobile/rollout.json)`);
if (!bundleOnly) console.log("  Manual step  : older installed builds (pre-updater) must install exports/" + `CE-Ops-Portal-${version}.apk` + " once.");
console.log("  Note         : /api/mobile/live-update needs the Vite server restarted to pick up config changes.");
