/**
 * CE Mozambique — On-Demand Lazy Loader for Heavy Export Libraries (XLSX ~950KB, html2pdf ~1.5MB)
 * Removes ~2.5MB of blocking JS from initial boot & login screen on mobile networks.
 */
(function () {
  "use strict";

  const XLSX_URL = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
  const XLSX_STYLE_URL = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";
  const HTML2PDF_URL = "js/vendor/html2pdf.bundle.min.js?v=20261130-perf-v1";
  const PPTXGEN_URL = "https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js";
  const AI_REPORT_SCRIPTS = [
    ["ai-bridge", "js/ai-reports-data-bridge.js?v=20261201-auth-stability-v1"],
    ["ai-ctx", "js/ai-report-context-engine.js?v=20261204-report-intent-audit-v6"],
    ["ai-gemini", "js/gemini-ai-service.js?v=20261204-report-intent-audit-v6"],
    ["ai-a4", "js/ai-report-a4-viewer.js?v=20261204-report-intent-audit-v6"],
    ["ai-wa", "js/ai-report-whatsapp-modal.js?v=20261115-direct-wa-v1"],
    ["ai-mod", "js/ai-reports-module.js?v=20261204-report-intent-audit-v6"]
  ];
  const loadedPromises = {};

  function loadScriptOnce(key, src) {
    if (loadedPromises[key]) return loadedPromises[key];
    loadedPromises[key] = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-lazy-vendor="${key}"]`);
      if (existing && existing.dataset.loaded === "1") return resolve(true);
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.dataset.lazyVendor = key;
      s.onload = () => {
        s.dataset.loaded = "1";
        resolve(true);
      };
      s.onerror = (err) => {
        delete loadedPromises[key];
        reject(err);
      };
      document.head.appendChild(s);
    });
    return loadedPromises[key];
  }

  async function ensureXlsx() {
    if (typeof window.XLSX !== "undefined") return window.XLSX;
    await loadScriptOnce("xlsx", XLSX_URL);
    return window.XLSX;
  }

  async function ensureStyledXlsx() {
    if (typeof window.XLSXStyled !== "undefined") return window.XLSXStyled;
    const prevXlsx = window.XLSX;
    await loadScriptOnce("xlsx-style", XLSX_STYLE_URL);
    window.XLSXStyled = window.XLSX;
    if (prevXlsx && !window.XLSX) window.XLSX = prevXlsx;
    return window.XLSXStyled;
  }

  async function ensureHtml2Pdf() {
    if (typeof window.html2pdf !== "undefined") return window.html2pdf;
    await loadScriptOnce("html2pdf", HTML2PDF_URL);
    return window.html2pdf;
  }

  async function ensurePptxGen() {
    if (typeof window.PptxGenJS !== "undefined") return window.PptxGenJS;
    await loadScriptOnce("pptxgen", PPTXGEN_URL);
    return window.PptxGenJS;
  }

  let aiReportsPromise = null;
  async function ensureAIReports() {
    if (typeof window.CEAIReportsModule !== "undefined") return window.CEAIReportsModule;
    if (aiReportsPromise) return aiReportsPromise;
    aiReportsPromise = (async () => {
      for (const [key, src] of AI_REPORT_SCRIPTS) {
        await loadScriptOnce(key, src);
      }
      return window.CEAIReportsModule;
    })().catch((err) => {
      aiReportsPromise = null;
      throw err;
    });
    return aiReportsPromise;
  }

  function isSlowOrSaveDataNetwork() {
    try {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (!conn) return false;
      if (conn.saveData) return true;
      if (["slow-2g", "2g", "3g"].includes(String(conn.effectiveType || "").toLowerCase())) return true;
      return false;
    } catch (_) {
      return false;
    }
  }

  let preloadScheduled = false;
  function scheduleIdlePreload() {
    if (preloadScheduled || isSlowOrSaveDataNetwork()) return;
    preloadScheduled = true;
    const run = () => {
      void ensureXlsx().catch(() => {});
      setTimeout(() => { void ensureHtml2Pdf().catch(() => {}); }, 2500);
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 6000 });
    } else {
      setTimeout(run, 5000);
    }
  }

  // Transparent click interceptor: if user clicks any Excel/PDF export button before idle preload ran, load it immediately
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button, a");
    if (!btn) return;
    const text = (btn.textContent || "").toLowerCase();
    const action = (btn.dataset?.action || "").toLowerCase();
    if (action === "export" || text.includes("excel") || text.includes("xlsx") || text.includes("exportar")) {
      if (typeof window.XLSX === "undefined") void ensureXlsx().catch(() => {});
    }
    if (text.includes("pdf") || text.includes("imprimir") || text.includes("boletim")) {
      if (typeof window.html2pdf === "undefined") void ensureHtml2Pdf().catch(() => {});
    }
  }, true);

  window.CELazyVendor = {
    ensureXlsx,
    ensureStyledXlsx,
    ensureHtml2Pdf,
    ensurePptxGen,
    ensureAIReports,
    scheduleIdlePreload,
    isSlowOrSaveDataNetwork
  };
})();
