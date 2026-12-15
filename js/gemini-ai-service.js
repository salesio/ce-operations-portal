/**
 * Google Gemini AI Service — Christ Embassy Mozambique Operations
 * Integrates directly with Google Gemini API (v1beta) to generate structured executive
 * reports tailored for ministry leadership, pastors, deacons, and department heads.
 */
(function () {
  "use strict";

  const STORAGE_KEY_GEMINI_KEY = "ce_gemini_api_key";
  const STORAGE_KEY_ACTIVE_MODEL = "ce_gemini_active_model";
  const DEFAULT_MODEL = "gemini-2.5-flash";
  const AI_REPORT_RESPONSE_SCHEMA = {
    type: "object",
    properties: {
      title: { type: "string" },
      period_label: { type: "string" },
      church_scope: { type: "string" },
      author_info: { type: "string" },
      executive_summary: { type: "string" },
      kpis: { type: "array", items: { type: "object", properties: { label: { type: "string" }, value: { type: "string" }, subtext: { type: "string" }, type: { type: "string" } }, required: ["label", "value"] } },
      tables: { type: "array", items: { type: "object", properties: { title: { type: "string" }, headers: { type: "array", items: { type: "string" } }, rows: { type: "array", items: { type: "array", items: { type: "string" } } } }, required: ["title", "headers", "rows"] } },
      strategic_observations: { type: "array", items: { type: "string" } },
      pastoral_recommendations: { type: "array", items: { type: "string" } },
      whatsapp_summary: { type: "string" }
    },
    required: ["title", "period_label", "church_scope", "author_info", "executive_summary", "kpis", "tables", "strategic_observations", "pastoral_recommendations", "whatsapp_summary"]
  };

  const SUPABASE_URL = (window.__CE_ENV__ && window.__CE_ENV__.VITE_SUPABASE_URL) || "https://portal.embaixadadecristo.org/supabase";
  const SUPABASE_ANON_KEY = (window.__CE_ENV__ && window.__CE_ENV__.VITE_SUPABASE_ANON_KEY) || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkxNDU0ODUzLCJleHAiOjIxMDY4MTQ4NTN9.xMLsM1EBKV-hJCWRsYjpXP91ESaq5Msns9FawCVMJh0";

  let lastSyncTime = 0;

  async function syncApiKeyFromCloud(force = false) {
    const now = Date.now();
    if (!force && (now - lastSyncTime < 60000) && localStorage.getItem(STORAGE_KEY_GEMINI_KEY)) {
      return getApiKey();
    }
    try {
      const url = `${SUPABASE_URL}/rest/v1/system_settings?key=in.(ai_gemini_api_key,ai_active_model)&select=key,value`;
      const res = await fetch(url, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
      });
      if (res.ok) {
        const rows = await res.json();
        const keyRow = rows.find((r) => r.key === "ai_gemini_api_key");
        const modelRow = rows.find((r) => r.key === "ai_active_model");

        if (keyRow && keyRow.value) {
          localStorage.setItem(STORAGE_KEY_GEMINI_KEY, String(keyRow.value).trim());
        }
        if (modelRow && modelRow.value) {
          localStorage.setItem(STORAGE_KEY_ACTIVE_MODEL, String(modelRow.value).trim());
        }
        lastSyncTime = now;
      }
    } catch (e) {
      console.warn("[CE Gemini AI] Cloud settings sync error:", e.message);
    }
    return getApiKey();
  }

  async function pushApiKeyToCloud(key) {
    try {
      const endpoint = `${SUPABASE_URL}/rest/v1/system_settings?on_conflict=key`;
      if (!key) {
        await fetch(`${SUPABASE_URL}/rest/v1/system_settings?key=eq.ai_gemini_api_key`, {
          method: "DELETE",
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
        });
      } else {
        await fetch(endpoint, {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates"
          },
          body: JSON.stringify({
            key: "ai_gemini_api_key",
            value: String(key).trim(),
            value_type: "string",
            module: "ai_reports",
            is_sensitive: true,
            is_system: false,
            updated_at: new Date().toISOString()
          })
        });
      }
    } catch (e) {
      console.warn("[CE Gemini AI] Error pushing API key to cloud:", e.message);
    }
  }

  async function pushModelToCloud(modelName) {
    try {
      const endpoint = `${SUPABASE_URL}/rest/v1/system_settings?on_conflict=key`;
      await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates"
        },
        body: JSON.stringify({
          key: "ai_active_model",
          value: String(modelName).trim(),
          value_type: "string",
          module: "ai_reports",
          is_sensitive: false,
          is_system: false,
          updated_at: new Date().toISOString()
        })
      });
    } catch (_) {}
  }

  function getApiKey() {
    try {
      const fromEnv = window.__CE_ENV__ && window.__CE_ENV__.VITE_GEMINI_API_KEY;
      if (fromEnv && String(fromEnv).trim() && !String(fromEnv).includes("YOUR_")) {
        return String(fromEnv).trim();
      }
      const fromStorage = localStorage.getItem(STORAGE_KEY_GEMINI_KEY);
      if (fromStorage && String(fromStorage).trim()) {
        return String(fromStorage).trim();
      }
    } catch (_) {}
    return "";
  }

  function setApiKey(key) {
    try {
      if (!key) {
        localStorage.removeItem(STORAGE_KEY_GEMINI_KEY);
        localStorage.removeItem(STORAGE_KEY_ACTIVE_MODEL);
      } else {
        localStorage.setItem(STORAGE_KEY_GEMINI_KEY, String(key).trim());
      }
      // Immediately push to cloud so all portal users sync instantly
      pushApiKeyToCloud(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  function getActiveModel() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ACTIVE_MODEL);
      if (stored && stored.trim()) return stored.trim();
    } catch (_) {}
    return DEFAULT_MODEL;
  }

  function setActiveModel(modelName) {
    try {
      if (modelName) {
        localStorage.setItem(STORAGE_KEY_ACTIVE_MODEL, String(modelName).trim());
        pushModelToCloud(modelName);
      }
    } catch (_) {}
  }

  // Trigger non-blocking cloud key sync on module load
  try {
    if (typeof window !== "undefined") {
      setTimeout(() => syncApiKeyFromCloud(), 200);
    }
  } catch (_) {}

  function pickBestModel(modelList) {
    if (!Array.isArray(modelList) || modelList.length === 0) return DEFAULT_MODEL;
    const cleanList = modelList.map(m => String(m).replace(/^models\//, ""));
    const preferences = [
      "gemini-2.5-flash",
      "gemini-2.5-pro",
      "gemini-2.0-flash",
      "gemini-2.0-flash-exp",
      "gemini-2.0-flash-001",
      "gemini-flash-latest",
      "gemini-1.5-flash-latest",
      "gemini-1.5-flash",
      "gemini-1.5-pro-latest",
      "gemini-1.5-pro",
      "gemini-pro"
    ];

    for (const pref of preferences) {
      const found = cleanList.find(m => m === pref);
      if (found) return found;
    }

    const anyFlash = cleanList.find(m => m.toLowerCase().includes("flash"));
    if (anyFlash) return anyFlash;

    const anyGemini = cleanList.find(m => m.toLowerCase().includes("gemini"));
    if (anyGemini) return anyGemini;

    return cleanList[0] || DEFAULT_MODEL;
  }

  async function discoverAvailableModels(apiKey) {
    const k = String(apiKey || "").trim();
    if (!k) return [];
    try {
      const listEndpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`;
      const res = await fetch(listEndpoint);
      if (!res.ok) return [];
      const data = await res.json();
      const models = (data.models || [])
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
        .map(m => m.name.replace(/^models\//, ""));
      return models;
    } catch (_) {
      return [];
    }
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
   * Generates authentic, high-quality Christ Embassy fallback report
   * when no API key is set or when running in offline/local staging mode.
   */
  function generateContextualFallbackReport(context, userPrompt, tone, domainOverride) {
    const ctx = context && typeof context === "object" ? context : {};
    const meta = ctx.metadata || {};
    const metrics = ctx.metrics || {};
    const user = meta.user || {};
    const isEn = meta.isEn === true || meta.lang === "en" || getLang() === "en";
    const domain = String(domainOverride || meta.requestedDomain || meta.detectedIntent || "custom_prompt");
    const period = meta.period?.label || (isEn ? "Current reporting period" : "Período de relatório actual");
    const church = user.churchName || (isEn ? "Authorized church scope" : "Âmbito de igreja autorizado");
    const number = new Intl.NumberFormat(isEn ? "en-US" : "pt-PT", { maximumFractionDigits: 2 });
    const titles = {
      cell_submissions_audit: isEn ? "Cell Report Submission Status" : "Estado de Submissão dos Relatórios de Células",
      cell_members_intake: isEn ? "Cell Member Registration" : "Registo de Membros nas Células",
      cells_ministry: isEn ? "Cell Ministry Report" : "Relatório do Ministério de Células",
      staff_attendance: isEn ? "Staff Attendance Report" : "Relatório de Assiduidade do Staff",
      staff_hr: isEn ? "Staff & Human Resources Report" : "Relatório de Staff & Recursos Humanos",
      finances: isEn ? "Finance Report" : "Relatório Financeiro",
      foundation_school: isEn ? "Foundation School Report" : "Relatório da Escola de Fundação",
      souls_growth: isEn ? "Souls & First Timers Report" : "Relatório de Almas & Primeiros Visitantes",
      attendance_biometric: isEn ? "Church Attendance Report" : "Relatório de Assiduidade aos Cultos",
      materials: isEn ? "Ministry Materials Report" : "Relatório de Materiais Ministeriais",
      prison: isEn ? "Prison Ministry Report" : "Relatório do Ministério Prisional",
      requisitions: isEn ? "Requisitions Report" : "Relatório de Requisições",
      media: isEn ? "Media & Broadcast Report" : "Relatório de Mídia & Transmissão",
      general_executive: isEn ? "Executive Ministry Report" : "Relatório Executivo Ministerial",
      custom_prompt: isEn ? "Requested Ministry Report" : "Relatório Ministerial Solicitado"
    };
    const title = `${titles[domain] || (isEn ? "Ministry Report" : "Relatório Ministerial")} — ${church}`;
    const prompt = String(userPrompt || "").trim();
    const isCellAudit = domain === "cell_submissions_audit";

    const preferred = {
      cell_submissions_audit: ["cellSubmissionsAudit"],
      cell_members_intake: ["cellMembersIntake"],
      cells_ministry: ["cellMinistry", "cellSubmissionsAudit"],
      staff_attendance: ["staffAttendance"],
      staff_hr: ["staffAttendance"],
      finances: ["finances"],
      foundation_school: ["foundationSchool"],
      // Do not substitute membership registration totals for first-timer data.
      // Missing data in the requested domain should remain explicitly missing.
      souls_growth: ["soulsAndFirstTimers"],
      attendance_biometric: ["attendanceAndServices"],
      materials: ["ministryMaterials"],
      prison: ["prisonMinistry"],
      media: ["mediaAndBroadcasting"],
      requisitions: ["requisitions"]
    }[domain] || Object.keys(metrics).filter((key) => key !== "finances" || metrics.finances);
    const labelize = (value) => String(value).replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
    const rows = [];
    const kpis = [];
    const unavailable = [];
    for (const section of preferred) {
      const values = metrics[section];
      if (!values || typeof values !== "object" || Array.isArray(values)) continue;
      const sourceCount = ["totalRecordsEvaluated", "totalAttendanceEvents", "transactionsCount", "totalIntake", "totalFirstTimers", "totalCellsInGroup", "totalRegisteredCells", "servicesConducted"]
        .map((key) => values[key]).find((value) => typeof value === "number");
      if (typeof sourceCount === "number" && sourceCount === 0) {
        unavailable.push(`${labelize(section)} (${isEn ? "no source records" : "sem registos de origem"})`);
        continue;
      }
      const sectionRows = [];
      for (const [key, value] of Object.entries(values)) {
        if (value === null || value === undefined || typeof value === "object" || typeof value === "boolean") continue;
        if (typeof value !== "number" && typeof value !== "string") continue;
        if (typeof value === "string" && !value.trim()) continue;
        const numeric = typeof value === "number" && Number.isFinite(value);
        const rateLike = /rate|percent|percentage/i.test(key);
        const recordCount = Number(values.totalRecordsEvaluated ?? values.totalAttendanceEvents ?? values.transactionsCount ?? values.totalIntake ?? values.totalFirstTimers ?? values.totalCellsInGroup ?? values.totalRegisteredCells ?? 0);
        if (rateLike && recordCount === 0) {
          unavailable.push(labelize(key));
          continue;
        }
        const shown = numeric ? number.format(value) : String(value);
        sectionRows.push([labelize(key), shown]);
        if (kpis.length < 6 && numeric) kpis.push({
          label: labelize(key),
          value: shown,
          subtext: isEn ? `From portal data: ${labelize(section)}` : `Dos dados do portal: ${labelize(section)}`,
          type: value > 0 ? "info" : "secondary"
        });
      }
      if (sectionRows.length) rows.push(...sectionRows.map(([name, value]) => [labelize(section), name, value]));
    }

    const hasMetrics = rows.length > 0;
    const noDataText = isEn
      ? "No relevant records were available in the scoped portal data when this report was prepared. This is not proof that no activity occurred; confirm that the relevant module has finished loading and that the selected scope and period are correct."
      : "Não havia registos relevantes disponíveis nos dados do portal e âmbito seleccionados quando este relatório foi preparado. Isto não prova que não houve actividade; confirme se o módulo terminou de carregar e se o âmbito e período estão correctos.";
    const summary = hasMetrics
      ? (isEn
          ? `This report uses the authorized portal context for ${church} and ${period}. It contains ${rows.length} reported metric values. Values are reproduced from the available portal data; no missing figures or outcomes have been estimated.`
          : `Este relatório usa o contexto autorizado do portal para ${church} e ${period}. Contém ${rows.length} valores métricos disponíveis. Os valores reproduzem os dados carregados no portal; nenhum número ou resultado em falta foi estimado.`)
      : noDataText;
    if (!kpis.length) kpis.push({ label: isEn ? "Relevant metrics available" : "Métricas relevantes disponíveis", value: "0", subtext: isEn ? "See data availability note" : "Consulte a nota sobre disponibilidade dos dados", type: "warning" });

    if (isCellAudit && metrics.cellSubmissionsAudit) {
      const audit = metrics.cellSubmissionsAudit;
      const asksForSubmitted = /\b(what|which|quais|qual|lista|listar|list|show|mostre)\b/i.test(prompt) &&
        /\b(submitted|submetid[oa]s?|entregues?|enviad[oa]s?)\b/i.test(prompt) &&
        !/\b(not submitted|unsubmitted|missing|did not submit|n[aã]o submetid[oa]s?|faltam|em falta|sem submiss[aã]o)\b/i.test(prompt);
      if (typeof audit.totalRegisteredCells === "number" && typeof audit.submittedCellsCount === "number" && typeof audit.unsubmittedCellsCount === "number") {
        const hasCellRegistry = audit.totalRegisteredCells > 0;
        const direct = isEn
          ? (hasCellRegistry ? `${audit.submittedCellsCount} of ${audit.totalRegisteredCells} registered cells have a report recorded in the selected period; ${audit.unsubmittedCellsCount} are not recorded as submitted.` : "No cell registry records were available in the selected scope. Check that the cell registry has loaded before interpreting this result.")
          : (hasCellRegistry ? `${audit.submittedCellsCount} de ${audit.totalRegisteredCells} células registadas têm relatório no período seleccionado; ${audit.unsubmittedCellsCount} não constam como submetidas.` : "Não havia registos de células disponíveis no âmbito seleccionado. Confirme se o registo de células terminou de carregar antes de interpretar este resultado.");
        const submittedRows = hasCellRegistry && Array.isArray(audit.submittedSample)
          ? audit.submittedSample.map((cell) => [cell.name || "—", cell.group || "—", cell.leader || "—", String(cell.reportsCount ?? 0), cell.latestMeetingDate || "—", number.format(cell.attendance ?? 0)])
          : [];
        const pendingRows = hasCellRegistry && Array.isArray(audit.unsubmittedSample)
          ? audit.unsubmittedSample.map((cell) => [cell.name || "—", cell.group || "—", cell.leader || "—", cell.phone || "—", cell.status || (isEn ? "Not submitted" : "Não submetido")])
          : [];
        const auditTable = asksForSubmitted
          ? { title: isEn ? "Cells with submitted attendance reports" : "Células com relatórios de assiduidade submetidos", headers: isEn ? ["Cell", "Group", "Leader", "Reports", "Latest meeting", "Attendance"] : ["Célula", "Grupo", "Líder", "Relatórios", "Última reunião", "Presença"], rows: submittedRows, showAllRowsInA4: true }
          : { title: isEn ? "Cells not recorded as submitted" : "Células sem submissão registada", headers: isEn ? ["Cell", "Group", "Leader", "Phone", "Status"] : ["Célula", "Grupo", "Líder", "Telefone", "Estado"], rows: pendingRows, showAllRowsInA4: true };
        return {
          title: title, period_label: period, church_scope: audit.scopeTitle || church,
          author_info: `${user.name || (isEn ? "Portal report engine" : "Motor de relatórios do portal")} (${user.role || ""})`.trim(),
          executive_summary: `${direct} ${hasMetrics ? (isEn ? "The figures reflect the available portal records and should be checked against the selected scope and period." : "Os números reflectem os registos disponíveis no portal e devem ser confirmados face ao âmbito e período seleccionados.") : noDataText}`,
          kpis: [
            { label: isEn ? "Submitted" : "Submetidas", value: hasCellRegistry ? number.format(audit.submittedCellsCount) : "—", subtext: isEn ? "Recorded in portal" : "Registadas no portal", type: "success" },
            { label: isEn ? "Not recorded as submitted" : "Sem submissão registada", value: hasCellRegistry ? number.format(audit.unsubmittedCellsCount) : "—", subtext: isEn ? "For selected period" : "No período seleccionado", type: "warning" },
            { label: isEn ? "Registered cells in scope" : "Células registadas no âmbito", value: hasCellRegistry ? number.format(audit.totalRegisteredCells) : "—", subtext: audit.scopeTitle || church, type: "primary" }
          ],
          tables: [auditTable],
          strategic_observations: hasMetrics ? [direct] : [direct, noDataText],
          pastoral_recommendations: [isEn ? "Confirm the selected reporting period and scope before following up with leaders." : "Confirme o período e âmbito do relatório antes de contactar os líderes."],
          whatsapp_summary: `🕊️ *CHRIST EMBASSY MOZAMBIQUE*
📊 *${title}*
📍 ${audit.scopeTitle || church} · ${period}
${direct}
${noDataText}`
        };
      }
    }

    const metricTableRows = rows.length ? rows : [[isEn ? "Data status" : "Estado dos dados", isEn ? "No relevant metrics available" : "Sem métricas relevantes disponíveis", "—"]];
    const observations = hasMetrics
      ? [isEn ? "The report is deterministic and reflects only values present in the authorized portal context." : "O relatório é determinístico e reflecte apenas valores presentes no contexto autorizado do portal."]
      : [noDataText];
    if (unavailable.length) observations.push((isEn ? "Rate metrics omitted because no matching records were available: " : "Taxas omitidas por não haver registos correspondentes: ") + [...new Set(unavailable)].join(", "));
    const recommendation = isEn
      ? "Verify that the source module finished loading and review the scope and period before drawing conclusions."
      : "Verifique se o módulo de origem terminou de carregar e reveja o âmbito e período antes de tirar conclusões.";
    return {
      title, period_label: period, church_scope: church,
      author_info: `${user.name || (isEn ? "Portal report engine" : "Motor de relatórios do portal")} (${user.role || ""})`.trim(),
      executive_summary: `${prompt ? `${isEn ? "Requested focus" : "Foco solicitado"}: ${prompt}. ` : ""}${summary}`,
      kpis,
      tables: [{ title: isEn ? "Available scoped portal metrics" : "Métricas disponíveis no âmbito autorizado", headers: isEn ? ["Area", "Metric", "Recorded value"] : ["Área", "Métrica", "Valor registado"], rows: metricTableRows }],
      strategic_observations: observations,
      pastoral_recommendations: [recommendation],
      whatsapp_summary: `🕊️ *CHRIST EMBASSY MOZAMBIQUE*
📊 *${title}*
📍 ${church} · ${period}
🎯 *${isEn ? "KEY METRICS" : "INDICADORES-CHAVE"}*
${kpis.map((kpi) => `• *${kpi.label}:* ${kpi.value}`).join("\n")}
${summary}`
    };
  }

  function validateReportPayload(report) {
    if (!report || typeof report !== "object" || Array.isArray(report)) {
      throw new Error("The AI provider returned an invalid report object.");
    }
    const requiredText = ["title", "period_label", "church_scope", "author_info", "executive_summary", "whatsapp_summary"];
    const missing = requiredText.filter((key) => typeof report[key] !== "string" || !report[key].trim());
    if (missing.length) throw new Error(`The AI provider response is missing required fields: ${missing.join(", ")}.`);
    if (!Array.isArray(report.kpis) || !Array.isArray(report.tables) || !Array.isArray(report.strategic_observations) || !Array.isArray(report.pastoral_recommendations)) {
      throw new Error("The AI provider response does not match the required report structure.");
    }
    for (const [index, table] of report.tables.entries()) {
      if (!table || typeof table.title !== "string" || !Array.isArray(table.headers) || !Array.isArray(table.rows)) {
        throw new Error(`The AI provider returned an invalid table at position ${index + 1}.`);
      }
      if (table.rows.some((row) => !Array.isArray(row))) {
        throw new Error(`The AI provider returned malformed rows in table ${index + 1}.`);
      }
    }
    return report;
  }

  const CEGeminiAIService = {
    getApiKey,
    setApiKey,
    syncApiKeyFromCloud,
    hasApiKey() {
      return Boolean(getApiKey());
    },

    async testApiKey(key) {
      const k = String(key || "").trim();
      if (!k) return { ok: false, message: "Chave não fornecida" };

      // Groq Cloud (Free Llama 3.3 without billing / credit card)
      if (k.startsWith("gsk_")) {
        try {
          const res = await fetch("https://api.groq.com/openai/v1/models", {
            headers: { Authorization: `Bearer ${k}` }
          });
          if (!res.ok) {
            const errText = await res.text();
            let msg = `HTTP ${res.status}`;
            try {
              const parsed = JSON.parse(errText);
              if (parsed.error?.message) msg = parsed.error.message;
            } catch (_) {}
            return { ok: false, message: msg };
          }
          const chosenModel = "llama-3.3-70b-versatile";
          setActiveModel(chosenModel);
          return { ok: true, activeModel: "Groq Llama 3.3 (Gratuito / Sem Faturação)", provider: "groq" };
        } catch (e) {
          return { ok: false, message: e.message || "Erro de conexão com a Groq" };
        }
      }

      try {
        // Step 1: Query ModelService.ListModels to verify key and discover supported models
        const listEndpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`;
        const res = await fetch(listEndpoint);
        if (!res.ok) {
          const errText = await res.text();
          let msg = `HTTP ${res.status}`;
          try {
            const parsed = JSON.parse(errText);
            if (parsed.error?.message) msg = parsed.error.message;
          } catch (_) {}
          return { ok: false, message: msg };
        }

        const data = await res.json();
        const available = (data.models || []).filter((m) =>
          Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent")
        );

        if (!available.length) {
          return { ok: false, message: "Nenhum modelo compatível com generateContent encontrado para esta chave no Google AI Studio." };
        }

        const modelNames = available.map((m) => m.name);
        const chosenModel = pickBestModel(modelNames);
        setActiveModel(chosenModel);

        // Step 2: Test ping generation with the selected active model
        const pingEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${chosenModel}:generateContent?key=${encodeURIComponent(k)}`;
        const pingRes = await fetch(pingEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: "ping" }] }],
            generationConfig: { maxOutputTokens: 5 }
          })
        });

        if (!pingRes.ok) {
          const pingErr = await pingRes.text();
          let pingMsg = `HTTP ${pingRes.status}`;
          try {
            const parsed = JSON.parse(pingErr);
            if (parsed.error?.message) pingMsg = parsed.error.message;
          } catch (_) {}
          return { ok: false, message: pingMsg };
        }

        return { ok: true, activeModel: chosenModel };
      } catch (e) {
        return { ok: false, message: e.message || "Network error" };
      }
    },

    /**
     * Calls Google Gemini API with role-scoped statistical context
     */
    async generateReport(options = {}) {
      const apiKey = getApiKey();
      const isEn = (typeof options.lang === "string" ? options.lang === "en" : (getLang() === "en"));
      const userPrompt = options.prompt || (isEn ? "Generate an analytical and pastoral executive report for the period" : "Elaborar relatório analítico e pastoral do período");
      const tone = options.tone || "pastoral_executive"; // "pastoral_executive" | "analytical_technical" | "operational"
      const model = options.model || getActiveModel() || DEFAULT_MODEL;

      // Extract context data from Context Engine
      const context = window.CEAIReportContextEngine
        ? window.CEAIReportContextEngine.buildContextPayload(options)
        : { metadata: { isEn: isEn }, metrics: {} };

      const activeDomain = context.metadata?.requestedDomain || options.domain || "general_executive";

      // If no API key provided, fall back seamlessly to realistic intelligent generator
      if (!apiKey) {
        console.info("[CE Reports] No AI provider configured. Generating with the built-in factual context engine.");
        return {
          ok: true,
          model: "Built-in Context Engine (no external AI)",
          engine: "context",
          data: validateReportPayload(generateContextualFallbackReport(context, userPrompt, tone, activeDomain))
        };
      }

      // Build comprehensive System & User prompt
      const systemInstruction = isEn ? `
You are the Strategic Artificial Intelligence Assistant of Christ Embassy Mozambique, working for pastoral and operational portal leadership.
You possess deep knowledge of ministry excellence, culture, and biblical integrity.
You MUST respond strictly in valid JSON without any markdown formatting or commentary outside the JSON.
Language: English. All generated fields (title, period_label, church_scope, author_info, executive_summary, all kpis, all tables, strategic_observations, pastoral_recommendations, and whatsapp_summary) MUST be written in professional, grammatically impeccable English.
Tone: ${tone === "pastoral_executive" ? "Pastoral, inspiring, biblical, faith-filled, and operationally rigorous" : "Executive, analytical, focused on targets and performance indicators"}.

FUNDAMENTAL RULE OF STRICT FOCUS AND RELEVANCE:
The user specifically requested: "${userPrompt}".
The target report focus is: "${activeDomain}".
YOU MUST RESPOND WITH STRICT RELEVANCE EXCLUSIVELY TO THE REQUESTED TOPIC:
1. HIGHEST DILIGENCE TO USER PROMPT: The user's prompt is your primary and absolute guide. Obey all details, constraints, and instructions in "${userPrompt}".
2. ZERO TOLERANCE FOR IRRELEVANT TOPICS:
   - If the user did NOT explicitly request staff attendance, lateness, or time-clock biometrics, DO NOT mention staff members (such as Angélica Amílcar, Marcelo Panguene, etc.), biometric clocks, or lateness!
   - If the user did NOT request prison ministry, DO NOT mention prisons, inmates, or penitentiaries!
   - If the user did NOT request finances, DO NOT mention monetary tithes, offerings, or balances!
   - If the user did NOT request materials or Rhapsody, DO NOT mention book sales!
   - If the user did NOT request cells, DO NOT mention cell groups or cell leaders!
3. If the user's prompt is about a custom or free-form ministerial topic (e.g. prayer meeting, youth event, outreach, special project), tailor all fields (title, executive_summary, kpis, tables, strategic_observations, pastoral_recommendations, and whatsapp_summary) 100% to that specific subject!
4. NON-NEGOTIABLE RULE OF LIVE DATABASE TRUTHFULNESS & ZERO-HALLUCINATION:
   - The system is connected to the real church database. All metrics provided in RELEVANT OPERATIONAL CONTEXT represent the true state of the church and its cells in real time.
   - NEVER invent, hallucinate, or presume positive figures, fake attendance, or imaginary growth when the database indicates 0 reports submitted, 0 attendance, or pending submissions.
   - If cell metrics indicate that no cell reports have been submitted (hasZeroSubmissions: true, cellsSubmittedCount: 0, complianceRatePercent: 0), the report MUST strictly reflect this reality of 0 submissions, state that reports are pending/overdue, list the pending cells, and focus recommendations on leadership mobilization and follow-up.
   - Fabricating fake praise or synthetic metrics (such as "16 attendees", "100% compliance") when nothing has been submitted is strictly forbidden and violates ministry integrity.
5. MANDATORY DIRECT ANSWER IN THE FIRST SENTENCE:
   - The very FIRST SENTENCE of "executive_summary" MUST directly, clearly, and boldly answer the user's specific prompt question with exact figures.
   - For queries about missing or unsubmitted cell reports (e.g. "how many cells did not submit reports"), start strictly with:
     "In the evaluated period, out of a total of [totalRegisteredCells] registered cells across [Scope], [submittedCellsCount] cells submitted reports and [unsubmittedCellsCount] cells have NOT submitted reports (submission compliance rate of [complianceRatePercent]%)."
   - Never start with filler phrases or evasive generic remarks.
   - Table 1 MUST list the unsubmitted cells with Cell Name, Cell Group, Leader Name, Phone, and Submission Status.
   - Table 2 MUST present the reporting compliance breakdown by cell group.

Required JSON Structure:
{
  "title": "Official executive title of the report",
  "period_label": "Clear period identification",
  "church_scope": "Name of church or congregation",
  "author_info": "Author name and role",
  "executive_summary": "Executive summary paragraph with articulate ministerial synthesis (10-20 lines)",
  "kpis": [
    { "label": "KPI Name", "value": "Value or Percentage", "subtext": "KPI Context", "type": "primary|success|info|warning|secondary" }
  ],
  "tables": [
    {
      "title": "Detailed Table Title",
      "headers": ["Col 1", "Col 2", "Col 3", "Col 4", "Col 5"],
      "rows": [
        ["Row 1 Val 1", "Val 2", "Val 3", "Val 4", "Val 5"]
      ]
    }
  ],
  "strategic_observations": [
    "Analytical observation 1 with real data",
    "Analytical observation 2 with real data",
    "Analytical observation 3 with real data"
  ],
  "pastoral_recommendations": [
    "Practical and spiritual recommendation 1",
    "Practical and spiritual recommendation 2",
    "Practical and spiritual recommendation 3"
  ],
  "whatsapp_summary": "Executive summary formatted specifically for WhatsApp with *bold*, _italics_, emoji bullet points (🕊️, 📊, 🎯, ✝️, 📝, 🔗) and final reference link"
}
      `.trim() : `
És o Assistente Estratégico de Inteligência Artificial da Christ Embassy Moçambique (Embaixada de Cristo), trabalhando para a liderança pastoral e operacional do portal.
Tens profundo conhecimento da cultura de excelência ministerial, terminologia do ministério e rigor institucional.
Deves responder OBRIGATORIAMENTE em JSON válido estrito, sem qualquer texto fora do JSON.
Idioma: Português (pt-MZ / pt-PT).
Tom: ${tone === "pastoral_executive" ? "Pastoral inspirador, bíblico, confiante na fé e rigoroso na gestão" : "Executivo, analítico, focado em metas e indicadores"}.

REGRA SUPREMA DE DILIGÊNCIA E RELEVÂNCIA ESTRITA AO PROMPT:
O utilizador solicitou especificamente: "${userPrompt}".
O domínio / foco identificado é: "${activeDomain}".
DEVES RESPONDER COM ESTRITA RELEVÂNCIA E EXCLUSIVIDADE AO TEMA SOLICITADO:
1. DILIGÊNCIA MÁXIMA AO PROMPT DO UTILIZADOR: O prompt do utilizador é o teu guia principal e absoluto. Cumpre todas as instruções e detalhes contidos em "${userPrompt}".
2. TOLERÂNCIA ZERO PARA INFORMAÇÃO IRRELEVANTE:
   - Se o utilizador NÃO pediu expressamente assiduidade de colaboradores ou ponto biométrico, É ESTRITAMENTE PROIBIDO citar colaboradores de staff (como Angélica Amílcar, Marcelo Panguene, etc.), horários de ponto, atrasos ou faltas!
   - Se o utilizador NÃO pediu ministério prisional, NÃO mencione cadeias, reclusos ou penitenciárias!
   - Se o utilizador NÃO pediu finanças, NÃO mencione valores monetários, dízimos ou ofertas em dinheiro!
   - Se o utilizador NÃO pediu materiais/Rapsódia, NÃO mencione vendas ou distribuição de livros!
   - Se o utilizador NÃO pediu células, NÃO mencione células ou líderes de célula!
3. Se o utilizador pediu um tema livre (ex: culto especial, retiro, evento de jovens, vigília, oração de obreiros, ação comunitária, etc.), constrói todo o relatório (título, resumo executivo, KPIs, tabelas, observações estratégicas, recomendações pastorais e resumo para WhatsApp) 100% dedicado a esse tema específico!
4. REGRA DE OURO: VERACIDADE E DADOS ZEROS (ZERO-HALLUCINATION / LIVE DATABASE TRUTHFULNESS):
   - O sistema está conectado à base de dados real da igreja. Todos os dados operacionais fornecidos no contexto refletem a realidade factual em tempo real.
   - NUNCA inventes, alucines ou presumas números positivos, frequência, crescimento de almas ou ofertas se a base de dados indicar 0 relatórios submetidos ou ausência de dados!
   - Se as métricas de células indicarem que nenhuma célula submeteu relatório (hasZeroSubmissions: true, cellsSubmittedCount: 0, complianceRatePercent: 0), o relatório DEVE declarar OBRIGATORIAMENTE que NENHUM relatório foi submetido, 0 almas foram registadas, 0 frequência foi reportada, e que as células estão pendentes de envio. O tom deve ser de auditoria, alerta de cumprimento e mobilização pastoral dos líderes.
   - Fabricar elogios ou números falsos (como "16 presentes", "100% no prazo", etc.) quando a base de dados está com 0 envios é uma violação gravíssima da verdade e da integridade pastoral.
5. RESPOSTA DIRETA OBRIGATÓRIA NA PRIMEIRA FRASE DO RESUMO EXECUTIVO:
   - A PRIMEIRA FRASE de "executive_summary" DEVE RESPONDER DIRETAMENTE, OBJETIVAMENTE E EM DESTAQUE À PERGUNTA FEITA NO PROMPT DO UTILIZADOR, usando dados exatos do contexto.
   - Para perguntas sobre envio de relatórios ou células em falta (ex: "quantas células não submeteram relatórios"), comece obrigatoriamente com:
     "No período avaliado, de um total de [totalRegisteredCells] células registadas em [Âmbito], [submittedCellsCount] células submeteram relatório e [unsubmittedCellsCount] células NÃO submeteram relatório (taxa de conformidade de [complianceRatePercent]%)."
   - NUNCA comece com evasivas ou introduções genéricas quando o utilizador fez uma pergunta objetiva!
   - A Tabela 1 DEVE listar as células com relatórios em falta com Nome da Célula, Grupo, Líder, Telefone e Estado de Submissão.
   - A Tabela 2 DEVE apresentar o resumo de cumprimento por grupo de células.

Estrutura JSON obrigatória:
{
  "title": "Título oficial e digno do relatório",
  "period_label": "Identificação clara do período analisado",
  "church_scope": "Nome da igreja ou congregação em análise",
  "author_info": "Nome e cargo do autor",
  "executive_summary": "Parágrafo executivo com síntese ministerial clara e articulada (10 a 20 linhas)",
  "kpis": [
    { "label": "Nome do KPI", "value": "Valor ou Percentagem", "subtext": "Contexto do KPI", "type": "primary|success|info|warning|secondary" }
  ],
  "tables": [
    {
      "title": "Título da Tabela Detalhada",
      "headers": ["Coluna 1", "Coluna 2", "Coluna 3", "Coluna 4", "Coluna 5"],
      "rows": [
        ["Linha 1 Val 1", "Val 2", "Val 3", "Val 4", "Val 5"]
      ]
    }
  ],
  "strategic_observations": [
    "Observação analítica 1 com dados reais",
    "Observação analítica 2 com dados reais",
    "Observação analítica 3 com dados reais"
  ],
  "pastoral_recommendations": [
    "Recomendação prática e espiritual 1",
    "Recomendação prática e espiritual 2",
    "Recomendação prática e espiritual 3"
  ],
  "whatsapp_summary": "Resumo executivo formatado especificamente para WhatsApp com *negrito*, _itálico_, marcadores com emojis (🕊️, 📊, 🎯, ✝️, 📝, 🔗) e link de referência final"
}
      `.trim();

      const userContent = isEn ? `
USER'S SPECIFIC INSTRUCTION & PROMPT (HIGHEST PRIORITY - DILIGENTLY OBEY):
"${userPrompt}"

TARGET REPORT FOCUS:
${activeDomain === "custom_prompt" ? "Custom Request — Base the report 100% on the prompt. Do NOT add unrelated departmental data." : activeDomain}

RELEVANT OPERATIONAL CONTEXT (USE ONLY DATA DIRECTLY RELEVANT TO THE PROMPT):
${JSON.stringify(context, null, 2)}
      `.trim() : `
INSTRUÇÃO E PROMPT DO UTILIZADOR (MÁXIMA PRIORIDADE - SEGUIR COM 100% DE DILIGÊNCIA):
"${userPrompt}"

FOCO DO RELATÓRIO:
${activeDomain === "custom_prompt" ? "Solicitação Personalizada — Focar 100% no que o utilizador pediu no prompt. NÃO adicionar dados de outros departamentos não solicitados." : activeDomain}

DADOS OPERACIONAIS DE CONTEXTO (UTILIZAR APENAS DADOS DIRETAMENTE RELEVANTES AO PROMPT):
${JSON.stringify(context, null, 2)}
      `.trim();

      // If Groq Cloud Key is provided, use high-speed Llama 3.3 (100% Free / No Billing)
      if (apiKey.startsWith("gsk_")) {
        try {
          const groqPayload = {
            model: "llama-3.3-70b-versatile",
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: userContent }
            ],
            response_format: { type: "json_object" },
            temperature: 0.3
          };
          const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`
            },
            body: JSON.stringify(groqPayload)
          });
          if (!response.ok) {
            const err = await response.text();
            throw new Error(`Groq API Error (${response.status}): ${err.slice(0, 120)}`);
          }
          const resData = await response.json();
          const content = resData?.choices?.[0]?.message?.content;
          const parsed = validateReportPayload(JSON.parse(content));
          return {
            ok: true,
            model: "Groq Llama 3.3 70B",
            engine: "groq",
            data: parsed
          };
        } catch (err) {
          console.error("[Groq AI] Provider request or report validation failed:", err.message);
          return {
            ok: false,
            model: "llama-3.3-70b-versatile",
            engine: "provider_error",
            error: err.message,
            message: err.message
          };
        }
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      try {
        const payload = {
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemInstruction}\n\n${userContent}` }]
            }
          ],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2500,
            responseMimeType: "application/json",
            responseJsonSchema: AI_REPORT_RESPONSE_SCHEMA
          }
        };

        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          const errText = await response.text();
          // Auto-healing: If model is deprecated or not found on v1beta, discover available models and retry
          if ((response.status === 404 || errText.includes("not found")) && !options._retried) {
            console.warn(`[CE Gemini AI] Model ${model} returned not found. Auto-discovering supported models...`);
            const discovered = await discoverAvailableModels(apiKey);
            if (discovered.length > 0) {
              const bestModel = pickBestModel(discovered);
              setActiveModel(bestModel);
              return await this.generateReport({ ...options, model: bestModel, _retried: true });
            }
          }
          console.warn("[CE Gemini AI] API call returned non-200:", response.status, errText);
          throw new Error(`Gemini API Error (${response.status}): ${errText.slice(0, 120)}`);
        }

        const resData = await response.json();
        const candidateText = resData?.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!candidateText) {
          throw new Error("No text content returned from Gemini model.");
        }

        // Clean any accidental markdown fence around JSON
        let cleanJsonText = candidateText.trim();
        if (cleanJsonText.startsWith("```json")) {
          cleanJsonText = cleanJsonText.replace(/^```json\s*/, "").replace(/\s*```$/, "");
        } else if (cleanJsonText.startsWith("```")) {
          cleanJsonText = cleanJsonText.replace(/^```\s*/, "").replace(/\s*```$/, "");
        }

        const parsedReport = validateReportPayload(JSON.parse(cleanJsonText));
        return {
          ok: true,
          model: model,
          engine: "gemini",
          data: parsedReport
        };
      } catch (err) {
        console.error("[CE AI Reports] Provider request or report validation failed:", err.message);
        return {
          ok: false,
          model,
          engine: "provider_error",
          error: err.message,
          message: err.message
        };
      }
    }
  };

  window.CEGeminiAIService = CEGeminiAIService;
})();
