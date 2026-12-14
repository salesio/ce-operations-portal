/**
 * Reports framework — shared filters, panels, RBAC, domain registry.
 */
(function () {
  "use strict";

  const adapters = {};
  const ALL_DOMAIN_IDS = [
    "funnel", "foundation", "financeExpenses", "reqInventory", "staff",
    "cell", "fevo", "venue", "sacraments", "prison", "materials", "aiReports"
  ];
  const ROLE_DOMAIN_WHITELIST = {
    "Super Admin": ALL_DOMAIN_IDS,
    "Main Pastor": ALL_DOMAIN_IDS,
    "National Admin": ALL_DOMAIN_IDS,
    "Finance Head": ["financeExpenses", "reqInventory", "venue"],
    "HR Manager": ["staff"],
    "Requisition Officer": ["reqInventory"]
  };
  const DEFAULT_FILTERS = {
    period: "month", dateFrom: "", dateTo: "", churchId: "", department: "",
    status: "", card_filter: "", search: "", _limit: 25, _view: "cards"
  };

  function accessApi() {
    return window.CEAccessControl || null;
  }

  function roleAllowsDomain(user, domainId) {
    const whitelist = ROLE_DOMAIN_WHITELIST[user?.role || ""];
    if (!whitelist) return null;
    return whitelist.includes(domainId);
  }

  function canViewDomain(user, domainId) {
    const roleAllowed = roleAllowsDomain(user, domainId);
    if (roleAllowed === false) return false;
    const adapter = adapters[domainId];
    if (!adapter) {
      // AI Reports lives outside the domain adapters; gate it on the
      // 'reports' module instead of denying every user.
      if (domainId === "aiReports") {
        return Boolean(accessApi()?.resolveModuleAccess?.(user, "reports")?.can_view);
      }
      return false;
    }
    const moduleOk = adapter.canView ? adapter.canView(user) : Boolean(
      accessApi()?.resolveModuleAccess?.(user, adapter.accessModule || "reports")?.can_view
    );
    if (!moduleOk) {
      // Oversight roles whitelisted for ALL domains (Main Pastor, National
      // Admin) may view every report domain with the 'reports' module
      // alone, without holding the underlying operational modules.
      if (roleAllowed === true && accessApi()?.resolveModuleAccess?.(user, "reports")?.can_view) return true;
      return false;
    }
    if (roleAllowed === true) return true;
    const reportsAccess = accessApi()?.resolveModuleAccess?.(user, "reports");
    return Boolean(reportsAccess?.can_view);
  }

  function canExportDomain(user, domainId) {
    const adapter = adapters[domainId];
    if (adapter?.canExport) return adapter.canExport(user);
    const access = accessApi()?.resolveModuleAccess?.(user, adapter?.accessModule || "reports");
    return Boolean(access?.can_export);
  }

  function registerAdapter(adapter) {
    if (!adapter?.id) return;
    adapters[adapter.id] = adapter;
  }

  function getAdapter(id) {
    return adapters[id] || null;
  }

  function listDomains() {
    return Object.values(adapters);
  }

  function applyPeriodFilter(list, filters, dateField = "meeting_date") {
    if (!filters.period || typeof getFinancePeriodRange !== "function") return list;
    const range = getFinancePeriodRange(filters.period, filters.dateFrom, filters.dateTo);
    if (!range.from) return list;
    return list.filter((r) => {
      const meta = (r.metadata && typeof r.metadata === "object") ? r.metadata : {};
      const rawDate = r[dateField] || r.meeting_date || r.data_reuniao || r.data_do_culto || r.event_date || r.service_date || meta.meeting_date || meta.data_reuniao || meta.data_do_culto || r.data_inicio || r.data_fim || r.data || r.date || r.created_at || "";
      const d = String(rawDate).slice(0, 10);
      return d && d >= range.from && (!range.to || d <= range.to);
    });
  }

  function applyCommonFilters(list, filters = {}, fieldMap = {}) {
    let out = [...list];
    const churchKey = fieldMap.churchId || "church_id";
    const deptKey = fieldMap.department || "department_name";
    const statusKey = fieldMap.status || "status";
    if (filters.churchId) out = out.filter((r) => r[churchKey] === filters.churchId);
    if (filters.department) out = out.filter((r) => r[deptKey] === filters.department);
    if (filters.status) out = out.filter((r) => r[statusKey] === filters.status);
    if (filters.search) {
      const q = String(filters.search).toLowerCase();
      out = out.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
    }
    if (filters.card_filter && typeof filters._cardFilterFn === "function") {
      out = filters._cardFilterFn(out, filters.card_filter);
    }
    return out;
  }

  function groupSum(list, keyField, valueField) {
    const map = {};
    list.forEach((r) => {
      const key = r[keyField] || "—";
      map[key] = (map[key] || 0) + Number(r[valueField] || 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }

  function groupCount(list, keyField) {
    const map = {};
    list.forEach((r) => {
      const key = r[keyField] || "—";
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }

  function deriveDepartments(list = [], fieldMap = {}) {
    const key = fieldMap.department || "department_name";
    return [...new Set(list.map((r) => r[key] || r.department_name || r.departamento_responsavel).filter(Boolean))].sort();
  }

  function deriveStatuses(list = [], fieldMap = {}) {
    const key = fieldMap.status || "status";
    return [...new Set(list.map((r) => r[key] || r.status || r.estado || r.funnel_stage).filter(Boolean))].sort();
  }

  function buildFilterBar(filters, labelFn, options = {}) {
    const departments = options.departments || [];
    const statuses = options.statuses || [];
    const churches = options.churches || [];
    const domain = options.domain || "";
    const isPt = typeof lang !== "undefined" ? lang === "pt" : true;
    const defaultPeriodOpts = [
      ["last_week", isPt ? "Última semana" : "Last week"],
      ["last_2_weeks", isPt ? "Últimas 2 semanas" : "Last 2 weeks"],
      ["last_3_weeks", isPt ? "Últimas 3 semanas" : "Last 3 weeks"],
      ["last_4_weeks", isPt ? "Últimas 4 semanas" : "Last 4 weeks"],
      ["month", labelFn("financePeriodMonth") || (isPt ? "Este mês" : "This month")],
      ["last_month", labelFn("financePeriodLastMonth") || (isPt ? "Mês anterior" : "Last month")],
      ["last_2_months", isPt ? "Últimos 2 meses" : "Last 2 months"],
      ["last_3_months", isPt ? "Últimos 3 meses" : "Last 3 months"],
      ["quarter", labelFn("financePeriodQuarter") || (isPt ? "Este trimestre" : "This quarter")],
      ["year", labelFn("financePeriodYear") || (isPt ? "Este ano" : "This year")],
      ["all", labelFn("financePeriodAll") || (isPt ? "Todo o histórico" : "All history")],
      ["custom", labelFn("financePeriodCustom") || (isPt ? "Personalizado (Datas)" : "Custom (Dates)")]
    ];
    const periodOpts = options.periodOptions || defaultPeriodOpts;

    const range = (typeof getFinancePeriodRange === "function" && filters.period)
      ? getFinancePeriodRange(filters.period, filters.dateFrom, filters.dateTo)
      : { from: filters.dateFrom || "", to: filters.dateTo || "" };
    const effectiveDateFrom = filters.dateFrom || (filters.period !== "custom" && range?.from) || "";
    const effectiveDateTo = filters.dateTo || (filters.period !== "custom" && range?.to) || "";
    const showDateInputs = filters.period === "custom" || domain === "cell" || Boolean(filters.dateFrom || filters.dateTo);

    const customDates = showDateInputs ? `
      <div class="col-md-2"><label class="form-label">${isPt ? "Data do Evento (De)" : "Event/Meeting Date (From)"}</label>
        <input type="date" name="dateFrom" class="form-control" value="${effectiveDateFrom}" title="${isPt ? "Filtrar pela data em que a reunião ou evento decorreu" : "Filter by meeting or event date"}"></div>
      <div class="col-md-2"><label class="form-label">${isPt ? "Data do Evento (Até)" : "Event/Meeting Date (To)"}</label>
        <input type="date" name="dateTo" class="form-control" value="${effectiveDateTo}" title="${isPt ? "Filtrar pela data em que a reunião ou evento decorreu" : "Filter by meeting or event date"}"></div>` : "";
    return `<form class="row g-3 domain-report-filters mb-4" data-domain-report-filters data-report-domain="${domain}">
      <input type="hidden" name="domain" value="${domain}">
      <div class="col-md-2"><label class="form-label">${labelFn("period") || (isPt ? "Período" : "Period")}</label>
        <select name="period" class="form-select">${periodOpts.map(([v, l]) => `<option value="${v}" ${filters.period === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      ${customDates}
      <div class="col-md-2"><label class="form-label">${labelFn("church")}</label>
        <select name="churchId" class="form-select"><option value="">${labelFn("all")}</option>${churches.map((c) => `<option value="${c.id}" ${filters.churchId === c.id ? "selected" : ""}>${c.church_name}</option>`).join("")}</select></div>
      ${domain === "cell" ? (() => {
        const allG = typeof window.getAllRegisteredCellGroups === "function" ? window.getAllRegisteredCellGroups() : [];
        const allC = typeof window.getAllRegisteredCells === "function" ? window.getAllRegisteredCells() : [];
        const fGroups = filters.churchId ? allG.filter((g) => !g.church_id || String(g.church_id) === String(filters.churchId)) : allG;
        const fCells = allC.filter((c) => (!filters.churchId || !c.church_id || String(c.church_id) === String(filters.churchId)) && (!filters.cellGroupId || String(c.cell_group_id || c.group_id) === String(filters.cellGroupId)));
        return `
          <div class="col-md-2"><label class="form-label">${labelFn("cellGroup") || "Grupo"}</label>
            <select name="cellGroupId" class="form-select"><option value="">${labelFn("all")}</option>${fGroups.map((g) => `<option value="${g.id}" ${String(filters.cellGroupId || "") === String(g.id) ? "selected" : ""}>${g.group_name || g.name}</option>`).join("")}</select></div>
          <div class="col-md-2"><label class="form-label">${labelFn("cell") || "Célula"}</label>
            <select name="cellId" class="form-select"><option value="">${labelFn("all")}</option>${fCells.map((c) => `<option value="${c.id}" ${String(filters.cellId || "") === String(c.id) ? "selected" : ""}>${c.cell_name || c.name}</option>`).join("")}</select></div>
          <div class="col-md-2"><label class="form-label">${isPt ? "Ordenar por" : "Rank by"}</label>
            <select name="sortBy" class="form-select" aria-label="${isPt ? "Ordenar relatórios por" : "Rank reports by"}">
              <option value="recent" ${filters.sortBy === "recent" ? "selected" : ""}>${isPt ? "Mais recentes" : "Most recent"}</option>
              <option value="consistency" ${filters.sortBy === "consistency" ? "selected" : ""}>${isPt ? "Consistência" : "Consistency"}</option>
              <option value="attendance" ${!filters.sortBy || filters.sortBy === "attendance" ? "selected" : ""}>${isPt ? "Presenças" : "Attendance"}</option>
              <option value="firstTimers" ${filters.sortBy === "firstTimers" ? "selected" : ""}>${isPt ? "Primeiros visitantes" : "First timers"}</option>
              <option value="newConverts" ${filters.sortBy === "newConverts" ? "selected" : ""}>${isPt ? "Novos convertidos" : "New converts"}</option>
              <option value="soulsWon" ${filters.sortBy === "soulsWon" ? "selected" : ""}>${isPt ? "Almas ganhas" : "Souls won"}</option>
              <option value="offering" ${filters.sortBy === "offering" ? "selected" : ""}>${isPt ? "Oferta" : "Offering"}</option>
            </select></div>`;
      })() : `
      <div class="col-md-2"><label class="form-label">${labelFn("reqDepartment")}</label>
        <select name="department" class="form-select"><option value="">${labelFn("all")}</option>${departments.map((d) => `<option value="${d}" ${filters.department === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
      `}
      <div class="col-md-2"><label class="form-label">${labelFn("status") || (isPt ? "Estado" : "Status")}</label>
        <select name="status" class="form-select">
          <option value="">${labelFn("all")}</option>
          ${statuses.map((s) => {
            const val = typeof s === "object" && s !== null ? s.value : s;
            const lbl = typeof s === "object" && s !== null ? s.label : (labelFn(s) || s);
            return `<option value="${val}" ${String(filters.status || "") === String(val) ? "selected" : ""}>${lbl}</option>`;
          }).join("")}
        </select>
      </div>
      <div class="col-md-2"><label class="form-label">${labelFn("search")}</label><input name="search" class="form-control" value="${filters.search || ""}" placeholder="${labelFn("search")}"></div>
      <div class="col-md-4 d-flex align-items-end gap-2 flex-wrap">
        <button type="submit" class="btn btn-ce-gold"><i class="bi bi-search me-1"></i>${labelFn("search")}</button>
        <button type="button" class="btn btn-outline-cyan" data-domain-report-clear data-report-domain="${domain}">${labelFn("clearFilters")}</button>
      </div>
    </form>`;
  }

  function buildSummaryCards(cards, module, targetTab, smFn) {
    if (!smFn || !cards.length) return "";
    return `<div class="row g-3 summary-cards-row domain-report-cards mb-4">${cards.map((c) =>
      smFn(c.icon, c.label, c.value, module, { targetTab, filterPayload: c.filter || {} })
    ).join("")}</div>`;
  }

  const FINANCIAL_DOMAINS = new Set(["financeExpenses", "reqInventory", "materials"]);

  function buildCharts(charts, labelFn, domainId = "") {
    const domainIsCurrency = FINANCIAL_DOMAINS.has(domainId);
    const rows = charts.map((ch) => {
      let html = "";
      const data = ch.data || [];
      const chartOpts = {
        isCurrency: ch.isCurrency === true || (ch.isCurrency !== false && domainIsCurrency),
        unit: ch.unit || ""
      };
      if (ch.type === "bar" && typeof financeSemanticBarChart === "function") {
        html = financeSemanticBarChart(ch.title, data, ch.tone || "cyan", labelFn("financeNoChartData"));
      } else if (ch.type === "donut" && typeof financeDonutChart === "function") {
        html = financeDonutChart(ch.title, data, labelFn("financeNoChartData"), chartOpts);
      } else if (ch.type === "hbar" && typeof financeHBarChart === "function") {
        html = financeHBarChart(ch.title, data, labelFn("financeNoChartData"), undefined, chartOpts);
      } else if (ch.type === "line" && typeof financeLineChart === "function") {
        html = financeLineChart(ch.title, data, labelFn("financeNoChartData"));
      } else if (typeof chartCard === "function") {
        html = chartCard(ch.title, data);
      }
      return `<div class="col-xl-${ch.col || 6}">${html}</div>`;
    }).join("");
    return `<div class="row g-4 mb-4">${rows}</div>`;
  }

  function buildCardsView(headers, rows, labelFn) {
    if (!rows || !rows.length) {
      const emptyLabel = (typeof labelFn === "function" ? labelFn("empty") : null) || "Sem registos para os filtros seleccionados.";
      return `<div class="p-4 text-center text-secondary">${emptyLabel}</div>`;
    }
    const statusTone = (val) => {
      const s = String(val || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      if (s.includes("nao submetido") || s.includes("not submitted") || s.includes("pendente") || s.includes("rejeit")) return "badge-soft badge-warning";
      if (s.includes("submetido") || s.includes("submitted") || s.includes("valid") || s.includes("aprov")) return "badge-soft badge-success";
      return "badge-soft";
    };
    const metricRegex = /^(att|ft|nc|rs|total|valor|amount|saldo|balance)$/i;
    const cardsHtml = rows.map((row) => {
      const pairs = headers.map((h, idx) => ({ label: h, value: row[idx] ?? "—" }));
      const statusIdx = pairs.findIndex((p) => /estado|status/i.test(String(p.label)));
      const dateIdx = pairs.findIndex((p) => /data|date/i.test(String(p.label)));
      const weekIdx = pairs.findIndex((p, i) => i !== statusIdx && i !== dateIdx && /semana|week/i.test(String(p.label)));
      const titleIdx = pairs.findIndex((p, i) => i !== statusIdx && i !== dateIdx && i !== weekIdx && /c[ée]lula|cell|nome|name|t[íi]tulo|title|tema/i.test(String(p.label)));
      const mainTitle = titleIdx >= 0 ? pairs[titleIdx].value : (pairs[2]?.value || pairs[0]?.value || "—");
      const statusPair = statusIdx >= 0 ? pairs[statusIdx] : null;
      const datePair = dateIdx >= 0 ? pairs[dateIdx] : null;
      const weekPair = weekIdx >= 0 ? pairs[weekIdx] : null;
      const subtitleParts = [weekPair?.value, datePair?.value].filter((v) => v && v !== "—");
      const subtitle = subtitleParts.join(" · ") || "—";
      const remaining = pairs.filter((_, i) => i !== statusIdx && i !== dateIdx && i !== weekIdx && i !== titleIdx);
      const metricPills = remaining.filter((p) => metricRegex.test(String(p.label).trim())).map((p) => `${p.label}: ${p.value}`);
      const metaRows = remaining.filter((p) => !metricRegex.test(String(p.label).trim())).map((p) => [p.label, p.value, "bi-person-badge"]);
      if (datePair) metaRows.unshift([datePair.label, datePair.value, "bi-calendar-event"]);
      const badges = statusPair ? [`<span class="${statusTone(statusPair.value)}">${statusPair.value}</span>`] : [];

      const cardHtml = (typeof DataCard === "function")
        ? DataCard({
            title: mainTitle,
            subtitle,
            badges,
            meta: metaRows,
            pills: metricPills,
            className: "cell-report-card h-100"
          })
        : `
          <article class="data-card record-card light-surface cell-report-card h-100">
            <div class="data-card-head">
              <div class="data-card-titles">
                <span class="eyebrow">${subtitle}</span>
                <h3 class="data-card-title">${mainTitle}</h3>
              </div>
              <div class="data-card-badges">${badges.join("")}</div>
            </div>
            <div class="data-card-meta">
              ${metaRows.map(([lbl, val, icon]) => `<div class="data-card-meta-row"><span class="chart-label">${icon ? `<i class="bi ${icon}"></i> ` : ""}${lbl}</span><strong>${val ?? "—"}</strong></div>`).join("")}
            </div>
            ${metricPills.length ? `<div class="data-card-pills mt-2">${metricPills.map((pill) => `<span class="data-card-pill">${pill}</span>`).join("")}</div>` : ""}
          </article>`;

      return `<div class="col-12 col-md-6 col-xl-4">${cardHtml}</div>`;
    }).join("");
    return `<div class="row g-3 domain-report-cards-grid">${cardsHtml}</div>`;
  }

  function buildTables(tables, dataTableFn, labelFn, options = {}, adapter = {}) {
    if (!dataTableFn) return "";
    const domainId = adapter?.id || options?.domain || "";
    const currentLimit = Math.max(25, Number(options?.filters?._limit) || 25);
    const viewMode = options?.filters?._view === "table" ? "table" : "cards";
    const isPt = typeof lang !== "undefined" ? lang === "pt" : true;
    const tableLbl = (typeof labelFn === "function" ? labelFn("tableView") : null) || (isPt ? "Tabela" : "Table");
    const cardsLbl = (typeof labelFn === "function" ? labelFn("cardsView") : null) || (isPt ? "Cartões" : "Cards");

    return tables.map((t) => {
      const rows = t.rows || [];
      const totalRows = rows.length;
      const displayedRows = rows.slice(0, currentLimit);
      const hasMore = totalRows > currentLimit;
      const badgeText = hasMore ? `${displayedRows.length} / ${totalRows}` : `${totalRows}`;
      const loadMoreLabel = (typeof labelFn === "function" ? labelFn("loadMore") : null) || (isPt ? "Carregar Mais" : "Load More");
      const loadMoreBtn = hasMore ? `
        <div class="domain-report-load-more-wrap text-center my-3">
          <button type="button" class="btn btn-outline-cyan px-4 py-2" data-domain-report-load-more="${domainId}" data-current-limit="${currentLimit}" data-total="${totalRows}">
            <i class="bi bi-chevron-double-down me-1"></i>${loadMoreLabel} (+25)
            <span class="badge bg-secondary ms-2">${displayedRows.length} / ${totalRows}</span>
          </button>
        </div>` : "";
      const viewToggle = `
        <div class="view-toggle light-surface" role="group" aria-label="${isPt ? "Modo de visualização" : "View mode"}">
          <button type="button" class="view-toggle-btn ${viewMode === "cards" ? "active" : ""}" data-domain-report-view="cards" data-report-domain="${domainId}">
            <i class="bi bi-grid-fill"></i><span>${cardsLbl}</span>
          </button>
          <button type="button" class="view-toggle-btn ${viewMode === "table" ? "active" : ""}" data-domain-report-view="table" data-report-domain="${domainId}">
            <i class="bi bi-table"></i><span>${tableLbl}</span>
          </button>
        </div>`;

      const bodyHtml = viewMode === "cards"
        ? buildCardsView(t.headers, displayedRows, labelFn)
        : dataTableFn(t.headers, displayedRows, { allRows: true });

      return `
        <article class="panel glass-panel mb-4">
          <div class="panel-head d-flex flex-wrap justify-content-between align-items-center gap-2">
            <h3 class="panel-title mb-0">${t.title} <span class="badge bg-secondary ms-2">${badgeText}</span></h3>
            ${viewToggle}
          </div>
          ${bodyHtml}
          ${loadMoreBtn}
        </article>`;
    }).join("");
  }

  function getContext(adapter, state, user, filters) {
    const raw = adapter.getList(state, user) || [];
    let list = adapter.filterRecords ? adapter.filterRecords(raw, filters, state, user) : applyCommonFilters(raw, filters);
    if (adapter.id === "cell" && filters?.sortBy !== "recent") list = sortCellReports(list, filters?.sortBy || "attendance");
    const stats = adapter.computeStats ? adapter.computeStats(list, state, user, filters) : { total: list.length };
    return { list, stats };
  }

  function sortCellReports(records, sortBy) {
    const metricFields = {
      attendance: ["att", "attendance_count", "attendance"],
      firstTimers: ["ft", "first_timers_count"],
      newConverts: ["nc", "new_converts_count"],
      soulsWon: ["rs", "souls_won_count"],
      offering: ["oferta", "offering_amount"]
    };
    const keyOf = (record) => String(record.cell_id || record.celula_id || record.celula || record.cell_name || "").trim().toLowerCase();
    const consistencyCounts = new Map();
    if (sortBy === "consistency") (records || []).forEach((record) => {
      const key = keyOf(record);
      if (key) consistencyCounts.set(key, (consistencyCounts.get(key) || 0) + 1);
    });
    const score = (record) => sortBy === "consistency"
      ? (consistencyCounts.get(keyOf(record)) || 0)
      : (metricFields[sortBy] || []).reduce((value, field) => value || Number(record[field] || 0), 0);
    const date = (record) => String(record.meeting_date || record.data_reuniao || record.data || record.created_at || "");
    return [...(records || [])].sort((a, b) => score(b) - score(a) || date(b).localeCompare(date(a)));
  }

  function renderPanel(adapter, options = {}) {
    const { state, user, filters = {}, module = "reports", targetTab = "reports", compact = false, showTitle = true } = options;
    const labelFn = options.labelFn || ((k) => k);
    const smFn = options.smFn;
    const dataTableFn = options.dataTableFn;
    if (!canViewDomain(user, adapter.id)) {
      return `<div class="finance-privacy-banner"><i class="bi bi-shield-lock"></i><span>${labelFn("accessDeniedText")}</span></div>`;
    }
    const { list, stats } = getContext(adapter, state, user, filters);
    const churches = options.churches || (state.churches || []);
    const rawList = adapter.getList(state, user) || [];
    const fieldMap = adapter.filterFieldMap || {};
    const filterBar = buildFilterBar(filters, labelFn, {
      formAttr: options.formAttr || "data-domain-report-filters",
      domain: adapter.id,
      churches,
      departments: adapter.getDepartments ? adapter.getDepartments(state, rawList) : deriveDepartments(rawList, fieldMap),
      statuses: adapter.getStatuses ? adapter.getStatuses(state, rawList) : deriveStatuses(rawList, fieldMap),
      periodOptions: adapter.getPeriodOptions ? adapter.getPeriodOptions(labelFn) : null
    });
    const summaryCards = buildSummaryCards(
      adapter.getSummaryCards ? adapter.getSummaryCards(stats, labelFn, options.moneyFn) : [],
      module, targetTab, smFn
    );
    const charts = adapter.getCharts ? adapter.getCharts(list, stats, labelFn, options) : [];
    const chartsHtml = buildCharts(charts, labelFn, adapter.id);
    const tables = adapter.getTables ? adapter.getTables(list, stats, labelFn, options) : [];
    const tablesHtml = buildTables(tables, dataTableFn, labelFn, options, adapter);
    const isPt = typeof lang !== "undefined" ? lang === "pt" : true;
    const comparisonExportBtns = adapter.id === "cell" ? `
        <button type="button" class="btn btn-outline-warning" data-cell-group-comparison="preview"><i class="bi bi-eye me-1"></i>${isPt ? "Visualizar Comparação" : "Visualize Comparison"}</button>
        <button type="button" class="btn btn-outline-cyan" data-cell-group-comparison="excel"><i class="bi bi-file-earmark-excel me-1"></i>${isPt ? "Comparação por Grupo (Excel)" : "Group Comparison (Excel)"}</button>
        <button type="button" class="btn btn-outline-danger" data-cell-group-comparison="pdf"><i class="bi bi-file-earmark-pdf me-1"></i>${isPt ? "Comparação por Grupo (PDF)" : "Group Comparison (PDF)"}</button>` : "";
    const exportBtns = canExportDomain(user, adapter.id) ? `
      <div class="domain-report-export d-flex flex-wrap gap-2 mb-4">
        <button type="button" class="btn btn-ce-gold" data-domain-report-visualize data-report-domain="${adapter.id}"><i class="bi bi-file-earmark-richtext me-1"></i>${isPt ? "Visualizar Relatório" : "Visualize Report"}</button>
        <button type="button" class="btn btn-outline-cyan" data-domain-report-export="csv" data-report-domain="${adapter.id}"><i class="bi bi-filetype-csv me-1"></i>${labelFn("reqExportCsv")}</button>
        <button type="button" class="btn btn-outline-success" data-domain-report-export="excel" data-report-domain="${adapter.id}"><i class="bi bi-file-earmark-excel me-1"></i>${labelFn("reqExportExcel")}</button>
        <button type="button" class="btn btn-outline-cyan" data-domain-report-export="print" data-report-domain="${adapter.id}"><i class="bi bi-printer me-1"></i>${labelFn("reqPrintReport")}</button>
        <button type="button" class="btn btn-outline-danger" data-domain-report-export="pdf" data-report-domain="${adapter.id}"><i class="bi bi-file-earmark-pdf me-1"></i>${labelFn("reqExportPdf")}</button>
        ${comparisonExportBtns}
      </div>` : "";

    if (compact) return chartsHtml;

    const title = adapter.titleKey ? labelFn(adapter.titleKey) : adapter.id;
    const hint = adapter.hintKey ? labelFn(adapter.hintKey) : "";
    return `
      <div class="domain-reports-panel" data-report-domain="${adapter.id}" data-report-count="${list.length}">
        ${showTitle ? `<div class="mb-3"><h3 class="panel-title"><i class="bi bi-graph-up-arrow me-2"></i>${title}</h3>${hint ? `<p class="text-secondary mb-0">${hint}</p>` : ""}</div>` : ""}
        ${filterBar}
        ${summaryCards}
        ${exportBtns}
        ${chartsHtml}
        ${tablesHtml}
      </div>`;
  }

  function computeExecutiveKpis(state, user) {
    const kpis = [];
    Object.values(adapters).forEach((adapter) => {
      if (!adapter.executive || !canViewDomain(user, adapter.id)) return;
      const { stats } = getContext(adapter, state, user, { period: "month" });
      kpis.push({ domain: adapter.id, titleKey: adapter.titleKey, stats, cards: adapter.getExecutiveCards ? adapter.getExecutiveCards(stats) : [] });
    });
    return kpis;
  }

  window.CEReportsFramework = {
    DEFAULT_FILTERS,
    registerAdapter,
    getAdapter,
    listDomains,
    canViewDomain,
    canExportDomain,
    applyPeriodFilter,
    applyCommonFilters,
    groupSum,
    groupCount,
    getContext,
    sortCellReports,
    renderPanel,
    computeExecutiveKpis,
    buildFilterBar,
    deriveDepartments,
    deriveStatuses,
    ROLE_DOMAIN_WHITELIST,
    buildPrintHtml: (opts) => window.CEReportsExport?.buildPrintHtml?.(opts)
  };
})();
