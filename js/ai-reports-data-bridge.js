/**
 * AI Reports Data Bridge — Christ Embassy Mozambique Operations
 * Manages storage, retrieval, and synchronization of AI-generated reports.
 * Dual-write: Supabase (ai_reports_history table) + LocalStorage with realistic seeds.
 * Enforces strict role-based access control (RBAC) scoping on retrieval.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "ce-data-layer:ai-reports-history";

  const SEED_REPORTS = [
    {
      id: "ai-rep-seed-001",
      report_number: "REP-AI-202610-001",
      title: "Relatório Pastoral Executivo — Desempenho e Crescimento Mensal",
      prompt: "Gerar relatório executivo com análise de crescimento de almas, frequência aos cultos e desempenho das células no mês de Outubro 2026.",
      report_type: "executive",
      period: "month",
      period_range: "01 a 15 de Outubro de 2026",
      user_id: "u-admin-1",
      author_name: "Pastor Principal / Coordenação Nacional",
      author_role: "Main Pastor",
      author_email: "pastor@embaixadadecristo.org",
      scope: "all",
      church_id: "a1111111-1111-4111-8111-111111111101",
      church_name: "Maputo HQ (Sede)",
      cell_group_name: "",
      cell_name: "",
      department: "Gabinete Pastoral",
      model_used: "gemini-2.5-flash",
      report_data: {
        title: "Relatório Pastoral Executivo — Desempenho e Crescimento Mensal",
        period_label: "01 a 15 de Outubro de 2026",
        church_scope: "Âmbito Nacional — Todas as Congregações",
        executive_summary: "Durante a primeira quinzena de Outubro de 2026, as congregações da Christ Embassy em Moçambique registaram uma aceleração notável na mobilização celular e colheita de almas. O foco intensivo em Primeiros Visitantes resultou numa taxa de conversão de 78% para a Escola de Fundação. A assiduidade geral aos cultos de Domingo manteve-se em níveis elevados (91.4% de presença da membresia ativa), com destaque especial para a congregação de Matola e Choupal.",
        kpis: [
          { label: "Total de Membros Ativos", value: "1.428", subtext: "+4.2% este mês", type: "primary" },
          { label: "Almas Ganhas no Mês", value: "87", subtext: "Meta de 100 em 87%", type: "success" },
          { label: "Primeiros Visitantes", value: "114", subtext: "78% encaminhados à Fundação", type: "info" },
          { label: "Presença Média Domingo", value: "1.280", subtext: "91.4% de adesão", type: "warning" },
          { label: "Reuniões de Célula", value: "48 / sem", subtext: "100% de relatórios submetidos", type: "secondary" }
        ],
        tables: [
          {
            title: "Desempenho Comparativo por Congregação",
            headers: ["Congregação", "Pastor Responsável", "Membros", "Almas Ganhas", "Presença Média", "Status"],
            rows: [
              ["Maputo HQ (Sede)", "Pastor Principal", "820", "48", "765 (93%)", "Excelente"],
              ["E.C. Matola", "Pastora Clarissa", "310", "22", "278 (89%)", "Crescimento Firme"],
              ["E.C. Choupal", "Pastora Reina Ume", "185", "12", "162 (88%)", "Ascendente"],
              ["E.C. Maxaquene", "Pastor Valdemiro", "113", "5", "95 (84%)", "Estável / Reativação"]
            ]
          }
        ],
        strategic_observations: [
          "A integração dos Primeiros Visitantes nos cultos de Quarta-feira e Domingo atingiu o nível mais alto dos últimos 3 trimestres.",
          "O Ministério de Células na Matola demonstrou alto dinamismo na multiplicação de células jovens.",
          "A congregação de Maxaquene necessita de reforço na mobilização da liderança de departamentos para elevar a taxa de retenção da Escola de Fundação para acima de 85%."
        ],
        pastoral_recommendations: [
          "Promover vigília de avivamento e capacitação de Líderes de Célula no final do mês corrente.",
          "Instituir programa piloto de acolhimento personalizado para reter 90% dos Primeiros Visitantes.",
          "Distribuir 500 exemplares adicionais da Rapsódia das Realidades nas zonas residenciais em redor de Maxaquene e Choupal."
        ]
      },
      whatsapp_summary: "🕊️ *CHRIST EMBASSY MOÇAMBIQUE*\n📊 *RELATÓRIO PASTORAL EXECUTIVO*\n📍 *Âmbito:* Nacional (Todas as Congregações)\n📅 *Período:* 01-15 Outubro 2026\n👤 *Autor:* Pastor Principal\n\n🎯 *INDICADORES-CHAVE:*\n• *Membros Ativos:* 1.428 (+4.2%)\n• *Almas Ganhas:* 87 ✝️\n• *Primeiros Visitantes:* 114 (78% na Fundação)\n• *Presença Média Domingo:* 1.280 (91.4%)\n\n📝 *RESUMO EXECUTIVO:*\nCrescimento acelerado na mobilização celular e forte retenção de novos convertidos. Matola e Choupal em forte expansão.\n\n🔗 *Relatório Completo A4 disponível no Portal CE.*",
      created_at: "2026-10-14T08:30:00.000Z",
      updated_at: "2026-10-14T08:30:00.000Z"
    },
    {
      id: "ai-rep-seed-002",
      report_number: "REP-AI-202610-002",
      title: "Relatório de Saúde das Células & Almas — Grupo Visionários",
      prompt: "Avaliar o desempenho semanal das células do Grupo Visionários, frequência dos líderes e almas adicionadas.",
      report_type: "cell_growth",
      period: "month",
      period_range: "Outubro 2026",
      user_id: "u-admin-1",
      author_name: "Coordenação Celular",
      author_role: "Cell Ministry Head",
      author_email: "celulas@embaixadadecristo.org",
      scope: "church",
      church_id: "a1111111-1111-4111-8111-111111111101",
      church_name: "Maputo HQ (Sede)",
      cell_group_name: "Grupo Visionários",
      cell_name: "",
      department: "Ministério de Células",
      model_used: "gemini-2.5-flash",
      report_data: {
        title: "Relatório de Saúde das Células & Almas — Grupo Visionários",
        period_label: "Outubro 2026",
        church_scope: "Maputo HQ (Sede)",
        executive_summary: "O Grupo de Células Visionários alcançou um marco expressivo com 100% de pontualidade nos relatórios semanais. Foram realizadas 16 reuniões de célula com uma assistência total acumulada de 248 pessoas. 22 novas pessoas confessaram Jesus Cristo como Senhor e Salvador durante os encontros.",
        kpis: [
          { label: "Células Ativas", value: "6", subtext: "1 pronta a multiplicar", type: "success" },
          { label: "Novos Convertidos", value: "22", subtext: "100% registados no FEVO", type: "primary" },
          { label: "Frequência Média por Célula", value: "15.5", subtext: "Capacidade ideal", type: "info" },
          { label: "Ofertas de Célula", value: "18.450 MZN", subtext: "Entregues à tesouraria", type: "warning" }
        ],
        tables: [
          {
            title: "Desempenho por Célula no Grupo Visionários",
            headers: ["Nome da Célula", "Líder de Célula", "Membros", "Almas Ganhas", "Reuniões", "Oferta Total"],
            rows: [
              ["Célula Visionários 1", "Líder Designado", "18", "7", "4 / 4", "4.800 MZN"],
              ["Célula Visionários 2", "Líder Designado", "16", "5", "4 / 4", "3.950 MZN"],
              ["Célula Visionários 3", "Líder Designado", "14", "4", "4 / 4", "3.200 MZN"],
              ["Célula Visionários 4", "Líder Designado", "12", "3", "4 / 4", "2.900 MZN"],
              ["Célula Visionários 5", "Líder Designado", "15", "3", "4 / 4", "3.600 MZN"]
            ]
          }
        ],
        strategic_observations: [
          "A Célula Visionários 1 atingiu 18 membros regulares e preenche todos os requisitos bíblicos e operacionais para multiplicação.",
          "O discipulado pós-reunião tem garantido que 85% dos novos convertidos compareçam aos cultos de Domingo na igreja sede."
        ],
        pastoral_recommendations: [
          "Proceder à consagração e multiplicação da Célula Visionários 1 na reunião de líderes do dia 25 de Outubro.",
          "Capacitar novos assistentes de célula no Curso de Liderança Celular."
        ]
      },
      whatsapp_summary: "🕊️ *CHRIST EMBASSY MAPUTO*\n📊 *RELATÓRIO DE SAÚDE CELULAR*\n📍 *Igreja:* Maputo HQ | *Grupo:* Visionários\n👤 *Coordenação Celular* | *Outubro 2026*\n\n🎯 *DESTAQUES:* \n• *Células Ativas:* 6 (1 em multiplicação)\n• *Novas Almas:* 22 ✝️\n• *Frequência Média:* 15.5 por célula\n• *Ofertas:* 18.450 MZN\n\n⭐ *A Célula Visionários 1 atingiu 18 membros e está pronta para multiplicação.*\n\n🔗 *Documento A4 oficial disponível no Portal.*",
      created_at: "2026-10-13T14:15:00.000Z",
      updated_at: "2026-10-13T14:15:00.000Z"
    }
  ];

  function loadLocalReports() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_REPORTS));
        return [...SEED_REPORTS];
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed.filter(r => !/vit[oó]ria|esperan[cç]a|renascer/i.test(r.cell_group_name || r.title || ""));
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned.length ? cleaned : SEED_REPORTS));
          return cleaned.length ? cleaned : [...SEED_REPORTS];
        }
        return parsed;
      }
      return [...SEED_REPORTS];
    } catch (e) {
      console.warn("[CE AI Reports] Error reading localStorage, using seeds", e);
      return [...SEED_REPORTS];
    }
  }

  function saveLocalReports(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.warn("[CE AI Reports] Error saving to localStorage", e);
    }
  }

  function getSupabaseClient() {
    const canonical =
      (typeof window.CESupabase?.getSupabaseFoundationClient === "function" && window.CESupabase.getSupabaseFoundationClient()) ||
      (typeof window.CESupabase?.getSupabaseAuthClient === "function" && window.CESupabase.getSupabaseAuthClient()) ||
      (typeof window.CESupabase?.getSupabaseClient === "function" && window.CESupabase.getSupabaseClient()) ||
      window.CESupabase?.client ||
      window.supabaseClient;
    if (canonical) {
      window.supabaseClient = canonical;
      return canonical;
    }
    if (window.supabase && typeof window.supabase.createClient === "function" && window.__CE_ENV__) {
      try {
        return window.supabase.createClient(
          window.__CE_ENV__.VITE_SUPABASE_URL,
          window.__CE_ENV__.VITE_SUPABASE_ANON_KEY,
          { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
        );
      } catch (_) {}
    }
    return null;
  }

  /**
   * Filter reports according to user's RBAC scope
   */
  function filterReportsByRole(list, user) {
    if (!user) return [];
    const role = user.role || "";
    const isNationalScope = ["Super Admin", "Main Pastor", "National Admin"].includes(role) || Boolean(user.can_view_all_churches);

    if (isNationalScope) {
      return list;
    }

    const userChurchId = String(user.church_id || "");
    const userRole = String(user.role || "");
    const userEmail = String(user.email || "").toLowerCase();
    const userId = String(user.id || "");

    return list.filter((r) => {
      // 1. Author can always see their own reports
      if (r.user_id && String(r.user_id) === userId) return true;
      if (r.author_email && String(r.author_email).toLowerCase() === userEmail) return true;

      // 2. Church Pastor / Church Admin can see any report generated within their church
      if (["Church Pastor", "Church Admin", "Group Pastor"].includes(userRole)) {
        if (r.church_id && String(r.church_id) === userChurchId) return true;
      }

      // 3. Department Head can see reports of their department in their church
      if (userRole === "Department Head" && user.department) {
        if (String(r.church_id) === userChurchId && r.department === user.department) return true;
      }

      // 4. Cell Leader / Cell Group Leader
      if (["Cell Leader", "Cell Assistant", "Cell Group Leader"].includes(userRole)) {
        if (user.cell_name && r.cell_name === user.cell_name) return true;
        if (user.cell_group_name && r.cell_group_name === user.cell_group_name) return true;
      }

      return false;
    });
  }

  const CEAIReportsBridge = {
    /**
     * List reports scoped to the active user
     */
    async listReports(user = window.activeUser) {
      const local = loadLocalReports();
      const sb = getSupabaseClient();

      if (sb) {
        try {
          const { data, error } = await sb
            .from("ai_reports_history")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(100);

          if (!error && Array.isArray(data)) {
            // Merge remote with local items not yet in remote
            const remoteIds = new Set(data.map((d) => String(d.id)));
            const unpushedLocal = local.filter((l) => !remoteIds.has(String(l.id)));
            const merged = [...data, ...unpushedLocal].sort(
              (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
            );
            saveLocalReports(merged);
            return filterReportsByRole(merged, user);
          }
        } catch (err) {
          console.warn("[CE AI Reports] Supabase fetch fallback to local", err);
        }
      }

      return filterReportsByRole(local, user);
    },

    filterReportsByRole(list, user = window.activeUser) {
      return filterReportsByRole(list, user);
    },

    /**
     * Get single report by ID
     */
    async getReportById(id, user = window.activeUser) {
      const list = await this.listReports(user);
      return list.find((r) => String(r.id) === String(id) || r.report_number === id) || null;
    },

    /**
     * Save newly generated report
     */
    async saveReport(reportPayload, user = window.activeUser) {
      const stamp = new Date();
      const yearMonth = stamp.toISOString().slice(0, 7).replace("-", "");
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const reportNumber = reportPayload.report_number || `REP-AI-${yearMonth}-${randomSuffix}`;

      const fullReport = {
        id: reportPayload.id || `ai-rep-${Date.now()}-${randomSuffix}`,
        report_number: reportNumber,
        title: reportPayload.title || "Relatório com Inteligência Artificial",
        prompt: reportPayload.prompt || "",
        report_type: reportPayload.report_type || "general",
        period: reportPayload.period || "month",
        period_range: reportPayload.period_range || "Período Recente",
        user_id: user?.id || null,
        author_name: user?.name || user?.full_name || "Líder Autorizado",
        author_role: user?.role || "Obreiro",
        author_email: user?.email || "",
        scope: reportPayload.scope || (user?.can_view_all_churches ? "all" : "church"),
        church_id: reportPayload.church_id || user?.church_id || null,
        church_name: reportPayload.church_name || user?.church_name || "Igreja Local",
        cell_group_name: reportPayload.cell_group_name || user?.cell_group_name || "",
        cell_name: reportPayload.cell_name || user?.cell_name || "",
        department: reportPayload.department || user?.department || "Geral",
        model_used: reportPayload.model_used || "gemini-2.5-flash",
        report_data: reportPayload.report_data || {},
        whatsapp_summary: reportPayload.whatsapp_summary || "",
        created_at: stamp.toISOString(),
        updated_at: stamp.toISOString()
      };

      // 1. Dual-write to LocalStorage
      const local = loadLocalReports();
      local.unshift(fullReport);
      saveLocalReports(local);

      // 2. Dual-write to Supabase
      const sb = getSupabaseClient();
      if (sb) {
        try {
          const { error } = await sb.from("ai_reports_history").insert([fullReport]);
          if (error) {
            console.warn("[CE AI Reports] Supabase insert note (cached locally):", error.message);
          } else {
            console.info("[CE AI Reports] Successfully persisted report to Supabase:", reportNumber);
          }
        } catch (err) {
          console.warn("[CE AI Reports] Remote sync deferred, kept in local storage", err);
        }
      }

      return fullReport;
    },

    /**
     * Delete report
     */
    async deleteReport(id, user = window.activeUser) {
      let local = loadLocalReports();
      local = local.filter((r) => String(r.id) !== String(id));
      saveLocalReports(local);

      const sb = getSupabaseClient();
      if (sb) {
        try {
          await sb.from("ai_reports_history").delete().eq("id", id);
        } catch (_) {}
      }
      return true;
    }
  };

  window.CEAIReportsBridge = CEAIReportsBridge;
})();
