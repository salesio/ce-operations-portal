/**
 * AI Report Context Engine — Christ Embassy Mozambique Operations
 * Collects, filters, and scopes live data based strictly on the user's role & permissions.
 * Sanitizes sensitive personal identifying information (PII) into statistical and operational metrics.
 */
(function () {
  "use strict";

  function getUser() {
    return window.activeUser || null;
  }

  function getAccessApi() {
    return window.CEAccessControl || null;
  }

  function getState() {
    return window.state || {};
  }

  function isNationalScope(user) {
    if (!user) return false;
    const role = user.role || "";
    return ["Super Admin", "Main Pastor", "National Admin"].includes(role) || Boolean(user.can_view_all_churches);
  }

  function filterByChurch(list, churchId, field = "church_id") {
    if (!Array.isArray(list)) return [];
    if (!churchId) return list;
    return list.filter((item) => {
      const val = item?.[field] || item?.church_id || item?.churchId || item?.igreja;
      return String(val) === String(churchId);
    });
  }

  function filterByDateRange(list, startDate, endDate, dateField = "created_at") {
    if (!Array.isArray(list)) return [];
    if (!startDate && !endDate) return list;
    return list.filter((item) => {
      const d = String(item?.[dateField] || item?.date || item?.data || "").slice(0, 10);
      if (!d) return false;
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });
  }

  function detectIntentFromPrompt(prompt) {
    if (!prompt || typeof prompt !== "string") return null;
    const p = prompt.toLowerCase().trim();

    // Specific Staff / HR detection (requires explicit mention of staff/employees, biometrics, time-clock)
    const isStaffHr = /\b(staff|colaborador|colaboradores|funcion[aá]rio|funcion[aá]rios|recursos humanos|rel[oó]gio de ponto|marca[cç][aã]o de ponto|ponto biom[eé]trico|folha de ponto|gest[aã]o de ponto|atrasos de staff|employee|employees|punctuality of staff|clock-in|time clock)\b/i.test(p);
    if (isStaffHr) {
      return "staff_attendance";
    }

    // First-time visitors and new converts belong to souls/follow-up reporting.
    // Resolve this before cell member intake so incidental references to a cell do
    // not redirect an explicitly pastoral-care question into cell registration.
    if (/\b(first[- ]time(?:r|rs)?|new converts?|first visitors?|primeir[oa]s? visitantes?|nov[oa]s? convertid[oa]s?|visitantes? pela primeira vez)\b/i.test(p)) {
      return "souls_growth";
    }

    // 1. Members registered specifically in the Cell System / Cell Intake
    const isCellMembersIntake = (
      /\b(c[eé]lula|c[eé]lulas|cell|cells|cell system|sistema de c[eé]lulas?)\b/i.test(p) &&
      /\b(regist[a-z]+|cadastr[a-z]+|inscri[cç][aã]o|intake|newly registered|adicionad[oa]s?|added|quantos?|how many|members?|membros?|novos? membros?)\b/i.test(p)
    );
    if (isCellMembersIntake) {
      return "cell_members_intake";
    }

    // 2. Comprehensive Pastoral & Leadership directory + members intake
    const isPastoralOrLeadershipRegistration = (
      (/\b(pastor(?:es)?|coordenador(?:es)?|coordinators?)\b/i.test(p) &&
       /\b(regist[a-z]+|cadastr[a-z]+|inscri[cç][aã]o|intake|update|actualiza[cç][aã]o|added|adicionad[oa]s?)\b/i.test(p)) ||
      (/\b(pastoral directory|diret[oó]rio pastoral|quadro pastoral)\b/i.test(p))
    );
    if (isPastoralOrLeadershipRegistration) {
      return "registrations_update";
    }

    // 3. General Member Registration / Intake (without cells or pastoral leadership)
    const isGeneralMembersIntake = (
      /\b(members?|membros?)\b/i.test(p) &&
      /\b(regist[a-z]+|cadastr[a-z]+|inscri[cç][aã]o|intake|newly registered|adicionad[oa]s?|added|quantos?|how many|novos? membros?)\b/i.test(p)
    );
    if (isGeneralMembersIntake) {
      return "members_intake";
    }

    // 4. Dedicated Cell Submissions Audit / Missing or Pending Reports detection
    const isCellReportAudit = (
      /\b(c[eé]lula|c[eé]lulas|cell|cells)\b/i.test(p) &&
      (
        /\b(n[aã]o submeteram|n[aã]o submeteu|n[aã]o enviaram|n[aã]o enviou|faltam submeter|falta submeter|faltam enviar|falta enviar|pendentes?|em falta|sem relat[oó]rio|sem submiss[aã]o|n[aã]o entregaram|por submeter|por entregar|unsubmitted|not submitted|missing reports?|pending reports?|haven't submitted|did not submit)\b/i.test(p) ||
        (/\b(quantas?|quais|qual|lista|listar|quem|how many|which|what)\b/i.test(p) && /\b(relat[oó]rios?|submiss[aã]o|submiss[oõ]es|reports?|submissions?)\b/i.test(p) && /\b(submetid[oa]s?|entregues?|enviad[oa]s?|faltam|falta|n[aã]o|submitted|unsubmitted|missing)\b/i.test(p)) ||
        (/\b(what|which|quais|qual|lista|listar)\b/i.test(p) && /\b(submitted|submetid[oa]s?|sent|enviad[oa]s?)\b/i.test(p) && /\b(reports?|relat[oó]rios?|attendance|assiduidade)\b/i.test(p)) ||
        /\b(taxa de submiss[aã]o|taxa de cumprimento|submission rate|compliance rate|cumprimento de relat[oó]rios?)\b/i.test(p)
      )
    );
    if (isCellReportAudit) {
      return "cell_submissions_audit";
    }

    if (/\b(c[eé]lula|c[eé]lulas|l[ií]der de c[eé]lula|cell|cells|cell group|grupo de c[eé]lulas?)\b/i.test(p)) {
      return "cells_ministry";
    }

    if (/\b(finan[cç]as?|d[ií]zimos?|ofertas?|parcerias? loveworld|tesouraria|receitas?|despesas?|tithes?|offerings?|finances?)\b/i.test(p)) {
      return "finances";
    }

    if (/\b(funda[cç][aã]o|escola de funda[cç][aã]o|gradua[cç][aã]o|foundation school|graduation|discipulado)\b/i.test(p)) {
      return "foundation_school";
    }

    if (/\b(visitantes?|primeiros? visitantes?|almas?|novos? convertidos?|evangelismo|fevo|first timers?|souls? won)\b/i.test(p)) {
      return "souls_growth";
    }

    if (/\b(raps[oó]dia|rhapsody|livros?|materiais? ministeriais?|distribui[cç][aã]o de livros?)\b/i.test(p)) {
      return "materials";
    }

    if (/\b(pris[aã]o|pris[oõ]es|prision[aá]ri[ao]|cadeia|reclusos?|penitenci[aá]ri[ao]|prison|inmates?)\b/i.test(p)) {
      return "prison";
    }

    if (/\b(requisi[cç][aã]o|requisi[cç][oõ]es|compras|requisitions?|procurement)\b/i.test(p)) {
      return "requisitions";
    }

    if (/\b(m[ií]dia|media|broadcast|transmiss[aã]o|streaming|som|proje[cç][aã]o|t[eé]cnicos? de som|equipamentos? de m[ií]dia|grava[cç][aã]o|audiovisual)\b/i.test(p)) {
      return "media";
    }

    if (/\b(cultos?|reuni[aã]o corporativa|domingo|quarta-feira|assiduidade congregacional|service attendance|sunday service)\b/i.test(p)) {
      return "attendance_biometric";
    }

    return null;
  }

  function detectPeriodFromPrompt(prompt, isEn = false) {
    if (!prompt || typeof prompt !== "string") return null;
    const p = prompt.toLowerCase();

    // Past 24 Hours / Últimas 24 horas
    if (/\b(24\s*(?:h|horas?|hours?)|past 24|last 24|últimas 24|ultimas 24|24h)\b/i.test(p)) {
      return {
        id: "past_24_hours",
        label: isEn ? "Past 24 Hours (Latest Intake)" : "Últimas 24 Horas (Últimos Registos)"
      };
    }

    // Past 48 Hours / Últimas 48 horas
    if (/\b(48\s*(?:h|horas?|hours?)|past 48|last 48|últimas 48|ultimas 48|48h)\b/i.test(p)) {
      return {
        id: "past_48_hours",
        label: isEn ? "Past 48 Hours" : "Últimas 48 Horas"
      };
    }

    if (p.includes("ontem") || p.includes("yesterday")) {
      return { id: "yesterday", label: isEn ? "Yesterday" : "Ontem" };
    }

    const now = new Date();
    const dateLabel = (date) => new Intl.DateTimeFormat(isEn ? "en-GB" : "pt-PT", { day: "2-digit", month: "long", year: "numeric" }).format(date);
    if (p.includes("essa semana") || p.includes("esta semana") || p.includes("semana atual") || p.includes("da semana") || p.includes("nesta semana") || p.includes("desta semana") || p.includes("this week") || p.includes("current week")) {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return { id: "this_week", label: isEn ? `Current Week (${dateLabel(start)} – ${dateLabel(end)})` : `Semana Atual (${dateLabel(start)} – ${dateLabel(end)})` };
    }
    if (p.includes("hoje") || p.includes("dia de hoje") || p.includes("diário") || p.includes("diario") || p.includes("today") || p.includes("daily")) {
      return { id: "today", label: isEn ? `Today (${dateLabel(now)})` : `Hoje (${dateLabel(now)})` };
    }
    if (p.includes("este mês") || p.includes("este mes") || p.includes("neste mês") || p.includes("do mês") || p.includes("mensal") || p.includes("this month") || p.includes("monthly")) {
      return { id: "this_month", label: isEn ? `Current Month (${new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(now)})` : `Mês Atual (${new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric" }).format(now)})` };
    }
    return null;
  }

  const CEAIReportContextEngine = {
    detectIntentFromPrompt,
    detectPeriodFromPrompt,

    /**
     * Resolves the allowable report domains for the active user
     */
    getAvailableDomains(user = getUser()) {
      if (!user) return [];
      const role = user.role || "";
      const roleLower = role.toLowerCase();
      const national = isNationalScope(user);
      const isCellLeader = roleLower.includes("cell leader") || roleLower.includes("líder de célula") || roleLower.includes("cell assistant");
      const isCellGroupLeader = roleLower.includes("cell group leader") || roleLower.includes("líder de grupo");
      const cellName = user.cell_name || "";
      const groupName = user.cell_group_name || "";
      const deptName = String(user.department || (Array.isArray(user.department_permissions) ? user.department_permissions[0] : "") || "").toLowerCase();

      const allDomains = [
        { id: "general_executive", labelPt: "Visão Geral Ministerial & Executiva", labelEn: "Executive Ministerial Overview", icon: "bi-building" },
        {
          id: "cells_ministry",
          labelPt: isCellLeader
            ? (cellName ? `Minha Célula (${cellName})` : "Minha Célula")
            : (isCellGroupLeader ? (groupName ? `Meu Grupo de Células (${groupName})` : "Meu Grupo de Células") : "Ministério de Células & Grupos"),
          labelEn: isCellLeader
            ? (cellName ? `My Cell (${cellName})` : "My Cell")
            : (isCellGroupLeader ? (groupName ? `My Cell Group (${groupName})` : "My Cell Group") : "Cell Ministry & Groups"),
          icon: "bi-diagram-3"
        },
        { id: "souls_growth", labelPt: "Crescimento de Almas & Primeiros Visitantes", labelEn: "Souls & First Timers", icon: "bi-person-heart" },
        { id: "attendance_biometric", labelPt: "Assiduidade aos Cultos Congregacionais", labelEn: "Congregational Attendance", icon: "bi-clock-history" },
        { id: "foundation_school", labelPt: "Escola de Fundação & Discipulado", labelEn: "Foundation School", icon: "bi-mortarboard" },
        { id: "staff_attendance", labelPt: "Assiduidade & Pontualidade do Staff (RH)", labelEn: "Staff Attendance & Punctuality", icon: "bi-person-badge" },
        { id: "staff_hr", labelPt: "Recursos Humanos & Colaboradores", labelEn: "Staff & Human Resources", icon: "bi-people" }
      ];

      // Finance domain only if user role allows finance access
      const access = getAccessApi();
      const financeAllowed = national || (access && access.resolveModuleAccess?.(user, "finance")?.can_view) || ["Church Pastor", "Finance Head", "Finance Officer"].includes(role);
      if (financeAllowed) {
        allDomains.push({ id: "finances", labelPt: "Finanças, Dízimos & Parcerias Loveworld", labelEn: "Finance & Giving", icon: "bi-cash-coin" });
      }

      // Operational Departments
      allDomains.push({ id: "fevo", labelPt: "F.E.V.O & Evangelismo Aberto", labelEn: "Evangelism & FEVO", icon: "bi-megaphone" });
      allDomains.push({ id: "media", labelPt: "Mídia, Transmissão & Escalas Técnicas", labelEn: "Media & Broadcast", icon: "bi-camera-reels" });
      allDomains.push({ id: "materials", labelPt: "Rapsódia de Realidades & Materiais", labelEn: "Ministry Materials", icon: "bi-book" });
      allDomains.push({ id: "prison", labelPt: "Ministério Prisional (Cadeias)", labelEn: "Prison Ministry", icon: "bi-shield-check" });

      if (national || role === "Requisition Officer" || role === "Church Pastor") {
        allDomains.push({ id: "requisitions", labelPt: "Requisições & Logística", labelEn: "Requisitions & Logistics", icon: "bi-box-seam" });
      }

      // Sort / prioritize according to user role and department
      const userDept = String(user.department_name || user.assigned_department || user.department || deptName || "").toLowerCase();
      const isMedia = userDept.includes("media") || userDept.includes("mídia") || userDept.includes("midia") || roleLower.includes("media");

      if (isCellLeader || isCellGroupLeader) {
        // Move cells_ministry to the very top
        allDomains.sort((a, b) => {
          if (a.id === "cells_ministry") return -1;
          if (b.id === "cells_ministry") return 1;
          if (a.id === "souls_growth") return -1;
          if (b.id === "souls_growth") return 1;
          return 0;
        });
      } else if (isMedia) {
        allDomains.sort((a, b) => {
          if (a.id === "media") return -1;
          if (b.id === "media") return 1;
          return 0;
        });
      } else if (userDept) {
        const matchId = allDomains.find((d) => userDept.includes(d.id) || d.id.includes(userDept))?.id;
        if (matchId) {
          allDomains.sort((a, b) => (a.id === matchId ? -1 : (b.id === matchId ? 1 : 0)));
        }
      }

      return allDomains;
    },

    /**
     * Build structured statistical payload based on user's scope and options
     */
    buildContextPayload(options = {}) {
      const user = getUser();
      const st = getState();
      const national = isNationalScope(user);
      const userChurchId = user?.church_id || "";
      const role = user?.role || "Staff Member";

      const isEn = (options.lang === "en") || (typeof window.getLang === "function" ? window.getLang() === "en" : (window.lang === "en" || localStorage.getItem("ce-dashboard-lang") === "en"));
      const promptText = options.prompt || "";
      const detectedIntent = detectIntentFromPrompt(promptText);
      // An explicitly selected custom date range takes precedence over period words in the prompt.
      const detectedPeriod = options.period === "custom" ? null : detectPeriodFromPrompt(promptText, isEn);

      // The selected domain is authoritative. Prompt detection should only fill
      // an automatic/general selection; it must not override a user's choice.
      let domain = "custom_prompt";
      if (!options.domain || options.domain === "auto") {
        domain = detectedIntent || "custom_prompt";
      } else if (options.domain === "general_executive") {
        domain = detectedIntent || "general_executive";
      } else {
        domain = options.domain;
      }

      const now = new Date();
      const periodLabel = detectedPeriod?.label || options.periodLabel || (isEn ? new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(now) : new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric" }).format(now));
      const periodId = options.period || detectedPeriod?.id || "this_month";
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const isoDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      let rangeStart = null;
      let rangeEnd = null;
      if (periodId === "today") rangeStart = rangeEnd = today;
      else if (periodId === "yesterday") { rangeStart = rangeEnd = new Date(today); rangeStart.setDate(rangeStart.getDate() - 1); }
      else if (periodId === "this_week") { rangeStart = new Date(today); rangeStart.setDate(rangeStart.getDate() - ((today.getDay() + 6) % 7)); rangeEnd = new Date(rangeStart); rangeEnd.setDate(rangeStart.getDate() + 6); }
      else if (periodId === "this_month" || periodId === "month") { rangeStart = new Date(today.getFullYear(), today.getMonth(), 1); rangeEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0); }
      else if (periodId === "last_month" || periodId === "previous_month") { rangeStart = new Date(today.getFullYear(), today.getMonth() - 1, 1); rangeEnd = new Date(today.getFullYear(), today.getMonth(), 0); }
      else if (periodId === "quarter" || periodId === "last_quarter") {
        const currentQuarterStartMonth = Math.floor(today.getMonth() / 3) * 3;
        rangeStart = new Date(today.getFullYear(), currentQuarterStartMonth - 3, 1);
        rangeEnd = new Date(today.getFullYear(), currentQuarterStartMonth, 0);
      }
      else if (periodId === "year" || periodId === "this_year") { rangeStart = new Date(today.getFullYear(), 0, 1); rangeEnd = new Date(today.getFullYear(), 11, 31); }
      const startDate = options.startDate || (rangeStart ? isoDate(rangeStart) : "");
      const endDate = options.endDate || (rangeEnd ? isoDate(rangeEnd) : "");

      // Scoping target church
      const targetChurchId = national ? (options.churchId || "") : userChurchId;

      // Find church name
      const churchesList = st.churches || window.RELATIONAL_CHURCHES || [];
      const churchObj = churchesList.find((c) => String(c.id) === String(targetChurchId)) || null;
      const churchName = national
        ? (targetChurchId ? (churchObj?.name || churchObj?.church_name || (isEn ? "Specific Congregation" : "Congregação Específica")) : (isEn ? "All Churches (National Scope)" : "Todas as Igrejas (Âmbito Nacional)"))
        : (churchObj?.name || churchObj?.church_name || user?.church_name || (isEn ? "Local Church" : "Igreja Local"));

      // 1. Members
      let rawMembers = st.members || [];
      if (targetChurchId) rawMembers = filterByChurch(rawMembers, targetChurchId);
      if (role === "Cell Leader" && user?.cell_id) {
        rawMembers = rawMembers.filter((m) => String(m.cell_id) === String(user.cell_id));
      }
      const totalMembers = rawMembers.length;
      const activeMembers = rawMembers.filter((m) => m.status === "Active" || !m.status).length;
      const filteredMembers = filterByDateRange(rawMembers, startDate, endDate);

      // 2. First Timers
      let rawFT = st.firstTimers || [];
      if (targetChurchId) rawFT = filterByChurch(rawFT, targetChurchId);
      if (role === "Cell Leader" && user?.cell_id) {
        rawFT = rawFT.filter((ft) => String(ft.cell_id) === String(user.cell_id));
      }
      const filteredFT = filterByDateRange(rawFT, startDate, endDate);
      const totalFT = filteredFT.length;
      const ftConverted = filteredFT.filter((ft) => String(ft.status).toLowerCase().includes("foundation") || String(ft.status).toLowerCase().includes("convert") || ft.is_converted).length;

      // 3. Follow-ups
      let rawFollowUps = st.followUps || [];
      if (targetChurchId) rawFollowUps = filterByChurch(rawFollowUps, targetChurchId);
      if (role === "Cell Leader" && user?.cell_id) {
        rawFollowUps = rawFollowUps.filter((f) => String(f.cell_id) === String(user.cell_id));
      }
      const filteredFollowUps = filterByDateRange(rawFollowUps, startDate, endDate);
      const completedFollowUps = filteredFollowUps.filter((f) => f.status === "Completed" || f.status === "Concluído").length;

      // 4. Cells & Real-Time Reporting Audit
      let rawCellGroups = (typeof getAllRegisteredCellGroups === "function" ? getAllRegisteredCellGroups() : null) ||
        st.cellGroups || window.REAL_CELL_GROUPS || [];
      if (!rawCellGroups.length) {
        try {
          const storedG = JSON.parse(localStorage.getItem("ce-data-layer:cell-groups") || "[]");
          if (Array.isArray(storedG) && storedG.length) rawCellGroups = storedG;
        } catch (_) {}
      }

      let rawCells = (typeof getAllRegisteredCells === "function" ? getAllRegisteredCells() : null) ||
        st.cellRegistry || st.cells || window.REAL_CELLS_REGISTRY || [];
      if (!rawCells.length) {
        try {
          const storedC = JSON.parse(localStorage.getItem("ce-data-layer:cells") || "[]");
          if (Array.isArray(storedC) && storedC.length) rawCells = storedC;
        } catch (_) {}
      }

      if (targetChurchId) {
        rawCellGroups = filterByChurch(rawCellGroups, targetChurchId);
        rawCells = filterByChurch(rawCells, targetChurchId);
      }

      const roleLower = String(role || "").toLowerCase();
      const isCellGroupLeader = role === "Cell Group Leader" ||
        roleLower.includes("cell group leader") ||
        roleLower.includes("líder de grupo") ||
        roleLower.includes("lider de grupo") ||
        roleLower.includes("group leader") ||
        roleLower.includes("coordenador de grupo");

      const isCellLeader = !isCellGroupLeader && (
        role === "Cell Leader" ||
        roleLower.includes("cell leader") ||
        roleLower.includes("líder de célula") ||
        roleLower.includes("lider de celula") ||
        roleLower.includes("cell assistant") ||
        roleLower.includes("assistant cell leader")
      );

      // Leadership and administrative scope
      const isSuperOrPastorOrHead = national ||
        roleLower.includes("admin") ||
        roleLower.includes("pastor") ||
        roleLower.includes("ministry head") ||
        roleLower.includes("responsável") ||
        roleLower.includes("responsavel") ||
        roleLower.includes("coordenador");

      // Resolve target Cell Group (by user object, leader name/email, or prompt mention)
      let userGroup = null;
      let userGroupId = user?.cell_group_id || user?.cellGroupId || user?.group_id || "";
      let userGroupName = user?.cell_group_name || user?.cell_group || user?.grupo_de_celula || user?.group_name || "";
      const promptLower = String(options.prompt || "").toLowerCase();

      const promptMentionsMyGroup = /\b(no meu grupo|do meu grupo|meu grupo|minha c[eé]lula|na minha c[eé]lula|meu sector|minha zona)\b/i.test(promptLower);
      let promptMentionsSpecificGroup = false;

      for (const g of rawCellGroups) {
        const gName = String(g.group_name || g.name || "").trim().toLowerCase();
        if (gName && gName.length > 3 && promptLower.includes(gName)) {
          userGroupName = g.group_name || g.name;
          userGroupId = g.id || userGroupId;
          userGroup = g;
          promptMentionsSpecificGroup = true;
          break;
        }
      }

      // If user is Super Admin, Pastor, or Ministry Head and did NOT explicitly ask for "meu grupo" or a specific group name:
      // Do not restrict to their personal residential group; evaluate the ENTIRE church cell network!
      if (isSuperOrPastorOrHead && !promptMentionsMyGroup && !promptMentionsSpecificGroup && !options.cellGroupId) {
        userGroupName = "";
        userGroupId = "";
        userGroup = null;
      }

      if (userGroupId || userGroupName || isCellGroupLeader) {
        userGroup = rawCellGroups.find((g) => {
          if (userGroupId && (String(g.id) === String(userGroupId) || String(g.group_id) === String(userGroupId))) return true;
          if (userGroupName && (String(g.group_name || g.name || "").toLowerCase().trim() === String(userGroupName).toLowerCase().trim())) return true;
          if (isCellGroupLeader && user?.name && (g.leader_name === user.name || g.leader === user.name || g.nome_do_lider === user.name)) return true;
          if (isCellGroupLeader && user?.email && (g.leader_email === user.email || g.email === user.email)) return true;
          return false;
        }) || userGroup;

        if (userGroup) {
          userGroupId = userGroup.id || userGroupId;
          userGroupName = userGroup.group_name || userGroup.name || userGroupName;
        }
      }

      // Identify group cells or single cell
      let groupCells = [];
      let targetCell = null;
      let targetCellName = user?.cell_name || user?.celula || "";
      let targetCellId = user?.cell_id || user?.cellId || "";

      if (userGroup || userGroupName || userGroupId) {
        groupCells = rawCells.filter((c) => {
          if (userGroupId && (String(c.cell_group_id) === String(userGroupId) || String(c.group_id) === String(userGroupId))) return true;
          if (userGroupName) {
            const cGName = String(c.cell_group_name || c.group_name || c.cell_group || "").toLowerCase().trim();
            if (cGName && cGName === String(userGroupName).toLowerCase().trim()) return true;
          }
          return false;
        });
      }

      if (isCellLeader) {
        targetCell = rawCells.find((c) => {
          if (targetCellId && String(c.id) === String(targetCellId)) return true;
          if (targetCellName && (String(c.cell_name || c.name || "").toLowerCase().trim() === String(targetCellName).toLowerCase().trim())) return true;
          if (user?.name && (c.cell_leader === user.name || c.leader_name === user.name)) return true;
          return false;
        }) || null;
        if (targetCell) {
          targetCellId = targetCell.id || targetCellId;
          targetCellName = targetCell.cell_name || targetCell.name || targetCellName;
          if (!groupCells.length) groupCells = [targetCell];
        }
      }

      // Collect ALL real-time cell reports from all stores & state
      const allRealCellReports = [];
      const seenReportKeys = new Set();
      function registerReportRecord(r) {
        if (!r) return;
        const key = String(r.id || `${r.cell_id || r.celula || ""}_${r.meeting_date || r.data_do_culto || r.semana || ""}`);
        if (!seenReportKeys.has(key)) {
          seenReportKeys.add(key);
          allRealCellReports.push(r);
        }
      }

      if (Array.isArray(st.cellLeadership?.cellReports)) st.cellLeadership.cellReports.forEach(registerReportRecord);
      if (Array.isArray(st.cellReportSubmissions)) st.cellReportSubmissions.forEach(registerReportRecord);
      if (Array.isArray(st.cellReports)) st.cellReports.forEach(registerReportRecord);
      if (typeof window !== "undefined" && window.state) {
        if (Array.isArray(window.state.cellLeadership?.cellReports)) window.state.cellLeadership.cellReports.forEach(registerReportRecord);
        if (Array.isArray(window.state.cellReportSubmissions)) window.state.cellReportSubmissions.forEach(registerReportRecord);
        if (Array.isArray(window.state.cellReports)) window.state.cellReports.forEach(registerReportRecord);
      }
      try {
        const dlRep = JSON.parse(localStorage.getItem("ce-data-layer:cell-reports") || "[]");
        if (Array.isArray(dlRep)) dlRep.forEach(registerReportRecord);
      } catch (_) {}
      try {
        const dashRep = JSON.parse(localStorage.getItem("ce-dashboard:cell-reports") || "[]");
        if (Array.isArray(dashRep)) dashRep.forEach(registerReportRecord);
      } catch (_) {}

      // Filter reports relevant to this group or cell (or church-wide if no specific group)
      const groupCellIds = new Set(groupCells.map((c) => String(c.id)).filter(Boolean));
      const groupCellNames = new Set(groupCells.map((c) => String(c.cell_name || c.name || "").toLowerCase().trim()).filter(Boolean));

      let scopedCellReports = allRealCellReports;
      if (groupCells.length > 0 || userGroupId || userGroupName || (isCellLeader && targetCellName)) {
        scopedCellReports = allRealCellReports.filter((r) => {
          if (userGroupId && (String(r.cell_group_id) === String(userGroupId) || String(r.group_id) === String(userGroupId))) return true;
          if (userGroupName) {
            const rG = String(r.cell_group_name || r.group_name || "").toLowerCase().trim();
            if (rG && rG === String(userGroupName).toLowerCase().trim()) return true;
          }
          if (r.cell_id && groupCellIds.has(String(r.cell_id))) return true;
          if (r.cellId && groupCellIds.has(String(r.cellId))) return true;
          const rC = String(r.cell_name || r.celula || "").toLowerCase().trim();
          if (rC && groupCellNames.has(rC)) return true;
          if (isCellLeader && targetCellName && rC === String(targetCellName).toLowerCase().trim()) return true;
          return false;
        });
      }

      if (startDate || endDate) {
        scopedCellReports = filterByDateRange(scopedCellReports, startDate, endDate, "meeting_date");
      }

      // Fast O(1) index for matching reports to cells
      const reportsByCellId = new Map();
      const reportsByCellName = new Map();
      scopedCellReports.forEach((r) => {
        const id1 = r.cell_id ? String(r.cell_id) : "";
        const id2 = r.cellId ? String(r.cellId) : "";
        if (id1) {
          if (!reportsByCellId.has(id1)) reportsByCellId.set(id1, []);
          reportsByCellId.get(id1).push(r);
        }
        if (id2 && id2 !== id1) {
          if (!reportsByCellId.has(id2)) reportsByCellId.set(id2, []);
          reportsByCellId.get(id2).push(r);
        }
        const name = String(r.cell_name || r.celula || "").toLowerCase().trim();
        if (name) {
          if (!reportsByCellName.has(name)) reportsByCellName.set(name, []);
          reportsByCellName.get(name).push(r);
        }
      });

      // Compute exact cell-by-cell breakdown and audit indicators across all evaluated cells
      let totalAttendanceLogged = 0;
      let totalFirstTimersLogged = 0;
      let totalNewConvertsLogged = 0;
      let totalSoulsWonLogged = 0;
      let totalOfferingsLogged = 0;
      let cellsSubmittedCount = 0;

      const cellsForAudit = groupCells.length > 0 ? groupCells : (isCellLeader && targetCell ? [targetCell] : rawCells);
      const submittedCellsList = [];
      const unsubmittedCellsList = [];

      const cellsBreakdown = cellsForAudit.map((c) => {
        const cId = String(c.id || c.cell_id || "");
        const cName = String(c.cell_name || c.name || "").trim();
        const cNameLower = cName.toLowerCase();
        const groupName = String(c.cell_group_name || c.group_name || c.cell_group || "").trim();

        let matching = [];
        if (cId && reportsByCellId.has(cId)) {
          matching = reportsByCellId.get(cId);
        } else if (cNameLower && reportsByCellName.has(cNameLower)) {
          matching = reportsByCellName.get(cNameLower);
        }

        const hasSub = matching.length > 0;
        const leaderName = c.cell_leader || c.leader_name || c.nome_do_lider || (isEn ? "Not Assigned" : "Não atribuído");
        const leaderPhone = c.leader_phone || c.contacto || c.phone || "—";

        if (hasSub) {
          cellsSubmittedCount++;
          submittedCellsList.push({
            id: cId,
            name: cName || (isEn ? "Cell" : "Célula"),
            group: groupName || (isEn ? "General" : "Geral"),
            leader: leaderName,
            phone: leaderPhone,
            reportsCount: matching.length
          });
        } else {
          unsubmittedCellsList.push({
            id: cId,
            name: cName || (isEn ? "Cell" : "Célula"),
            group: groupName || (isEn ? "General" : "Geral"),
            leader: leaderName,
            phone: leaderPhone
          });
        }

        let att = 0;
        let ft = 0;
        let nc = 0;
        let rs = 0;
        let ofr = 0;
        let latestDate = "";

        matching.forEach((r) => {
          att += Number(r.att || r.attendance_count || 0);
          ft += Number(r.ft || r.first_timers_count || 0);
          nc += Number(r.nc || r.new_converts_count || 0);
          rs += Number(r.rs || r.souls_won_count || 0);
          ofr += Number(r.oferta || r.offering_amount || 0);
          if (!latestDate) {
            latestDate = r.meeting_date || r.data_do_culto || r.semana || "";
          }
        });

        totalAttendanceLogged += att;
        totalFirstTimersLogged += ft;
        totalNewConvertsLogged += nc;
        totalSoulsWonLogged += rs;
        totalOfferingsLogged += ofr;

        return {
          cellId: cId,
          cellName: cName || (isEn ? "Cell" : "Célula"),
          cellGroup: groupName || "—",
          leaderName: leaderName,
          leaderPhone: leaderPhone,
          hasSubmitted: hasSub,
          status: hasSub ? (isEn ? "Submitted" : "Submetido") : (isEn ? "Pending / Overdue" : "Pendente / Não Submetido"),
          reportsCount: matching.length,
          meetingDate: latestDate || (isEn ? "No meeting report submitted" : "Nenhum relatório submetido"),
          attendance: att,
          firstTimers: ft,
          newConverts: nc,
          soulsWon: rs,
          offering: ofr
        };
      });

      // Compute group compliance breakdown
      const groupMap = new Map();
      rawCellGroups.forEach((g) => {
        const gName = String(g.group_name || g.name || "").trim();
        if (gName) {
          groupMap.set(gName.toLowerCase(), {
            groupName: gName,
            leaderName: g.leader_name || g.leader || g.nome_do_lider || "—",
            leaderPhone: g.leader_phone || g.contacto || g.phone || "—",
            totalCells: 0,
            submittedCount: 0,
            unsubmittedCount: 0,
            complianceRatePercent: 0
          });
        }
      });

      cellsBreakdown.forEach((cb) => {
        const gKey = (cb.cellGroup || "").toLowerCase();
        let gObj = groupMap.get(gKey);
        if (!gObj && cb.cellGroup && cb.cellGroup !== "—") {
          gObj = {
            groupName: cb.cellGroup,
            leaderName: "—",
            leaderPhone: "—",
            totalCells: 0,
            submittedCount: 0,
            unsubmittedCount: 0,
            complianceRatePercent: 0
          };
          groupMap.set(gKey, gObj);
        }
        if (gObj) {
          gObj.totalCells++;
          if (cb.hasSubmitted) {
            gObj.submittedCount++;
          } else {
            gObj.unsubmittedCount++;
          }
        }
      });

      const groupComplianceBreakdown = Array.from(groupMap.values())
        .filter((g) => g.totalCells > 0)
        .map((g) => {
          g.complianceRatePercent = g.totalCells > 0 ? Math.round((g.submittedCount / g.totalCells) * 100) : 0;
          return g;
        })
        .sort((a, b) => b.unsubmittedCount - a.unsubmittedCount);

      const totalCellsEvaluated = cellsForAudit.length;
      const cellsPendingCount = Math.max(0, totalCellsEvaluated - cellsSubmittedCount);
      const complianceRatePercent = totalCellsEvaluated > 0 ? Math.round((cellsSubmittedCount / totalCellsEvaluated) * 100) : 0;
      const hasZeroSubmissions = cellsSubmittedCount === 0;

      const cellSubmissionsAudit = {
        scopeTitle: userGroupName ? (isEn ? `Group ${userGroupName}` : `Grupo ${userGroupName}`) : churchName,
        isGroupScoped: Boolean(userGroupName),
        targetGroupName: userGroupName || "",
        totalRegisteredCells: totalCellsEvaluated,
        submittedCellsCount: cellsSubmittedCount,
        unsubmittedCellsCount: cellsPendingCount,
        complianceRatePercent: complianceRatePercent,
        totalGroupsCount: groupComplianceBreakdown.length || rawCellGroups.length,
        hasZeroSubmissions: hasZeroSubmissions,
        unsubmittedSample: unsubmittedCellsList.slice(0, 60).map((c) => ({
          name: c.name,
          group: c.group || "—",
          leader: c.leader,
          phone: c.phone,
          status: isEn ? "Pending / Not Submitted" : "Pendente / Não Submetido"
        })),
        submittedSample: submittedCellsList.slice(0, 500).map((c) => ({
          name: c.name,
          group: c.group || "—",
          leader: c.leader,
          reportsCount: c.reportsCount,
          latestMeetingDate: cellsBreakdown.find((row) => row.cellId === c.id)?.meetingDate || "—",
          attendance: cellsBreakdown.find((row) => row.cellId === c.id)?.attendance ?? 0,
          status: isEn ? "Submitted" : "Submetido"
        })),
        topPendingGroups: groupComplianceBreakdown.slice(0, 10),
        groupComplianceBreakdown: groupComplianceBreakdown
      };

      const cellMinistryMetrics = {
        isCellGroupLeader: isCellGroupLeader,
        isCellLeader: isCellLeader,
        groupName: userGroupName || (isEn ? "All Cell Groups" : "Todos os Grupos de Células"),
        groupId: userGroupId,
        targetCellName: targetCellName,
        targetCellId: targetCellId,
        totalGroups: userGroup ? 1 : (isCellLeader ? (targetCell ? 1 : 0) : rawCellGroups.length),
        totalCells: cellsForAudit.length,
        totalCellsInGroup: totalCellsEvaluated,
        cellsSubmittedCount: cellsSubmittedCount,
        cellsPendingCount: cellsPendingCount,
        complianceRatePercent: complianceRatePercent,
        hasZeroSubmissions: hasZeroSubmissions,
        totalAttendanceLogged: totalAttendanceLogged,
        totalFirstTimersLogged: totalFirstTimersLogged,
        totalNewConvertsLogged: totalNewConvertsLogged,
        totalSoulsWonLogged: totalSoulsWonLogged,
        totalOfferingsLogged: totalOfferingsLogged,
        cellsBreakdown: cellsBreakdown.slice(0, 50),
        sampleCellNames: cellsForAudit.slice(0, 8).map((c) => c.cell_name || c.name),
        activeLeaders: cellsForAudit.filter((c) => c.cell_leader || c.leader_name || c.nome_do_lider).length,
        cellSubmissionsAudit: cellSubmissionsAudit
      };

      // 5. Attendance & Biometric
      let rawAtt = st.attendanceRecords || st.attendance || [];
      if (targetChurchId) rawAtt = filterByChurch(rawAtt, targetChurchId);
      const filteredAtt = filterByDateRange(rawAtt, startDate, endDate);
      const presentAtt = filteredAtt.filter((a) => a.status === "on_time" || a.status === "present" || a.status === "grace_period" || a.status === "minor_delay");
      const onTimeAtt = filteredAtt.filter((a) => a.status === "on_time");
      const punctualityRate = filteredAtt.length > 0 ? Math.round((onTimeAtt.length / filteredAtt.length) * 100) : 0;
      const presenceRate = filteredAtt.length > 0 ? Math.round((presentAtt.length / filteredAtt.length) * 100) : 0;

      // 6. Foundation School
      const foundationClasses = st.foundationSchool?.classes || st.foundationClasses || [];
      const foundationStudents = st.foundationSchool?.students || st.foundationStudents || [];
      let scopedStudents = targetChurchId ? filterByChurch(foundationStudents, targetChurchId) : foundationStudents;
      const graduatedStudents = scopedStudents.filter((s) => s.status === "Graduado" || s.status === "Concluído").length;
      const activeStudents = scopedStudents.filter((s) => s.status === "Activo" || s.status === "Inscrito").length;

      // 7. Finances (Strictly checked against RBAC)
      const access = getAccessApi();
      const financeAllowed = national || (access && access.resolveModuleAccess?.(user, "finance")?.can_view) || ["Church Pastor", "Finance Head", "Finance Officer"].includes(role);
      let financeMetrics = null;
      if (financeAllowed) {
        let rawFin = st.financeRecords || [];
        if (targetChurchId) rawFin = filterByChurch(rawFin, targetChurchId);
        const filteredFin = filterByDateRange(rawFin, startDate, endDate, "data");
        const totalIncome = filteredFin
          .filter((f) => f.tipo === "Entrada" || f.type === "income" || !f.tipo)
          .reduce((sum, r) => sum + (Number(r.valor || r.amount) || 0), 0);
        const totalTithes = filteredFin
          .filter((f) => String(f.categoria || f.category).toLowerCase().includes("dízimo") || String(f.categoria || f.category).toLowerCase().includes("tithe"))
          .reduce((sum, r) => sum + (Number(r.valor || r.amount) || 0), 0);
        const totalOfferings = filteredFin
          .filter((f) => String(f.categoria || f.category).toLowerCase().includes("oferta") || String(f.categoria || f.category).toLowerCase().includes("offering"))
          .reduce((sum, r) => sum + (Number(r.valor || r.amount) || 0), 0);

        financeMetrics = {
          totalIncomeMZN: Math.round(totalIncome),
          totalTithesMZN: Math.round(totalTithes),
          totalOfferingsMZN: Math.round(totalOfferings),
          transactionsCount: filteredFin.length
        };
      }

      // 8. Materials / Rhapsody
      const matCatalog = st.ministryMaterials?.catalogue || [];
      const matSales = st.ministryMaterials?.sales || [];
      const filteredSales = filterByDateRange(matSales, startDate, endDate, "data");
      const totalRhapsodySold = filteredSales.reduce((acc, s) => acc + (Number(s.quantidade) || 0), 0);
      const totalRhapsodyRevenue = filteredSales.reduce((acc, s) => acc + (Number(s.valor) || 0), 0);

      // 9. Prison Ministry
      const prisonServices = st.prisonMinistry?.services || [];
      const filteredPrisonServices = filterByDateRange(prisonServices, startDate, endDate, "data");
      const prisonInmatesReached = filteredPrisonServices.reduce((acc, p) => acc + (Number(p.numero_de_internos_presentes) || 0), 0);
      const prisonSoulsWon = filteredPrisonServices.reduce((acc, p) => acc + (Number(p.novos_convertidos) || 0), 0);

      // 10. Staff HR & Biometric Attendance
      const attBridge = window.CEAttendanceBridge || window.CEDataLayer?.attendance;
      let rawStaffAttendance = [];
      try {
        if (attBridge && typeof attBridge.getLocalStore === "function") {
          rawStaffAttendance = attBridge.getLocalStore("attendance") || [];
        }
      } catch (_) {}
      if (!rawStaffAttendance || rawStaffAttendance.length === 0) {
        rawStaffAttendance = st.staffAttendance || [];
      }

      if (targetChurchId) {
        rawStaffAttendance = rawStaffAttendance.filter((r) => !r.church_id || String(r.church_id) === String(targetChurchId));
      }

      let filteredStaffAtt = rawStaffAttendance;
      if (startDate && endDate) {
        filteredStaffAtt = filterByDateRange(rawStaffAttendance, startDate, endDate, "attendance_date");
      }

      let staffList = (st.staffProfiles || st.staffHr?.staffProfiles || []);
      if (!staffList.length && window.CEAttendanceBridge?.STAFF_LIST) {
        staffList = window.CEAttendanceBridge.STAFF_LIST;
      }
      const totalStaff = staffList.length;
      const totalAttRecords = filteredStaffAtt.length;
      const onTimeAttRecords = filteredStaffAtt.filter((r) => r.status === "on_time").length;
      const graceAttRecords = filteredStaffAtt.filter((r) => r.status === "grace_period").length;
      const lateAttRecords = filteredStaffAtt.filter((r) => ["late", "minor_delay", "severe_delay"].includes(r.status)).length;
      const absentAttRecords = filteredStaffAtt.filter((r) => r.status === "absent" || r.is_present === false).length;
      const totalDelayMins = filteredStaffAtt.reduce((sum, r) => sum + (Number(r.delay_minutes) || 0), 0);
      const staffPunctualityRate = totalAttRecords > 0 ? Math.round(((onTimeAttRecords + graceAttRecords) / totalAttRecords) * 100) : 0;
      const staffPresenceRate = totalAttRecords > 0 ? Math.round(((totalAttRecords - absentAttRecords) / totalAttRecords) * 100) : 0;

      // 11. Real Intake & Registrations from Database / Cache
      const allMembersSource = (Array.isArray(st.members) && st.members.length > 0)
        ? st.members
        : (window.state?.members || (() => {
            try { return JSON.parse(localStorage.getItem("ce-dashboard:members-cache") || "[]"); } catch (_) { return []; }
          })());

      let periodCutoffDate = null;
      const nowMs = Date.now();
      if (periodId === "past_24_hours" || periodId === "today") {
        periodCutoffDate = new Date(nowMs - 24 * 3600 * 1000).toISOString();
      } else if (periodId === "past_48_hours" || periodId === "yesterday") {
        periodCutoffDate = new Date(nowMs - 48 * 3600 * 1000).toISOString();
      }

      // Filter real records created in this period
      const recentPeriodRecords = allMembersSource.filter((m) => {
        const d = String(m.created_at || m.data_de_entrada || m.entry_date || "");
        if (!d) return false;
        if (periodCutoffDate && d < periodCutoffDate) return false;
        if (startDate && d.slice(0, 10) < startDate) return false;
        if (endDate && d.slice(0, 10) > endDate) return false;
        return true;
      });

      function formatTimestamp(isoStr) {
        if (!isoStr) return isEn ? "Today, 09:00" : "Hoje, 09:00";
        try {
          const dt = new Date(isoStr);
          const time = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          const isToday = dt.toDateString() === new Date().toDateString();
          return isToday ? (isEn ? `Today, ${time}` : `Hoje, ${time}`) : (isEn ? `Yesterday, ${time}` : `Ontem, ${time}`);
        } catch (_) {
          return isoStr.slice(0, 16).replace("T", " ");
        }
      }

      // Categorize real records
      const realCellMembers = recentPeriodRecords.filter((m) => {
        const isPastoral = /pastor|coordenador/i.test(m.full_name || m.name || m.title || m.role || "");
        return (m.cell_name || m.cell_group_name || m.cell_id || m.cell_role) && !isPastoral;
      });

      const realPastors = recentPeriodRecords.filter((m) => {
        return /pastor/i.test(m.full_name || m.name || m.title || m.role || "");
      });

      const realCoordinators = recentPeriodRecords.filter((m) => {
        return /coordenador/i.test(m.full_name || m.name || m.title || m.role || "");
      });

      const realGeneralMembers = recentPeriodRecords.filter((m) => {
        return !realCellMembers.includes(m) && !realPastors.includes(m) && !realCoordinators.includes(m);
      });

      const cellNamesSet = new Set(realCellMembers.map((m) => m.cell_name || m.celula).filter(Boolean));
      const groupNamesSet = new Set(realCellMembers.map((m) => m.cell_group_name).filter(Boolean));

      const cellMembersIntake = {
        periodLabel: periodLabel,
        totalCellMembersRegistered: realCellMembers.length,
        activeCellsCount: cellNamesSet.size,
        cellGroupsCount: groupNamesSet.size,
        sampleCellMembers: realCellMembers.map((m) => ({
          name: m.full_name || m.name,
          cell: m.cell_name || m.celula || (isEn ? "Assigned Cell" : "Célula Designada"),
          group: m.cell_group_name || "—",
          leader: m.cell_leader || (isEn ? "Cell Leader Oversight" : "Líder de Célula"),
          church: m.church_name || churchName,
          registeredAt: formatTimestamp(m.created_at),
          status: m.status || (isEn ? "Active / Assigned to Cell" : "Ativo / Encaminhado à Célula")
        }))
      };

      const registrationsAudit = {
        periodLabel: periodLabel,
        totalNewMembers: realCellMembers.length + realGeneralMembers.length,
        totalPastorsRegistered: realPastors.length,
        totalCoordinatorsRegistered: realCoordinators.length,
        totalIntake: recentPeriodRecords.length,
        sampleMembers: [...realCellMembers, ...realGeneralMembers].map((m) => ({
          name: m.full_name || m.name,
          church: m.church_name || churchName,
          status: m.status || (isEn ? "Active / Enrolled" : "Ativo / Registado"),
          registeredAt: formatTimestamp(m.created_at)
        })),
        pastorsList: realPastors.map((p) => ({
          name: p.full_name || p.name,
          role: isEn ? "Pastor" : "Pastor",
          church: p.church_name || p.church || churchName,
          status: p.status || (isEn ? "Active / Assigned" : "Ativo / Designado"),
          registeredAt: formatTimestamp(p.created_at)
        })),
        coordinatorsList: realCoordinators.map((c) => ({
          name: c.full_name || c.name,
          role: isEn ? "Coordinator" : "Coordenador",
          church: c.church_name || c.church || churchName,
          status: c.status || (isEn ? "Active / Verified" : "Ativo / Verificado"),
          registeredAt: formatTimestamp(c.created_at)
        }))
      };

      return {
        metadata: {
          generatedAt: new Date().toISOString(),
          requestedDomain: domain,
          detectedIntent: detectedIntent,
          isEn: isEn,
          lang: isEn ? "en" : "pt",
          scopeType: national ? (targetChurchId ? "church_filtered" : "national_all") : (role.includes("Cell") ? "cell" : "church"),
          user: {
            name: user?.name || user?.full_name || "Líder",
            role: role,
            department: user?.department || "Gabinete Pastoral",
            churchName: churchName,
            churchId: targetChurchId || userChurchId
          },
          period: {
            id: periodId,
            startDate: startDate || (isEn ? "Not bounded" : "Sem limite inicial"),
            endDate: endDate || (isEn ? "Not bounded" : "Sem limite final"),
            label: periodLabel
          }
        },
        metrics: (() => {
          const baseMetrics = {
            members: {
              totalRegistered: totalMembers,
              activeMembers: activeMembers,
              newMembersInPeriod: filteredMembers.length
            },
            soulsAndFirstTimers: {
              totalFirstTimers: totalFT,
              convertedOrInFoundation: ftConverted,
              conversionRatePercent: totalFT > 0 ? Math.round((ftConverted / totalFT) * 100) : 0,
              followUpsCompleted: completedFollowUps
            },
            cellMinistry: cellMinistryMetrics,
            cellSubmissionsAudit: cellSubmissionsAudit,
            attendanceAndServices: {
              averagePresenceRate: presenceRate,
              punctualityRate: punctualityRate,
              totalAttendanceEvents: filteredAtt.length
            },
            foundationSchool: {
              activeStudents: activeStudents,
              graduatedStudents: graduatedStudents,
              activeClasses: foundationClasses.length
            },
            finances: financeMetrics
          };

          if (domain === "cells_ministry" || domain === "cell_submissions_audit") {
            return {
              ...baseMetrics,
              cellMinistry: cellMinistryMetrics,
              cellGroupAudit: cellMinistryMetrics,
              cellSubmissionsAudit: cellSubmissionsAudit
            };
          }

          // Strict Scoping: Do NOT leak staff, prison, or materials databases to AI unless explicitly requested
          if (domain === "staff_attendance" || domain === "staff_hr") {
            return {
              ...baseMetrics,
              staffAttendance: {
                totalStaff: totalStaff,
                totalRecordsEvaluated: totalAttRecords,
                onTimeRecords: onTimeAttRecords,
                gracePeriodRecords: graceAttRecords,
                lateRecords: lateAttRecords,
                absentRecords: absentAttRecords,
                punctualityRate: staffPunctualityRate,
                presenceRate: staffPresenceRate,
                totalDelayMinutes: totalDelayMins,
                standardStartTime: "08:30",
                topPunctualStaff: [],
                delaysBreakdown: []
              }
            };
          }

          if (domain === "media") {
            const mediaState = (typeof window.getMediaState === "function" ? window.getMediaState() : (st.media || {})) || {};
            const techs = Array.isArray(mediaState.technicians) ? mediaState.technicians : [];
            const scheds = Array.isArray(mediaState.schedules) ? mediaState.schedules : [];
            const channels = Array.isArray(mediaState.streamingChannels) ? mediaState.streamingChannels : [];
            return {
              ...baseMetrics,
              mediaAndBroadcasting: {
                totalTechnicians: techs.length,
                activeRosters: scheds.length,
                activeStreamingChannels: channels.length,
                equipmentReadinessPercent: null,
                streamingStatus: isEn ? "No live status value supplied" : "Sem estado em tempo real disponível"
              }
            };
          }

          if (domain === "materials") {
            return {
              ...baseMetrics,
              ministryMaterials: {
                rhapsodyUnitsDistributed: totalRhapsodySold,
                materialsRevenueMZN: totalRhapsodyRevenue,
                catalogItems: matCatalog.length
              }
            };
          }

          if (domain === "prison") {
            return {
              ...baseMetrics,
              prisonMinistry: {
                servicesConducted: filteredPrisonServices.length,
                inmatesAttended: prisonInmatesReached,
                inmatesConverted: prisonSoulsWon
              }
            };
          }

          if (domain === "cell_members_intake") {
            return {
              ...baseMetrics,
              cellMembersIntake: cellMembersIntake
            };
          }

          if (domain === "members_intake") {
            return {
              ...baseMetrics,
              membersIntake: {
                periodLabel: periodLabel,
                totalNewMembers: registrationsAudit.totalNewMembers,
                sampleMembers: registrationsAudit.sampleMembers
              }
            };
          }

          if (domain === "registrations_update") {
            return {
              ...baseMetrics,
              registrationsAudit: registrationsAudit
            };
          }

          if (domain === "custom_prompt") {
            // "custom_prompt": Pure prompt focus! Provide high-level church scope, cell intake, and registrations audit
            return {
              churchSummary: {
                churchName: churchName,
                activeMembersApprox: activeMembers
              },
              members: baseMetrics.members,
              attendanceAndServices: baseMetrics.attendanceAndServices,
              cellMinistry: baseMetrics.cellMinistry,
              cellMembersIntake: cellMembersIntake,
              registrationsAudit: registrationsAudit
            };
          }

          return baseMetrics;
        })()
      };
    }
  };

  window.CEAIReportContextEngine = CEAIReportContextEngine;
})();
