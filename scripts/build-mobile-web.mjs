#!/usr/bin/env node
/**
 * Stage the static portal into `mobile-web/` for Capacitor (Android).
 * - Copies index.html, js/, css/, assets/, public/, sw.js, manifests, icons
 * - Downloads Bootstrap CSS/JS locally into vendor/ so the APK works offline
 *   for the shell (Supabase data still needs internet, as on the web).
 * Run: node scripts/build-mobile-web.mjs
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "mobile-web");

const BOOTSTRAP_CSS = "https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css";
const BOOTSTRAP_JS = "https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js";
const ICONS_CSS = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css";
const ICONS_WOFF2 = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/fonts/bootstrap-icons.woff2";
const ICONS_WOFF = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/fonts/bootstrap-icons.woff";

async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url}`);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  console.log(`  vendor <- ${url.split("/npm/")[1] || url}`);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const copy = (rel) => {
  const src = join(root, rel);
  if (!existsSync(src)) return;
  cpSync(src, join(out, rel), { recursive: true });
  console.log(`  copied ${rel}`);
};

for (const rel of [
  "index.html",
  "js",
  "css",
  "assets",
  "public",
  "sw.js",
  "manifest.json",
  "manifest.webmanifest",
  "version.json",
  "logo-ce.png",
  "logo-ce.jpg",
  "icon-192.png",
  "icon-512.png",
]) copy(rel);

// Localize Bootstrap so the app shell renders without CDN access.
console.log("Downloading Bootstrap assets…");
await download(BOOTSTRAP_CSS, join(out, "vendor/bootstrap.min.css"));
await download(BOOTSTRAP_JS, join(out, "vendor/bootstrap.bundle.min.js"));
// Localize Bootstrap Icons too: the webfont is essential (empty boxes
// otherwise) and must not depend on a slow CDN fetch on mobile data.
console.log("Downloading Bootstrap Icons assets…");
await download(ICONS_CSS, join(out, "vendor/bootstrap-icons/bootstrap-icons.min.css"));
await download(ICONS_WOFF2, join(out, "vendor/bootstrap-icons/fonts/bootstrap-icons.woff2"));
await download(ICONS_WOFF, join(out, "vendor/bootstrap-icons/fonts/bootstrap-icons.woff"));

const indexPath = join(out, "index.html");
let html = readFileSync(indexPath, "utf8");
html = html
  .replace(
    /<link href="https:\/\/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.8\/dist\/css\/bootstrap\.min\.css" rel="stylesheet">/,
    '<link href="vendor/bootstrap.min.css" rel="stylesheet">'
  )
  .replace(
    /<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.8\/dist\/js\/bootstrap\.bundle\.min\.js"[^>]*><\/script>/,
    '<script src="vendor/bootstrap.bundle.min.js"></script>'
  )
  // Point Bootstrap Icons (CSS + bundled fonts) at the local copy.
  .replaceAll(
    "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css",
    "vendor/bootstrap-icons/bootstrap-icons.min.css"
  );
// Preconnects to CDN/fonts are harmless offline; leave them.
writeFileSync(indexPath, html);
console.log(`Mobile web staged at ${out}`);
