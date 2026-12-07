/**
 * AI Reports Module — Christ Embassy Mozambique Operations
 * Main interactive interface for generating role-scoped reports using Google Gemini,
 * viewing A4 documents, and managing generated report history.
 */
(function () {
  "use strict";

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getUser() {
    return window.activeUser || null;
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

  /**
   * User Habit & Continuous Learning Engine for AI Reports
   * Dynamically tracks preferred domains, frequent templates, and recent prompts
   * so the system gets continuously tailored to the user's workflow.
   */
  const CEAIUserLearning = {
    STORAGE_KEY: "ce-ai-reports:user-habits",

    getHabits(userId = (getUser()?.id || getUser()?.email || "default")) {
      try {
        const all = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");
        const userHabits = all[userId] || {};
        return {
          domainCounts: userHabits.domainCounts || {},
          templateCounts: userHabits.templateCounts || {},
          recentQueries: userHabits.recentQueries || [],
          totalGenerated: userHabits.totalGenerated || 0,
          lastUsedDomain: userHabits.lastUsedDomain || null
        };
      } catch (_) {
        return { domainCounts: {}, templateCounts: {}, recentQueries: [], totalGenerated: 0, lastUsedDomain: null };
      }
    },

    recordUsage(userId, { domain, templateId, prompt }) {
      try {
        const uId = userId || (getUser()?.id || getUser()?.email || "default");
        const all = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");
        const habits = all[uId] || { domainCounts: {}, templateCounts: {}, recentQueries: [], totalGenerated: 0 };

        habits.totalGenerated = (habits.totalGenerated || 0) + 1;
        if (domain) {
          habits.domainCounts[domain] = (habits.domainCounts[domain] || 0) + 1;
          habits.lastUsedDomain = domain;
        }
        if (templateId) {
          habits.templateCounts[templateId] = (habits.templateCounts[templateId] || 0) + 1;
        }
        if (prompt && prompt.trim() && prompt.trim().length > 5) {
          const clean = prompt.trim();
          habits.recentQueries = [
            clean,
            ...(habits.recentQueries || []).filter((q) => q.toLowerCase() !== clean.toLowerCase())
          ].slice(0, 4);
        }
        all[uId] = habits;
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(all));
      } catch (e) {
        console.warn("[CE AI Learning] Could not save user habits", e);
      }
    }
  };

  function formatFriendlyGreeting(user, isEn) {
    const rawName = user?.name || user?.full_name || (isEn ? "Leader" : "Líder");
    const firstName = rawName.split(/\s+/)[0] || rawName;
    const rawTitle = (user?.title || user?.tratamento || "").trim();
    const roleLower = String(user?.role || "").toLowerCase();

    let salutation = rawTitle;
    if (!salutation) {
      if (roleLower.includes("pastor")) salutation = "Pastor";
      else if (roleLower.includes("deacon")) salutation = isEn ? "Deacon" : "Diácono";
      else if (roleLower.includes("cell leader") || roleLower.includes("líder")) salutation = isEn ? "Leader" : "Líder";
      else salutation = isEn ? "Brother" : "Irmão";
    }

    const displayName = `${salutation} ${firstName}`.trim();
    return isEn ? `Hello, ${displayName}!` : `Olá, ${displayName}!`;
  }

  function resolveUserDepartmentKey(user) {
    if (!user) return "general";
    const roleLower = String(user.role || "").toLowerCase();
    const deptRaw = String(user.department || user.department_name || user.assigned_department || user.department_id || "").toLowerCase();
    const perms = Array.isArray(user.department_permissions) ? user.department_permissions.map((p) => String(p).toLowerCase()) : [];

    // 1. Media department
    if (
      deptRaw.includes("media") || deptRaw.includes("mídia") || deptRaw.includes("midia") ||
      roleLower.includes("media") || roleLower.includes("mídia") || roleLower.includes("midia") ||
      perms.some((p) => p.includes("media") || p.includes("midia"))
    ) {
      return "media";
    }

    // 2. Cell Ministry
    if (roleLower.includes("cell leader") || roleLower.includes("líder de célula") || roleLower.includes("cell assistant")) {
      return "cell_leader";
    }
    if (roleLower.includes("cell group leader") || roleLower.includes("líder de grupo")) {
      return "cell_group_leader";
    }
    if (deptRaw.includes("celula") || deptRaw.includes("célula") || perms.some((p) => p === "cell" || p === "cellministry" || p === "cellreports")) {
      return "cells_ministry";
    }

    // 3. Finance & Treasury
    if (
      deptRaw.includes("finan") || deptRaw.includes("tesouraria") ||
      roleLower.includes("finance") || roleLower.includes("finan") ||
      perms.some((p) => p.includes("finance"))
    ) {
      return "finances";
    }

    // 4. Programs / D.O.P.
    if (
      deptRaw.includes("d.o.p") || deptRaw.includes("dop") || deptRaw.includes("programa") ||
      perms.some((p) => ["programs", "dop", "dopschedules"].includes(p))
    ) {
      return "dop";
    }

    // 5. F.E.V.O & Soulwinning
    if (
      deptRaw.includes("fevo") || deptRaw.includes("f.e.v.o") ||
      perms.some((p) => p.includes("fevo"))
    ) {
      return "fevo";
    }

    // 6. Foundation School
    if (
      deptRaw.includes("funda") || roleLower.includes("foundation") ||
      perms.some((p) => p.includes("foundation"))
    ) {
      return "foundation_school";
    }

    // 7. Human Resources / Staff
    if (
      deptRaw.includes("rh") || deptRaw.includes("hr") || deptRaw.includes("recurso") ||
      roleLower.includes("hr") || perms.some((p) => p.includes("staffhr"))
    ) {
      return "staff_hr";
    }

    return "general";
  }

  function getFriendlyHeaderInfo(user, isEn) {
    const deptKey = resolveUserDepartmentKey(user);
    const cellName = user?.cell_name || user?.celula || "";
    const groupName = user?.cell_group_name || user?.grupo_de_celula || "";
    const rawDeptName = user?.department_name || user?.assigned_department || user?.department || "";

    let question = "";
    let subInfo = "";

    if (deptKey === "cell_leader") {
      question = isEn
        ? `What indicators for Cell "${cellName || "My Cell"}" would you like to view?`
        : `Que indicadores da Célula "${cellName || "Minha Célula"}" gostaria de visualizar hoje?`;
      subInfo = isEn
        ? `Weekly meetings, discipleship, souls retention, and cell multiplication targets.`
        : `Reuniões semanais, discipulado, retenção de almas e metas da célula.`;
    } else if (deptKey === "cell_group_leader") {
      question = isEn
        ? `What analytics for Cell Group "${groupName || "My Group"}" would you like to view?`
        : `Que indicadores do Grupo de Células "${groupName || "Meu Grupo"}" gostaria de acompanhar?`;
      subInfo = isEn
        ? `Performance across cells in your group, reporting compliance, and souls growth.`
        : `Desempenho das células do grupo, envio de relatórios e crescimento de almas.`;
    } else if (deptKey === "media") {
      question = isEn
        ? `What Media & Broadcast report would you like to generate today?`
        : `Que relatório do Departamento de Mídia & Transmissão gostaria de gerar hoje?`;
      subInfo = isEn
        ? `Audio/video equipment, technical rosters, streaming reach, and technical team readiness.`
        : `Escalas técnicas, inventário de equipamentos, transmissões online e prontidão da equipa.`;
    } else if (deptKey === "finances") {
      question = isEn
        ? `What Finance & Treasury report would you like to generate today?`
        : `Que relatório de Finanças & Tesouraria gostaria de gerar hoje?`;
      subInfo = isEn
        ? `Tithes, service offerings, partnership arms, and operational disbursements.`
        : `Dízimos, ofertas de cultos, parcerias Loveworld e requisições pagas.`;
    } else if (deptKey === "dop") {
      question = isEn
        ? `What D.O.P. & Programs report would you like to generate today?`
        : `Que relatório do D.O.P. & Programas gostaria de gerar hoje?`;
      subInfo = isEn
        ? `Scheduled church events, execution checklists, and program attendance.`
        : `Eventos agendados, execução de checklists e relatórios pós-evento.`;
    } else if (deptKey === "fevo") {
      question = isEn
        ? `What F.E.V.O & Soulwinning report would you like to view today?`
        : `Que relatório do F.E.V.O & Evangelismo gostaria de visualizar hoje?`;
      subInfo = isEn
        ? `Open evangelism outreaches, new converts intake, and weekly team coverage.`
        : `Cruzadas de evangelismo, almas ganhas e cobertura das equipas de campo.`;
    } else if (rawDeptName && rawDeptName !== "Gabinete Pastoral" && rawDeptName !== "General") {
      question = isEn
        ? `What report for the ${rawDeptName} department would you like to view today?`
        : `Que relatório do departamento de ${rawDeptName} gostaria de visualizar hoje?`;
      subInfo = isEn
        ? `Departmental progress, operational compliance, and team metrics.`
        : `Progresso do departamento, execução operacional e metas da equipa.`;
    } else {
      question = isEn
        ? `What executive or pastoral report would you like to view today?`
        : `Que relatório executivo ou pastoral gostaria de visualizar hoje?`;
      subInfo = isEn
        ? `Select a pre-configured template or type your specific ministerial objective.`
        : `Selecione um modelo recomendado ou descreva com as suas palavras o que precisa.`;
    }

    return { question, subInfo };
  }

  function getDynamicTemplates(user, habits, isEn) {
    const deptKey = resolveUserDepartmentKey(user);
    const cellName = user?.cell_name || user?.celula || (isEn ? "My Cell" : "Minha Célula");
    const groupName = user?.cell_group_name || user?.grupo_de_celula || (isEn ? "My Cell Group" : "Meu Grupo");

    let tpls = [];

    if (deptKey === "cell_leader") {
      // Cell Leader suggestions: focused strictly on Cell dynamics
      tpls = [
        {
          id: "tpl_cell_weekly_meeting",
          titlePt: `Reunião Semanal (${cellName})`,
          titleEn: `Weekly Meeting (${cellName})`,
          domain: "cells_ministry",
          badgeLabelPt: "Célula",
          badgeLabelEn: "Cell",
          promptPt: `Relatório detalhado da reunião da célula ${cellName} desta semana: frequência de membros, novos visitantes, ofertas recolhidas e pedidos de oração.`,
          promptEn: `Detailed report for weekly meeting of cell ${cellName}: member attendance, first timers, offerings collected, and prayer requests.`,
          icon: "bi-diagram-3-fill",
          colorHex: "#16a34a",
          bgColor: "rgba(22, 163, 74, 0.12)"
        },
        {
          id: "tpl_cell_souls_discipleship",
          titlePt: "Novas Almas & Discipulado",
          titleEn: "New Souls & Discipleship",
          domain: "souls_growth",
          badgeLabelPt: "Almas & Fundação",
          badgeLabelEn: "Souls & Growth",
          promptPt: `Acompanhamento das almas ganhas e encaminhamento para a Escola de Fundação na célula ${cellName}.`,
          promptEn: `Follow-up of souls won and enrollment in Foundation School for cell ${cellName}.`,
          icon: "bi-heart-pulse-fill",
          colorHex: "#e11d48",
          bgColor: "rgba(225, 29, 72, 0.12)"
        },
        {
          id: "tpl_cell_service_attendance",
          titlePt: "Presença nos Cultos da Igreja",
          titleEn: "Service Attendance",
          domain: "attendance_biometric",
          badgeLabelPt: "Cultos",
          badgeLabelEn: "Services",
          promptPt: `Avaliação da presença dos membros da célula ${cellName} nos cultos de Quarta-feira e Domingo na congregação.`,
          promptEn: `Attendance of members from cell ${cellName} in Midweek and Sunday corporate church services.`,
          icon: "bi-clock-history",
          colorHex: "#0284c7",
          bgColor: "rgba(2, 132, 199, 0.12)"
        },
        {
          id: "tpl_cell_multiplication_plan",
          titlePt: "Metas de Multiplicação",
          titleEn: "Multiplication Targets",
          domain: "cells_ministry",
          badgeLabelPt: "Expansão",
          badgeLabelEn: "Expansion",
          promptPt: `Análise da capacidade da célula ${cellName}, formação de futuros líderes assistentes e cronograma para divisão em nova célula.`,
          promptEn: `Analysis of cell ${cellName} capacity, assistant leader development, and target date for cell division/multiplication.`,
          icon: "bi-arrows-angle-expand",
          colorHex: "#d97706",
          bgColor: "rgba(217, 119, 6, 0.12)"
        }
      ];
    } else if (deptKey === "cell_group_leader") {
      // Cell Group Leader suggestions: group oversight
      tpls = [
        {
          id: "tpl_group_cells_overview",
          titlePt: `Panorama do Grupo (${groupName})`,
          titleEn: `Group Overview (${groupName})`,
          domain: "cells_ministry",
          badgeLabelPt: "Grupo de Células",
          badgeLabelEn: "Cell Group",
          promptPt: `Desempenho comparativo de todas as células do grupo ${groupName}: frequência semanal, novas almas e relatórios submetidos.`,
          promptEn: `Comparative performance of all cells in group ${groupName}: weekly attendance, new souls, and report submissions.`,
          icon: "bi-diagram-3-fill",
          colorHex: "#16a34a",
          bgColor: "rgba(22, 163, 74, 0.12)"
        },
        {
          id: "tpl_group_reporting_punctuality",
          titlePt: "Pontualidade de Relatórios",
          titleEn: "Reporting Timeliness",
          domain: "cells_ministry",
          badgeLabelPt: "Governação",
          badgeLabelEn: "Governance",
          promptPt: `Auditoria de pontualidade na entrega de relatórios celulares no grupo ${groupName} e acompanhamento de células pendentes.`,
          promptEn: `Audit of cell report submission timeliness across group ${groupName} and follow-up on overdue reports.`,
          icon: "bi-check2-all",
          colorHex: "#0284c7",
          bgColor: "rgba(2, 132, 199, 0.12)"
        },
        {
          id: "tpl_group_souls_foundation",
          titlePt: "Almas & Retenção na Fundação",
          titleEn: "Souls & Foundation Retention",
          domain: "foundation_school",
          badgeLabelPt: "Discipulado",
          badgeLabelEn: "Discipleship",
          promptPt: `Taxa de conversão de almas trazidas pelas células do grupo ${groupName} em alunos matriculados na Escola de Fundação.`,
          promptEn: `Conversion rate of souls brought by cells in group ${groupName} into active Foundation School students.`,
          icon: "bi-mortarboard-fill",
          colorHex: "#8b5cf6",
          bgColor: "rgba(139, 92, 246, 0.12)"
        },
        {
          id: "tpl_group_multiplication_targets",
          titlePt: "Multiplicação de Células",
          titleEn: "Group Multiplication",
          domain: "cells_ministry",
          badgeLabelPt: "Expansão",
          badgeLabelEn: "Expansion",
          promptPt: `Identificação das células maduras para multiplicação no grupo ${groupName} e formação de novos líderes de célula.`,
          promptEn: `Identification of mature cells ready for multiplication in group ${groupName} and new leader pipeline.`,
          icon: "bi-arrows-angle-expand",
          colorHex: "#d97706",
          bgColor: "rgba(217, 119, 6, 0.12)"
        }
      ];
    } else if (deptKey === "media") {
      // Media Department suggestions: STRICTLY Media and technical broadcasting
      tpls = [
        {
          id: "tpl_media_schedule",
          titlePt: "Escala Técnica & Presença da Equipa",
          titleEn: "Technical Roster & Attendance",
          domain: "media",
          badgeLabelPt: "Escalas",
          badgeLabelEn: "Rosters",
          promptPt: "Relatório de cumprimento das escalas técnicas de som, streaming e projeção para os cultos desta semana.",
          promptEn: "Compliance report for sound, streaming, and projection technical rosters for this week's services.",
          icon: "bi-camera-reels-fill",
          colorHex: "#0284c7",
          bgColor: "rgba(2, 132, 199, 0.12)"
        },
        {
          id: "tpl_media_streaming_report",
          titlePt: "Audiência & Transmissões Online",
          titleEn: "Streaming & Online Reach",
          domain: "media",
          badgeLabelPt: "Transmissão",
          badgeLabelEn: "Broadcasting",
          promptPt: "Métricas de alcance, visualizações simultâneas e estabilidade do sinal nos canais de streaming da igreja.",
          promptEn: "Metrics of online reach, peak concurrent viewers, and streaming stability across church channels.",
          icon: "bi-broadcast",
          colorHex: "#e11d48",
          bgColor: "rgba(225, 29, 72, 0.12)"
        },
        {
          id: "tpl_media_equipment_status",
          titlePt: "Estado e Inventário de Equipamentos",
          titleEn: "Equipment Inventory & Status",
          domain: "media",
          badgeLabelPt: "Equipamentos",
          badgeLabelEn: "Equipment",
          promptPt: "Relatório de manutenção preventiva, estado operacional e necessidades técnicas de equipamentos de áudio e vídeo.",
          promptEn: "Maintenance report, operational status, and technical needs for audio and video equipment.",
          icon: "bi-tools",
          colorHex: "#d97706",
          bgColor: "rgba(217, 119, 6, 0.12)"
        },
        {
          id: "tpl_media_special_events",
          titlePt: "Cobertura de Cultos & Produção",
          titleEn: "Service Production & Coverage",
          domain: "media",
          badgeLabelPt: "Produção",
          badgeLabelEn: "Production",
          promptPt: "Balanço de gravação, fotografia e pós-produção audiovisual dos cultos e programas da igreja.",
          promptEn: "Summary of recording, photography, and audiovisual post-production for church programs.",
          icon: "bi-film",
          colorHex: "#8b5cf6",
          bgColor: "rgba(139, 92, 246, 0.12)"
        }
      ];
    } else if (deptKey === "finances") {
      // Finance Department suggestions: STRICTLY Tithes, Offerings & Requisitions
      tpls = [
        {
          id: "tpl_finances_partners",
          titlePt: "Finanças e Parcerias Loveworld",
          titleEn: "Finances & Loveworld Giving",
          domain: "finances",
          badgeLabelPt: "Tesouraria",
          badgeLabelEn: "Treasury",
          promptPt: "Síntese de entradas, dízimos, ofertas e cumprimento das metas dos braços de parceria Loveworld.",
          promptEn: "Summary of inflows, tithes, offerings, and target fulfillment across Loveworld partnership arms.",
          icon: "bi-cash-coin",
          colorHex: "#ca8a04",
          bgColor: "rgba(202, 138, 4, 0.12)"
        },
        {
          id: "tpl_finance_tithes_breakdown",
          titlePt: "Dízimos & Ofertas por Culto",
          titleEn: "Tithes & Offerings by Service",
          domain: "finances",
          badgeLabelPt: "Entradas",
          badgeLabelEn: "Inflows",
          promptPt: "Comparativo de dízimos e ofertas recolhidas nos cultos de Quarta-feira, Domingo e reuniões especiais.",
          promptEn: "Comparative breakdown of tithes and offerings collected at Midweek, Sunday, and special services.",
          icon: "bi-wallet2",
          colorHex: "#16a34a",
          bgColor: "rgba(22, 163, 74, 0.12)"
        },
        {
          id: "tpl_finance_disbursements",
          titlePt: "Despesas e Requisições Pagas",
          titleEn: "Expenses & Requisitions Paid",
          domain: "finances",
          badgeLabelPt: "Despesas",
          badgeLabelEn: "Expenses",
          promptPt: "Relatório de desembolsos autorizados, requisições liquidadas por departamento e saldo operacional.",
          promptEn: "Authorized disbursements report, requisitions settled per department, and operating balance.",
          icon: "bi-receipt",
          colorHex: "#0284c7",
          bgColor: "rgba(2, 132, 199, 0.12)"
        },
        {
          id: "tpl_staff_attendance",
          titlePt: "Assiduidade e Horários da Equipa",
          titleEn: "Finance Team Attendance",
          domain: "staff_attendance",
          badgeLabelPt: "Equipa",
          badgeLabelEn: "Staff",
          promptPt: "Registo de assiduidade e pontualidade da equipa financeira durante o período de fecho de contas.",
          promptEn: "Attendance and punctuality record of the finance team during accounting closing periods.",
          icon: "bi-person-badge-fill",
          colorHex: "#4f46e5",
          bgColor: "rgba(79, 70, 229, 0.12)"
        }
      ];
    } else if (deptKey === "dop") {
      // D.O.P. & Programs suggestions
      tpls = [
        {
          id: "tpl_dop_programs_schedule",
          titlePt: "Calendário & Execução de Programas",
          titleEn: "Programs & Event Execution",
          domain: "general_executive",
          badgeLabelPt: "Programas",
          badgeLabelEn: "Programs",
          promptPt: "Relatório de execução de programas e cultos especiais agendados, com cumprimento de checklists e horários.",
          promptEn: "Execution report of scheduled church programs and special services with checklist compliance.",
          icon: "bi-calendar-check",
          colorHex: "#0284c7",
          bgColor: "rgba(2, 132, 199, 0.12)"
        },
        {
          id: "tpl_dop_materials_status",
          titlePt: "Materiais & Livros para Eventos",
          titleEn: "Event Materials & Inventory",
          domain: "materials",
          badgeLabelPt: "Materiais",
          badgeLabelEn: "Materials",
          promptPt: "Estado de disponibilidade e distribuição de literaturas ministeriais e Rapsódia de Realidades nos programas.",
          promptEn: "Availability and distribution status of ministry literature and Rhapsody of Realities in programs.",
          icon: "bi-book-half",
          colorHex: "#d97706",
          bgColor: "rgba(217, 119, 6, 0.12)"
        },
        {
          id: "tpl_dop_prison_ministry",
          titlePt: "Visitas e Missões Prisionais",
          titleEn: "Prison Ministry Outreaches",
          domain: "prison",
          badgeLabelPt: "Prisões",
          badgeLabelEn: "Prison",
          promptPt: "Balanço das missões e cultos conduzidos nos estabelecimentos penitenciários com reclusos alcançados.",
          promptEn: "Summary of prison services conducted with total inmates reached and ministered to.",
          icon: "bi-shield-check",
          colorHex: "#059669",
          bgColor: "rgba(5, 150, 105, 0.12)"
        },
        {
          id: "tpl_staff_attendance",
          titlePt: "Pontualidade da Equipa de Apoio",
          titleEn: "Support Team Punctuality",
          domain: "staff_attendance",
          badgeLabelPt: "Equipa",
          badgeLabelEn: "Staff",
          promptPt: "Assiduidade e prontidão dos voluntários e equipa de suporte aos programas da congregação.",
          promptEn: "Attendance and readiness of volunteers and program support team in corporate services.",
          icon: "bi-person-badge-fill",
          colorHex: "#4f46e5",
          bgColor: "rgba(79, 70, 229, 0.12)"
        }
      ];
    } else {
      // Pastoral / Executive Leadership / General Overview (Cleaned to top 4 core executive templates)
      tpls = [
        {
          id: "tpl_pastoral_exec",
          titlePt: "Visão Pastoral Executiva Mensal",
          titleEn: "Monthly Pastoral Overview",
          domain: "general_executive",
          badgeLabelPt: "Governação",
          badgeLabelEn: "Governance",
          promptPt: "Elaborar um relatório pastoral executivo detalhado com o crescimento de almas, retenção de primeiros visitantes e saúde congregacional no mês.",
          promptEn: "Prepare a detailed executive pastoral report with souls growth, first timers retention, and congregational health for the month.",
          icon: "bi-building-check",
          colorHex: "#4f46e5",
          bgColor: "rgba(79, 70, 229, 0.12)"
        },
        {
          id: "tpl_staff_attendance",
          titlePt: "Assiduidade do Staff & Pontualidade",
          titleEn: "Staff Attendance & Punctuality",
          domain: "staff_attendance",
          badgeLabelPt: "RH & Biometria",
          badgeLabelEn: "HR & Biometrics",
          promptPt: "Relatório compreensivo de assiduidade do staff essa semana, com lista detalhada de colaboradores, horários de entrada e taxa geral de pontualidade.",
          promptEn: "Comprehensive staff attendance report this week, with detailed list of employees, clock-in times, and overall punctuality rate.",
          icon: "bi-person-badge-fill",
          colorHex: "#0284c7",
          bgColor: "rgba(2, 132, 199, 0.12)"
        },
        {
          id: "tpl_cells_health",
          titlePt: "Saúde e Crescimento das Células",
          titleEn: "Cell Health & Multiplication",
          domain: "cells_ministry",
          badgeLabelPt: "Células",
          badgeLabelEn: "Cells",
          promptPt: "Análise de frequência, pontualidade de relatórios celulares e novas almas com foco em metas de multiplicação.",
          promptEn: "Analysis of cell meeting attendance, reporting timeliness, and new souls with a focus on multiplication targets.",
          icon: "bi-diagram-3-fill",
          colorHex: "#16a34a",
          bgColor: "rgba(22, 163, 74, 0.12)"
        },
        {
          id: "tpl_finances_partners",
          titlePt: "Finanças e Parcerias Loveworld",
          titleEn: "Finances & Partnerships",
          domain: "finances",
          badgeLabelPt: "Tesouraria",
          badgeLabelEn: "Treasury",
          promptPt: "Síntese de entradas, dízimos, ofertas de cultos e cumprimento das metas dos braços de parceria Loveworld.",
          promptEn: "Summary of inflows, tithes, offerings, and target fulfillment across Loveworld partnership arms.",
          icon: "bi-cash-coin",
          colorHex: "#ca8a04",
          bgColor: "rgba(202, 138, 4, 0.12)"
        }
      ];
    }

    // Prioritize by learning habits if present
    if (habits && habits.totalGenerated > 0) {
      const topTemplateId = Object.entries(habits.templateCounts || {})
        .sort((a, b) => b[1] - a[1])[0]?.[0];
      const topDomain = Object.entries(habits.domainCounts || {})
        .sort((a, b) => b[1] - a[1])[0]?.[0];

      tpls.sort((a, b) => {
        let scoreA = 0;
        let scoreB = 0;
        if (a.id === topTemplateId) scoreA += 10;
        if (b.id === topTemplateId) scoreB += 10;
        if (a.domain === topDomain) scoreA += 5;
        if (b.domain === topDomain) scoreB += 5;
        return scoreB - scoreA;
      });

      if (topTemplateId) {
        const found = tpls.find((t) => t.id === topTemplateId);
        if (found) found.isMostUsed = true;
      } else if (tpls[0]) {
        tpls[0].isMostUsed = true;
      }
    }

    // Keep it clean and focused: return at most 4 concise templates
    return tpls.slice(0, 4);
  }

  function getDynamicChips(user, habits, isEn) {
    const deptKey = resolveUserDepartmentKey(user);
    const cellName = user?.cell_name || user?.celula || "";
    const groupName = user?.cell_group_name || user?.grupo_de_celula || "";

    let chips = [];

    // Add recent query from learning habits if present
    if (habits && Array.isArray(habits.recentQueries) && habits.recentQueries.length > 0) {
      const recent = habits.recentQueries[0];
      const shortLabel = recent.length > 26 ? recent.slice(0, 26) + "..." : recent;
      chips.push({
        label: `⭐ ${isEn ? "Recent:" : "Recente:"} ${shortLabel}`,
        text: recent,
        icon: "bi-clock-history",
        isLearned: true
      });
    }

    if (deptKey === "cell_leader") {
      // Cell Leader chips: strictly Cell relevant
      chips.push(
        { label: isEn ? `Cell Meeting (${cellName || "Weekly"})` : `Reunião da Célula (${cellName || "Semanal"})`, text: `Relatório detalhado da reunião da célula ${cellName} desta semana com assiduidade e ofertas.`, icon: "bi-diagram-3" },
        { label: isEn ? "Souls Won & Converts" : "Almas Ganhas na Célula", text: `Novos convertidos na célula ${cellName} e encaminhamento para a Escola de Fundação.`, icon: "bi-heart-pulse" },
        { label: isEn ? "Sunday Service Presence" : "Presença no Culto de Domingo", text: `Frequência dos membros da célula ${cellName} nos cultos corporativos da congregação.`, icon: "bi-check2-circle" },
        { label: isEn ? "Multiplication Target" : "Metas de Multiplicação", text: `Metas de crescimento e plano para divisão da célula ${cellName} em nova célula.`, icon: "bi-arrows-angle-expand" }
      );
    } else if (deptKey === "cell_group_leader") {
      // Cell Group Leader chips: strictly Group relevant
      chips.push(
        { label: isEn ? "Pending Reports" : "Células Sem Relatório", text: `Quantas células do grupo ${groupName || "meu grupo"} não submeteram relatórios?`, icon: "bi-exclamation-triangle" },
        { label: isEn ? `Group Overview (${groupName || "All Cells"})` : `Panorama do Grupo (${groupName || "Todas Células"})`, text: `Desempenho comparativo de todas as células do grupo ${groupName}.`, icon: "bi-diagram-3" },
        { label: isEn ? "Reporting Timeliness" : "Pontualidade de Relatórios", text: `Auditoria de entrega de relatórios semanais das células do grupo ${groupName}.`, icon: "bi-check2-all" },
        { label: isEn ? "Souls & Foundation" : "Almas & Fundação", text: `Almas ganhas e retenção na Escola de Fundação no grupo ${groupName}.`, icon: "bi-mortarboard" }
      );
    } else if (deptKey === "media") {
      // Media Department chips: strictly Media & technical relevant
      chips.push(
        { label: isEn ? "Technical Rosters (This Week)" : "Escalas de Técnicos (Esta Semana)", text: "Relatório de cumprimento das escalas técnicas de som, streaming e projeção para os cultos desta semana.", icon: "bi-camera-reels" },
        { label: isEn ? "Online Streaming Reach" : "Audiência das Transmissões Online", text: "Métricas de alcance, visualizações simultâneas e estabilidade do sinal nos canais de streaming da igreja.", icon: "bi-broadcast" },
        { label: isEn ? "Equipment Inventory & Status" : "Estado dos Equipamentos de Áudio/Vídeo", text: "Relatório de manutenção preventiva, estado operacional e necessidades técnicas de equipamentos de áudio e vídeo.", icon: "bi-tools" },
        { label: isEn ? "Event Production Readiness" : "Produção Audiovisual & Gravação", text: "Balanço de gravação, fotografia e pós-produção audiovisual dos cultos e programas da igreja.", icon: "bi-film" }
      );
    } else if (deptKey === "finances") {
      // Finance Department chips: strictly Finance relevant
      chips.push(
        { label: isEn ? "Loveworld Partnerships" : "Parcerias Loveworld (Metas)", text: "Síntese de cumprimento das metas dos braços de parceria Loveworld e conciliação de doadores.", icon: "bi-cash-coin" },
        { label: isEn ? "Sunday Offerings Breakdown" : "Dízimos & Ofertas por Culto", text: "Comparativo de dízimos e ofertas recolhidas nos cultos de Quarta-feira, Domingo e reuniões especiais.", icon: "bi-wallet2" },
        { label: isEn ? "Settled Requisitions" : "Requisições Pagas & Despesas", text: "Relatório de desembolsos autorizados, requisições liquidadas por departamento e saldo operacional.", icon: "bi-receipt" },
        { label: isEn ? "Financial Closing Summary" : "Resumo do Fecho Mensal", text: "Balanço consolidado de receitas e despesas operacionais da igreja no período atual.", icon: "bi-calculator" }
      );
    } else if (deptKey === "dop") {
      // D.O.P. chips
      chips.push(
        { label: isEn ? "Event Schedule & Checklists" : "Escala de Cultos & Programas", text: "Relatório de execução de programas agendados, com cumprimento de checklists e horários.", icon: "bi-calendar-check" },
        { label: isEn ? "Materials & Literature" : "Disponibilidade de Literaturas", text: "Estado de disponibilidade e distribuição de literaturas ministeriais e Rapsódia de Realidades nos programas.", icon: "bi-book-half" },
        { label: isEn ? "Prison Ministry Outreaches" : "Relatório da Missão Prisional", text: "Balanço das missões e cultos conduzidos nos estabelecimentos penitenciários com reclusos alcançados.", icon: "bi-shield-check" }
      );
    } else {
      // Pastoral / Executive Leadership / General Default
      chips.push(
        { label: isEn ? "Cells Missing Reports" : "Células Sem Relatório", text: isEn ? "How many cells did not submit reports this week?" : "Quantas células não submeteram relatórios esta semana?", icon: "bi-exclamation-triangle-fill" },
        { label: isEn ? "Executive Pastoral Overview" : "Visão Pastoral Executiva", text: "Elaborar um relatório pastoral executivo detalhado com o crescimento de almas, retenção de visitantes e saúde congregacional no mês.", icon: "bi-building-check" },
        { label: isEn ? "Staff Attendance (This Week)" : "Assiduidade do Staff (Esta Semana)", text: isEn ? "Comprehensive staff attendance and punctuality report for this week, including clock-in times and lateness minutes." : "Relatório compreensivo de assiduidade e pontualidade do staff nesta semana, incluindo horários de entrada e minutos de atraso.", icon: "bi-person-badge" },
        { label: isEn ? "Cells Health & Growth" : "Saúde & Multiplicação das Células", text: isEn ? "Detailed cell meetings attendance, leaders reporting compliance, and target cells for multiplication." : "Frequência às reuniões de célula, cumprimento dos relatórios semanais e células com potencial de multiplicação.", icon: "bi-diagram-3" }
      );
    }

    // Return at most 4 concise chips
    return chips.slice(0, 4);
  }

  const CEAIReportsModule = {
    /**
     * Opens the interactive AI Report Creation Dialog
     */
    async openCreationModal() {
      const user = getUser();
      const isEn = getLang() === "en";
      const engine = window.CEAIReportContextEngine;
      const domains = engine ? engine.getAvailableDomains(user) : [];

      // Read user habits from continuous learning system
      const habits = CEAIUserLearning.getHabits(user?.id);
      const dynamicTemplates = getDynamicTemplates(user, habits, isEn);
      const reportNow = new Date();
      const currentMonthLabel = new Intl.DateTimeFormat(isEn ? "en" : "pt-PT", { month: "long", year: "numeric" }).format(reportNow);
      const previousMonthLabel = new Intl.DateTimeFormat(isEn ? "en" : "pt-PT", { month: "long", year: "numeric" }).format(new Date(reportNow.getFullYear(), reportNow.getMonth() - 1, 1));
      const currentYearLabel = String(reportNow.getFullYear());

      let modalEl = document.getElementById("ceAIReportCreateModal");
      if (!modalEl) {
        modalEl = document.createElement("div");
        modalEl.id = "ceAIReportCreateModal";
        modalEl.className = "modal fade ce-reports-modal";
        modalEl.tabIndex = -1;
        modalEl.setAttribute("aria-hidden", "true");
        document.body.appendChild(modalEl);
      } else {
        modalEl.className = "modal fade ce-reports-modal";
      }

      // Synchronize latest cloud API key from Supabase
      if (window.CEGeminiAIService?.syncApiKeyFromCloud) {
        try { await window.CEGeminiAIService.syncApiKeyFromCloud(); } catch (_) {}
      }

      const defaultRole = isEn ? "Worker" : "Obreiro";
      const defaultChurch = isEn ? "Local Church" : "Igreja Local";
      const hasKey = window.CEGeminiAIService ? window.CEGeminiAIService.hasApiKey() : false;
      const currentStoredKey = window.CEGeminiAIService ? window.CEGeminiAIService.getApiKey() : "";
      const isGroqKey = currentStoredKey.startsWith("gsk_");

      const userRole = String(user?.role || "").trim();
      const isAdmin = ["Super Admin", "National Admin", "Main Pastor", "Administrator"].includes(userRole) || Boolean(user?.can_view_all_churches);

      const keyBtnLabel = hasKey
        ? (isGroqKey ? (isEn ? "🟢 Groq Llama 3.3 Active" : "🟢 Groq Llama 3.3 Ativo") : (isEn ? "🟢 Gemini AI Active" : "🟢 Chave Gemini Ativa"))
        : (isEn ? "Configure AI provider (optional)" : "Configurar fornecedor de IA (opcional)");
      const tplSectionLabel = isEn ? "Choose a template (optional)" : "Escolha um modelo (opcional)";
      const areaLabel = isEn ? "MINISTERIAL AREA OR DEPARTMENT" : "ÁREA OU DEPARTAMENTO MINISTERIAL";
      const periodLabel = isEn ? "ANALYSIS PERIOD" : "PERÍODO DE ANÁLISE";
      const toneLabel = isEn ? "DOCUMENT TONE" : "TOM DO DOCUMENTO";
      const promptSectionLabel = isEn ? "What should this report cover?" : "O que deve constar neste relatório?";
      const placeholderText = isEn
        ? "Example: Highlight cell attendance, soul winning in Foundation School, and practical pastoral action steps..."
        : "Exemplo: Destacar a congregação ou célula, avaliar a retenção de almas na Escola de Fundação e propor recomendações práticas...";
      const aiHintText = isEn
        ? "The report uses data available to your account and selected period."
        : "O relatório usa os dados disponíveis para a sua conta e período seleccionado.";
      const initialProgressMsg = isEn
        ? "Preparing official A4 report preview..."
        : "A compilar e gerar a pré-visualização oficial A4...";
      const progressSubtext = isEn
        ? "Preparing your report from the authorized portal data."
        : "A preparar o relatório com os dados autorizados do portal.";
      const cancelBtnLabel = isEn ? "Cancel" : "Cancelar";
      const previewBtnLabel = isEn ? "Generate report" : "Gerar relatório";
      const clearBtnLabel = isEn ? "Clear" : "Limpar";

      modalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
          <div class="modal-content shadow-lg">
            <!-- Header with Friendly Conversational Greeting -->
            <div class="modal-header d-flex align-items-center justify-content-between p-3 p-md-4">
              <div class="d-flex align-items-center gap-3">
                <div class="p-2 rounded-3 text-primary d-flex align-items-center justify-content-center" style="background: rgba(2, 132, 199, 0.12); border: 1.5px solid rgba(2, 132, 199, 0.25); width: 48px; height: 48px; flex-shrink: 0;">
                  <i class="bi bi-file-earmark-bar-graph fs-3"></i>
                </div>
                <div>
                  <div class="d-flex align-items-center gap-2 flex-wrap">
                    <h5 class="modal-title mb-0 fw-bold" style="font-size: 1.15rem; color: #0284c7;">${isEn ? "Create a report" : "Criar relatório"}</h5>
                  </div>
                  <div class="modal-subtitle fw-semibold mt-1" style="font-size: 0.92rem; color: var(--text-main, #0f172a);">${isEn ? "Describe what you need in a few words." : "Descreva em poucas palavras o que precisa."}</div>
                </div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="${isEn ? "Close" : "Fechar"}"></button>
            </div>

            <!-- Body -->
            <div class="modal-body p-3 p-md-4">
              <!-- Scope Notice Banner -->
              <div class="ce-scope-banner p-2 px-3 rounded-3 mb-3 d-flex flex-wrap align-items-center gap-2 small">
                <div class="d-flex align-items-center flex-wrap gap-2 small">
                  <i class="bi bi-shield-check text-success"></i>
                  <span>${isEn ? "Using your access scope:" : "Âmbito da sua conta:"}</span>
                  <strong>${escapeHtml(user?.church_name || defaultChurch)}</strong>
                  <span class="text-muted">· ${escapeHtml(user?.role || defaultRole)}</span>
                  ${user?.cell_name ? `
                  <span class="badge rounded-pill bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-2 py-1">
                    <i class="bi bi-diagram-3 me-1"></i>${isEn ? "Cell:" : "Célula:"} ${escapeHtml(user.cell_name)}
                  </span>` : ""}
                  ${user?.cell_group_name ? `
                  <span class="badge rounded-pill bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25 px-2 py-1">
                    <i class="bi bi-collection me-1"></i>${isEn ? "Group:" : "Grupo:"} ${escapeHtml(user.cell_group_name)}
                  </span>` : ""}
                </div>
              </div>

              <!-- Optional templates are collapsed to keep the main task focused. -->
              <details class="ce-report-disclosure mb-3">
                <summary class="fw-semibold"><i class="bi bi-lightning-charge me-2 text-primary"></i>${tplSectionLabel}</summary>
                <div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-2 mt-1">
                  ${dynamicTemplates.map((tpl) => {
                    const title = isEn ? tpl.titleEn : tpl.titlePt;
                    const prompt = isEn ? tpl.promptEn : tpl.promptPt;
                    const badge = isEn ? tpl.badgeLabelEn : tpl.badgeLabelPt;
                    const mostUsedBadge = tpl.isMostUsed
                      ? `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25 px-1 py-0 ms-1" style="font-size: 0.65rem; font-weight: 600;"><i class="bi bi-star-fill me-1"></i>${isEn ? "Most Used" : "Mais Usado"}</span>`
                      : "";
                    return `
                    <div class="col">
                      <button type="button" class="ce-tpl-card h-100 tpl-btn" data-template-id="${escapeHtml(tpl.id)}" data-prompt="${escapeHtml(prompt)}" data-domain="${escapeHtml(tpl.domain)}">
                        <div class="d-flex align-items-start gap-2 mb-2">
                          <div class="ce-tpl-icon-pill" style="background: ${tpl.bgColor}; color: ${tpl.colorHex};">
                            <i class="bi ${tpl.icon}"></i>
                          </div>
                          <div class="flex-grow-1 min-w-0">
                            <div class="d-flex align-items-center justify-content-between">
                              <strong class="ce-tpl-title text-truncate d-block" style="font-size: 0.84rem;">${escapeHtml(title)}</strong>
                              <i class="bi bi-check-circle-fill text-primary ms-1 active-indicator" style="font-size: 0.85rem;"></i>
                            </div>
                            <div class="d-flex align-items-center mt-1">
                              <small class="text-muted d-block" style="font-size: 0.7rem; text-transform: uppercase; font-weight: 600; letter-spacing: 0.3px;">${escapeHtml(badge)}</small>
                              ${mostUsedBadge}
                            </div>
                          </div>
                        </div>
                        <p class="ce-tpl-desc small mb-0" style="font-size: 0.75rem; line-height: 1.35;">
                          ${escapeHtml(prompt.length > 85 ? prompt.slice(0, 85) + "..." : prompt)}
                        </p>
                      </button>
                    </div>
                  `;
                  }).join("")}
                </div>
              </details>

              <div class="row g-3 mb-3">
                <div class="col-sm-6 col-md-5">
                  <label class="form-label small mb-1 fw-bold" for="aiReportPeriodSelect"><i class="bi bi-calendar3 me-1 text-primary"></i>${isEn ? "Period" : "Período"}</label>
                  <select class="form-select" id="aiReportPeriodSelect">
                    <option value="this_month">${isEn ? `This Month (${currentMonthLabel})` : `Este Mês (${currentMonthLabel})`}</option>
                    <option value="last_month">${isEn ? `Previous Month (${previousMonthLabel})` : `Mês Anterior (${previousMonthLabel})`}</option>
                    <option value="quarter">${isEn ? "Last Quarter" : "Último Trimestre"}</option>
                    <option value="year">${isEn ? `Year ${currentYearLabel}` : `Ano de ${currentYearLabel}`}</option>
                    <option value="custom">${isEn ? "Custom date range" : "Período personalizado"}</option>
                  </select>
                  <div class="row g-2 mt-1 d-none" id="aiReportCustomRangeFields">
                    <div class="col-6">
                      <label class="form-label small mb-1" for="aiReportStartDate">${isEn ? "From" : "De"}</label>
                      <input type="date" class="form-control form-control-sm" id="aiReportStartDate" aria-label="${isEn ? "Start date" : "Data inicial"}">
                    </div>
                    <div class="col-6">
                      <label class="form-label small mb-1" for="aiReportEndDate">${isEn ? "To" : "Até"}</label>
                      <input type="date" class="form-control form-control-sm" id="aiReportEndDate" aria-label="${isEn ? "End date" : "Data final"}">
                    </div>
                    <div class="col-12"><small id="aiReportDateRangeError" class="text-danger d-none"></small></div>
                  </div>
                </div>

              </div>

              <!-- One clear prompt field is the main action. -->
              <div class="mb-3">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <label class="form-label mb-0 fw-bold" for="aiReportPromptInput"><i class="bi bi-chat-left-text me-2 text-primary"></i>${promptSectionLabel}</label>
                  <button type="button" class="btn btn-link btn-sm p-0 text-muted text-decoration-none" id="btnClearPrompt" style="font-size: 0.74rem;">
                    <i class="bi bi-eraser me-1"></i>${clearBtnLabel}
                  </button>
                </div>

                <textarea class="form-control" id="aiReportPromptInput" rows="4" placeholder="${escapeHtml(placeholderText)}" style="font-size: 0.95rem; resize: vertical; min-height: 112px;"></textarea>
                <small class="text-muted d-block mt-1" style="font-size: 0.74rem;">
                  <i class="bi bi-info-circle me-1 text-info"></i>${aiHintText}
                </small>
              </div>

              <details class="ce-report-disclosure mb-3">
                <summary><i class="bi bi-sliders me-2 text-primary"></i>${isEn ? "Advanced settings" : "Opções avançadas"}</summary>
                <div class="row g-3 mt-1">
                  <div class="col-md-6">
                    <label class="form-label small mb-1 fw-bold" for="aiReportDomainSelect">${areaLabel}</label>
                    <select class="form-select form-select-sm" id="aiReportDomainSelect">
                      <option value="auto" selected>${isEn ? "Automatic (based on your request)" : "Automático (com base no seu pedido)"}</option>
                      ${domains.map((d) => `<option value="${escapeHtml(d.id)}">${escapeHtml(isEn ? (d.labelEn || d.labelPt) : d.labelPt)}</option>`).join("")}
                    </select>
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small mb-1 fw-bold" for="aiReportToneSelect">${toneLabel}</label>
                    <select class="form-select form-select-sm" id="aiReportToneSelect">
                      <option value="pastoral_executive">${isEn ? "Pastoral & Inspiring" : "Pastoral & Inspirador"}</option>
                      <option value="analytical_technical">${isEn ? "Executive Analytical" : "Executivo Analítico"}</option>
                      <option value="operational">${isEn ? "Detailed Operational" : "Operacional Detalhado"}</option>
                    </select>
                  </div>
                  ${isAdmin ? `<div class="col-12"><button type="button" class="btn btn-sm btn-outline-info" id="btnConfigGeminiKey"><i class="bi bi-gear me-1"></i>${keyBtnLabel}</button></div>` : ""}
                </div>
              </details>

              <!-- Generation Progress State (Hidden by default) -->
              <div id="aiGenerationProgressBox" class="p-3 rounded-3 text-center d-none" style="background: rgba(2, 132, 199, 0.08); border: 1.5px solid rgba(2, 132, 199, 0.3);">
                <div class="spinner-border text-info mb-2" role="status" style="width: 2.2rem; height: 2.2rem;"></div>
                <div class="fw-bold" style="color: #0284c7;" id="aiProgressMessage">${initialProgressMsg}</div>
                <small class="text-muted" style="font-size: 0.75rem;">${progressSubtext}</small>
              </div>
            </div>

            <!-- Footer with Visualizar/Preview Button -->
            <div class="modal-footer d-flex align-items-center justify-content-between p-3">
              <div class="d-none d-sm-flex align-items-center gap-2 text-muted small" style="font-size: 0.76rem;">
                <i class="bi bi-file-earmark-check-fill text-success"></i>
                <span>${isEn ? "After generation, you can review and share the A4 report." : "Depois de gerar, pode rever e partilhar o relatório A4."}</span>
              </div>
              <div class="d-flex align-items-center gap-2">
                <button type="button" class="btn btn-outline-secondary btn-sm px-3" data-bs-dismiss="modal">${cancelBtnLabel}</button>
                <button type="button" class="btn btn-primary btn-sm fw-bold px-4 py-2 d-inline-flex align-items-center gap-2" id="btnRunAIGenerate" style="background: linear-gradient(135deg, #0284c7 0%, #2563eb 100%); border: none; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35); border-radius: 8px;">
                  <i class="bi bi-eye-fill fs-6"></i>
                  <span style="font-size: 0.9rem;">${previewBtnLabel}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
      bsModal.show();

      const periodSelect = modalEl.querySelector("#aiReportPeriodSelect");
      const customRangeFields = modalEl.querySelector("#aiReportCustomRangeFields");
      const rangeStartInput = modalEl.querySelector("#aiReportStartDate");
      const rangeEndInput = modalEl.querySelector("#aiReportEndDate");
      const rangeError = modalEl.querySelector("#aiReportDateRangeError");
      const syncCustomRangeFields = () => {
        const isCustom = periodSelect?.value === "custom";
        customRangeFields?.classList.toggle("d-none", !isCustom);
        if (rangeStartInput) rangeStartInput.required = isCustom;
        if (rangeEndInput) rangeEndInput.required = isCustom;
        rangeError?.classList.add("d-none");
        rangeStartInput?.classList.remove("is-invalid");
        rangeEndInput?.classList.remove("is-invalid");
      };
      periodSelect?.addEventListener("change", syncCustomRangeFields);
      rangeStartInput?.addEventListener("input", syncCustomRangeFields);
      rangeEndInput?.addEventListener("input", syncCustomRangeFields);

      // Ensure "auto" (Diligente no Prompt) remains the default unless explicitly selected
      const selectDomain = modalEl.querySelector("#aiReportDomainSelect");
      if (selectDomain) {
        // Keep "auto" as the active selection by default
        selectDomain.value = "auto";
      }

      // Setup quick template clicks
      modalEl.querySelectorAll(".tpl-btn").forEach((card) => {
        card.addEventListener("click", () => {
          modalEl.querySelectorAll(".tpl-btn").forEach((c) => c.classList.remove("active"));
          card.classList.add("active");

          const prompt = card.getAttribute("data-prompt");
          const domain = card.getAttribute("data-domain");
          const input = modalEl.querySelector("#aiReportPromptInput");
          const select = modalEl.querySelector("#aiReportDomainSelect");
          if (input) {
            input.value = prompt;
            input.focus();
          }
          if (select && domain) select.value = domain;
          card.closest("details")?.removeAttribute("open");
        });
      });

      // Clear prompt click
      modalEl.querySelector("#btnClearPrompt")?.addEventListener("click", () => {
        const input = modalEl.querySelector("#aiReportPromptInput");
        if (input) {
          input.value = "";
          input.focus();
        }
        modalEl.querySelectorAll(".tpl-btn").forEach((c) => c.classList.remove("active"));
      });

      // Gemini Key configuration click
      modalEl.querySelector("#btnConfigGeminiKey")?.addEventListener("click", async () => {
        await this.openApiKeyModal();
      });

      // Run Generation & Preview
      modalEl.querySelector("#btnRunAIGenerate")?.addEventListener("click", async () => {
        await this.handleGenerateClick(modalEl, bsModal);
      });
    },

    async handleGenerateClick(modalEl, bsModal) {
      const user = getUser();
      const isEn = getLang() === "en";
      const promptInput = modalEl.querySelector("#aiReportPromptInput");
      const domainSelect = modalEl.querySelector("#aiReportDomainSelect");
      const periodSelect = modalEl.querySelector("#aiReportPeriodSelect");
      const customRange = periodSelect?.value === "custom";
      const startDate = customRange ? (modalEl.querySelector("#aiReportStartDate")?.value || "") : "";
      const endDate = customRange ? (modalEl.querySelector("#aiReportEndDate")?.value || "") : "";
      const rangeError = modalEl.querySelector("#aiReportDateRangeError");
      const toneSelect = modalEl.querySelector("#aiReportToneSelect");
      const progressBox = modalEl.querySelector("#aiGenerationProgressBox");
      const progressMsg = modalEl.querySelector("#aiProgressMessage");
      const generateBtn = modalEl.querySelector("#btnRunAIGenerate");

      const promptText = promptInput?.value.trim() || (isEn ? "Executive ministerial report for the period" : "Relatório executivo ministerial do período");
      if (customRange && (!startDate || !endDate || startDate > endDate)) {
        if (rangeError) {
          rangeError.textContent = !startDate || !endDate
            ? (isEn ? "Select both a start and end date." : "Seleccione as datas inicial e final.")
            : (isEn ? "The start date must be on or before the end date." : "A data inicial deve ser anterior ou igual à data final.");
          rangeError.classList.remove("d-none");
        }
        if (!startDate) modalEl.querySelector("#aiReportStartDate")?.classList.add("is-invalid");
        if (!endDate || startDate > endDate) modalEl.querySelector("#aiReportEndDate")?.classList.add("is-invalid");
        return;
      }
      const rawDomain = domainSelect?.value || "auto";
      const detectedIntent = window.CEAIReportContextEngine?.detectIntentFromPrompt?.(promptText);
      const domain = rawDomain === "auto" ? (detectedIntent || "custom_prompt") : rawDomain;

      const period = customRange ? "custom" : (periodSelect?.value || "this_month");
      const formatDate = (value) => {
        const [year, month, day] = value.split("-").map(Number);
        return new Intl.DateTimeFormat(isEn ? "en-GB" : "pt-PT", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(year, month - 1, day));
      };
      const periodLabel = customRange
        ? `${isEn ? "Custom" : "Personalizado"}: ${formatDate(startDate)} – ${formatDate(endDate)}`
        : (periodSelect?.options[periodSelect.selectedIndex]?.text || new Intl.DateTimeFormat(isEn ? "en" : "pt-PT", { month: "long", year: "numeric" }).format(new Date()));
      const tone = toneSelect?.value || "pastoral_executive";

      const activeTemplateId = modalEl.querySelector(".tpl-btn.active")?.getAttribute("data-template-id") || null;

      // Continuously record user learning habits
      CEAIUserLearning.recordUsage(user?.id, {
        domain: domain,
        templateId: activeTemplateId,
        prompt: promptText
      });

      progressBox?.classList.remove("d-none");
      if (generateBtn) generateBtn.disabled = true;

      try {
        if (progressMsg) progressMsg.textContent = isEn ? "Extracting data scoped to your profile..." : "A extrair dados filtrados pelo seu perfil...";
        await new Promise((r) => setTimeout(r, 400));

        const remoteAIConfigured = Boolean(window.CEGeminiAIService?.hasApiKey?.());
        if (progressMsg) progressMsg.textContent = remoteAIConfigured
          ? (isEn ? "Submitting authorized context to the configured AI provider..." : "A submeter o contexto autorizado ao fornecedor de IA configurado...")
          : (isEn ? "Building a factual report from scoped portal data on this device..." : "A preparar um relatório factual com os dados do portal autorizados...");

        const result = await window.CEGeminiAIService.generateReport({
          prompt: promptText,
          domain: domain,
          churchId: user?.church_id || "",
          period: period,
          periodLabel: periodLabel,
          startDate: customRange ? startDate : undefined,
          endDate: customRange ? endDate : undefined,
          tone: tone,
          lang: isEn ? "en" : "pt"
        });

        if (!result.ok || !result.data) {
          throw new Error(result.message || (isEn ? "Could not generate the report. Check the AI provider connection and try again." : "Não foi possível gerar o relatório. Verifique a ligação ao fornecedor de IA e tente novamente."));
        }

        const usedLocalFallback = result.engine === "context";
        if (progressMsg) progressMsg.textContent = usedLocalFallback
          ? (isEn ? "Using the built-in report engine; saving and preparing the A4 report..." : "A usar o motor integrado; a guardar e preparar o relatório A4...")
          : (isEn ? "Saving report and preparing the A4 layout..." : "A guardar o relatório e a preparar o layout A4...");

        // Save to Supabase and LocalStorage
        const savedReport = await window.CEAIReportsBridge.saveReport({
          title: result.data.title || (isEn ? "AI Report" : "Relatório com IA"),
          prompt: promptText,
          report_type: domain,
          period_range: result.data.period_label || periodLabel,
          report_data: { ...result.data, generation_engine: result.engine || "unknown", generation_model: result.model || "" },
          whatsapp_summary: result.data.whatsapp_summary || "",
          model_used: result.model || "gemini-2.5-flash"
        });

        // Hide generation modal
        bsModal.hide();

        // Launch A4 Paper Visualizer
        setTimeout(() => {
          if (window.CEAIReportA4Viewer) {
            window.CEAIReportA4Viewer.open(savedReport);
          }
          // Refresh list if reports tab is open
          if (typeof window.refreshAIReportsList === "function") {
            window.refreshAIReportsList();
          }
        }, 300);
      } catch (err) {
        alert(isEn ? `Report generation error: ${err.message}` : `Erro na geração do relatório: ${err.message}`);
      } finally {
        progressBox?.classList.add("d-none");
        if (generateBtn) generateBtn.disabled = false;
      }
    },

    async openApiKeyModal() {
      const isEn = getLang() === "en";
      const user = getUser();
      const userRole = String(user?.role || "").trim();
      const isAdmin = ["Super Admin", "National Admin", "Main Pastor", "Administrator"].includes(userRole) || Boolean(user?.can_view_all_churches);

      if (!isAdmin) {
        alert(isEn 
          ? "🔒 Access Restricted: Only Portal Administrators (Super Admin / National Leadership) can modify or configure the centralized AI Engine API key. All users share the centrally configured engine." 
          : "🔒 Acesso Restrito: Apenas a Administração Geral (Super Admin / Liderança Nacional) tem permissão para alterar ou configurar a chave da IA. Todos os utilizadores partilham o motor central sincronizado.");
        return;
      }

      const currentKey = window.CEGeminiAIService ? window.CEGeminiAIService.getApiKey() : "";
      const promptMsg = isEn
        ? "🤖 CONFIGURE CENTRAL AI REPORT ENGINE (SYNCS IMMEDIATELY TO ALL USERS):\n\n" +
          "1. Free Built-in Engine (Default): Leave EMPTY to generate reports without any key or billing account.\n\n" +
          "2. Free Groq Cloud (Llama 3.3): Enter key starting with 'gsk_' (Get 100% free key at: https://console.groq.com/keys - No credit card required!)\n\n" +
          "3. Google Gemini: Enter your Google AI Studio key (if billing enabled at: https://aistudio.google.com/app/apikey)\n\n" +
          "Enter API Key (saving will immediately synchronize across all users and devices via Supabase):"
        : "🤖 CONFIGURAR MOTOR CENTRAL DE IA (SINCRONIZAÇÃO IMEDIATA PARA TODOS OS UTILIZADORES):\n\n" +
          "1. Motor Integrado Gratuito (Padrão): Deixe VAZIO para usar sem qualquer chave nem conta de faturação.\n\n" +
          "2. Groq Cloud Gratuito (Llama 3.3): Insira a chave que começa com 'gsk_' (Obtenha chave grátis em: https://console.groq.com/keys - Sem cartão de crédito nem faturação!)\n\n" +
          "3. Google Gemini: Insira a sua chave Gemini (se tiver faturação ativada no Google AI Studio).\n\n" +
          "Insira a chave (ao salvar, será sincronizada imediatamente para todos os utilizadores via Supabase):";

      const entered = prompt(promptMsg, currentKey);
      if (entered !== null) {
        const trimmed = entered.trim();
        if (trimmed) {
          if (window.CEGeminiAIService.testApiKey) {
            const testResult = await window.CEGeminiAIService.testApiKey(trimmed);
            if (testResult.ok) {
              window.CEGeminiAIService.setApiKey(trimmed);
              const modelInfo = testResult.activeModel ? ` (${testResult.activeModel})` : "";
              alert(isEn 
                ? `✅ AI Engine connected successfully!${modelInfo}\n\n☁️ Synchronized immediately across all portal users and devices via Cloud Settings.` 
                : `✅ Motor IA validado e ativado com sucesso!${modelInfo}\n\n☁️ Sincronizado imediatamente para todos os utilizadores e dispositivos do portal via Nuvem.`);
            } else {
              // On failure, do NOT keep the broken key! Revert to free built-in engine
              window.CEGeminiAIService.setApiKey("");
              alert(isEn 
                ? `⚠️ Key verification failed: ${testResult.message || "Invalid key"}.\n\n✨ Reverted to the Free Built-in Intelligence Engine (No Billing Required). You can generate reports immediately!` 
                : `⚠️ A verificação da chave falhou: ${testResult.message || "Chave inválida"}.\n\n✨ O sistema ativou automaticamente o Motor Integrado Gratuito (Sem Faturação e Sem Cartão). Pode gerar relatórios imediatamente!`);
            }
          } else {
            window.CEGeminiAIService.setApiKey(trimmed);
            alert(isEn 
              ? "✅ AI key configured and synchronized successfully!" 
              : "✅ Chave configurada e sincronizada com sucesso!");
          }
        } else {
          window.CEGeminiAIService.setApiKey("");
          alert(isEn 
            ? "✨ Configuration set to Free Built-in Intelligence Engine (No Billing Required).\n\n☁️ Synchronized immediately across all portal users." 
            : "✨ Configuração reposta para o Motor Integrado Gratuito (Sem Faturação e Sem Cartão).\n\n☁️ Sincronizado imediatamente para todos os utilizadores do portal.");
        }

        // Dynamically update the key button label on the open modal
        const keyBtn = document.querySelector("#btnConfigGeminiKey");
        if (keyBtn) {
          const has = window.CEGeminiAIService.hasApiKey();
          const curr = window.CEGeminiAIService.getApiKey();
          const isG = curr.startsWith("gsk_");
          const label = has
            ? (isG ? (isEn ? "🟢 Groq Llama 3.3 Active" : "🟢 Groq Llama 3.3 Ativo") : (isEn ? "🟢 Gemini AI Active" : "🟢 Chave Gemini Ativa"))
            : (isEn ? "✨ Free Built-in Engine (No Billing)" : "✨ Motor Integrado Gratuito (Sem Faturação)");
          keyBtn.innerHTML = `<i class="bi bi-key-fill me-1"></i>${label}`;
        }
      }
    },

    openCellGroupComparisonModal() {
      const user = getUser();
      const isEn = getLang() === "en";
      if (!window.CEReportsFramework?.canExportDomain?.(user, "cell")) return;
      const allChurches = Array.isArray(window.state?.churches) ? window.state.churches : [];
      const canChooseChurch = Boolean(user?.can_view_all_churches || ["Super Admin", "National Admin", "Main Pastor"].includes(user?.role));
      const churches = allChurches
        .filter((church) => canChooseChurch || String(church.id) === String(user?.church_id || ""))
        .sort((a, b) => String(a.public_name || a.church_name || a.name || "").localeCompare(String(b.public_name || b.church_name || b.name || "")));
      const selectedChurch = String(user?.church_id || "");
      const churchOptions = churches.map((church) => {
        const label = church.public_name || church.church_name || church.name || church.id;
        return `<option value="${escapeHtml(church.id)}" ${String(church.id) === selectedChurch ? "selected" : ""}>${escapeHtml(label)}</option>`;
      }).join("");
      const now = new Date();
      const month = new Intl.DateTimeFormat(isEn ? "en" : "pt-PT", { month: "long", year: "numeric" }).format(now);
      const lastMonth = new Intl.DateTimeFormat(isEn ? "en" : "pt-PT", { month: "long", year: "numeric" }).format(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      let modalEl = document.getElementById("ceAIGroupComparisonModal");
      if (!modalEl) {
        modalEl = document.createElement("div");
        modalEl.id = "ceAIGroupComparisonModal";
        modalEl.className = "modal fade ce-reports-modal";
        modalEl.tabIndex = -1;
        modalEl.setAttribute("aria-hidden", "true");
        document.body.appendChild(modalEl);
      }
      modalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable"><div class="modal-content shadow-lg">
          <div class="modal-header p-3 p-md-4"><div>
            <h5 class="modal-title fw-bold mb-1">${isEn ? "Cell group comparison sheet" : "Comparação de relatórios por grupo"}</h5>
            <div class="small text-secondary">${isEn ? "One landscape page per group, with submitted cells beside missing cells. Built from cell report records, without AI interpretation." : "Uma página horizontal por grupo, com células submetidas ao lado das que faltam. Criada a partir dos registos de células, sem interpretação da IA."}</div>
          </div><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="${isEn ? "Close" : "Fechar"}"></button></div>
          <div class="modal-body p-3 p-md-4"><div class="row g-3">
            <div class="col-md-7"><label class="form-label fw-semibold" for="aiGroupComparisonChurch">${isEn ? "Church" : "Igreja"}</label><select class="form-select" id="aiGroupComparisonChurch" required><option value="">${isEn ? "Select a church" : "Seleccione uma igreja"}</option>${churchOptions}</select></div>
            <div class="col-md-5"><label class="form-label fw-semibold" for="aiGroupComparisonPeriod">${isEn ? "Period" : "Período"}</label><select class="form-select" id="aiGroupComparisonPeriod">
              <option value="month">${isEn ? `This month (${month})` : `Este mês (${month})`}</option>
              <option value="last_month">${isEn ? `Previous month (${lastMonth})` : `Mês anterior (${lastMonth})`}</option>
              <option value="quarter">${isEn ? "Last quarter" : "Último trimestre"}</option>
              <option value="year">${isEn ? `Year ${now.getFullYear()}` : `Ano ${now.getFullYear()}`}</option>
              <option value="custom">${isEn ? "Custom date range" : "Período personalizado"}</option>
            </select></div>
            <div class="col-12 d-none" id="aiGroupComparisonCustomDates"><div class="row g-3">
              <div class="col-md-6"><label class="form-label fw-semibold" for="aiGroupComparisonFrom">${isEn ? "From" : "De"}</label><input class="form-control" id="aiGroupComparisonFrom" type="date"></div>
              <div class="col-md-6"><label class="form-label fw-semibold" for="aiGroupComparisonTo">${isEn ? "To" : "Até"}</label><input class="form-control" id="aiGroupComparisonTo" type="date"></div>
            </div></div>
          </div><div class="alert alert-danger py-2 mt-3 d-none" id="aiGroupComparisonError" role="alert"></div></div>
          <div class="modal-footer d-flex justify-content-between gap-2"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">${isEn ? "Cancel" : "Cancelar"}</button><div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-outline-info" data-comparison-format="excel"><i class="bi bi-file-earmark-excel me-1"></i>${isEn ? "Export Excel" : "Exportar Excel"}</button>
            <button type="button" class="btn btn-primary" data-comparison-format="pdf"><i class="bi bi-file-earmark-pdf me-1"></i>${isEn ? "Export PDF" : "Exportar PDF"}</button>
          </div></div>
        </div></div>`;

      const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
      bsModal.show();
      const periodSelect = modalEl.querySelector("#aiGroupComparisonPeriod");
      const customDates = modalEl.querySelector("#aiGroupComparisonCustomDates");
      periodSelect?.addEventListener("change", () => {
        const isCustom = periodSelect.value === "custom";
        customDates?.classList.toggle("d-none", !isCustom);
        modalEl.querySelector("#aiGroupComparisonFrom").required = isCustom;
        modalEl.querySelector("#aiGroupComparisonTo").required = isCustom;
      });
      modalEl.querySelectorAll("[data-comparison-format]").forEach((button) => {
        button.addEventListener("click", async () => {
          const churchId = modalEl.querySelector("#aiGroupComparisonChurch")?.value || "";
          const period = periodSelect?.value || "month";
          const dateFrom = modalEl.querySelector("#aiGroupComparisonFrom")?.value || "";
          const dateTo = modalEl.querySelector("#aiGroupComparisonTo")?.value || "";
          const error = modalEl.querySelector("#aiGroupComparisonError");
          const message = !churchId
            ? (isEn ? "Select a church first." : "Seleccione uma igreja primeiro.")
            : (period === "custom" && (!dateFrom || !dateTo || dateFrom > dateTo)
              ? (isEn ? "Select a valid start and end date." : "Seleccione datas inicial e final válidas.")
              : "");
          if (message) {
            error.textContent = message;
            error.classList.remove("d-none");
            return;
          }
          error.classList.add("d-none");
          const oldText = button.innerHTML;
          modalEl.querySelectorAll("[data-comparison-format]").forEach((item) => { item.disabled = true; });
          button.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span>${isEn ? "Preparing..." : "A preparar..."}`;
          try {
            await window.CECellGroupComparisonReports.export({ churchId, period, dateFrom, dateTo, format: button.dataset.comparisonFormat });
            bsModal.hide();
          } catch (exportError) {
            error.textContent = exportError?.message || (isEn ? "Could not create the comparison sheet." : "Não foi possível criar a folha de comparação.");
            error.classList.remove("d-none");
          } finally {
            modalEl.querySelectorAll("[data-comparison-format]").forEach((item) => { item.disabled = false; });
            button.innerHTML = oldText;
          }
        });
      });
    },

    /**
     * Renders the Reports History Table
     */
    async renderHistoryView(containerEl) {
      if (!containerEl) return;
      const isEn = getLang() === "en";

      const titleText = isEn ? "AI Reports History" : "Histórico de Relatórios com IA";
      const subtitleText = isEn
        ? "View, print, or dispatch previously generated official reports via WhatsApp"
        : "Consulte, imprima ou envie via WhatsApp os relatórios oficiais gerados anteriormente";
      const newReportBtnLabel = isEn ? "New AI Report" : "Novo Relatório com IA";
      const colCode = isEn ? "CODE" : "CÓDIGO";
      const colTitle = isEn ? "REPORT TITLE" : "TÍTULO DO RELATÓRIO";
      const colScope = isEn ? "SCOPE / CONGREGATION" : "ÂMBITO / CONGREGAÇÃO";
      const colAuthor = isEn ? "AUTHOR / ROLE" : "AUTOR / CARGO";
      const colDate = isEn ? "DATE" : "DATA";
      const colActions = isEn ? "ACTIONS" : "AÇÕES";
      const loadingText = isEn ? "Loading reports from Supabase..." : "A carregar relatórios do Supabase...";
      const canExportCellComparison = Boolean(window.CEReportsFramework?.canExportDomain?.(getUser(), "cell"));

      containerEl.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h5 class="fw-bold mb-0 text-white"><i class="bi bi-clock-history me-2 text-info"></i>${titleText}</h5>
            <small class="text-secondary" style="font-size: 0.78rem;">${subtitleText}</small>
          </div>
          <div class="d-flex flex-wrap gap-2">
            ${canExportCellComparison ? `<button type="button" class="btn btn-sm btn-outline-info fw-bold" id="btnOpenAIGroupComparison"><i class="bi bi-columns-gap me-1"></i>${isEn ? "Group comparison sheet" : "Comparação por grupo"}</button>` : ""}
            <button type="button" class="btn btn-sm btn-primary fw-bold" id="btnOpenAICreateFromHistory" style="background: linear-gradient(135deg, #0284c7 0%, #2563eb 100%); border: none;">
              <i class="bi bi-stars me-1"></i>${newReportBtnLabel}
            </button>
          </div>
        </div>
        <div class="table-responsive">
          <table class="table table-dark table-hover align-middle" style="background: #0f172a; border: 1px solid #1e293b; font-size: 0.85rem;">
            <thead>
              <tr style="border-bottom: 2px solid #334155; color: #94a3b8;">
                <th>${colCode}</th>
                <th>${colTitle}</th>
                <th>${colScope}</th>
                <th>${colAuthor}</th>
                <th>${colDate}</th>
                <th class="text-end">${colActions}</th>
              </tr>
            </thead>
            <tbody id="aiReportsHistoryTbody">
              <tr><td colspan="6" class="text-center py-4 text-secondary"><div class="spinner-border spinner-border-sm me-2"></div>${loadingText}</td></tr>
            </tbody>
          </table>
        </div>
      `;

      containerEl.querySelector("#btnOpenAICreateFromHistory")?.addEventListener("click", () => {
        this.openCreationModal();
      });
      containerEl.querySelector("#btnOpenAIGroupComparison")?.addEventListener("click", () => {
        this.openCellGroupComparisonModal();
      });

      window.refreshAIReportsList = async () => {
        const tbody = containerEl.querySelector("#aiReportsHistoryTbody");
        if (!tbody) return;
        const reports = await window.CEAIReportsBridge.listReports();

        if (reports.length === 0) {
          const emptyMsg = isEn
            ? 'No AI reports generated yet in this scope. Click "New AI Report" above to create the first one.'
            : 'Nenhum relatório com IA gerado ainda neste âmbito. Clique em "Novo Relatório com IA" acima para criar o primeiro.';
          tbody.innerHTML = `
            <tr>
              <td colspan="6" class="text-center py-4 text-secondary">
                <i class="bi bi-file-earmark-text fs-3 d-block mb-1"></i>
                ${emptyMsg}
              </td>
            </tr>
          `;
          return;
        }

        tbody.innerHTML = reports.map((r) => `
          <tr style="border-bottom: 1px solid #1e293b;">
            <td>
              <span class="badge bg-dark border border-secondary text-info font-monospace">${escapeHtml(r.report_number || "REP-AI")}</span>
            </td>
            <td>
              <strong style="color: #f8fafc;">${escapeHtml(r.title)}</strong>
              <div class="text-secondary small" style="font-size: 0.72rem;">${escapeHtml(r.period_range || r.period)}</div>
            </td>
            <td>
              <span class="badge bg-secondary text-light">${escapeHtml(r.church_name || (isEn ? "Local Church" : "Igreja Local"))}</span>
            </td>
            <td>
              <div>${escapeHtml(r.author_name)}</div>
              <small class="text-secondary">${escapeHtml(r.author_role)}</small>
            </td>
            <td>
              <small class="text-secondary">${new Date(r.created_at).toLocaleDateString(isEn ? "en-US" : "pt-MZ")}</small>
            </td>
            <td class="text-end">
              <div class="btn-group btn-group-sm">
                <button type="button" class="btn btn-outline-info btn-view-a4" data-id="${escapeHtml(r.id)}" title="${isEn ? "View in A4" : "Visualizar em A4"}">
                  <i class="bi bi-file-earmark-pdf me-1"></i>A4
                </button>
                <button type="button" class="btn btn-outline-success btn-open-wa" data-id="${escapeHtml(r.id)}" title="${isEn ? "Send via WhatsApp" : "Enviar via WhatsApp"}">
                  <i class="bi bi-whatsapp"></i>
                </button>
              </div>
            </td>
          </tr>
        `).join("");

        // Attach action handlers
        tbody.querySelectorAll(".btn-view-a4").forEach((b) => {
          b.addEventListener("click", async () => {
            const id = b.getAttribute("data-id");
            const rep = await window.CEAIReportsBridge.getReportById(id);
            if (rep && window.CEAIReportA4Viewer) {
              window.CEAIReportA4Viewer.open(rep);
            }
          });
        });

        tbody.querySelectorAll(".btn-open-wa").forEach((b) => {
          b.addEventListener("click", async () => {
            const id = b.getAttribute("data-id");
            const rep = await window.CEAIReportsBridge.getReportById(id);
            if (rep && window.CEAIReportWhatsAppModal) {
              window.CEAIReportWhatsAppModal.open(rep);
            }
          });
        });
      };

      await window.refreshAIReportsList();
    }
  };

  window.CEAIReportsModule = CEAIReportsModule;
})();
