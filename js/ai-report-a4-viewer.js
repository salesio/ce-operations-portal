/**
 * AI Report A4 Paper Visualizer — Christ Embassy Mozambique Operations
 * Displays AI-generated reports in an authentic, high-fidelity A4 paper layout
 * with zoom controls, pixel-perfect print styles, PDF download, and WhatsApp integration.
 */
(function () {
  "use strict";

  let currentZoom = 1.0;
  let currentReport = null;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatSummaryHtml(str) {
    if (!str) return "";
    return escapeHtml(str)
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/_(.*?)_/g, "<em>$1</em>");
  }

  function getLang() {
    try {
      if (typeof window !== "undefined") {
        if (typeof window.getLang === "function") return window.getLang();
        if (window.lang) return window.lang;
        const stored = localStorage.getItem("ce-dashboard-lang") || localStorage.getItem("ce_lang") || localStorage.getItem("ce_language");
        if (stored) return stored;
        if (document.documentElement?.lang) return document.documentElement.lang;
      }
    } catch (_) {}
    return "pt";
  }

  function renderTableCellContent(val, colIndex, headerName = "") {
    if (val === null || val === undefined) return '<span class="a4-cell-empty">—</span>';
    const str = String(val).trim();
    if (str === "" || str === "—") return '<span class="a4-cell-empty">—</span>';

    const lower = str.toLowerCase();
    const hLower = String(headerName || "").toLowerCase();

    // Status pills (Danger / Warning)
    if (lower === "pendente" || lower.includes("não submetido") || lower.includes("nao submetido") || lower.includes("overdue") || lower.includes("missing") || lower === "pendente / não submetido" || lower === "pendente / em falta") {
      return `<span class="a4-pill a4-pill-danger"><span class="a4-pill-dot"></span>${escapeHtml(str)}</span>`;
    }

    // Status pills (Success)
    if (lower === "submetido" || lower === "submitted" || lower === "concluído" || lower === "concluido" || lower === "ativo" || lower === "active" || lower === "no horário" || lower === "100% conforme") {
      return `<span class="a4-pill a4-pill-success"><span class="a4-pill-dot"></span>${escapeHtml(str)}</span>`;
    }

    // Status pills (Warning / Progress)
    if (lower === "em andamento" || lower === "in progress" || lower === "parcial") {
      return `<span class="a4-pill a4-pill-warning"><span class="a4-pill-dot"></span>${escapeHtml(str)}</span>`;
    }

    // Unassigned indicator
    if (lower === "não atribuído" || lower === "nao atribuido" || lower === "not assigned") {
      return `<span class="a4-cell-unassigned">${escapeHtml(str)}</span>`;
    }

    // Compliance Rate column (percentages e.g. "0%", "33%", "100%")
    if (/^\d{1,3}%$/.test(str) || hLower.includes("taxa") || hLower.includes("rate") || hLower.includes("compliance")) {
      const num = parseInt(str, 10);
      if (!isNaN(num)) {
        const badgeCls = num >= 80 ? "a4-rate-high" : (num >= 40 ? "a4-rate-mid" : "a4-rate-low");
        return `<span class="a4-rate-pill ${badgeCls}">${escapeHtml(str)}</span>`;
      }
    }

    // Phone numbers
    if (hLower.includes("telefone") || hLower.includes("phone") || hLower.includes("contacto") || /^\+?\d{8,15}$/.test(str.replace(/[\s-]/g, ""))) {
      if (str.length >= 7 && /\d/.test(str)) {
        return `<span class="a4-cell-phone"><i class="bi bi-telephone me-1 opacity-75"></i>${escapeHtml(str)}</span>`;
      }
    }

    return escapeHtml(str);
  }

  function renderReportGraphsHtml(d, isEn) {
    const kpis = Array.isArray(d.kpis) ? d.kpis : [];
    const tables = Array.isArray(d.tables) ? d.tables : [];

    const unsubmittedKpi = kpis.find((k) => /sem relat[oó]rio|missing|pendente/i.test(k.label));
    const submittedKpi = kpis.find((k) => /submetido|submitted/i.test(k.label) && !/sem|not/i.test(k.label));

    let graphsHtml = "";

    if (unsubmittedKpi && submittedKpi) {
      const unsubmittedNum = parseInt(String(unsubmittedKpi.value).replace(/\D/g, ""), 10) || 0;
      const submittedNum = parseInt(String(submittedKpi.value).replace(/\D/g, ""), 10) || 0;
      const totalNum = unsubmittedNum + submittedNum || 1;
      const subPct = Math.round((submittedNum / totalNum) * 100);
      const unPct = 100 - subPct;

      // Group breakdown bars from Table 2
      const groupTable = tables.find((t) => /grupo|group/i.test(t.title || ""));
      let groupBarsHtml = "";

      if (groupTable && Array.isArray(groupTable.rows) && groupTable.rows.length > 0) {
        const sampleGroups = groupTable.rows.slice(0, 5).map((row) => {
          const groupName = row[0] || "Grupo";
          const total = parseInt(row[2], 10) || 0;
          const submitted = parseInt(row[3], 10) || 0;
          const pending = parseInt(row[4], 10) || 0;
          const rateStr = row[5] || "0%";
          const rate = parseInt(rateStr, 10) || 0;
          return { groupName, total, submitted, pending, rate, rateStr };
        });

        groupBarsHtml = `
          <div class="a4-graph-card a4-graph-groups">
            <div class="a4-graph-header">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-bar-chart-steps text-primary"></i>
                <h4 class="a4-graph-title mb-0">${isEn ? "Compliance by Cell Group" : "Conformidade por Grupos de Células"}</h4>
              </div>
              <span class="a4-graph-badge">${isEn ? "Priority Sample" : "Amostra Prioritária"}</span>
            </div>
            <div class="a4-group-bars-list">
              ${sampleGroups.map((g) => `
                <div class="a4-group-bar-item">
                  <div class="a4-group-bar-meta">
                    <span class="a4-group-bar-name">${escapeHtml(g.groupName)}</span>
                    <div class="a4-group-bar-counts">
                      <span class="a4-group-sub-val">${g.submitted}/${g.total} ${isEn ? "submitted" : "submetidos"}</span>
                      <span class="a4-group-rate-pill ${g.rate >= 80 ? "a4-rate-high" : (g.rate >= 40 ? "a4-rate-mid" : "a4-rate-low")}">${escapeHtml(g.rateStr)}</span>
                    </div>
                  </div>
                  <div class="a4-progress-track">
                    <div class="a4-progress-fill ${g.rate >= 80 ? "bg-success" : (g.rate >= 40 ? "bg-info" : "bg-warning")}" style="width: ${Math.max(g.rate, 4)}%;"></div>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        `;
      }

      graphsHtml = `
        <div class="a4-section a4-graphs-section">
          <div class="a4-section-header-compact">
            <h3 class="a4-section-title"><i class="bi bi-pie-chart-fill me-2 text-primary"></i>${isEn ? "Visual Analytics & Compliance Gauge" : "Análise Visual & Indicadores de Cumprimento"}</h3>
          </div>
          <div class="a4-graphs-grid ${groupBarsHtml ? "a4-graphs-2col" : "a4-graphs-1col"}">
            <!-- Circular Donut & Segmented Track Card -->
            <div class="a4-graph-card a4-graph-distribution">
              <div class="a4-graph-header">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-pie-chart text-info"></i>
                  <h4 class="a4-graph-title mb-0">${isEn ? "Submission Distribution" : "Distribuição de Submissões"}</h4>
                </div>
                <span class="a4-graph-badge">${isEn ? "Global Network" : "Rede Geral"}</span>
              </div>
              
              <div class="a4-gauge-wrapper">
                <div class="a4-gauge-chart">
                  <svg viewBox="0 0 36 36" class="a4-circular-chart">
                    <path class="a4-circle-bg"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path class="a4-circle-fill ${subPct >= 80 ? "stroke-success" : (subPct >= 40 ? "stroke-info" : "stroke-warning")}"
                      stroke-dasharray="${subPct}, 100"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div class="a4-gauge-center">
                    <span class="a4-gauge-pct">${subPct}%</span>
                    <span class="a4-gauge-sub">${isEn ? "Compliant" : "Conforme"}</span>
                  </div>
                </div>
                <div class="a4-gauge-legend">
                  <div class="a4-legend-item">
                    <span class="a4-legend-dot bg-success"></span>
                    <div class="a4-legend-info">
                      <strong>${submittedNum} ${isEn ? "Submitted" : "Submetidos"}</strong>
                      <small>${subPct}% ${isEn ? "of registered cells" : "das células ativas"}</small>
                    </div>
                  </div>
                  <div class="a4-legend-item">
                    <span class="a4-legend-dot bg-danger"></span>
                    <div class="a4-legend-info">
                      <strong>${unsubmittedNum} ${isEn ? "Missing Reports" : "Em Falta (Pendentes)"}</strong>
                      <small>${unPct}% ${isEn ? "awaiting action" : "por regularizar"}</small>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Visual Segmented Bar -->
              <div class="a4-segmented-track mt-3">
                <div class="a4-segment-fill bg-success" style="width: ${subPct}%;"></div>
                <div class="a4-segment-fill bg-danger" style="width: ${unPct}%;"></div>
              </div>
              <div class="d-flex justify-content-between mt-1 text-muted" style="font-size: 0.68rem; font-weight: 600;">
                <span>${isEn ? "Received" : "Entregues"}: ${submittedNum}</span>
                <span>${isEn ? "Pending" : "Em Falta"}: ${unsubmittedNum}</span>
              </div>
            </div>

            ${groupBarsHtml}
          </div>
        </div>
      `;
    }

    return graphsHtml;
  }

  function renderA4DocumentHtml(report) {
    const isEn = getLang() === "en";
    const d = report.report_data || {};
    const title = d.title || report.title || (isEn ? "Official Report" : "Relatório Oficial");
    const period = d.period_label || report.period_range || (isEn ? "October 2026" : "Outubro de 2026");
    const church = d.church_scope || report.church_name || (isEn ? "Christ Embassy Mozambique" : "Christ Embassy Moçambique");
    const author = d.author_info || `${report.author_name} (${report.author_role})`;
    const generationLabel = d.generation_engine === "context"
      ? (isEn ? "Built-in factual engine · no external AI" : "Motor factual integrado · sem IA externa")
      : (d.generation_model ? `${isEn ? "AI model" : "Modelo IA"}: ${d.generation_model}` : "");
    const refCode = report.report_number || "REP-AI-000";
    const dateFormatted = new Date(report.created_at || Date.now()).toLocaleDateString(isEn ? "en-US" : "pt-MZ", {
      day: "2-digit",
      month: "long",
      year: "numeric"
    });

    const kpis = Array.isArray(d.kpis) ? d.kpis : [];
    const tables = Array.isArray(d.tables) ? d.tables : [];
    const rawObservations = Array.isArray(d.strategic_observations) ? d.strategic_observations : [];
    const hasSubmittedCellAuditRows = tables.some((table) =>
      /cells with submitted attendance reports|células com relatórios de assiduidade submetidos/i.test(String(table?.title || "")) && Array.isArray(table?.rows) && table.rows.length > 0
    );
    const observations = hasSubmittedCellAuditRows
      ? rawObservations.filter((observation) => !/no relevant records were available|n[aã]o havia registos relevantes dispon[ií]veis/i.test(String(observation)))
      : rawObservations;
    const recommendations = Array.isArray(d.pastoral_recommendations) ? d.pastoral_recommendations : [];

    // Modern KPI Cards Grid
    const kpisHtml = kpis.length > 0 ? `
      <div class="a4-kpi-grid">
        ${kpis.map((k) => `
          <div class="a4-kpi-card a4-kpi-${escapeHtml(k.type || "primary")}">
            <div class="a4-kpi-header">
              <span class="a4-kpi-label">${escapeHtml(k.label)}</span>
              <span class="a4-kpi-indicator"></span>
            </div>
            <strong class="a4-kpi-value">${escapeHtml(k.value)}</strong>
            ${k.subtext ? `<small class="a4-kpi-subtext">${escapeHtml(k.subtext)}</small>` : ""}
          </div>
        `).join("")}
      </div>
    ` : "";

    // Graphs & Visual Analytics
    const graphsHtml = renderReportGraphsHtml(d, isEn);

    // Neat Tables
    const tablesHtml = tables.map((t, idx) => {
      const headers = t.headers || [];
      const allRows = t.rows || [];
      const totalRowsCount = allRows.length;
      const showAllRowsInA4 = t.showAllRowsInA4 === true ||
        /cells with submitted attendance reports|células com relatórios de assiduidade submetidos|cells not recorded as submitted|células sem submissão registada/i.test(String(t.title || ""));
      const isLargeTable = totalRowsCount > 12 && !showAllRowsInA4;
      const visibleRows = isLargeTable ? allRows.slice(0, 12) : allRows;

      return `
        <div class="a4-section">
          <div class="a4-table-header-bar">
            <h3 class="a4-section-title mb-0">
              <i class="bi ${idx === 0 ? "bi-table" : "bi-bar-chart-line"} me-2 text-primary"></i>
              ${escapeHtml(t.title || (isEn ? "Indicators Table" : "Tabela de Indicadores"))}
            </h3>
            <span class="a4-table-count-badge">${totalRowsCount} ${isEn ? "records" : "registos"}</span>
          </div>

          <div class="a4-table-card">
            <table class="a4-table">
              <thead>
                <tr>
                  ${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${visibleRows.map((row) => `
                  <tr>
                    ${row.map((cell, cIdx) => `<td>${renderTableCellContent(cell, cIdx, headers[cIdx])}</td>`).join("")}
                  </tr>
                `).join("")}
              </tbody>
            </table>

            ${isLargeTable ? `
              <div class="a4-table-card-footer">
                <div class="a4-table-footnote-text">
                  <i class="bi bi-info-circle-fill text-primary me-1"></i>
                  ${isEn
                    ? `Showing top 12 prioritized records of ${totalRowsCount} entries.`
                    : `A exibir as 12 linhas prioritárias de um total de ${totalRowsCount} registos.`}
                </div>
                <div class="a4-table-footnote-action">
                  <i class="bi bi-file-earmark-spreadsheet me-1 text-success"></i>
                  ${isEn ? "Full list available via Excel & WhatsApp" : "Listagem integral disponível via Excel e WhatsApp"}
                </div>
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }).join("");

    // Streamlined Strategic Insights & Actions (Taking out redundant bullet blocks)
    const hasObs = observations.length > 0;
    const hasRec = recommendations.length > 0;
    let insightsHtml = "";

    if (hasObs || hasRec) {
      insightsHtml = `
        <div class="a4-section a4-insights-section">
          <div class="a4-insights-grid ${hasObs && hasRec ? "a4-insights-2col" : "a4-insights-1col"}">
            ${hasObs ? `
              <div class="a4-insight-col">
                <div class="a4-insight-header">
                  <i class="bi bi-graph-up-arrow text-primary"></i>
                  <h4>${isEn ? "Strategic Diagnostic Insights" : "Diagnóstico & Observações Chave"}</h4>
                </div>
                <div class="a4-insight-items">
                  ${observations.slice(0, 3).map((obs) => `
                    <div class="a4-insight-card">
                      <span class="a4-insight-bullet"></span>
                      <p>${formatSummaryHtml(obs)}</p>
                    </div>
                  `).join("")}
                </div>
              </div>
            ` : ""}

            ${hasRec ? `
              <div class="a4-insight-col">
                <div class="a4-insight-header">
                  <i class="bi bi-compass-fill text-success"></i>
                  <h4>${isEn ? "Pastoral Action Plan" : "Plano de Ação Pastoral"}</h4>
                </div>
                <div class="a4-insight-items">
                  ${recommendations.slice(0, 3).map((rec) => `
                    <div class="a4-action-card">
                      <span class="a4-action-check"><i class="bi bi-check2"></i></span>
                      <p>${formatSummaryHtml(rec)}</p>
                    </div>
                  `).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }

    const docBadge = isEn ? "Official Document" : "Documento Oficial";
    const summaryTitle = isEn ? "Executive Summary" : "Resumo Executivo";
    const emptySummary = isEn ? "No executive summary available." : "Sem resumo executivo.";
    const footerLeft = isEn
      ? "Christ Embassy Mozambique • Pastoral & Operations Management Portal"
      : "Christ Embassy Moçambique • Pastoral & Operations Management Portal";
    const footerRight = isEn ? "Page 1 of 1 • Confidential Ministerial Document" : "Página 1 de 1 • Documento Ministerial Confidencial";

    return `
      <div class="a4-page-sheet" id="a4PrintSheet">
        <!-- Official Modern Header -->
        <header class="a4-header">
          <div class="a4-header-top">
            <div class="a4-brand">
              <img src="assets/logo-ce.png" alt="Christ Embassy Logo" class="a4-logo" onerror="this.style.display='none'">
              <div class="a4-brand-text">
                <h1 class="a4-church-name">CHRIST EMBASSY MOÇAMBIQUE</h1>
                <p class="a4-subbrand">PASTORAL &amp; OPERATIONS MANAGEMENT PORTAL</p>
              </div>
            </div>
            <div class="a4-meta-stamp">
              <div class="a4-ref-code">${escapeHtml(refCode)}</div>
              <div class="a4-meta-date"><i class="bi bi-calendar-event me-1"></i>${escapeHtml(dateFormatted)}</div>
              <div class="a4-meta-badge"><i class="bi bi-shield-check me-1"></i>${docBadge}</div>
            </div>
          </div>
          <div class="a4-header-divider"></div>
        </header>

        <!-- Document Title & Clean Editorial Byline (Replaces the clunky 3-box details bar) -->
        <div class="a4-title-hero">
          <h2 class="a4-doc-title">${escapeHtml(title)}</h2>
          <div class="a4-byline-strip">
            <span class="a4-byline-item"><i class="bi bi-geo-alt-fill text-primary me-1"></i>${escapeHtml(church)}</span>
            <span class="a4-byline-sep">•</span>
            <span class="a4-byline-item"><i class="bi bi-calendar-range text-warning me-1"></i>${escapeHtml(period)}</span>
            <span class="a4-byline-sep">•</span>
            <span class="a4-byline-item"><i class="bi bi-person-badge text-info me-1"></i>${escapeHtml(author)}</span>
            ${generationLabel ? `<span class="a4-byline-sep">•</span><span class="a4-byline-item"><i class="bi bi-cpu text-info me-1"></i>${escapeHtml(generationLabel)}</span>` : ""}
          </div>
        </div>

        <!-- Executive Summary Briefing Card -->
        <div class="a4-section a4-summary-card">
          <div class="a4-summary-header">
            <span class="a4-summary-badge"><i class="bi bi-lightning-charge-fill me-1"></i>${summaryTitle}</span>
          </div>
          <p class="a4-summary-paragraph">${formatSummaryHtml(d.executive_summary || emptySummary)}</p>
        </div>

        <!-- Modern KPI Stat Cards -->
        ${kpisHtml}

        <!-- Visual Analytics & Graphs -->
        ${graphsHtml}

        <!-- Neat Tables -->
        ${tablesHtml}

        <!-- Streamlined Insights & Action Plan -->
        ${insightsHtml}

        <!-- Clean Official Footer -->
        <footer class="a4-footer">
          <div class="a4-footer-line"></div>
          <div class="a4-footer-content">
            <div class="a4-footer-left">
              <span>${footerLeft}</span>
            </div>
            <div class="a4-footer-right">
              <span class="a4-page-num">${footerRight}</span>
            </div>
          </div>
        </footer>
      </div>
    `;
  }

  function injectA4Styles() {
    let style = document.getElementById("ce-a4-viewer-styles");
    if (!style) {
      style = document.createElement("style");
      style.id = "ce-a4-viewer-styles";
      document.head.appendChild(style);
    }
    style.textContent = `
      .a4-viewer-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(10, 16, 26, 0.90);
        backdrop-filter: blur(10px);
        z-index: 1060;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .a4-toolbar {
        background: #0b1329;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        padding: 0.75rem 1.25rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        z-index: 10;
      }
      .a4-toolbar-title {
        color: #f8fafc;
        font-weight: 700;
        font-size: 1.05rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .a4-toolbar-actions {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      .a4-viewport {
        flex: 1;
        overflow-y: auto;
        padding: 2rem 1rem 4rem 1rem;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        background: #131c31;
      }
      .a4-sheet-container {
        transform-origin: top center;
        transition: transform 0.2s ease;
      }

      /* A4 Standard Paper Dimensions: 210mm x 297mm approx 794px x 1123px at 96dpi */
      .a4-page-sheet {
        width: 794px;
        min-height: 1123px;
        background: #ffffff !important;
        color: #0f172a !important;
        padding: 38px 46px 44px 46px;
        box-shadow: 0 25px 50px -12px rgba(0,0,0,0.45), 0 0 1px 1px rgba(0,0,0,0.06);
        border-radius: 4px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        box-sizing: border-box;
        position: relative;
        display: flex;
        flex-direction: column;
      }

      /* Header */
      .a4-header-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 12px;
      }
      .a4-brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .a4-logo {
        height: 50px;
        width: auto;
        object-fit: contain;
      }
      .a4-church-name {
        font-size: 1.15rem;
        font-weight: 800;
        color: #0b1f3f !important;
        letter-spacing: 0.04em;
        margin: 0;
        line-height: 1.2;
      }
      .a4-subbrand {
        font-size: 0.68rem;
        font-weight: 700;
        color: #d97706 !important;
        letter-spacing: 0.08em;
        margin: 2px 0 0 0;
      }
      .a4-meta-stamp {
        text-align: right;
      }
      .a4-ref-code {
        font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
        font-weight: 700;
        font-size: 0.85rem;
        color: #0369a1 !important;
        background: #f0f9ff;
        padding: 3px 8px;
        border-radius: 4px;
        display: inline-block;
        border: 1px solid #bae6fd;
      }
      .a4-meta-date {
        font-size: 0.78rem;
        color: #64748b !important;
        margin-top: 4px;
      }
      .a4-meta-badge {
        font-size: 0.68rem;
        font-weight: 700;
        color: #15803d !important;
        text-transform: uppercase;
        margin-top: 2px;
      }
      .a4-header-divider {
        height: 2px;
        background: linear-gradient(90deg, #0b1f3f 0%, #0284c7 50%, #e2e8f0 100%);
        border-radius: 1px;
        margin-bottom: 16px;
      }

      /* Title & Byline Hero */
      .a4-title-hero {
        margin-bottom: 16px;
      }
      .a4-doc-title {
        font-size: 1.32rem;
        font-weight: 800;
        color: #0b1f3f !important;
        margin: 0 0 6px 0;
        line-height: 1.3;
        letter-spacing: -0.01em;
      }
      .a4-byline-strip {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 0.78rem;
        font-weight: 600;
        color: #64748b !important;
      }
      .a4-byline-sep {
        color: #cbd5e1;
      }
      .a4-byline-item {
        display: inline-flex;
        align-items: center;
      }

      /* Executive Summary Briefing Card */
      .a4-section {
        margin-bottom: 18px;
      }
      .a4-section-title {
        font-size: 0.92rem;
        font-weight: 700;
        color: #0b1f3f !important;
        margin: 0;
        display: flex;
        align-items: center;
      }
      .a4-summary-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-left: 4px solid #0284c7;
        border-radius: 8px;
        padding: 14px 18px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.02);
      }
      .a4-summary-badge {
        font-size: 0.7rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #0284c7;
        display: inline-flex;
        align-items: center;
        margin-bottom: 6px;
      }
      .a4-summary-paragraph {
        font-size: 0.85rem;
        line-height: 1.62;
        color: #1e293b !important;
        margin: 0;
      }

      /* Modern KPI Cards */
      .a4-kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
        gap: 10px;
        margin-bottom: 18px;
      }
      .a4-kpi-card {
        border-radius: 8px;
        padding: 11px 13px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        box-shadow: 0 1px 2px rgba(0,0,0,0.02);
        position: relative;
      }
      .a4-kpi-primary { border-left: 3.5px solid #0284c7; }
      .a4-kpi-success { border-left: 3.5px solid #10b981; }
      .a4-kpi-info { border-left: 3.5px solid #6366f1; }
      .a4-kpi-warning { border-left: 3.5px solid #f59e0b; }
      .a4-kpi-secondary { border-left: 3.5px solid #64748b; }

      .a4-kpi-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 2px;
      }
      .a4-kpi-label {
        font-size: 0.67rem;
        font-weight: 700;
        color: #64748b !important;
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .a4-kpi-value {
        font-size: 1.25rem;
        font-weight: 800;
        color: #0f172a !important;
        display: block;
        letter-spacing: -0.02em;
        line-height: 1.25;
      }
      .a4-kpi-subtext {
        font-size: 0.68rem;
        color: #64748b !important;
        display: block;
        margin-top: 2px;
      }

      /* Visual Analytics & Graphs */
      .a4-section-header-compact {
        border-bottom: 1.5px solid #e2e8f0;
        padding-bottom: 5px;
        margin-bottom: 10px;
      }
      .a4-graphs-grid {
        display: grid;
        gap: 12px;
      }
      .a4-graphs-2col {
        grid-template-columns: 1fr 1fr;
      }
      .a4-graphs-1col {
        grid-template-columns: 1fr;
      }
      .a4-graph-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 12px 14px;
        box-shadow: 0 1px 2px rgba(0,0,0,0.02);
      }
      .a4-graph-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
        padding-bottom: 6px;
        border-bottom: 1px solid #f1f5f9;
      }
      .a4-graph-title {
        font-size: 0.8rem;
        font-weight: 700;
        color: #0f172a !important;
        margin: 0;
      }
      .a4-graph-badge {
        font-size: 0.65rem;
        font-weight: 700;
        color: #0369a1;
        background: #f0f9ff;
        padding: 2px 6px;
        border-radius: 4px;
      }

      /* Circular SVG Gauge */
      .a4-gauge-wrapper {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .a4-gauge-chart {
        width: 76px;
        height: 76px;
        position: relative;
        flex-shrink: 0;
      }
      .a4-circular-chart {
        width: 100%;
        height: 100%;
        transform: rotate(-90deg);
      }
      .a4-circle-bg {
        fill: none;
        stroke: #f1f5f9;
        stroke-width: 3.8;
      }
      .a4-circle-fill {
        fill: none;
        stroke-width: 3.8;
        stroke-linecap: round;
      }
      .stroke-success { stroke: #10b981; }
      .stroke-info { stroke: #0284c7; }
      .stroke-warning { stroke: #f59e0b; }

      .a4-gauge-center {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
      }
      .a4-gauge-pct {
        font-size: 1.05rem;
        font-weight: 800;
        color: #0f172a;
        line-height: 1;
      }
      .a4-gauge-sub {
        font-size: 0.6rem;
        font-weight: 700;
        color: #64748b;
        text-transform: uppercase;
        margin-top: 2px;
      }

      .a4-gauge-legend {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .a4-legend-item {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      .a4-legend-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-top: 4px;
        flex-shrink: 0;
      }
      .a4-legend-info {
        display: flex;
        flex-direction: column;
      }
      .a4-legend-info strong {
        font-size: 0.78rem;
        color: #0f172a;
      }
      .a4-legend-info small {
        font-size: 0.68rem;
        color: #64748b;
      }

      .a4-segmented-track {
        height: 7px;
        border-radius: 4px;
        overflow: hidden;
        display: flex;
        background: #f1f5f9;
      }
      .a4-segment-fill {
        height: 100%;
      }

      /* Group Horizontal Progress Bars */
      .a4-group-bars-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .a4-group-bar-item {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .a4-group-bar-meta {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.74rem;
      }
      .a4-group-bar-name {
        font-weight: 700;
        color: #1e293b;
      }
      .a4-group-bar-counts {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .a4-group-sub-val {
        color: #64748b;
        font-size: 0.7rem;
      }
      .a4-progress-track {
        height: 6px;
        border-radius: 3px;
        background: #f1f5f9;
        overflow: hidden;
      }
      .a4-progress-fill {
        height: 100%;
        border-radius: 3px;
      }

      /* Neat Tables */
      .a4-table-header-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 6px;
        padding-bottom: 4px;
        border-bottom: 1.5px solid #e2e8f0;
      }
      .a4-table-count-badge {
        font-size: 0.7rem;
        font-weight: 700;
        color: #0f172a;
        background: #f1f5f9;
        padding: 2px 8px;
        border-radius: 4px;
        border: 1px solid #e2e8f0;
      }
      .a4-table-card {
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        overflow: hidden;
        background: #ffffff;
        box-shadow: 0 1px 2px rgba(0,0,0,0.02);
      }
      .a4-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.8rem;
      }
      .a4-table th {
        background: #f8fafc !important;
        color: #475569 !important;
        padding: 9px 12px;
        text-align: left;
        font-weight: 700;
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        border-bottom: 1.5px solid #e2e8f0;
      }
      .a4-table td {
        padding: 8px 12px;
        border-bottom: 1px solid #f1f5f9;
        color: #1e293b !important;
      }
      .a4-table tr:last-child td {
        border-bottom: none;
      }
      .a4-table tr:hover td {
        background: #f8fafc;
      }
      .a4-table-card-footer {
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
        padding: 7px 12px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.7rem;
        color: #64748b;
      }

      /* Pills & Badges */
      .a4-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 9999px;
        font-size: 0.7rem;
        font-weight: 700;
        white-space: nowrap;
      }
      .a4-pill-danger {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
      }
      .a4-pill-danger .a4-pill-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: #ef4444;
      }
      .a4-pill-success {
        background: #f0fdf4;
        color: #15803d;
        border: 1px solid #bbf7d0;
      }
      .a4-pill-success .a4-pill-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: #22c55e;
      }
      .a4-pill-warning {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
      }
      .a4-pill-warning .a4-pill-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: #f59e0b;
      }

      .a4-rate-pill {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 4px;
        font-weight: 700;
        font-size: 0.72rem;
        text-align: center;
      }
      .a4-rate-high {
        background: #dcfce7;
        color: #166534;
      }
      .a4-rate-mid {
        background: #e0f2fe;
        color: #0369a1;
      }
      .a4-rate-low {
        background: #fee2e2;
        color: #991b1b;
      }

      .a4-cell-empty {
        color: #cbd5e1;
        font-weight: 600;
      }
      .a4-cell-unassigned {
        color: #94a3b8;
        font-style: italic;
        font-size: 0.75rem;
      }
      .a4-cell-phone {
        display: inline-flex;
        align-items: center;
        color: #334155;
        font-family: "SFMono-Regular", Consolas, Menlo, monospace;
        font-size: 0.76rem;
        background: #f8fafc;
        padding: 2px 6px;
        border-radius: 4px;
        border: 1px solid #f1f5f9;
      }

      /* Streamlined Insights & Actions */
      .a4-insights-grid {
        display: grid;
        gap: 12px;
      }
      .a4-insights-2col {
        grid-template-columns: 1fr 1fr;
      }
      .a4-insights-1col {
        grid-template-columns: 1fr;
      }
      .a4-insight-col {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 12px 14px;
      }
      .a4-insight-header {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 8px;
        padding-bottom: 6px;
        border-bottom: 1px solid #e2e8f0;
      }
      .a4-insight-header h4 {
        font-size: 0.8rem;
        font-weight: 700;
        color: #0b1f3f;
        margin: 0;
      }
      .a4-insight-items {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .a4-insight-card, .a4-action-card {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 0.78rem;
        line-height: 1.5;
        color: #1e293b;
      }
      .a4-insight-card p, .a4-action-card p {
        margin: 0;
      }
      .a4-insight-bullet {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #0284c7;
        margin-top: 6px;
        flex-shrink: 0;
      }
      .a4-action-check {
        color: #16a34a;
        font-weight: 700;
        font-size: 0.85rem;
        margin-top: -1px;
        flex-shrink: 0;
      }

      /* Footer */
      .a4-footer {
        margin-top: auto;
        padding-top: 14px;
      }
      .a4-footer-line {
        height: 1px;
        background: #e2e8f0;
        margin-bottom: 8px;
      }
      .a4-footer-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.7rem;
        color: #64748b !important;
      }

      /* Print Optimizations */
      @media print {
        body * {
          visibility: hidden !important;
        }
        .a4-viewer-backdrop, .a4-viewport, .a4-sheet-container, .a4-page-sheet, .a4-page-sheet * {
          visibility: visible !important;
        }
        .a4-viewer-backdrop {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
          background: transparent !important;
          padding: 0 !important;
          margin: 0 !important;
        }
        .a4-toolbar {
          display: none !important;
        }
        .a4-viewport {
          padding: 0 !important;
          margin: 0 !important;
          background: transparent !important;
          overflow: visible !important;
        }
        .a4-sheet-container {
          transform: none !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .a4-page-sheet {
          box-shadow: none !important;
          width: 100% !important;
          min-height: auto !important;
          padding: 8mm 10mm !important;
          border-radius: 0 !important;
          page-break-after: avoid !important;
        }
        @page {
          size: A4 portrait;
          margin: 8mm 10mm;
        }
      }
    `;
  }

  const CEAIReportA4Viewer = {
    buildA4Html(report) {
      return renderA4DocumentHtml(report);
    },

    open(report) {
      if (!report) return;
      currentReport = report;
      currentZoom = 1.0;
      injectA4Styles();

      let modalEl = document.getElementById("ceAIReportA4Modal");
      if (!modalEl) {
        modalEl = document.createElement("div");
        modalEl.id = "ceAIReportA4Modal";
        modalEl.className = "a4-viewer-backdrop";
        document.body.appendChild(modalEl);
      }

      const isEn = getLang() === "en";
      const viewerTitle = isEn
        ? `Official A4 Viewer • ${escapeHtml(report.report_number || "Report")}`
        : `Visualizador Oficial A4 • ${escapeHtml(report.report_number || "Relatório")}`;
      const zoomOutTitle = isEn ? "Zoom out" : "Reduzir";
      const zoomInTitle = isEn ? "Zoom in" : "Ampliar";
      const printBtnText = isEn ? "Print / Save PDF" : "Imprimir / Salvar PDF";
      const closeBtnText = isEn ? "Close" : "Fechar";

      modalEl.innerHTML = `
        <div class="a4-toolbar">
          <div class="a4-toolbar-title">
            <i class="bi bi-file-earmark-pdf text-danger fs-4"></i>
            <span>${viewerTitle}</span>
          </div>

          <div class="a4-toolbar-actions">
            <!-- Zoom controls -->
            <div class="btn-group btn-group-sm me-2">
              <button type="button" class="btn btn-outline-secondary text-white" id="btnA4ZoomOut" title="${zoomOutTitle}"><i class="bi bi-zoom-out"></i></button>
              <button type="button" class="btn btn-outline-secondary text-white" id="btnA4ZoomReset">100%</button>
              <button type="button" class="btn btn-outline-secondary text-white" id="btnA4ZoomIn" title="${zoomInTitle}"><i class="bi bi-zoom-in"></i></button>
            </div>

            <!-- Print / PDF -->
            <button type="button" class="btn btn-sm btn-warning fw-semibold" id="btnA4Print">
              <i class="bi bi-printer me-1"></i>${printBtnText}
            </button>

            <!-- Excel Export -->
            <button type="button" class="btn btn-sm btn-success fw-semibold" id="btnA4Excel">
              <i class="bi bi-file-earmark-excel me-1"></i>Excel
            </button>

            <!-- WhatsApp -->
            <button type="button" class="btn btn-sm text-white fw-semibold" style="background: #25D366;" id="btnA4WhatsApp">
              <i class="bi bi-whatsapp me-1"></i>WhatsApp
            </button>

            <!-- Close -->
            <button type="button" class="btn btn-sm btn-outline-light ms-2" id="btnA4Close">
              <i class="bi bi-x-lg me-1"></i>${closeBtnText}
            </button>
          </div>
        </div>

        <div class="a4-viewport" id="a4Viewport">
          <div class="a4-sheet-container" id="a4SheetContainer">
            ${renderA4DocumentHtml(report)}
          </div>
        </div>
      `;

      modalEl.style.display = "flex";
      this.attachEvents(modalEl, report);
    },

    attachEvents(modalEl, report) {
      const container = modalEl.querySelector("#a4SheetContainer");
      const zoomResetBtn = modalEl.querySelector("#btnA4ZoomReset");

      const updateZoom = (z) => {
        currentZoom = Math.max(0.5, Math.min(1.5, z));
        if (container) container.style.transform = `scale(${currentZoom})`;
        if (zoomResetBtn) zoomResetBtn.textContent = `${Math.round(currentZoom * 100)}%`;
      };

      modalEl.querySelector("#btnA4ZoomIn")?.addEventListener("click", () => updateZoom(currentZoom + 0.1));
      modalEl.querySelector("#btnA4ZoomOut")?.addEventListener("click", () => updateZoom(currentZoom - 0.1));
      modalEl.querySelector("#btnA4ZoomReset")?.addEventListener("click", () => updateZoom(1.0));

      modalEl.querySelector("#btnA4Print")?.addEventListener("click", () => {
        window.print();
      });

      modalEl.querySelector("#btnA4Excel")?.addEventListener("click", () => {
        this.exportExcel(report);
      });

      modalEl.querySelector("#btnA4WhatsApp")?.addEventListener("click", () => {
        if (window.CEAIReportWhatsAppModal) {
          window.CEAIReportWhatsAppModal.open(report);
        }
      });

      modalEl.querySelector("#btnA4Close")?.addEventListener("click", () => {
        modalEl.style.display = "none";
      });

      // ESC key to close
      const escHandler = (e) => {
        if (e.key === "Escape" && modalEl.style.display !== "none") {
          modalEl.style.display = "none";
          window.removeEventListener("keydown", escHandler);
        }
      };
      window.addEventListener("keydown", escHandler);
    },

    exportExcel(report) {
      const d = report.report_data || {};
      const tables = Array.isArray(d.tables) ? d.tables : [];
      if (tables.length === 0) {
        alert("Este relatório não contém tabelas para exportação em Excel.");
        return;
      }

      if (window.XLSX) {
        const wb = window.XLSX.utils.book_new();
        tables.forEach((t, i) => {
          const ws = window.XLSX.utils.aoa_to_sheet([t.headers || [], ...(t.rows || [])]);
          const sheetName = (t.title || `Tabela ${i + 1}`).slice(0, 31).replace(/[\\/?*[\]]/g, "_");
          window.XLSX.utils.book_append_sheet(wb, ws, sheetName);
        });
        window.XLSX.writeFile(wb, `${report.report_number || "Relatorio-CE"}.xlsx`);
      } else {
        const t = tables[0];
        const headers = t.headers || [];
        const rows = t.rows || [];
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `${report.report_number || "Relatorio-CE"}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    }
  };

  window.CEAIReportA4Viewer = CEAIReportA4Viewer;
})();
