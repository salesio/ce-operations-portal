/**
 * CE Mozambique — Remote Auto-Update & Cache Purge Manager
 * Polls /version.json (always no-store) on boot, tab focus/visibilitychange, and every 5 minutes.
 * Automatically clears outdated Service Worker caches and reloads clients whenever a new release is deployed,
 * so mobile users never have to manually clear browser cache.
 */
(function () {
  "use strict";

  const CLIENT_VERSION_KEY = "ce_portal_client_version";
  const POLL_INTERVAL_MS = 5 * 60 * 1000;
  // In the Capacitor app, Capgo bundles own updates; the web purge/reload
  // cycle only causes reload flashes there. Stay out of the way natively.
  const isNativeApp = typeof window !== "undefined" && window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform();
  let isUpdating = false;
  let pendingUpdateVersion = null;

  function getClientVersion() {
    try { return localStorage.getItem(CLIENT_VERSION_KEY) || ""; } catch (_) { return ""; }
  }

  function setClientVersion(v) {
    try { localStorage.setItem(CLIENT_VERSION_KEY, String(v || "")); } catch (_) {}
  }

  function isUserActivelyFillingForm() {
    const publicView = document.getElementById("publicCellReportView");
    if (publicView && !publicView.classList.contains("d-none")) {
      if (document.getElementById("publicCellReportForm") || document.getElementById("publicAlecRegForm") || document.getElementById("publicAlecExamForm")) {
        return true;
      }
    }
    if (document.querySelector(".modal.show form")) return true;
    return false;
  }

  async function purgeAllCachesAndSw() {
    try {
      if ("caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => {})));
      }
    } catch (_) {}
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(async (reg) => {
          try { await reg.update(); } catch (_) {}
          try {
            if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
          } catch (_) {}
        }));
      }
    } catch (_) {}
  }

  function showUpdateBanner(serverVersion, autoReload) {
    const existing = document.getElementById("ceRemoteUpdateBanner");
    if (existing) existing.remove();
    const isPt = (window.lang || document.documentElement.lang || "pt") === "pt";
    const bar = document.createElement("div");
    bar.id = "ceRemoteUpdateBanner";
    bar.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:99999;max-width:94vw;background:#0f172a;color:#f8fafc;border:1px solid rgba(245,196,81,0.6);border-radius:12px;padding:10px 16px;box-shadow:0 12px 32px rgba(0,0,0,0.45);display:flex;align-items:center;gap:12px;font-size:0.86rem;";
    bar.innerHTML = autoReload
      ? `<i class="bi bi-arrow-repeat text-warning fs-5"></i><span>${isPt ? "Nova actualização do Portal disponível — a actualizar automaticamente…" : "New Portal update available — updating automatically…"}</span>`
      : `<i class="bi bi-stars text-warning fs-5"></i><span>${isPt ? "Nova actualização pronta!" : "New update ready!"}</span><button type="button" id="ceApplyRemoteUpdateBtn" class="btn btn-sm btn-warning fw-bold py-1 px-2">${isPt ? "Actualizar Agora" : "Update Now"}</button>`;
    document.body.appendChild(bar);
    bar.querySelector("#ceApplyRemoteUpdateBtn")?.addEventListener("click", () => {
      void forcePurgeAndReload(serverVersion);
    });
  }

  async function forcePurgeAndReload(newVersion) {
    if (isUpdating) return;
    if (isNativeApp) return;
    if (typeof window !== "undefined" && window.__ceApkUpdateInProgress) return;
    isUpdating = true;
    if (newVersion) setClientVersion(newVersion);
    await purgeAllCachesAndSw();
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("_v", newVersion || String(Date.now()));
      window.location.replace(url.toString());
    } catch (_) {
      window.location.reload();
    }
  }

  async function checkForUpdate(options = {}) {
    if (isUpdating) return { updated: false, reason: "already_updating" };
    if (isNativeApp) return { updated: false, reason: "native_capgo" };
    if (typeof window !== "undefined" && window.__ceApkUpdateInProgress) return { updated: false, reason: "apk_update_in_progress" };
    try {
      const res = await fetch(`./version.json?_t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return { updated: false, reason: "fetch_not_ok" };
      const data = await res.json();
      const serverVersion = String(data?.version || "").trim();
      if (!serverVersion) return { updated: false, reason: "no_version" };

      const clientVersion = getClientVersion();
      if (!clientVersion) {
        // First visit with Auto-Updater: record current version without disrupting first load
        setClientVersion(serverVersion);
        return { updated: false, serverVersion, clientVersion: serverVersion, initialized: true };
      }

      if (serverVersion !== clientVersion) {
        pendingUpdateVersion = serverVersion;
        if (options.dryRun) {
          return { updated: true, dryRun: true, serverVersion, previousVersion: clientVersion };
        }
        await purgeAllCachesAndSw();
        if (isUserActivelyFillingForm() && !options.forceImmediate) {
          showUpdateBanner(serverVersion, false);
          return { updated: false, deferred: true, serverVersion, previousVersion: clientVersion };
        }
        showUpdateBanner(serverVersion, true);
        setTimeout(() => { void forcePurgeAndReload(serverVersion); }, 900);
        return { updated: true, serverVersion, previousVersion: clientVersion };
      }
      return { updated: false, serverVersion, clientVersion };
    } catch (err) {
      return { updated: false, error: err?.message || "network_error" };
    }
  }

  // Re-check when mobile user switches back to the portal from WhatsApp / background
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (pendingUpdateVersion && !isUserActivelyFillingForm()) {
        void forcePurgeAndReload(pendingUpdateVersion);
      } else {
        void checkForUpdate();
      }
    }
  });

  // Clean up any ?_v= query param after reload so URLs stay neat
  try {
    const cleanUrl = new URL(window.location.href);
    if (cleanUrl.searchParams.has("_v")) {
      cleanUrl.searchParams.delete("_v");
      window.history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    }
  } catch (_) {}

  // Boot check + periodic check
  setTimeout(() => { void checkForUpdate(); }, 1800);
  setInterval(() => { void checkForUpdate(); }, POLL_INTERVAL_MS);

  window.CEAutoUpdater = {
    checkForUpdate,
    forcePurgeAndReload,
    purgeAllCachesAndSw,
    getClientVersion
  };
})();
