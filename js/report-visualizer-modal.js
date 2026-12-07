/**
 * Internal A4 Landscape Report Visualizer Modal
 * Renders paginated A4 landscape pages with full colors, KPI cards, SVG charts,
 * progressive scroll + page navigation, and direct PDF / Excel / CSV export actions.
 */
(function () {
  "use strict";

  const OVERLAY_ID = "ceReportVisualizerOverlay";
  const STYLE_ID = "ceReportVisualizerStyles";

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${OVERLAY_ID} {
        position: fixed;
        inset: 0;
        z-index: 1090;
        background: rgba(2, 6, 23, 0.85);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ce-vis-modal {
        position: fixed;
        inset: 25px;
        background: #0b1324;
        border: 1px solid rgba(245, 196, 81, 0.32);
        border-radius: 16px;
        box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        transition: inset 0.18s ease, border-radius 0.18s ease;
      }
      .ce-vis-modal.is-fullscreen {
        inset: 0;
        border-radius: 0;
        border: none;
      }
      @media (max-width: 575.98px) {
        .ce-vis-modal { inset: 8px; border-radius: 12px; }
      }
      .ce-vis-toolbar {
        background: linear-gradient(135deg, #081121 0%, #0f213d 100%);
        border-bottom: 2px solid #f5c451;
        padding: 12px 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        color: #f8fafc;
        flex-shrink: 0;
      }
      .ce-vis-stage {
        flex: 1;
        overflow-y: auto;
        overflow-x: auto;
        background: radial-gradient(circle at top, #17253d 0%, #0b1324 70%);
        padding: 24px 20px 40px;
      }
      .ce-vis-pages-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 24px;
        width: 100%;
      }
      .ce-vis-a4-page {
        width: 100%;
        max-width: 1122px;
        min-height: 760px;
        background: #ffffff;
        color: #0f172a;
        border-radius: 8px;
        box-shadow: 0 18px 46px rgba(0, 0, 0, 0.45);
        padding: 22px 28px 18px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
        position: relative;
        box-sizing: border-box;
        overflow: hidden;
      }
      .ce-vis-page-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        padding-bottom: 12px;
        border-bottom: 3px solid #081121;
        margin-bottom: 14px;
      }
      .ce-vis-kicker {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 1.2px;
        text-transform: uppercase;
        color: #b45309;
      }
      .ce-vis-page-title {
        font-size: 22px;
        font-weight: 800;
        color: #081121;
        margin: 2px 0 0;
        line-height: 1.2;
      }
      .ce-vis-page-sub {
        font-size: 12px;
        color: #475569;
        margin-top: 3px;
      }
      .ce-vis-kpis {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
        gap: 10px;
        margin-bottom: 14px;
      }
      .ce-vis-kpi {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-left: 4px solid #081121;
        border-radius: 8px;
        padding: 8px 12px;
      }
      .ce-vis-kpi-label {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #64748b;
        font-weight: 700;
      }
      .ce-vis-kpi-val {
        font-size: 18px;
        font-weight: 800;
        color: #0f172a;
        margin-top: 2px;
      }
      .ce-vis-comp-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        flex: 1;
        align-items: start;
      }
      @media (max-width: 900px) {
        .ce-vis-comp-grid { grid-template-columns: 1fr; }
        .ce-vis-a4-page { min-height: auto; padding: 16px; }
      }
      .ce-vis-panel {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        overflow: hidden;
        background: #ffffff;
      }
      .ce-vis-panel-head {
        padding: 8px 12px;
        font-size: 13px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .ce-vis-panel-head.submitted {
        background: #ecfdf5;
        color: #065f46;
        border-bottom: 2px solid #10b981;
      }
      .ce-vis-panel-head.missing {
        background: #fffbeb;
        color: #92400e;
        border-bottom: 2px solid #f59e0b;
      }
      .ce-vis-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11.5px;
      }
      .ce-vis-table th {
        background: #f1f5f9;
        color: #334155;
        font-weight: 700;
        text-transform: uppercase;
        font-size: 9.5px;
        padding: 5px 7px;
        border-bottom: 1px solid #cbd5e1;
        border-right: 1px solid #cbd5e1;
        text-align: left;
      }
      .ce-vis-table th:last-child {
        border-right: none;
      }
      .ce-vis-table td {
        padding: 4.5px 7px;
        border-bottom: 1px solid #e2e8f0;
        border-right: 1px solid #e2e8f0;
        color: #0f172a;
        vertical-align: middle;
        line-height: 1.25;
      }
      .ce-vis-table td:last-child {
        border-right: none;
      }
      .ce-vis-table tbody tr:nth-child(even) {
        background: #f8fafc;
      }
      .ce-vis-charts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 14px;
        margin-bottom: 14px;
      }
      .ce-vis-chart-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px 12px;
        color: #334155;
      }
      .ce-vis-chart-box :is(h1, h2, h3, h4, h5, h6, p, .panel-title, .chart-title, .card-title,
        .chart-label, .chart-value, .finance-chart-label, .finance-chart-value,
        .finance-donut-legend-label, .finance-donut-legend-value, .finance-line-label,
        .finance-chart-empty, .finance-donut-legend-item) {
        color: #334155 !important;
      }
      .ce-vis-chart-box .finance-donut-hole,
      .ce-vis-chart-box .finance-donut-hole :is(strong, span) {
        color: #f8fafc !important;
      }
      .ce-vis-chart-box :is(.chart-track, .finance-hbar-track) {
        background-color: #e2e8f0 !important;
      }
      .ce-vis-toolbar .btn {
        opacity: 1;
        text-shadow: none;
      }
      .ce-vis-toolbar .btn-outline-light { color: #f8fafc; border-color: #94a3b8; }
      .ce-vis-toolbar .btn-outline-danger { color: #fda4af; border-color: #fb7185; }
      .ce-vis-toolbar .btn-outline-success { color: #86efac; border-color: #4ade80; }
      .ce-vis-toolbar .btn-outline-info { color: #7dd3fc; border-color: #38bdf8; }
      .ce-vis-toolbar .btn-outline-cyan { color: #67e8f9; border-color: #22d3ee; }
      .ce-vis-toolbar .btn-outline-warning { color: #fde68a; border-color: #fbbf24; }
      .ce-vis-toolbar .btn-outline-secondary { color: #e2e8f0; border-color: #94a3b8; }
      .ce-vis-chart-box svg {
        max-width: 100%;
        height: auto;
      }
      .ce-vis-chart-box text {
        fill: #334155 !important;
      }
      .ce-vis-page-foot {
        margin-top: 14px;
        padding-top: 8px;
        border-top: 1px solid #e2e8f0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 10.5px;
        color: #64748b;
      }
    `;
    document.head.appendChild(style);
  }

  function buildComplianceSvg(submittedCount, missingCount, isPt, subText, missText) {
    const total = Math.max(1, submittedCount + missingCount);
    const subPct = Math.round((submittedCount / total) * 100);
    const missPct = 100 - subPct;
    const subWidth = Math.round((submittedCount / total) * 320);
    const subLbl = subText || (isPt ? "Submetido" : "Submitted");
    const missLbl = missText || (isPt ? "Não Submeteu" : "Missing");
    return `
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
        <svg width="320" height="18" viewBox="0 0 320 18" style="border-radius:9px;overflow:hidden;background:#fde68a;">
          <rect x="0" y="0" width="${subWidth}" height="18" fill="#10b981" />
          <rect x="${subWidth}" y="0" width="${320 - subWidth}" height="18" fill="#f59e0b" />
        </svg>
        <span style="font-size:11.5px;font-weight:700;color:#065f46;">✓ ${subPct}% ${escapeHtml(subLbl)} (${submittedCount})</span>
        <span style="font-size:11.5px;font-weight:700;color:#92400e;">○ ${missPct}% ${escapeHtml(missLbl)} (${missingCount})</span>
      </div>
    `;
  }

  function buildGroupComparisonPages(report) {
    const isPt = report?.isPt !== false;
    const isAttendance = report?.reportType === "attendance";
    const isFevo = report?.reportType === "fevo";
    const isAlec = report?.reportType === "alec";
    const hasServiceCol = isAttendance || isFevo;
    const groups = report?.groups || [];
    const firstPageChunk = 13;
    const contPageChunk = 21;
    const pages = [];

    const headers = isAlec
      ? (isPt ? ["Célula", "Líder", "Inscr.", "Form.", "Grad.", "F1≥14", "Pagos"] : ["Cell", "Leader", "Enr.", "Train.", "Grad.", "P1≥14", "Paid"])
      : isFevo
        ? (isPt ? ["Grupo", "Semana", "Actividade", "Líd.", "Mem.", "FT", "NC"] : ["Group", "Week", "Activity", "Ldr", "Mem", "FT", "NC"])
        : isAttendance
          ? (isPt ? ["Célula", "Data", "Culto", "Presentes", "Online", "FT", "NC", "Total"] : ["Cell", "Date", "Service", "Present", "Online", "FT", "NC", "Total"])
          : (isPt ? ["Célula", "Data", "Presentes", "Online", "FT", "NC", "Total"] : ["Cell", "Date", "Present", "Online", "FT", "NC", "Total"]);

    const renderRow = (row) => {
      const cols = isAlec
        ? [row.cellName, row.service || "—", row.attendance, row.firstTimers, row.newConverts, row.soulsWon, row.offering ?? 0]
        : hasServiceCol
          ? (isAttendance
            ? [row.cellName, row.date, row.service || "—", row.presentAttendance, row.onlineAttendance, row.firstTimers, row.newConverts, Number(row.presentAttendance || 0) + Number(row.onlineAttendance || 0) + Number(row.firstTimers || 0) + Number(row.newConverts || 0)]
            : [row.cellName, row.date, row.service || "—", row.attendance, row.firstTimers, row.newConverts, row.soulsWon])
          : [row.cellName, row.date, row.attendance, row.onlineAttendance, row.firstTimers, row.newConverts, Number(row.attendance || 0) + Number(row.onlineAttendance || 0) + Number(row.firstTimers || 0) + Number(row.newConverts || 0)];
      return `<tr>${cols.map((c, idx) => `<td style="${idx > (hasServiceCol ? 2 : 1) ? "text-align:center;font-weight:600;" : ""}${idx === 0 ? "font-weight:700;" : ""}">${escapeHtml(c)}</td>`).join("")}</tr>`;
    };

    const reportKicker = isAlec
      ? (isPt ? "ALEC · COMPARAÇÃO POR GRUPO & CÉLULA" : "ALEC · GROUP & CELL COMPARISON")
      : isFevo
        ? (isPt ? "F.E.V.O · COMPARAÇÃO POR EQUIPA & GRUPO" : "F.E.V.O · TEAM & GROUP COMPARISON")
        : isAttendance
          ? (isPt ? "RELATÓRIOS DE PRESENÇAS NO CULTO · COMPARAÇÃO POR GRUPO" : "CHURCH SERVICE ATTENDANCE REPORTS · GROUP COMPARISON")
          : (isPt ? "RELATÓRIOS SEMANAIS DE CÉLULAS · COMPARAÇÃO POR GRUPO" : "WEEKLY CELL REPORTS · GROUP COMPARISON");
    const subPanelTitle = isAlec ? (isPt ? "COM ALUNOS ALEC" : "WITH ALEC STUDENTS") : (isPt ? "SUBMETIDO" : "SUBMITTED");
    const missPanelTitle = isAlec ? (isPt ? "SEM ALUNOS ALEC" : "NO ALEC STUDENTS") : (isPt ? "NÃO SUBMETEU" : "DID NOT SUBMIT");
    const subKpiLabel = isAlec ? (isPt ? "Com Alunos" : "With Students") : (isPt ? "Submetido" : "Submitted");
    const missKpiLabel = isAlec ? (isPt ? "Sem Alunos" : "No Students") : (isPt ? "Não Submeteu" : "Did Not Submit");

    groups.forEach((group) => {
      const subRows = group.submitted || [];
      const missRows = group.missing || [];
      const totalAtt = subRows.reduce((s, r) => s + Number(r.attendance || 0), 0);
      const totalPresent = subRows.reduce((s, r) => s + Number(r.presentAttendance || 0), 0);
      const totalOnline = subRows.reduce((s, r) => s + Number(r.onlineAttendance || 0), 0);
      const totalFt = subRows.reduce((s, r) => s + Number(r.firstTimers || 0), 0);
      const totalNc = subRows.reduce((s, r) => s + Number(r.newConverts || 0), 0);
      const maxLen = Math.max(subRows.length, missRows.length);
      const remainingAfterFirst = Math.max(0, maxLen - firstPageChunk);
      const totalPagesForGroup = 1 + (remainingAfterFirst > 0 ? Math.ceil(remainingAfterFirst / contPageChunk) : 0);

      for (let p = 0; p < totalPagesForGroup; p++) {
        const start = p === 0 ? 0 : firstPageChunk + (p - 1) * contPageChunk;
        const end = p === 0 ? firstPageChunk : start + contPageChunk;
        const subSlice = subRows.slice(start, end);
        const missSlice = missRows.slice(start, end);
        const subEmptyMsg = p > 0 && subRows.length > 0
          ? (isPt ? "Todos os registos submetidos listados na página anterior" : "All submitted records listed on previous page")
          : (isPt ? "Nenhum registo submetido" : "No submitted records");
        const missEmptyMsg = p > 0 && missRows.length > 0
          ? (isPt ? "Todos os registos em falta listados na página anterior" : "All missing records listed on previous page")
          : (isPt ? "Todas as células submeteram" : "All cells submitted");

        const dirName = String(group.followupDirectorName || "").trim();
        const dirPhone = String(group.followupDirectorPhone || "").trim();
        const isLeaderFallback = group.contactRole === "leader";
        const contactLabel = isLeaderFallback
          ? (isPt ? "Líder de Grupo:" : "Cell Group Leader:")
          : (isPt ? "Director(a) de Follow-up do Grupo:" : "Group Follow-up Director:");
        const telHref = dirPhone ? `tel:${dirPhone.replace(/[^\d+]/g, "")}` : "";
        const directorLine = `
          <div style="margin-top:6px;font-size:11.5px;color:#334155;font-weight:600;">
            <span style="color:#64748b;">${contactLabel}</span>
            <strong style="color:#081121;">${escapeHtml(dirName || "—")}</strong>
            ${dirPhone ? ` <span style="color:#94a3b8;">|</span> <a href="${escapeHtml(telHref)}" style="color:#0284c7;text-decoration:none;font-weight:700;"><i class="bi bi-telephone-fill me-1" style="font-size:10px;"></i>${escapeHtml(dirPhone)}</a>` : ""}
          </div>
        `;

        const headerBlock = p === 0 ? `
          <div class="ce-vis-page-head">
            <div>
              <div class="ce-vis-kicker">${escapeHtml(reportKicker)}</div>
              <h2 class="ce-vis-page-title">${escapeHtml(group.name || "—")}</h2>
              <div class="ce-vis-page-sub">${escapeHtml(report.churchName || "—")}${report.periodLabel ? ` · ${escapeHtml(report.periodLabel)}` : ""}</div>
            </div>
            <div style="text-align:right;">
              <span style="display:inline-block;background:#081121;color:#f5c451;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:800;">
                ${isPt ? "A4 PAISAGEM" : "A4 LANDSCAPE"}
              </span>
              ${directorLine}
            </div>
          </div>
          ${buildComplianceSvg(subRows.length, missRows.length, isPt, subKpiLabel, missKpiLabel)}
          <div class="ce-vis-kpis">
            <div class="ce-vis-kpi"><div class="ce-vis-kpi-label">${isPt ? "Total Células" : "Total Cells"}</div><div class="ce-vis-kpi-val">${subRows.length + missRows.length}</div></div>
            <div class="ce-vis-kpi" style="border-left-color:#10b981;"><div class="ce-vis-kpi-label">${subKpiLabel}</div><div class="ce-vis-kpi-val" style="color:#065f46;">${subRows.length}</div></div>
            <div class="ce-vis-kpi" style="border-left-color:#f59e0b;"><div class="ce-vis-kpi-label">${missKpiLabel}</div><div class="ce-vis-kpi-val" style="color:#92400e;">${missRows.length}</div></div>
            ${isAttendance ? `<div class="ce-vis-kpi" style="border-left-color:#0284c7;"><div class="ce-vis-kpi-label">${isPt ? "Presentes" : "Present"}</div><div class="ce-vis-kpi-val" style="color:#0369a1;">${totalPresent}</div></div>
            <div class="ce-vis-kpi" style="border-left-color:#0ea5e9;"><div class="ce-vis-kpi-label">Online</div><div class="ce-vis-kpi-val" style="color:#0369a1;">${totalOnline}</div></div>
            <div class="ce-vis-kpi" style="border-left-color:#7c3aed;"><div class="ce-vis-kpi-label">Total</div><div class="ce-vis-kpi-val">${totalPresent + totalOnline + totalFt + totalNc}</div></div>` : `<div class="ce-vis-kpi" style="border-left-color:#0284c7;"><div class="ce-vis-kpi-label">${isAlec ? (isPt ? "Inscritos" : "Enrolled") : "ATT"}</div><div class="ce-vis-kpi-val" style="color:#0369a1;">${totalAtt}</div></div>`}
            ${!isAttendance && !isFevo && !isAlec ? `<div class="ce-vis-kpi" style="border-left-color:#7c3aed;"><div class="ce-vis-kpi-label">${isPt ? "Total" : "Total"}</div><div class="ce-vis-kpi-val">${totalAtt + totalOnline + totalFt + totalNc}</div></div>` : ""}
            <div class="ce-vis-kpi" style="border-left-color:#7c3aed;"><div class="ce-vis-kpi-label">${isAlec ? (isPt ? "Grad. / Pagos" : "Grad. / Paid") : "FT / NC"}</div><div class="ce-vis-kpi-val">${isAlec ? `${totalNc} / ${subRows.reduce((s, r) => s + Number(r.offering || 0), 0)}` : `${totalFt} / ${totalNc}`}</div></div>
          </div>
        ` : "";

        pages.push(`
          <div class="ce-vis-page-body">
            ${headerBlock}
            <div class="ce-vis-comp-grid">
              <div class="ce-vis-panel">
                <div class="ce-vis-panel-head submitted">
                  <span>✓ ${subPanelTitle}</span>
                  <span>${subRows.length}</span>
                </div>
                <table class="ce-vis-table">
                  <thead><tr>${headers.map((h, i) => `<th style="${i > (hasServiceCol ? 2 : 1) ? "text-align:center;" : ""}">${escapeHtml(h)}</th>`).join("")}</tr></thead>
                  <tbody>${subSlice.length ? subSlice.map(renderRow).join("") : `<tr><td colspan="${headers.length}" style="text-align:center;color:#64748b;font-style:italic;padding:16px;">${subEmptyMsg}</td></tr>`}</tbody>
                </table>
              </div>
              <div class="ce-vis-panel">
                <div class="ce-vis-panel-head missing">
                  <span>○ ${missPanelTitle}</span>
                  <span>${missRows.length}</span>
                </div>
                <table class="ce-vis-table">
                  <thead><tr>${headers.map((h, i) => `<th style="${i > (hasServiceCol ? 2 : 1) ? "text-align:center;" : ""}">${escapeHtml(h)}</th>`).join("")}</tr></thead>
                  <tbody>${missSlice.length ? missSlice.map(renderRow).join("") : `<tr><td colspan="${headers.length}" style="text-align:center;color:#065f46;font-style:italic;padding:16px;">${missEmptyMsg}</td></tr>`}</tbody>
                </table>
              </div>
            </div>
          </div>
        `);
      }
    });

    return pages;
  }

  function buildTableReportPages({ title = "", subtitle = "", kicker = "", summaryCards = [], chartsHtml = "", headers = [], rows = [], rowsPerPage = 16, isPt = true } = {}) {
    const pages = [];
    const safeRows = Array.isArray(rows) ? rows : [];
    const firstChunk = Math.max(6, chartsHtml ? Math.min(rowsPerPage, 9) : rowsPerPage);
    const chunks = [];
    if (!safeRows.length) {
      chunks.push([]);
    } else {
      chunks.push(safeRows.slice(0, firstChunk));
      for (let i = firstChunk; i < safeRows.length; i += rowsPerPage) {
        chunks.push(safeRows.slice(i, i + rowsPerPage));
      }
    }

    chunks.forEach((chunk, pageIdx) => {
      const isFirst = pageIdx === 0;
      const kpisHtml = isFirst && summaryCards.length ? `
        <div class="ce-vis-kpis">
          ${summaryCards.map((c) => `
            <div class="ce-vis-kpi">
              <div class="ce-vis-kpi-label">${escapeHtml(c.label || "")}</div>
              <div class="ce-vis-kpi-val">${escapeHtml(c.value ?? "0")}</div>
            </div>
          `).join("")}
        </div>
      ` : "";
      const chartsBlock = isFirst && chartsHtml ? `<div class="ce-vis-charts-grid">${chartsHtml}</div>` : "";
      const tableHtml = headers.length ? `
        <div class="ce-vis-panel" style="flex:1;">
          <table class="ce-vis-table">
            <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
            <tbody>
              ${chunk.length
                ? chunk.map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell ?? "—")}</td>`).join("")}</tr>`).join("")
                : `<tr><td colspan="${headers.length}" style="text-align:center;color:#64748b;padding:20px;">${isPt ? "Sem dados para visualizar" : "No data to visualize"}</td></tr>`}
            </tbody>
          </table>
        </div>
      ` : "";

      pages.push(`
        <div class="ce-vis-page-body">
          <div class="ce-vis-page-head">
            <div>
              <div class="ce-vis-kicker">${escapeHtml(kicker || (isPt ? "CHRIST EMBASSY MOÇAMBIQUE · RELATÓRIO INTERNO" : "CHRIST EMBASSY MOZAMBIQUE · INTERNAL REPORT"))}</div>
              <h2 class="ce-vis-page-title">${escapeHtml(title)}${chunks.length > 1 ? ` · ${isPt ? "Página" : "Page"} ${pageIdx + 1}/${chunks.length}` : ""}</h2>
              ${subtitle ? `<div class="ce-vis-page-sub">${escapeHtml(subtitle)}</div>` : ""}
            </div>
            <span style="display:inline-block;background:#081121;color:#f5c451;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:800;">
              ${isPt ? "A4 PAISAGEM" : "A4 LANDSCAPE"}
            </span>
          </div>
          ${kpisHtml}
          ${chartsBlock}
          ${tableHtml}
        </div>
      `);
    });

    return pages;
  }

  function close() {
    if (document.fullscreenElement) {
      try { void document.exitFullscreen(); } catch (_) {}
    }
    const existing = document.getElementById(OVERLAY_ID);
    if (existing) existing.remove();
    if (window.__ceVisKeyHandler) {
      document.removeEventListener("keydown", window.__ceVisKeyHandler);
      window.__ceVisKeyHandler = null;
    }
    if (window.__ceVisFsHandler) {
      document.removeEventListener("fullscreenchange", window.__ceVisFsHandler);
      window.__ceVisFsHandler = null;
    }
    if (window.__ceVisObserver) {
      window.__ceVisObserver.disconnect();
      window.__ceVisObserver = null;
    }
  }

  function renderComparisonReportToJpegs(report, onProgress) {
    const isPt = report?.isPt !== false;
    const isAttendance = report?.reportType === "attendance";
    const isFevo = report?.reportType === "fevo";
    const isAlec = report?.reportType === "alec";
    const hasServiceCol = isAttendance || isFevo;
    const groups = report?.groups || [];
    const firstPageChunk = 13;
    const contPageChunk = 21;
    const today = new Date().toISOString().slice(0, 10);
    const width = 1684;
    const height = 1140;

    // Build flat page plan first so we know exact totalPages
    const plan = [];
    groups.forEach((group) => {
      const subRows = group.submitted || [];
      const missRows = group.missing || [];
      const maxLen = Math.max(subRows.length, missRows.length);
      const rem = Math.max(0, maxLen - firstPageChunk);
      const pagesForGroup = 1 + (rem > 0 ? Math.ceil(rem / contPageChunk) : 0);
      for (let p = 0; p < pagesForGroup; p++) {
        const start = p === 0 ? 0 : firstPageChunk + (p - 1) * contPageChunk;
        const end = p === 0 ? firstPageChunk : start + contPageChunk;
        plan.push({ group, p, start, end, subRows, missRows });
      }
    });

    const totalPages = plan.length;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const fitText = (text, maxW, font) => {
      ctx.font = font;
      let val = String(text ?? "");
      while (val && ctx.measureText(val).width > maxW) val = `${val.slice(0, -2)}…`;
      return val;
    };
    const roundRect = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
    };

    const headers = isAlec
      ? (isPt ? ["CÉLULA", "LÍDER", "INSCR.", "FORM.", "GRAD.", "F1≥14", "PAGOS"] : ["CELL", "LEADER", "ENR.", "TRAIN.", "GRAD.", "P1≥14", "PAID"])
      : isFevo
        ? (isPt ? ["GRUPO", "SEMANA", "ACTIVIDADE", "LÍD.", "MEM.", "FT", "NC"] : ["GROUP", "WEEK", "ACTIVITY", "LDR", "MEM", "FT", "NC"])
        : isAttendance
          ? (isPt ? ["CÉLULA", "DATA", "CULTO", "PRESENTES", "ONLINE", "FT", "NC", "TOTAL"] : ["CELL", "DATE", "SERVICE", "PRESENT", "ONLINE", "FT", "NC", "TOTAL"])
          : (isPt ? ["CÉLULA", "DATA", "PRESENTES", "ONLINE", "FT", "NC", "TOTAL"] : ["CELL", "DATE", "PRESENT", "ONLINE", "FT", "NC", "TOTAL"]);
    const reportKicker = isAlec
      ? (isPt ? "ALEC · COMPARAÇÃO POR GRUPO & CÉLULA" : "ALEC · GROUP & CELL COMPARISON")
      : isFevo
        ? (isPt ? "F.E.V.O · COMPARAÇÃO POR EQUIPA & GRUPO" : "F.E.V.O · TEAM & GROUP COMPARISON")
        : isAttendance
          ? (isPt ? "RELATÓRIOS DE PRESENÇAS NO CULTO · COMPARAÇÃO POR GRUPO" : "CHURCH SERVICE ATTENDANCE REPORTS · GROUP COMPARISON")
          : (isPt ? "RELATÓRIOS SEMANAIS DE CÉLULAS · COMPARAÇÃO POR GRUPO" : "WEEKLY CELL REPORTS · GROUP COMPARISON");

    return (async () => {
      const out = [];
      for (let idx = 0; idx < totalPages; idx++) {
        const { group, p, start, end, subRows, missRows } = plan[idx];
        const subSlice = subRows.slice(start, end);
        const missSlice = missRows.slice(start, end);
        const totalAtt = subRows.reduce((s, r) => s + Number(r.attendance || 0), 0);
        const totalFt = subRows.reduce((s, r) => s + Number(r.firstTimers || 0), 0);
        const totalNc = subRows.reduce((s, r) => s + Number(r.newConverts || 0), 0);

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        const m = 48;
        let curY = 44;

        if (p === 0) {
          // Kicker & Title
          ctx.fillStyle = "#b45309";
          ctx.font = "bold 16px Arial";
          ctx.textAlign = "left";
          ctx.fillText(reportKicker, m, curY + 14);
          ctx.fillStyle = "#081121";
          ctx.font = "bold 34px Arial";
          ctx.fillText(fitText(group.name || "—", 960, "bold 34px Arial"), m, curY + 54);
          ctx.fillStyle = "#475569";
          ctx.font = "18px Arial";
          const subText = `${report.churchName || "—"}${report.periodLabel ? ` · ${report.periodLabel}` : ""}`;
          ctx.fillText(fitText(subText, 960, "18px Arial"), m, curY + 82);

          // Right badge + Director / Leader
          ctx.fillStyle = "#081121";
          roundRect(width - m - 165, curY, 165, 34, 8);
          ctx.fill();
          ctx.fillStyle = "#f5c451";
          ctx.font = "bold 15px Arial";
          ctx.textAlign = "center";
          ctx.fillText(isPt ? "A4 PAISAGEM" : "A4 LANDSCAPE", width - m - 82.5, curY + 22);

          const dirName = String(group.followupDirectorName || "").trim();
          const dirPhone = String(group.followupDirectorPhone || "").trim();
          const contactLabel = group.contactRole === "leader"
            ? (isPt ? "Líder de Grupo:" : "Cell Group Leader:")
            : (isPt ? "Director(a) de Follow-up do Grupo:" : "Group Follow-up Director:");
          const dirStr = `${contactLabel} ${dirName || "—"}${dirPhone ? ` | ${dirPhone}` : ""}`;
          ctx.fillStyle = "#081121";
          ctx.font = "bold 16px Arial";
          ctx.textAlign = "right";
          ctx.fillText(fitText(dirStr, 620, "bold 16px Arial"), width - m, curY + 72);
          ctx.textAlign = "left";

          curY += 102;
          ctx.strokeStyle = "#081121";
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(m, curY); ctx.lineTo(width - m, curY); ctx.stroke();
          curY += 20;

          // Compliance bar
          const tot = Math.max(1, subRows.length + missRows.length);
          const subPct = Math.round((subRows.length / tot) * 100);
          const missPct = 100 - subPct;
          const barW = 460;
          const subW = Math.round((subRows.length / tot) * barW);
          ctx.fillStyle = "#fde68a";
          roundRect(m, curY, barW, 22, 11);
          ctx.fill();
          if (subW > 0) {
            ctx.fillStyle = "#10b981";
            roundRect(m, curY, Math.max(14, subW), 22, 11);
            ctx.fill();
          }
          const subShortLbl = isAlec ? (isPt ? "Com Alunos" : "With Students") : (isPt ? "Submetido" : "Submitted");
          const missShortLbl = isAlec ? (isPt ? "Sem Alunos" : "No Students") : (isPt ? "Não Submeteu" : "Missing");
          ctx.font = "bold 17px Arial";
          ctx.fillStyle = "#065f46";
          ctx.fillText(`✓ ${subPct}% ${subShortLbl} (${subRows.length})`, m + barW + 18, curY + 17);
          ctx.fillStyle = "#92400e";
          ctx.fillText(`○ ${missPct}% ${missShortLbl} (${missRows.length})`, m + barW + 250, curY + 17);
          curY += 38;

          // 5 KPI Cards
          const totalPaidAlec = subRows.reduce((s, r) => s + Number(r.offering || 0), 0);
          const kpis = [
            { label: isPt ? "TOTAL CÉLULAS" : "TOTAL CELLS", val: String(subRows.length + missRows.length), accent: "#081121", fg: "#0f172a" },
            { label: isAlec ? (isPt ? "COM ALUNOS" : "WITH STUDENTS") : (isPt ? "SUBMETIDO" : "SUBMITTED"), val: String(subRows.length), accent: "#10b981", fg: "#065f46" },
            { label: isAlec ? (isPt ? "SEM ALUNOS" : "NO STUDENTS") : (isPt ? "NÃO SUBMETEU" : "DID NOT SUBMIT"), val: String(missRows.length), accent: "#f59e0b", fg: "#92400e" },
            ...(isAttendance ? [
              { label: isPt ? "PRESENTES" : "PRESENT", val: String(subRows.reduce((s, r) => s + Number(r.presentAttendance || 0), 0)), accent: "#0284c7", fg: "#0369a1" },
              { label: "ONLINE", val: String(subRows.reduce((s, r) => s + Number(r.onlineAttendance || 0), 0)), accent: "#0ea5e9", fg: "#0369a1" },
              { label: isPt ? "TOTAL" : "TOTAL", val: String(subRows.reduce((s, r) => s + Number(r.presentAttendance || 0) + Number(r.onlineAttendance || 0) + Number(r.firstTimers || 0) + Number(r.newConverts || 0), 0)), accent: "#7c3aed", fg: "#5b21b6" },
            ] : [{ label: isAlec ? (isPt ? "INSCRITOS" : "ENROLLED") : "ATT", val: String(totalAtt), accent: "#0284c7", fg: "#0369a1" }]),
            ...(!isAttendance && !isFevo && !isAlec ? [{ label: isPt ? "TOTAL" : "TOTAL", val: String(totalAtt + subRows.reduce((s, r) => s + Number(r.onlineAttendance || 0) + Number(r.firstTimers || 0) + Number(r.newConverts || 0), 0)), accent: "#7c3aed", fg: "#5b21b6" }] : []),
            { label: isAlec ? (isPt ? "GRAD. / PAGOS" : "GRAD. / PAID") : "FT / NC", val: isAlec ? `${totalNc} / ${totalPaidAlec}` : `${totalFt} / ${totalNc}`, accent: "#7c3aed", fg: "#0f172a" },
          ];
          const kGap = 16;
          const kW = (width - m * 2 - kGap * (kpis.length - 1)) / kpis.length;
          kpis.forEach((k, ki) => {
            const kx = m + ki * (kW + kGap);
            ctx.fillStyle = "#f8fafc";
            ctx.strokeStyle = "#e2e8f0";
            ctx.lineWidth = 1.5;
            roundRect(kx, curY, kW, 72, 10);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = k.accent;
            ctx.fillRect(kx, curY + 4, 6, 64);
            ctx.fillStyle = "#64748b";
            ctx.font = "bold 13px Arial";
            ctx.fillText(k.label, kx + 18, curY + 25);
            ctx.fillStyle = k.fg;
            ctx.font = "bold 26px Arial";
            ctx.fillText(k.val, kx + 18, curY + 56);
          });
          curY += 92;
        }

        // Side-by-side panels
        const pGap = 24;
        const pW = (width - m * 2 - pGap) / 2;
        const pBottom = height - 64;
        const pHeadH = 44;
        const tHeadH = 34;
        const rowsTop = curY + pHeadH + tHeadH;
        const rowCount = Math.max(subSlice.length, missSlice.length, 1);
        const rowH = Math.min(35, Math.floor((pBottom - rowsTop - 8) / Math.max(rowCount, 1)));
        const colW = isAlec
          ? [pW * 0.34, pW * 0.26, pW * 0.08, pW * 0.08, pW * 0.08, pW * 0.08, pW * 0.08]
          : isAttendance
            ? [pW * 0.27, pW * 0.12, pW * 0.13, pW * 0.09, pW * 0.09, pW * 0.08, pW * 0.08, pW * 0.14]
            : isFevo
            ? [pW * 0.38, pW * 0.16, pW * 0.18, pW * 0.07, pW * 0.07, pW * 0.07, pW * 0.07]
          : [pW * 0.34, pW * 0.15, pW * 0.10, pW * 0.10, pW * 0.09, pW * 0.09, pW * 0.13];

        const subPanelHead = isAlec ? (isPt ? "COM ALUNOS ALEC" : "WITH ALEC STUDENTS") : (isPt ? "SUBMETIDO" : "SUBMITTED");
        const missPanelHead = isAlec ? (isPt ? "SEM ALUNOS ALEC" : "NO ALEC STUDENTS") : (isPt ? "NÃO SUBMETEU" : "DID NOT SUBMIT");
        const panels = [
          { x: m, title: `✓ ${subPanelHead}`, count: subRows.length, rows: subSlice, bg: "#ecfdf5", fg: "#065f46", border: "#10b981", empty: p > 0 && subRows.length > 0 ? (isPt ? "Todos os registos submetidos listados na página anterior" : "All submitted records listed on previous page") : (isPt ? "Nenhum registo encontrado" : "No records found") },
          { x: m + pW + pGap, title: `○ ${missPanelHead}`, count: missRows.length, rows: missSlice, bg: "#fffbeb", fg: "#92400e", border: "#f59e0b", empty: p > 0 && missRows.length > 0 ? (isPt ? "Todos os registos em falta listados na página anterior" : "All missing records listed on previous page") : (isPt ? "Todas as células têm alunos" : "All cells have students") },
        ];

        panels.forEach((panel) => {
          const panelH = Math.max(130, pHeadH + tHeadH + (panel.rows.length ? panel.rows.length * rowH + 8 : 54));
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 1.5;
          roundRect(panel.x, curY, pW, Math.min(panelH, pBottom - curY), 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = panel.bg;
          ctx.fillRect(panel.x + 1, curY + 1, pW - 2, pHeadH);
          ctx.strokeStyle = panel.border;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(panel.x + 1, curY + pHeadH); ctx.lineTo(panel.x + pW - 1, curY + pHeadH); ctx.stroke();

          ctx.fillStyle = panel.fg;
          ctx.font = "bold 18px Arial";
          ctx.textAlign = "left";
          ctx.fillText(panel.title, panel.x + 16, curY + 29);
          ctx.textAlign = "right";
          ctx.fillText(String(panel.count), panel.x + pW - 16, curY + 29);
          ctx.textAlign = "left";

          ctx.fillStyle = "#f1f5f9";
          ctx.fillRect(panel.x + 1, curY + pHeadH + 1, pW - 2, tHeadH);
          ctx.fillStyle = "#334155";
          ctx.font = "bold 13px Arial";
          let cx = panel.x + 10;
          const centerAfter = hasServiceCol ? 2 : 1;
          headers.forEach((h, hi) => {
            if (hi > centerAfter) {
              ctx.textAlign = "center";
              ctx.fillText(h, cx + colW[hi] / 2 - 4, curY + pHeadH + 22);
              ctx.textAlign = "left";
            } else {
              ctx.fillText(h, cx + 4, curY + pHeadH + 22);
            }
            cx += colW[hi];
          });

          if (!panel.rows.length) {
            ctx.fillStyle = "#64748b";
            ctx.font = "italic 16px Arial";
            ctx.textAlign = "center";
            ctx.fillText(panel.empty, panel.x + pW / 2, rowsTop + 32);
            ctx.textAlign = "left";
          } else {
            panel.rows.forEach((row, ri) => {
              const ry = rowsTop + ri * rowH;
              if (ri % 2 === 1) {
                ctx.fillStyle = "#f8fafc";
                ctx.fillRect(panel.x + 1, ry, pW - 2, rowH);
              }
              ctx.strokeStyle = "#e2e8f0";
              ctx.lineWidth = 1;
              ctx.beginPath(); ctx.moveTo(panel.x + 1, ry + rowH); ctx.lineTo(panel.x + pW - 1, ry + rowH); ctx.stroke();

              const vals = isAlec
                ? [row.cellName, row.service || "—", row.attendance, row.firstTimers, row.newConverts, row.soulsWon, row.offering ?? 0]
                : hasServiceCol
                  ? (isAttendance
            ? [row.cellName, row.date, row.service || "—", row.presentAttendance, row.onlineAttendance, row.firstTimers, row.newConverts, Number(row.presentAttendance || 0) + Number(row.onlineAttendance || 0) + Number(row.firstTimers || 0) + Number(row.newConverts || 0)]
                    : [row.cellName, row.date, row.service || "—", row.attendance, row.firstTimers, row.newConverts, row.soulsWon])
                  : [row.cellName, row.date, row.attendance, row.onlineAttendance, row.firstTimers, row.newConverts, Number(row.attendance || 0) + Number(row.onlineAttendance || 0) + Number(row.firstTimers || 0) + Number(row.newConverts || 0)];
              cx = panel.x + 10;
              vals.forEach((v, vi) => {
                const fnt = vi === 0 || vi > centerAfter ? "bold 15px Arial" : "15px Arial";
                ctx.fillStyle = "#0f172a";
                const txt = fitText(v, colW[vi] - 10, fnt);
                ctx.font = fnt;
                if (vi > centerAfter) {
                  ctx.textAlign = "center";
                  ctx.fillText(txt, cx + colW[vi] / 2 - 4, ry + rowH * 0.68);
                  ctx.textAlign = "left";
                } else {
                  ctx.fillText(txt, cx + 4, ry + rowH * 0.68);
                }
                cx += colW[vi];
              });
            });
          }
        });

        // Footer
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(m, height - 46); ctx.lineTo(width - m, height - 46); ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.font = "15px Arial";
        ctx.textAlign = "left";
        ctx.fillText("Christ Embassy Moçambique · Portal de Operações", m, height - 20);
        ctx.textAlign = "right";
        ctx.fillText(`${today} · ${isPt ? "Página" : "Page"} ${idx + 1} / ${totalPages}`, width - m, height - 20);
        ctx.textAlign = "left";

        out.push({ dataUrl: canvas.toDataURL("image/jpeg", 0.92), w: width, h: height });
        if (typeof onProgress === "function") onProgress(idx + 1, totalPages);
        if (idx % 6 === 5) await new Promise((r) => setTimeout(r, 0));
      }
      return out;
    })();
  }

  function downloadLandscapePdfFromJpegs(jpegs, fileName) {
    const pages = (jpegs || []).map((item) => {
      const binary = atob(item.dataUrl.split(",")[1]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return { bytes, w: item.w, h: item.h };
    });
    const encoder = new TextEncoder();
    const chunks = [];
    const offsets = [0];
    let byteLength = 0;
    const append = (chunk) => {
      const b = typeof chunk === "string" ? encoder.encode(chunk) : chunk;
      chunks.push(b);
      byteLength += b.length;
    };
    const object = (id, body) => {
      offsets[id] = byteLength;
      append(`${id} 0 obj\n${body}\nendobj\n`);
    };
    append("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    object(1, "<< /Type /Catalog /Pages 2 0 R >>");
    const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
    object(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
    const pageW = 841.89;
    const pageH = 595.28;
    pages.forEach((p, idx) => {
      const pageId = 3 + idx * 3;
      const contentId = pageId + 1;
      const imageId = pageId + 2;
      const scale = Math.min((pageW - 24) / p.w, (pageH - 24) / p.h);
      const drawW = (p.w * scale).toFixed(2);
      const drawH = (p.h * scale).toFixed(2);
      const drawX = ((pageW - Number(drawW)) / 2).toFixed(2);
      const drawY = ((pageH - Number(drawH)) / 2).toFixed(2);
      object(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);
      const stream = `q\n${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm\n/Im0 Do\nQ\n`;
      object(contentId, `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      offsets[imageId] = byteLength;
      append(`${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
      append(p.bytes);
      append("\nendstream\nendobj\n");
    });
    const xrefOffset = byteLength;
    append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (let id = 1; id < offsets.length; id++) append(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
    append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
    const pdfBlob = new Blob(chunks, { type: "application/pdf" });
    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName || `report-${new Date().toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function exportComparisonReportToPdf(report, fileName) {
    if (!report?.groups?.length) return;
    const jpegs = await renderComparisonReportToJpegs(report);
    const safeChurch = String(report.churchName || "church")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "church";
    const name = fileName || `${report.filePrefix || "cell-group-comparison"}-${safeChurch}-${new Date().toISOString().slice(0, 10)}.pdf`;
    downloadLandscapePdfFromJpegs(jpegs, name);
  }

  function open({ title = "Relatório", subtitle = "", pagesHtml = [], comparisonReport = null, onExportPdf = null, onExportExcel = null, onExportCsv = null, isPt = true } = {}) {
    ensureStyles();
    close();

    const safePages = Array.isArray(pagesHtml) && pagesHtml.length ? pagesHtml : [`<div class="p-4 text-center">${isPt ? "Sem páginas para visualizar." : "No pages to visualize."}</div>`];
    const totalPages = safePages.length;
    const today = new Date().toISOString().slice(0, 10);

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML = `
      <div class="ce-vis-modal">
        <div class="ce-vis-toolbar">
          <div style="min-width:200px;">
            <div style="font-weight:800;font-size:1rem;color:#f5c451;"><i class="bi bi-file-earmark-richtext me-2"></i>${escapeHtml(title)}</div>
            ${subtitle ? `<div class="small text-secondary">${escapeHtml(subtitle)}</div>` : ""}
          </div>
          <div class="d-flex align-items-center gap-2 flex-wrap">
            <div class="btn-group btn-group-sm" role="group" aria-label="${isPt ? "Zoom" : "Zoom"}">
              <button type="button" class="btn btn-outline-light" data-vis-zoom="out" title="${isPt ? "Reduzir Zoom" : "Zoom Out"}"><i class="bi bi-dash-lg"></i></button>
              <button type="button" class="btn btn-dark text-info fw-bold" data-vis-zoom="reset" data-vis-zoom-indicator title="${isPt ? "Repor 100%" : "Reset 100%"}">100%</button>
              <button type="button" class="btn btn-outline-light" data-vis-zoom="in" title="${isPt ? "Aumentar Zoom" : "Zoom In"}"><i class="bi bi-plus-lg"></i></button>
            </div>
            <div class="btn-group btn-group-sm" role="group">
              <button type="button" class="btn btn-outline-light" data-vis-prev title="${isPt ? "Página Anterior" : "Previous Page"}"><i class="bi bi-chevron-left"></i></button>
              <span class="btn btn-dark disabled text-warning fw-bold" data-vis-page-indicator style="opacity:1;">1 / ${totalPages}</span>
              <button type="button" class="btn btn-outline-light" data-vis-next title="${isPt ? "Próxima Página" : "Next Page"}"><i class="bi bi-chevron-right"></i></button>
            </div>
            ${onExportPdf ? `<button type="button" class="btn btn-sm btn-outline-danger fw-semibold" data-vis-export="pdf"><i class="bi bi-file-earmark-pdf me-1"></i>${isPt ? "Baixar PDF" : "Download PDF"}</button>` : ""}
            ${onExportExcel ? `<button type="button" class="btn btn-sm btn-outline-success fw-semibold" data-vis-export="excel"><i class="bi bi-file-earmark-excel me-1"></i>${isPt ? "Baixar Excel" : "Download Excel"}</button>` : ""}
            <button type="button" class="btn btn-sm btn-outline-info fw-semibold" data-vis-export="pptx" title="${isPt ? "Baixar PowerPoint (16:9 vMix)" : "Download PowerPoint (16:9 vMix)"}"><i class="bi bi-file-earmark-slides me-1"></i><span>${isPt ? "Baixar PowerPoint" : "Download PowerPoint"}</span></button>
            ${onExportCsv ? `<button type="button" class="btn btn-sm btn-outline-cyan fw-semibold" data-vis-export="csv"><i class="bi bi-filetype-csv me-1"></i>CSV</button>` : ""}
            <button type="button" class="btn btn-sm btn-outline-warning fw-semibold" data-vis-fullscreen title="${isPt ? "Ecrã Inteiro" : "Full Screen"}"><i class="bi bi-arrows-fullscreen me-1"></i><span>${isPt ? "Ecrã Inteiro" : "Full Screen"}</span></button>
            <button type="button" class="btn btn-sm btn-outline-secondary" data-vis-close><i class="bi bi-x-lg me-1"></i>${isPt ? "Fechar" : "Close"}</button>
          </div>
        </div>
        <div class="ce-vis-stage" data-vis-stage>
          <div class="ce-vis-pages-wrap" data-vis-pages-wrap>
            ${safePages.map((body, idx) => `
              <article class="ce-vis-a4-page" data-vis-page="${idx + 1}">
                ${body}
                <div class="ce-vis-page-foot">
                  <span>Christ Embassy Moçambique · Portal de Operações</span>
                  <span>${today} · ${isPt ? "Página" : "Page"} ${idx + 1} / ${totalPages}</span>
                </div>
              </article>
            `).join("")}
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    let currentPage = 1;
    let zoomPct = 100;
    const modalEl = overlay.querySelector(".ce-vis-modal");
    const fsBtn = overlay.querySelector("[data-vis-fullscreen]");
    const zoomIndicator = overlay.querySelector("[data-vis-zoom-indicator]");
    const pagesWrap = overlay.querySelector("[data-vis-pages-wrap]");
    const indicator = overlay.querySelector("[data-vis-page-indicator]");
    const stage = overlay.querySelector("[data-vis-stage]");
    const pageEls = [...overlay.querySelectorAll("[data-vis-page]")];

    const capturePageJpegs = async (onProgress) => {
      if (comparisonReport && Array.isArray(comparisonReport.groups) && comparisonReport.groups.length) {
        return renderComparisonReportToJpegs(comparisonReport, onProgress);
      }
      const html2pdfLib = window.html2pdf || (await window.CELazyVendor?.ensureHtml2Pdf?.());
      if (!html2pdfLib) throw new Error("Capture library unavailable");
      const out = [];
      for (let i = 0; i < pageEls.length; i++) {
        const canvas = await html2pdfLib()
          .from(pageEls[i])
          .set({ html2canvas: { scale: 1.35, useCORS: true, backgroundColor: "#ffffff" } })
          .toCanvas()
          .get("canvas");
        out.push({ dataUrl: canvas.toDataURL("image/jpeg", 0.92), w: canvas.width, h: canvas.height });
        if (typeof onProgress === "function") onProgress(i + 1, pageEls.length);
        await new Promise((r) => setTimeout(r, 0));
      }
      return out;
    };

    const slugTitle = () =>
      String(title || "report")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase() || "report";

    const exportPagesToPdf = async (btnEl) => {
      const origHtml = btnEl ? btnEl.innerHTML : "";
      const setStatus = (msg) => {
        if (btnEl) btnEl.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span><span>${msg}</span>`;
      };
      if (btnEl) {
        btnEl.disabled = true;
        setStatus(isPt ? "A gerar PDF..." : "Generating PDF...");
      }
      try {
        const jpegs = await capturePageJpegs((cur, tot) => setStatus(`PDF ${cur}/${tot}...`));
        downloadLandscapePdfFromJpegs(jpegs, `${slugTitle()}-${today}.pdf`);
        if (typeof showToast === "function") {
          showToast(isPt ? "PDF baixado com sucesso (idêntico à visualização)." : "PDF downloaded successfully (matching visualization).", "success");
        }
      } catch (err) {
        console.error("[Report Visualizer] PDF export failed:", err);
        if (typeof onExportPdf === "function") void onExportPdf();
      } finally {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.innerHTML = origHtml;
        }
      }
    };

    const exportPagesToPowerPoint = async (btnEl) => {
      const origHtml = btnEl ? btnEl.innerHTML : "";
      const setStatus = (msg) => {
        if (btnEl) btnEl.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span><span>${msg}</span>`;
      };
      if (btnEl) {
        btnEl.disabled = true;
        setStatus(isPt ? "A carregar PPTX..." : "Loading PPTX...");
      }
      try {
        const PptxGen = window.PptxGenJS || (await window.CELazyVendor?.ensurePptxGen?.());
        if (!PptxGen) throw new Error("PowerPoint export library unavailable");
        const jpegs = await capturePageJpegs((cur, tot) => setStatus(`PPTX ${cur}/${tot}...`));
        setStatus(isPt ? "A empacotar..." : "Packaging...");
        const pptx = new PptxGen();
        pptx.layout = "LAYOUT_WIDE";
        pptx.title = String(title || "Report");
        pptx.author = "Christ Embassy Mozambique Portal";
        for (const item of jpegs) {
          const slide = pptx.addSlide();
          slide.background = { color: "081121" };
          slide.addImage({
            data: item.dataUrl,
            x: 0.35,
            y: 0.15,
            w: 12.63,
            h: 7.2,
            sizing: { type: "contain", w: 12.63, h: 7.2 }
          });
        }
        await pptx.writeFile({ fileName: `${slugTitle()}-${today}.pptx` });
        if (typeof showToast === "function") {
          showToast(isPt ? "PowerPoint (.pptx) pronto para vMix baixado com sucesso." : "PowerPoint (.pptx) ready for vMix downloaded.", "success");
        }
      } catch (err) {
        console.error("[Report Visualizer] PowerPoint export failed:", err);
        if (typeof showToast === "function") {
          showToast(isPt ? "Falha ao gerar PowerPoint (.pptx)." : "Failed to generate PowerPoint (.pptx).", "danger");
        }
      } finally {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.innerHTML = origHtml;
        }
      }
    };

    const applyZoom = (nextPct) => {
      zoomPct = Math.max(60, Math.min(160, nextPct));
      if (pagesWrap) pagesWrap.style.zoom = String(zoomPct / 100);
      if (zoomIndicator) zoomIndicator.textContent = `${zoomPct}%`;
    };

    const syncFsUi = (active) => {
      if (modalEl) modalEl.classList.toggle("is-fullscreen", active);
      if (fsBtn) {
        fsBtn.innerHTML = active
          ? `<i class="bi bi-fullscreen-exit me-1"></i><span>${isPt ? "Sair" : "Exit Full Screen"}</span>`
          : `<i class="bi bi-arrows-fullscreen me-1"></i><span>${isPt ? "Ecrã Inteiro" : "Full Screen"}</span>`;
      }
    };

    const toggleFullscreen = async () => {
      const currentlyFs = Boolean(document.fullscreenElement) || Boolean(modalEl?.classList.contains("is-fullscreen"));
      if (currentlyFs) {
        if (document.fullscreenElement) {
          try { await document.exitFullscreen(); } catch (_) {}
        }
        syncFsUi(false);
      } else {
        syncFsUi(true);
        if (overlay.requestFullscreen) {
          try { await overlay.requestFullscreen(); } catch (_) {}
        }
      }
    };

    window.__ceVisFsHandler = () => {
      syncFsUi(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", window.__ceVisFsHandler);

    const goToPage = (num) => {
      currentPage = Math.max(1, Math.min(totalPages, num));
      if (indicator) indicator.textContent = `${currentPage} / ${totalPages}`;
      const target = pageEls[currentPage - 1];
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    if ("IntersectionObserver" in window && stage) {
      const obs = new IntersectionObserver((entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          const p = Number(visible[0].target.getAttribute("data-vis-page") || 1);
          currentPage = p;
          if (indicator) indicator.textContent = `${p} / ${totalPages}`;
        }
      }, { root: stage, threshold: [0.25, 0.55] });
      pageEls.forEach((el) => obs.observe(el));
      window.__ceVisObserver = obs;
    }

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest("[data-vis-close]")) {
        close();
        return;
      }
      const zoomBtn = e.target.closest("[data-vis-zoom]");
      if (zoomBtn) {
        const action = zoomBtn.dataset.visZoom;
        if (action === "in") applyZoom(zoomPct + 10);
        else if (action === "out") applyZoom(zoomPct - 10);
        else applyZoom(100);
        return;
      }
      if (e.target.closest("[data-vis-fullscreen]")) {
        void toggleFullscreen();
        return;
      }
      if (e.target.closest("[data-vis-prev]")) {
        goToPage(currentPage - 1);
        return;
      }
      if (e.target.closest("[data-vis-next]")) {
        goToPage(currentPage + 1);
        return;
      }
      const expBtn = e.target.closest("[data-vis-export]");
      if (expBtn) {
        const kind = expBtn.dataset.visExport;
        if (kind === "pdf") void exportPagesToPdf(expBtn);
        else if (kind === "excel" && typeof onExportExcel === "function") void onExportExcel();
        else if (kind === "csv" && typeof onExportCsv === "function") void onExportCsv();
        else if (kind === "pptx") void exportPagesToPowerPoint(expBtn);
      }
    });

    window.__ceVisKeyHandler = (e) => {
      if (e.key === "Escape" && !document.fullscreenElement) close();
    };
    document.addEventListener("keydown", window.__ceVisKeyHandler);
  }

  window.CEReportVisualizer = {
    open,
    close,
    buildGroupComparisonPages,
    buildTableReportPages,
    exportComparisonReportToPdf,
  };
})();
