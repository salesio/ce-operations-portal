/**
 * D.O.P. (Director of Programs / Direcção de Programas) Module
 * Christ Embassy Mozambique Operations
 *
 * Manages:
 * 1. Service Schedules (Escalas de Culto / Ordem de Culto) created by the Head of D.O.P. (Sister Janet Marquel)
 * 2. Service Announcements (Anúncios de Culto) with single/multi-page A4 printing engine
 * 3. Programs & Global Conferences
 * 4. Overview KPIs & Real-time Persistence
 */
(function () {
  "use strict";

  const STORAGE_KEYS = {
    schedules: "ce-data-layer:dop-schedules",
    announcements: "ce-data-layer:dop-announcements"
  };

  const DEFAULT_DOP_HEAD = "Sister Janet Marquel";

  // Standard Christ Embassy services list for easy dropdown selection
  const STANDARD_SERVICES = [
    "Culto de Domingo (1º Serviço)",
    "Culto de Domingo (2º Serviço)",
    "Culto de Quarta-feira",
    "Culto de Oração & Jejum",
    "Vigília de Milagres & Comunhão",
    "Culto de Acção de Graças",
    "Culto Especial de Natal / Ano Novo"
  ];

  // Authentic default Service Schedule Seed matching exact requirements
  const SEED_SCHEDULES = [
    {
      id: "dop-sch-seed-01",
      service_name: "Culto de Domingo (1º Serviço)",
      date: new Date().toISOString().slice(0, 10),
      start_time: "08:30",
      end_time: "11:30",
      church_id: "a1111111-1111-4111-8111-111111111101",
      church_name: "E.C. Maputo Central - Sede",
      dop_head_name: "Sister Janet Marquel",
      theme: "Healing Streams & Global Ministry Outreach",
      status: "Publicada",
      notes: "Culto oficial de celebração e impacto global. Todos os ministrantes devem comparecer 30 minutos antes.",
      segments: [
        {
          key: "opening_prayer",
          title: "Opening Prayer / Oração de Abertura",
          person: "Brother Edwin Nobre",
          role: "Oração Inicial",
          notes: "Abertura oficial do culto, oração de gratidão e consagração do serviço."
        },
        {
          key: "praise_worship",
          title: "Praise & Worship / Louvor & Adoração",
          person: "Choir / Loveworld Singers",
          role: "Ministério de Louvor",
          notes: "Cânticos de júbilo e exaltação ao Senhor."
        },
        {
          key: "rhapsody",
          title: "Rhapsody of Realities / Rapsódia das Realidades",
          person: "Sister Eduarda Paulo",
          role: "Ministração Rapsódia",
          notes: "Leitura do artigo diário do mensageiro e confissões de fé."
        },
        {
          key: "talkshow",
          title: "TalkShow Session",
          is_talkshow: true,
          talkshow_host: "Janet Marquel",
          talkshow_theme: "Healing Streams Testimony, Healing Streams Partnership, Loveworld Sat",
          talkshow_speakers: [
            { name: "Sister Orlanda Matavel", topic: "Healing Streams Testimony" },
            { name: "Brother Jorge Sitoe", topic: "Healing Streams Partnership" },
            { name: "Sister Carlota Mateus", topic: "Loveworld SAT" },
            { name: "Brother Nelson Macuácua", topic: "Loveworld Global Impact" }
          ],
          notes: "Painel especial interativo com testemunhos de cura e impacto de parcerias."
        },
        {
          key: "worship_session",
          title: "Worship Session / Momento de Adoração",
          person: "Choir / Loveworld Singers",
          role: "Adoração Profunda",
          notes: "Ambiente de glória e reverência para a ministração da Palavra."
        },
        {
          key: "word_ministering",
          title: "Word Ministering / Ministração da Palavra",
          person: "Pastor Kene Ume",
          role: "Ministro da Palavra",
          notes: "Pregação principal de revelação, fé e vitória em Cristo Jesus."
        },
        {
          key: "translator",
          title: "Translator / Tradutor",
          person: "Deacon Douglas Levi",
          role: "Tradução Simultânea",
          notes: "Tradução Português / Inglês para o auditório e transmissão."
        },
        {
          key: "offering_session",
          title: "Offering Session / Momento de Ofertas",
          person: "Choir / Loveworld Singers ministering",
          role: "Momento de Dízimos & Ofertas",
          notes: "Recolha de dízimos, ofertas regulares e ofertas de gratidão."
        },
        {
          key: "announcements_closing",
          title: "Announcements and closing / Anúncios e Encerramento",
          person: "Deacon Oliver Chaindepi",
          role: "Anúncios e Bênção",
          notes: "Avisos da semana, acolhimento caloroso de visitantes e oração final de envio."
        }
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
  ];

  // Authentic default Announcements Seed matching exact requirements
  const SEED_ANNOUNCEMENTS = [
    {
      id: "dop-ann-seed-01",
      service_name: "Culto de Domingo (1º Serviço)",
      date: new Date().toISOString().slice(0, 10),
      church_id: "a1111111-1111-4111-8111-111111111101",
      church_name: "E.C. Maputo Central - Sede",
      announced_by: "Deacon Oliver Chaindepi",
      status: "Publicado",
      paragraphs: [
        "Damos calorosas boas-vindas a todos os amados irmãos, novos convertidos e ilustres visitantes que participam deste culto glorioso na Christ Embassy Moçambique. O Senhor preparou uma época de abundante graça e milagres para si.",
        "Healing Streams Live Healing Services com o nosso amado Pastor Chris Oyakhilome: As inscrições já estão abertas a nível nacional e internacional. Convidamos cada membro e líder de célula a cadastrar os seus familiares, amigos e necessitados de cura através do portal da igreja ou no balcão de atendimento.",
        "Encontros Semanais de Célula: As reuniões de célula decorrem todas as sextas-feiras e sábados às 17h30 em todos os bairros e congregações. Não deixe de participar da sua célula para comunhão fraternal, oração mútua e fortalecimento na Palavra de Deus.",
        "Escola de Fundação (Foundation School): A nova turma intensiva iniciará na próxima semana. Todos os que receberam a salvação e ainda não graduaram devem formalizar a sua inscrição hoje no término do culto com a equipa de recepção.",
        "Parceria com os Braços de Ministério (Rhapsody of Realities, Healing Streams e Loveworld SAT): Agradecemos calorosamente a todos os fiéis parceiros. Pode efetuar a entrega das suas sementes e compromissos junto da tesouraria do ministério ou pelos canais digitais oficiais do portal."
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
  ];

  function getActiveDopUser() {
    try {
      if (typeof window !== "undefined") {
        if (window.activeUser && typeof window.activeUser === "object") return window.activeUser;
        if (window.currentUser && typeof window.currentUser === "object") return window.currentUser;
        if (window.state?.activeUser && typeof window.state.activeUser === "object") return window.state.activeUser;
        if (window.state?.currentUser && typeof window.state.currentUser === "object") return window.state.currentUser;
        const raw = localStorage.getItem("ce-auth-user");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") return parsed;
        }
      }
    } catch (_) {}
    return null;
  }

  function getLang() {
    try {
      if (typeof window !== "undefined") {
        if (typeof window.lang === "string") return window.lang;
        if (typeof window.getLang === "function") return window.getLang();
        const stored = localStorage.getItem("ce-dashboard-lang") || localStorage.getItem("ce_language");
        if (stored) return stored;
      }
    } catch (_) {}
    return "pt";
  }

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getRegisteredServicesList() {
    const list = new Set(STANDARD_SERVICES);
    try {
      const mediaServices = window.state?.media?.services;
      if (Array.isArray(mediaServices)) {
        mediaServices.forEach((s) => {
          const name = String(s.name || s.service_name || "").trim();
          if (name) list.add(name);
        });
      }
      const raw = localStorage.getItem("ce-data-layer:media-services");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((s) => {
            const name = String(s.name || s.service_name || "").trim();
            if (name) list.add(name);
          });
        }
      }
    } catch (_) {}
    return Array.from(list);
  }

  // ============================================================================
  // FAST AUTO-COMPLETION ENGINE FOR LEADERS, MINISTERS & GROUPS
  // ============================================================================

  function getDopNameSuggestions() {
    const names = new Set([
      "Sister Janet Marquel",
      "Brother Edwin Nobre",
      "Choir / Loveworld Singers",
      "Sister Eduarda Paulo",
      "Pastor Kene Ume",
      "Deacon Douglas Levi",
      "Deacon Oliver Chaindepi",
      "Sister Orlanda Matavel",
      "Brother Jorge Sitoe",
      "Sister Carlota Mateus",
      "Brother Nelson Macuácua",
      "Pastor Chris Oyakhilome",
      "Pastor Valdemiro",
      "Equipa de Louvor / Choir",
      "Mídia / Transmissão",
      "Protocolo",
      "Ushers / Recepção",
      "Segurança",
      "Teens Ministry",
      "Kids Church"
    ]);

    try {
      if (typeof window !== "undefined" && window.state) {
        if (Array.isArray(window.state.members)) {
          window.state.members.forEach((m) => {
            const n = String(m.name || m.full_name || m.nome_completo || "").trim();
            if (n && n.length > 2) names.add(n);
          });
        }
        if (Array.isArray(window.state.users)) {
          window.state.users.forEach((u) => {
            const n = String(u.name || u.full_name || "").trim();
            if (n && n.length > 2) names.add(n);
          });
        }
        if (Array.isArray(window.state.cellLeaders)) {
          window.state.cellLeaders.forEach((cl) => {
            const n = String(cl.name || cl.leader_name || "").trim();
            if (n && n.length > 2) names.add(n);
          });
        }
        if (Array.isArray(window.state.pastors)) {
          window.state.pastors.forEach((p) => {
            const n = String(p.name || p.full_name || "").trim();
            if (n && n.length > 2) names.add(n);
          });
        }
      }
    } catch (_) {}

    return Array.from(names);
  }

  function ensureDopPersonsDatalist() {
    let dl = document.getElementById("dopPersonsDatalist");
    if (!dl) {
      dl = document.createElement("datalist");
      dl.id = "dopPersonsDatalist";
      document.body.appendChild(dl);
    }
    const suggestions = getDopNameSuggestions();
    dl.innerHTML = suggestions.map((n) => `<option value="${escapeHtml(n)}"></option>`).join("");
  }

  const MAPUTO_CENTRAL_CHURCH_IDS = new Set([
    "a1111111-1111-4111-8111-111111111101",
    "church-hq"
  ]);

  function isMaputoCentralChurch(churchId, churchName = "") {
    const cId = String(churchId || "").trim();
    const cName = String(churchName || "").toLowerCase().trim();
    if (MAPUTO_CENTRAL_CHURCH_IDS.has(cId)) return true;
    if (cName.includes("maputo central") || cName.includes("sede")) return true;
    return false;
  }

  function getEffectiveUserChurchId(user = getActiveDopUser()) {
    if (!user) return "";
    let cId = user.church_id || user.churchId || "";
    if (!cId && (user.church_name || user.church)) {
      const cName = user.church_name || user.church;
      const cObj = ((typeof window !== "undefined" && window.state?.churches) || []).find((c) =>
        c && ((c.name && c.name.toLowerCase() === cName.toLowerCase()) || (c.nome && c.nome.toLowerCase() === cName.toLowerCase()) || (c.church_name && c.church_name.toLowerCase() === cName.toLowerCase()))
      );
      if (cObj) cId = cObj.id || cObj.church_id;
    }
    return String(cId || "").trim();
  }

  function getEffectiveUserChurchName(user = getActiveDopUser()) {
    if (!user) return "";
    if (user.church_name) return user.church_name;
    if (user.church) return user.church;
    const cId = getEffectiveUserChurchId(user);
    if (cId && typeof window !== "undefined" && typeof window.churchName === "function") {
      const name = window.churchName(cId);
      if (name && name !== cId) return name;
    }
    const cObj = ((typeof window !== "undefined" && window.state?.churches) || []).find((c) => c && String(c.id || c.church_id) === String(cId));
    if (cObj) return cObj.name || cObj.nome || cObj.church_name || "";
    return "";
  }

  function canUserViewOtherDopChurches(user = getActiveDopUser()) {
    if (!user) return true;
    const role = String(user.role || user.role_name || "").toLowerCase().trim();
    if (
      user.role === "Super Admin" ||
      role === "super admin" ||
      role === "super_admin" ||
      role === "main pastor" ||
      role === "group pastor" ||
      role === "national admin" ||
      (user.department_permissions || []).includes("*")
    ) {
      return true;
    }
    if (Boolean(user.can_view_all_churches)) return true;

    const userName = String(user.name || user.full_name || "").toLowerCase().trim();
    if (userName.includes("janet marquel") || role === "d.o.p. director" || role === "dop director") {
      return true;
    }

    // Maputo Central (HQ) user or user without specific local church constraint:
    const userChurchId = getEffectiveUserChurchId(user);
    const userChurchName = getEffectiveUserChurchName(user);
    if (!userChurchId || isMaputoCentralChurch(userChurchId, userChurchName)) {
      return true;
    }

    return false;
  }

  function getDefaultDopChurchFilter(user = getActiveDopUser()) {
    const userChurchId = getEffectiveUserChurchId(user);
    if (userChurchId) return userChurchId;
    return "a1111111-1111-4111-8111-111111111101";
  }

  function recordMatchesChurch(record, targetChurchId) {
    if (!record) return false;
    if (!targetChurchId || targetChurchId === "all") return true;

    const target = String(targetChurchId).trim();
    const canonTarget = ((typeof window !== "undefined" && window.CANONICAL_CHURCH_MAP && window.CANONICAL_CHURCH_MAP[target]) || target);

    const recId = String(record.church_id || record.churchId || record.igreja_id || "").trim();
    const canonRecId = ((typeof window !== "undefined" && window.CANONICAL_CHURCH_MAP && window.CANONICAL_CHURCH_MAP[recId]) || recId);

    if (recId && (recId === target || canonRecId === canonTarget || recId === canonTarget || canonRecId === target)) {
      return true;
    }

    const recName = String(record.church_name || record.igreja || "").toLowerCase().trim();
    if (recName) {
      const churches = ((typeof window !== "undefined" && window.state?.churches) || []);
      const targetObj = churches.find((c) => c && (String(c.id || c.church_id) === target || String(c.id || c.church_id) === canonTarget));
      if (targetObj) {
        const tName = String(targetObj.name || targetObj.nome || targetObj.church_name || "").toLowerCase().trim();
        if (tName && (recName.includes(tName) || tName.includes(recName))) {
          return true;
        }
      }
      if (isMaputoCentralChurch(target) && (recName.includes("maputo central") || recName.includes("sede"))) {
        return true;
      }
      if ((target.includes("choupal") || canonTarget.includes("choupal") || target === "a1111111-1111-4111-8111-111111111106") && recName.includes("choupal")) {
        return true;
      }
    }

    if (!recId && !recName) {
      return isMaputoCentralChurch(target);
    }

    return false;
  }

  function findScheduleAnnouncementsReader(serviceName, serviceDate, churchId) {
    const dop = getDopState();
    const cleanChurch = String(churchId || getEffectiveUserChurchId() || "").trim();
    let schedules = dop.schedules || [];
    if (cleanChurch) {
      const churchScoped = schedules.filter((s) => recordMatchesChurch(s, cleanChurch));
      if (churchScoped.length) schedules = churchScoped;
      else if (!canUserViewOtherDopChurches()) return "";
    }
    if (!schedules.length) return "";

    const cleanSvc = String(serviceName || "").toLowerCase().trim();
    const cleanDate = String(serviceDate || "").trim();

    // 1. Exact match by date, church and service name
    let matched = schedules.find((s) => {
      const sSvc = String(s.service_name || "").toLowerCase().trim();
      const sDate = String(s.date || "").trim();
      return (
        cleanDate && sDate === cleanDate &&
        (!cleanChurch || recordMatchesChurch(s, cleanChurch)) &&
        (cleanSvc ? sSvc.includes(cleanSvc) || cleanSvc.includes(sSvc) : true)
      );
    });

    // 2. Fallback: match by service name and date
    if (!matched && cleanSvc && cleanDate) {
      matched = schedules.find((s) => {
        const sSvc = String(s.service_name || "").toLowerCase().trim();
        const sDate = String(s.date || "").trim();
        return sDate === cleanDate && (sSvc.includes(cleanSvc) || cleanSvc.includes(sSvc));
      });
    }

    // 3. Fallback: match by date only
    if (!matched && cleanDate) {
      matched = schedules.find((s) => String(s.date || "").trim() === cleanDate);
    }

    // 4. Fallback: match by service name only
    if (!matched && cleanSvc) {
      matched = schedules.find((s) => {
        const sSvc = String(s.service_name || "").toLowerCase().trim();
        return sSvc.includes(cleanSvc) || cleanSvc.includes(sSvc);
      });
    }

    // 5. Fallback: latest schedule if no date or service specified
    if (!matched && !cleanSvc && !cleanDate) {
      matched = schedules[0];
    }

    if (!matched || !Array.isArray(matched.segments)) return "";

    // Find the announcements segment (announcements_closing or title/role containing "anúncio" / "announcement")
    const annSeg = matched.segments.find((seg) => {
      const key = String(seg.key || "").toLowerCase();
      const title = String(seg.title || "").toLowerCase();
      const role = String(seg.role || "").toLowerCase();
      return (
        key.includes("announcement") || key.includes("anuncio") ||
        title.includes("announcement") || title.includes("anúncio") || title.includes("anuncio") ||
        role.includes("announcement") || role.includes("anúncio") || role.includes("anuncio")
      );
    });

    const reader = (annSeg?.person || annSeg?.talkshow_host || "").trim();
    return reader;
  }

  function getDopState() {
    if (typeof window === "undefined") return { schedules: [], announcements: [] };
    window.state = window.state || {};
    window.state.dop = window.state.dop && typeof window.state.dop === "object" ? window.state.dop : {};
    const dop = window.state.dop;

    dop.schedules = Array.isArray(dop.schedules) ? dop.schedules : [];
    dop.announcements = Array.isArray(dop.announcements) ? dop.announcements : [];

    // Always merge schedules from localStorage
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.schedules);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          const sMap = new Map(dop.schedules.map((s) => [String(s.id), s]));
          parsed.forEach((s) => {
            if (s && s.id && !sMap.has(String(s.id))) {
              sMap.set(String(s.id), s);
            }
          });
          dop.schedules = Array.from(sMap.values());
        }
      }
    } catch (_) {}
    if (!dop.schedules.length) {
      dop.schedules = structuredClone(SEED_SCHEDULES);
      try { localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(dop.schedules)); } catch (_) {}
    }

    // Always merge announcements from localStorage
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.announcements);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          const aMap = new Map(dop.announcements.map((a) => [String(a.id), a]));
          parsed.forEach((a) => {
            if (a && a.id && !aMap.has(String(a.id))) {
              aMap.set(String(a.id), a);
            }
          });
          dop.announcements = Array.from(aMap.values());
        }
      }
    } catch (_) {}
    if (!dop.announcements.length) {
      dop.announcements = structuredClone(SEED_ANNOUNCEMENTS);
      try { localStorage.setItem(STORAGE_KEYS.announcements, JSON.stringify(dop.announcements)); } catch (_) {}
    }

    return dop;
  }

  function syncDopToLocalStorage() {
    if (typeof localStorage === "undefined") return;
    const dop = getDopState();
    try {
      localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(dop.schedules || []));
      localStorage.setItem(STORAGE_KEYS.announcements, JSON.stringify(dop.announcements || []));
    } catch (e) {
      console.warn("[CE DOP] LocalStorage sync warning:", e);
      try {
        localStorage.removeItem("ce-dashboard:temp-cache");
        localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(dop.schedules || []));
        localStorage.setItem(STORAGE_KEYS.announcements, JSON.stringify(dop.announcements || []));
      } catch (_) {}
    }
  }

  function getSupabaseClient() {
    return (
      (typeof window !== "undefined" &&
        (window.CESupabase?.getRawClient?.() ||
          window.CESupabase?.getSupabaseFoundationClient?.() ||
          window.CESupabase?.getSupabaseClient?.() ||
          window.CESupabase?.client ||
          window.CESupabase ||
          window.supabaseClient ||
          window.supabase)) ||
      null
    );
  }

  function isUuid(str) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str || ""));
  }

  function generateUuid() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  async function syncDopFromDatabase() {
    const sb = getSupabaseClient();
    if (!sb || typeof sb.from !== "function") return false;
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);

    try {
      let schedQuery = sb.from("dop_schedules").select("*").order("date", { ascending: false });
      if (!canViewOthers && userChurchId) {
        schedQuery = schedQuery.eq("church_id", userChurchId);
      }
      const { data: dbSchedules, error: sErr } = await schedQuery;

      let annQuery = sb.from("dop_announcements").select("*").order("date", { ascending: false });
      if (!canViewOthers && userChurchId) {
        annQuery = annQuery.eq("church_id", userChurchId);
      }
      const { data: dbAnnouncements, error: aErr } = await annQuery;

      const dop = getDopState();
      let updated = false;

      if (!sErr && Array.isArray(dbSchedules)) {
        dop.schedules = dbSchedules;
        updated = true;
      }
      if (!aErr && Array.isArray(dbAnnouncements)) {
        dop.announcements = dbAnnouncements;
        updated = true;
      }

      if (updated) {
        syncDopToLocalStorage();
        if (typeof window !== "undefined" && window.activeRoute && ["programs", "dopSchedules", "dopAnnouncements", "dopEvents"].includes(window.activeRoute)) {
          if (typeof window.renderDOP === "function") {
            window.renderDOP(window.programsPageState?.tab || "schedules");
          }
        }
      }
      return updated;
    } catch (err) {
      console.warn("[CE DOP] Database sync warning:", err);
      return false;
    }
  }

  // ============================================================================
  // A4 PRINTING ENGINE (Announcements & Schedule)
  function formatServicePdfFileName(serviceName, date, time, prefix = "") {
    const cleanSvc = String(serviceName || "Culto").replace(/[\\/:*?"<>|]/g, " ").trim();
    const cleanDate = String(date || new Date().toISOString().slice(0, 10)).replace(/[\\/:*?"<>|]/g, "-").trim();
    let timeStr = "";
    if (time && String(time).trim()) {
      timeStr = " " + String(time).replace(/:/g, "h").replace(/[\\/:*?"<>|]/g, "").trim();
    } else {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      timeStr = ` ${hh}h${mm}`;
    }
    const prefixStr = prefix ? `${prefix} - ` : "";
    return `${prefixStr}${cleanSvc} - ${cleanDate}${timeStr}.pdf`.replace(/\s+/g, " ");
  }

  function buildDopAnnouncementsPrintHtml(announcementIdOrItem) {
    const dop = getDopState();
    const item = (typeof announcementIdOrItem === "object" && announcementIdOrItem !== null)
      ? announcementIdOrItem
      : (dop.announcements || []).find((a) => String(a.id) === String(announcementIdOrItem));
    if (!item) return null;

    const churchName = item.church_name || (typeof window.churchName === "function" ? window.churchName(item.church_id) : "Christ Embassy Moçambique");
    const serviceName = item.service_name || "Culto de Domingo";
    const dateFormatted = item.date
      ? new Date(item.date + "T00:00:00").toLocaleDateString(getLang() === "pt" ? "pt-MZ" : "en-US", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric"
        })
      : "";
    const paragraphs = Array.isArray(item.paragraphs) ? item.paragraphs : [];
    const fileName = formatServicePdfFileName(serviceName, item.date, item.start_time, getLang() === "pt" ? "Anúncios" : "Announcements");

    const printHtml = `<!DOCTYPE html>
<html lang="${escapeHtml(getLang())}">
<head>
  <meta charset="utf-8">
  <title>ANNOUNCEMENTS - ${escapeHtml(serviceName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 20mm 18mm 20mm 18mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.6;
    }
    .a4-document-wrapper {
      max-width: 100%;
      margin: 0 auto;
    }
    .a4-header {
      text-align: center;
      margin-bottom: 24px;
      padding-bottom: 14px;
      border-bottom: 2px solid #0f172a;
    }
    .a4-org-name {
      font-size: 11pt;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #475569;
      margin-bottom: 4px;
    }
    .a4-main-title {
      font-size: 26pt;
      font-weight: 900;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin: 8px 0;
      color: #000000;
      text-align: center;
    }
    .a4-meta-banner {
      font-size: 11pt;
      font-weight: 600;
      color: #334155;
      margin-top: 6px;
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .a4-meta-pill {
      display: inline-block;
    }
    .a4-paragraphs-container {
      margin-top: 20px;
    }
    .a4-paragraph-item {
      font-size: 12.5pt;
      line-height: 1.65;
      color: #0f172a;
      margin-bottom: 18px;
      padding-left: 28px;
      position: relative;
      text-align: justify;
      text-justify: inter-word;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .a4-paragraph-num {
      position: absolute;
      left: 0;
      top: 0;
      font-weight: 800;
      color: #1e293b;
      font-size: 12.5pt;
    }
    .a4-footer {
      margin-top: 35px;
      padding-top: 12px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9pt;
      color: #64748b;
      page-break-inside: avoid;
    }
    .a4-reader-box {
      margin-top: 25px;
      padding: 10px 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      font-size: 10pt;
      color: #334155;
      page-break-inside: avoid;
    }
    @media screen {
      body {
        background: #e2e8f0;
        padding: 24px;
      }
      .a4-document-wrapper {
        background: #ffffff;
        padding: 36px 42px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.15);
        border-radius: 8px;
        max-width: 800px;
      }
      .screen-actions-bar {
        position: sticky;
        top: 0;
        z-index: 100;
        background: #0f172a;
        color: #ffffff;
        padding: 12px 20px;
        border-radius: 8px;
        max-width: 800px;
        margin: 0 auto 20px auto;
        display: flex;
        justify-content: space-between;
        align-items: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      }
      .screen-actions-bar button {
        background: #f59e0b;
        color: #0f172a;
        border: none;
        padding: 8px 18px;
        font-weight: 700;
        font-size: 14px;
        border-radius: 6px;
        cursor: pointer;
      }
    }
  </style>
</head>
<body>
  <div class="screen-actions-bar d-print-none">
    <span><strong>${escapeHtml(serviceName)}</strong> · ${escapeHtml(dateFormatted)}</span>
    <div>
      <button type="button" onclick="window.print();">🖨️ ${getLang() === "pt" ? "Imprimir Agora (A4)" : "Print Now (A4)"}</button>
      <button type="button" style="background: #334155; color: #fff; margin-left: 8px;" onclick="window.close();">${getLang() === "pt" ? "Fechar" : "Close"}</button>
    </div>
  </div>

  <div class="a4-document-wrapper">
    <div class="a4-header">
      <div class="a4-org-name">${escapeHtml(churchName)}</div>
      <h1 class="a4-main-title">ANNOUNCEMENTS</h1>
      <div class="a4-meta-banner">
        <span class="a4-meta-pill"><strong>${escapeHtml(serviceName)}</strong></span>
        ${dateFormatted ? `<span>•</span><span class="a4-meta-pill">${escapeHtml(dateFormatted)}</span>` : ""}
      </div>
    </div>

    <div class="a4-paragraphs-container">
      ${paragraphs.length ? paragraphs.map((para, idx) => `
        <div class="a4-paragraph-item">
          <span class="a4-paragraph-num">${idx + 1}.</span>
          ${escapeHtml(para)}
        </div>
      `).join("") : `<div class="a4-paragraph-item"><em>${getLang() === "pt" ? "Nenhum anúncio registado." : "No announcements recorded."}</em></div>`}
    </div>

    ${item.announced_by ? `
      <div class="a4-reader-box">
        <strong>${getLang() === "pt" ? "Leitura dos Anúncios por:" : "Announced by:"}</strong> ${escapeHtml(item.announced_by)}
      </div>
    ` : ""}

    <div class="a4-footer">
      <span>Christ Embassy Mozambique · Director of Programs (D.O.P.)</span>
      <span>${escapeHtml(serviceName)} · ${escapeHtml(item.date || "")}</span>
    </div>
  </div>

  <script>
    window.addEventListener("load", function () {
      setTimeout(function () {
        window.print();
      }, 350);
    });
  </script>
</body>
</html>`;

    return { html: printHtml, fileName, item };
  }

  function printDopAnnouncementsA4(announcementId) {
    const res = buildDopAnnouncementsPrintHtml(announcementId);
    if (!res) {
      alert(getLang() === "pt" ? "Boletim de anúncios não encontrado." : "Announcements bulletin not found.");
      return;
    }

    const printWin = window.open("", "_blank");
    if (!printWin) {
      alert(getLang() === "pt" ? "Por favor permita janelas pop-up para imprimir o documento A4." : "Please allow pop-ups to print the A4 document.");
      return;
    }
    printWin.document.open();
    printWin.document.write(res.html);
    printWin.document.close();
  }

  function buildDopSchedulePrintHtml(scheduleIdOrItem) {
    const dop = getDopState();
    const item = (typeof scheduleIdOrItem === "object" && scheduleIdOrItem !== null)
      ? scheduleIdOrItem
      : (dop.schedules || []).find((s) => String(s.id) === String(scheduleIdOrItem));
    if (!item) return null;

    const churchName = item.church_name || (typeof window.churchName === "function" ? window.churchName(item.church_id) : "Christ Embassy Moçambique");
    const serviceName = item.service_name || "Culto de Domingo";
    const dateFormatted = item.date
      ? new Date(item.date + "T00:00:00").toLocaleDateString(getLang() === "pt" ? "pt-MZ" : "en-US", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric"
        })
      : "";
    const segments = Array.isArray(item.segments) ? item.segments : [];
    const fileName = formatServicePdfFileName(serviceName, item.date, item.start_time);

    const printHtml = `<!DOCTYPE html>
<html lang="${escapeHtml(getLang())}">
<head>
  <meta charset="utf-8">
  <title>ORDEM DE CULTO - ${escapeHtml(serviceName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 18mm 16mm 18mm 16mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.5;
    }
    .a4-wrapper {
      max-width: 100%;
      margin: 0 auto;
    }
    .a4-header {
      text-align: center;
      margin-bottom: 18px;
      padding-bottom: 12px;
      border-bottom: 2px solid #0f172a;
    }
    .a4-org {
      font-size: 10.5pt;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #475569;
    }
    .a4-title {
      font-size: 22pt;
      font-weight: 900;
      letter-spacing: 0.05em;
      margin: 6px 0;
      color: #000000;
    }
    .a4-meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 18px;
      font-size: 9.5pt;
    }
    .a4-meta-label {
      color: #64748b;
      text-transform: uppercase;
      font-size: 7.5pt;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .a4-meta-val {
      color: #0f172a;
      font-weight: 700;
    }
    .schedule-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
      font-size: 10.5pt;
    }
    .schedule-table th {
      background: #0f172a;
      color: #ffffff;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 8.5pt;
      letter-spacing: 0.05em;
      padding: 8px 12px;
      text-align: left;
    }
    .schedule-table td {
      padding: 10px 12px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    .schedule-table tr:nth-child(even) td {
      background: #f8fafc;
    }
    .seg-num {
      width: 32px;
      font-weight: 800;
      color: #475569;
    }
    .seg-title {
      font-weight: 700;
      color: #0f172a;
    }
    .seg-person {
      font-weight: 700;
      color: #0369a1;
      font-size: 11pt;
    }
    .talkshow-box {
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      border-radius: 6px;
      padding: 8px 12px;
      margin-top: 6px;
      font-size: 9.5pt;
    }
    .talkshow-host {
      font-weight: 700;
      color: #0284c7;
      margin-bottom: 4px;
    }
    .talkshow-theme {
      color: #334155;
      font-style: italic;
      margin-bottom: 6px;
    }
    .speaker-item {
      display: flex;
      gap: 6px;
      margin-top: 3px;
      color: #0f172a;
    }
    .speaker-name {
      font-weight: 700;
    }
    .speaker-topic {
      color: #475569;
    }
    .a4-footer {
      margin-top: 25px;
      padding-top: 10px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8.5pt;
      color: #64748b;
    }
    @media screen {
      body {
        background: #e2e8f0;
        padding: 24px;
      }
      .a4-wrapper {
        background: #ffffff;
        padding: 36px 42px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.15);
        border-radius: 8px;
        max-width: 850px;
      }
      .screen-bar {
        background: #0f172a;
        color: #fff;
        padding: 10px 16px;
        border-radius: 8px;
        max-width: 850px;
        margin: 0 auto 16px auto;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .screen-bar button {
        background: #f59e0b;
        color: #000;
        border: none;
        padding: 6px 14px;
        border-radius: 4px;
        font-weight: 700;
        cursor: pointer;
      }
    }
  </style>
</head>
<body>
  <div class="screen-bar d-print-none">
    <span><strong>${escapeHtml(serviceName)}</strong> · ${escapeHtml(dateFormatted)}</span>
    <button type="button" onclick="window.print();">🖨️ ${getLang() === "pt" ? "Imprimir Escala" : "Print Schedule"}</button>
  </div>

  <div class="a4-wrapper">
    <div class="a4-header">
      <div class="a4-org">${escapeHtml(churchName)}</div>
      <h1 class="a4-title">SERVICE SCHEDULE / ORDEM DE CULTO</h1>
      <div style="font-size: 11pt; font-weight: 600; color: #334155;">D.O.P. · Director of Programs</div>
    </div>

    <div class="a4-meta-grid">
      <div>
        <div class="a4-meta-label">${getLang() === "pt" ? "Culto / Programa" : "Service / Program"}</div>
        <div class="a4-meta-val">${escapeHtml(serviceName)}</div>
      </div>
      <div>
        <div class="a4-meta-label">${getLang() === "pt" ? "Data & Horário" : "Date & Time"}</div>
        <div class="a4-meta-val">${escapeHtml(item.date || "-")}${item.start_time ? ` · ${escapeHtml(item.start_time)}` : ""}</div>
      </div>
      <div>
        <div class="a4-meta-label">${getLang() === "pt" ? "Supervisão D.O.P." : "D.O.P. Head"}</div>
        <div class="a4-meta-val">${escapeHtml(item.dop_head_name || DEFAULT_DOP_HEAD)}</div>
      </div>
      <div>
        <div class="a4-meta-label">${getLang() === "pt" ? "Estado da Escala" : "Status"}</div>
        <div class="a4-meta-val">${escapeHtml(item.status || "Publicada")}</div>
      </div>
    </div>

    <table class="schedule-table">
      <thead>
        <tr>
          <th style="width: 38px;">#</th>
          <th style="width: 250px;">${getLang() === "pt" ? "Segmento de Culto" : "Service Segment"}</th>
          <th>${getLang() === "pt" ? "Ministrante / Equipa Responsável" : "Minister / Responsible Team"}</th>
          <th style="width: 180px;">${getLang() === "pt" ? "Observações" : "Notes"}</th>
        </tr>
      </thead>
      <tbody>
        ${segments.map((seg, i) => `
          <tr>
            <td class="seg-num">${i + 1}</td>
            <td>
              <div class="seg-title">${escapeHtml(seg.title)}</div>
              ${seg.role ? `<small class="text-secondary" style="font-size: 8.5pt;">${escapeHtml(seg.role)}</small>` : ""}
            </td>
            <td>
              <div class="seg-person">${escapeHtml(seg.person || seg.talkshow_host || "-")}</div>
              ${seg.is_talkshow ? `
                <div class="talkshow-box">
                  <div class="talkshow-host"><i class="bi bi-mic"></i> Host: ${escapeHtml(seg.talkshow_host || "Janet Marquel")}</div>
                  ${seg.talkshow_theme ? `<div class="talkshow-theme">Tema: ${escapeHtml(seg.talkshow_theme)}</div>` : ""}
                  ${Array.isArray(seg.talkshow_speakers) && seg.talkshow_speakers.length ? `
                    <div style="font-weight: 700; font-size: 8.5pt; text-transform: uppercase; color: #475569; margin-top: 4px;">Painelistas / Speakers:</div>
                    ${seg.talkshow_speakers.map((spk, sIdx) => `
                      <div class="speaker-item">
                        <span class="speaker-name">• ${escapeHtml(spk.name || `Orador ${sIdx + 1}`)}:</span>
                        <span class="speaker-topic">${escapeHtml(spk.topic || "")}</span>
                      </div>
                    `).join("")}
                  ` : ""}
                </div>
              ` : ""}
            </td>
            <td><small style="color: #475569;">${escapeHtml(seg.notes || "-")}</small></td>
          </tr>
        `).join("")}
      </tbody>
    </table>

    <div class="a4-footer">
      <span>Christ Embassy Mozambique · Departamento de Operações & Programas (D.O.P.)</span>
      <span>Impresso em ${new Date().toLocaleDateString()}</span>
    </div>
  </div>

  <script>
    window.addEventListener("load", function () {
      setTimeout(function () {
        window.print();
      }, 350);
    });
  </script>
</body>
</html>`;

    return { html: printHtml, fileName, item };
  }

  function printDopScheduleA4(scheduleId) {
    const res = buildDopSchedulePrintHtml(scheduleId);
    if (!res) {
      alert(getLang() === "pt" ? "Escala de culto não encontrada." : "Service schedule not found.");
      return;
    }

    const printWin = window.open("", "_blank");
    if (!printWin) {
      alert(getLang() === "pt" ? "Por favor permita janelas pop-up para imprimir." : "Please allow pop-ups to print.");
      return;
    }
    printWin.document.open();
    printWin.document.write(res.html);
    printWin.document.close();
  }

  // ============================================================================
  // WHATSAPP SHARE GENERATOR
  // ============================================================================

  function shareDopScheduleWhatsApp(scheduleId) {
    const dop = getDopState();
    const item = (dop.schedules || []).find((s) => String(s.id) === String(scheduleId));
    if (!item) return;

    let text = `🎬 *CHRIST EMBASSY MOZAMBIQUE*\n`;
    text += `📋 *ORDEM DE CULTO / SERVICE SCHEDULE*\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n`;
    text += `🏛️ *Culto:* ${item.service_name || "Culto de Domingo"}\n`;
    text += `📅 *Data:* ${item.date || ""} às ${item.start_time || "08:30"}\n`;
    text += `📍 *Igreja:* ${item.church_name || "Igreja Central"}\n`;
    text += `👤 *Supervisão D.O.P.:* ${item.dop_head_name || DEFAULT_DOP_HEAD}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    (item.segments || []).forEach((seg, i) => {
      text += `*${i + 1}. ${seg.title}*\n`;
      text += `👉 *Ministrante:* ${seg.person || seg.talkshow_host || "-"}\n`;
      if (seg.is_talkshow) {
        text += `   🎙️ *Host:* ${seg.talkshow_host || "Janet Marquel"}\n`;
        if (seg.talkshow_theme) text += `   ✨ *Tema:* ${seg.talkshow_theme}\n`;
        if (Array.isArray(seg.talkshow_speakers) && seg.talkshow_speakers.length) {
          text += `   👥 *Painelistas:*\n`;
          seg.talkshow_speakers.forEach((spk) => {
            text += `     • ${spk.name} - _${spk.topic}_\n`;
          });
        }
      }
      text += `\n`;
    });

    const timeFormatted = item.start_time || "";
    const pdfFileName = formatServicePdfFileName(item.service_name, item.date, timeFormatted);

    if (window.CEWhatsAppHub?.openWhatsAppDispatchModal) {
      window.CEWhatsAppHub.openWhatsAppDispatchModal({
        title: getLang() === "pt" ? `Escala D.O.P.: ${item.service_name || "Culto"}` : `D.O.P. Schedule: ${item.service_name || "Service"}`,
        subtitle: getLang() === "pt" ? "Partilhar Ordem de Culto com a Equipa / Grupo da Igreja" : "Share Service Order with Team / Church Group",
        message: text,
        targetType: item.church_id ? "church" : "all",
        targetId: item.church_id,
        pdfFileName: pdfFileName,
        getPdfHtml: () => buildDopSchedulePrintHtml(item.id)?.html || "",
        onGeneratePdf: () => printDopScheduleA4(item.id)
      });
      return;
    }

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        if (typeof window.showToast === "function") {
          window.showToast(getLang() === "pt" ? "Escala copiada com sucesso para o WhatsApp!" : "Schedule copied to WhatsApp clipboard!");
        } else {
          alert(getLang() === "pt" ? "Escala copiada para a área de transferência!" : "Schedule copied to clipboard!");
        }
      });
    }

    if (typeof window.showToast === "function") {
      window.showToast(getLang() === "pt" ? "Escala copiada! Use o WhatsApp Hub para envio directo." : "Schedule copied! Use WhatsApp Hub for direct send.", "info");
    }
  }

  function shareDopAnnouncementWhatsApp(announcementId) {
    const dop = getDopState();
    const item = (dop.announcements || []).find((a) => String(a.id) === String(announcementId));
    if (!item) return;

    let text = `📢 *CHRIST EMBASSY MOZAMBIQUE*\n`;
    text += `✨ *ANÚNCIOS OFICIAIS DE CULTO*\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n`;
    text += `🏛️ *${item.service_name || "Culto de Domingo"}* · ${item.date || ""}\n`;
    if (item.announced_by) text += `👤 *Leitura por:* ${item.announced_by}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    (item.paragraphs || []).forEach((p, i) => {
      text += `*${i + 1}.* ${p}\n\n`;
    });

    text += `━━━━━━━━━━━━━━━━━━━━━\n`;
    text += `_Partilhe com a sua célula e família. Glória a Deus!_`;

    const timeFormatted = item.start_time || "";
    const pdfFileName = formatServicePdfFileName(item.service_name, item.date, timeFormatted, getLang() === "pt" ? "Anúncios" : "Announcements");

    if (window.CEWhatsAppHub?.openWhatsAppDispatchModal) {
      window.CEWhatsAppHub.openWhatsAppDispatchModal({
        title: getLang() === "pt" ? `Anúncios de Púlpito: ${item.service_name || "Culto"}` : `Pulpit Announcements: ${item.service_name || "Service"}`,
        subtitle: getLang() === "pt" ? "Partilhar Anúncios Oficiais no WhatsApp" : "Share Official Announcements on WhatsApp",
        message: text,
        targetType: item.church_id ? "church" : "all",
        targetId: item.church_id,
        pdfFileName: pdfFileName,
        getPdfHtml: () => buildDopAnnouncementsPrintHtml(item.id)?.html || "",
        onGeneratePdf: () => printDopAnnouncementsA4(item.id)
      });
      return;
    }

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        if (typeof window.showToast === "function") {
          window.showToast(getLang() === "pt" ? "Anúncios copiados com sucesso!" : "Announcements copied successfully!");
        } else {
          alert(getLang() === "pt" ? "Anúncios copiados para a área de transferência!" : "Announcements copied!");
        }
      });
    }

    if (typeof window.showToast === "function") {
      window.showToast(getLang() === "pt" ? "Escala copiada! Use o WhatsApp Hub para envio directo." : "Schedule copied! Use WhatsApp Hub for direct send.", "info");
    }
  }

  // ============================================================================
  // MODALS & FORMS (Service Schedule & Announcements)
  // ============================================================================

  function openDopScheduleModal(scheduleId = null) {
    const dop = getDopState();
    const isEdit = Boolean(scheduleId);
    const isPt = getLang() === "pt";
    const existing = isEdit ? (dop.schedules || []).find((s) => String(s.id) === String(scheduleId)) : null;

    const user = getActiveDopUser() || {};
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const userChurchName = getEffectiveUserChurchName(user);
    const defaultChurch = getDefaultDopChurchFilter(user);

    if (isEdit && existing && !canViewOthers && !recordMatchesChurch(existing, userChurchId)) {
      alert(isPt ? "Acesso restrito: só pode visualizar ou editar escalas da sua congregação." : "Restricted access: you can only view or edit schedules from your local congregation.");
      return;
    }

    ensureDopPersonsDatalist();

    const registeredServices = getRegisteredServicesList();
    const initialServiceName = existing?.service_name || registeredServices[0] || (isPt ? "Culto de Domingo (1º Serviço)" : "Sunday Service (1st Service)");
    const initialDate = existing?.date || new Date().toISOString().slice(0, 10);
    const initialTime = existing?.start_time || "08:30";
    const initialChurchId = existing?.church_id || (!canViewOthers ? userChurchId : (window.programsPageState?.schedulesChurch && window.programsPageState.schedulesChurch !== "all" ? window.programsPageState.schedulesChurch : (userChurchId || defaultChurch)));
    const initialDopHead = existing?.dop_head_name || DEFAULT_DOP_HEAD;
    const initialTheme = existing?.theme || "";
    const initialNotes = existing?.notes || "";
    const initialStatus = existing?.status || "Publicada";

    // Standard default segments or existing segments
    const initialSegments = existing?.segments || structuredClone(SEED_SCHEDULES[0].segments);

    let modalEl = document.getElementById("dopScheduleModal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "dopScheduleModal";
      modalEl.className = "modal fade";
      modalEl.tabIndex = -1;
      modalEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(modalEl);
    }

    modalEl.innerHTML = `
      <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content glass-panel" style="background: var(--bg-card, #0f172a); border: 1px solid rgba(212, 175, 55, 0.35); color: var(--text-main, #f8fafc);">
          <div class="modal-header border-secondary border-opacity-25 pb-3">
            <div>
              <span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle mb-1"><i class="bi bi-calendar2-range me-1"></i>D.O.P. · ${isPt ? "Direcção de Programas" : "Director of Programs"}</span>
              <h5 class="modal-title fw-bold mb-0 text-white">${isEdit ? (isPt ? "✏️ Editar Escala de Culto" : "✏️ Edit Service Schedule") : (isPt ? "➕ Criar Nova Escala de Culto" : "➕ Create New Service Schedule")}</h5>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>

          <div class="modal-body p-4">
            <form id="dopScheduleForm" onsubmit="return false;">
              <div class="row g-3 mb-4">
                <div class="col-md-6 col-lg-4">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Culto / Programa" : "Service / Program"} <span class="text-danger">*</span></label>
                  <select class="form-select bg-dark text-white border-secondary" id="dopScheduleServiceSelect" required>
                    ${registeredServices.map((s) => `<option value="${escapeHtml(s)}" ${s === initialServiceName ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                    <option value="__custom__">+ ${isPt ? "Outro Culto Personalizado" : "Other Custom Service"}</option>
                  </select>
                  <input type="text" class="form-control bg-dark text-white border-secondary mt-2 d-none" id="dopScheduleCustomService" placeholder="${isPt ? "Nome do culto..." : "Service name..."}">
                </div>

                <div class="col-md-3 col-lg-2">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Data do Culto" : "Service Date"} <span class="text-danger">*</span></label>
                  <input type="date" class="form-control bg-dark text-white border-secondary" id="dopScheduleDate" value="${escapeHtml(initialDate)}" required>
                </div>

                <div class="col-md-3 col-lg-2">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Horário" : "Time"} <span class="text-danger">*</span></label>
                  <input type="time" class="form-control bg-dark text-white border-secondary" id="dopScheduleTime" value="${escapeHtml(initialTime)}" required>
                </div>

                <div class="col-md-6 col-lg-2">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Congregação" : "Church"}</label>
                  ${canViewOthers ? `
                    <select class="form-select bg-dark text-white border-secondary" id="dopScheduleChurch">
                      ${(window.state?.churches || []).map((c) => `<option value="${escapeHtml(c.id)}" ${String(c.id) === String(initialChurchId) ? "selected" : ""}>${escapeHtml(c.name || c.nome)}</option>`).join("")}
                    </select>
                  ` : `
                    <select class="form-select bg-dark text-white border-secondary" id="dopScheduleChurch" disabled title="${isPt ? "Acesso restrito à congregação local" : "Restricted to local church"}">
                      <option value="${escapeHtml(userChurchId)}" selected>${escapeHtml(userChurchName || (isPt ? "Igreja Local" : "Local Church"))} 🔒</option>
                    </select>
                    <input type="hidden" id="dopScheduleChurchHidden" value="${escapeHtml(userChurchId)}">
                  `}
                </div>

                <div class="col-md-6 col-lg-2">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Estado" : "Status"}</label>
                  <select class="form-select bg-dark text-white border-secondary" id="dopScheduleStatus">
                    <option value="Publicada" ${initialStatus === "Publicada" ? "selected" : ""}>${isPt ? "Publicada" : "Published"}</option>
                    <option value="Rascunho" ${initialStatus === "Rascunho" ? "selected" : ""}>${isPt ? "Rascunho" : "Draft"}</option>
                    <option value="Concluída" ${initialStatus === "Concluída" ? "selected" : ""}>${isPt ? "Concluída" : "Completed"}</option>
                  </select>
                </div>

                <div class="col-md-6">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Supervisão D.O.P." : "D.O.P. Supervision"}</label>
                  <input type="text" class="form-control bg-dark text-white border-secondary" id="dopScheduleHead" value="${escapeHtml(initialDopHead)}" list="dopPersonsDatalist" autocomplete="off" placeholder="${isPt ? "Ex: Sister Janet Marquel" : "Ex: Sister Janet Marquel"}">
                </div>

                <div class="col-md-6">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Tema / Título Especial (Opcional)" : "Theme / Special Title (Optional)"}</label>
                  <input type="text" class="form-control bg-dark text-white border-secondary" id="dopScheduleTheme" value="${escapeHtml(initialTheme)}" placeholder="${isPt ? "Ex: Healing Streams Testimony & Partnership" : "Ex: Healing Streams Testimony & Partnership"}">
                </div>
              </div>

              <!-- Dynamic Segments Container -->
              <div class="card bg-black bg-opacity-25 border-secondary border-opacity-25 p-3 mb-3">
                <div class="d-flex justify-content-between align-items-center mb-3">
                  <h6 class="fw-bold text-white mb-0"><i class="bi bi-list-ol me-2 text-warning"></i>${isPt ? "Segmentos da Ordem de Culto" : "Order of Service Segments"}</h6>
                  <button type="button" class="btn btn-sm btn-ce-gold" id="dopAddCustomSegmentBtn">
                    <i class="bi bi-plus-circle me-1"></i>${isPt ? "Adicionar Segmento Personalizado" : "Add Custom Segment"}
                  </button>
                </div>

                <div id="dopSegmentsList" class="d-flex flex-column gap-3">
                  <!-- Rendered dynamically -->
                </div>
              </div>

              <div class="mb-3">
                <label class="form-label fw-bold small text-secondary">${isPt ? "Observações / Notas Gerais do Culto" : "General Service Observations / Notes"}</label>
                <textarea class="form-control bg-dark text-white border-secondary" id="dopScheduleNotes" rows="2" placeholder="${isPt ? "Instruções para a equipa, avisos especiais..." : "Team instructions, special notes..."}">${escapeHtml(initialNotes)}</textarea>
              </div>
            </form>
          </div>

          <div class="modal-footer border-secondary border-opacity-25">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">${isPt ? "Cancelar" : "Cancel"}</button>
            <button type="button" class="btn btn-ce-gold px-4 fw-bold" id="dopSaveScheduleBtn">
              <i class="bi bi-check2-circle me-1"></i>${isEdit ? (isPt ? "Guardar Alterações" : "Save Changes") : (isPt ? "Criar Escala de Culto" : "Create Service Schedule")}
            </button>
          </div>
        </div>
      </div>
    `;

    // Service select change listener for custom service
    const svcSelect = modalEl.querySelector("#dopScheduleServiceSelect");
    const customSvcInput = modalEl.querySelector("#dopScheduleCustomService");
    svcSelect.addEventListener("change", function () {
      if (this.value === "__custom__") {
        customSvcInput.classList.remove("d-none");
        customSvcInput.focus();
      } else {
        customSvcInput.classList.add("d-none");
      }
    });

    let currentSegments = structuredClone(initialSegments);

    function renderSegmentsList() {
      const container = modalEl.querySelector("#dopSegmentsList");
      if (!container) return;

      container.innerHTML = currentSegments.map((seg, idx) => {
        const isTalkshow = Boolean(seg.is_talkshow);
        const speakers = Array.isArray(seg.talkshow_speakers) ? seg.talkshow_speakers : [];

        return `
          <div class="p-3 rounded border border-secondary border-opacity-25" style="background: rgba(15, 23, 42, 0.7);" data-seg-idx="${idx}">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <div class="d-flex align-items-center gap-2">
                <span class="badge bg-secondary rounded-pill">${idx + 1}</span>
                <input type="text" class="form-control form-control-sm bg-dark text-white border-secondary fw-bold" style="max-width: 320px;" value="${escapeHtml(seg.title)}" data-field="title" placeholder="${isPt ? "Nome do Segmento" : "Segment Name"}">
              </div>
              <div>
                <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 btn-remove-seg" data-idx="${idx}" title="${isPt ? "Remover segmento" : "Remove segment"}">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>

            <div class="row g-2">
              <div class="col-md-7">
                <label class="small text-secondary fw-bold">${isPt ? "Ministrante / Grupo Responsável" : "Minister / Responsible Group"}</label>
                <input type="text" class="form-control form-control-sm bg-dark text-white border-secondary" value="${escapeHtml(seg.person || "")}" data-field="person" list="dopPersonsDatalist" autocomplete="off" placeholder="${isPt ? "Ex: Brother Edwin Nobre, Choir..." : "Ex: Brother Edwin Nobre, Choir..."}">
              </div>
              <div class="col-md-5">
                <label class="small text-secondary fw-bold">${isPt ? "Notas / Detalhes" : "Notes / Details"}</label>
                <input type="text" class="form-control form-control-sm bg-dark text-white border-secondary" value="${escapeHtml(seg.notes || "")}" data-field="notes" placeholder="${isPt ? "Detalhes do segmento..." : "Segment details..."}">
              </div>
            </div>

            ${isTalkshow ? `
              <!-- Talkshow Panel Section -->
              <div class="mt-3 p-3 rounded" style="background: rgba(2, 132, 199, 0.12); border: 1px solid rgba(56, 189, 248, 0.25);">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <span class="badge bg-info text-dark fw-bold"><i class="bi bi-mic me-1"></i>${isPt ? "Sessão de TalkShow" : "TalkShow Session"}</span>
                  <button type="button" class="btn btn-xs btn-outline-info btn-add-speaker" data-seg-idx="${idx}">
                    <i class="bi bi-plus me-1"></i>${isPt ? "Adicionar Orador / Speaker" : "Add Speaker"}
                  </button>
                </div>
                <div class="row g-2 mb-2">
                  <div class="col-md-6">
                    <label class="small text-secondary fw-bold">TalkShow Session Host</label>
                    <input type="text" class="form-control form-control-sm bg-dark text-white border-secondary" value="${escapeHtml(seg.talkshow_host || "Janet Marquel")}" data-field="talkshow_host" list="dopPersonsDatalist" autocomplete="off" placeholder="${isPt ? "Apresentador(a)" : "Host"}">
                  </div>
                  <div class="col-md-6">
                    <label class="small text-secondary fw-bold">${isPt ? "Tema do TalkShow" : "TalkShow Theme"}</label>
                    <input type="text" class="form-control form-control-sm bg-dark text-white border-secondary" value="${escapeHtml(seg.talkshow_theme || "")}" data-field="talkshow_theme" placeholder="${isPt ? "Ex: Healing Streams Testimony, Healing Streams Partnership, Loveworld Sat" : "Ex: Healing Streams Testimony, Healing Streams Partnership, Loveworld Sat"}">
                  </div>
                </div>

                <div class="talkshow-speakers-wrap d-flex flex-column gap-2 mt-2">
                  <label class="small text-info fw-bold mb-0">${isPt ? "Oradores / Painelistas (Speakers):" : "Speakers / Panelists:"}</label>
                  ${speakers.map((spk, spkIdx) => `
                    <div class="d-flex align-items-center gap-2">
                      <span class="text-secondary small fw-bold" style="width: 75px;">${isPt ? "Orador" : "Speaker"} ${spkIdx + 1}:</span>
                      <input type="text" class="form-control form-control-sm bg-dark text-white border-secondary" style="flex: 1;" value="${escapeHtml(spk.name || "")}" data-spk-field="name" data-spk-idx="${spkIdx}" list="dopPersonsDatalist" autocomplete="off" placeholder="${isPt ? "Nome (Ex: Sister Orlanda Matavel)" : "Name (Ex: Sister Orlanda Matavel)"}">
                      <input type="text" class="form-control form-control-sm bg-dark text-white border-secondary" style="flex: 1.5;" value="${escapeHtml(spk.topic || "")}" data-spk-field="topic" data-spk-idx="${spkIdx}" placeholder="${isPt ? "Tópico / Testemunho" : "Topic / Testimony"}">
                      <button type="button" class="btn btn-xs btn-outline-danger btn-remove-speaker" data-seg-idx="${idx}" data-spk-idx="${spkIdx}">
                        <i class="bi bi-x"></i>
                      </button>
                    </div>
                  `).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");

      // Bind input changes
      container.querySelectorAll("[data-field]").forEach((inp) => {
        inp.addEventListener("input", function () {
          const card = this.closest("[data-seg-idx]");
          if (!card) return;
          const idx = parseInt(card.getAttribute("data-seg-idx"), 10);
          const field = this.getAttribute("data-field");
          if (currentSegments[idx]) {
            currentSegments[idx][field] = this.value;
          }
        });
      });

      // Bind speaker inputs
      container.querySelectorAll("[data-spk-field]").forEach((inp) => {
        inp.addEventListener("input", function () {
          const card = this.closest("[data-seg-idx]");
          if (!card) return;
          const segIdx = parseInt(card.getAttribute("data-seg-idx"), 10);
          const spkIdx = parseInt(this.getAttribute("data-spk-idx"), 10);
          const field = this.getAttribute("data-spk-field");
          if (currentSegments[segIdx]?.talkshow_speakers?.[spkIdx]) {
            currentSegments[segIdx].talkshow_speakers[spkIdx][field] = this.value;
          }
        });
      });

      // Remove segment
      container.querySelectorAll(".btn-remove-seg").forEach((btn) => {
        btn.addEventListener("click", function () {
          const idx = parseInt(this.getAttribute("data-idx"), 10);
          currentSegments.splice(idx, 1);
          renderSegmentsList();
        });
      });

      // Add speaker
      container.querySelectorAll(".btn-add-speaker").forEach((btn) => {
        btn.addEventListener("click", function () {
          const segIdx = parseInt(this.getAttribute("data-seg-idx"), 10);
          if (!currentSegments[segIdx].talkshow_speakers) currentSegments[segIdx].talkshow_speakers = [];
          currentSegments[segIdx].talkshow_speakers.push({
            name: "",
            topic: ""
          });
          renderSegmentsList();
        });
      });

      // Remove speaker
      container.querySelectorAll(".btn-remove-speaker").forEach((btn) => {
        btn.addEventListener("click", function () {
          const segIdx = parseInt(this.getAttribute("data-seg-idx"), 10);
          const spkIdx = parseInt(this.getAttribute("data-spk-idx"), 10);
          currentSegments[segIdx].talkshow_speakers.splice(spkIdx, 1);
          renderSegmentsList();
        });
      });
    }

    renderSegmentsList();

    // Add custom segment
    modalEl.querySelector("#dopAddCustomSegmentBtn").addEventListener("click", function () {
      currentSegments.push({
        key: `custom_${Date.now()}`,
        title: isPt ? "Novo Segmento de Culto" : "New Service Segment",
        person: "",
        role: isPt ? "Ministração" : "Ministration",
        notes: ""
      });
      renderSegmentsList();
    });

    // Save schedule listener
    modalEl.querySelector("#dopSaveScheduleBtn").addEventListener("click", function () {
      const form = modalEl.querySelector("#dopScheduleForm");
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      let svcVal = svcSelect.value;
      if (svcVal === "__custom__") {
        svcVal = customSvcInput.value.trim() || "Culto Especial";
      }

      const dateVal = modalEl.querySelector("#dopScheduleDate").value;
      const timeVal = modalEl.querySelector("#dopScheduleTime").value;
      const churchSelect = modalEl.querySelector("#dopScheduleChurch");
      const hiddenChurch = modalEl.querySelector("#dopScheduleChurchHidden");
      const churchIdVal = (!canViewOthers && userChurchId)
        ? userChurchId
        : (churchSelect?.value || hiddenChurch?.value || userChurchId || defaultChurch);
      const churchObj = ((window.state?.churches || []).find((c) => String(c.id || c.church_id) === String(churchIdVal)));
      const churchNameVal = churchObj ? (churchObj.name || churchObj.nome || churchObj.church_name) : (userChurchName || churchSelect?.selectedOptions?.[0]?.text || "E.C. Maputo Central");
      const statusVal = modalEl.querySelector("#dopScheduleStatus").value;
      const headVal = modalEl.querySelector("#dopScheduleHead").value.trim() || DEFAULT_DOP_HEAD;
      const themeVal = modalEl.querySelector("#dopScheduleTheme").value.trim();
      const notesVal = modalEl.querySelector("#dopScheduleNotes").value.trim();

      const newRecord = {
        id: isEdit && isUuid(scheduleId) ? scheduleId : generateUuid(),
        service_name: svcVal,
        date: dateVal,
        start_time: timeVal,
        church_id: churchIdVal,
        church_name: churchNameVal,
        dop_head_name: headVal,
        theme: themeVal,
        notes: notesVal,
        status: statusVal,
        segments: currentSegments,
        updated_at: new Date().toISOString(),
        created_at: existing?.created_at || new Date().toISOString()
      };

      const dop = getDopState();
      if (isEdit) {
        const idx = dop.schedules.findIndex((s) => String(s.id) === String(scheduleId));
        if (idx >= 0) dop.schedules[idx] = newRecord;
        else dop.schedules.unshift(newRecord);
      } else {
        dop.schedules.unshift(newRecord);
      }

      syncDopToLocalStorage();

      // Persist directly to Supabase Database
      const sb = getSupabaseClient();
      if (sb && typeof sb.from === "function") {
        const dbPayload = {
          id: newRecord.id,
          church_id: newRecord.church_id,
          church_name: newRecord.church_name,
          service_name: newRecord.service_name,
          date: newRecord.date,
          start_time: newRecord.start_time,
          end_time: "11:30",
          dop_head_name: newRecord.dop_head_name,
          theme: newRecord.theme,
          status: newRecord.status,
          notes: newRecord.notes,
          segments: newRecord.segments,
          updated_at: newRecord.updated_at
        };
        sb.from("dop_schedules").upsert(dbPayload).then(({ error }) => {
          if (error) console.warn("[CE DOP] Database save error for schedule:", error);
          else console.info("[CE DOP] Schedule successfully persisted to Supabase:", newRecord.id);
        });
      }
      bootstrap.Modal.getInstance(modalEl)?.hide();

      if (churchIdVal && window.programsPageState) {
        if (canViewOthers && window.programsPageState.schedulesChurch !== "all" && window.programsPageState.schedulesChurch !== churchIdVal) {
          window.programsPageState.schedulesChurch = churchIdVal;
        }
      }

      if (typeof window.showToast === "function") {
        window.showToast(isEdit ? "Escala de culto atualizada com sucesso!" : "Nova escala de culto criada com sucesso!");
      }
      renderDOP("schedules");
    });

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  // ============================================================================
  // ANNOUNCEMENTS MODAL (Creation & Editing with Multi-paragraph Builder)
  // ============================================================================

  function openDopAnnouncementModal(announcementId = null) {
    const dop = getDopState();
    const isEdit = Boolean(announcementId);
    const isPt = getLang() === "pt";
    const existing = isEdit ? (dop.announcements || []).find((a) => String(a.id) === String(announcementId)) : null;

    const user = getActiveDopUser() || {};
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const userChurchName = getEffectiveUserChurchName(user);
    const defaultChurch = getDefaultDopChurchFilter(user);

    if (isEdit && existing && !canViewOthers && !recordMatchesChurch(existing, userChurchId)) {
      alert(isPt ? "Acesso restrito: só pode visualizar ou editar anúncios da sua congregação." : "Restricted access: you can only view or edit announcements from your local congregation.");
      return;
    }

    ensureDopPersonsDatalist();

    const registeredServices = getRegisteredServicesList();
    const initialServiceName = existing?.service_name || registeredServices[0] || (isPt ? "Culto de Domingo (1º Serviço)" : "Sunday Service (1st Service)");
    const initialDate = existing?.date || new Date().toISOString().slice(0, 10);
    const initialChurchId = existing?.church_id || (!canViewOthers ? userChurchId : (window.programsPageState?.announcementsChurch && window.programsPageState.announcementsChurch !== "all" ? window.programsPageState.announcementsChurch : (userChurchId || defaultChurch)));
    const scheduleReader = findScheduleAnnouncementsReader(initialServiceName, initialDate, initialChurchId);
    const initialAnnouncedBy = existing?.announced_by || scheduleReader || "Deacon Oliver Chaindepi";
    const initialParagraphs = Array.isArray(existing?.paragraphs) && existing.paragraphs.length
      ? existing.paragraphs
      : [
          isPt ? "Damos calorosas boas-vindas a todos os irmãos e visitantes presentes neste glorioso culto na Christ Embassy Moçambique." : "We warmly welcome all brethren and visitors attending this glorious service at Christ Embassy Mozambique.",
          isPt ? "Healing Streams Live Healing Services: Todos os membros são convocados a registar os seus contactos e familiares para a sessão mundial." : "Healing Streams Live Healing Services: All members are invited to register contacts and relatives for the global session.",
          isPt ? "Reuniões de Célula: As nossas células reúnem todas as sextas-feiras e sábados às 17h30. Participe ativamente da sua célula." : "Cell Meetings: Our cells meet every Friday and Saturday at 5:30 PM. Participate actively in your cell."
        ];

    let modalEl = document.getElementById("dopAnnouncementModal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "dopAnnouncementModal";
      modalEl.className = "modal fade";
      modalEl.tabIndex = -1;
      modalEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(modalEl);
    }

    modalEl.innerHTML = `
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content glass-panel" style="background: var(--bg-card, #0f172a); border: 1px solid rgba(212, 175, 55, 0.35); color: var(--text-main, #f8fafc);">
          <div class="modal-header border-secondary border-opacity-25 pb-3">
            <div>
              <span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle mb-1"><i class="bi bi-megaphone-fill me-1"></i>D.O.P. · ${isPt ? "Anúncios de Culto" : "Service Announcements"}</span>
              <h5 class="modal-title fw-bold mb-0 text-white">${isEdit ? (isPt ? "✏️ Editar Anúncios de Culto" : "✏️ Edit Announcements") : (isPt ? "➕ Criar Anúncios de Culto" : "➕ Create Announcements")}</h5>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>

          <div class="modal-body p-4">
            <form id="dopAnnouncementForm" onsubmit="return false;">
              <div class="row g-3 mb-4">
                <div class="col-md-6">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Culto Específico" : "Specific Service"} <span class="text-danger">*</span></label>
                  <select class="form-select bg-dark text-white border-secondary" id="dopAnnServiceSelect" required>
                    ${registeredServices.map((s) => `<option value="${escapeHtml(s)}" ${s === initialServiceName ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                    <option value="__custom__">+ ${isPt ? "Outro Culto Personalizado" : "Other Custom Service"}</option>
                  </select>
                  <input type="text" class="form-control bg-dark text-white border-secondary mt-2 d-none" id="dopAnnCustomService" placeholder="${isPt ? "Nome do culto..." : "Service name..."}">
                </div>

                <div class="col-md-6">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Data do Culto" : "Service Date"} <span class="text-danger">*</span></label>
                  <input type="date" class="form-control bg-dark text-white border-secondary" id="dopAnnDate" value="${escapeHtml(initialDate)}" required>
                </div>

                <div class="col-md-6">
                  <label class="form-label fw-bold small text-secondary">${isPt ? "Congregação" : "Church"}</label>
                  ${canViewOthers ? `
                    <select class="form-select bg-dark text-white border-secondary" id="dopAnnChurch">
                      ${(window.state?.churches || []).map((c) => `<option value="${escapeHtml(c.id)}" ${String(c.id) === String(initialChurchId) ? "selected" : ""}>${escapeHtml(c.name || c.nome)}</option>`).join("")}
                    </select>
                  ` : `
                    <select class="form-select bg-dark text-white border-secondary" id="dopAnnChurch" disabled title="${isPt ? "Acesso restrito à congregação local" : "Restricted to local church"}">
                      <option value="${escapeHtml(userChurchId)}" selected>${escapeHtml(userChurchName || (isPt ? "Igreja Local" : "Local Church"))} 🔒</option>
                    </select>
                    <input type="hidden" id="dopAnnChurchHidden" value="${escapeHtml(userChurchId)}">
                  `}
                </div>

                <div class="col-md-6">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <label class="form-label fw-bold small text-secondary mb-0">${isPt ? "Leitor / Anunciado por" : "Reader / Announced by"}</label>
                    <button type="button" class="btn btn-link p-0 text-decoration-none small text-warning" id="dopFetchReaderFromScheduleBtn" title="${isPt ? "Buscar leitor definido na Escala de Culto" : "Fetch reader defined in Service Schedule"}">
                      <i class="bi bi-arrow-repeat me-1"></i><span class="small">${isPt ? "Sincronizar da Escala" : "Sync from Schedule"}</span>
                    </button>
                  </div>
                  <div class="input-group">
                    <span class="input-group-text bg-dark border-secondary text-secondary"><i class="bi bi-person-fill"></i></span>
                    <input type="text" class="form-control bg-dark text-white border-secondary" id="dopAnnReader" value="${escapeHtml(initialAnnouncedBy)}" list="dopPersonsDatalist" autocomplete="off" placeholder="${isPt ? "Ex: Deacon Oliver Chaindepi" : "Ex: Deacon Oliver Chaindepi"}" data-auto-synced="${!existing && scheduleReader ? "true" : "false"}">
                  </div>
                  <small class="text-secondary d-block mt-1" id="dopReaderScheduleHint">${scheduleReader ? (isPt ? `<span class="text-success"><i class="bi bi-check-circle me-1"></i>Obtido da Escala: <strong>${escapeHtml(scheduleReader)}</strong></span>` : `<span class="text-success"><i class="bi bi-check-circle me-1"></i>Fetched from Schedule: <strong>${escapeHtml(scheduleReader)}</strong></span>`) : ""}</small>
                </div>
              </div>

              <!-- Paragraphs Container -->
              <div class="card bg-black bg-opacity-25 border-secondary border-opacity-25 p-3 mb-3">
                <div class="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h6 class="fw-bold text-white mb-0"><i class="bi bi-card-text me-2 text-warning"></i>${isPt ? "Parágrafos dos Anúncios" : "Announcement Paragraphs"}</h6>
                    <small class="text-secondary">${isPt ? "Cada parágrafo corresponde a um anúncio independente a ser lido no púlpito." : "Each paragraph corresponds to an independent announcement to be read from the pulpit."}</small>
                  </div>
                  <div class="d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-info" id="dopPasteBatchAnnBtn" title="${isPt ? "Importar texto completo" : "Import full text"}">
                      <i class="bi bi-clipboard me-1"></i>${isPt ? "Importar Texto" : "Import Text"}
                    </button>
                    <button type="button" class="btn btn-sm btn-ce-gold" id="dopAddParagraphBtn">
                      <i class="bi bi-plus-circle me-1"></i>${isPt ? "Adicionar Parágrafo" : "Add Paragraph"}
                    </button>
                  </div>
                </div>

                <div id="dopBatchPasteArea" class="mb-3 d-none p-3 rounded border border-info border-opacity-25" style="background: rgba(2, 132, 199, 0.08);">
                  <label class="small text-info fw-bold mb-1">${isPt ? "Cole aqui o rascunho completo dos anúncios (separe os parágrafos por linhas em branco):" : "Paste full announcement draft here (separate paragraphs with blank lines):"}</label>
                  <textarea class="form-control form-control-sm bg-dark text-white border-secondary mb-2" id="dopBatchPasteInput" rows="5" placeholder="${isPt ? "Parágrafo 1...\n\nParágrafo 2...\n\nParágrafo 3..." : "Paragraph 1...\n\nParagraph 2...\n\nParagraph 3..."}"></textarea>
                  <div class="d-flex justify-content-end gap-2">
                    <button type="button" class="btn btn-xs btn-secondary" id="dopCancelBatchPasteBtn">${isPt ? "Cancelar" : "Cancel"}</button>
                    <button type="button" class="btn btn-xs btn-primary" id="dopApplyBatchPasteBtn">${isPt ? "Aplicar Parágrafos" : "Apply Paragraphs"}</button>
                  </div>
                </div>

                <div id="dopParagraphsList" class="d-flex flex-column gap-3">
                  <!-- Rendered dynamically -->
                </div>
              </div>
            </form>
          </div>

          <div class="modal-footer border-secondary border-opacity-25">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">${isPt ? "Cancelar" : "Cancel"}</button>
            <button type="button" class="btn btn-ce-gold px-4 fw-bold" id="dopSaveAnnouncementBtn">
              <i class="bi bi-check2-circle me-1"></i>${isEdit ? (isPt ? "Guardar Alterações" : "Save Changes") : (isPt ? "Salvar Anúncios" : "Save Announcements")}
            </button>
          </div>
        </div>
      </div>
    `;

    // Service select change listener
    const svcSelect = modalEl.querySelector("#dopAnnServiceSelect");
    const customSvcInput = modalEl.querySelector("#dopAnnCustomService");

    function syncReaderWithSchedule(force = false) {
      const currentSvc = svcSelect.value === "__custom__" ? customSvcInput.value.trim() : svcSelect.value;
      const currentDate = modalEl.querySelector("#dopAnnDate")?.value;
      const currentChurch = modalEl.querySelector("#dopAnnChurch")?.value;
      const readerInput = modalEl.querySelector("#dopAnnReader");
      const hintEl = modalEl.querySelector("#dopReaderScheduleHint");
      if (!readerInput) return;

      const foundReader = findScheduleAnnouncementsReader(currentSvc, currentDate, currentChurch);
      if (foundReader) {
        if (force || !readerInput.value.trim() || readerInput.getAttribute("data-auto-synced") === "true" || !existing) {
          readerInput.value = foundReader;
          readerInput.setAttribute("data-auto-synced", "true");
          if (hintEl) {
            hintEl.innerHTML = `<span class="text-success"><i class="bi bi-check-circle me-1"></i>${isPt ? `Obtido da Escala: <strong>${escapeHtml(foundReader)}</strong>` : `Fetched from Schedule: <strong>${escapeHtml(foundReader)}</strong>`}</span>`;
          }
        }
      } else {
        if (hintEl) {
          if (force) {
            hintEl.innerHTML = `<span class="text-warning"><i class="bi bi-info-circle me-1"></i>${isPt ? "Nenhuma escala encontrada com leitor definido para este culto/data." : "No schedule found with reader defined for this service/date."}</span>`;
          } else {
            hintEl.textContent = "";
          }
        }
      }
    }

    svcSelect.addEventListener("change", function () {
      if (this.value === "__custom__") {
        customSvcInput.classList.remove("d-none");
        customSvcInput.focus();
      } else {
        customSvcInput.classList.add("d-none");
      }
      syncReaderWithSchedule(false);
    });

    customSvcInput.addEventListener("input", function () {
      syncReaderWithSchedule(false);
    });

    const dateInput = modalEl.querySelector("#dopAnnDate");
    if (dateInput) {
      dateInput.addEventListener("change", function () {
        syncReaderWithSchedule(false);
      });
    }

    const churchSelect = modalEl.querySelector("#dopAnnChurch");
    if (churchSelect) {
      churchSelect.addEventListener("change", function () {
        syncReaderWithSchedule(false);
      });
    }

    const fetchBtn = modalEl.querySelector("#dopFetchReaderFromScheduleBtn");
    if (fetchBtn) {
      fetchBtn.addEventListener("click", function () {
        syncReaderWithSchedule(true);
      });
    }

    const readerInput = modalEl.querySelector("#dopAnnReader");
    if (readerInput) {
      readerInput.addEventListener("input", function () {
        readerInput.setAttribute("data-auto-synced", "false");
      });
    }

    let currentParagraphs = [...initialParagraphs];

    function renderParagraphsList() {
      const container = modalEl.querySelector("#dopParagraphsList");
      if (!container) return;

      container.innerHTML = currentParagraphs.map((pText, idx) => `
        <div class="p-3 rounded border border-secondary border-opacity-25" style="background: rgba(15, 23, 42, 0.6);" data-p-idx="${idx}">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="fw-bold small text-warning"><i class="bi bi-chat-left-text me-1"></i>${isPt ? "Anúncio" : "Announcement"} #${idx + 1}</span>
            <button type="button" class="btn btn-xs btn-outline-danger btn-remove-para" data-idx="${idx}" title="${isPt ? "Remover parágrafo" : "Remove paragraph"}">
              <i class="bi bi-trash"></i>
            </button>
          </div>
          <textarea class="form-control form-control-sm bg-dark text-white border-secondary dop-para-textarea" rows="3" placeholder="${isPt ? "Introduza o conteúdo deste anúncio..." : "Enter announcement content..."}">${escapeHtml(pText)}</textarea>
        </div>
      `).join("");

      // Bind textarea inputs
      container.querySelectorAll(".dop-para-textarea").forEach((textarea) => {
        textarea.addEventListener("input", function () {
          const card = this.closest("[data-p-idx]");
          if (!card) return;
          const idx = parseInt(card.getAttribute("data-p-idx"), 10);
          currentParagraphs[idx] = this.value;
        });
      });

      // Bind remove buttons
      container.querySelectorAll(".btn-remove-para").forEach((btn) => {
        btn.addEventListener("click", function () {
          const idx = parseInt(this.getAttribute("data-idx"), 10);
          currentParagraphs.splice(idx, 1);
          renderParagraphsList();
        });
      });
    }

    renderParagraphsList();

    // Add single paragraph
    modalEl.querySelector("#dopAddParagraphBtn").addEventListener("click", function () {
      currentParagraphs.push("");
      renderParagraphsList();
      const lastTextarea = modalEl.querySelector("#dopParagraphsList .dop-para-textarea:last-child");
      if (lastTextarea) lastTextarea.focus();
    });

    // Batch paste toggle
    const batchArea = modalEl.querySelector("#dopBatchPasteArea");
    modalEl.querySelector("#dopPasteBatchAnnBtn").addEventListener("click", function () {
      batchArea.classList.toggle("d-none");
    });
    modalEl.querySelector("#dopCancelBatchPasteBtn").addEventListener("click", function () {
      batchArea.classList.add("d-none");
    });
    modalEl.querySelector("#dopApplyBatchPasteBtn").addEventListener("click", function () {
      const rawText = modalEl.querySelector("#dopBatchPasteInput").value;
      const chunks = rawText
        .split(/\n\s*\n/)
        .map((c) => c.trim())
        .filter(Boolean);
      if (chunks.length) {
        currentParagraphs = chunks;
        renderParagraphsList();
        batchArea.classList.add("d-none");
        modalEl.querySelector("#dopBatchPasteInput").value = "";
      }
    });

    // Save announcement
    modalEl.querySelector("#dopSaveAnnouncementBtn").addEventListener("click", function () {
      const form = modalEl.querySelector("#dopAnnouncementForm");
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      let svcVal = svcSelect.value;
      if (svcVal === "__custom__") {
        svcVal = customSvcInput.value.trim() || "Culto Especial";
      }

      const dateVal = modalEl.querySelector("#dopAnnDate").value;
      const churchSelect = modalEl.querySelector("#dopAnnChurch");
      const hiddenChurch = modalEl.querySelector("#dopAnnChurchHidden");

      const user = getActiveDopUser();
      const canViewOthers = canUserViewOtherDopChurches(user);
      const userChurchId = getEffectiveUserChurchId(user);
      const userChurchName = getEffectiveUserChurchName(user);

      if (isEdit && existing && !canViewOthers && !recordMatchesChurch(existing, userChurchId)) {
        alert(isPt ? "Não tem permissão para editar anúncios de outra congregação." : "You do not have permission to edit announcements for another church.");
        return;
      }

      let churchIdVal = (churchSelect && churchSelect.value) ? churchSelect.value : (hiddenChurch ? hiddenChurch.value : "");
      let churchNameVal = churchSelect?.selectedOptions?.[0]?.text || userChurchName || "E.C. Maputo Central";
      if (!canViewOthers && userChurchId) {
        churchIdVal = userChurchId;
        churchNameVal = userChurchName || churchNameVal;
      }
      const readerVal = modalEl.querySelector("#dopAnnReader").value.trim() || "Deacon Oliver Chaindepi";

      const validParagraphs = currentParagraphs.map((p) => p.trim()).filter(Boolean);
      if (!validParagraphs.length) {
        alert(isPt ? "Por favor adicione pelo menos um parágrafo de anúncio." : "Please add at least one announcement paragraph.");
        return;
      }

      const newRecord = {
        id: isEdit && isUuid(announcementId) ? announcementId : generateUuid(),
        service_name: svcVal,
        date: dateVal,
        church_id: churchIdVal,
        church_name: churchNameVal,
        announced_by: readerVal,
        paragraphs: validParagraphs,
        status: "Publicado",
        updated_at: new Date().toISOString(),
        created_at: existing?.created_at || new Date().toISOString()
      };

      const dop = getDopState();
      if (isEdit) {
        const idx = dop.announcements.findIndex((a) => String(a.id) === String(announcementId));
        if (idx >= 0) dop.announcements[idx] = newRecord;
        else dop.announcements.unshift(newRecord);
      } else {
        dop.announcements.unshift(newRecord);
      }

      syncDopToLocalStorage();

      // Persist directly to Supabase Database
      const sb = getSupabaseClient();
      if (sb && typeof sb.from === "function") {
        const dbPayload = {
          id: newRecord.id,
          church_id: newRecord.church_id,
          church_name: newRecord.church_name,
          service_name: newRecord.service_name,
          date: newRecord.date,
          announced_by: newRecord.announced_by,
          status: newRecord.status,
          paragraphs: newRecord.paragraphs,
          updated_at: newRecord.updated_at
        };
        sb.from("dop_announcements").upsert(dbPayload).then(({ error }) => {
          if (error) console.warn("[CE DOP] Database save error for announcement:", error);
          else console.info("[CE DOP] Announcement successfully persisted to Supabase:", newRecord.id);
        });
      }
      bootstrap.Modal.getInstance(modalEl)?.hide();

      if (churchIdVal && window.programsPageState) {
        if (canViewOthers && window.programsPageState.announcementsChurch !== "all" && window.programsPageState.announcementsChurch !== churchIdVal) {
          window.programsPageState.announcementsChurch = churchIdVal;
        }
      }

      if (typeof window.showToast === "function") {
        window.showToast(isEdit ? "Anúncios atualizados com sucesso!" : "Boletim de anúncios salvo com sucesso!");
      }
      renderDOP("announcements");
    });

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  // ============================================================================
  // PREVIEW MODAL FOR A4 PAPER
  // ============================================================================

  function previewDopAnnouncementsA4(announcementId) {
    const dop = getDopState();
    const item = (dop.announcements || []).find((a) => String(a.id) === String(announcementId));
    if (!item) return;

    let modalEl = document.getElementById("dopA4PreviewModal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "dopA4PreviewModal";
      modalEl.className = "modal fade";
      modalEl.tabIndex = -1;
      document.body.appendChild(modalEl);
    }

    const churchName = item.church_name || "Christ Embassy Moçambique";
    const serviceName = item.service_name || "Culto de Domingo";
    const dateFormatted = item.date
      ? new Date(item.date + "T00:00:00").toLocaleDateString(getLang() === "pt" ? "pt-MZ" : "en-US", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric"
        })
      : "";
    const paragraphs = Array.isArray(item.paragraphs) ? item.paragraphs : [];

    const isPt = getLang() === "pt";
    modalEl.innerHTML = `
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content" style="background: #1e293b; color: #f8fafc; border: 1px solid rgba(255,255,255,0.2);">
          <div class="modal-header border-secondary pb-3">
            <h5 class="modal-title fw-bold"><i class="bi bi-file-earmark-text me-2 text-warning"></i>${isPt ? "Pré-visualização de Anúncios" : "Pulpit Announcements Preview"}</h5>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm btn-ce-gold" onclick="window.printDopAnnouncementsA4('${item.id}');">
                <i class="bi bi-printer me-1"></i>${isPt ? "Imprimir" : "Print"}
              </button>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
          </div>
          <div class="modal-body p-4" style="background: #0b1120;">
            <!-- Simulated Paper -->
            <div style="background: #ffffff; color: #0f172a; padding: 48px; border-radius: 4px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); font-family: 'Segoe UI', Tahoma, sans-serif;">
              <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px;">
                <div style="font-size: 10.5pt; font-weight: 700; letter-spacing: 0.12em; color: #475569; text-transform: uppercase;">${escapeHtml(churchName)}</div>
                <div style="font-size: 24pt; font-weight: 900; letter-spacing: 0.08em; margin: 8px 0; color: #000000; text-align: center;">ANNOUNCEMENTS</div>
                <div style="font-size: 11pt; font-weight: 600; color: #334155;">
                  <strong>${escapeHtml(serviceName)}</strong> · ${escapeHtml(dateFormatted)}
                </div>
              </div>

              <div style="font-size: 12.5pt; line-height: 1.65; color: #0f172a;">
                ${paragraphs.map((p, i) => `
                  <div style="margin-bottom: 18px; display: flex; gap: 8px; text-align: justify;">
                    <strong style="min-width: 22px;">${i + 1}.</strong>
                    <span>${escapeHtml(p)}</span>
                  </div>
                `).join("")}
              </div>

              ${item.announced_by ? `
                <div style="margin-top: 30px; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 10pt; color: #334155;">
                  <strong>${isPt ? "Leitura dos Anúncios por:" : "Announced by:"}</strong> ${escapeHtml(item.announced_by)}
                </div>
              ` : ""}

              <div style="margin-top: 40px; padding-top: 12px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 8.5pt; color: #64748b;">
                <span>Christ Embassy Mozambique · Director of Programs (D.O.P.)</span>
                <span>${escapeHtml(serviceName)} · ${escapeHtml(item.date || "")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  // ============================================================================
  // MAIN VIEW CONTROLLER (renderDOP)
  // ============================================================================

  function renderDOP(targetTab = "schedules") {
    const dop = getDopState();
    const isPt = getLang() === "pt";
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const userChurchName = getEffectiveUserChurchName(user);
    const defaultChurchFilter = getDefaultDopChurchFilter(user);

    window.programsPageState = window.programsPageState || {};
    window.programsPageState.tab = targetTab;
    const activeTab = targetTab || "schedules";

    // Initialize church filters:
    // - Local church D.O.P. users (e.g. Choupal) are locked to their own church
    // - Maputo Central users default to Maputo Central, but can select other churches or "all"
    if (typeof window.programsPageState.schedulesChurch === "undefined" || !canViewOthers) {
      window.programsPageState.schedulesChurch = canViewOthers ? defaultChurchFilter : (userChurchId || "all");
    }
    if (typeof window.programsPageState.announcementsChurch === "undefined" || !canViewOthers) {
      window.programsPageState.announcementsChurch = canViewOthers ? defaultChurchFilter : (userChurchId || "all");
    }

    // Base scoping: local church D.O.P. users only ever see their own church's data
    const rawSchedules = dop.schedules || [];
    const rawAnnouncements = dop.announcements || [];
    const schedules = canViewOthers ? rawSchedules : (userChurchId ? rawSchedules.filter((s) => recordMatchesChurch(s, userChurchId)) : rawSchedules);
    const announcements = canViewOthers ? rawAnnouncements : (userChurchId ? rawAnnouncements.filter((a) => recordMatchesChurch(a, userChurchId)) : rawAnnouncements);
    const allPrograms = typeof window.scoped === "function" ? window.scoped(window.state?.programs || [], "programs") : (window.state?.programs || []);

    const contentHtml = `
      ${typeof window.outreachModuleTabs === "function" ? window.outreachModuleTabs("programs") : ""}

      <!-- Header & D.O.P. Sub-tabs Nav -->
      <header class="module-header d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <div class="d-flex align-items-center gap-2 mb-1">
            <span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-2 py-1">
              <i class="bi bi-calendar2-range me-1"></i>D.O.P. · Director of Programs
            </span>
            <span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1">
              <i class="bi bi-person-badge me-1"></i>${DEFAULT_DOP_HEAD}
            </span>
            ${canViewOthers ? `
              <span class="badge bg-info-subtle text-info border border-info-subtle px-2 py-1" title="${isPt ? "Privilégio de supervisão nacional: Acesso multi-igrejas" : "National supervision privilege: Multi-church access"}">
                <i class="bi bi-building-check me-1"></i>${isPt ? "Supervisão Geral" : "General Supervision"}
              </span>
            ` : `
              <span class="badge bg-success-subtle text-success border border-success-subtle px-2 py-1" title="${isPt ? "Restrito à congregação local" : "Restricted to local church"}">
                <i class="bi bi-geo-alt-fill me-1"></i>${escapeHtml(userChurchName || (isPt ? "Igreja Local" : "Local Church"))}
              </span>
            `}
          </div>
          <h2 class="module-title mb-1 fw-bold">
            <i class="bi bi-calendar-event me-2 text-warning"></i>${getLang() === "pt" ? "D.O.P. — Direcção de Programas" : "D.O.P. — Director of Programs"}
          </h2>
          <p class="module-subtitle muted mb-0">
            ${getLang() === "pt" ? "Gestão de Escalas de Culto, Anúncios de Púlpito, Conferências e Eventos Oficiais." : "Management of Service Schedules, Pulpit Announcements, Conferences and Official Events."}
          </p>
        </div>

        <div class="d-flex align-items-center gap-2">
          ${activeTab === "schedules" ? `
            <button type="button" class="btn btn-ce-gold fw-bold shadow-sm" onclick="window.openDopScheduleModal();">
              <i class="bi bi-calendar-plus me-1"></i>${getLang() === "pt" ? "+ Criar Escala de Culto" : "+ New Service Schedule"}
            </button>
          ` : activeTab === "announcements" ? `
            <button type="button" class="btn btn-ce-gold fw-bold shadow-sm" onclick="window.openDopAnnouncementModal();">
              <i class="bi bi-megaphone-fill me-1"></i>${getLang() === "pt" ? "+ Novos Anúncios de Culto" : "+ New Announcements"}
            </button>
          ` : activeTab === "events" || activeTab === "programs" ? `
            <button type="button" class="btn btn-ce-gold fw-bold shadow-sm" onclick="window.openForm && window.openForm('program');">
              <i class="bi bi-plus-circle me-1"></i>${getLang() === "pt" ? "+ Novo Programa / Evento" : "+ New Program / Event"}
            </button>
          ` : ""}
        </div>
      </header>

      <!-- Sub-tabs bar -->
      <nav class="module-tabs-nav mb-4">
        <div class="d-flex flex-wrap gap-2 border-bottom border-secondary border-opacity-25 pb-2">
          <button type="button" class="action-pill-btn ${activeTab === "schedules" ? "active" : ""}" onclick="window.renderDOP('schedules');">
            <i class="bi bi-clipboard2-check me-1"></i>${getLang() === "pt" ? "Escalas de Culto (D.O.P.)" : "Service Schedules (D.O.P.)"}
            <span class="badge bg-secondary ms-1">${schedules.length}</span>
          </button>
          <button type="button" class="action-pill-btn ${activeTab === "announcements" ? "active" : ""}" onclick="window.renderDOP('announcements');">
            <i class="bi bi-megaphone me-1"></i>${getLang() === "pt" ? "Anúncios de Culto" : "Announcements"}
            <span class="badge bg-secondary ms-1">${announcements.length}</span>
          </button>
          <button type="button" class="action-pill-btn ${activeTab === "events" || activeTab === "programs" ? "active" : ""}" onclick="window.renderDOP('events');">
            <i class="bi bi-calendar-event me-1"></i>${getLang() === "pt" ? "Conferências & Programas" : "Conferences & Programs"}
            <span class="badge bg-secondary ms-1">${allPrograms.length}</span>
          </button>
          <button type="button" class="action-pill-btn ${activeTab === "overview" ? "active" : ""}" onclick="window.renderDOP('overview');">
            <i class="bi bi-grid me-1"></i>${getLang() === "pt" ? "Visão Geral" : "Overview"}
          </button>
        </div>
      </nav>

      <!-- Active Tab Content -->
      <div class="dop-tab-content">
        ${activeTab === "schedules" ? renderSchedulesTabHtml(schedules) :
          activeTab === "announcements" ? renderAnnouncementsTabHtml(announcements) :
          activeTab === "overview" ? renderOverviewTabHtml(schedules, announcements, allPrograms) :
          renderEventsTabHtml(allPrograms)}
      </div>
    `;

    if (typeof window.setPageContent === "function") {
      window.setPageContent(contentHtml);
    } else {
      const container = document.getElementById("pageContent") || document.getElementById("appContent");
      if (container) container.innerHTML = contentHtml;
    }

    try {
      const correspondingRoute = activeTab === "announcements" ? "dopAnnouncements" : activeTab === "events" ? "dopEvents" : activeTab === "overview" ? "programs" : "dopSchedules";
      if (window.location && window.location.hash !== "#" + correspondingRoute && typeof history !== "undefined" && history.replaceState) {
        history.replaceState(null, "", "#" + correspondingRoute);
      }
      if (typeof window.activeRoute !== "undefined") {
        window.activeRoute = correspondingRoute;
      }
      document.querySelectorAll(".nav-outreach-item").forEach((el) => {
        const route = el.getAttribute("data-route");
        const isActive = route === correspondingRoute || (route === "dopSchedules" && activeTab === "schedules") || (route === "dopAnnouncements" && activeTab === "announcements") || (route === "dopEvents" && activeTab === "events");
        el.classList.toggle("active", Boolean(isActive));
      });
      const pageTitle = document.getElementById("pageTitle");
      if (pageTitle && typeof window.L === "function") {
        pageTitle.textContent = window.L(correspondingRoute) || correspondingRoute;
      }
    } catch (_) {}
  }

  // ============================================================================
  // TAB HTML RENDERERS
  // ============================================================================

  function renderSchedulesTabHtml(schedules) {
    const isPt = getLang() === "pt";
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const userChurchName = getEffectiveUserChurchName(user);

    window.programsPageState = window.programsPageState || {};
    const search = (window.programsPageState.schedulesSearch || "").toLowerCase().trim();
    const statusFilter = window.programsPageState.schedulesStatus || "all";
    const churchFilter = canViewOthers ? (window.programsPageState.schedulesChurch || getDefaultDopChurchFilter(user)) : (userChurchId || "all");

    const filteredSchedules = (schedules || []).filter((sch) => {
      if (statusFilter !== "all" && sch.status !== statusFilter) return false;
      if (churchFilter !== "all" && !recordMatchesChurch(sch, churchFilter)) return false;
      if (search) {
        const matchService = (sch.service_name || "").toLowerCase().includes(search);
        const matchTheme = (sch.theme || "").toLowerCase().includes(search);
        const matchChurch = (sch.church_name || "").toLowerCase().includes(search);
        const matchHead = (sch.dop_head_name || "").toLowerCase().includes(search);
        const matchNotes = (sch.notes || "").toLowerCase().includes(search);
        const matchSegments = (sch.segments || []).some((seg) => {
          const matchTitle = (seg.title || "").toLowerCase().includes(search);
          const matchPerson = (seg.person || "").toLowerCase().includes(search);
          const matchHost = (seg.talkshow_host || "").toLowerCase().includes(search);
          const matchSpeakers = (seg.talkshow_speakers || []).some((spk) =>
            (spk.name || "").toLowerCase().includes(search) || (spk.topic || "").toLowerCase().includes(search)
          );
          return matchTitle || matchPerson || matchHost || matchSpeakers;
        });
        return matchService || matchTheme || matchChurch || matchHead || matchNotes || matchSegments;
      }
      return true;
    });

    const churches = (typeof window.state !== "undefined" && Array.isArray(window.state.churches)) ? window.state.churches : [];

    const toolbarHtml = `
      <div class="panel glass-panel p-3 mb-4" style="border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px;">
        <div class="row g-2 align-items-center">
          <div class="col-12 col-md-5">
            <div class="input-group">
              <span class="input-group-text bg-dark border-secondary text-secondary"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control bg-dark text-white border-secondary" placeholder="${isPt ? "Pesquisar por culto, tema, ministrante, orador..." : "Search by service, theme, minister, speaker..."}" value="${escapeHtml(window.programsPageState.schedulesSearch || "")}" oninput="window.handleDopSchedulesSearch(this.value)">
              ${window.programsPageState.schedulesSearch ? `<button class="btn btn-outline-secondary" type="button" onclick="window.handleDopSchedulesSearch('')"><i class="bi bi-x"></i></button>` : ""}
            </div>
          </div>
          <div class="col-6 col-md-3">
            <select class="form-select bg-dark text-white border-secondary" onchange="window.handleDopSchedulesStatusFilter(this.value)">
              <option value="all" ${statusFilter === "all" ? "selected" : ""}>${isPt ? "Todos os Estados" : "All Statuses"}</option>
              <option value="Publicada" ${statusFilter === "Publicada" ? "selected" : ""}>${isPt ? "Publicada" : "Published"}</option>
              <option value="Rascunho" ${statusFilter === "Rascunho" ? "selected" : ""}>${isPt ? "Rascunho" : "Draft"}</option>
              <option value="Concluída" ${statusFilter === "Concluída" ? "selected" : ""}>${isPt ? "Concluída" : "Completed"}</option>
            </select>
          </div>
          <div class="col-6 col-md-2">
            ${canViewOthers ? `
              <select class="form-select bg-dark text-white border-secondary" onchange="window.handleDopSchedulesChurchFilter(this.value)">
                <option value="all" ${churchFilter === "all" ? "selected" : ""}>${isPt ? "Todas Igrejas" : "All Churches"}</option>
                ${churches.map((c) => {
                  const isCentral = isMaputoCentralChurch(c.id, c.name || c.nome);
                  const isSelected = churchFilter === String(c.id) || (churchFilter === MAPUTO_CENTRAL_CHURCH_IDS[0] && isCentral);
                  return `<option value="${escapeHtml(c.id)}" ${isSelected ? "selected" : ""}>${escapeHtml(c.name || c.nome)}</option>`;
                }).join("")}
              </select>
            ` : `
              <select class="form-select bg-dark text-white border-secondary" disabled title="${isPt ? "Restrito à congregação local" : "Restricted to local church"}">
                <option value="${escapeHtml(userChurchId)}" selected>${escapeHtml(userChurchName || (isPt ? "Igreja Local" : "Local Church"))}</option>
              </select>
            `}
          </div>
          <div class="col-12 col-md-2 d-flex justify-content-md-end gap-2">
            <button type="button" class="btn btn-outline-light w-100" onclick="window.exportDopSchedulesCsv();" title="${isPt ? "Exportar Escalas para CSV/Excel" : "Export Schedules to CSV/Excel"}">
              <i class="bi bi-file-earmark-spreadsheet me-1 text-success"></i>${isPt ? "Exportar" : "Export"}
            </button>
          </div>
        </div>
        <div class="d-flex justify-content-between align-items-center mt-2 pt-2 border-top border-secondary border-opacity-10 small text-secondary">
          <span>${isPt ? `A mostrar <strong>${filteredSchedules.length}</strong> de <strong>${schedules.length}</strong> escalas` : `Showing <strong>${filteredSchedules.length}</strong> of <strong>${schedules.length}</strong> schedules`}</span>
          <span><i class="bi bi-info-circle me-1"></i>${isPt ? "Supervisão da Ordem de Culto: Sister Janet Marquel" : "Order of Service Supervision: Sister Janet Marquel"}</span>
        </div>
      </div>
    `;

    if (!schedules.length) {
      return `
        <div class="panel glass-panel text-center py-5">
          <i class="bi bi-calendar-x fs-1 text-secondary mb-3 d-block"></i>
          <h4 class="fw-bold">${isPt ? "Nenhuma Escala de Culto Registada" : "No Service Schedules Recorded"}</h4>
          <p class="muted mb-4">${isPt ? "Crie a primeira escala para o culto com a ordem de serviço do D.O.P." : "Create the first service schedule with the D.O.P. order of service."}</p>
          <button type="button" class="btn btn-ce-gold" onclick="window.openDopScheduleModal();">
            <i class="bi bi-plus-circle me-1"></i>${isPt ? "Criar Primeira Escala" : "Create First Schedule"}
          </button>
        </div>
      `;
    }

    if (!filteredSchedules.length) {
      return `
        ${toolbarHtml}
        <div class="panel glass-panel text-center py-5">
          <i class="bi bi-funnel fs-1 text-secondary mb-3 d-block"></i>
          <h5 class="fw-bold text-white mb-2">${isPt ? "Nenhuma escala encontrada com os filtros actuais" : "No schedules found with current filters"}</h5>
          <p class="text-secondary small mb-3">${isPt ? "Tente alterar os termos de pesquisa ou o estado selecionado." : "Try changing search terms or selected status."}</p>
          <button type="button" class="btn btn-sm btn-outline-warning" onclick="window.handleDopSchedulesResetFilters();">
            <i class="bi bi-arrow-counterclockwise me-1"></i>${isPt ? "Limpar Filtros" : "Reset Filters"}
          </button>
        </div>
      `;
    }

    return `
      ${toolbarHtml}
      <div class="row g-4">
        ${filteredSchedules.map((sch) => {
          const segments = Array.isArray(sch.segments) ? sch.segments : [];
          const talkshowSeg = segments.find((s) => s.is_talkshow);
          const talkshowSpeakers = Array.isArray(talkshowSeg?.talkshow_speakers) ? talkshowSeg.talkshow_speakers : [];

          return `
            <div class="col-12 col-xl-6">
              <article class="panel glass-panel h-100 d-flex flex-column p-4" style="border: 1px solid rgba(212, 175, 55, 0.25); border-radius: 12px;">
                <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                  <div>
                    <span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-2 py-1 mb-2 fw-bold">
                      <i class="bi bi-broadcast me-1"></i>${escapeHtml(sch.service_name || "Culto de Domingo")}
                    </span>
                    <h4 class="panel-title fs-5 fw-bold mb-1" style="color: var(--text-strong, #ffffff);">${escapeHtml(sch.theme || sch.service_name || (isPt ? "Escala de Culto" : "Service Schedule"))}</h4>
                    <div class="small text-secondary">
                      <i class="bi bi-geo-alt-fill me-1 text-info"></i>${escapeHtml(sch.church_name || (isPt ? "Igreja Central" : "Central Church"))} ·
                      <i class="bi bi-calendar3 ms-1 me-1 text-warning"></i>${escapeHtml(sch.date || "")} ${sch.start_time ? `${isPt ? "às" : "at"} ${escapeHtml(sch.start_time)}` : ""}
                    </div>
                  </div>
                  <div class="d-flex flex-column align-items-end gap-2">
                    <span class="badge bg-success-subtle text-success border border-success-subtle px-2 py-1">${escapeHtml(sch.status || (isPt ? "Publicada" : "Published"))}</span>
                    <div class="btn-group btn-group-sm" role="group">
                      <button type="button" class="btn btn-sm btn-outline-warning" onclick="window.printDopScheduleA4('${sch.id}');" title="${isPt ? "Imprimir Escala" : "Print Schedule"}">
                        <i class="bi bi-printer me-1"></i>${isPt ? "Imprimir" : "Print"}
                      </button>
                      <button type="button" class="btn btn-sm btn-outline-success" onclick="window.shareDopScheduleWhatsApp('${sch.id}');" title="${isPt ? "Enviar para WhatsApp" : "Share on WhatsApp"}">
                        <i class="bi bi-whatsapp me-1"></i>WhatsApp
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Segments preview timeline -->
                <div class="mb-4 flex-grow-1">
                  <div class="small fw-bold text-secondary text-uppercase mb-2" style="font-size: 0.72rem; letter-spacing: 0.05em;">
                    ${isPt ? `Ordem de Culto (${segments.length} Segmentos):` : `Order of Service (${segments.length} Segments):`}
                  </div>
                  <div class="d-flex flex-column gap-2">
                    ${segments.map((seg, idx) => `
                      <div class="p-2 rounded d-flex align-items-start gap-2" style="background: rgba(15, 23, 42, 0.45); border: 1px solid rgba(255,255,255,0.06);">
                        <span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle rounded-pill" style="min-width: 24px;">${idx + 1}</span>
                        <div class="flex-grow-1 overflow-hidden">
                          <div class="d-flex justify-content-between align-items-center">
                            <strong class="text-truncate" style="font-size: 0.88rem; color: var(--text-strong, #ffffff);">${escapeHtml(seg.title)}</strong>
                            <span class="badge bg-info-subtle text-info border border-info-subtle ms-1" style="font-size: 0.72rem;">${escapeHtml(seg.person || seg.talkshow_host || "-")}</span>
                          </div>

                          ${seg.is_talkshow ? `
                            <div class="p-2 rounded mt-2" style="background: rgba(2, 132, 199, 0.08); border: 1px dashed rgba(56, 189, 248, 0.3); font-size: 0.8rem;">
                              <div class="text-info fw-bold"><i class="bi bi-mic me-1"></i>Host: ${escapeHtml(seg.talkshow_host || "Janet Marquel")}</div>
                              ${seg.talkshow_theme ? `<div class="text-secondary small">${isPt ? "Tema:" : "Theme:"} ${escapeHtml(seg.talkshow_theme)}</div>` : ""}
                              ${talkshowSpeakers.length ? `
                                <div class="d-flex flex-wrap gap-1 mt-1">
                                  ${talkshowSpeakers.map((spk) => `<span class="badge bg-dark border border-secondary" style="font-size: 0.72rem;"><i class="bi bi-person me-1"></i>${escapeHtml(spk.name)} (${escapeHtml(spk.topic)})</span>`).join("")}
                                </div>
                              ` : ""}
                            </div>
                          ` : ""}
                        </div>
                      </div>
                    `).join("")}
                  </div>
                </div>

                <!-- Footer actions -->
                <div class="pt-3 border-top border-secondary border-opacity-25 d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div class="small text-secondary">
                    <i class="bi bi-person-check me-1"></i>${isPt ? "Supervisão:" : "Supervision:"} <strong>${escapeHtml(sch.dop_head_name || DEFAULT_DOP_HEAD)}</strong>
                  </div>
                  <div class="d-flex flex-wrap gap-1">
                    <button type="button" class="btn btn-sm btn-outline-warning" onclick="window.printDopScheduleA4('${sch.id}');" title="${isPt ? "Imprimir Escala" : "Print Schedule"}">
                      <i class="bi bi-printer me-1"></i>${isPt ? "Imprimir" : "Print"}
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-success" onclick="window.shareDopScheduleWhatsApp('${sch.id}');" title="${isPt ? "Enviar para WhatsApp" : "Share on WhatsApp"}">
                      <i class="bi bi-whatsapp me-1"></i>WhatsApp
                    </button>
                    <button type="button" class="action-btn" onclick="window.openDopScheduleModal('${sch.id}');">
                      <i class="bi bi-pencil me-1"></i>${isPt ? "Editar" : "Edit"}
                    </button>
                    <button type="button" class="action-btn action-btn--danger text-danger border-danger-subtle" onclick="window.deleteDopSchedule('${sch.id}');" title="${isPt ? "Eliminar" : "Delete"}">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
              </article>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderAnnouncementsTabHtml(announcements) {
    const isPt = getLang() === "pt";
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const userChurchName = getEffectiveUserChurchName(user);

    window.programsPageState = window.programsPageState || {};
    const search = (window.programsPageState.announcementsSearch || "").toLowerCase().trim();
    const statusFilter = window.programsPageState.announcementsStatus || "all";
    const churchFilter = canViewOthers ? (window.programsPageState.announcementsChurch || getDefaultDopChurchFilter(user)) : (userChurchId || "all");

    const filteredAnnouncements = (announcements || []).filter((ann) => {
      if (statusFilter !== "all" && ann.status !== statusFilter) return false;
      if (churchFilter !== "all" && !recordMatchesChurch(ann, churchFilter)) return false;
      if (search) {
        const matchService = (ann.service_name || "").toLowerCase().includes(search);
        const matchChurch = (ann.church_name || "").toLowerCase().includes(search);
        const matchReader = (ann.announced_by || "").toLowerCase().includes(search);
        const matchDate = (ann.date || "").toLowerCase().includes(search);
        const matchParagraphs = (ann.paragraphs || []).some((p) => p.toLowerCase().includes(search));
        return matchService || matchChurch || matchReader || matchDate || matchParagraphs;
      }
      return true;
    });

    const churches = (typeof window.state !== "undefined" && Array.isArray(window.state.churches)) ? window.state.churches : [];

    const toolbarHtml = `
      <div class="panel glass-panel p-3 mb-4" style="border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px;">
        <div class="row g-2 align-items-center">
          <div class="col-12 col-md-5">
            <div class="input-group">
              <span class="input-group-text bg-dark border-secondary text-secondary"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control bg-dark text-white border-secondary" placeholder="${isPt ? "Pesquisar texto nos anúncios, leitor, culto..." : "Search announcement text, reader, service..."}" value="${escapeHtml(window.programsPageState.announcementsSearch || "")}" oninput="window.handleDopAnnouncementsSearch(this.value)">
              ${window.programsPageState.announcementsSearch ? `<button class="btn btn-outline-secondary" type="button" onclick="window.handleDopAnnouncementsSearch('')"><i class="bi bi-x"></i></button>` : ""}
            </div>
          </div>
          <div class="col-6 col-md-3">
            <select class="form-select bg-dark text-white border-secondary" onchange="window.handleDopAnnouncementsStatusFilter(this.value)">
              <option value="all" ${statusFilter === "all" ? "selected" : ""}>${isPt ? "Todos os Estados" : "All Statuses"}</option>
              <option value="Publicado" ${statusFilter === "Publicado" ? "selected" : ""}>${isPt ? "Publicado" : "Published"}</option>
              <option value="Rascunho" ${statusFilter === "Rascunho" ? "selected" : ""}>${isPt ? "Rascunho" : "Draft"}</option>
              <option value="Arquivado" ${statusFilter === "Arquivado" ? "selected" : ""}>${isPt ? "Arquivado" : "Archived"}</option>
            </select>
          </div>
          <div class="col-6 col-md-2">
            ${canViewOthers ? `
              <select class="form-select bg-dark text-white border-secondary" onchange="window.handleDopAnnouncementsChurchFilter(this.value)">
                <option value="all" ${churchFilter === "all" ? "selected" : ""}>${isPt ? "Todas Igrejas" : "All Churches"}</option>
                ${churches.map((c) => {
                  const isCentral = isMaputoCentralChurch(c.id, c.name || c.nome);
                  const isSelected = churchFilter === String(c.id) || (churchFilter === MAPUTO_CENTRAL_CHURCH_IDS[0] && isCentral);
                  return `<option value="${escapeHtml(c.id)}" ${isSelected ? "selected" : ""}>${escapeHtml(c.name || c.nome)}</option>`;
                }).join("")}
              </select>
            ` : `
              <select class="form-select bg-dark text-white border-secondary" disabled title="${isPt ? "Restrito à congregação local" : "Restricted to local church"}">
                <option value="${escapeHtml(userChurchId)}" selected>${escapeHtml(userChurchName || (isPt ? "Igreja Local" : "Local Church"))}</option>
              </select>
            `}
          </div>
          <div class="col-12 col-md-2 d-flex justify-content-md-end gap-2">
            <button type="button" class="btn btn-outline-light w-100" onclick="window.exportDopAnnouncementsCsv();" title="${isPt ? "Exportar Boletins para CSV/Excel" : "Export Announcements to CSV/Excel"}">
              <i class="bi bi-file-earmark-spreadsheet me-1 text-success"></i>${isPt ? "Exportar" : "Export"}
            </button>
          </div>
        </div>
        <div class="d-flex justify-content-between align-items-center mt-2 pt-2 border-top border-secondary border-opacity-10 small text-secondary">
          <span>${isPt ? `A mostrar <strong>${filteredAnnouncements.length}</strong> de <strong>${announcements.length}</strong> boletins` : `Showing <strong>${filteredAnnouncements.length}</strong> of <strong>${announcements.length}</strong> bulletins`}</span>
          <span><i class="bi bi-printer me-1"></i>${isPt ? "Impressão: Título centralizado ANNOUNCEMENTS em negrito" : "Print: Centered bold ANNOUNCEMENTS header"}</span>
        </div>
      </div>
    `;

    if (!announcements.length) {
      return `
        <div class="panel glass-panel text-center py-5">
          <i class="bi bi-megaphone fs-1 text-secondary mb-3 d-block"></i>
          <h4 class="fw-bold">${isPt ? "Nenhum Boletim de Anúncios Registado" : "No Announcements Recorded"}</h4>
          <p class="muted mb-4">${isPt ? "Crie o primeiro conjunto de anúncios para o culto prontos a imprimir ou partilhar." : "Create the first set of service announcements ready to print or share."}</p>
          <button type="button" class="btn btn-ce-gold" onclick="window.openDopAnnouncementModal();">
            <i class="bi bi-plus-circle me-1"></i>${isPt ? "Criar Novos Anúncios" : "Create New Announcements"}
          </button>
        </div>
      `;
    }

    if (!filteredAnnouncements.length) {
      return `
        ${toolbarHtml}
        <div class="panel glass-panel text-center py-5">
          <i class="bi bi-funnel fs-1 text-secondary mb-3 d-block"></i>
          <h5 class="fw-bold text-white mb-2">${isPt ? "Nenhum boletim encontrado com os filtros actuais" : "No bulletins found with current filters"}</h5>
          <p class="text-secondary small mb-3">${isPt ? "Tente alterar os termos de pesquisa ou o estado selecionado." : "Try changing search terms or selected status."}</p>
          <button type="button" class="btn btn-sm btn-outline-warning" onclick="window.handleDopAnnouncementsResetFilters();">
            <i class="bi bi-arrow-counterclockwise me-1"></i>${isPt ? "Limpar Filtros" : "Reset Filters"}
          </button>
        </div>
      `;
    }

    return `
      ${toolbarHtml}
      <div class="row g-4">
        ${filteredAnnouncements.map((ann) => {
          const paragraphs = Array.isArray(ann.paragraphs) ? ann.paragraphs : [];
          return `
            <div class="col-12 col-xl-6">
              <article class="panel glass-panel h-100 d-flex flex-column p-4" style="border: 1px solid rgba(212, 175, 55, 0.25); border-radius: 12px;">
                <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                  <div>
                    <span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-2 py-1 mb-2 fw-bold">
                      <i class="bi bi-megaphone-fill me-1"></i>${escapeHtml(ann.service_name || (isPt ? "Culto de Domingo" : "Sunday Service"))}
                    </span>
                    <h4 class="panel-title fs-5 fw-bold mb-1" style="color: var(--text-strong, #ffffff);">
                      ANNOUNCEMENTS · ${escapeHtml(ann.date || "")}
                    </h4>
                    <div class="small text-secondary">
                      <i class="bi bi-geo-alt-fill me-1 text-info"></i>${escapeHtml(ann.church_name || (isPt ? "Igreja Central" : "Central Church"))} ·
                      <i class="bi bi-person me-1 text-warning"></i>${isPt ? "Lido por:" : "Read by:"} <strong>${escapeHtml(ann.announced_by || "Deacon Oliver Chaindepi")}</strong>
                    </div>
                  </div>
                  <div>
                    <span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1">
                      ${paragraphs.length} ${paragraphs.length === 1 ? (isPt ? "Anúncio" : "Announcement") : (isPt ? "Anúncios" : "Announcements")}
                    </span>
                  </div>
                </div>

                <!-- Paragraphs Preview -->
                <div class="p-3 rounded mb-3 flex-grow-1" style="background: rgba(15, 23, 42, 0.55); border: 1px solid rgba(255,255,255,0.06); max-height: 280px; overflow-y: auto;">
                  <div class="d-flex flex-column gap-2">
                    ${paragraphs.map((p, idx) => `
                      <div class="d-flex gap-2 small" style="line-height: 1.5; color: var(--text-main, #e2e8f0);">
                        <strong class="text-warning" style="min-width: 18px;">${idx + 1}.</strong>
                        <span>${escapeHtml(p)}</span>
                      </div>
                    `).join("")}
                  </div>
                </div>

                <!-- Actions Bar -->
                <div class="pt-3 border-top border-secondary border-opacity-25 d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <span class="small text-secondary"><i class="bi bi-printer me-1"></i>${isPt ? "Formato pronto para leitura no púlpito" : "Format ready for pulpit reading"}</span>
                  <div class="d-flex flex-wrap gap-1">
                    <button type="button" class="btn btn-sm btn-ce-gold fw-bold" onclick="window.printDopAnnouncementsA4('${ann.id}');" title="${isPt ? "Imprimir anúncios para leitura no púlpito" : "Print announcements for pulpit reading"}">
                      <i class="bi bi-printer me-1"></i>${isPt ? "Imprimir" : "Print"}
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-info" onclick="window.previewDopAnnouncementsA4('${ann.id}');" title="${isPt ? "Pré-visualizar boletim" : "Preview bulletin"}">
                      <i class="bi bi-eye me-1"></i>${isPt ? "Pré-visualizar" : "Preview"}
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-success" onclick="window.shareDopAnnouncementWhatsApp('${ann.id}');" title="${isPt ? "Partilhar no WhatsApp" : "Share on WhatsApp"}">
                      <i class="bi bi-whatsapp"></i>
                    </button>
                    <button type="button" class="action-btn" onclick="window.openDopAnnouncementModal('${ann.id}');" title="${isPt ? "Editar" : "Edit"}">
                      <i class="bi bi-pencil"></i>
                    </button>
                    <button type="button" class="action-btn action-btn--danger text-danger border-danger-subtle" onclick="window.deleteDopAnnouncement('${ann.id}');" title="${isPt ? "Eliminar" : "Delete"}">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
              </article>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderEventsTabHtml(allPrograms) {
    const isPt = getLang() === "pt";
    const selectedStatusGroup = window.programsPageState?.filter?.statusGroup || "";
    const matchesProgramStatusGroup = (program) => {
      const status = String(program.status || program.estado || "").toLowerCase();
      const category = String(program.category || "").toLowerCase();
      if (selectedStatusGroup === "active") return /scheduled|agendado|in progress|em curso/.test(status);
      if (selectedStatusGroup === "planning") return /planning|planeamento|report pending|pendente/.test(status);
      if (selectedStatusGroup === "global") return /national|nacional|global/.test(category);
      if (selectedStatusGroup === "completed") return /completed|conclu[ií]do|approved|aprovado/.test(status);
      return true;
    };
    const visiblePrograms = allPrograms.filter(matchesProgramStatusGroup);

    const scheduledCount = allPrograms.filter((p) => ["Scheduled", "Agendado", "Em Curso", "In Progress"].includes(p.status)).length;
    const planningCount = allPrograms.filter((p) => ["Planning", "Planeamento", "Report Pending", "Pendente"].includes(p.status)).length;
    const globalCount = allPrograms.filter((p) => ["National", "Global Event", "Global", "Nacional"].includes(p.category)).length;
    const completedCount = allPrograms.filter((p) => ["Completed", "Concluído", "Approved", "Aprovado"].includes(p.status)).length;

    const metricsHtml = typeof window.metric === "function" ? `
      <div class="row g-3 mb-4">
        ${window.metric("bi-calendar-check", window.L ? window.L("activePrograms") : "Programas Activos", scheduledCount, (window.L ? window.L("scheduled") : "Agendados") || "Agendados", { isClickable: true, module: "programs", route: "dopEvents", scrollTo: "panel-programs", filterPayload: { statusGroup: "active" } })}
        ${window.metric("bi-clock-history", window.L ? window.L("inPlanning") : "Em Planeamento", planningCount, (window.L ? window.L("inReview") : "Planeamento") || "Planeamento", { isClickable: true, module: "programs", route: "dopEvents", scrollTo: "panel-programs", filterPayload: { statusGroup: "planning" } })}
        ${window.metric("bi-globe", window.L ? window.L("nationalGlobalEvents") : "Conferências & Eventos Globais", globalCount, "Global / Nacional", { isClickable: true, module: "programs", route: "dopEvents", scrollTo: "panel-programs", filterPayload: { statusGroup: "global" } })}
        ${window.metric("bi-check2-all", window.L ? window.L("completedPrograms") : "Programas Concluídos", completedCount, (window.L ? window.L("completed") : "Concluídos") || "Concluídos", { isClickable: true, module: "programs", route: "dopEvents", scrollTo: "panel-programs", filterPayload: { statusGroup: "completed" } })}
      </div>
    ` : "";

    return `
      ${metricsHtml}
      <div class="row g-4">
        <div class="col-12">
          <article id="panel-programs" class="panel glass-panel">
            <div class="panel-head d-flex justify-content-between align-items-center mb-3">
              <h3 class="panel-title mb-0"><i class="bi bi-calendar-event me-2 text-warning"></i>${window.L ? window.L("programs") : (isPt ? "Conferências & Programas" : "Conferences & Programs")}</h3>
              <span class="badge bg-ce-blue">${visiblePrograms.length} ${visiblePrograms.length === 1 ? (isPt ? "programa" : "program") : (isPt ? "programas" : "programs")}</span>
            </div>
            ${typeof window.dataTable === "function" ? window.dataTable(
              [window.L ? window.L("name") : "Nome", window.L ? window.L("church") : "Igreja", window.L ? window.L("category") : "Categoria", window.L ? window.L("ownerOrCoordinator") : "Responsável", window.L ? window.L("programType") : "Tipo", window.L ? window.L("startDate") : "Data", window.L ? window.L("status") : "Estado", window.L ? window.L("actions") : "Ações"],
              visiblePrograms.map((r) => [
                r.name || "-",
                typeof window.churchName === "function" ? window.churchName(r.church_id) : (r.church_id || "-"),
                r.category || "-",
                r.owner || r.coordenador || DEFAULT_DOP_HEAD,
                r.program_type || r.tipo || (isPt ? "Conferência / Evento" : "Conference / Event"),
                r.start_date || r.data || "-",
                typeof window.badge === "function" ? window.badge(r.status || "Scheduled") : (r.status || "Scheduled"),
                typeof window.actionButtons === "function" ? window.actionButtons([["view", "program", r.id, isPt ? "Ver" : "View"], ["edit", "program", r.id, isPt ? "Editar" : "Edit"], ["delete", "program", r.id, isPt ? "Eliminar" : "Delete"]]) : ""
              ])
            ) : `<div class="p-3 text-secondary">Carregando tabela...</div>`}
          </article>
        </div>
      </div>
    `;
  }

  function renderOverviewTabHtml(schedules, announcements, allPrograms) {
    const isPt = getLang() === "pt";
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const userChurchName = getEffectiveUserChurchName(user);
    const churchFilter = canViewOthers ? (window.programsPageState?.schedulesChurch || getDefaultDopChurchFilter(user)) : userChurchId;

    const scopedSchedules = (churchFilter && churchFilter !== "all")
      ? (schedules || []).filter((s) => recordMatchesChurch(s, churchFilter))
      : (schedules || []);
    const scopedAnnouncements = (churchFilter && churchFilter !== "all")
      ? (announcements || []).filter((a) => recordMatchesChurch(a, churchFilter))
      : (announcements || []);

    const nextSchedule = scopedSchedules[0];
    const latestAnnouncement = scopedAnnouncements[0];

    const schedulesLabel = (churchFilter && churchFilter !== "all")
      ? (isPt ? `Escalas (${escapeHtml(userChurchName || "Igreja")})` : `Schedules (${escapeHtml(userChurchName || "Church")})`)
      : (isPt ? "Escalas de Culto" : "Service Schedules");
    const announcementsLabel = (churchFilter && churchFilter !== "all")
      ? (isPt ? `Boletins (${escapeHtml(userChurchName || "Igreja")})` : `Bulletins (${escapeHtml(userChurchName || "Church")})`)
      : (isPt ? "Boletins de Anúncios" : "Announcements Bulletins");

    return `
      <div class="row g-3 mb-4">
        <div class="col-12 col-md-6 col-xl-3">
          <div class="panel glass-panel p-3 h-100 d-flex flex-column justify-content-between border border-warning border-opacity-25">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="small text-secondary fw-bold text-uppercase">${schedulesLabel}</span>
              <i class="bi bi-calendar-check fs-4 text-warning"></i>
            </div>
            <div class="fs-2 fw-bold text-white">${scopedSchedules.length}</div>
            <div class="small text-secondary">${isPt ? "Escalas D.O.P. ativas" : "Active D.O.P. schedules"}</div>
          </div>
        </div>

        <div class="col-12 col-md-6 col-xl-3">
          <div class="panel glass-panel p-3 h-100 d-flex flex-column justify-content-between border border-info border-opacity-25">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="small text-secondary fw-bold text-uppercase">${announcementsLabel}</span>
              <i class="bi bi-megaphone fs-4 text-info"></i>
            </div>
            <div class="fs-2 fw-bold text-white">${scopedAnnouncements.length}</div>
            <div class="small text-secondary">${isPt ? "Prontos para leitura de púlpito" : "Ready for pulpit reading"}</div>
          </div>
        </div>

        <div class="col-12 col-md-6 col-xl-3">
          <div class="panel glass-panel p-3 h-100 d-flex flex-column justify-content-between border border-success border-opacity-25">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="small text-secondary fw-bold text-uppercase">${isPt ? "Conferências & Eventos" : "Conferences & Events"}</span>
              <i class="bi bi-globe fs-4 text-success"></i>
            </div>
            <div class="fs-2 fw-bold text-white">${allPrograms.length}</div>
            <div class="small text-secondary">${isPt ? "Programas registados" : "Registered programs"}</div>
          </div>
        </div>

        <div class="col-12 col-md-6 col-xl-3">
          <div class="panel glass-panel p-3 h-100 d-flex flex-column justify-content-between border border-primary border-opacity-25">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="small text-secondary fw-bold text-uppercase">${isPt ? "Diretora D.O.P." : "D.O.P. Director"}</span>
              <i class="bi bi-person-badge fs-4 text-primary"></i>
            </div>
            <div class="fs-5 fw-bold text-white text-truncate">${DEFAULT_DOP_HEAD}</div>
            <div class="small text-secondary">${isPt ? "Supervisão de Operações" : "Operations Supervision"}</div>
          </div>
        </div>
      </div>

      <div class="row g-4">
        <!-- Next Schedule Card -->
        <div class="col-12 col-xl-6">
          <article class="panel glass-panel h-100 p-4">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h5 class="panel-title fw-bold mb-0"><i class="bi bi-broadcast me-2 text-warning"></i>${isPt ? "Próxima Escala de Culto" : "Next Service Schedule"}</h5>
              ${nextSchedule ? `<button type="button" class="btn btn-sm btn-outline-warning" onclick="window.printDopScheduleA4('${nextSchedule.id}');"><i class="bi bi-printer me-1"></i>${isPt ? "Imprimir" : "Print"}</button>` : ""}
            </div>
            ${nextSchedule ? `
              <div class="p-3 rounded mb-3" style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255,255,255,0.08);">
                <div class="fw-bold fs-6 text-white mb-1">${escapeHtml(nextSchedule.service_name)}</div>
                <div class="small text-secondary mb-2"><i class="bi bi-calendar3 me-1"></i>${escapeHtml(nextSchedule.date || "")} ${isPt ? "às" : "at"} ${escapeHtml(nextSchedule.start_time || "08:30")} · ${escapeHtml(nextSchedule.church_name || "")}</div>
                <div class="small text-info mb-3">${isPt ? `Ordem com ${(nextSchedule.segments || []).length} segmentos escalados` : `Order with ${(nextSchedule.segments || []).length} scheduled segments`}</div>
                <div class="d-flex gap-2">
                  <button type="button" class="btn btn-sm btn-ce-gold" onclick="window.renderDOP('schedules');">${isPt ? "Ver Detalhes da Escala" : "View Schedule Details"}</button>
                  <button type="button" class="btn btn-sm btn-outline-success" onclick="window.shareDopScheduleWhatsApp('${nextSchedule.id}');"><i class="bi bi-whatsapp me-1"></i>WhatsApp</button>
                </div>
              </div>
            ` : `<div class="p-4 text-center text-secondary">${isPt ? "Nenhuma escala agendada." : "No schedule scheduled."}</div>`}
          </article>
        </div>

        <!-- Latest Announcements Card -->
        <div class="col-12 col-xl-6">
          <article class="panel glass-panel h-100 p-4">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h5 class="panel-title fw-bold mb-0"><i class="bi bi-megaphone me-2 text-info"></i>${isPt ? "Últimos Anúncios de Púlpito" : "Latest Pulpit Announcements"}</h5>
              ${latestAnnouncement ? `<button type="button" class="btn btn-sm btn-ce-gold fw-bold" onclick="window.printDopAnnouncementsA4('${latestAnnouncement.id}');"><i class="bi bi-printer me-1"></i>${isPt ? "Imprimir" : "Print"}</button>` : ""}
            </div>
            ${latestAnnouncement ? `
              <div class="p-3 rounded mb-3" style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255,255,255,0.08);">
                <div class="fw-bold fs-6 text-white mb-1">ANNOUNCEMENTS · ${escapeHtml(latestAnnouncement.service_name)}</div>
                <div class="small text-secondary mb-2"><i class="bi bi-calendar3 me-1"></i>${escapeHtml(latestAnnouncement.date || "")} · ${isPt ? "Lido por:" : "Read by:"} ${escapeHtml(latestAnnouncement.announced_by || "Deacon Oliver Chaindepi")}</div>
                <div class="small text-white mb-3" style="max-height: 80px; overflow: hidden; text-overflow: ellipsis;">
                  ${(latestAnnouncement.paragraphs || [])[0] || ""}
                </div>
                <div class="d-flex gap-2">
                  <button type="button" class="btn btn-sm btn-ce-gold" onclick="window.renderDOP('announcements');">${isPt ? "Ver Todos Anúncios" : "View All Announcements"}</button>
                  <button type="button" class="btn btn-sm btn-outline-info" onclick="window.previewDopAnnouncementsA4('${latestAnnouncement.id}');"><i class="bi bi-eye me-1"></i>${isPt ? "Pré-visualizar" : "Preview"}</button>
                </div>
              </div>
            ` : `<div class="p-4 text-center text-secondary">${isPt ? "Nenhum anúncio registado." : "No announcements recorded."}</div>`}
          </article>
        </div>
      </div>
    `;
  }

  // ============================================================================
  // DELETION HANDLERS
  // ============================================================================

  function deleteDopSchedule(scheduleId) {
    const dop = getDopState();
    const target = (dop.schedules || []).find((s) => String(s.id) === String(scheduleId));
    if (!target) return;

    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    if (!canViewOthers && !recordMatchesChurch(target, userChurchId)) {
      alert(getLang() === "pt" ? "Não tem permissão para eliminar escalas de outra congregação." : "You do not have permission to delete schedules from another church.");
      return;
    }

    if (!confirm(getLang() === "pt" ? "Tem a certeza que deseja eliminar esta escala de culto?" : "Are you sure you want to delete this schedule?")) return;
    dop.schedules = (dop.schedules || []).filter((s) => String(s.id) !== String(scheduleId));
    syncDopToLocalStorage();

    const sb = getSupabaseClient();
    if (sb && typeof sb.from === "function" && isUuid(scheduleId)) {
      sb.from("dop_schedules").delete().eq("id", scheduleId).then(({ error }) => {
        if (error) console.warn("[CE DOP] Database delete error for schedule:", error);
        else console.info("[CE DOP] Schedule deleted from database:", scheduleId);
      });
    }

    if (typeof window.showToast === "function") {
      window.showToast("Escala eliminada com sucesso.");
    }
    renderDOP("schedules");
  }

  function deleteDopAnnouncement(announcementId) {
    const dop = getDopState();
    const target = (dop.announcements || []).find((a) => String(a.id) === String(announcementId));
    if (!target) return;

    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    if (!canViewOthers && !recordMatchesChurch(target, userChurchId)) {
      alert(getLang() === "pt" ? "Não tem permissão para eliminar anúncios de outra congregação." : "You do not have permission to delete announcements from another church.");
      return;
    }

    if (!confirm(getLang() === "pt" ? "Tem a certeza que deseja eliminar este boletim de anúncios?" : "Are you sure you want to delete this announcements bulletin?")) return;
    dop.announcements = (dop.announcements || []).filter((a) => String(a.id) !== String(announcementId));
    syncDopToLocalStorage();

    const sb = getSupabaseClient();
    if (sb && typeof sb.from === "function" && isUuid(announcementId)) {
      sb.from("dop_announcements").delete().eq("id", announcementId).then(({ error }) => {
        if (error) console.warn("[CE DOP] Database delete error for announcement:", error);
        else console.info("[CE DOP] Announcement deleted from database:", announcementId);
      });
    }

    if (typeof window.showToast === "function") {
      window.showToast("Boletim de anúncios eliminado com sucesso.");
    }
    renderDOP("announcements");
  }

  // ============================================================================
  // EXPORT UTILITIES (CSV / Excel) & FILTER HANDLERS
  // ============================================================================

  function exportDopSchedulesCsv() {
    const dop = getDopState();
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const churchFilter = window.programsPageState?.schedulesChurch || (canViewOthers ? "all" : userChurchId);

    let schedules = dop.schedules || [];
    if (!canViewOthers) {
      schedules = schedules.filter((s) => recordMatchesChurch(s, userChurchId));
    } else if (churchFilter && churchFilter !== "all") {
      schedules = schedules.filter((s) => recordMatchesChurch(s, churchFilter));
    }

    if (!schedules.length) {
      if (typeof window.showToast === "function") window.showToast(getLang() === "pt" ? "Nenhuma escala para exportar." : "No schedules to export.");
      return;
    }
    const headers = [
      "Culto / Servico",
      "Data",
      "Horario",
      "Congregacao",
      "Estado",
      "Tema",
      "Supervisao DOP",
      "Total Segmentos",
      "Ordem de Culto (Detalhes)",
      "Observacoes"
    ];
    const rows = schedules.map((s) => {
      const segSummary = (s.segments || []).map((seg, idx) => {
        let segStr = `${idx + 1}. ${seg.title}: ${seg.person || seg.talkshow_host || "-"}`;
        if (seg.is_talkshow && Array.isArray(seg.talkshow_speakers)) {
          const spks = seg.talkshow_speakers.map((sp) => `${sp.name} (${sp.topic})`).join(", ");
          segStr += ` [Speakers: ${spks}]`;
        }
        return segStr;
      }).join(" | ");

      return [
        s.service_name || "",
        s.date || "",
        s.start_time || "",
        s.church_name || "",
        s.status || "Publicada",
        s.theme || "",
        s.dop_head_name || DEFAULT_DOP_HEAD,
        (s.segments || []).length,
        segSummary,
        s.notes || ""
      ];
    });

    const filename = `escalas-dop-${new Date().toISOString().slice(0, 10)}.csv`;
    if (typeof window.downloadCellPortalExport === "function") {
      window.downloadCellPortalExport(filename, headers, rows);
    } else {
      const csvContent = "\uFEFF" + [headers, ...rows].map((row) =>
        row.map((val) => `"${String(val ?? "").replace(/"/g, '""')}"`).join(",")
      ).join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    if (typeof window.showToast === "function") {
      window.showToast(getLang() === "pt" ? "Escalas de culto exportadas com sucesso!" : "Schedules exported successfully!");
    }
  }

  function exportDopAnnouncementsCsv() {
    const dop = getDopState();
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    const userChurchId = getEffectiveUserChurchId(user);
    const churchFilter = window.programsPageState?.announcementsChurch || (canViewOthers ? "all" : userChurchId);

    let announcements = dop.announcements || [];
    if (!canViewOthers) {
      announcements = announcements.filter((a) => recordMatchesChurch(a, userChurchId));
    } else if (churchFilter && churchFilter !== "all") {
      announcements = announcements.filter((a) => recordMatchesChurch(a, churchFilter));
    }

    if (!announcements.length) {
      if (typeof window.showToast === "function") window.showToast(getLang() === "pt" ? "Nenhum anúncio para exportar." : "No announcements to export.");
      return;
    }
    const headers = [
      "Culto / Servico",
      "Data",
      "Congregacao",
      "Lido Por",
      "Estado",
      "Total Anuncios",
      "Conteudo dos Anuncios"
    ];
    const rows = announcements.map((a) => {
      const paragraphsStr = (a.paragraphs || []).map((p, idx) => `${idx + 1}. ${p}`).join("\n");
      return [
        a.service_name || "",
        a.date || "",
        a.church_name || "",
        a.announced_by || "",
        a.status || "Publicado",
        (a.paragraphs || []).length,
        paragraphsStr
      ];
    });

    const filename = `anuncios-dop-${new Date().toISOString().slice(0, 10)}.csv`;
    if (typeof window.downloadCellPortalExport === "function") {
      window.downloadCellPortalExport(filename, headers, rows);
    } else {
      const csvContent = "\uFEFF" + [headers, ...rows].map((row) =>
        row.map((val) => `"${String(val ?? "").replace(/"/g, '""')}"`).join(",")
      ).join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    if (typeof window.showToast === "function") {
      window.showToast(getLang() === "pt" ? "Boletins de anúncios exportados com sucesso!" : "Announcements exported successfully!");
    }
  }

  function handleDopSchedulesSearch(val) {
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.schedulesSearch = val;
    renderDOP("schedules");
  }

  function handleDopSchedulesStatusFilter(val) {
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.schedulesStatus = val;
    renderDOP("schedules");
  }

  function handleDopSchedulesChurchFilter(val) {
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    if (!canViewOthers) return;
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.schedulesChurch = val;
    renderDOP("schedules");
  }

  function handleDopSchedulesResetFilters() {
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.schedulesSearch = "";
    window.programsPageState.schedulesStatus = "all";
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    window.programsPageState.schedulesChurch = canViewOthers ? getDefaultDopChurchFilter(user) : (getEffectiveUserChurchId(user) || "all");
    renderDOP("schedules");
  }

  function handleDopAnnouncementsSearch(val) {
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.announcementsSearch = val;
    renderDOP("announcements");
  }

  function handleDopAnnouncementsStatusFilter(val) {
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.announcementsStatus = val;
    renderDOP("announcements");
  }

  function handleDopAnnouncementsChurchFilter(val) {
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    if (!canViewOthers) return;
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.announcementsChurch = val;
    renderDOP("announcements");
  }

  function handleDopAnnouncementsResetFilters() {
    window.programsPageState = window.programsPageState || {};
    window.programsPageState.announcementsSearch = "";
    window.programsPageState.announcementsStatus = "all";
    const user = getActiveDopUser();
    const canViewOthers = canUserViewOtherDopChurches(user);
    window.programsPageState.announcementsChurch = canViewOthers ? getDefaultDopChurchFilter(user) : (getEffectiveUserChurchId(user) || "all");
    renderDOP("announcements");
  }

  // ============================================================================
  // GLOBAL EXPORTS
  // ============================================================================

  window.getDopState = getDopState;
  window.syncDopToLocalStorage = syncDopToLocalStorage;
  window.renderDOP = renderDOP;
  window.openDopScheduleModal = openDopScheduleModal;
  window.openDopAnnouncementModal = openDopAnnouncementModal;
  window.printDopAnnouncementsA4 = printDopAnnouncementsA4;
  window.printDopScheduleA4 = printDopScheduleA4;
  window.previewDopAnnouncementsA4 = previewDopAnnouncementsA4;
  window.shareDopScheduleWhatsApp = shareDopScheduleWhatsApp;
  window.shareDopAnnouncementWhatsApp = shareDopAnnouncementWhatsApp;
  window.deleteDopSchedule = deleteDopSchedule;
  window.deleteDopAnnouncement = deleteDopAnnouncement;
  window.exportDopSchedulesCsv = exportDopSchedulesCsv;
  window.exportDopAnnouncementsCsv = exportDopAnnouncementsCsv;
  window.handleDopSchedulesSearch = handleDopSchedulesSearch;
  window.handleDopSchedulesStatusFilter = handleDopSchedulesStatusFilter;
  window.handleDopSchedulesChurchFilter = handleDopSchedulesChurchFilter;
  window.handleDopSchedulesResetFilters = handleDopSchedulesResetFilters;
  window.handleDopAnnouncementsSearch = handleDopAnnouncementsSearch;
  window.handleDopAnnouncementsStatusFilter = handleDopAnnouncementsStatusFilter;
  window.handleDopAnnouncementsChurchFilter = handleDopAnnouncementsChurchFilter;
  window.handleDopAnnouncementsResetFilters = handleDopAnnouncementsResetFilters;
  window.findScheduleAnnouncementsReader = findScheduleAnnouncementsReader;
  window.formatServicePdfFileName = formatServicePdfFileName;
  window.buildDopSchedulePrintHtml = buildDopSchedulePrintHtml;
  window.buildDopAnnouncementsPrintHtml = buildDopAnnouncementsPrintHtml;
  window.isMaputoCentralChurch = isMaputoCentralChurch;
  window.canUserViewOtherDopChurches = canUserViewOtherDopChurches;
  window.getEffectiveUserChurchId = getEffectiveUserChurchId;
  window.getEffectiveUserChurchName = getEffectiveUserChurchName;
  window.getDefaultDopChurchFilter = getDefaultDopChurchFilter;
  window.recordMatchesChurch = recordMatchesChurch;
  window.syncDopFromDatabase = syncDopFromDatabase;
  window.hydrateDopFromRepository = syncDopFromDatabase;

  // Initialize data on boot & sync from Supabase database
  try {
    getDopState();
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        syncDopFromDatabase().catch(() => {});
      }, 350);
    }
  } catch (_) {}

  if (typeof window !== "undefined") {
    window.addEventListener("ce:languageChanged", function () {
      if (typeof window.renderPrograms === "function" && (window.activeRoute === "programs" || window.activeRoute === "dopSchedules" || window.activeRoute === "dopAnnouncements" || window.activeRoute === "dopEvents")) {
        window.renderPrograms(window.programsPageState?.tab || "schedules");
      }
    });
  }

  console.info("[CE DOP] D.O.P. (Director of Programs) module loaded successfully.");
})();
