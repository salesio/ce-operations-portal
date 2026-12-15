#!/usr/bin/env node
/**
 * Advance (or hold back) the staged rollout percentage.
 *
 *   node scripts/mobile-rollout.mjs 10     # first wave: 10% of devices
 *   node scripts/mobile-rollout.mjs 50     # second wave after soak
 *   node scripts/mobile-rollout.mjs 100    # everyone
 *   node scripts/mobile-rollout.mjs 0      # emergency hold: target served to nobody
 *   node scripts/mobile-rollout.mjs --show # print current rollout state
 *
 * Reads/writes mobile/rollout.json only. The Vite endpoints read it per
 * request, so changes apply immediately (no restart, no new release).
 * Bucketing is deterministic per device+version (server/rollout.mjs).
 */
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const rolloutPath = join(root, "mobile", "rollout.json");
const args = process.argv.slice(2);

function readRollout() {
  try { return JSON.parse(readFileSync(rolloutPath, "utf8")); } catch { return null; }
}
function writeRollout(obj) {
  const tmp = rolloutPath + ".tmp";
  writeFileSync(tmp, JSON.stringify(obj, null, 2) + "\n");
  renameSync(tmp, rolloutPath);
}

const current = readRollout();
if (args.includes("--show") || !args.length) {
  console.log("Rollout state (mobile/rollout.json):");
  console.log(JSON.stringify(current || { percent: 100, note: "no rollout.json — endpoint defaults to 100%" }, null, 2));
  if (current) {
    const p = Number(current.percent) || 0;
    console.log(p >= 100 ? "Stage: full rollout." : p <= 0 ? "Stage: HELD (target served to nobody)." : `Stage: ${p}% of devices on ${current.targetVersion}; rest on ${current.stableVersion || "stable"}.`);
  }
  process.exit(0);
}

const percent = parseInt(args.find((a) => /^\d+$/.test(a)) || "", 10);
if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
  console.error("Usage: node scripts/mobile-rollout.mjs <0-100> | --show");
  process.exit(1);
}

const next = {
  ...(current || {}),
  percent,
  targetVersion: current?.targetVersion || null,
  stableVersion: current?.stableVersion || null,
  updatedAt: new Date().toISOString(),
};
writeRollout(next);
console.log(`Rollout -> ${percent}% on target ${next.targetVersion || "(unset)"} (stable: ${next.stableVersion || "unset"}).`);
console.log("Applies immediately — endpoints read mobile/rollout.json per request.");
if (percent === 0) console.log("HELD: no device receives the target version. Use as emergency brake; bundles already applied on devices roll back only via a fixed hotfix bundle (see RELEASE_PROCESS.md).");
else if (percent < 100) console.log(`Hold this stage through the soak window (recommended 24h) before advancing. Next: node scripts/mobile-rollout.mjs ${percent <= 10 ? 50 : 100}`);
