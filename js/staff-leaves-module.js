/**
 * CE Mozambique Operations — Módulo de Gestão de Licenças de Staff
 * Funcionalidade sob o módulo de Requisições com deliberação do Pastor Kene.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "ce-data-layer:staff_leaves";

  const LEAVE_TYPES = [
    "Licença de Maternidade",
    "Licença de Paternidade",
    "Ausência Temporária / Férias",
    "Doença / Médica",
    "Luto / Nojo",
    "Casamento",
    "Estudos / Exames",
    "Sem Vencimento",
    "Outro"
  ];

  const LEAVE_STATUSES = {
    SUBMITTED: "Submetido",
    APPROVED: "Aprovado",
    REJECTED: "Rejeitado",
    CANCELLED: "Cancelado",
    COMPLETED: "Concluído"
  };

  const PASTORAL_DECISION_ROLES = new Set(["Main Pastor", "Super Admin", "Group Pastor"]);
  const PASTOR_KENE_ID = "c2979caf-5f56-4c41-a273-01b829379caa";
  const PASTOR_KENE_EMAIL = "pr@embaixadadecristo.org";

  function isPtLang() {
    return (typeof window !== "undefined" ? window.lang : "pt") === "pt";
  }

  const LEAVE_TYPE_EN_MAP = {
    "Licença de Maternidade": "Maternity Leave",
    "Licença de Paternidade": "Paternity Leave",
    "Ausência Temporária / Férias": "Temporary Absence / Annual Leave",
    "Doença / Médica": "Medical / Sick Leave",
    "Luto / Nojo": "Bereavement Leave",
    "Casamento": "Marriage Leave",
    "Estudos / Exames": "Study / Exam Leave",
    "Sem Vencimento": "Unpaid Leave",
    "Outro": "Other"
  };

  const DEPARTMENT_EN_MAP = {
    "Ministério de Células": "Cell Ministry",
    "ALEC & Ensino": "ALEC & Teaching",
    "Operações & Instalações": "Operations & Facilities",
    "Operações": "Operations"
  };

  const STAFF_ROLE_EN_MAP = {
    "Líder de Operações": "Operations Leader",
    "Gestor ALEC": "ALEC Manager",
    "Coordenador de F.E.V.O": "F.E.V.O Coordinator"
  };

  function translateLeaveType(type) {
    if (!type) return isPtLang() ? "Outro" : "Other";
    if (isPtLang()) return type;
    return LEAVE_TYPE_EN_MAP[type] || type;
  }

  function translateDepartment(dept) {
    if (!dept) return "";
    if (isPtLang()) return dept;
    return DEPARTMENT_EN_MAP[dept] || dept;
  }

  function translateStaffRole(role) {
    if (!role) return "";
    if (isPtLang()) return role;
    return STAFF_ROLE_EN_MAP[role] || role;
  }

  function formatLeaveDate(dateVal) {
    if (!dateVal) return "-";
    return new Date(dateVal).toLocaleDateString(isPtLang() ? "pt-PT" : "en-GB");
  }

  const LEAVE_FREETEXT_EN_MAP = {
    "Necessidade de ausência temporária de 4 dias para conferência e retiro familiar.": "Need for temporary 4-day absence for conference and family retreat.",
    "Licença de Maternidade conforme política institucional para nascimento do filho.": "Maternity leave in accordance with institutional policy for the birth of a child.",
    "Período regulamentar de descanso anual para renovação física e espiritual.": "Regular annual rest period for physical and spiritual renewal.",
    "Aprovado com a bênção do Senhor para a família e bebé.": "Approved with the Lord's blessing for the family and baby.",
    "Aprovado. Tenha um excelente descanso.": "Approved. Have an excellent rest."
  };

  function translateLeaveFreeText(text) {
    if (!text) return "";
    const raw = String(text).trim();
    if (isPtLang()) return raw;
    if (LEAVE_FREETEXT_EN_MAP[raw]) return LEAVE_FREETEXT_EN_MAP[raw];
    // Lightweight pattern fallback for common Portuguese leave phrases
    return raw
      .replace(/Necessidade de ausência temporária de (\d+) dias? para /gi, "Need for temporary $1-day absence for ")
      .replace(/Licença de Maternidade conforme política institucional/gi, "Maternity leave per institutional policy")
      .replace(/Período regulamentar de descanso anual/gi, "Regular annual rest period")
      .replace(/Aprovado com a bênção do Senhor/gi, "Approved with the Lord's blessing")
      .replace(/\bconferência e retiro familiar\b/gi, "conference and family retreat")
      .replace(/\bpara renovação física e espiritual\b/gi, "for physical and spiritual renewal")
      .replace(/\bpara nascimento do filho\b/gi, "for the birth of a child")
      .replace(/\bpara a família e bebé\b/gi, "for the family and baby")
      .replace(/\bmotivos de saúde\b/gi, "health reasons")
      .replace(/\bconsulta médica\b/gi, "medical appointment")
      .replace(/\bviagem familiar\b/gi, "family travel")
      .replace(/\bTenha um excelente descanso\b/gi, "Have an excellent rest");
  }

  // In-memory leaves state
  let leavesState = {
    list: [],
    loadedFromSupabase: false,
    loadingPromise: null,
    view: "cards", // 'cards' | 'table'
    scopeTab: null, // 'mine' | 'team'
    searchQuery: "",
    typeFilter: "",
    statusFilter: "",
    tickerInterval: null
  };

  /**
   * Verifica se o utilizador é considerado Staff ou Liderança Pastoral
   */
  function isStaffUser(user) {
    if (!user) return false;
    const assignedRoleId = String(user.role_id || "").toLowerCase();
    const isCellGroupFollowupDirector = assignedRoleId === "fe947228-39a1-4d1a-a483-750070fb3c26" ||
      Boolean(window.isCellGroupFollowupDirectorUser?.(user)) ||
      /cell group follow.?up director|director(?:a)? de seguimento do grupo/i.test(String(user.role || user.role_name || ""));
    if (isCellGroupFollowupDirector) return false;
    const role = String(user.role || "").trim();
    const roleLower = role.toLowerCase();
    if (
      ["Super Admin", "Main Pastor", "Group Pastor", "Church Pastor", "HR Manager", "Department Head", "Staff Member", "National Admin", "Church Admin", "Attendance & Time Manager", "Attendance Officer", "Finance Manager", "Finance Officer", "ALEC Manager", "Requisitions Manager", "Media Manager", "Pastoral Care Rector", "Foundation Teacher"].includes(role) ||
      roleLower.includes("pastor") ||
      roleLower.includes("staff") ||
      roleLower.includes("manager") ||
      roleLower.includes("officer") ||
      roleLower.includes("coordinator") ||
      roleLower.includes("head") ||
      roleLower.includes("admin")
    ) {
      return true;
    }
    if (user.staff_id) return true;
    const deptPerms = Array.isArray(user.department_permissions) ? user.department_permissions : [];
    if (deptPerms.some((p) => {
      const k = String(p || "").trim().toLowerCase();
      return Boolean(k) && !["cellportal", "cell_portal", "cellreports", "cell_reports"].includes(k);
    })) return true;
    if (window.CEAccessControl?.isStaffOrDepartmentUser?.(user)) return true;

    const normalizeStaffPersonName = (val) => String(val || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/^\s*(irm[aã]o|irm[aã]|sis\.?|sister|bro\.?|brother|di[aá]cono|diaconisa|deacon|pastor|pastora|pr\.?|sr\.?|sra\.?|rev\.?)\s+/i, "")
      .trim().toLowerCase().replace(/\s+/g, " ");

    const email = String(user.email || "").toLowerCase().trim();
    const rawName = String(user.name || user.full_name || "").toLowerCase().trim();
    const normName = normalizeStaffPersonName(rawName);
    const nameTokens = normName.split(" ").filter((t) => t.length >= 3);

    // Verificar se existe registo na lista de staff da plataforma
    const staffList = Array.isArray(window.state?.staffProfiles) ? window.state.staffProfiles : [];
    const inStaffProfiles = staffList.some((s) => {
      if (!s) return false;
      if (s.user_id && s.user_id === user.id) return true;
      if (email && String(s.email || "").toLowerCase().trim() === email) return true;
      const sNorm = normalizeStaffPersonName(s.full_name || s.name);
      if (normName && sNorm && (sNorm === normName || (nameTokens.length >= 2 && nameTokens.every((t) => sNorm.includes(t))))) return true;
      return false;
    });
    if (inStaffProfiles) return true;

    // Verificar se consta nos registos de Assiduidade & Ponto (biometria)
    try {
      const bioRaw = localStorage.getItem("ce-data-layer:biometric-attendance");
      const bioRecords = bioRaw ? JSON.parse(bioRaw) : [];
      if (Array.isArray(bioRecords) && bioRecords.length && normName) {
        const genericLabels = new Set(["staff", "service", "protocols", "pk", "admin", "guest"]);
        return bioRecords.some((r) => {
          const bNorm = normalizeStaffPersonName(r?.employee_name || r?.name || r?.full_name);
          if (!bNorm || bNorm.length < 4 || genericLabels.has(bNorm)) return false;
          if (bNorm === normName) return true;
          const bTokens = bNorm.split(" ").filter((t) => t.length >= 3);
          return bTokens.length >= 2 && bTokens.every((t) => normName.includes(t));
        });
      }
    } catch (_) {}
    return false;
  }

  /**
   * Verifica se o utilizador tem poderes de deliberação pastoral (Pastor Kene ou Super Admin)
   */
  function canDecideLeave(user) {
    if (!user) return false;
    if (PASTORAL_DECISION_ROLES.has(user.role)) return true;
    if (user.id === PASTOR_KENE_ID) return true;
    const email = String(user.email || "").toLowerCase().trim();
    if (email === PASTOR_KENE_EMAIL || email === "pastor.kene@embaixadadecristo.org") return true;
    return false;
  }

  /**
   * Resolução da lista de colaboradores para preenchimento de formulário
   */
  function getStaffMembersList() {
    const list = Array.isArray(window.state?.staffProfiles) ? window.state.staffProfiles : [];
    if (list.length) return list;
    return [
      { id: "staff-eduarda", full_name: "Eduarda Paula Manganhela", role_name: "Cell Ministry Head", department_name: "Ministério de Células", phone: "+258849246778", email: "eduardapaula.jm@gmail.com" },
      { id: "staff-angelica", full_name: "Irmã Angélica Amilcar Macuacua", role_name: "ALEC Manager", department_name: "ALEC & Ensino", phone: "+258855621609", email: "alec@embaixadadecristo.org" },
      { id: "staff-kassandra", full_name: "Kassandra Lindiwe Mutaca", role_name: "F.E.V.O Coordinator", department_name: "F.E.V.O", phone: "+258867334982", email: "fevo@embaixadadecristo.org" },
      { id: "staff-gilberto", full_name: "Irmão Gilberto Baúle", role_name: "Líder de Operações", department_name: "Operações & Instalações", phone: "+258 84 207 6940", email: "gilbertobaule.mz@gmail.com" }
    ];
  }

  /**
   * Calcula a contagem regressiva em tempo real de dias, horas e minutos
   */
  function computeCountdown(leave) {
    if (!leave) return { state: "unknown", label: "-", progressPct: 0, badgeClass: "badge bg-secondary" };
    const isPt = isPtLang();
    const now = new Date();
    const start = new Date(leave.start_date);
    const end = new Date(leave.end_date);
    const status = leave.status || LEAVE_STATUSES.SUBMITTED;

    if (status === LEAVE_STATUSES.SUBMITTED) {
      return {
        state: "pending",
        label: isPt ? "Aguardando Parecer do Pastor Kene" : "Awaiting Pastor Kene's Review",
        shortLabel: isPt ? "Pendente" : "Pending",
        progressPct: 0,
        badgeClass: "badge rounded-pill bg-warning-subtle text-warning border border-warning border-opacity-25",
        icon: "bi-hourglass-split"
      };
    }
    if (status === LEAVE_STATUSES.REJECTED) {
      return {
        state: "rejected",
        label: isPt ? "Não Aprovado" : "Not Approved",
        shortLabel: isPt ? "Rejeitado" : "Rejected",
        progressPct: 0,
        badgeClass: "badge rounded-pill bg-danger-subtle text-danger border border-danger border-opacity-25",
        icon: "bi-x-circle"
      };
    }
    if (status === LEAVE_STATUSES.CANCELLED) {
      return {
        state: "cancelled",
        label: isPt ? "Cancelado pelo Staff" : "Cancelled by Staff",
        shortLabel: isPt ? "Cancelado" : "Cancelled",
        progressPct: 0,
        badgeClass: "badge rounded-pill bg-secondary-subtle text-secondary border border-secondary border-opacity-25",
        icon: "bi-slash-circle"
      };
    }

    // Licença aprovada: analisar temporalidade
    if (now < start) {
      const diffMs = start.getTime() - now.getTime();
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
      const secPad = String(seconds).padStart(2, "0");
      const timeStr = `${days}d ${hours}h ${minutes}m ${secPad}s`;
      return {
        state: "upcoming",
        days,
        hours,
        minutes,
        seconds,
        label: isPt ? `Inicia em ${timeStr}` : `Starts in ${timeStr}`,
        shortLabel: isPt ? `Inicia em ${timeStr}` : `Starts in ${timeStr}`,
        progressPct: 0,
        badgeClass: "badge rounded-pill bg-info-subtle text-info border border-info border-opacity-25",
        icon: "bi-calendar-event"
      };
    }

    if (now >= start && now <= end) {
      const totalMs = end.getTime() - start.getTime() || 1;
      const elapsedMs = now.getTime() - start.getTime();
      const remainingMs = end.getTime() - now.getTime();
      const progressPct = Math.min(100, Math.max(0, Math.round((elapsedMs / totalMs) * 100)));

      const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((remainingMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((remainingMs % (1000 * 60)) / 1000);
      const secPad = String(seconds).padStart(2, "0");
      const timeStr = `${days}d ${hours}h ${minutes}m ${secPad}s`;

      return {
        state: "active",
        days,
        hours,
        minutes,
        seconds,
        label: isPt ? `Restam ${timeStr}` : `${timeStr} remaining`,
        shortLabel: isPt ? `Activa: ${timeStr}` : `Active: ${timeStr}`,
        progressPct,
        badgeClass: "badge rounded-pill bg-success-subtle text-success border border-success border-opacity-25",
        icon: "bi-activity"
      };
    }

    // Expirou
    return {
      state: "completed",
      days: 0,
      hours: 0,
      minutes: 0,
      label: isPt ? "Licença Concluída / Retornado" : "Leave Completed / Returned",
      shortLabel: isPt ? "Concluída" : "Completed",
      progressPct: 100,
      badgeClass: "badge rounded-pill bg-secondary-subtle text-body border border-secondary border-opacity-25",
      icon: "bi-check2-all"
    };
  }

  /**
   * Carrega as licenças do PostgreSQL via Supabase ou LocalStorage
   */
  function getSupabaseClientSafe() {
    return (
      window.supabaseClient ||
      (typeof window.CESupabase?.getSupabaseClient === "function" && window.CESupabase.getSupabaseClient()) ||
      window.CESupabase?.client ||
      null
    );
  }

  async function loadLeaves() {
    if (leavesState.loadingPromise) return leavesState.loadingPromise;
    leavesState.loadingPromise = (async () => {
      try {
        const sb = getSupabaseClientSafe();
        if (sb) {
          const { data, error } = await sb
            .from("staff_leaves")
            .select("*")
            .order("created_at", { ascending: false });
          if (!error && Array.isArray(data)) {
            leavesState.loadedFromSupabase = true;
            // Merge any local-only unsynced items with Supabase rows
            const localData = loadLeavesFromLocalStorage();
            const remoteIds = new Set(data.map((d) => String(d.id || d.leave_number)));
            const localOnly = localData.filter((l) => l && !remoteIds.has(String(l.id || l.leave_number)));
            leavesState.list = [...localOnly, ...data];
            saveLeavesToLocalStorage(leavesState.list);
            refreshMountedLeaveViews();
            return leavesState.list;
          }
          if (error) console.warn("[StaffLeaves] Supabase select error:", error.message || error);
        }
      } catch (e) {
        console.warn("[StaffLeaves] Supabase fetch error, fallback local:", e);
      }

      const localData = loadLeavesFromLocalStorage();
      leavesState.list = localData;
      return localData;
    })();
    try {
      return await leavesState.loadingPromise;
    } finally {
      leavesState.loadingPromise = null;
    }
  }

  let lastPastorScopeOpts = null;

  function isGroupOversightUserForLeaves(user) {
    const u = user || window.activeUser || {};
    const role = String(u.role || u.role_name || "");
    return Boolean(
      ["Super Admin", "Main Pastor", "Group Pastor"].includes(role) ||
      (u.can_view_all_churches && ["National Admin"].includes(role))
    );
  }

  function resolveScopeChurchForLeaves(user, opts = null) {
    const u = user || window.activeUser || {};
    const isGroupOversight = opts && typeof opts.isGroupOversight === "boolean"
      ? opts.isGroupOversight
      : isGroupOversightUserForLeaves(u);

    if (opts && opts.selectedChurch) return opts.selectedChurch;

    const rawChurches = Array.isArray(window.state?.churches) ? window.state.churches : [];
    const portalChurchId = String(window.pastorPortalPageState?.churchId || "").trim();

    if (isGroupOversight) {
      if (portalChurchId && portalChurchId !== "all") {
        return rawChurches.find((c) => String(c.id || c.church_id) === portalChurchId) || { id: portalChurchId, church_name: "" };
      }
      return null; // All churches
    }

    // Local Church Pastor or branch-scoped user: strictly lock to their church branch
    const userChurchId = String(u.church_id || u.churchId || "").trim();
    const userNameLower = normalizeLeavePersonText(u.name || u.full_name || "");
    const matchedChurch = rawChurches.find((c) =>
      (userChurchId && (String(c.id || c.church_id) === userChurchId || (typeof window.CANONICAL_CHURCH_MAP !== "undefined" && window.CANONICAL_CHURCH_MAP[c.id] === window.CANONICAL_CHURCH_MAP[userChurchId]))) ||
      (c.pastor_in_charge && userNameLower && (
        normalizeLeavePersonText(c.pastor_in_charge).includes(userNameLower) ||
        userNameLower.includes(normalizeLeavePersonText(c.pastor_in_charge))
      ))
    );
    if (matchedChurch) return matchedChurch;
    if (userChurchId) return { id: userChurchId, church_name: u.church_name || u.igreja || "" };
    return null;
  }

  function filterLeavesByChurchScope(list, user, opts = null) {
    const arr = Array.isArray(list) ? list : [];
    const scopeChurch = resolveScopeChurchForLeaves(user, opts);
    if (!scopeChurch) return arr;

    const staffList = Array.isArray(window.state?.staff) ? window.state.staff : [];
    const usersList = Array.isArray(window.state?.users) ? window.state.users : [];
    const membersList = Array.isArray(window.state?.members) ? window.state.members : [];
    const matchFn = typeof window.pastorPortalRecordMatchesChurch === "function"
      ? window.pastorPortalRecordMatchesChurch
      : null;

    const scopeId = String(scopeChurch.id || scopeChurch.church_id || "").trim();
    const canonMap = window.CANONICAL_CHURCH_MAP || {};
    const canonScopeId = canonMap[scopeId] || scopeId;
    const scopeName = normalizeLeavePersonText(scopeChurch.church_name || scopeChurch.public_name || scopeChurch.name || "");

    const matchesChurch = (rec) => {
      if (!rec) return false;
      if (matchFn) return matchFn(rec, scopeChurch);
      const rId = String(rec.church_id || rec.igreja_id || "").trim();
      const canonRId = canonMap[rId] || rId;
      if (canonRId && canonScopeId) return canonRId === canonScopeId;
      const rName = normalizeLeavePersonText(rec.church_name || rec.church || rec.igreja || "");
      return Boolean(rName && scopeName && rName === scopeName);
    };

    return arr.filter((leave) => {
      if (!leave) return false;
      // 1. Direct church fields on leave record
      if (leave.church_id || leave.igreja_id || leave.church_name || leave.igreja) {
        return matchesChurch(leave);
      }
      // 2. Resolve staff/user record for this leave
      const matchedPerson =
        staffList.find((p) => doesLeaveMatchUserOrRecord(leave, p)) ||
        usersList.find((p) => doesLeaveMatchUserOrRecord(leave, p)) ||
        membersList.find((p) => doesLeaveMatchUserOrRecord(leave, p));
      if (matchedPerson) {
        return matchesChurch(matchedPerson);
      }
      // 3. No church info anywhere: only match HQ if scopeChurch is HQ, otherwise exclude for local branches
      return canonScopeId === "a1111111-1111-4111-8111-111111111101";
    });
  }

  function refreshMountedLeaveViews() {
    const pastorMount = document.getElementById("pastorLeavesSummaryMount");
    if (pastorMount && pastorMount.parentElement) {
      const html = renderPastorLeavesSummaryCard(window.activeUser, lastPastorScopeOpts);
      pastorMount.outerHTML = html;
    }
    const leavesContainer = document.getElementById("staffLeavesContainer");
    if (leavesContainer && leavesContainer.parentElement) {
      renderLeavesTab(leavesContainer.parentElement, window.activeUser);
    }
  }

  function ensureLeavesSynced() {
    const sb = getSupabaseClientSafe();
    if (sb && !leavesState.loadedFromSupabase && !leavesState.loadingPromise) {
      void loadLeaves();
    }
  }

  function loadLeavesFromLocalStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function saveLeavesToLocalStorage(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  /**
   * Calcula estatísticas consolidadas para o Pastor Kene
   */
  function computeLeaveStats(leaves = leavesState.list) {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const total = leaves.length;
    const pending = leaves.filter((l) => l.status === LEAVE_STATUSES.SUBMITTED).length;
    const activeNow = leaves.filter((l) => {
      if (l.status !== LEAVE_STATUSES.APPROVED) return false;
      const start = new Date(l.start_date);
      const end = new Date(l.end_date);
      return now >= start && now <= end;
    });

    const approvedMonth = leaves.filter((l) => {
      if (l.status !== LEAVE_STATUSES.APPROVED) return false;
      const decided = l.decided_at || l.created_at || "";
      return decided.startsWith(currentMonth);
    }).length;

    const totalDays = leaves
      .filter((l) => l.status === LEAVE_STATUSES.APPROVED)
      .reduce((sum, l) => sum + Number(l.total_days || 0), 0);

    // Agrupamento por departamento
    const byDepartment = {};
    leaves.forEach((l) => {
      const dept = l.department_name || "Geral";
      if (!byDepartment[dept]) byDepartment[dept] = { total: 0, active: 0, days: 0 };
      byDepartment[dept].total++;
      if (l.status === LEAVE_STATUSES.APPROVED) {
        byDepartment[dept].days += Number(l.total_days || 0);
        const start = new Date(l.start_date);
        const end = new Date(l.end_date);
        if (now >= start && now <= end) byDepartment[dept].active++;
      }
    });

    // Agrupamento por tipo de licença
    const byType = {};
    LEAVE_TYPES.forEach((t) => (byType[t] = 0));
    leaves.forEach((l) => {
      const t = l.leave_type || "Outro";
      byType[t] = (byType[t] || 0) + 1;
    });

    return {
      total,
      pending,
      activeCount: activeNow.length,
      activeList: activeNow,
      approvedMonth,
      totalDays: Math.round(totalDays),
      byDepartment,
      byType
    };
  }

  function normalizeLeavePersonText(v) {
    return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  }

  function doesLeaveMatchUserOrRecord(leave, person) {
    if (!leave || !person) return false;
    const pStaffId = String(person.staff_id || person.employee_id || person.id || "").trim();
    const lStaffId = String(leave.staff_id || "").trim();
    if (pStaffId && lStaffId && pStaffId === lStaffId) return true;
    if (person.id && leave.submitted_by_id && String(person.id) === String(leave.submitted_by_id)) return true;
    const pEmail = normalizeLeavePersonText(person.email);
    const lEmail = normalizeLeavePersonText(leave.staff_email);
    if (pEmail && lEmail && pEmail === lEmail) return true;
    const pName = normalizeLeavePersonText(person.employee_name || person.full_name || person.name);
    const lName = normalizeLeavePersonText(leave.staff_name);
    if (pName && lName && (pName === lName || pName.includes(lName) || lName.includes(pName))) return true;
    return false;
  }

  function shiftIsoDate(dateStr, deltaDays) {
    const clean = String(dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const d = new Date(`${clean}T12:00:00Z`);
    if (isNaN(d.getTime())) return clean;
    d.setUTCDate(d.getUTCDate() + deltaDays);
    return d.toISOString().slice(0, 10);
  }

  function getApprovedLeavesForDate(dateStr, listOverride = null) {
    const target = String(dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const source = Array.isArray(listOverride) ? listOverride : (leavesState.list || []);
    return source.filter((l) => {
      if (l.status !== LEAVE_STATUSES.APPROVED) return false;
      const start = String(l.start_date || "").slice(0, 10);
      const end = String(l.end_date || "").slice(0, 10);
      return start && end && target >= start && target <= end;
    });
  }

  function getLeavesEndedYesterday(dateStr, listOverride = null) {
    const target = String(dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const yesterday = shiftIsoDate(target, -1);
    const source = Array.isArray(listOverride) ? listOverride : (leavesState.list || []);
    return {
      yesterday,
      leaves: source.filter((l) => {
        if (l.status !== LEAVE_STATUSES.APPROVED) return false;
        const end = String(l.end_date || "").slice(0, 10);
        return end === yesterday;
      })
    };
  }

  function getDailyAttendanceLeaveSummary(dateStr, attendanceRecords = [], listOverride = null) {
    const target = String(dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const onLeaveToday = getApprovedLeavesForDate(target, listOverride);
    const { yesterday, leaves: endedYesterday } = getLeavesEndedYesterday(target, listOverride);
    const recs = Array.isArray(attendanceRecords) ? attendanceRecords : [];

    const pendingReturnFromYesterday = endedYesterday.filter((leave) => {
      const matchedRec = recs.find((r) => doesLeaveMatchUserOrRecord(leave, r));
      // Pending return if no attendance record today OR marked absent / no check-in
      if (!matchedRec) return true;
      return !matchedRec.is_present && !matchedRec.check_in;
    });

    return {
      dateStr: target,
      yesterdayStr: yesterday,
      onLeaveToday,
      endedYesterday,
      pendingReturnFromYesterday,
      findLeaveStatusForRecord: (record) => {
        const activeLeave = onLeaveToday.find((l) => doesLeaveMatchUserOrRecord(l, record)) || null;
        const pendingReturnLeave = !record?.is_present && !record?.check_in
          ? (pendingReturnFromYesterday.find((l) => doesLeaveMatchUserOrRecord(l, record)) || null)
          : null;
        return {
          onLeave: Boolean(activeLeave),
          activeLeave,
          pendingReturn: Boolean(pendingReturnLeave),
          pendingReturnLeave
        };
      }
    };
  }

  function renderPastorLeavesSummaryCard(user, opts = null) {
    ensureLeavesSynced();
    startCountdownTicker();
    if (opts) lastPastorScopeOpts = opts;
    const effectiveOpts = opts || lastPastorScopeOpts;
    const isPt = window.lang === "pt";
    const scopeChurch = resolveScopeChurchForLeaves(user, effectiveOpts);
    const scopedLeaves = filterLeavesByChurchScope(leavesState.list || [], user, effectiveOpts);
    const stats = computeLeaveStats(scopedLeaves);
    const todayStr = new Date().toISOString().slice(0, 10);
    const attList = Array.isArray(window.state?.attendanceRecords) ? window.state.attendanceRecords : [];
    const dailySummary = getDailyAttendanceLeaveSummary(todayStr, attList, scopedLeaves);
    const allSubmittedList = scopedLeaves
      .slice()
      .sort((a, b) => {
        const aPend = a.status === LEAVE_STATUSES.SUBMITTED ? 0 : 1;
        const bPend = b.status === LEAVE_STATUSES.SUBMITTED ? 0 : 1;
        if (aPend !== bPend) return aPend - bPend;
        return String(b.created_at || b.start_date || "").localeCompare(String(a.created_at || a.start_date || ""));
      });
    const scopeBranchLabel = scopeChurch?.church_name || scopeChurch?.public_name || scopeChurch?.name || "";

    return `
      <section id="pastorLeavesSummaryMount" class="panel glass-panel mb-4" style="border-left: 4px solid #f59e0b;">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h4 class="panel-title mb-1"><i class="bi bi-calendar2-week me-2 text-warning"></i>${isPt ? "Férias & Licenças do Staff" : "Staff Leaves & Time Off"}</h4>
            <p class="text-secondary small mb-0">${isPt ? "Todos os pedidos submetidos, ausências aprovadas e alertas de regresso ao trabalho." : "All submitted leave requests, approved leaves, and post-leave return alerts."}</p>
          </div>
          <div class="d-flex gap-2 flex-wrap leaves-summary-actions">
            <button type="button" class="btn btn-sm btn-ce-gold" data-route="staffLeaves">
              <i class="bi bi-calendar2-week me-1"></i>${isPt ? "Abrir Sistema de Férias" : "Open Staff Leaves"}
            </button>
            <button type="button" class="btn btn-sm btn-outline-cyan" data-route="attendance">
              <i class="bi bi-fingerprint me-1"></i>${isPt ? "Assiduidade & Ponto" : "Attendance & Time"}
            </button>
          </div>
        </div>

        <div class="row g-3 mb-3">
          <div class="col-6 col-md-3">
            <div class="p-3 rounded text-center" style="background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.25);">
              <span class="small text-secondary d-block">${isPt ? "Em Férias Hoje" : "On Leave Today"}</span>
              <strong class="fs-4 text-success">${dailySummary.onLeaveToday.length}</strong>
            </div>
          </div>
          <div class="col-6 col-md-3">
            <div class="p-3 rounded text-center" style="background: rgba(245,158,11,0.08); border: 1px solid rgba(245,158,11,0.25);">
              <span class="small text-secondary d-block">${isPt ? "Pedidos Pendentes" : "Pending Approval"}</span>
              <strong class="fs-4 text-warning">${stats.pending}</strong>
            </div>
          </div>
          <div class="col-6 col-md-3">
            <div class="p-3 rounded text-center" style="background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3);">
              <span class="small text-secondary d-block">${isPt ? "Regresso Pendente (Ontem)" : "Pending Return (Ended Yesterday)"}</span>
              <strong class="fs-4 text-danger">${dailySummary.pendingReturnFromYesterday.length}</strong>
            </div>
          </div>
          <div class="col-6 col-md-3">
            <div class="p-3 rounded text-center" style="background: rgba(56,189,248,0.08); border: 1px solid rgba(56,189,248,0.25);">
              <span class="small text-secondary d-block">${isPt ? "Total Aprovadas (Mês)" : "Approved (Month)"}</span>
              <strong class="fs-4 text-info">${stats.approvedMonth}</strong>
            </div>
          </div>
        </div>

        ${dailySummary.pendingReturnFromYesterday.length ? `
          <div class="alert alert-danger py-2 px-3 mb-3 small">
            <strong><i class="bi bi-exclamation-triangle-fill me-1"></i>${isPt ? "Alerta Assiduidade Pós-Férias:" : "Post-Leave Attendance Alert:"}</strong>
            ${dailySummary.pendingReturnFromYesterday.map((l) => `${escapeHtml(l.staff_name)} (${escapeHtml(l.leave_type)}, ${isPt ? "terminou" : "ended"} ${escapeHtml(new Date(l.end_date).toLocaleDateString("pt-PT"))})`).join(" • ")}
            — ${isPt ? "sem registo de entrada hoje em Assiduidade & Ponto." : "no check-in recorded today in Attendance."}
          </div>
        ` : ""}

        ${allSubmittedList.length ? `
          <div class="small text-secondary mb-2 fw-semibold">${isPt ? `Pedidos de Férias & Licenças Submetidos (${allSubmittedList.length}):` : `Submitted Leave Requests (${allSubmittedList.length}):`}</div>
          <div class="row g-3">
            ${allSubmittedList.map((l) => renderLeaveCard(l, user)).join("")}
          </div>
        ` : `<div class="text-secondary small">${scopeBranchLabel ? (isPt ? `Nenhum pedido de férias submetido para ${escapeHtml(scopeBranchLabel)}.` : `No leave requests submitted for ${escapeHtml(scopeBranchLabel)}.`) : (isPt ? "Nenhum pedido de férias submetido." : "No leave requests submitted yet.")}</div>`}
      </section>
    `;
  }

  /**
   * Renderiza a aba principal de Licenças dentro do módulo de Requisições
   */
  function renderLeavesTab(containerEl, user) {
    ensureLeavesSynced();
    const isReadOnly = (typeof window.isReadOnlyUser === "function" && window.isReadOnlyUser(user)) || user?.role === "Global Auditor" || user?.is_read_only;
    const isStaff = isStaffUser(user) || isReadOnly;
    const canDecide = canDecideLeave(user);
    const isPt = window.lang === "pt";

    if (!isStaff && !canDecide) {
      const lockedHtml = `
        <div class="p-5 text-center">
          <div class="display-6 text-warning mb-3"><i class="bi bi-shield-lock"></i></div>
          <h4 class="fw-bold">${isPt ? "Área Reservada ao Staff" : "Staff Reserved Area"}</h4>
          <p class="text-secondary max-w-md mx-auto">
            ${isPt
              ? "A funcionalidade de solicitação e gestão de licenças é de uso exclusivo do corpo de Staff e Liderança Pastoral da Christ Embassy."
              : "Staff leave management is reserved exclusively for Christ Embassy staff members and Pastoral Leadership."}
          </p>
        </div>
      `;
      if (containerEl) containerEl.innerHTML = lockedHtml;
      return lockedHtml;
    }

    leavesState.scopeTab = "mine";
    const myLeaves = leavesState.list.filter((l) => doesLeaveMatchUserOrRecord(l, user));
    const baseList = myLeaves;
    const stats = computeLeaveStats();
    const myStats = {
      total: myLeaves.length,
      pending: myLeaves.filter((l) => l.status === LEAVE_STATUSES.SUBMITTED).length,
      approvedDays: Math.round(myLeaves.filter((l) => l.status === LEAVE_STATUSES.APPROVED).reduce((s, l) => s + Number(l.total_days || 0), 0)),
      activeNow: myLeaves.filter((l) => {
        if (l.status !== LEAVE_STATUSES.APPROVED) return false;
        const today = new Date().toISOString().slice(0, 10);
        return today >= String(l.start_date || "").slice(0, 10) && today <= String(l.end_date || "").slice(0, 10);
      }).length
    };
    let filteredList = baseList;

    // Filtros
    if (leavesState.searchQuery) {
      const q = leavesState.searchQuery.toLowerCase().trim();
      filteredList = filteredList.filter((l) => {
        return (
          (l.leave_number || "").toLowerCase().includes(q) ||
          (l.staff_name || "").toLowerCase().includes(q) ||
          (l.department_name || "").toLowerCase().includes(q) ||
          (l.leave_type || "").toLowerCase().includes(q)
        );
      });
    }
    if (leavesState.typeFilter) {
      filteredList = filteredList.filter((l) => l.leave_type === leavesState.typeFilter);
    }
    if (leavesState.statusFilter) {
      filteredList = filteredList.filter((l) => l.status === leavesState.statusFilter);
    }

    const cardsHtml = filteredList.length
      ? `<div class="row g-3">${filteredList.map((leave) => renderLeaveCard(leave, user)).join("")}</div>`
      : `<div class="p-4 text-center text-secondary">${isPt ? "Nenhuma solicitação de licença encontrada." : "No leave requests found."}</div>`;

    const tableRows = filteredList.map((leave) => {
      const cd = computeCountdown(leave);
      const startFmt = formatLeaveDate(leave.start_date);
      const endFmt = formatLeaveDate(leave.end_date);
      const roleDept = translateStaffRole(leave.staff_role) || translateDepartment(leave.department_name) || "";
      return [
        `<span class="badge bg-dark border border-secondary">${leave.leave_number}</span>`,
        `<strong>${escapeHtml(leave.staff_name)}</strong><br><small class="text-secondary">${escapeHtml(roleDept)}</small>`,
        `<span class="badge bg-secondary-subtle text-body">${escapeHtml(translateLeaveType(leave.leave_type))}</span>`,
        `${startFmt} → ${endFmt}<br><small class="text-warning">${leave.total_days} ${isPt ? "dias" : "days"}</small>`,
        `<span class="${cd.badgeClass}"><i class="bi ${cd.icon} me-1"></i>${cd.shortLabel || cd.label}</span>`,
        escapeHtml(leave.covering_staff_name || "-"),
        renderLeaveActionButtons(leave, user)
      ];
    });

    const tableHtml = filteredList.length && typeof window.dataTable === "function"
      ? window.dataTable(
          [
            isPt ? "Nº" : "No.",
            isPt ? "Colaborador" : "Staff Member",
            isPt ? "Tipo de Licença" : "Leave Type",
            isPt ? "Período" : "Period",
            isPt ? "Contagem / Estado" : "Countdown / Status",
            isPt ? "Substituto" : "Covering",
            isPt ? "Ações" : "Actions"
          ],
          tableRows
        )
      : cardsHtml;

    const contentHtml = `
      <!-- Cabeçalho do Módulo de Licenças -->
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 pb-2 border-bottom border-light-subtle">
        <div>
          <h4 class="mb-0 fw-bold">
            <i class="bi bi-calendar2-week me-2 text-warning"></i>${isPt ? "Gestão de Licenças de Staff" : "Staff Leave Management"}
          </h4>
          <p class="text-secondary small mb-0">
            ${isPt
              ? "Solicitações de ausência temporária, maternidade e saúde com aprovação do Pastor Kene e contagem regressiva em tempo real."
              : "Temporary absence, maternity and medical leave with Pastoral approval and real-time countdown tracking."}
          </p>
        </div>
        <div class="d-flex gap-2">
          ${canDecide ? `
            <button type="button" class="btn btn-sm btn-outline-info" data-staff-leave-stats-btn>
              <i class="bi bi-bar-chart-line me-1"></i>${isPt ? "Estatísticas do Pastor" : "Pastoral Statistics"}
            </button>
          ` : ""}
          ${!isReadOnly ? `
            <button type="button" class="btn btn-sm btn-ce-gold" data-staff-leave-request-btn>
              <i class="bi bi-plus-circle me-1"></i>${isPt ? "Pedir Licença" : "Request Leave"}
            </button>
          ` : ""}
        </div>
      </div>

      <!-- Aba Pessoal (apenas pedidos do utilizador autenticado) -->
      <div class="d-flex gap-2 flex-wrap mb-3">
        <button type="button" class="btn btn-sm btn-ce-gold" data-leave-scope="mine">
          <i class="bi bi-person-lines-fill me-1"></i>${isPt ? "Meus Pedidos & Histórico Pessoal" : "My Requests & Personal History"} <span class="badge bg-dark ms-1">${myLeaves.length}</span>
        </button>
      </div>

      ${leavesState.scopeTab === "mine" ? `
      <!-- KPI Pessoal -->
      <div class="row g-3 mb-4">
        <div class="col-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <span class="text-secondary small d-block">${isPt ? "Meus Pedidos" : "My Requests"}</span>
            <span class="fs-4 fw-bold">${myStats.total}</span>
            <small class="text-secondary d-block">${isPt ? "histórico pessoal" : "personal history"}</small>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <span class="text-secondary small d-block">${isPt ? "Dias Aprovados" : "Approved Days"}</span>
            <span class="fs-4 fw-bold text-info">${myStats.approvedDays}</span>
            <small class="text-info-emphasis d-block">${isPt ? "total acumulado" : "total granted"}</small>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <span class="text-secondary small d-block">${isPt ? "Em Análise" : "Pending"}</span>
            <span class="fs-4 fw-bold text-warning">${myStats.pending}</span>
            <small class="text-warning-emphasis d-block">${isPt ? "aguardando despacho" : "awaiting decision"}</small>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <span class="text-secondary small d-block">${isPt ? "Em Gozo Agora" : "Active Now"}</span>
            <span class="fs-4 fw-bold text-success">${myStats.activeNow}</span>
            <small class="text-success-emphasis d-block">${myStats.activeNow ? (isPt ? "licença activa" : "currently on leave") : (isPt ? "em serviço" : "on duty")}</small>
          </div>
        </div>
      </div>
      ` : `
      <!-- KPI Summary Cards (Equipa) -->
      <div class="row g-3 mb-4">
        <div class="col-12 col-sm-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <div class="d-flex align-items-center justify-content-between">
              <div>
                <span class="text-secondary small d-block">${isPt ? "Activas no Momento" : "Currently Active"}</span>
                <span class="fs-4 fw-bold text-success">${stats.activeCount}</span>
                <small class="text-success-emphasis d-block">${isPt ? "colaboradores ausentes" : "staff on leave"}</small>
              </div>
              <div class="fs-2 text-success opacity-50"><i class="bi bi-person-walking"></i></div>
            </div>
          </div>
        </div>

        <div class="col-12 col-sm-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <div class="d-flex align-items-center justify-content-between">
              <div>
                <span class="text-secondary small d-block">${isPt ? "Aguardando Pastor Kene" : "Pending Pastoral Decision"}</span>
                <span class="fs-4 fw-bold text-warning">${stats.pending}</span>
                <small class="text-warning-emphasis d-block">${isPt ? "para apreciação" : "awaiting review"}</small>
              </div>
              <div class="fs-2 text-warning opacity-50"><i class="bi bi-hourglass-split"></i></div>
            </div>
          </div>
        </div>

        <div class="col-12 col-sm-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <div class="d-flex align-items-center justify-content-between">
              <div>
                <span class="text-secondary small d-block">${isPt ? "Aprovadas este Mês" : "Approved this Month"}</span>
                <span class="fs-4 fw-bold text-info">${stats.approvedMonth}</span>
                <small class="text-info-emphasis d-block">${isPt ? "concessões pastorais" : "pastoral grants"}</small>
              </div>
              <div class="fs-2 text-info opacity-50"><i class="bi bi-check2-circle"></i></div>
            </div>
          </div>
        </div>

        <div class="col-12 col-sm-6 col-xl-3">
          <div class="card h-100 bg-dark-subtle border-0 shadow-sm p-3">
            <div class="d-flex align-items-center justify-content-between">
              <div>
                <span class="text-secondary small d-block">${isPt ? "Total Dias Concedidos" : "Total Days Granted"}</span>
                <span class="fs-4 fw-bold text-light">${stats.totalDays}</span>
                <small class="text-secondary d-block">${isPt ? "dias autorizados" : "authorized days"}</small>
              </div>
              <div class="fs-2 text-light opacity-50"><i class="bi bi-calendar-check"></i></div>
            </div>
          </div>
        </div>
      </div>
      `}

      <!-- Barra de Filtros e Busca -->
      <div class="row g-2 align-items-center mb-3">
        <div class="col-12 col-md-5">
          <div class="input-group input-group-sm">
            <span class="input-group-text bg-transparent border-end-0 text-secondary"><i class="bi bi-search"></i></span>
            <input type="search" class="form-control border-start-0" placeholder="${isPt ? "Pesquisar por colaborador, número, tipo..." : "Search by staff, leave no, type..."}" value="${escapeHtml(leavesState.searchQuery)}" data-leave-search-input>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <select class="form-select form-select-sm" data-leave-type-select>
            <option value="">${isPt ? "Todos os Tipos" : "All Leave Types"}</option>
            ${LEAVE_TYPES.map((t) => `<option value="${t}" ${leavesState.typeFilter === t ? "selected" : ""}>${t}</option>`).join("")}
          </select>
        </div>
        <div class="col-6 col-md-2">
          <select class="form-select form-select-sm" data-leave-status-select>
            <option value="">${isPt ? "Todos os Estados" : "All Statuses"}</option>
            <option value="${LEAVE_STATUSES.SUBMITTED}" ${leavesState.statusFilter === LEAVE_STATUSES.SUBMITTED ? "selected" : ""}>${LEAVE_STATUSES.SUBMITTED}</option>
            <option value="${LEAVE_STATUSES.APPROVED}" ${leavesState.statusFilter === LEAVE_STATUSES.APPROVED ? "selected" : ""}>${LEAVE_STATUSES.APPROVED}</option>
            <option value="${LEAVE_STATUSES.REJECTED}" ${leavesState.statusFilter === LEAVE_STATUSES.REJECTED ? "selected" : ""}>${LEAVE_STATUSES.REJECTED}</option>
          </select>
        </div>
        <div class="col-12 col-md-2 text-end">
          <div class="btn-group btn-group-sm" role="group">
            <button type="button" class="btn ${leavesState.view === "cards" ? "btn-ce-gold" : "btn-outline-secondary"}" data-leave-view="cards" title="Modo Cartões">
              <i class="bi bi-grid"></i>
            </button>
            <button type="button" class="btn ${leavesState.view === "table" ? "btn-ce-gold" : "btn-outline-secondary"}" data-leave-view="table" title="Modo Tabela">
              <i class="bi bi-list-task"></i>
            </button>
          </div>
        </div>
      </div>

      <!-- Lista Principal -->
      <div id="staffLeavesContainer">
        ${leavesState.view === "cards" ? cardsHtml : tableHtml}
      </div>
    `;

    if (containerEl) containerEl.innerHTML = contentHtml;

    // Ativar ticker a cada 30 segundos para contagem regressiva em tempo real
    startCountdownTicker();

    return contentHtml;
  }

  /**
   * Renderiza cartão individual de Licença
   */
  function renderLeaveCard(leave, user) {
    const isPt = window.lang === "pt";
    const cd = computeCountdown(leave);
    const startFmt = new Date(leave.start_date).toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" });
    const endFmt = new Date(leave.end_date).toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" });

    // Ícone de acordo com o tipo
    let typeIcon = "bi-calendar-check";
    if (leave.leave_type.includes("Maternidade") || leave.leave_type.includes("Paternidade")) typeIcon = "bi-balloon-heart";
    else if (leave.leave_type.includes("Médica") || leave.leave_type.includes("Doença")) typeIcon = "bi-heart-pulse";
    else if (leave.leave_type.includes("Luto")) typeIcon = "bi-flower1";
    else if (leave.leave_type.includes("Casamento")) typeIcon = "bi-gem";

    const progressBarHtml = cd.state === "active" ? `
      <div class="mt-2">
        <div class="d-flex justify-content-between text-secondary" style="font-size:0.75rem;">
          <span>${isPt ? "Progresso do afastamento:" : "Leave progress:"}</span>
          <span class="fw-bold text-success">${cd.progressPct}%</span>
        </div>
        <div class="progress" style="height: 5px;">
          <div class="progress-bar bg-success progress-bar-striped progress-bar-animated" role="progressbar" style="width: ${cd.progressPct}%;"></div>
        </div>
      </div>
    ` : "";

    return `
      <div class="col-12 col-md-6 col-xl-4">
        <div class="card h-100 bg-dark-subtle border border-light-subtle shadow-sm p-3 position-relative">
          <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2 leave-card-head">
            <div class="d-flex flex-wrap align-items-center gap-1" style="min-width: 0; max-width: 100%;">
              <span class="badge bg-dark text-secondary border border-secondary font-monospace">${leave.leave_number}</span>
              <span class="badge bg-secondary-subtle text-body">${escapeHtml(translateLeaveType(leave.leave_type))}</span>
            </div>
            <span class="${cd.badgeClass} leave-card-status-badge" data-leave-countdown="${escapeHtml(leave.id)}"><i class="bi ${cd.icon} me-1"></i><span class="leave-cd-text">${cd.label}</span></span>
          </div>

          <div class="mb-2">
            <h5 class="card-title fw-bold mb-0 text-light">${escapeHtml(leave.staff_name)}</h5>
            <small class="text-secondary">${escapeHtml(translateStaffRole(leave.staff_role || ""))} • ${escapeHtml(translateDepartment(leave.department_name || ""))}</small>
          </div>

          <div class="bg-black bg-opacity-25 rounded p-2 mb-2" style="font-size: 0.85rem;">
            <div class="d-flex justify-content-between mb-1">
              <span class="text-secondary"><i class="bi bi-calendar-range me-1"></i>${isPt ? "Período:" : "Period:"}</span>
              <span class="fw-semibold text-light">${startFmt} → ${endFmt}</span>
            </div>
            <div class="d-flex justify-content-between mb-1">
              <span class="text-secondary"><i class="bi bi-clock-history me-1"></i>${isPt ? "Duração:" : "Duration:"}</span>
              <span class="fw-semibold text-warning">${leave.total_days} ${isPt ? "dias" : "days"} (${leave.total_hours}h)</span>
            </div>
            ${leave.covering_staff_name ? `
              <div class="d-flex justify-content-between">
                <span class="text-secondary"><i class="bi bi-person-check me-1"></i>${isPt ? "Substituto:" : "Covering:"}</span>
                <span class="text-info">${escapeHtml(leave.covering_staff_name)}</span>
              </div>
            ` : ""}
          </div>

          ${progressBarHtml}

          <div class="small text-secondary mb-3 mt-2" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden" title="${escapeHtml(translateLeaveFreeText(leave.reason))}">
            <i class="bi bi-chat-left-quote me-1"></i>${escapeHtml(translateLeaveFreeText(leave.reason))}
          </div>

          ${leave.pastoral_notes ? `
            <div class="alert alert-info py-1 px-2 small mb-2 border-0 bg-info bg-opacity-10 text-info">
              <i class="bi bi-award me-1"></i><strong>${isPt ? "Nota Pastoral:" : "Pastoral Note:"}</strong> ${escapeHtml(translateLeaveFreeText(leave.pastoral_notes))}
            </div>
          ` : ""}

          ${leave.rejection_reason ? `
            <div class="alert alert-danger py-1 px-2 small mb-2 border-0 bg-danger bg-opacity-10 text-danger">
              <i class="bi bi-info-circle me-1"></i><strong>${isPt ? "Motivo:" : "Reason:"}</strong> ${escapeHtml(translateLeaveFreeText(leave.rejection_reason))}
            </div>
          ` : ""}

          <div class="mt-auto pt-2 border-top border-secondary border-opacity-25 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <small class="text-secondary" style="font-size: 0.75rem;">
              ${leave.decided_by_name ? `${isPt ? "Deliberado por" : "Reviewed by"} ${escapeHtml(leave.decided_by_name)}` : `${isPt ? "Submetido em" : "Submitted on"} ${formatLeaveDate(leave.submitted_at || leave.created_at)}`}
            </small>
            <div class="leave-card-actions d-flex align-items-center flex-wrap gap-1">
              ${renderLeaveActionButtons(leave, user)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderLeaveActionButtons(leave, user) {
    const canDecide = canDecideLeave(user);
    const isOwner = user && (user.id === leave.user_id || (user.email && user.email === leave.staff_email));
    const isSubmitted = leave.status === LEAVE_STATUSES.SUBMITTED;
    const isPt = window.lang === "pt";

    const buttons = [];

    // Ver Detalhes (labelled: icon-only rendered as a faint empty box)
    buttons.push(`
      <button type="button" class="btn btn-xs btn-outline-light me-1" data-leave-view-details="${leave.id}" title="${isPt ? "Ver Detalhes" : "View Details"}">
        <i class="bi bi-eye me-1"></i>${isPt ? "Detalhes" : "Details"}
      </button>
    `);

    // Decisão Pastoral
    if (canDecide && isSubmitted) {
      buttons.push(`
        <button type="button" class="btn btn-xs btn-success me-1" data-leave-approve="${leave.id}" title="${isPt ? "Aprovar Licença" : "Approve Leave"}">
          <i class="bi bi-check-lg me-1"></i>${isPt ? "Aprovar" : "Approve"}
        </button>
        <button type="button" class="btn btn-xs btn-outline-danger me-1" data-leave-reject="${leave.id}" title="${isPt ? "Rejeitar Licença" : "Reject Leave"}">
          <i class="bi bi-x-lg me-1"></i>${isPt ? "Rejeitar" : "Reject"}
        </button>
      `);
    }

    // Cancelar (se pendente e é o próprio staff)
    if (isOwner && isSubmitted && !canDecide) {
      buttons.push(`
        <button type="button" class="btn btn-xs btn-outline-secondary" data-leave-cancel="${leave.id}" title="${isPt ? "Cancelar Pedido" : "Cancel Request"}">
          <i class="bi bi-trash me-1"></i>${isPt ? "Cancelar" : "Cancel"}
        </button>
      `);
    }

    return buttons.join("");
  }

  /**
   * Modal para Pedir Licença (Formulário do Staff)
   */
  function openLeaveRequestModal(defaultData = {}) {
    const isPt = window.lang === "pt";
    const user = window.activeUser || {};
    const staffList = getStaffMembersList();

    // Tentar encontrar o colaborador correspondente ao usuário activo
    const matchedStaff = staffList.find((s) => {
      if (s.user_id && s.user_id === user.id) return true;
      if (user.email && String(s.email || "").toLowerCase().trim() === String(user.email).toLowerCase().trim()) return true;
      if (user.name && String(s.full_name || "").toLowerCase().trim() === String(user.name).toLowerCase().trim()) return true;
      return false;
    }) || staffList[0] || {};

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);

    const fiveDaysLater = new Date();
    fiveDaysLater.setDate(fiveDaysLater.getDate() + 5);
    const fiveDaysLaterStr = fiveDaysLater.toISOString().slice(0, 10);

    const modalId = "staffLeaveRequestModal";
    let modalEl = document.getElementById(modalId);
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = modalId;
      modalEl.className = "modal fade";
      modalEl.tabIndex = -1;
      document.body.appendChild(modalEl);
    }

    modalEl.innerHTML = `
      <div class="modal-dialog modal-lg modal-dialog-centered">
        <div class="modal-content bg-dark text-light border border-secondary shadow-lg">
          <div class="modal-header border-secondary border-opacity-25 pb-2">
            <h5 class="modal-title fw-bold text-ce-gold">
              <i class="bi bi-calendar2-plus me-2"></i>${isPt ? "Solicitar Licença de Staff" : "Request Staff Leave"}
            </h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <form id="staffLeaveRequestForm" class="modal-body">
            <div class="alert alert-info py-2 px-3 small mb-3 border-0 bg-info bg-opacity-10 text-info">
              <i class="bi bi-info-circle-fill me-1"></i>
              ${isPt
                ? "Esta solicitação será encaminhada directamente ao <strong>Gabinete Pastoral do Pastor Kene</strong> para avaliação e despacho. Preencha todos os campos com precisão."
                : "This request will be forwarded directly to <strong>Pastor Kene's Office</strong> for review. Please fill all fields accurately."}
            </div>

            <div class="row g-3">
              <div class="col-12 col-md-6">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Colaborador / Staff" : "Staff Member"} *</label>
                <select class="form-select bg-dark text-light border-secondary" id="leaveStaffSelect" required>
                  ${staffList.map((s) => {
                    const isSelected = s.full_name === matchedStaff.full_name || s.id === matchedStaff.id;
                    return `<option value="${escapeHtml(s.id)}" data-name="${escapeHtml(s.full_name)}" data-role="${escapeHtml(s.role_name || "")}" data-dept="${escapeHtml(s.department_name || "")}" data-phone="${escapeHtml(s.phone || "")}" data-email="${escapeHtml(s.email || "")}" ${isSelected ? "selected" : ""}>${escapeHtml(s.full_name)} (${escapeHtml(s.department_name || s.role_name || "Staff")})</option>`;
                  }).join("")}
                </select>
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Tipo de Licença" : "Leave Type"} *</label>
                <select class="form-select bg-dark text-light border-secondary" id="leaveTypeSelect" required>
                  ${LEAVE_TYPES.map((t) => `<option value="${t}">${escapeHtml(translateLeaveType(t))}</option>`).join("")}
                </select>
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Data de Início" : "Start Date"} *</label>
                <input type="date" class="form-control bg-dark text-light border-secondary" id="leaveStartDate" value="${tomorrowStr}" required>
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Data de Fim (Retorno no dia seguinte)" : "End Date"} *</label>
                <input type="date" class="form-control bg-dark text-light border-secondary" id="leaveEndDate" value="${fiveDaysLaterStr}" required>
              </div>

              <div class="col-12">
                <div class="p-2 bg-black bg-opacity-25 rounded border border-secondary border-opacity-25 d-flex justify-content-between align-items-center">
                  <span class="small text-secondary"><i class="bi bi-clock-history me-1"></i>${isPt ? "Duração Total Calculada:" : "Calculated Duration:"}</span>
                  <span class="fw-bold text-warning" id="leaveCalculatedDuration">${isPt ? "4 dias (96 horas)" : "4 days (96 hours)"}</span>
                </div>
              </div>

              <div class="col-12">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Motivo e Justificativa Detalhada" : "Detailed Justification"} *</label>
                <textarea class="form-control bg-dark text-light border-secondary" id="leaveReason" rows="3" placeholder="${isPt ? "Descreva claramente a necessidade do afastamento, contexto e procedimentos..." : "Clearly describe the reason for absence..."}" required></textarea>
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Substituto / Colega de Cobertura" : "Covering Colleague"}</label>
                <input type="text" class="form-control bg-dark text-light border-secondary" id="leaveCoveringStaff" placeholder="${isPt ? "Nome do colega que assumirá tarefas urgentes" : "Colleague covering tasks"}">
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Contacto de Emergência durante a ausência" : "Emergency Contact"}</label>
                <input type="tel" class="form-control bg-dark text-light border-secondary" id="leaveEmergencyPhone" placeholder="+258 84 ...">
              </div>

              <div class="col-12">
                <label class="form-label small fw-semibold text-secondary">${isPt ? "Link de Anexo / Comprovativo (Opcional)" : "Attachment Link (Optional)"}</label>
                <input type="url" class="form-control bg-dark text-light border-secondary" id="leaveAttachmentUrl" placeholder="https://drive.google.com/... ou link de documento">
              </div>
            </div>

            <div class="modal-footer border-secondary border-opacity-25 mt-4 pt-3 px-0 pb-0">
              <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">${isPt ? "Cancelar" : "Cancel"}</button>
              <button type="submit" class="btn btn-ce-gold px-4">
                <i class="bi bi-send-check me-1"></i>${isPt ? "Submeter ao Pastor Kene" : "Submit to Pastor Kene"}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const bsModal = new bootstrap.Modal(modalEl);
    bsModal.show();

    // Cálculo dinâmico de duração
    const startInput = document.getElementById("leaveStartDate");
    const endInput = document.getElementById("leaveEndDate");
    const durLabel = document.getElementById("leaveCalculatedDuration");

    function updateDuration() {
      const s = new Date(startInput.value);
      const e = new Date(endInput.value);
      if (!isNaN(s) && !isNaN(e) && e >= s) {
        const diffMs = e.getTime() - s.getTime();
        const days = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
        const hours = days * 24;
        durLabel.textContent = isPt ? `${days} dias (${hours} horas)` : `${days} days (${hours} hours)`;
      } else {
        durLabel.textContent = isPt
          ? "Datas inválidas (o fim deve ser igual ou posterior ao início)"
          : "Invalid dates (end date must be on or after start date)";
      }
    }

    startInput.addEventListener("change", updateDuration);
    endInput.addEventListener("change", updateDuration);
    updateDuration();

    // Evento de Submissão
    const form = document.getElementById("staffLeaveRequestForm");
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const staffSelect = document.getElementById("leaveStaffSelect");
      const selectedOption = staffSelect.options[staffSelect.selectedIndex];

      const s = new Date(startInput.value);
      const eDate = new Date(endInput.value);
      if (eDate < s) {
        alert(isPt ? "A data de término não pode ser anterior à data de início." : "End date cannot be earlier than start date.");
        return;
      }

      const diffMs = eDate.getTime() - s.getTime();
      const totalDays = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
      const totalHours = totalDays * 24;

      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const year = new Date().getFullYear();
      const leaveNumber = `LIC-${year}-${randomSuffix}`;

      const newLeaveRecord = {
        leave_number: leaveNumber,
        staff_id: selectedOption.value.startsWith("staff-") ? null : selectedOption.value,
        user_id: user.id || null,
        staff_name: selectedOption.dataset.name || selectedOption.text,
        staff_role: selectedOption.dataset.role || "Staff Member",
        staff_phone: selectedOption.dataset.phone || "+258840000000",
        staff_email: selectedOption.dataset.email || "staff@embaixadadecristo.org",
        department_name: selectedOption.dataset.dept || "Operações",
        church_name: user.church_name || "E.C. Maputo Central - Sede",
        leave_type: document.getElementById("leaveTypeSelect").value,
        start_date: new Date(startInput.value + "T08:00:00Z").toISOString(),
        end_date: new Date(endInput.value + "T18:00:00Z").toISOString(),
        total_days: totalDays,
        total_hours: totalHours,
        reason: document.getElementById("leaveReason").value.trim(),
        covering_staff_name: document.getElementById("leaveCoveringStaff").value.trim(),
        emergency_contact: document.getElementById("leaveEmergencyPhone").value.trim(),
        attachment_url: document.getElementById("leaveAttachmentUrl").value.trim(),
        status: LEAVE_STATUSES.SUBMITTED,
        submitted_at: new Date().toISOString()
      };

      // Gravar na base de dados
      let savedRecord = newLeaveRecord;
      try {
        const sb = getSupabaseClientSafe();
        if (sb) {
          const { data, error } = await sb
            .from("staff_leaves")
            .insert([newLeaveRecord])
            .select();
          if (!error && data && data.length) {
            savedRecord = data[0];
          } else if (error) {
            console.warn("[StaffLeaves] Supabase insert error:", error.message || error);
          }
        }
      } catch (err) {
        console.warn("[StaffLeaves] Error saving to Supabase:", err);
      }

      // Actualizar estado local
      leavesState.list.unshift(savedRecord);
      saveLeavesToLocalStorage(leavesState.list);

      // Disparar Notificação para Pastor Kene e Staff
      if (typeof window.dispatchLeadershipEventNotification === "function") {
        window.dispatchLeadershipEventNotification({
          eventType: "staff_leave_submitted",
          module: "staff_leave",
          title: isPt ? `Nova Solicitação de Licença — ${savedRecord.staff_name}` : `New Leave Request — ${savedRecord.staff_name}`,
          message: isPt
            ? `${savedRecord.staff_name} solicitou ${savedRecord.leave_type} (${savedRecord.total_days} dias). Motivo: ${savedRecord.reason}`
            : `${savedRecord.staff_name} requested ${translateLeaveType(savedRecord.leave_type)} (${savedRecord.total_days} days). Reason: ${savedRecord.reason}`,
          performedBy: savedRecord.staff_name,
          performedByRole: savedRecord.staff_role,
          target_name: savedRecord.staff_name,
          church_name: savedRecord.church_name,
          action_url: "requisitionsLeavesRoute",
          metadata: {
            leave_number: savedRecord.leave_number,
            leave_type: savedRecord.leave_type,
            total_days: savedRecord.total_days,
            start_date: savedRecord.start_date,
            end_date: savedRecord.end_date,
            covering_staff: savedRecord.covering_staff_name,
            reason: savedRecord.reason
          }
        });
      }

      bsModal.hide();

      if (typeof window.showToast === "function") {
        window.showToast(isPt ? "Solicitação de licença submetida com sucesso ao Pastor Kene!" : "Leave request submitted successfully to Pastor Kene!");
      } else {
        alert(isPt ? "Solicitação de licença submetida com sucesso ao Gabinete do Pastor Kene!" : "Leave request submitted successfully!");
      }

      const container = document.getElementById("staffLeavesContainer");
      if (container) {
        renderLeavesTab(container.parentElement, user);
      }
      const summaryMount = document.getElementById("pastorLeavesSummaryMount");
      if (summaryMount) {
        summaryMount.outerHTML = renderPastorLeavesSummaryCard(user, lastPastorScopeOpts);
      }
    });
  }

  /**
   * Modal de Decisão Pastoral (Aprovação ou Rejeição pelo Pastor Kene)
   */
  function openPastoralDecisionModal(leaveId, action) {
    const isPt = window.lang === "pt";
    const leave = leavesState.list.find((l) => l.id === leaveId || l.leave_number === leaveId);
    if (!leave) return;

    const isApprove = action === "approve";
    const modalId = "staffLeaveDecisionModal";
    let modalEl = document.getElementById(modalId);
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = modalId;
      modalEl.className = "modal fade";
      modalEl.tabIndex = -1;
      document.body.appendChild(modalEl);
    }

    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content bg-dark text-light border border-secondary shadow-lg">
          <div class="modal-header border-secondary border-opacity-25">
            <h5 class="modal-title fw-bold ${isApprove ? "text-success" : "text-danger"}">
              <i class="bi ${isApprove ? "bi-check2-circle" : "bi-x-circle"} me-2"></i>
              ${isApprove ? (isPt ? "Aprovação Pastoral de Licença" : "Pastoral Leave Approval") : (isPt ? "Indeferimento / Rejeição de Licença" : "Leave Rejection")}
            </h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <form id="staffLeaveDecisionForm" class="modal-body">
            <div class="p-3 bg-black bg-opacity-25 rounded border border-secondary border-opacity-25 mb-3" style="font-size: 0.9rem;">
              <div class="d-flex justify-content-between mb-1">
                <span class="text-secondary">${isPt ? "Colaborador:" : "Staff Member:"}</span>
                <strong class="text-light">${escapeHtml(leave.staff_name)}</strong>
              </div>
              <div class="d-flex justify-content-between mb-1">
                <span class="text-secondary">${isPt ? "Tipo de Licença:" : "Leave Type:"}</span>
                <span class="text-warning">${escapeHtml(translateLeaveType(leave.leave_type))}</span>
              </div>
              <div class="d-flex justify-content-between mb-1">
                <span class="text-secondary">${isPt ? "Período Solicitado:" : "Period:"}</span>
                <span class="text-light">${formatLeaveDate(leave.start_date)} → ${formatLeaveDate(leave.end_date)} (${leave.total_days} ${isPt ? "dias" : "days"})</span>
              </div>
              <div class="mt-2 text-secondary small">
                <strong>${isPt ? "Justificativa do Staff:" : "Staff Justification:"}</strong><br>
                <em>${escapeHtml(translateLeaveFreeText(leave.reason))}</em>
              </div>
            </div>

            <div class="mb-3">
              <label class="form-label small fw-semibold text-secondary">
                ${isApprove
                  ? (isPt ? "Bênção / Instrução Pastoral (Opcional)" : "Pastoral Note / Blessing (Optional)")
                  : (isPt ? "Motivo da Não Aprovação *" : "Rejection Reason *")}
              </label>
              <textarea class="form-control bg-dark text-light border-secondary" id="leaveDecisionNotes" rows="3" placeholder="${isApprove ? (isPt ? "Insira palavras de orientação ou bênção para o colaborador..." : "Pastoral note or blessing...") : (isPt ? "Informe o motivo institucional para indeferimento..." : "Reason for rejection...")}" ${isApprove ? "" : "required"}></textarea>
            </div>

            <div class="modal-footer border-secondary border-opacity-25 px-0 pb-0">
              <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">${isPt ? "Cancelar" : "Cancel"}</button>
              <button type="submit" class="btn ${isApprove ? "btn-success" : "btn-danger"} px-4">
                <i class="bi ${isApprove ? "bi-check-lg" : "bi-x-lg"} me-1"></i>${isApprove ? (isPt ? "Confirmar Aprovação" : "Confirm Approval") : (isPt ? "Confirmar Indeferimento" : "Confirm Rejection")}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const bsModal = new bootstrap.Modal(modalEl);
    bsModal.show();

    document.getElementById("staffLeaveDecisionForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      const notes = document.getElementById("leaveDecisionNotes").value.trim();
      const user = window.activeUser || {};
      const deciderName = user.name || "Pastor Kenechukwu Ume";

      const updates = {
        status: isApprove ? LEAVE_STATUSES.APPROVED : LEAVE_STATUSES.REJECTED,
        decided_at: new Date().toISOString(),
        decided_by: user.id || null,
        decided_by_name: deciderName,
        pastoral_notes: isApprove ? notes : null,
        rejection_reason: isApprove ? null : notes
      };

      try {
        const sb = getSupabaseClientSafe();
        if (sb) {
          await sb
            .from("staff_leaves")
            .update(updates)
            .eq("id", leave.id);
        }
      } catch (err) {
        console.warn("[StaffLeaves] Supabase update error:", err);
      }

      Object.assign(leave, updates);
      saveLeavesToLocalStorage(leavesState.list);

      // Notificar Staff e WhatsApp
      if (typeof window.dispatchLeadershipEventNotification === "function") {
        window.dispatchLeadershipEventNotification({
          eventType: isApprove ? "staff_leave_approved" : "staff_leave_rejected",
          module: "staff_leave",
          title: isApprove
            ? (isPt ? `✅ Licença Aprovada pelo Pastor Kene — ${leave.staff_name}` : `✅ Leave Approved by Pastor Kene — ${leave.staff_name}`)
            : (isPt ? `❌ Solicitação de Licença Indeferida — ${leave.staff_name}` : `❌ Leave Request Rejected — ${leave.staff_name}`),
          message: isApprove
            ? (isPt
                ? `Sua solicitação de ${leave.leave_type} (${leave.total_days} dias) foi aprovada pelo Pastor Kene. O contador de contagem regressiva foi ativado.`
                : `Your ${translateLeaveType(leave.leave_type)} request (${leave.total_days} days) was approved by Pastor Kene. The live countdown has started.`)
            : (isPt
                ? `Sua solicitação de ${leave.leave_type} não foi aprovada pelo Pastor Kene. Motivo: ${notes}`
                : `Your ${translateLeaveType(leave.leave_type)} request was not approved by Pastor Kene. Reason: ${notes}`),
          performedBy: deciderName,
          performedByRole: "Main Pastor",
          target_name: leave.staff_name,
          target_phone: leave.staff_phone,
          church_name: leave.church_name,
          action_url: "requisitionsLeavesRoute",
          metadata: {
            leave_number: leave.leave_number,
            leave_type: leave.leave_type,
            notes: notes,
            status: updates.status
          }
        });
      }

      bsModal.hide();

      if (typeof window.showToast === "function") {
        window.showToast(isPt ? `Decisão registada: ${updates.status}` : `Decision registered: ${updates.status}`);
      }

      const container = document.getElementById("staffLeavesContainer");
      if (container) {
        renderLeavesTab(container.parentElement, user);
      }
      const summaryMount = document.getElementById("pastorLeavesSummaryMount");
      if (summaryMount) {
        summaryMount.outerHTML = renderPastorLeavesSummaryCard(user, lastPastorScopeOpts);
      }
    });
  }

  /**
   * Modal de Estatísticas do Pastor (Painel Executivo)
   */
  function openPastorLeaveStatisticsModal() {
    const isPt = window.lang === "pt";
    const stats = computeLeaveStats();
    const modalId = "staffLeaveStatsModal";
    let modalEl = document.getElementById(modalId);
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = modalId;
      modalEl.className = "modal fade";
      modalEl.tabIndex = -1;
      document.body.appendChild(modalEl);
    }

    const deptRows = Object.entries(stats.byDepartment).map(([dept, data]) => `
      <tr>
        <td><strong>${escapeHtml(dept)}</strong></td>
        <td class="text-center">${data.total}</td>
        <td class="text-center"><span class="badge ${data.active > 0 ? "bg-success" : "bg-secondary"}">${data.active}</span></td>
        <td class="text-center text-warning fw-bold">${data.days} d</td>
      </tr>
    `).join("");

    const absentStaffListHtml = stats.activeList.length ? stats.activeList.map((l) => {
      const cd = computeCountdown(l);
      const endFmt = formatLeaveDate(l.end_date);
      return `
        <div class="p-2 mb-2 bg-dark rounded border border-light-subtle d-flex justify-content-between align-items-center">
          <div>
            <strong>${escapeHtml(l.staff_name)}</strong>
            <span class="badge bg-secondary-subtle text-body ms-2">${escapeHtml(translateLeaveType(l.leave_type))}</span>
            <div class="small text-secondary">${escapeHtml(translateDepartment(l.department_name))} • ${isPt ? "Retorno previsto:" : "Expected return:"} <strong>${endFmt}</strong></div>
            ${l.covering_staff_name ? `<div class="small text-info"><i class="bi bi-person-check me-1"></i>${isPt ? "Substituto:" : "Covering:"} ${escapeHtml(l.covering_staff_name)}</div>` : ""}
          </div>
          <span class="${cd.badgeClass}"><i class="bi ${cd.icon} me-1"></i>${cd.label}</span>
        </div>
      `;
    }).join("") : `<p class="text-secondary small mb-0">${isPt ? "Nenhum colaborador em licença activa hoje." : "No staff on active leave today."}</p>`;

    modalEl.innerHTML = `
      <div class="modal-dialog modal-lg modal-dialog-centered">
        <div class="modal-content bg-dark text-light border border-secondary shadow-lg">
          <div class="modal-header border-secondary border-opacity-25 pb-2">
            <h5 class="modal-title fw-bold text-info">
              <i class="bi bi-bar-chart-line me-2"></i>${isPt ? "Painel de Estatísticas de Licenças — Gabinete Pastoral" : "Pastoral Leave Statistics Dashboard"}
            </h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="row g-3 mb-4">
              <div class="col-4 text-center p-3 bg-black bg-opacity-25 rounded border border-secondary border-opacity-25">
                <span class="text-secondary small d-block">${isPt ? "Activas Hoje" : "Active Today"}</span>
                <span class="fs-3 fw-bold text-success">${stats.activeCount}</span>
              </div>
              <div class="col-4 text-center p-3 bg-black bg-opacity-25 rounded border border-secondary border-opacity-25">
                <span class="text-secondary small d-block">${isPt ? "Pendentes de Decisão" : "Pending Review"}</span>
                <span class="fs-3 fw-bold text-warning">${stats.pending}</span>
              </div>
              <div class="col-4 text-center p-3 bg-black bg-opacity-25 rounded border border-secondary border-opacity-25">
                <span class="text-secondary small d-block">${isPt ? "Total de Dias Autorizados" : "Total Days Granted"}</span>
                <span class="fs-3 fw-bold text-light">${stats.totalDays}</span>
              </div>
            </div>

            <h6 class="fw-bold text-light mb-2"><i class="bi bi-people me-2 text-warning"></i>${isPt ? "Colaboradores Ausentes Hoje" : "Staff Currently on Leave"}</h6>
            <div class="mb-4">
              ${absentStaffListHtml}
            </div>

            <h6 class="fw-bold text-light mb-2"><i class="bi bi-building me-2 text-info"></i>${isPt ? "Distribuição de Ausências por Departamento" : "Absences by Department"}</h6>
            <div class="table-responsive">
              <table class="table table-sm table-dark table-striped align-middle mb-0">
                <thead>
                  <tr class="text-secondary" style="font-size:0.85rem;">
                    <th>${isPt ? "Departamento" : "Department"}</th>
                    <th class="text-center">${isPt ? "Total Pedidos" : "Total Requests"}</th>
                    <th class="text-center">${isPt ? "Activas Hoje" : "Active Today"}</th>
                    <th class="text-center">${isPt ? "Dias Totais" : "Total Days"}</th>
                  </tr>
                </thead>
                <tbody>
                  ${deptRows}
                </tbody>
              </table>
            </div>
          </div>
          <div class="modal-footer border-secondary border-opacity-25">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">${isPt ? "Fechar" : "Close"}</button>
          </div>
        </div>
      </div>
    `;

    const bsModal = new bootstrap.Modal(modalEl);
    bsModal.show();
  }

  /**
   * Ticker de actualização de contagem regressiva a cada 30 segundos
   */
  function startCountdownTicker() {
    if (leavesState.tickerInterval) clearInterval(leavesState.tickerInterval);
    leavesState.tickerInterval = setInterval(function () {
      const nodes = document.querySelectorAll("[data-leave-countdown]");
      if (!nodes.length) {
        clearInterval(leavesState.tickerInterval);
        leavesState.tickerInterval = null;
        return;
      }
      nodes.forEach((el) => {
        const lid = el.getAttribute("data-leave-countdown");
        const leave = (leavesState.list || []).find((l) => String(l.id) === String(lid));
        if (!leave) return;
        const cd = computeCountdown(leave);
        const txt = el.querySelector(".leave-cd-text");
        if (txt) txt.textContent = cd.label;
      });
    }, 1000);
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Delegated event listeners for leaves UI
  document.addEventListener("click", function (event) {
    const reqBtn = event.target.closest("[data-staff-leave-request-btn]");
    if (reqBtn) {
      openLeaveRequestModal();
      return;
    }

    const statsBtn = event.target.closest("[data-staff-leave-stats-btn]");
    if (statsBtn) {
      openPastorLeaveStatisticsModal();
      return;
    }

    const approveBtn = event.target.closest("[data-leave-approve]");
    if (approveBtn) {
      const id = approveBtn.dataset.leaveApprove;
      openPastoralDecisionModal(id, "approve");
      return;
    }

    const rejectBtn = event.target.closest("[data-leave-reject]");
    if (rejectBtn) {
      const id = rejectBtn.dataset.leaveReject;
      openPastoralDecisionModal(id, "reject");
      return;
    }

    const scopeBtn = event.target.closest("[data-leave-scope]");
    if (scopeBtn) {
      leavesState.scopeTab = scopeBtn.dataset.leaveScope || "mine";
      const container = document.getElementById("staffLeavesContainer");
      if (container) {
        renderLeavesTab(container.parentElement, window.activeUser);
      }
      return;
    }

    const viewBtn = event.target.closest("[data-leave-view]");
    if (viewBtn) {
      leavesState.view = viewBtn.dataset.leaveView || "cards";
      const container = document.getElementById("staffLeavesContainer");
      if (container) {
        renderLeavesTab(container.parentElement, window.activeUser);
      }
      return;
    }

    const detailsBtn = event.target.closest("[data-leave-view-details]");
    if (detailsBtn) {
      const id = detailsBtn.dataset.leaveViewDetails;
      const leave = leavesState.list.find((l) => l.id === id || l.leave_number === id);
      if (leave) {
        const isPt = isPtLang();
        const cd = computeCountdown(leave);
        const startFmt = formatLeaveDate(leave.start_date);
        const endFmt = formatLeaveDate(leave.end_date);
        const deptLabel = translateDepartment(leave.department_name);
        const typeLabel = translateLeaveType(leave.leave_type);
        alert(
          (isPt ? `📋 Licença ${leave.leave_number}\n` : `📋 Leave ${leave.leave_number}\n`) +
          (isPt ? `Colaborador: ${leave.staff_name} (${deptLabel})\n` : `Staff Member: ${leave.staff_name} (${deptLabel})\n`) +
          (isPt ? `Tipo: ${typeLabel}\n` : `Type: ${typeLabel}\n`) +
          (isPt ? `Período: ${startFmt} até ${endFmt} (${leave.total_days} dias)\n` : `Period: ${startFmt} to ${endFmt} (${leave.total_days} days)\n`) +
          (isPt ? `Estado: ${cd.label}\n` : `Status: ${cd.label}\n`) +
          (isPt ? `Substituto: ${leave.covering_staff_name || "Nenhum"}\n` : `Covering: ${leave.covering_staff_name || "None"}\n`) +
          (isPt ? `Motivo: ${translateLeaveFreeText(leave.reason)}\n` : `Reason: ${translateLeaveFreeText(leave.reason)}\n`) +
          (leave.pastoral_notes ? `${isPt ? "Nota Pastoral:" : "Pastoral Note:"} ${translateLeaveFreeText(leave.pastoral_notes)}\n` : "") +
          (leave.rejection_reason ? `${isPt ? "Motivo de Rejeição:" : "Rejection Reason:"} ${translateLeaveFreeText(leave.rejection_reason)}` : "")
        );
      }
      return;
    }
  });

  document.addEventListener("input", function (event) {
    const searchInput = event.target.closest("[data-leave-search-input]");
    if (searchInput) {
      leavesState.searchQuery = searchInput.value;
      const container = document.getElementById("staffLeavesContainer");
      if (container) {
        renderLeavesTab(container.parentElement, window.activeUser);
      }
    }
  });

  document.addEventListener("change", function (event) {
    const typeSelect = event.target.closest("[data-leave-type-select]");
    if (typeSelect) {
      leavesState.typeFilter = typeSelect.value;
      const container = document.getElementById("staffLeavesContainer");
      if (container) {
        renderLeavesTab(container.parentElement, window.activeUser);
      }
      return;
    }

    const statusSelect = event.target.closest("[data-leave-status-select]");
    if (statusSelect) {
      leavesState.statusFilter = statusSelect.value;
      const container = document.getElementById("staffLeavesContainer");
      if (container) {
        renderLeavesTab(container.parentElement, window.activeUser);
      }
      return;
    }
  });

  // Expor API global
  window.CEStaffLeaves = {
    LEAVE_TYPES,
    LEAVE_STATUSES,
    isStaffUser,
    canDecideLeave,
    computeCountdown,
    computeLeaveStats,
    getApprovedLeavesForDate,
    getLeavesEndedYesterday,
    getDailyAttendanceLeaveSummary,
    doesLeaveMatchUserOrRecord,
    renderPastorLeavesSummaryCard,
    loadLeaves,
    renderLeavesTab,
    openLeaveRequestModal,
    openPastoralDecisionModal,
    openPastorLeaveStatisticsModal
  };

  // Inicializar carga de dados e sincronizar assim que supabaseClient estiver pronto
  loadLeaves();
  window.setTimeout(() => { ensureLeavesSynced(); }, 1500);
  window.setTimeout(() => { ensureLeavesSynced(); }, 4000);
})();
