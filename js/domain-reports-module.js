/**
 * Domain report adapters — Phases 2 & 3 departments.
 */
(function () {
  "use strict";

  const fw = () => window.CEReportsFramework;
  const staffLib = () => window.CEStaffHr;
  const disbLib = () => window.CEFinanceDisbursements;
  const reqRep = () => window.CERequisitionReports;

  function register(adapter) {
    fw()?.registerAdapter(adapter);
  }

  function scopedChurches(state) {
    return typeof scoped === "function" ? scoped(state.churches || []) : (state.churches || []);
  }

  function isChurchServiceAttendanceReport(report) {
    if (!report) return false;
    const metadata = report.metadata && typeof report.metadata === "object" ? report.metadata : {};
    const type = String(report.report_type || metadata.report_type || "").toLowerCase();
    if (type === "church_service_attendance" || type === "church_service") return true;
    if (type === "weekly_cell_meeting") return false;
    const source = String(report.submission_source || report.submitted_from || metadata.submitted_from || "").toLowerCase();
    const origin = String(report.origem || metadata.origem || "").toLowerCase();
    if (["cell_leader_portal", "login_public_button", "legacy_public_demo"].includes(source)) return false;
    if (/relat[oó]rio semanal|weekly cell meeting/.test(origin)) return false;
    if (/relat[oó]rio do culto|church service|presen[cç]a no culto/.test(origin)) return true;
    const meetingType = String(report.meeting_type || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (["presencial", "online", "hibrido"].includes(meetingType) || report.topic || report.lesson_shared) return false;
    const service = String(report.service_type || report.culto || metadata.culto || report.tipo_culto || "").toLowerCase();
    return Boolean(service && /(domingo|sunday|quarta|wednesday|culto)/.test(service));
  }

  function cellReportOnlineCount(report) {
    let metadata = report?.metadata || {};
    if (typeof metadata === "string") {
      try { metadata = JSON.parse(metadata); } catch (_) { metadata = {}; }
    }
    const explicit = report?.online_attendees_count ?? metadata.online_count;
    if (explicit != null && Number.isFinite(Number(explicit))) return Number(explicit);
    const attendees = report?.online_attendees ?? metadata.online_attendees;
    if (Array.isArray(attendees)) return attendees.length;
    const additional = report?.additional_attendees ?? metadata.additional_attendees;
    return Array.isArray(additional) ? additional.filter((attendee) => attendee?.isOnline).length : 0;
  }

  /* ── Phase 2: Finance Expenses ── */
  register({
    id: "financeExpenses",
    accessModule: "finance",
    titleKey: "rptFinanceExpensesTitle",
    hintKey: "rptFinanceExpensesHint",
    executive: true,
    canView(user) {
      const access = window.CEAccessControl?.resolveModuleAccess?.(user, "finance");
      return Boolean(access?.can_view);
    },
    canExport(user) {
      const access = window.CEAccessControl?.resolveModuleAccess?.(user, "finance");
      return Boolean(access?.can_export);
    },
    filterFieldMap: { churchId: "church_id", department: "department_name", status: "status" },
    getList(state, user) {
      let list = (state.financeDisbursements || []).filter((d) => d.transaction_type === "expense");
      const access = window.CEAccessControl?.resolveModuleAccess?.(user, "finance");
      if (access?.scope === "church" && user?.church_id) {
        list = list.filter((d) => d.church_id === user.church_id);
      } else if (access?.scope === "department") {
        const dept = user?.assigned_department || user?.department_name || "";
        list = list.filter((d) => d.department_name === dept || d.department_id === user?.department_id);
      }
      return list;
    },
    getDepartments(state, list) {
      return [...new Set(list.map((r) => r.department_name).filter(Boolean))].sort();
    },
    getStatuses(state, list) {
      return [...new Set(list.map((r) => r.status).filter(Boolean))].sort();
    },
    filterRecords(list, filters) {
      let out = fw().applyPeriodFilter(list, filters, "released_at");
      out = fw().applyCommonFilters(out, filters, { churchId: "church_id", department: "department_name", status: "status" });
      if (filters.card_filter === "awaiting") out = out.filter((r) => r.status === "Aguardando Liberação");
      if (filters.card_filter === "released") out = out.filter((r) => ["Recursos Liberados", "Pago"].includes(r.status));
      if (filters.card_filter === "partial") out = out.filter((r) => r.status === "Parcialmente Pago");
      return out;
    },
    computeStats(list) {
      const released = list.reduce((s, r) => s + Number(r.released_amount || 0), 0);
      const approved = list.reduce((s, r) => s + Number(r.approved_amount || 0), 0);
      return {
        total: list.length,
        awaiting: list.filter((r) => r.status === "Aguardando Liberação").length,
        released: list.filter((r) => ["Recursos Liberados", "Pago"].includes(r.status)).length,
        partial: list.filter((r) => r.status === "Parcialmente Pago").length,
        releasedTotal: released,
        approvedTotal: approved,
        pendingTotal: Math.max(0, approved - released)
      };
    },
    getExecutiveCards(stats) {
      return [
        { key: "awaiting", value: stats.awaiting },
        { key: "releasedTotal", value: stats.releasedTotal, money: true }
      ];
    },
    getSummaryCards(stats, L, money) {
      return [
        { icon: "bi-hourglass-split", label: L("finAwaitingRelease"), value: stats.awaiting, filter: { card_filter: "awaiting" } },
        { icon: "bi-check-circle", label: L("finResourcesReleased"), value: stats.released, filter: { card_filter: "released" } },
        { icon: "bi-pie-chart", label: L("finPartialPayment"), value: stats.partial, filter: { card_filter: "partial" } },
        { icon: "bi-wallet2", label: L("finReleasedAmount"), value: money(stats.releasedTotal), filter: {} },
        { icon: "bi-clock-history", label: L("reqRemainingPending"), value: money(stats.pendingTotal), filter: { card_filter: "awaiting" } }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "bar", title: L("reqApprovedVsReleased"), tone: "gold", data: [[L("finApprovedAmount"), stats.approvedTotal], [L("finReleasedAmount"), stats.releasedTotal], [L("reqPendingAmount"), stats.pendingTotal]] },
        { type: "donut", title: L("finFinanceStatus"), data: fw().groupCount(list, "status") },
        { type: "hbar", title: L("reqReportByDepartment"), data: fw().groupSum(list, "department_name", "released_amount") },
        { type: "hbar", title: L("reqReportByChurch"), data: fw().groupSum(list, "church_name", "released_amount") }
      ];
    },
    getTables(list, stats, L, opts) {
      const money = opts.moneyFn || ((v) => v);
      return [{
        title: L("rptExpenseDetail"),
        headers: [L("reqNumber"), L("reqTitle"), L("church"), L("reqDepartment"), L("finApprovedAmount"), L("finReleasedAmount"), L("finFinanceStatus")],
        rows: list.map((r) => [r.request_number, r.title, r.church_name, r.department_name, money(r.approved_amount), money(r.released_amount), r.status])
      }];
    },
    exportHeaders(L) {
      return [L("reqNumber"), L("reqTitle"), L("church"), L("finApprovedAmount"), L("finReleasedAmount"), L("finFinanceStatus")];
    },
    exportRow(r) {
      return [r.request_number, r.title, r.church_name, r.approved_amount, r.released_amount, r.status];
    },
    printSummaryCards(stats, L, money) {
      return [[L("finReleasedAmount"), money(stats.releasedTotal)], [L("reqRemainingPending"), money(stats.pendingTotal)]];
    }
  });

  function resolveInventoryLinkStatus(record) {
    const status = String(record.status || "");
    if (record.inventory_item_id) {
      if (/Fechado|Concluído|Completed|Fechada/i.test(status)) return "completed";
      return "registered";
    }
    if (/Registado no Inventário|Registado/i.test(status)) return "registered";
    if (Number(record.released_amount || 0) > 0 || /Recursos Liberados|Comprado|Executado/i.test(status)) return "pending";
    return "awaiting";
  }

  function inventoryStatusLabel(record, L) {
    const key = {
      awaiting: "rptInventoryAwaiting",
      pending: "rptPendingInventory",
      registered: "rptInventoryRegistered",
      completed: "rptInventoryCompleted"
    }[record.inventory_link_status || resolveInventoryLinkStatus(record)];
    return L(key || "finAwaitingRelease");
  }

  /* ── Phase 2: Requisition → Inventory ── */
  register({
    id: "reqInventory",
    accessModule: "requisitions",
    titleKey: "rptReqInventoryTitle",
    hintKey: "rptReqInventoryHint",
    filterFieldMap: { churchId: "church_id", department: "department_name", status: "inventory_link_status" },
    canView(user) { return reqRep()?.canViewReports?.(user); },
    canExport(user) { return reqRep()?.canExportReports?.(user); },
    getList(state, user) {
      return (reqRep()?.getFinanceApprovedList?.(state, user) || []).map((r) => {
        const inventory_link_status = resolveInventoryLinkStatus(r);
        return {
          ...r,
          inventory_link_status,
          inventory_item_label: r.inventory_item_id || "—"
        };
      });
    },
    filterRecords(list, filters) {
      let out = reqRep()?.filterRecords?.(list, filters) || list;
      out = fw().applyCommonFilters(out, filters, { churchId: "church_id", department: "department_name", status: "inventory_link_status" });
      if (filters.card_filter === "pending_inv") out = out.filter((r) => r.inventory_link_status === "pending");
      if (filters.card_filter === "registered") out = out.filter((r) => r.inventory_link_status === "registered");
      if (filters.card_filter === "completed") out = out.filter((r) => r.inventory_link_status === "completed");
      if (filters.card_filter === "in_inventory") out = out.filter((r) => ["registered", "completed"].includes(r.inventory_link_status));
      if (filters.card_filter === "awaiting") out = out.filter((r) => r.inventory_link_status === "awaiting");
      return out;
    },
    getDepartments(state, list) {
      return [...new Set(list.map((r) => r.department_name).filter(Boolean))].sort();
    },
    getStatuses(state, list) {
      return [...new Set(list.map((r) => r.inventory_link_status).filter(Boolean))].sort();
    },
    computeStats(list) {
      return {
        total: list.length,
        awaiting: list.filter((r) => r.inventory_link_status === "awaiting").length,
        pendingInventory: list.filter((r) => r.inventory_link_status === "pending").length,
        registered: list.filter((r) => r.inventory_link_status === "registered").length,
        completed: list.filter((r) => r.inventory_link_status === "completed").length,
        inInventory: list.filter((r) => ["registered", "completed"].includes(r.inventory_link_status)).length,
        releasedValue: list.reduce((s, r) => s + Number(r.released_amount || 0), 0)
      };
    },
    getSummaryCards(stats, L, money) {
      return [
        { icon: "bi-hourglass-split", label: L("rptInventoryAwaiting"), value: stats.awaiting, filter: { card_filter: "awaiting" } },
        { icon: "bi-hourglass", label: L("rptPendingInventory"), value: stats.pendingInventory, filter: { card_filter: "pending_inv" } },
        { icon: "bi-box-seam", label: L("rptInventoryRegistered"), value: stats.registered, filter: { card_filter: "registered" } },
        { icon: "bi-check-circle", label: L("rptInventoryCompleted"), value: stats.completed, filter: { card_filter: "completed" } },
        { icon: "bi-wallet2", label: L("finReleasedAmount"), value: money(stats.releasedValue), filter: {} }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "donut", title: L("rptInventoryStatus"), data: [[L("rptInventoryAwaiting"), stats.awaiting], [L("rptPendingInventory"), stats.pendingInventory], [L("rptInventoryRegistered"), stats.registered], [L("rptInventoryCompleted"), stats.completed]] },
        { type: "hbar", title: L("reqReportByType"), data: fw().groupSum(list.filter((r) => r.inventory_item_id), "requisition_type", "approved_amount") }
      ];
    },
    getTables(list, stats, L, opts) {
      const money = opts.moneyFn || ((v) => v);
      return [{
        title: L("rptReqInventoryDetail"),
        headers: [L("reqNumber"), L("reqTitle"), L("reqType"), L("finReleasedAmount"), L("rptInventoryItemId"), L("rptInventoryStatus"), L("status")],
        rows: list.map((r) => [r.request_number, r.title, r.requisition_type, money(r.released_amount), r.inventory_item_id || "—", inventoryStatusLabel(r, L), r.status])
      }];
    },
    exportHeaders(L) { return [L("reqNumber"), L("reqTitle"), L("rptInventoryItemId"), L("rptInventoryStatus"), L("finReleasedAmount")]; },
    exportRow(r) {
      const labels = { awaiting: "Awaiting Release", pending: "Pending Inventory", registered: "Registered", completed: "Completed" };
      return [r.request_number, r.title, r.inventory_item_id || "", labels[r.inventory_link_status] || r.inventory_link_status, r.released_amount];
    }
  });

  /* ── Phase 2: Staff & HR ── */
  register({
    id: "staff",
    accessModule: "staffHr",
    titleKey: "rptStaffTitle",
    hintKey: "rptStaffHint",
    executive: true,
    canView(user) { return staffLib()?.resolveAccess?.(user)?.can_view; },
    canExport(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "staffHr")?.can_export; },
    getList(state, user) {
      const lib = staffLib();
      const access = lib.resolveAccess(user);
      return lib.scopeFilterStaff(state.staffProfiles || [], user, access);
    },
    filterRecords(list, filters, state) {
      let out = fw().applyCommonFilters(list, filters);
      if (filters.card_filter === "active") out = out.filter((s) => s.status === "Activo");
      if (filters.card_filter === "volunteers") out = out.filter((s) => s.employment_type === "Voluntário");
      if (filters.card_filter === "with_salary") out = out.filter((s) => Number(s.salary_or_allowance || 0) > 0);
      return out;
    },
    computeStats(list, state) {
      const salaries = state.staffSalaries || [];
      const pendingPay = salaries.filter((s) => s.payment_status === "Pendente").length;
      const pendingEval = (state.staffPerformance || []).filter((p) => !p.evaluated_at).length;
      return {
        total: list.length,
        active: list.filter((s) => s.status === "Activo").length,
        volunteers: list.filter((s) => s.employment_type === "Voluntário").length,
        withSalary: list.filter((s) => Number(s.salary_or_allowance || 0) > 0).length,
        pendingPay,
        pendingEval
      };
    },
    getDepartments(state, list) {
      return [...new Set(list.map((s) => s.department_name).filter(Boolean))];
    },
    getStatuses(state, list) {
      return [...new Set(list.map((s) => s.status).filter(Boolean))];
    },
    getSummaryCards(stats, L) {
      return [
        { icon: "bi-people", label: L("staffTotal"), value: stats.total, filter: {} },
        { icon: "bi-person-check", label: L("staffActive"), value: stats.active, filter: { card_filter: "active" } },
        { icon: "bi-heart", label: L("staffVolunteers"), value: stats.volunteers, filter: { card_filter: "volunteers" } },
        { icon: "bi-wallet2", label: L("staffWithSalary"), value: stats.withSalary, filter: { card_filter: "with_salary" } },
        { icon: "bi-cash", label: L("staffPendingPay"), value: stats.pendingPay, filter: {} },
        { icon: "bi-clipboard-data", label: L("staffPendingEval"), value: stats.pendingEval, filter: {} }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "donut", title: L("rptStaffByStatus"), data: fw().groupCount(list, "status") },
        { type: "hbar", title: L("rptStaffByDepartment"), data: fw().groupCount(list, "department_name") },
        { type: "hbar", title: L("rptStaffByChurch"), data: fw().groupCount(list, "church_id").map(([id, c]) => [typeof churchName === "function" ? churchName(id) : id, c]) },
        { type: "bar", title: L("rptStaffByEmployment"), data: fw().groupCount(list, "employment_type") }
      ];
    },
    getTables(list, stats, L) {
      return [{
        title: L("rptStaffDetail"),
        headers: [L("staffFullName"), L("staffRoleTitle"), L("church"), L("reqDepartment"), L("staffEmploymentType"), L("status")],
        rows: list.map((s) => [s.full_name, s.role_title, typeof churchName === "function" ? churchName(s.church_id) : s.church_id, s.department_name, s.employment_type, s.status])
      }];
    },
    exportHeaders(L) { return [L("staffFullName"), L("church"), L("reqDepartment"), L("status")]; },
    exportRow(s) { return [s.full_name, s.church_id, s.department_name, s.status]; }
  });

  /* ── Phase 2: Foundation School ── */
  register({
    id: "foundation",
    accessModule: "foundation",
    titleKey: "rptFoundationTitle",
    hintKey: "rptFoundationHint",
    executive: true,
    canView(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "foundation")?.can_view; },
    canExport(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "foundation")?.can_export; },
    getList(state, user) {
      const students = typeof scoped === "function" ? scoped(state.foundationStudents || []) : (state.foundationStudents || []);
      return students.map((s) => ({
        ...s,
        student_name: typeof fullName === "function" ? fullName(s) : (s.nome || s.name || "—"),
        church_label: typeof churchName === "function" ? churchName(s.church_id) : s.church_id
      }));
    },
    filterRecords(list, filters) {
      let out = fw().applyCommonFilters(list, filters, { status: "estado" });
      if (filters.card_filter === "graduated") out = out.filter((s) => s.graduado);
      if (filters.card_filter === "certificates") out = out.filter((s) => s.certificado_emitido);
      if (filters.card_filter === "in_progress") out = out.filter((s) => /Em Curso|In Progress/i.test(s.estado || ""));
      return out;
    },
    computeStats(list) {
      return {
        total: list.length,
        enrolled: list.filter((s) => /Inscrito|Enrolled/i.test(s.estado || "")).length,
        inProgress: list.filter((s) => /Em Curso|In Progress/i.test(s.estado || "")).length,
        graduated: list.filter((s) => s.graduado).length,
        certificates: list.filter((s) => s.certificado_emitido).length,
        examReady: list.filter((s) => /Exame|Exam Ready/i.test(s.estado || "")).length
      };
    },
    getSummaryCards(stats, L) {
      return [
        { icon: "bi-person-plus", label: L("enrolledInCourse"), value: stats.enrolled, filter: {} },
        { icon: "bi-book", label: L("inProgress"), value: stats.inProgress, filter: { card_filter: "in_progress" } },
        { icon: "bi-clipboard-check", label: L("readyForExam"), value: stats.examReady, filter: {} },
        { icon: "bi-award", label: L("graduations"), value: stats.graduated, filter: { card_filter: "graduated" } },
        { icon: "bi-patch-check", label: L("certificatesIssued"), value: stats.certificates, filter: { card_filter: "certificates" } }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "donut", title: L("rptFoundationFunnel"), data: [[L("enrolledInCourse"), stats.enrolled], [L("inProgress"), stats.inProgress], [L("readyForExam"), stats.examReady], [L("graduations"), stats.graduated], [L("certificatesIssued"), stats.certificates]] },
        { type: "hbar", title: L("rptFoundationByChurch"), data: fw().groupCount(list, "church_label") },
        { type: "bar", title: L("rptFoundationProgress"), data: list.slice(0, 12).map((s) => [s.student_name, s.class_progress_percent || s.completed_classes || 0]) }
      ];
    },
    getTables(list, stats, L) {
      return [{
        title: L("rptFoundationDetail"),
        headers: [L("student"), L("church"), L("classes"), L("exam"), L("status"), L("progress")],
        rows: list.map((s) => [s.student_name, s.church_label, `${s.completed_classes || 0}/7`, s.nota_exame || "-", s.estado, `${s.class_progress_percent || 0}%`])
      }];
    },
    exportHeaders(L) { return [L("student"), L("church"), L("status"), L("progress")]; },
    exportRow(s) { return [s.student_name, s.church_label, s.estado, s.class_progress_percent]; }
  });

  /* ── Phase 2: First Timers / Follow-up Funnel ── */
  register({
    id: "funnel",
    accessModule: "firstTimers",
    titleKey: "rptFunnelTitle",
    hintKey: "rptFunnelHint",
    executive: true,
    canView(user) {
      return window.CEAccessControl?.resolveModuleAccess?.(user, "firstTimers")?.can_view
        || window.CEAccessControl?.resolveModuleAccess?.(user, "followUp")?.can_view;
    },
    canExport(user) {
      return window.CEAccessControl?.resolveModuleAccess?.(user, "reports")?.can_export;
    },
    getList(state, user) {
      const fts = typeof scoped === "function" ? scoped(state.firstTimers || []) : (state.firstTimers || []);
      return fts.map((p) => {
        const isReceived = Boolean(p.cell_received || p.workflow_status === "CELL_RECEIVED" || p.estado_do_seguimento === "Received in Cell");
        const hasCell = Boolean(p.cell_id || p.celula || p.cell_name);
        return {
          ...p,
          person_name: typeof fullName === "function" ? fullName(p) : (p.nome || "—"),
          church_label: typeof churchName === "function" ? churchName(p.church_id) : (p.church_name || p.church_id || "—"),
          cell_label: p.cell_name || p.celula || "Não atribuída",
          cell_received_label: isReceived ? "Recebido na Célula" : (hasCell ? "Aguardando Recepção" : "Não Atribuído"),
          cell_assigned_date: p.cell_assigned_at ? String(p.cell_assigned_at).slice(0, 10) : (hasCell ? (p.data_do_culto || "—") : "—"),
          funnel_stage: p.estado_do_seguimento || "Pending"
        };
      });
    },
    filterRecords(list, filters) {
      let out = fw().applyPeriodFilter(list, filters, "data_do_culto");
      out = fw().applyCommonFilters(out, filters, { status: "funnel_stage" });
      if (filters.card_filter === "foundation") out = out.filter((p) => p.quer_escola_de_fundacao);
      if (filters.card_filter === "cell") out = out.filter((p) => p.interesse_em_celula || p.cell_id || p.celula);
      if (filters.card_filter === "cell_assigned") out = out.filter((p) => Boolean(p.cell_id || p.celula || p.cell_name));
      if (filters.card_filter === "cell_received") out = out.filter((p) => Boolean(p.cell_received || p.workflow_status === "CELL_RECEIVED" || p.estado_do_seguimento === "Received in Cell"));
      if (filters.card_filter === "cell_pending") out = out.filter((p) => Boolean(p.cell_id || p.celula || p.cell_name) && !p.cell_received && p.workflow_status !== "CELL_RECEIVED" && p.estado_do_seguimento !== "Received in Cell");
      if (filters.card_filter === "cell_not_assigned") out = out.filter((p) => !p.cell_id && !p.celula && !p.cell_name);
      if (filters.card_filter === "born_again") out = out.filter((p) => p.nasceu_de_novo);
      if (filters.card_filter === "pending") out = out.filter((p) => /Pending|Pendente/i.test(p.funnel_stage));
      return out;
    },
    computeStats(list) {
      const stage = (s) => String(s).toLowerCase();
      return {
        total: list.length,
        pending: list.filter((p) => stage(p.funnel_stage).includes("pending")).length,
        contacted: list.filter((p) => stage(p.funnel_stage).includes("contact")).length,
        sentToCell: list.filter((p) => Boolean(p.cell_id || p.celula || p.cell_name) || stage(p.funnel_stage).includes("cell")).length,
        receivedInCell: list.filter((p) => Boolean(p.cell_received || p.workflow_status === "CELL_RECEIVED" || p.estado_do_seguimento === "Received in Cell")).length,
        pendingCellReception: list.filter((p) => Boolean(p.cell_id || p.celula || p.cell_name) && !p.cell_received && p.workflow_status !== "CELL_RECEIVED" && p.estado_do_seguimento !== "Received in Cell").length,
        notAssignedToCell: list.filter((p) => !p.cell_id && !p.celula && !p.cell_name).length,
        foundation: list.filter((p) => p.quer_escola_de_fundacao).length,
        members: list.filter((p) => stage(p.funnel_stage).includes("member") || p.converted_to_member).length,
        bornAgain: list.filter((p) => p.nasceu_de_novo).length
      };
    },
    getSummaryCards(stats, L) {
      return [
        { icon: "bi-person-heart", label: L("totalFirstTimers"), value: stats.total, filter: {} },
        { icon: "bi-diagram-3", label: "Encaminhados para Célula", value: stats.sentToCell, filter: { card_filter: "cell_assigned" } },
        { icon: "bi-check2-circle text-success", label: "Recebidos na Célula", value: stats.receivedInCell, filter: { card_filter: "cell_received" } },
        { icon: "bi-hourglass-split text-warning", label: "Aguardando Recepção", value: stats.pendingCellReception, filter: { card_filter: "cell_pending" } },
        { icon: "bi-dash-circle text-secondary", label: "Não Atribuídos", value: stats.notAssignedToCell, filter: { card_filter: "cell_not_assigned" } },
        { icon: "bi-stars", label: L("newConverts"), value: stats.bornAgain, filter: { card_filter: "born_again" } }
      ];
    },
    getCharts(list, stats, L) {
      const assignedList = list.filter((p) => p.cell_name || p.celula);
      return [
        { type: "donut", title: "Estágio do Funil Pastoral", data: fw().groupCount(list, "funnel_stage") },
        { type: "hbar", title: "Encaminhamentos por Célula de Destino", data: fw().groupCount(assignedList, "cell_label").slice(0, 10) },
        { type: "hbar", title: L("rptFunnelByChurch"), data: fw().groupCount(list, "church_label") }
      ];
    },
    getTables(list, stats, L) {
      return [{
        title: "Relatório Pastoral de Encaminhamentos & Acompanhamento de Célula",
        headers: [L("name"), "Telefone", L("church"), "Célula de Destino", "Data Encaminhado", "Estado na Célula", "Convidado por / Ganhador", L("followupState")],
        rows: list.map((p) => [
          p.person_name,
          p.telefone || p.phone || "—",
          p.church_label,
          p.cell_label,
          p.cell_assigned_date || "—",
          p.cell_received_label,
          p.convidado_por || p.invited_by || "—",
          p.funnel_stage
        ])
      }];
    },
    exportHeaders(L) { return [L("name"), "Telefone", L("church"), "Célula Destino", "Data Encaminhado", "Estado na Célula", "Convidado por", L("followupState")]; },
    exportRow(p) { return [p.person_name, p.telefone || p.phone || "", p.church_label, p.cell_label, p.cell_assigned_date || "", p.cell_received_label, p.convidado_por || p.invited_by || "", p.funnel_stage]; }
  });

  /* ── Phase 3: Cells / ALEC ── */
  register({
    id: "cell",
    accessModule: "cell",
    titleKey: "rptCellTitle",
    hintKey: "rptCellHint",
    canView(user) {
      const ac = window.CEAccessControl;
      return Boolean(
        ac?.resolveModuleAccess?.(user, "cell")?.can_view ||
        ac?.resolveModuleAccess?.(user, "cellReports")?.can_view ||
        ac?.resolveModuleAccess?.(user, "cellMinistry")?.can_view
      );
    },
    canExport(user) {
      const ac = window.CEAccessControl;
      return Boolean(
        ac?.resolveModuleAccess?.(user, "reports")?.can_export ||
        ac?.resolveModuleAccess?.(user, "cellReports")?.can_export ||
        ac?.resolveModuleAccess?.(user, "cellMinistry")?.can_export
      );
    },
    getList(state, user) {
      const leadership = state.cellLeadership || {};
      // This adapter powers weekly cell reports. Church-level reports belong to
      // the church reports adapter and must never be merged into this dataset.
      const reports = (leadership.cellReports || []).filter((report) => !isChurchServiceAttendanceReport(report));
      const scopedFn = typeof scopedNested === "function" ? scopedNested : (x) => x;
      return scopedFn(reports).map((r) => ({ ...r, report_type: r.report_type || "weekly_cell_meeting" }));
    },
    getStatuses() {
      const isPt = (typeof lang !== "undefined" ? lang : "pt") === "pt";
      return [
        { value: "Submetido", label: isPt ? "Submetido" : "Submitted" },
        { value: "Não Submetido", label: isPt ? "Não Submetido" : "Did not Submit" }
      ];
    },
    getPeriodOptions(labelFn) {
      const isPt = (typeof lang !== "undefined" ? lang : "pt") === "pt";
      return [
        ["last_week", isPt ? "Última semana" : "Last week"],
        ["last_2_weeks", isPt ? "Últimas 2 semanas" : "Last two weeks"],
        ["last_3_weeks", isPt ? "Últimas 3 semanas" : "Last 3 weeks"],
        ["last_4_weeks", isPt ? "Últimas 4 semanas" : "Last 4 weeks"],
        ["month", labelFn ? labelFn("financePeriodMonth") : (isPt ? "Este mês" : "This month")],
        ["last_month", labelFn ? labelFn("financePeriodLastMonth") : (isPt ? "Mês anterior" : "Last month")],
        ["last_2_months", isPt ? "Últimos 2 meses" : "Last 2 months"],
        ["last_3_months", isPt ? "Últimos 3 meses" : "Last 3 months"],
        ["year", labelFn ? labelFn("financePeriodYear") : (isPt ? "Este ano" : "This year")],
        ["all", labelFn ? labelFn("financePeriodAll") : (isPt ? "Todo o histórico" : "All history")],
        ["custom", labelFn ? labelFn("financePeriodCustom") : (isPt ? "Personalizado (Datas)" : "Custom (Dates)")]
      ];
    },
    filterRecords(list, filters, state, user) {
      const normFold = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
      const stNorm = normFold(filters.status);
      const isUnsubmitted = ["nao submetido", "not submitted", "did not submit", "unsubmitted", "pendente"].includes(stNorm) || filters.card_filter === "pending";
      const isSubmitted = ["submetido", "submitted"].includes(stNorm) || filters.card_filter === "submitted";

      let range = { from: "", to: "" };
      if (filters.period && typeof getFinancePeriodRange === "function") {
        range = getFinancePeriodRange(filters.period, filters.dateFrom, filters.dateTo);
      } else if (filters.dateFrom || filters.dateTo) {
        range = { from: filters.dateFrom || "1970-01-01", to: filters.dateTo || "2099-12-31" };
      }

      const getUnsubmittedList = () => {
        const rawLeadershipReports = (state?.cellLeadership?.cellReports || list).filter((report) => !isChurchServiceAttendanceReport(report));
        const unsubmittedFilters = {
          ...filters,
          date_from: range.from || filters.dateFrom || "",
          date_to: range.to || filters.dateTo || "",
          cell_group: filters.cellGroupId,
          cell: filters.cellId,
          church_id: filters.churchId
        };
        let unsubmitted = typeof getUnsubmittedCellReportRows === "function"
          ? getUnsubmittedCellReportRows(rawLeadershipReports, unsubmittedFilters)
          : [];
        if (filters.churchId) {
          unsubmitted = unsubmitted.filter((r) => String(r.church_id || "") === String(filters.churchId));
        }
        if (filters.cellGroupId) {
          unsubmitted = unsubmitted.filter((r) => String(r.cell_group_id || r.group_id || "") === String(filters.cellGroupId));
        }
        if (filters.cellId) {
          unsubmitted = unsubmitted.filter((r) => String(r.cell_id || "") === String(filters.cellId));
        }
        if (filters.search) {
          const q = String(filters.search).toLowerCase();
          unsubmitted = unsubmitted.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
        }
        return unsubmitted;
      };

      if (isUnsubmitted) {
        return getUnsubmittedList();
      }

      let submittedMatches = [...list];
      const getCellEventDate = (r) => {
        if (!r || r.is_unsubmitted_placeholder) return "";
        const meta = (r.metadata && typeof r.metadata === "object") ? r.metadata : {};
        return String(r.meeting_date || r.data_reuniao || r.data_do_culto || meta.meeting_date || meta.data_reuniao || meta.data_do_culto || r.data_inicio || r.data_fim || r.data || r.date || r.created_at || "").slice(0, 10);
      };
      if (range && range.from) {
        submittedMatches = submittedMatches.filter((r) => {
          const d = getCellEventDate(r);
          return d && d >= range.from && (!range.to || d <= range.to);
        });
      }
      if (filters.churchId) {
        submittedMatches = submittedMatches.filter((r) => String(r.church_id || "") === String(filters.churchId));
      }
      if (filters.cellGroupId) {
        submittedMatches = submittedMatches.filter((r) => String(r.cell_group_id || "") === String(filters.cellGroupId));
      }
      if (filters.cellId) {
        submittedMatches = submittedMatches.filter((r) => String(r.cell_id || "") === String(filters.cellId));
      }
      submittedMatches = submittedMatches.filter((r) => r.estado !== "Rascunho" && normFold(r.estado) !== "nao submetido");
      if (filters.search) {
        const q = String(filters.search).toLowerCase();
        submittedMatches = submittedMatches.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
      }

      if (isSubmitted) {
        submittedMatches.sort((a, b) => {
          const da = getCellEventDate(a);
          const db = getCellEventDate(b);
          if (db !== da) return db.localeCompare(da);
          return String(b?.created_at || "").localeCompare(String(a?.created_at || ""));
        });
        return submittedMatches;
      }

      // If status is "Todos" (all / empty), return BOTH submitted reports AND unsubmitted cells!
      const unsubmittedMatches = getUnsubmittedList();
      let combined = [...submittedMatches, ...unsubmittedMatches];
      combined.sort((a, b) => {
        const isAUnsub = Boolean(a.is_unsubmitted_placeholder || normFold(a.estado) === "nao submetido");
        const isBUnsub = Boolean(b.is_unsubmitted_placeholder || normFold(b.estado) === "nao submetido");
        if (isAUnsub !== isBUnsub) {
          return isAUnsub ? 1 : -1;
        }
        if (!isAUnsub) {
          const da = getCellEventDate(a);
          const db = getCellEventDate(b);
          if (db !== da) return db.localeCompare(da);
        }
        return String(a?.celula || a?.cell_name || "").localeCompare(String(b?.celula || b?.cell_name || ""));
      });
      return combined;
    },
    computeStats(list, state, user, filters = {}) {
      const normFold = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
      const submittedReports = list.filter((r) => !r.is_unsubmitted_placeholder && normFold(r.estado) !== "nao submetido" && r.estado !== "Rascunho");
      const unsubmittedReports = list.filter((r) => r.is_unsubmitted_placeholder || normFold(r.estado) === "nao submetido");
      return {
        total: submittedReports.length + unsubmittedReports.length,
        submitted: submittedReports.length,
        pending: unsubmittedReports.length,
        totalAtt: submittedReports.reduce((s, r) => s + Number(r.att ?? r.attendance_count ?? 0), 0),
        totalOffering: submittedReports.reduce((s, r) => s + Number(r.oferta ?? r.offering_amount ?? 0), 0),
        totalFt: submittedReports.reduce((s, r) => s + Number(r.ft || 0), 0),
        totalNc: submittedReports.reduce((s, r) => s + Number(r.nc || 0), 0)
      };
    },
    getSummaryCards(stats, L, money) {
      const isPt = (typeof lang !== "undefined" ? lang : "pt") === "pt";
      return [
        { icon: "bi-clipboard-check", label: L("submittedReports") || (isPt ? "Relatórios Submetidos" : "Submitted Reports"), value: stats.submitted, filter: { card_filter: "submitted", status: "Submetido" } },
        { icon: "bi-exclamation-circle", label: isPt ? "Células sem relatório" : "Cells without report", value: stats.pending, filter: { card_filter: "pending", status: "Não Submetido" } },
        { icon: "bi-people", label: L("totalAttendance") || (isPt ? "Total de Presenças" : "Total Attendance"), value: stats.totalAtt, filter: {} },
        { icon: "bi-cash-coin", label: isPt ? "Oferta Total" : "Total Offering", value: money(stats.totalOffering || 0), filter: {} },
        { icon: "bi-person-heart", label: L("totalFirstTime") || "Primeira Vez Total", value: stats.totalFt, filter: {} },
        { icon: "bi-stars", label: L("totalNewConverts") || "Novos Convertidos", value: stats.totalNc, filter: {} }
      ];
    },
    getCharts(list, stats, L) {
      const isPt = (typeof lang !== "undefined" ? lang : "pt") === "pt";
      const statusData = [
        [isPt ? "Submetido" : "Submitted", stats.submitted],
        [isPt ? "Não Submetido" : "Did not Submit", stats.pending]
      ].filter(([_, v]) => v > 0);
      const submittedOnly = list.filter((r) => !r.is_unsubmitted_placeholder).map((r) => {
        const meta = (r?.metadata && typeof r.metadata === "object") ? r.metadata : {};
        return {
          ...r,
          att: Number(r?.att ?? r?.attendance_count ?? 0),
          _dateKey: String(r?.meeting_date || r?.data_reuniao || r?.data_do_culto || meta.meeting_date || meta.data_reuniao || meta.data_do_culto || r?.data_inicio || r?.data_fim || r?.data || r?.date || r?.created_at || "").slice(0, 10) || "—"
        };
      });
      return [
        { type: "donut", title: L("reportsByStatus") || "Relatórios por Estado", data: statusData.length ? statusData : [[isPt ? "Submetido" : "Submitted", stats.submitted]], isCurrency: false },
        { type: "hbar", title: isPt ? "Presenças por Data" : "Attendance by Date", data: fw().groupSum(submittedOnly, "_dateKey", "att"), isCurrency: false },
        { type: "hbar", title: L("firstTimersByCell") || "Primeiros Visitantes por Célula", data: fw().groupSum(submittedOnly, "celula", "ft"), isCurrency: false },
        { type: "hbar", title: L("newConvertsByCell") || "Novos Convertidos por Célula", data: fw().groupSum(submittedOnly, "celula", "nc"), isCurrency: false }
      ];
    },
    printSummaryCards(stats, L) {
      const isPt = (typeof lang !== "undefined" ? lang : "pt") === "pt";
      return [
        [L("submittedReports") || (isPt ? "Relatórios Submetidos" : "Submitted Reports"), stats.submitted || 0],
        [isPt ? "Células sem relatório" : "Cells without report", stats.pending || 0],
        [L("totalAttendance") || (isPt ? "Total de Presenças" : "Total Attendance"), stats.totalAtt || 0],
        [isPt ? "Oferta Total" : "Total Offering", stats.totalOffering || 0],
        [L("totalFirstTime") || (isPt ? "Primeira Vez Total" : "First Timers"), stats.totalFt || 0],
        [L("totalNewConverts") || (isPt ? "Novos Convertidos" : "New Converts"), stats.totalNc || 0]
      ];
    },
    getTables(list, stats, L, opts) {
      const isPt = (typeof lang !== "undefined" ? lang : "pt") === "pt";
      const dateHeader = isPt ? "Data da Reunião / Evento" : "Meeting / Event Date";
      const evDate = (r) => {
        if (!r || r.is_unsubmitted_placeholder) return "";
        const meta = (r.metadata && typeof r.metadata === "object") ? r.metadata : {};
        return String(r.meeting_date || r.data_reuniao || r.data_do_culto || meta.meeting_date || meta.data_reuniao || meta.data_do_culto || r.data_inicio || r.data_fim || r.data || r.date || r.created_at || "").slice(0, 10);
      };
      const cellLeaderName = (r) => r?.leader_name || r?.nome_do_lider || r?.submetido_por || r?.leader || "—";
      return [{
        title: L("rptCellDetail"),
        headers: [L("cell"), isPt ? "Líder" : "Leader", dateHeader, isPt ? "Presenças" : "Attendance", "Online", "FT", "NC", isPt ? "Oferta (MTn)" : "Offering (MTn)"],
        rows: list.map((r) => {
          const online = cellReportOnlineCount(r);
          const ft = Number(r.ft ?? r.first_timers_count ?? 0);
          const nc = Number(r.nc ?? r.new_converts_count ?? 0);
          return [r.celula || r.cell_name || "—", cellLeaderName(r), evDate(r) || "—", Number(r.att ?? r.attendance_count ?? 0), online, ft, nc, Number(r.oferta ?? r.offering_amount ?? 0)];
        })
      }];
    },
    exportHeaders(L) {
      const isPt = (typeof lang !== "undefined" ? lang : "pt") === "pt";
      return [L("cell"), isPt ? "Líder" : "Leader", isPt ? "Data da Reunião / Evento" : "Meeting / Event Date", isPt ? "Presenças" : "Attendance", "Online", "FT", "NC", isPt ? "Oferta (MTn)" : "Offering (MTn)"];
    },
    exportRow(r) {
      if (!r || r.is_unsubmitted_placeholder) {
        return [r?.celula || r?.cell_name || "", r?.nome_do_lider || r?.leader_name || "", "", 0, 0, 0, 0, Number(r?.oferta ?? r?.offering_amount ?? 0)];
      }
      const meta = (r.metadata && typeof r.metadata === "object") ? r.metadata : {};
      const evDate = String(r.meeting_date || r.data_reuniao || r.data_do_culto || meta.meeting_date || meta.data_reuniao || meta.data_do_culto || r.data_inicio || r.data_fim || r.data || r.date || r.created_at || "").slice(0, 10);
      const online = cellReportOnlineCount(r);
      const ft = Number(r.ft ?? r.first_timers_count ?? 0);
      const nc = Number(r.nc ?? r.new_converts_count ?? 0);
      return [r.celula || r.cell_name || "", r.leader_name || r.nome_do_lider || r.submetido_por || r.leader || "", evDate || "", Number(r.att ?? r.attendance_count ?? 0), online, ft, nc, Number(r.oferta ?? r.offering_amount ?? 0)];
    }
  });

  /* ── Phase 3: FEVO ── */
  register({
    id: "fevo",
    accessModule: "fevo",
    titleKey: "rptFevoTitle",
    hintKey: "rptFevoHint",
    canView(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "fevo")?.can_view; },
    canExport(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "fevo")?.can_export; },
    getList(state, user) {
      const scopedFn = typeof scopedNested === "function" ? scopedNested : (x) => x;
      return scopedFn(state.fevo?.reports || []);
    },
    filterRecords(list, filters, state) {
      let out = fw().applyPeriodFilter(list, filters, "meeting_date");
      out = fw().applyCommonFilters(out, filters, { status: "status" });
      if (filters.card_filter === "no_report") {
        const scopedFn = typeof scopedNested === "function" ? scopedNested : (x) => x;
        return scopedFn(state?.fevo?.noReports || []);
      }
      return out;
    },
    computeStats(list, state) {
      const noReports = (state?.fevo?.noReports || []).length;
      return {
        total: list.length,
        soulsContacted: list.reduce((s, r) => s + Number(r.souls_contacted || 0), 0),
        soulsEvangelized: list.reduce((s, r) => s + Number(r.souls_evangelized || 0), 0),
        newConverts: list.reduce((s, r) => s + Number(r.new_converts || 0), 0),
        noReports
      };
    },
    getSummaryCards(stats, L) {
      return [
        { icon: "bi-clipboard-data", label: L("fevoReports"), value: stats.total, filter: {} },
        { icon: "bi-telephone", label: L("soulsContacted"), value: stats.soulsContacted, filter: {} },
        { icon: "bi-megaphone", label: L("soulsEvangelized"), value: stats.soulsEvangelized, filter: {} },
        { icon: "bi-stars", label: L("newConverts"), value: stats.newConverts, filter: {} },
        { icon: "bi-exclamation-circle", label: L("fevoNoReports"), value: stats.noReports, filter: { card_filter: "no_report" } }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "bar", title: L("soulsContacted"), data: fw().groupSum(list, "team", "souls_contacted") },
        { type: "donut", title: L("fevoActivities"), data: fw().groupCount(list, "activity_type") },
        { type: "hbar", title: L("rptFevoByGroup"), data: fw().groupCount(list, "group_name") }
      ];
    },
    getTables(list, stats, L) {
      return [{
        title: L("rptFevoDetail"),
        headers: [L("week"), L("team"), L("group"), L("soulsContacted"), L("newConverts"), L("status")],
        rows: list.map((r) => [r.semana_inicio || r.week, r.team, r.group_name, r.souls_contacted, r.new_converts, r.status])
      }];
    },
    exportHeaders(L) { return [L("team"), L("group"), L("soulsContacted"), L("newConverts")]; },
    exportRow(r) { return [r.team, r.group_name, r.souls_contacted, r.new_converts]; }
  });

  /* ── Phase 3: Venue / Inventory ── */
  register({
    id: "venue",
    accessModule: "venueInventory",
    titleKey: "rptVenueTitle",
    hintKey: "rptVenueHint",
    canView(user) { return window.CEAccessControl?.canViewVenueModule?.(user) ?? window.CEAccessControl?.resolveModuleAccess?.(user, "venueInventory")?.can_view; },
    canExport(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "venueInventory")?.can_export; },
    getList(state, user) {
      const venue = state.venueInventory || {};
      const scopedFn = typeof scopedVenueDepartment === "function"
        ? (items) => scopedVenueDepartment(items, "departamento_responsavel")
        : (items) => items;
      return scopedFn(venue.inventory || []);
    },
    filterRecords(list, filters) {
      let out = fw().applyCommonFilters(list, filters, { status: "estado" });
      if (filters.card_filter === "damaged") out = out.filter((i) => ["Mau", "Em Reparação"].includes(i.estado));
      if (filters.card_filter === "good") out = out.filter((i) => i.estado === "Bom");
      return out;
    },
    computeStats(list, state) {
      const maintenance = state.venueInventory?.maintenance || [];
      return {
        total: list.length,
        good: list.filter((i) => i.estado === "Bom").length,
        damaged: list.filter((i) => ["Mau", "Em Reparação"].includes(i.estado)).length,
        totalValue: list.reduce((s, i) => s + Number(i.valor_total || 0), 0),
        repairs: maintenance.length
      };
    },
    getSummaryCards(stats, L, money) {
      return [
        { icon: "bi-box-seam", label: L("totalItems"), value: stats.total, filter: {} },
        { icon: "bi-check-circle", label: L("goodEquipment"), value: stats.good, filter: { card_filter: "good" } },
        { icon: "bi-exclamation-triangle", label: L("damagedEquipment"), value: stats.damaged, filter: { card_filter: "damaged" } },
        { icon: "bi-cash-coin", label: L("rptInventoryValue"), value: money(stats.totalValue), filter: {} }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "donut", title: L("itemsByCategory"), data: fw().groupCount(list, "categoria") },
        { type: "donut", title: L("itemsByStatus"), data: fw().groupCount(list, "estado") },
        { type: "hbar", title: L("equipmentByDepartment"), data: fw().groupSum(list, "departamento_responsavel", "valor_total") }
      ];
    },
    getTables(list, stats, L, opts) {
      const money = opts.moneyFn || ((v) => v);
      return [{
        title: L("rptVenueDetail"),
        headers: [L("itemName"), L("category"), L("quantity"), L("location"), L("totalValue"), L("status")],
        rows: list.map((i) => [i.nome_do_item, i.categoria, i.quantidade, i.localizacao, money(i.valor_total), i.estado])
      }];
    },
    exportHeaders(L) { return [L("itemName"), L("category"), L("totalValue"), L("status")]; },
    exportRow(i) { return [i.nome_do_item, i.categoria, i.valor_total, i.estado]; }
  });

  /* ── Phase 3: Sacraments ── */
  register({
    id: "sacraments",
    accessModule: "sacraments",
    titleKey: "rptSacramentsTitle",
    hintKey: "rptSacramentsHint",
    canView(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "sacraments")?.can_view; },
    canExport(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "reports")?.can_export; },
    getList(state) {
      const sac = state.sacraments || {};
      const baptisms = (sac.baptisms || []).map((r) => ({ ...r, sacrament_type: "Baptism", type_label: "Batismo" }));
      const marriages = (sac.marriages || []).map((r) => ({ ...r, sacrament_type: "Marriage", type_label: "Casamento" }));
      const babies = (sac.babies || []).map((r) => ({ ...r, sacrament_type: "Baby", type_label: "Apresentação" }));
      return [...baptisms, ...marriages, ...babies];
    },
    filterRecords(list, filters) {
      let out = fw().applyPeriodFilter(list, filters, "data");
      if (filters.card_filter === "baptism") out = out.filter((r) => r.sacrament_type === "Baptism");
      if (filters.card_filter === "marriage") out = out.filter((r) => r.sacrament_type === "Marriage");
      if (filters.card_filter === "baby") out = out.filter((r) => r.sacrament_type === "Baby");
      return out;
    },
    computeStats(list) {
      return {
        total: list.length,
        baptisms: list.filter((r) => r.sacrament_type === "Baptism").length,
        marriages: list.filter((r) => r.sacrament_type === "Marriage").length,
        babies: list.filter((r) => r.sacrament_type === "Baby").length,
        completed: list.filter((r) => /Concluído|Completed|Realizado/i.test(r.estado || "")).length
      };
    },
    getSummaryCards(stats, L) {
      return [
        { icon: "bi-droplet", label: L("baptismTab"), value: stats.baptisms, filter: { card_filter: "baptism" } },
        { icon: "bi-heart", label: L("marriageTab"), value: stats.marriages, filter: { card_filter: "marriage" } },
        { icon: "bi-emoji-smile", label: L("babyTab"), value: stats.babies, filter: { card_filter: "baby" } },
        { icon: "bi-check-circle", label: L("rptCompleted"), value: stats.completed, filter: {} }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "donut", title: L("sacramentsSummary"), data: [[L("baptismTab"), stats.baptisms], [L("marriageTab"), stats.marriages], [L("babyTab"), stats.babies]] },
        { type: "hbar", title: L("rptSacramentsByChurch"), data: fw().groupCount(list, "igreja") }
      ];
    },
    getTables(list, stats, L) {
      return [{
        title: L("rptSacramentsDetail"),
        headers: [L("type"), L("name"), L("church"), L("date"), L("status")],
        rows: list.map((r) => [r.type_label, r.nome || r.nome_do_bebe || r.noivos || "-", r.igreja, r.data || "-", r.estado || "-"])
      }];
    },
    exportHeaders(L) { return [L("type"), L("name"), L("church"), L("date")]; },
    exportRow(r) { return [r.type_label, r.nome || r.noivos, r.igreja, r.data]; }
  });

  /* ── Phase 3: Prison Ministry ── */
  register({
    id: "prison",
    accessModule: "prisonMinistry",
    titleKey: "rptPrisonTitle",
    hintKey: "rptPrisonHint",
    canView(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "prisonMinistry")?.can_view; },
    canExport(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "reports")?.can_export; },
    getList(state) {
      const pm = state.prisonMinistry || {};
      return (pm.services || []).map((s) => ({
        ...s,
        record_type: "service",
        prisao_label: typeof prisonName === "function" ? prisonName(s.prisao) : s.prisao
      }));
    },
    filterRecords(list, filters) {
      let out = fw().applyPeriodFilter(list, filters, "data");
      out = fw().applyCommonFilters(out, filters, { status: "estado" });
      return out;
    },
    computeStats(list, state) {
      const pm = state.prisonMinistry || {};
      return {
        total: list.length,
        prisons: (pm.prisons || []).length,
        foundationStudents: (pm.foundationStudents || []).length,
        inmatesReached: list.reduce((s, r) => s + Number(r.numero_de_internos_presentes || 0), 0),
        completed: list.filter((r) => /Realizado|Relatório Submetido/i.test(r.estado || "")).length
      };
    },
    getSummaryCards(stats, L) {
      return [
        { icon: "bi-building", label: L("prisons"), value: stats.prisons, filter: {} },
        { icon: "bi-calendar-event", label: L("prisonServices"), value: stats.total, filter: {} },
        { icon: "bi-people", label: L("rptInmatesReached"), value: stats.inmatesReached, filter: {} },
        { icon: "bi-mortarboard", label: L("foundationSchool"), value: stats.foundationStudents, filter: {} }
      ];
    },
    getCharts(list, stats, L) {
      return [
        { type: "donut", title: L("rptPrisonServices"), data: fw().groupCount(list, "estado") },
        { type: "hbar", title: L("rptPrisonByLocation"), data: fw().groupCount(list, "prisao") }
      ];
    },
    getTables(list, stats, L) {
      return [{
        title: L("rptPrisonDetail"),
        headers: [L("date"), L("prison"), L("service"), L("attendance"), L("status")],
        rows: list.map((r) => [r.data, r.prisao_label || r.prisao, r.tema_ou_mensagem || "-", r.numero_de_internos_presentes, r.estado])
      }];
    },
    exportHeaders(L) { return [L("date"), L("prison"), L("attendance"), L("status")]; },
    exportRow(r) { return [r.data, r.prisao_label || r.prisao, r.numero_de_internos_presentes, r.estado]; }
  });

  /* ── Phase 3: Ministry Materials ── */
  register({
    id: "materials",
    accessModule: "ministryMaterials",
    titleKey: "rptMaterialsTitle",
    hintKey: "rptMaterialsHint",
    canView(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "ministryMaterials")?.can_view; },
    canExport(user) { return window.CEAccessControl?.resolveModuleAccess?.(user, "reports")?.can_export; },
    getList(state) {
      const mm = state.ministryMaterials || {};
      return (mm.sales || []).map((s) => ({ ...s, record_type: "sale" }));
    },
    filterRecords(list, filters, state) {
      if (filters.card_filter === "low_stock") {
        const catalogue = state?.ministryMaterials?.catalogue || [];
        return catalogue.filter((i) => Number(i.stock_actual || 0) <= Number(i.stock_minimo || 0))
          .map((i) => ({ titulo_do_material: i.titulo_do_material, stock_actual: i.stock_actual, stock_minimo: i.stock_minimo, estado: i.estado }));
      }
      return fw().applyPeriodFilter(list, filters, "data");
    },
    computeStats(list, state) {
      const catalogue = state?.ministryMaterials?.catalogue || [];
      const distributions = state?.ministryMaterials?.distributions || [];
      return {
        total: list.length,
        salesValue: list.reduce((s, r) => s + Number(r.valor || 0), 0),
        qtySold: list.reduce((s, r) => s + Number(r.quantidade || 0), 0),
        lowStock: catalogue.filter((i) => Number(i.stock_actual || 0) <= Number(i.stock_minimo || 0)).length,
        pendingDist: distributions.filter((d) => ["Solicitado", "Aprovado"].includes(d.estado)).length
      };
    },
    getSummaryCards(stats, L, money) {
      return [
        { icon: "bi-cash-stack", label: L("soldThisMonth"), value: money(stats.salesValue), filter: {} },
        { icon: "bi-bag-check", label: L("quantitySold"), value: stats.qtySold, filter: {} },
        { icon: "bi-exclamation-triangle", label: L("lowStockMaterials"), value: stats.lowStock, filter: { card_filter: "low_stock" } },
        { icon: "bi-truck", label: L("pendingDistributions"), value: stats.pendingDist, filter: {} }
      ];
    },
    getCharts(list, stats, L, opts) {
      const catalogue = opts.state?.ministryMaterials?.catalogue || [];
      return [
        { type: "bar", title: L("sales"), data: fw().groupSum(list, "titulo_do_material", "valor") },
        { type: "hbar", title: L("catalogue"), data: catalogue.slice(0, 10).map((i) => [i.titulo_do_material, i.stock_actual]) }
      ];
    },
    getTables(list, stats, L, opts) {
      const money = opts.moneyFn || ((v) => v);
      return [{
        title: L("rptMaterialsDetail"),
        headers: [L("date"), L("buyer"), L("materialTitle"), L("quantitySold"), L("amount"), L("status")],
        rows: list.map((r) => [r.data, r.comprador, r.titulo_do_material, r.quantidade, money(r.valor), r.estado])
      }];
    },
    exportHeaders(L) { return [L("date"), L("materialTitle"), L("quantitySold"), L("amount")]; },
    exportRow(r) { return [r.data, r.titulo_do_material, r.quantidade, r.valor]; }
  });

  window.CEDomainReports = { register };
})();
