/**
 * Unified report export — CSV, Excel, PDF/Print.
 */
(function () {
  "use strict";

  function escapeCsv(value) {
    return `"${String(value ?? "").replace(/"/g, '""')}"`;
  }

  function exportCsv(list, headers, rowFn, filename) {
    const rows = [headers.map(escapeCsv).join(",")];
    (list || []).forEach((r) => rows.push(rowFn(r).map(escapeCsv).join(",")));
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || `report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportExcel(list, headers, rowFn, filename, sheetTitle) {
    const title = sheetTitle || "Report";
    const headerRow = headers.map((h) => `<th>${h}</th>`).join("");
    const body = (list || []).map((r) => `<tr>${rowFn(r).map((c) => `<td>${c ?? ""}</td>`).join("")}</tr>`).join("");
    const html = `<html><head><meta charset="utf-8"></head><body><table border="1"><caption>${title}</caption><thead><tr>${headerRow}</tr></thead><tbody>${body}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || `report-${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPrint(html, title, options = {}) {
    // Custom print layouts must use this module's window so their page size,
    // columns and page breaks are preserved instead of being rebuilt by the
    // legacy finance printer.
    if (!options.styles && typeof exportFinancePrint === "function") {
      exportFinancePrint(html, title);
      return;
    }
    let win = null;
    try {
      win = window.open("", "_blank", "width=980,height=720");
    } catch (_) {}
    const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;padding:1.5rem;color:#122}h1{font-size:1.35rem}p.meta{color:#556;font-size:.85rem}table{width:100%;border-collapse:collapse;margin-top:1rem;font-size:.82rem}th,td{border:1px solid #ccd;padding:.45rem}th{background:#0b1f3f;color:#fff}.summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.65rem;margin:1rem 0}.card{border:1px solid #dde;border-radius:.5rem;padding:.65rem}.card span{display:block;color:#667;font-size:.68rem;text-transform:uppercase}.card strong{font-size:1rem;color:#0b1f3f}</style>${options.styles ? `<style>${options.styles}</style>` : ""}</head><body>${html}</body></html>`;
    if (win && win.document) {
      try {
        win.document.open();
        win.document.write(fullHtml);
        win.document.close();
        win.focus();
        setTimeout(() => {
          try { win.print(); } catch (_) {}
        }, 350);
        return;
      } catch (_) {}
    }
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    try {
      iframe.contentWindow.document.open();
      iframe.contentWindow.document.write(fullHtml);
      iframe.contentWindow.document.close();
      iframe.contentWindow.focus();
      setTimeout(() => {
        try { iframe.contentWindow.print(); } catch (_) {}
        setTimeout(() => iframe.parentNode?.removeChild(iframe), 60000);
      }, 350);
    } catch (_) {}
  }

  function buildPrintHtml(options = {}) {
    const { title, meta, summaryCards = [], headers = [], rows = [], emptyLabel = "—" } = options;
    const summary = summaryCards.length
      ? `<div class="summary">${summaryCards.map(([label, value]) => `<div class="card"><span>${label}</span><strong>${value}</strong></div>`).join("")}</div>`
      : "";
    const tableRows = rows.length
      ? rows.map((row) => `<tr>${row.map((c) => `<td>${c ?? ""}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${headers.length || 1}">${emptyLabel}</td></tr>`;
    return `
      <h1>${title || "Report"}</h1>
      ${meta ? `<p class="meta">${meta}</p>` : ""}
      ${summary}
      <table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${tableRows}</tbody></table>`;
  }

  function buildFilterMeta(filters = {}, labelFn = (k) => k) {
    if (!filters || typeof filters !== "object") return "";
    const parts = [];
    if (filters.period) parts.push(`${labelFn("period") || "Período"}: ${filters.period}`);
    if (filters.dateFrom || filters.dateTo) parts.push(`${filters.dateFrom || "..."} → ${filters.dateTo || "..."}`);
    if (filters.status) parts.push(`${labelFn("status") || "Estado"}: ${filters.status}`);
    if (filters.search) parts.push(`${labelFn("search") || "Pesquisa"}: "${filters.search}"`);
    return parts.join(" · ");
  }

  function exportDomain(adapter, list, stats, format, ctx = {}) {
    if (!adapter) return;
    const labelFn = ctx.labelFn || ((k) => k);
    const moneyFn = ctx.moneyFn || ((v) => v);
    const headers = adapter.exportHeaders ? adapter.exportHeaders(labelFn) : [];
    const rowFn = adapter.exportRow || ((r) => []);
    const title = adapter.titleKey ? labelFn(adapter.titleKey) : adapter.id;
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `${adapter.id}-report-${stamp}`;
    const filterSummary = buildFilterMeta(ctx.filters, labelFn);
    const excelTitle = filterSummary ? `${title} (${list.length}) — ${filterSummary}` : `${title} (${list.length})`;
    if (format === "excel") exportExcel(list, headers, rowFn, `${filename}.xls`, excelTitle);
    else if (format === "csv") exportCsv(list, headers, rowFn, `${filename}.csv`);
    else if (format === "print" || format === "pdf") {
      const summaryCards = adapter.printSummaryCards
        ? adapter.printSummaryCards(stats, labelFn, moneyFn)
        : [];
      const rows = list.map((r) => rowFn(r));
      const metaParts = [
        new Date().toLocaleString(),
        ctx.user ? `${ctx.user.name} (${ctx.user.role})` : "",
        filterSummary,
        `Total: ${list.length}`
      ].filter(Boolean);
      const meta = metaParts.join(" · ");
      exportPrint(buildPrintHtml({ title, meta, summaryCards, headers, rows, emptyLabel: labelFn("noResultsFound") }), title);
    }
  }

  window.CEReportsExport = { exportCsv, exportExcel, exportPrint, buildPrintHtml, exportDomain };
})();
