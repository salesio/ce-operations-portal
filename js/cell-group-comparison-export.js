/** Cell group comparison report: one landscape PDF page / Excel worksheet per group. */
(function () {
  "use strict";

  const clean = (value) => String(value ?? "").trim();
  const normalize = (value) => clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const escapeHtml = (value) => clean(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const metadataOf = (report) => {
    if (report?.metadata && typeof report.metadata === "object") return report.metadata;
    if (typeof report?.metadata === "string") {
      try { return JSON.parse(report.metadata); } catch (_) {}
    }
    return {};
  };
  const dateOf = (report) => clean(report?.meeting_date || report?.data_reuniao || report?.data_do_culto || report?.metadata?.meeting_date || report?.data_inicio || report?.data_fim || report?.data || report?.created_at).slice(0, 10);
  const groupIdOfCell = (cell) => clean(cell?.cell_group_id || cell?.group_id || cell?.group_cell_id);
  const groupIdOfReport = (report) => clean(report?.cell_group_id || report?.group_id || report?.group_cell_id);
  const cellNameOf = (record) => clean(record?.cell_name || record?.celula || record?.name) || "—";
  const isSubmitted = (report) => {
    if (!report || report.is_unsubmitted_placeholder) return false;
    const status = normalize(report.estado || report.status);
    return !["rascunho", "draft", "nao submetido", "not submitted", "unsubmitted"].includes(status);
  };
  const latestFirst = (a, b) => dateOf(b).localeCompare(dateOf(a)) || clean(b?.created_at).localeCompare(clean(a?.created_at));

  function buildComparisons({ groups = [], cells = [], reports = [], sortBy = "" } = {}) {
    const validReports = (reports || []).filter(isSubmitted);
    return (groups || []).map((group) => {
      const gid = clean(group.id || group.cell_group_id || group.group_id);
      const gname = clean(group.group_name || group.name || group.group_label) || "—";
      const groupCells = (cells || []).filter((cell) => {
        const cellGid = groupIdOfCell(cell);
        return (gid && cellGid === gid) || (!cellGid && normalize(cell.cell_group_name || cell.group_name) === normalize(gname));
      });
      const belongs = (report) => {
        const rid = groupIdOfReport(report);
        return (gid && rid === gid) || (!rid && normalize(report.cell_group_name || report.group_name) === normalize(gname));
      };
      const submitted = [];
      const missing = [];
      const seenReportIds = new Set();
      const seenCellIds = new Set();
      const seenCellNames = new Set();

      groupCells.forEach((cell) => {
        const cid = clean(cell.id || cell.cell_id);
        const cname = cellNameOf(cell);
        const matching = validReports.filter((report) => belongs(report) && (
          (cid && clean(report.cell_id || report.celula_id) === cid) ||
          (!clean(report.cell_id || report.celula_id) && normalize(cellNameOf(report)) === normalize(cname))
        )).sort(latestFirst);
        if (matching.length) {
          const report = matching[0];
          submitted.push(toRow({ ...report, cell_name: cname }));
          if (report.id) seenReportIds.add(String(report.id));
          if (cid) seenCellIds.add(cid);
          seenCellNames.add(normalize(cname));
        } else {
          missing.push(toRow({ cell_name: cname, leader_name: cell.leader_name || cell.nome_do_lider }));
        }
      });

      // Retain valid submissions that have no registry match so they remain visible for review.
      validReports.filter(belongs).sort(latestFirst).forEach((report) => {
        const rid = clean(report.cell_id || report.celula_id);
        const rname = normalize(cellNameOf(report));
        if ((rid && seenCellIds.has(rid)) || (rname && seenCellNames.has(rname)) || (report.id && seenReportIds.has(String(report.id)))) return;
        submitted.push(toRow(report));
        if (rid) seenCellIds.add(rid);
        if (rname) seenCellNames.add(rname);
        if (report.id) seenReportIds.add(String(report.id));
      });
      const rowValue = (row) => Number(row?.[sortBy] || 0);
      const submittedRows = sortBy && sortBy !== "consistency" ? submitted.sort((a, b) => rowValue(b) - rowValue(a) || a.cellName.localeCompare(b.cellName)) : submitted;
      const meta = group.metadata && typeof group.metadata === "object" ? group.metadata : {};
      const fName = clean(group.followupDirectorName || group.followup_director_name || group.director_seguimento_nome || meta.followup_director_name || meta.director_seguimento_nome || "");
      const fPhone = clean(group.followupDirectorPhone || group.followup_director_phone || group.director_seguimento_phone || meta.followup_director_phone || meta.director_seguimento_phone || "");
      const lName = clean(group.leader_name || meta.leader_name || "");
      const lPhone = clean(group.leader_phone || meta.leader_phone || "");
      const contactRole = group.contactRole || (fName ? "followup_director" : (lName ? "leader" : "followup_director"));
      const followupDirectorName = fName || lName;
      const followupDirectorPhone = fName ? fPhone : (fPhone || lPhone);
      return {
        id: gid || normalize(gname),
        name: gname,
        contactRole,
        followupDirectorName,
        followupDirectorPhone,
        submitted: submittedRows,
        missing: missing.sort((a, b) => a.cellName.localeCompare(b.cellName))
      };
    });
  }

  function sortComparisons(groups = [], sortBy = "") {
    const metrics = ["attendance", "firstTimers", "newConverts", "soulsWon", "offering"];
    const totalMetric = (group) => (group.submitted || []).reduce((sum, row) => sum + Number(row[sortBy] || 0), 0);
    const consistency = (group) => {
      const total = (group.submitted || []).length + (group.missing || []).length;
      return total ? group.submitted.length / total : 0;
    };
    return [...groups].sort((a, b) => {
      if (sortBy === "consistency") return consistency(b) - consistency(a) || b.submitted.length - a.submitted.length || a.name.localeCompare(b.name);
      if (metrics.includes(sortBy)) return totalMetric(b) - totalMetric(a) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
  }

  function toRow(report) {
    const meta = metadataOf(report);
    const explicitOnlineCount = report.online_attendees_count ?? meta.online_count;
    const onlineAttendees = report.online_attendees ?? meta.online_attendees;
    const additionalAttendees = report.additional_attendees ?? meta.additional_attendees;
    const onlineAttendance = explicitOnlineCount != null
      ? Number(explicitOnlineCount)
      : (Array.isArray(onlineAttendees)
          ? onlineAttendees.length
          : (Array.isArray(additionalAttendees) ? additionalAttendees.filter((attendee) => attendee?.isOnline).length : 0));
    return {
      cellName: cellNameOf(report),
      date: dateOf(report) || "—",
      service: clean(report.culto || report.service_type || report.service || "—") || "—",
      attendance: Number(report.att ?? report.attendance_count ?? report.members_present_count ?? 0),
      presentAttendance: Number(report.physical_attendees_count ?? meta.physical_count ?? Math.max(0,
        Number(report.att ?? report.attendance_count ?? report.members_present_count ?? 0) - onlineAttendance)),
      firstTimers: Number(report.ft ?? report.first_timers_count ?? 0),
      newConverts: Number(report.nc ?? report.new_converts ?? report.new_converts_count ?? 0),
      soulsWon: Number(report.rs ?? report.souls_won_count ?? 0),
      offering: Number(report.oferta ?? report.offering_amount ?? 0),
      onlineAttendance
    };
  }

  function getReportConfig(reportType = "weekly", isPt = true) {
    if (reportType === "alec") {
      return {
        headers: isPt ? ["Célula", "Líder", "Inscr.", "Form.", "Grad.", "F1≥14", "Pagos"] : ["Cell", "Leader", "Enr.", "Train.", "Grad.", "P1≥14", "Paid"],
        title: isPt ? "ALEC · Participação por Grupo & Célula" : "ALEC · Group & Cell Participation",
        sheetTitle: isPt ? "ALEC · COMPARAÇÃO POR GRUPO & CÉLULA" : "ALEC · GROUP & CELL COMPARISON",
        submittedLabel: isPt ? "COM ALUNOS ALEC" : "WITH ALEC STUDENTS",
        missingLabel: isPt ? "SEM ALUNOS ALEC" : "NO ALEC STUDENTS",
        submittedShort: isPt ? "Com Alunos" : "With Students",
        missingShort: isPt ? "Sem Alunos" : "No Students",
        toCells: (row) => row ? [row.cellName, row.service || "—", row.attendance, row.firstTimers, row.newConverts, row.soulsWon, row.offering ?? 0] : ["", "", "", "", "", "", ""],
        cols: [{ wch: 26 }, { wch: 20 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 3 }, { wch: 26 }, { wch: 20 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }]
      };
    }
    if (reportType === "fevo") {
      return {
        headers: isPt ? ["Grupo", "Semana", "Actividade", "Líd.", "Mem.", "FT", "NC"] : ["Group", "Week", "Activity", "Ldr", "Mem", "FT", "NC"],
        title: isPt ? "F.E.V.O · Relatórios Semanais" : "F.E.V.O · Weekly Reports",
        sheetTitle: isPt ? "F.E.V.O · COMPARAÇÃO POR EQUIPA & GRUPO" : "F.E.V.O · TEAM & GROUP COMPARISON",
        toCells: (row) => row ? [row.cellName, row.date, row.service || "—", row.attendance, row.firstTimers, row.newConverts, row.soulsWon] : ["", "", "", "", "", "", ""],
        cols: [{ wch: 26 }, { wch: 13 }, { wch: 18 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 3 }, { wch: 26 }, { wch: 13 }, { wch: 18 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }]
      };
    }
    if (reportType === "attendance") {
      return {
        headers: isPt ? ["Célula", "Data", "Culto", "Presentes", "Online", "FT", "NC", "Total"] : ["Cell", "Date", "Service", "Present", "Online", "FT", "NC", "Total"],
        title: isPt ? "Relatórios de Presenças no Culto" : "Church Service Attendance Reports",
        sheetTitle: isPt ? "RELATÓRIOS DE PRESENÇAS NO CULTO" : "CHURCH SERVICE ATTENDANCE REPORTS",
        toCells: (row) => row ? [row.cellName, row.date, row.service || "—", row.presentAttendance, row.onlineAttendance, row.firstTimers, row.newConverts, Number(row.presentAttendance || 0) + Number(row.onlineAttendance || 0) + Number(row.firstTimers || 0) + Number(row.newConverts || 0)] : ["", "", "", "", "", "", "", ""],
        cols: [{ wch: 28 }, { wch: 13 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 10 }, { wch: 3 }, { wch: 28 }, { wch: 13 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 10 }]
      };
    }
    return {
      headers: isPt ? ["Célula", "Data", "Presentes", "Online", "FT", "NC", "Total"] : ["Cell", "Date", "Present", "Online", "FT", "NC", "Total"],
      title: isPt ? "Relatórios Semanais de Células" : "Weekly Cell Reports",
      sheetTitle: isPt ? "RELATÓRIOS SEMANAIS DE CÉLULAS" : "WEEKLY CELL REPORTS",
      toCells: (row) => row ? [row.cellName, row.date, row.attendance, row.onlineAttendance, row.firstTimers, row.newConverts, Number(row.attendance || 0) + Number(row.onlineAttendance || 0) + Number(row.firstTimers || 0) + Number(row.newConverts || 0)] : ["", "", "", "", "", "", ""],
      cols: [{ wch: 26 }, { wch: 14 }, { wch: 10 }, { wch: 9 }, { wch: 8 }, { wch: 8 }, { wch: 10 }, { wch: 3 }, { wch: 26 }, { wch: 14 }, { wch: 10 }, { wch: 9 }, { wch: 8 }, { wch: 8 }, { wch: 10 }]
    };
  }

  function htmlTable(rows, isPt, reportType = "weekly") {
    const cfg = getReportConfig(reportType, isPt);
    const body = rows.length
      ? rows.map((row) => {
          const cells = cfg.toCells(row);
          return `<tr>${cells.map((val, idx) => `<td${idx === 0 ? ' class="cell-name"' : ""}>${escapeHtml(val)}</td>`).join("")}</tr>`;
        }).join("")
      : `<tr><td class="empty" colspan="${cfg.headers.length}">${isPt ? "Nenhum registo" : "No records"}</td></tr>`;
    return `<table><thead><tr>${cfg.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>`;
  }

  function buildPrintHtml({ churchName = "", groups = [], isPt = true, periodLabel = "", reportType = "weekly" } = {}) {
    const cfg = getReportConfig(reportType, isPt);
    const labels = isPt ? { title: cfg.title, church: "Igreja", submitted: "Submetido", missing: "Não Submeteu", period: "Período" } : { title: cfg.title, church: "Church", submitted: "Submitted", missing: "Did not submit", period: "Period" };
    const pages = (groups || []).map((group, index) => `<article class="group-page${index === groups.length - 1 ? " last-page" : ""}">
      <header><div class="header-top"><div class="report-kicker">${escapeHtml(labels.title)}</div><div class="church-name"><span>${escapeHtml(labels.church)}</span>${escapeHtml(churchName)}</div></div><h1>${escapeHtml(group.name)}</h1>${periodLabel ? `<p class="period-label">${escapeHtml(labels.period)} · ${escapeHtml(periodLabel)}</p>` : ""}</header>
      <div class="comparison-columns"><section class="submitted-panel"><h3><span class="section-mark">✓</span>${escapeHtml(labels.submitted)} <span class="count">${group.submitted.length}</span></h3>${htmlTable(group.submitted, isPt, reportType)}</section><section class="missing-panel"><h3><span class="section-mark">○</span>${escapeHtml(labels.missing)} <span class="count">${group.missing.length}</span></h3>${htmlTable(group.missing, isPt, reportType)}</section></div>
    </article>`).join("");
    return pages || `<h1>${escapeHtml(labels.title)}</h1><p>${isPt ? "Nenhum grupo encontrado." : "No groups found."}</p>`;
  }

  function sheetRows(churchName, group, isPt, reportType = "weekly") {
    const cfg = getReportConfig(reportType, isPt);
    const subRows = group.submitted || [];
    const missRows = group.missing || [];
    const totalCells = subRows.length + missRows.length;
    const subPct = totalCells ? Math.round((subRows.length / totalCells) * 100) : 0;
    const totalAtt = subRows.reduce((s, r) => s + Number(r.attendance || 0), 0);
    const totalOnline = subRows.reduce((s, r) => s + Number(r.onlineAttendance || 0), 0);
    const totalFt = subRows.reduce((s, r) => s + Number(r.firstTimers || 0), 0);
    const totalNc = subRows.reduce((s, r) => s + Number(r.newConverts || 0), 0);
    const totalPeopleAndOutcomes = subRows.reduce((s, r) => s + Number((reportType === "attendance" ? r.presentAttendance : r.attendance) || 0) + Number(r.onlineAttendance || 0) + Number(r.firstTimers || 0) + Number(r.newConverts || 0), 0);
    const dirLabel = group.contactRole === "leader"
      ? (isPt ? "Líder de Grupo" : "Cell Group Leader")
      : (isPt ? "Director(a) de Follow-up" : "Group Follow-up Director");
    const dirValue = group.followupDirectorName
      ? `${dirLabel}: ${group.followupDirectorName}${group.followupDirectorPhone ? ` | ${group.followupDirectorPhone}` : ""}`
      : `${dirLabel}: —`;
    const subLabelUpper = cfg.submittedLabel || (isPt ? "SUBMETIDO" : "SUBMITTED");
    const missLabelUpper = cfg.missingLabel || (isPt ? "NÃO SUBMETEU" : "DID NOT SUBMIT");
    const subShort = cfg.submittedShort || (isPt ? "Submetido" : "Submitted");
    const submittedTitle = `✓ ${subLabelUpper} (${subRows.length})`;
    const missingTitle = `○ ${missLabelUpper} (${missRows.length})`;
    const maxRows = Math.max(subRows.length, missRows.length);
    const totalGrad = subRows.reduce((s, r) => s + Number(r.newConverts || 0), 0);
    const totalPaid = subRows.reduce((s, r) => s + Number(r.offering || 0), 0);
    const metricsSummary = reportType === "alec"
      ? `${isPt ? "Inscritos" : "Enrolled"}: ${totalAtt}  |  ${isPt ? "Graduados" : "Graduated"}: ${totalGrad}  |  ${isPt ? "Pagos" : "Paid"}: ${totalPaid}`
      : reportType === "attendance"
        ? `${isPt ? "Presentes" : "Present"}: ${subRows.reduce((s, r) => s + Number(r.presentAttendance || 0), 0)}  |  Online: ${totalOnline}  |  FT: ${totalFt}  |  NC: ${totalNc}  |  ${isPt ? "Total" : "Total"}: ${totalPeopleAndOutcomes}`
        : `Present: ${totalAtt}  |  Online: ${totalOnline}  |  FT: ${totalFt}  |  NC: ${totalNc}  |  Total: ${totalPeopleAndOutcomes}`;
    const tableWidth = Math.max(7, cfg.headers.length);
    const kpiSummary = `${isPt ? "Período" : "Period"}: ${group.periodLabel || "—"}  |  ${subPct}% ${subShort} (${subRows.length}/${totalCells})  |  ${metricsSummary}`;
    const rows = [
      [isPt ? "IGREJA" : "CHURCH", churchName, "", "", "", "", "", "", dirValue],
      [cfg.sheetTitle],
      [group.name],
      [kpiSummary],
      [],
      [submittedTitle, "", "", "", "", "", "", "", missingTitle],
      [...cfg.headers, ...Array(Math.max(0, tableWidth - cfg.headers.length)).fill(""), "", ...cfg.headers, ...Array(Math.max(0, tableWidth - cfg.headers.length)).fill("")],
    ];
    for (let index = 0; index < maxRows; index++) {
      const left = subRows[index];
      const right = missRows[index];
      const leftCells = cfg.toCells(left);
      const rightCells = cfg.toCells(right);
      rows.push([
        ...leftCells,
        ...Array(Math.max(0, tableWidth - leftCells.length)).fill(""),
        "",
        ...rightCells,
        ...Array(Math.max(0, tableWidth - rightCells.length)).fill("")
      ]);
    }
    return rows;
  }

  function applyStyledComparisonWorksheet(XLSX, worksheet, maxRows, tableWidth = 7, hasServiceColumn = false) {
    const rightStart = tableWidth + 1;
    const lastCol = rightStart + tableWidth - 1;
    const borderThin = {
      top: { style: "thin", color: { rgb: "CBD5E1" } },
      bottom: { style: "thin", color: { rgb: "CBD5E1" } },
      left: { style: "thin", color: { rgb: "CBD5E1" } },
      right: { style: "thin", color: { rgb: "CBD5E1" } },
    };
    const setStyle = (r, c, style) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (!worksheet[addr]) worksheet[addr] = { t: "s", v: "" };
      worksheet[addr].s = style;
    };

    // Row 0: CE Navy top bar with Gold text
    for (let c = 0; c <= lastCol; c++) {
      setStyle(0, c, {
        fill: { fgColor: { rgb: "081121" } },
        font: { name: "Calibri", sz: 11, bold: true, color: { rgb: c === 0 || c >= rightStart ? "F5C451" : "FFFFFF" } },
        alignment: { vertical: "center", horizontal: c >= rightStart ? "right" : "left" },
      });
    }
    // Row 1: Report title bar
    for (let c = 0; c <= lastCol; c++) {
      setStyle(1, c, {
        fill: { fgColor: { rgb: "0F213D" } },
        font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "CBD5E1" } },
        alignment: { vertical: "center", horizontal: "left" },
      });
    }
    // Row 2: Group Name banner
    for (let c = 0; c <= lastCol; c++) {
      setStyle(2, c, {
        fill: { fgColor: { rgb: "FEF9C3" } },
        font: { name: "Calibri", sz: 15, bold: true, color: { rgb: "081121" } },
        alignment: { vertical: "center", horizontal: "left" },
        border: { bottom: { style: "medium", color: { rgb: "F5C451" } } },
      });
    }
    // Row 3: KPI & Period summary bar
    for (let c = 0; c <= lastCol; c++) {
      setStyle(3, c, {
        fill: { fgColor: { rgb: "F1F5F9" } },
        font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "334155" } },
        alignment: { vertical: "center", horizontal: "left" },
      });
    }
    // Row 5: Submitted (Green) & Did Not Submit (Amber) section headers
    for (let c = 0; c < tableWidth; c++) {
      setStyle(5, c, {
        fill: { fgColor: { rgb: "D1FAE5" } },
        font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "065F46" } },
        alignment: { vertical: "center", horizontal: "left" },
        border: { top: { style: "thin", color: { rgb: "10B981" } }, bottom: { style: "medium", color: { rgb: "10B981" } } },
      });
    }
    for (let c = rightStart; c <= lastCol; c++) {
      setStyle(5, c, {
        fill: { fgColor: { rgb: "FEF3C7" } },
        font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "92400E" } },
        alignment: { vertical: "center", horizontal: "left" },
        border: { top: { style: "thin", color: { rgb: "F59E0B" } }, bottom: { style: "medium", color: { rgb: "F59E0B" } } },
      });
    }
    // Row 6: Column headers
    for (let c = 0; c <= lastCol; c++) {
      if (c === tableWidth) continue;
      const localCol = c < tableWidth ? c : c - rightStart;
      const isNumCol = localCol > (hasServiceColumn ? 2 : 1);
      setStyle(6, c, {
        fill: { fgColor: { rgb: "E2E8F0" } },
        font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "1E293B" } },
        alignment: { vertical: "center", horizontal: isNumCol ? "center" : "left" },
        border: borderThin,
      });
    }
    // Data rows (7 .. 7 + maxRows - 1)
    for (let idx = 0; idx < maxRows; idx++) {
      const r = 7 + idx;
      const zebra = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
      for (let c = 0; c <= lastCol; c++) {
        if (c === tableWidth) continue;
        const localCol = c < tableWidth ? c : c - rightStart;
        const isNameCol = localCol === 0;
        const isNumCol = localCol > (hasServiceColumn ? 2 : 1);
        const isAttLeft = c === (hasServiceColumn ? 3 : 2);
        setStyle(r, c, {
          fill: { fgColor: { rgb: isAttLeft ? "ECFEFF" : zebra } },
          font: { name: "Calibri", sz: 10, bold: isNameCol || isAttLeft, color: { rgb: isAttLeft ? "0369A1" : "0F172A" } },
          alignment: { vertical: "center", horizontal: isNumCol ? "center" : "left" },
          border: borderThin,
        });
      }
    }
  }

  function sheetName(groupName, index, used) {
    const base = clean(groupName).replace(/[\\/?*\[\]:]/g, " ").slice(0, 24) || `Group ${index + 1}`;
    let name = base;
    let suffix = 1;
    while (used.has(name.toLowerCase())) {
      const tail = ` ${suffix++}`;
      name = `${base.slice(0, 31 - tail.length)}${tail}`;
    }
    used.add(name.toLowerCase());
    return name;
  }

  async function exportExcel({ churchName = "", groups = [], isPt = true, periodLabel = "", reportType = "weekly", fileName = "cell-group-comparison.xlsx" } = {}) {
    const vendor = window.CELazyVendor;
    let XLSX = null;
    if (vendor?.ensureStyledXlsx) {
      try { XLSX = await vendor.ensureStyledXlsx(); } catch (_) {}
    }
    if (!XLSX) XLSX = window.XLSX || (vendor?.ensureXlsx ? await vendor.ensureXlsx() : null);
    if (!XLSX) throw new Error("Excel export library is unavailable");
    const cfg = getReportConfig(reportType, isPt);
    const workbook = XLSX.utils.book_new();
    const usedNames = new Set();
    groups.forEach((group, index) => {
      const rows = sheetRows(churchName, { ...group, periodLabel }, isPt, reportType);
      const worksheet = XLSX.utils.aoa_to_sheet(rows);
      const maxRows = Math.max((group.submitted || []).length, (group.missing || []).length);
      worksheet["!cols"] = cfg.cols;
      const tableWidth = Math.max(7, cfg.headers.length);
      const rightStart = tableWidth + 1;
      const lastCol = rightStart + tableWidth - 1;
      worksheet["!merges"] = [
        { s: { r: 0, c: 1 }, e: { r: 0, c: tableWidth - 1 } },
        { s: { r: 0, c: rightStart }, e: { r: 0, c: lastCol } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
        { s: { r: 3, c: 0 }, e: { r: 3, c: lastCol } },
        { s: { r: 5, c: 0 }, e: { r: 5, c: tableWidth - 1 } },
        { s: { r: 5, c: rightStart }, e: { r: 5, c: lastCol } },
      ];
      worksheet["!sheetPr"] = { pageSetUpPr: { fitToPage: true, autoPageBreaks: false } };
      worksheet["!pageSetup"] = { orientation: "landscape", paperSize: 9, fitToWidth: 1, fitToHeight: 1 };
      worksheet["!rows"] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 28 }, { hpt: 20 }, { hpt: 8 }, { hpt: 24 }, { hpt: 20 }];
      applyStyledComparisonWorksheet(XLSX, worksheet, maxRows, tableWidth, reportType === "attendance");
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName(group.name, index, usedNames));
    });
    XLSX.writeFile(workbook, fileName, { compression: true });
  }

  window.CECellGroupComparisonExport = { buildComparisons, sortComparisons, buildPrintHtml, sheetRows, exportExcel };
})();
