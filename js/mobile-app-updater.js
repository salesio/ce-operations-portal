/**
 * CE Ops Portal — app update check (sidebar button everywhere; self-update in the native app).
 *
 * Flow:
 * 1) Fetch https://portal.embaixadadecristo.org/mobile/version.json (no-store)
 * 2) Compare versionCode with the installed build (via @capacitor/app)
 * 3) If newer: modal with release notes. "Forced" when the installed build is
 *    below minSupportedVersionCode (no Later/close).
 * 4) Download in the background with Android DownloadManager (custom native
 *    AppUpdater plugin), poll progress, verify SHA-256, then open installer.
 *    Android always shows its install confirmation — silent install is not
 *    possible for sideloaded apps.
 * 5) Checks: at launch, every 6h while open, and manually via
 *    window.CEAppUpdater.checkNow() (also injected into the user menu).
 *
 * Web-bundle live updates are handled natively by @capgo/capacitor-updater
 * (see capacitor.config.json + /api/mobile/live-update on the server).
 */
(function () {
  "use strict";

  var VERSION_URL = "https://portal.embaixadadecristo.org/mobile/version.json";
  var VERSION_API_URL = "https://portal.embaixadadecristo.org/api/mobile/version";
  var CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
  var DOWNLOAD_POLL_MS = 700;

  // Owner early-access: the Super Admin's own device (or any device with
  // localStorage ce-early-access=1) receives new APKs before the staged
  // rollout opens to everyone — used to test CE Portal v2.0 first.
  // Detection is deliberately broad (stored user JSON in either session
  // key, the live activeUser global) so a manual check never misses it.
  function isEarlyAccessDevice() {
    try {
      if (localStorage.getItem("ce-early-access") === "1") return true;
      var hasSuperRole = function (role) {
        var r = String(role || "").toLowerCase();
        return r.indexOf("super admin") !== -1 || r.indexOf("super_admin") !== -1 || r === "superadmin";
      };
      if (typeof window !== "undefined" && window.activeUser && hasSuperRole(window.activeUser.role || window.activeUser.role_name)) return true;
      var keys = ["ce-auth-user", "ce_auth_session_v1"];
      for (var i = 0; i < keys.length; i++) {
        var raw = localStorage.getItem(keys[i]);
        if (!raw) continue;
        var low = String(raw).toLowerCase();
        if (low.indexOf("super admin") !== -1 || low.indexOf("super_admin") !== -1 || low.indexOf("superadmin") !== -1) return true;
        try {
          var u = JSON.parse(raw);
          if (hasSuperRole(u.role || u.role_name)) return true;
          if (u.user && hasSuperRole(u.user.role || u.user.role_name)) return true;
        } catch (_) {}
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  // Manual "Check for updates" must never depend on the background bundle
  // having settled: force a Capgo bundle check right now. If a newer web
  // bundle exists, download it, reload into it, and flag a follow-up APK
  // check after the reload (see init()). Returns true when a reload was
  // triggered (caller should stop — the page is going away).
  async function forceBundleRefresh() {
    var LU = Plugins.CapacitorUpdater;
    if (!LU || typeof LU.getLatest !== "function" || typeof LU.download !== "function" || typeof LU.reload !== "function") return false;
    try {
      var latest = await LU.getLatest();
      if (!latest || !latest.url || !latest.version) return false;
      var curVer = null;
      try {
        var cur = await LU.current();
        curVer = cur && cur.bundle && cur.bundle.version ? String(cur.bundle.version) : null;
      } catch (_) {}
      if (curVer && String(latest.version) === curVer) return false;
      console.log("[CE LiveUpdate] manual check: downloading bundle", latest.version, "(current:", curVer, ")");
      try { sessionStorage.setItem("ce-after-bundle-check", "1"); } catch (_) {}
      await LU.download({ url: latest.url, version: String(latest.version), checksum: latest.checksum || undefined });
      await LU.reload();
      return true;
    } catch (e) {
      console.warn("[CE LiveUpdate] manual bundle refresh failed (continuing to APK check)", e);
      return false;
    }
  }

  // Stable per-install id for staged rollout bucketing (server/rollout.mjs).
  // The server buckets deviceId+version deterministically, so this device
  // stays in its rollout stage across checks and app restarts.
  function getDeviceId() {
    try {
      var existing = localStorage.getItem("ce-device-id");
      if (existing) return existing;
      var fresh = (window.crypto && typeof window.crypto.randomUUID === "function")
        ? window.crypto.randomUUID()
        : "ce-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
      localStorage.setItem("ce-device-id", fresh);
      return fresh;
    } catch (_) {
      return "unknown-device";
    }
  }

  function isNative() {
    try {
      var cap = window.Capacitor;
      return Boolean(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
    } catch (_) {
      return false;
    }
  }

  var NATIVE = isNative();

  var Plugins = (window.Capacitor && window.Capacitor.Plugins) || {};
  var AppPlugin = Plugins.App || null;
  var UpdaterPlugin = Plugins.AppUpdater || null;

  var state = {
    checking: false,
    lastCheckAt: 0,
    manifest: null,
    installed: null, // { versionName, versionCode }
    downloading: false,
    downloadId: null,
    pollTimer: null
  };

  function toast(msg, type) {
    try {
      if (typeof window.showToast === "function") {
        window.showToast(msg, type || "info");
        return;
      }
    } catch (_) {}
    console.log("[CE AppUpdater] " + msg);
  }

  function txt(pt, en) {
    try {
      return typeof lang !== "undefined" && lang === "en" ? en : pt;
    } catch (_) {
      return pt;
    }
  }

  async function getInstalledVersion() {
    if (AppPlugin && typeof AppPlugin.getInfo === "function") {
      var info = await AppPlugin.getInfo();
      var code = parseInt(String(info.build || "0"), 10);
      return { versionName: String(info.version || ""), versionCode: Number.isFinite(code) ? code : 0 };
    }
    return { versionName: "", versionCode: 0 };
  }

  async function fetchManifestFrom(url) {
    if (NATIVE && Plugins.CapacitorHttp && typeof Plugins.CapacitorHttp.get === "function") {
      var nativeRes = await Plugins.CapacitorHttp.get({
        url: url,
        responseType: "json",
        connectTimeout: 10000,
        readTimeout: 15000
      });
      if (nativeRes && nativeRes.status >= 200 && nativeRes.status < 300) {
        return typeof nativeRes.data === "string" ? JSON.parse(nativeRes.data) : nativeRes.data;
      }
      throw new Error("HTTP " + (nativeRes && nativeRes.status));
    }
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 10000);
    try {
      var res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchManifest() {
    // Staged rollout first: the API endpoint picks target-vs-stable for this
    // device (see server/rollout.mjs). Any failure falls back to the static
    // manifest, which is exactly the pre-rollout behaviour.
    var stagedUrl = VERSION_API_URL + "?d=" + encodeURIComponent(getDeviceId()) + (isEarlyAccessDevice() ? "&early=1" : "");
    try {
      var staged = await fetchManifestFrom(stagedUrl);
      if (staged && staged.versionName && staged.apkUrl) return staged;
    } catch (e) {
      console.warn("[CE AppUpdater] staged manifest fetch failed, falling back to static", e);
    }
    // Native: CapacitorHttp runs outside the WebView, so the https://localhost
    // page origin doesn't hit CORS. Fall back to fetch (web / older builds;
    // the server also sends Access-Control-Allow-Origin for /mobile/*).
    return fetchManifestFrom(VERSION_URL);
  }

  function $(id) { return document.getElementById(id); }

  function ensureModal() {
    if ($("ceAppUpdateModal")) return $("ceAppUpdateModal");
    var wrap = document.createElement("div");
    wrap.className = "modal fade";
    wrap.id = "ceAppUpdateModal";
    wrap.setAttribute("tabindex", "-1");
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML =
      '<div class="modal-dialog modal-dialog-centered">' +
      '  <div class="modal-content" style="background:#0b1b33;color:#f1f5f9;border:1px solid rgba(148,163,184,.35);border-radius:14px;">' +
      '    <div class="modal-header" style="border-bottom:1px solid rgba(148,163,184,.25);">' +
      '      <h5 class="modal-title fw-bold"><i class="bi bi-cloud-arrow-down-fill text-warning me-2"></i><span data-role="title"></span></h5>' +
      '      <button type="button" class="btn-close btn-close-white" data-role="close" aria-label="Close"></button>' +
      "    </div>" +
      '    <div class="modal-body">' +
      '      <div data-role="notes" class="small mb-3" style="white-space:pre-line;"></div>' +
      '      <div data-role="progress" class="d-none">' +
      '        <div class="progress" style="height:10px;">' +
      '          <div class="progress-bar progress-bar-striped progress-bar-animated bg-warning" data-role="bar" style="width:0%"></div>' +
      "        </div>" +
      '        <div class="small mt-2 text-secondary" data-role="progressLabel"></div>' +
      "      </div>" +
      '      <div data-role="error" class="alert alert-danger small d-none mt-3 mb-0"></div>' +
      "    </div>" +
      '    <div class="modal-footer" style="border-top:1px solid rgba(148,163,184,.25);">' +
      '      <button type="button" class="btn btn-outline-light" data-role="later"></button>' +
      '      <button type="button" class="btn btn-warning fw-bold" data-role="primary"></button>' +
      "    </div>" +
      "  </div>" +
      "</div>";
    document.body.appendChild(wrap);
    return wrap;
  }

  function showModal(opts) {
    var modal = ensureModal();
    var isPt = txt("pt", "en") === "pt";
    modal.querySelector("[data-role='title']").textContent = opts.title;
    modal.querySelector("[data-role='notes']").innerHTML = opts.notesHtml || "";
    var later = modal.querySelector("[data-role='later']");
    var primary = modal.querySelector("[data-role='primary']");
    var closeBtn = modal.querySelector("[data-role='close']");
    var progress = modal.querySelector("[data-role='progress']");
    var error = modal.querySelector("[data-role='error']");
    progress.classList.add("d-none");
    error.classList.add("d-none");
    error.textContent = "";

    if (opts.forced) {
      later.classList.add("d-none");
      closeBtn.classList.add("d-none");
      modal.setAttribute("data-bs-backdrop", "static");
      modal.setAttribute("data-bs-keyboard", "false");
    } else {
      later.classList.remove("d-none");
      closeBtn.classList.remove("d-none");
      modal.removeAttribute("data-bs-backdrop");
      modal.removeAttribute("data-bs-keyboard");
      later.textContent = isPt ? "Mais tarde" : "Later";
    }
    primary.textContent = opts.primaryLabel;
    primary.disabled = false;
    primary.onclick = opts.onPrimary;
    later.onclick = function () { hideModal(); };

    var bs = window.bootstrap;
    if (bs && bs.Modal) {
      bs.Modal.getOrCreateInstance(modal, { backdrop: opts.forced ? "static" : true, keyboard: !opts.forced }).show();
    } else {
      modal.classList.add("show");
      modal.style.display = "block";
    }
    return modal;
  }

  function hideModal() {
    var modal = $("ceAppUpdateModal");
    if (!modal) return;
    var bs = window.bootstrap;
    if (bs && bs.Modal) {
      var inst = bs.Modal.getInstance(modal);
      if (inst) inst.hide();
    }
    modal.classList.remove("show");
    modal.style.display = "";
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtMB(bytes) {
    if (!bytes || bytes < 0) return "0 MB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  // While an APK update downloads, defer Capgo bundle application (kill
  // condition) and let other reload paths check __ceApkUpdateInProgress.
  function setApkUpdateInProgress(on) {
    try { window.__ceApkUpdateInProgress = Boolean(on); } catch (_) {}
    var LU = Plugins.CapacitorUpdater;
    if (!LU) return;
    try {
      if (on && typeof LU.setMultiDelay === "function") {
        LU.setMultiDelay({ delayConditions: [{ kind: "kill" }] }).catch(function () {});
      } else if (!on && typeof LU.cancelDelay === "function") {
        LU.cancelDelay().catch(function () {});
      }
    } catch (_) {}
  }

  async function ensureInstallPermission(primaryBtn) {
    if (!UpdaterPlugin) return true;
    try {
      var res = await UpdaterPlugin.canInstallPackages();
      if (res && res.value) return true;
      toast(txt("Permissão de instalação necessária. Active-a e volte — a actualização continua.", "Install permission needed. Enable it and come back — the update will continue."), "warning");
      if (primaryBtn) primaryBtn.disabled = true;
      await UpdaterPlugin.requestInstallPermission();
      return false; // user returns from Settings; the update flow restarts on resume/check
    } catch (e) {
      console.warn("[CE AppUpdater] canInstallPackages failed", e);
      return true; // let the installer itself surface any problem
    }
  }

  async function downloadAndInstall(manifest, modal, attempt) {
    attempt = attempt || 0;
    if (!UpdaterPlugin) {
      toast(txt("Plugin de actualização indisponível nesta versão.", "Update plugin unavailable in this version."), "danger");
      return;
    }
    var primary = modal.querySelector("[data-role='primary']");
    var progress = modal.querySelector("[data-role='progress']");
    var bar = modal.querySelector("[data-role='bar']");
    var label = modal.querySelector("[data-role='progressLabel']");
    var error = modal.querySelector("[data-role='error']");
    var isPt = txt("pt", "en") === "pt";
    var fileName = "CE-ops-update-" + manifest.versionName + ".apk";

    if (!(await ensureInstallPermission(primary))) return;

    // Calm the app while the APK downloads: defer Capgo web-bundle
    // application until the app is killed (setMultiDelay 'kill') and flag
    // the SW/auto-update reload guards, so the portal does not reload
    // mid-download. Cleared on success/final failure (cancelDelay).
    setApkUpdateInProgress(true);

    state.downloading = true;
    primary.disabled = true;
    primary.textContent = attempt > 0
      ? (isPt ? "A transferir… (tentativa " + (attempt + 1) + ")" : "Downloading… (attempt " + (attempt + 1) + ")")
      : (isPt ? "A transferir…" : "Downloading…");
    progress.classList.remove("d-none");
    error.classList.add("d-none");
    bar.style.width = "0%";

    // DownloadManager itself retries/resumes network hiccups; on top of that we
    // tolerate transient status-poll errors and automatically restart a failed
    // download up to 2 extra times before surfacing an error to the user.
    var MAX_ATTEMPTS = 3;
    var finished = false;
    var consecutiveErrors = 0;
    var startedAt = Date.now();
    // Builds ≤0.2.5: JS receives the downloadId number, but their native
    // plugin drops it (PluginCall.getLong rejects Integer values), so status
    // checks fail with "downloadId is required". Detect that and switch to
    // SHA-verify tracking, which works on every build.
    var useVerifyFallback = !state.downloadId;
    var resumableHandles = [];
    var removeResumableHandles = function () {
      resumableHandles.forEach(function (h) { try { if (h && h.remove) h.remove(); } catch (_) {} });
      resumableHandles = [];
    };

    var stopPolling = function () {
      if (state.pollTimer) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
      }
    };

    var handleFailure = function (detail) {
      if (finished) return;
      finished = true;
      stopPolling();
      removeResumableHandles();
      state.downloading = false;
      console.warn("[CE AppUpdater] download attempt " + (attempt + 1) + " failed:", detail);
      if (attempt < MAX_ATTEMPTS - 1) {
        var nextAttempt = attempt + 1;
        var waitMs = nextAttempt * 2000;
        label.textContent = (isPt ? "Ligação instável — nova tentativa em instantes (" : "Unstable connection — retrying shortly (") + nextAttempt + "/" + (MAX_ATTEMPTS - 1) + ")…";
        primary.textContent = isPt ? "A tentar novamente…" : "Retrying…";
        setTimeout(function () { downloadAndInstall(manifest, modal, nextAttempt); }, waitMs);
        return;
      }
      setApkUpdateInProgress(false);
      showDownloadError(modal, manifest, new Error(detail || "download failed"));
    };

    var useResumable = typeof UpdaterPlugin.startResumableDownload === "function";
    if (!useResumable) try {
      var started = await UpdaterPlugin.startDownload({
        url: manifest.apkUrl,
        fileName: fileName,
        title: isPt ? "Actualização CE Ops Portal " + manifest.versionName : "CE Ops Portal update " + manifest.versionName
      });
      state.downloadId = started && started.downloadId != null ? parseInt(String(started.downloadId), 10) : null;
      if (!Number.isFinite(state.downloadId)) state.downloadId = null;
      useVerifyFallback = !state.downloadId;
      startedAt = Date.now();
    } catch (e) {
      handleFailure("start failed: " + (e && e.message ? e.message : String(e)));
      return;
    }

    var finishSuccess = async function () {
      finished = true;
      setApkUpdateInProgress(false);
      stopPolling();
      removeResumableHandles();
      state.downloading = false;
      label.textContent = isPt ? "A verificar transferência…" : "Verifying download…";
      try {
        var verified = await UpdaterPlugin.verifyDownload({ fileName: fileName, sha256: manifest.sha256 || "" });
        if (verified && verified.ok === false && manifest.sha256) {
          finished = false; // allow handleFailure/retry path
          handleFailure("SHA-256 mismatch");
          return;
        }
      } catch (e) {
        console.warn("[CE AppUpdater] verify failed (continuing)", e);
      }
      primary.disabled = false;
      primary.textContent = isPt ? "Instalar agora" : "Install now";
      label.innerHTML = escapeHtml(isPt
        ? "Transferência concluída e verificada. Toque em Instalar."
        : "Download complete and verified. Tap Install.") +
        "<br>" + escapeHtml(isPt
          ? "Se o Android verificar a app (Play Protect), é normal — aguarde e toque em Instalar."
          : "If Android scans the app (Play Protect), that's normal — wait, then tap Install.");
      primary.onclick = async function () {
        try {
          await UpdaterPlugin.installDownloaded({ fileName: fileName });
          hideModal();
          toast(txt("Instalador aberto. Conclua a instalação para terminar a actualização.", "Installer opened. Finish installing to complete the update."), "success");
        } catch (e) {
          showDownloadError(modal, manifest, e);
        }
      };
      primary.click(); // proceed straight to the Android installer (user still confirms there)
    };

    if (useResumable) {
      // Preferred path (plugin >= 0.2.9): resumable engine with progress
      // events. Partial bytes persist on disk and resume after drops.
      try {
        if (typeof UpdaterPlugin.addListener === "function") {
          resumableHandles.push(await UpdaterPlugin.addListener("downloadProgress", function (e) {
            if (finished || !e) return;
            var downloaded = e.downloadedBytes || 0;
            var total = e.totalBytes || 0;
            if (total > 0) {
              bar.style.width = Math.min(100, Math.round((downloaded / total) * 100)) + "%";
              label.textContent = fmtMB(downloaded) + " / " + fmtMB(total);
            } else {
              label.textContent = fmtMB(downloaded) + " …";
            }
          }));
          resumableHandles.push(await UpdaterPlugin.addListener("downloadComplete", function () { finishSuccess(); }));
          resumableHandles.push(await UpdaterPlugin.addListener("downloadFailed", function (e) {
            handleFailure("download failed" + (e && e.error ? ": " + e.error : ""));
          }));
        }
        await UpdaterPlugin.startResumableDownload({
          url: manifest.apkUrl,
          fileName: fileName,
          sha256: manifest.sha256 || "",
          title: isPt ? "Actualização CE Ops Portal " + manifest.versionName : "CE Ops Portal update " + manifest.versionName
        });
      } catch (e) {
        handleFailure("resumable start failed: " + (e && e.message ? e.message : String(e)));
      }
      return;
    }

    state.pollTimer = setInterval(async function () {
      if (finished) return;
      // Fallback tracking for builds whose plugin doesn't return a usable
      // downloadId (fixed natively in 0.2.7+): poll the file's SHA-256 —
      // when it matches, the download is complete.
      if (useVerifyFallback) {
        try {
          var v = await UpdaterPlugin.verifyDownload({ fileName: fileName, sha256: manifest.sha256 || "" });
          if (v && v.ok) { finishSuccess(); return; }
        } catch (e) { /* keep waiting */ }
        if (typeof UpdaterPlugin.getDownloadedFileSize === "function" && manifest.size) {
          try {
            var sz = await UpdaterPlugin.getDownloadedFileSize({ fileName: fileName });
            if (sz && sz.size != null) {
              label.textContent = fmtMB(Number(sz.size) || 0) + " / " + fmtMB(manifest.size);
            }
          } catch (e) { /* progress is cosmetic here */ }
        }
        if (Date.now() - startedAt > 15 * 60 * 1000) {
          handleFailure("download timed out");
        }
        return;
      }
      var st;
      try {
        st = await UpdaterPlugin.getDownloadStatus({ downloadId: state.downloadId });
      } catch (e) {
        var msg = e && e.message ? e.message : String(e);
        if (msg.indexOf("downloadId") !== -1) {
          useVerifyFallback = true;
          state.downloadId = null;
          consecutiveErrors = 0;
          startedAt = Date.now();
          return;
        }
        consecutiveErrors++;
        if (consecutiveErrors >= 10) {
          handleFailure("status check failed: " + msg);
        }
        return;
      }
      if (!st || st.status === undefined || st.status === -1) {
        // No row returned: don't declare failure — track by file SHA instead.
        useVerifyFallback = true;
        state.downloadId = null;
        consecutiveErrors = 0;
        startedAt = Date.now();
        return;
      }
      consecutiveErrors = 0;
      var downloaded = st.downloadedBytes || 0;
      var total = st.totalBytes || 0;
      if (total > 0) {
        bar.style.width = Math.min(100, Math.round((downloaded / total) * 100)) + "%";
        label.textContent = fmtMB(downloaded) + " / " + fmtMB(total);
      } else {
        label.textContent = fmtMB(downloaded) + " …";
      }
      if (st.status === 8) {
        finishSuccess();
      } else if (st.status === 16) {
        handleFailure("DownloadManager error " + (st.reason !== undefined ? st.reason : "?"));
      }
      // 1=PENDING 2=RUNNING 4=PAUSED -> keep waiting; DownloadManager retries/resumes itself.
    }, DOWNLOAD_POLL_MS);
  }

  function showDownloadError(modal, manifest, err) {
    var isPt = txt("pt", "en") === "pt";
    var error = modal.querySelector("[data-role='error']");
    var primary = modal.querySelector("[data-role='primary']");
    error.innerHTML =
      escapeHtml(isPt ? "A transferência falhou. Verifique a ligação e tente novamente." : "Download failed. Check your connection and try again.") +
      (err && err.message ? "<div class='mt-1 opacity-75'>" + escapeHtml(err.message) + "</div>" : "") +
      ' <div class="mt-2"><a href="#" data-role="browserLink" style="color:#fca5a5;text-decoration:underline;">' +
      escapeHtml(isPt ? "Baixar no navegador" : "Download in browser") + "</a></div>";
    error.classList.remove("d-none");
    var link = error.querySelector("[data-role='browserLink']");
    if (link) link.onclick = function (ev) { ev.preventDefault(); window.open(manifest.apkUrl, "_blank"); };
    primary.disabled = false;
    primary.textContent = isPt ? "Tentar novamente" : "Try again";
    primary.onclick = function () { downloadAndInstall(manifest, modal); };
  }

  async function checkForUpdates(opts) {
    opts = opts || {};
    if (state.checking || state.downloading) return;
    state.checking = true;
    try {
      if (opts.manual) {
        toast(txt("A verificar actualizações…", "Checking for updates…"), "info");
        // Never make the user wait for the background bundle to settle:
        // a manual tap forces the web-bundle check immediately. If a
        // newer bundle is found we download + reload now, and the
        // post-reload flag re-runs this manual APK check automatically.
        if (!opts.skipBundleForce && NATIVE && !window.__ceApkUpdateInProgress) {
          var reloaded = await forceBundleRefresh();
          if (reloaded) return; // page is reloading into the new bundle
        }
      }
      var installed = await getInstalledVersion();
      state.installed = installed;
      updateVersionLabel(installed);
      var manifest = await fetchManifest();
      // Manual check on an early-access (owner) device: if the staged
      // endpoint held this device back but a newer APK is published,
      // offer it anyway — an explicit tap must always find the latest.
      if (opts.manual && isEarlyAccessDevice() && manifest) {
        var stagedCode = parseInt(String(manifest.versionCode || "0"), 10);
        if (!stagedCode || stagedCode <= installed.versionCode) {
          try {
            var staticManifest = await fetchManifestFrom(VERSION_URL);
            if (staticManifest && parseInt(String(staticManifest.versionCode || "0"), 10) > installed.versionCode) {
              console.log("[CE AppUpdater] manual early-access check using published manifest", staticManifest.versionName);
              manifest = staticManifest;
            }
          } catch (e) {
            console.warn("[CE AppUpdater] static manifest fallback failed", e);
          }
        }
      }
      state.manifest = manifest;
      state.lastCheckAt = Date.now();

      var latestCode = parseInt(String(manifest.versionCode || "0"), 10);
      var minCode = parseInt(String(manifest.minSupportedVersionCode || "0"), 10);
      if (!latestCode || latestCode <= installed.versionCode) {
        if (opts.manual) {
          toast(txt("A app está actualizada (v" + (installed.versionName || "—") + ").", "You're up to date (v" + (installed.versionName || "—") + ")."), "success");
        }
        return;
      }

      var forced = minCode > 0 && installed.versionCode < minCode;
      var isPt = txt("pt", "en") === "pt";
      var notes = Array.isArray(manifest.releaseNotes) ? manifest.releaseNotes : [];
      var notesHtml =
        "<div class='fw-bold mb-1'>" + escapeHtml(manifest.versionName || "") +
        (manifest.versionName ? " · " : "") +
        escapeHtml(isPt ? "Nova versão disponível" : "New version available") + "</div>" +
        (notes.length ? "<ul class='mb-0 ps-3'>" + notes.map(function (n) { return "<li>" + escapeHtml(n) + "</li>"; }).join("") + "</ul>" : "") +
        (manifest.size ? "<div class='mt-2 opacity-75'>" + fmtMB(manifest.size) + "</div>" : "");

      var modal = showModal({
        forced: forced,
        title: forced
          ? (isPt ? "Actualização obrigatória" : "Update required")
          : (isPt ? "Actualização disponível" : "Update available"),
        notesHtml: notesHtml,
        primaryLabel: isPt ? "Actualizar agora" : "Update now",
        onPrimary: function () {}
      });
      modal.querySelector("[data-role='primary']").onclick = function () { downloadAndInstall(manifest, modal); };
      if (forced) {
        toast(isPt ? "Esta versão já não é suportada. Actualize para continuar." : "This version is no longer supported. Please update to continue.", "warning");
      }
    } catch (e) {
      console.warn("[CE AppUpdater] check failed", e);
      if (opts.manual) {
        var detail = e && (e.name || e.message) ? " (" + String(e.name || e.message).slice(0, 60) + ")" : "";
        toast(txt("Não foi possível verificar actualizações. Verifique a ligação.", "Couldn't check for updates. Check your connection.") + detail, "warning");
      }
    } finally {
      state.checking = false;
    }
  }

  function injectMenuItem() {
    // Add "Check for updates" to the user dropdown when it exists.
    var candidates = document.querySelectorAll("#userDropdownMenu .dropdown-item, .user-menu .dropdown-item, [id*='userMenu'] a, [id*='userMenu'] button");
    var menu = null;
    for (var i = 0; i < candidates.length; i++) {
      menu = candidates[i].closest(".dropdown-menu");
      if (menu) break;
    }
    if (!menu || menu.querySelector("[data-ce-check-updates]")) return;
    var item = document.createElement("button");
    item.type = "button";
    item.className = "dropdown-item";
    item.setAttribute("data-ce-check-updates", "1");
    item.innerHTML = '<i class="bi bi-cloud-arrow-down me-2"></i>' + escapeHtml(txt("Verificar actualizações", "Check for updates"));
    item.onclick = function () { checkForUpdates({ manual: true }); };
    menu.appendChild(item);
  }

  async function init() {
    // REQUIRED by @capgo/capacitor-updater: without notifyAppReady() the
    // plugin treats a newly applied web bundle as failed and rolls it back
    // on the next launch. Call it as early as possible on every boot.
    try {
      var LU0 = Plugins.CapacitorUpdater;
      if (LU0 && typeof LU0.notifyAppReady === "function") {
        await LU0.notifyAppReady();
      }
    } catch (e) {
      console.warn("[CE LiveUpdate] notifyAppReady failed", e);
    }
    // Never let a stale batch selection resurrect this bar after an update.
    try {
      if (window.batchSelectedIds && typeof window.batchSelectedIds.clear === "function") {
        window.batchSelectedIds.clear();
      }
      var bb = document.getElementById("batchActionBar");
      if (bb) {
        bb.classList.add("d-none", "batch-force-hidden");
        bb.style.display = "none";
      }
    } catch (_) {}
    injectMenuItem();
    // Native live-update (Capgo) events — informational only.
    try {
      var LU = Plugins.CapacitorUpdater;
      if (LU && typeof LU.addListener === "function") {
        LU.addListener("updateAvailable", function (e) { console.log("[CE LiveUpdate] bundle available", e); });
        LU.addListener("downloadComplete", function (e) { console.log("[CE LiveUpdate] bundle downloaded", e); });
        LU.addListener("downloadFailed", function (e) {
          console.warn("[CE LiveUpdate] download failed", e);
          toast(txt("Falha ao baixar a actualização da app. Tentaremos novamente.", "App update download failed. We'll retry automatically."), "warning");
        });
        if (typeof LU.addListener === "function") {
          LU.addListener("updateFailed", function (e) { console.warn("[CE LiveUpdate] bundle rolled back", e); });
        }
      }
    } catch (_) {}
    // After a manual bundle-force reload, immediately re-run the manual
    // APK check the user asked for (no second tap, no background wait).
    var afterBundleCheck = false;
    try {
      afterBundleCheck = sessionStorage.getItem("ce-after-bundle-check") === "1";
      if (afterBundleCheck) sessionStorage.removeItem("ce-after-bundle-check");
    } catch (_) {}
    await checkForUpdates({ manual: afterBundleCheck, skipBundleForce: afterBundleCheck });
    setInterval(function () { checkForUpdates({ manual: false }); }, CHECK_INTERVAL_MS);
    // Re-check when returning to the app after >30min away (e.g. back from
    // the install-permission screen).
    try {
      if (AppPlugin && typeof AppPlugin.addListener === "function") {
        AppPlugin.addListener("appStateChange", function (e) {
          if (e && e.isActive && Date.now() - state.lastCheckAt > 30 * 60 * 1000) {
            checkForUpdates({ manual: false });
          }
        });
      }
    } catch (_) {}
  }

  function updateVersionLabel(installed) {
    var el = document.getElementById("ceAppVersionLabel");
    if (!el) return;
    if (NATIVE && installed && installed.versionName) {
      // "2.0.0" displays as v2.0; "0.2.34" stays as-is.
      el.textContent = "CE Portal v" + String(installed.versionName).replace(/\.0$/, "");
      el.classList.remove("d-none");
    }
  }

  function webCheck() {
    // Web portal has no install step: it always serves the latest version.
    return fetchManifest()
      .then(function () {
        toast(txt("Está a usar a versão web — sempre actualizada, sem instalação.", "You're on the web version — always up to date, nothing to install."), "success");
      })
      .catch(function () {
        toast(txt("A versão web actualiza automaticamente ao recarregar.", "The web version updates automatically on reload."), "info");
      });
  }

  function wireSidebarButton() {
    var btn = document.getElementById("ceCheckUpdatesBtn");
    if (!btn || btn.getAttribute("data-ce-wired") === "1") return;
    btn.setAttribute("data-ce-wired", "1");
    var label = btn.querySelector("span");
    if (label) label.textContent = txt("Verificar actualizações", "Check for updates");
    btn.title = txt("Verificar actualizações", "Check for updates");
    btn.addEventListener("click", function () {
      if (btn.disabled) return;
      btn.disabled = true;
      var done = function () { btn.disabled = false; };
      try {
        var p = NATIVE ? checkForUpdates({ manual: true }) : webCheck();
        if (p && typeof p.finally === "function") p.finally(done); else done();
      } catch (_) {
        done();
      }
    });
  }

  window.CEAppUpdater = {
    checkNow: function () { return NATIVE ? checkForUpdates({ manual: true }) : webCheck(); },
    getState: function () { return state; },
    getDeviceId: getDeviceId,
    isEarlyAccessDevice: isEarlyAccessDevice
  };

  function boot() {
    wireSidebarButton();
    if (NATIVE) init();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
