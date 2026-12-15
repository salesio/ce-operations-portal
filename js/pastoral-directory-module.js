/**
 * CE Portal - Pastoral Directory & Ministerial Transitions Module
 * Manages the Pastors & Coordinators Directory, Ecclesiastical Titles,
 * and Ministerial Upgrades (Member -> Coordinator, Coordinator -> Pastor, Deacon, etc.)
 */
(function () {
  "use strict";

  function escapeHtml(str) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(str);
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttr(str) {
    if (typeof window.escapeAttr === "function") return window.escapeAttr(str);
    return escapeHtml(str);
  }

  function getLang() {
    if (typeof window !== "undefined") {
      if (typeof window.getLang === "function") return window.getLang();
      if (typeof window.lang === "string") return window.lang;
      try {
        const stored = localStorage.getItem("ce-dashboard-lang") || localStorage.getItem("ce_lang") || localStorage.getItem("ce_language");
        if (stored) return stored;
      } catch (_) {}
    }
    return "pt";
  }

  function isPtLang() {
    return getLang() === "pt";
  }

  const STORAGE_KEY_TRANSITIONS = "ce-data-layer:ministerial-transitions";

  const pastoralDirectoryState = {
    search: "",
    category: "all", // "all" | "pastor" | "coordinator" | "deacon"
    churchId: "all",
    viewMode: "cards", // "cards" | "table"
    status: "all"
  };

  function loadSavedTransitions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_TRANSITIONS);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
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

  function isPlaceholderPastoralString(str = "") {
    const s = String(str || "").toLowerCase().trim();
    if (!s) return true;
    if (/^(pastor branch|pastor online|equipa de media|media team|a designar|a confirmar|to be appointed|por confirmar|igreja local|sede nacional|nenhum)/i.test(s)) return true;
    if (["pastor", "pastora", "coordenador", "coordenadora", "diácono", "diacono", "diaconisa"].includes(s)) return true;
    return false;
  }

  function canonicalPersonKey(name = "") {
    let clean = String(name || "")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/^(pastor\s+do\s+grupo|pastor\s+titular|pastora|pastor|coordenadora|coordenador|diaconisa|diacono|diácono|evangelista|irmao|irma|irmão|irmã)\s+/i, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!clean) return "unknown";

    if (clean.includes("kene") && clean.includes("ume")) return "kene-ume";
    if (clean.includes("clarissa") || clean.includes("clarrissa")) return "clarissa-maungo";
    if (clean.includes("maurine") || clean.includes("mauren")) return "maurine-langa";
    if (clean.includes("joaquim") && (clean.includes("simbe") || clean.includes("miguel"))) return "joaquim-simbe";
    if (clean.includes("flavia") || clean.includes("moneedi")) return "flavia-moneedi";
    if (clean.includes("armando") && (clean.includes("maposse") || clean.includes("jesus"))) return "armando-maposse";
    if (clean.includes("stella")) return "stella-texeira";
    if (clean.includes("herminia") && clean.includes("balane")) return "herminia-balane";
    if (clean.includes("valdemiro") && clean.includes("machava")) return "valdemiro-machava";
    if (clean.includes("reina") && clean.includes("ume")) return "reina-ume";
    if (clean.includes("john") && clean.includes("macandza")) return "john-macandza";
    if (clean.includes("catherine") && clean.includes("dlamini")) return "catherine-dlamini";
    if (clean.includes("nelio") && clean.includes("tsope")) return "nelio-tsope";
    if (clean.includes("vania") && clean.includes("langa")) return "vania-langa";
    if (clean.includes("paul") && clean.includes("gumede")) return "paul-gumede";
    if (clean.includes("denilson") && clean.includes("bila")) return "denilson-bila";
    if (clean.includes("elsa") && clean.includes("cossa")) return "elsa-cossa";
    if (clean.includes("inancio") || clean.includes("inacio")) return "inancio-joaquim";
    if (clean.includes("alice") && clean.includes("freia")) return "alice-freia";
    if (clean.includes("luis") && clean.includes("junior")) return "luis-junior";
    if (clean.includes("bruno") && clean.includes("gomane")) return "bruno-gomane";
    if (clean.includes("ivan") && clean.includes("marquel")) return "ivan-marquel";
    if (clean.includes("belmiro") && clean.includes("nhamithambo")) return "belmiro-nhamithambo";
    if (clean.includes("melba") && clean.includes("nhamithambo")) return "melba-nhamithambo";

    const parts = clean.split(" ").filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}-${parts[parts.length - 1]}`;
    return parts[0] || "unknown";
  }
  if (typeof window !== "undefined") window.canonicalPersonKey = canonicalPersonKey;

  function saveTransitions(transitions) {
    try {
      localStorage.setItem(STORAGE_KEY_TRANSITIONS, JSON.stringify(transitions));
    } catch (e) {
      console.warn("[PastoralDirectory] Failed to save transitions locally", e);
    }
  }

  function getMinisterialTransitions() {
    if (!window.state) window.state = {};
    if (!Array.isArray(window.state.ministerialTransitions)) {
      window.state.ministerialTransitions = loadSavedTransitions();
    }
    return window.state.ministerialTransitions;
  }

  function inferEcclesiasticalCategory(title = "", role = "") {
    const t = String(title || "").trim().toLowerCase();
    const r = String(role || "").trim().toLowerCase();
    if (t.includes("pastor") || t.includes("pastora") || r.includes("pastor")) {
      return "pastor";
    }
    if (t.includes("coordenador") || t.includes("coordenadora") || r.includes("coordinator")) {
      return "coordinator";
    }
    if (t.includes("diácono") || t.includes("diacono") || t.includes("diaconisa") || r.includes("deacon")) {
      return "deacon";
    }
    return "other";
  }

  function formatTitleCategoryBadge(category, title) {
    if (category === "pastor") {
      return `<span class="badge bg-ce-gold text-dark border border-warning shadow-sm"><i class="bi bi-star-fill me-1"></i>${escapeHtml(title || "Pastor(a)")}</span>`;
    }
    if (category === "coordinator") {
      return `<span class="badge bg-info text-dark border border-info shadow-sm"><i class="bi bi-person-badge-fill me-1"></i>${escapeHtml(title || "Coordenador(a)")}</span>`;
    }
    if (category === "deacon") {
      return `<span class="badge bg-purple text-white border border-secondary shadow-sm" style="background:#7c3aed !important;"><i class="bi bi-award-fill me-1"></i>${escapeHtml(title || "Diácono / Diaconisa")}</span>`;
    }
    return `<span class="badge bg-secondary">${escapeHtml(title || "Ministro")}</span>`;
  }

  function getPastoralDirectoryList() {
    const s = window.state || {};
    const members = Array.isArray(s.members) ? s.members : [];
    const users = Array.isArray(s.users) ? s.users : [];
    const churches = Array.isArray(s.churches) ? s.churches : [];
    const transitions = getMinisterialTransitions();

    const churchMap = new Map();
    churches.forEach((c) => {
      if (c && c.id) churchMap.set(String(c.id), c);
    });

    const leadersMap = new Map();
    const churchIdToKey = new Map();
    const emailToKey = new Map();
    const idToKey = new Map();

    // 1. Process members with ecclesiastical titles (primary canonical source)
    members.forEach((m) => {
      if (!m) return;
      let title = String(m.tratamento || m.title || "").trim();
      const role = String(m.pastor_ministry_role || m.cargo || m.cargo_na_igreja || "").trim();
      const rawName = [m.first_name, m.last_name].filter(Boolean).join(" ") ||
                      [m.nome, m.apelido].filter(Boolean).join(" ") ||
                      m.full_name || m.fullName || m.name || "";
      
      // If title is missing or generic, check if rawName starts with title (e.g. "Diaconisa Melba ...")
      if ((!title || title.toLowerCase() === "membro") && rawName) {
        const mMatch = rawName.match(/^(pastor\s+do\s+grupo|pastor\s+titular|pastora|pastor|coordenadora|coordenador|diaconisa|diacono|diácono)/i);
        if (mMatch) title = mMatch[1].charAt(0).toUpperCase() + mMatch[1].slice(1).toLowerCase();
      }

      const isPastoral = Boolean(m.is_pastor || m.is_church_pastor || m.is_local_church_head || m.is_church_coordinator);
      const cat = inferEcclesiasticalCategory(title, role);

      if (cat !== "other" || isPastoral) {
        const cleanName = rawName.replace(/^(pastor\s+do\s+grupo|pastor\s+titular|pastora|pastor|coordenadora|coordenador|diaconisa|diacono|diácono|evangelista|irmao|irma|irmão|irmã)\s+/i, "").trim();
        if (isPlaceholderPastoralString(cleanName)) return;

        const church = churchMap.get(String(m.church_id)) || {};
        const key = canonicalPersonKey(cleanName);

        const leaderObj = {
          id: m.id,
          memberId: m.id,
          userId: null,
          fullName: cleanName,
          name: cleanName,
          title: title || (cat === "pastor" ? "Pastor" : cat === "coordinator" ? "Coordenador" : "Diácono"),
          category: cat !== "other" ? cat : "pastor",
          role: role || (cat === "pastor" ? "Pastor da Igreja Local" : cat === "coordinator" ? "Coordenador da Igreja Local" : "Diácono"),
          churchId: m.church_id || "",
          churchName: church.church_name || church.public_name || m.igreja || m.church_name || "Igreja Local",
          phone: m.primary_phone || m.phone || m.telefone || "",
          whatsapp: m.whatsapp || m.primary_phone || m.phone || m.telefone || "",
          email: m.email || "",
          ordinationDate: m.pastor_ordination_date || m.ordination_date || "",
          ordinationYear: m.pastor_ordination_year || (m.pastor_ordination_date ? String(m.pastor_ordination_date).slice(0, 4) : ""),
          ordainedBy: m.pastor_ordained_by || m.ordained_by || "",
          isHead: Boolean(m.is_local_church_head || m.is_church_pastor || m.pastor_in_charge),
          status: m.status || m.estado || "Activo",
          notes: m.notas || m.notes || "",
          source: "member"
        };

        leadersMap.set(key, leaderObj);
        if (m.id) idToKey.set(String(m.id), key);
        if (m.email) emailToKey.set(m.email.toLowerCase().trim(), key);
        if (m.church_id && (leaderObj.isHead || cat === "pastor" || cat === "coordinator")) {
          churchIdToKey.set(String(m.church_id), key);
        }
      }
    });

    // 2. Process users with leadership roles (link or supplement without duplicating)
    users.forEach((u) => {
      if (!u) return;
      const title = String(u.title || u.tratamento || "").trim();
      const role = String(u.role || u.role_name || "").trim();
      const cat = inferEcclesiasticalCategory(title, role);

      if (cat !== "other" || ["Main Pastor", "Group Pastor", "Church Pastor", "Church Coordinator", "Deacon / Deaconess"].includes(role)) {
        const rawName = u.name || u.full_name || u.email || "Utilizador";
        const cleanName = rawName.replace(/^(pastor\s+do\s+grupo|pastor\s+titular|pastora|pastor|coordenadora|coordenador|diaconisa|diacono|diácono|evangelista|irmao|irma|irmão|irmã)\s+/i, "").trim();
        if (isPlaceholderPastoralString(cleanName)) return;

        const church = churchMap.get(String(u.church_id)) || {};
        const key = canonicalPersonKey(cleanName);

        // Check if leader already exists by key, email, or id
        let existing = leadersMap.get(key);
        if (!existing && u.email) existing = leadersMap.get(emailToKey.get(u.email.toLowerCase().trim()));
        if (!existing && u.id) existing = leadersMap.get(idToKey.get(String(u.id)));

        if (existing) {
          existing.userId = u.id;
          if (!existing.phone && (u.phone || u.telefone)) existing.phone = u.phone || u.telefone;
          if (!existing.email && u.email) existing.email = u.email;
          if (role.includes("Pastor") && existing.category !== "pastor") existing.category = "pastor";
        } else {
          leadersMap.set(key, {
            id: u.id,
            memberId: null,
            userId: u.id,
            fullName: cleanName,
            name: cleanName,
            title: title || (role.includes("Group") || role.includes("Main") ? "Pastor do Grupo" : role.includes("Pastor") ? "Pastor" : role.includes("Coordinator") ? "Coordenador" : "Diácono"),
            category: cat !== "other" ? cat : (role.includes("Coordinator") ? "coordinator" : role.includes("Deacon") ? "deacon" : "pastor"),
            role: role || (role.includes("Coordinator") ? "Coordenador da Igreja Local" : "Pastor"),
            churchId: u.church_id || "",
            churchName: church.church_name || church.public_name || u.church_name || "Igreja Local",
            phone: u.phone || u.telefone || "",
            whatsapp: u.whatsapp || u.phone || u.telefone || "",
            email: u.email || "",
            ordinationDate: u.ordination_date || "",
            ordinationYear: u.ordination_year || "",
            ordainedBy: u.ordained_by || "",
            isHead: Boolean(role.includes("Church Pastor") || role.includes("Main Pastor") || role.includes("Coordinator")),
            status: u.status || "Activo",
            notes: "",
            source: "user"
          });
          if (u.id) idToKey.set(String(u.id), key);
          if (u.email) emailToKey.set(u.email.toLowerCase().trim(), key);
        }
      }
    });

    // 3. Process churches: Link existing leaders without creating duplicates
    const clearedChurchesRaw = typeof localStorage !== "undefined" ? (localStorage.getItem("ce-pastoral:cleared-churches") || "") : "";
    churches.forEach((c) => {
      if (!c || !c.id) return;
      if (clearedChurchesRaw && clearedChurchesRaw.includes(String(c.id))) return;

      const pic = String(c.pastor_in_charge || "").trim();
      if (isPlaceholderPastoralString(pic)) return;

      const cat = inferEcclesiasticalCategory(pic, "");
      const isEcclesiastical = cat !== "other" || /pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa/i.test(pic);
      if (!isEcclesiastical) return;

      const cleanName = pic.replace(/^(pastor\s+do\s+grupo|pastor\s+titular|pastora|pastor|coordenadora|coordenador|diaconisa|diacono|diácono|evangelista|irmao|irma|irmão|irmã)\s+/i, "").trim();
      if (isPlaceholderPastoralString(cleanName)) return;

      const key = canonicalPersonKey(cleanName);

      // Match existing leader by key or church assignment
      let item = leadersMap.get(key);
      if (!item && churchIdToKey.has(String(c.id))) {
        item = leadersMap.get(churchIdToKey.get(String(c.id)));
      }

      if (item) {
        item.isHead = true;
        if (!item.churchId || item.churchId === "all") item.churchId = c.id;
        if (!item.churchName || item.churchName === "Igreja Local") item.churchName = c.church_name || c.public_name;
        if (!item.phone && c.phone_primary) item.phone = c.phone_primary;
        if (!item.email && c.email) item.email = c.email;
        // Keep in-memory church object synced with canonical leader
        c.pastor_in_charge = `${item.title} ${item.fullName}`;
      } else if (members.length === 0 && users.length === 0) {
        // ONLY allow fallback creation when members AND users have not loaded at all (e.g. offline fallback/test mock)
        const titleMatch = pic.match(/^(pastora|pastor|coordenadora|coordenador|diaconisa|diácono)/i);
        const title = titleMatch ? titleMatch[1] : (cat === "coordinator" ? "Coordenador" : "Pastor");
        leadersMap.set(key, {
          id: `church-head-${c.id}`,
          memberId: null,
          userId: null,
          fullName: cleanName,
          title: title.charAt(0).toUpperCase() + title.slice(1).toLowerCase(),
          category: cat !== "other" ? cat : "pastor",
          role: cat === "coordinator" ? "Coordenador da Igreja Local" : (c.id === "a1111111-1111-4111-8111-111111111101" ? "Pastor do Grupo & Sede" : "Pastor da Igreja Local"),
          churchId: c.id,
          churchName: c.church_name || c.public_name || "Igreja Local",
          phone: c.phone_primary || "",
          whatsapp: c.phone_primary || "",
          email: c.email || "",
          ordinationDate: "",
          ordinationYear: "",
          ordainedBy: c.id === "a1111111-1111-4111-8111-111111111101" ? "Pastor Chris Oyakhilome" : "Pastor Kene Ume",
          isHead: true,
          status: "Activo",
          notes: "",
          source: "church"
        });
      }
    });

    // Attach transitions to leader items
    const list = Array.from(leadersMap.values());
    list.forEach((item) => {
      item.transitions = transitions.filter((t) => 
        (item.memberId && t.member_id === item.memberId) ||
        (item.userId && t.user_id === item.userId) ||
        (t.person_name && item.fullName.toLowerCase().includes(t.person_name.toLowerCase()))
      );
    });

    // Strictly enforce: ONLY Pastor do Grupo, Pastores, Coordenadores, Diáconos
    const strictlyPastoralList = list.filter((item) => {
      if (!["pastor", "coordinator", "deacon"].includes(item.category)) return false;
      const t = String(item.title || "").toLowerCase();
      const r = String(item.role || "").toLowerCase();
      const n = String(item.fullName || "").toLowerCase();
      return (
        t.includes("pastor") || t.includes("pastora") || r.includes("pastor") ||
        t.includes("coordenador") || t.includes("coordenadora") || r.includes("coordinator") ||
        t.includes("diácono") || t.includes("diacono") || t.includes("diaconisa") || r.includes("deacon") ||
        n.includes("kene ume")
      );
    });

    return strictlyPastoralList.sort((a, b) => {
      // Group Pastor first, then Pastors, then Coordinators, then Deacons
      const order = { pastor: 1, coordinator: 2, deacon: 3 };
      const isGroupA = /kene|group pastor|pastor do grupo/i.test(a.fullName) || a.role.includes("Grupo") ? 0 : order[a.category] || 9;
      const isGroupB = /kene|group pastor|pastor do grupo/i.test(b.fullName) || b.role.includes("Grupo") ? 0 : order[b.category] || 9;
      if (isGroupA !== isGroupB) return isGroupA - isGroupB;
      return a.fullName.localeCompare(b.fullName);
    });
  }

  function renderPastorsDirectory() {
    const isPt = isPtLang();
    const allLeaders = getPastoralDirectoryList();
    const churches = (window.state?.churches || []).sort((a, b) => (a.church_name || "").localeCompare(b.church_name || ""));

    // Scoping for non-admin users
    const currentUser = window.activeUser || {};
    const userRole = String(currentUser.role || currentUser.role_name || "").toLowerCase();
    const isGlobalOversight = ["super admin", "main pastor", "group pastor", "national admin"].includes(userRole) ||
      Boolean(currentUser.can_view_all_churches);

    const availableLeaders = isGlobalOversight
      ? allLeaders
      : allLeaders.filter((l) => !currentUser.church_id || String(l.churchId) === String(currentUser.church_id));

    // Calculate metrics
    const totalPastors = availableLeaders.filter((l) => l.category === "pastor").length;
    const totalCoordinators = availableLeaders.filter((l) => l.category === "coordinator").length;
    const totalDeacons = availableLeaders.filter((l) => l.category === "deacon").length;
    const churchesWithHead = new Set(availableLeaders.filter((l) => l.isHead && l.churchId).map((l) => l.churchId)).size;
    const totalChurches = churches.length || 1;
    const coveragePercent = Math.min(100, Math.round((churchesWithHead / totalChurches) * 100));

    // Filter leaders
    const q = pastoralDirectoryState.search.toLowerCase().trim();
    const cat = pastoralDirectoryState.category;
    const chId = pastoralDirectoryState.churchId;

    const filtered = availableLeaders.filter((item) => {
      if (cat !== "all" && item.category !== cat) return false;
      if (chId !== "all" && String(item.churchId) !== String(chId)) return false;
      if (q) {
        const matchesName = item.fullName.toLowerCase().includes(q) || (item.title && item.title.toLowerCase().includes(q));
        const matchesChurch = item.churchName && item.churchName.toLowerCase().includes(q);
        const matchesPhone = item.phone && item.phone.includes(q);
        const matchesEmail = item.email && item.email.toLowerCase().includes(q);
        if (!matchesName && !matchesChurch && !matchesPhone && !matchesEmail) return false;
      }
      return true;
    });

    const transitions = getMinisterialTransitions().slice(-5).reverse();

    const html = `
      <div class="page-shell pb-5">
        <!-- Hero Header -->
        <div class="module-hero-card">
          <div class="module-hero-card-body">
            <div class="module-hero-card-icon shadow" style="background: linear-gradient(135deg, #d97706, #f59e0b);">
              <i class="bi bi-person-badge-fill"></i>
            </div>
            <div>
              <h2 class="module-hero-card-title">${isPt ? "Diretório Pastoral & Liderança" : "Pastoral & Leadership Directory"}</h2>
              <p class="module-hero-card-subtitle">
                ${isPt
                  ? "Diretório oficial de Pastores, Coordenadores de Igrejas Locais e Diáconos da Embaixada de Cristo em Moçambique."
                  : "Official directory of Pastors, Local Church Coordinators, and Deacons of Christ Embassy Mozambique."}
              </p>
            </div>
          </div>
          <div class="module-hero-card-actions d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-ce-gold btn-touch shadow-sm fw-bold" id="btnOpenAddPastoralLeader">
              <i class="bi bi-person-plus-fill me-1.5"></i>${isPt ? "Adicionar Ministro / Líder" : "Add Minister / Leader"}
            </button>
            <button type="button" class="btn btn-outline-glass btn-touch shadow-sm fw-bold text-white" id="btnOpenMinisterialUpgrade">
              <i class="bi bi-arrow-up-circle-fill me-1.5"></i>${isPt ? "Evolução Ministerial / Upgrade" : "Ministerial Upgrade / Promotion"}
            </button>
          </div>
        </div>

        <!-- KPI Metrics -->
        <div class="row g-3">
          <div class="col-6 col-lg-3">
            <div class="summary-card p-3 rounded-3 border bg-surface shadow-sm h-100">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="text-secondary small fw-semibold text-uppercase">${isPt ? "Pastores Ordenados" : "Ordained Pastors"}</span>
                <i class="bi bi-star-fill text-warning fs-5"></i>
              </div>
              <div class="fs-3 fw-bold text-ink">${totalPastors}</div>
              <small class="text-muted">${isPt ? "Ministros e Pastores Titulares" : "Ministers & Church Pastors"}</small>
            </div>
          </div>

          <div class="col-6 col-lg-3">
            <div class="summary-card p-3 rounded-3 border bg-surface shadow-sm h-100">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="text-secondary small fw-semibold text-uppercase">${isPt ? "Coordenadores de Igreja" : "Church Coordinators"}</span>
                <i class="bi bi-person-badge-fill text-info fs-5"></i>
              </div>
              <div class="fs-3 fw-bold text-info">${totalCoordinators}</div>
              <small class="text-muted">${isPt ? "Designados para liderar congregações" : "Designated to coordinate churches"}</small>
            </div>
          </div>

          <div class="col-6 col-lg-3">
            <div class="summary-card p-3 rounded-3 border bg-surface shadow-sm h-100">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="text-secondary small fw-semibold text-uppercase">${isPt ? "Diáconos & Diaconisas" : "Deacons & Deaconesses"}</span>
                <i class="bi bi-award-fill text-purple fs-5" style="color: #a855f7 !important;"></i>
              </div>
              <div class="fs-3 fw-bold text-ink">${totalDeacons}</div>
              <small class="text-muted">${isPt ? "Oficiais em serviço eclesiástico" : "Officers in ecclesiastical service"}</small>
            </div>
          </div>

          <div class="col-6 col-lg-3">
            <div class="summary-card p-3 rounded-3 border bg-surface shadow-sm h-100">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="text-secondary small fw-semibold text-uppercase">${isPt ? "Cobertura Pastoral" : "Leadership Coverage"}</span>
                <i class="bi bi-buildings-fill text-success fs-5"></i>
              </div>
              <div class="fs-3 fw-bold text-success">${coveragePercent}%</div>
              <small class="text-muted">${churchesWithHead} ${isPt ? "de" : "of"} ${totalChurches} ${isPt ? "igrejas com liderança titular" : "churches staffed"}</small>
            </div>
          </div>
        </div>

        <!-- Filter and Search Toolbar -->
        <div class="card bg-surface border shadow-sm p-3 rounded-3">
          <div class="row g-2 align-items-center">
            <div class="col-12 col-md-4">
              <div class="input-group">
                <span class="input-group-text bg-transparent border-end-0 text-muted"><i class="bi bi-search"></i></span>
                <input type="search" class="form-control border-start-0 ps-0" id="pastoralDirectorySearchInput" placeholder="${isPt ? "Pesquisar por nome, igreja, contacto..." : "Search by name, church, phone..."}" value="${escapeAttr(pastoralDirectoryState.search)}">
              </div>
            </div>

            <div class="col-12 col-md-8 d-flex flex-wrap gap-2 justify-content-md-end align-items-center">
              <!-- Category Filter Buttons -->
              <div class="btn-group btn-group-sm" role="group">
                <button type="button" class="btn ${cat === "all" ? "btn-ce-gold" : "btn-outline-glass"}" data-filter-cat="all">${isPt ? "Todos" : "All"} (${availableLeaders.length})</button>
                <button type="button" class="btn ${cat === "pastor" ? "btn-warning text-dark" : "btn-outline-glass"}" data-filter-cat="pastor"><i class="bi bi-star me-1"></i>${isPt ? "Pastores" : "Pastors"} (${totalPastors})</button>
                <button type="button" class="btn ${cat === "coordinator" ? "btn-info text-dark" : "btn-outline-glass"}" data-filter-cat="coordinator"><i class="bi bi-person-badge me-1"></i>${isPt ? "Coordenadores" : "Coordinators"} (${totalCoordinators})</button>
                <button type="button" class="btn ${cat === "deacon" ? "btn-secondary text-white" : "btn-outline-glass"}" data-filter-cat="deacon"><i class="bi bi-award me-1"></i>${isPt ? "Diáconos" : "Deacons"} (${totalDeacons})</button>
              </div>

              <!-- Church Filter -->
              <select class="form-select form-select-sm w-auto" id="pastoralDirectoryChurchSelect">
                <option value="all">${isPt ? "Todas as Igrejas" : "All Churches"}</option>
                ${churches.map((c) => `<option value="${escapeAttr(c.id)}" ${String(c.id) === String(chId) ? "selected" : ""}>${escapeHtml(c.church_name || c.public_name)}</option>`).join("")}
              </select>

              <!-- View Mode Toggle -->
              <div class="btn-group btn-group-sm">
                <button type="button" class="btn ${pastoralDirectoryState.viewMode === "cards" ? "btn-primary" : "btn-outline-glass"}" id="btnViewCards" title="${isPt ? "Vista em Cartões" : "Cards View"}">
                  <i class="bi bi-grid-fill"></i>
                </button>
                <button type="button" class="btn ${pastoralDirectoryState.viewMode === "table" ? "btn-primary" : "btn-outline-glass"}" id="btnViewTable" title="${isPt ? "Vista em Tabela" : "Table View"}">
                  <i class="bi bi-list-ul"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Directory Content -->
        ${filtered.length === 0 ? `
          <div class="card p-5 text-center bg-surface border rounded-3 text-muted">
            <i class="bi bi-person-slash fs-1 mb-2 text-secondary"></i>
            <h5>${isPt ? "Nenhum ministro ou líder encontrado" : "No ministers or leaders found"}</h5>
            <p class="small mb-3">${isPt ? "Tente ajustar os termos de pesquisa ou filtros de categoria." : "Try adjusting your search terms or category filters."}</p>
            <div class="d-flex justify-content-center gap-2">
              <button type="button" class="btn btn-ce-gold btn-sm fw-bold" id="btnEmptyAddLeader">
                <i class="bi bi-person-plus-fill me-1"></i>${isPt ? "Adicionar Ministro" : "Add Minister"}
              </button>
              <button type="button" class="btn btn-outline-primary btn-sm" id="btnResetPastoralFilters">
                <i class="bi bi-arrow-counterclockwise me-1"></i>${isPt ? "Limpar Filtros" : "Reset Filters"}
              </button>
            </div>
          </div>
        ` : pastoralDirectoryState.viewMode === "cards" ? `
          <div class="row g-3">
            ${filtered.map((leader) => renderLeaderCardHtml(leader, isPt)).join("")}
          </div>
        ` : `
          <div class="card bg-surface border shadow-sm rounded-3 overflow-hidden">
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>${isPt ? "Ministro / Líder" : "Minister / Leader"}</th>
                    <th>${isPt ? "Grau Eclesiástico" : "Ecclesiastical Rank"}</th>
                    <th>${isPt ? "Igreja Local" : "Local Church"}</th>
                    <th>${isPt ? "Consagração / Ordenação" : "Ordination / Appointment"}</th>
                    <th>${isPt ? "Contactos" : "Contacts"}</th>
                    <th class="text-end">${isPt ? "Acções" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map((leader) => renderLeaderTableRowHtml(leader, isPt)).join("")}
                </tbody>
              </table>
            </div>
          </div>
        `}

        <!-- Recent Transitions History Audit -->
        ${transitions.length > 0 ? `
          <div class="card bg-surface border shadow-sm p-4 rounded-3 mt-4">
            <div class="d-flex align-items-center justify-content-between mb-3">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-clock-history text-ce-gold fs-5"></i>
                <h5 class="mb-0 fw-bold">${isPt ? "Histórico Recente de Evolução Ministerial" : "Recent Ministerial Transitions History"}</h5>
              </div>
              <span class="badge bg-secondary-subtle text-secondary">${transitions.length} ${isPt ? "registos recentes" : "recent records"}</span>
            </div>
            <div class="timeline-feed">
              ${transitions.map((t) => `
                <div class="d-flex gap-3 align-items-start border-bottom pb-2 mb-2">
                  <div class="badge rounded-circle p-2 bg-warning-subtle text-warning">
                    <i class="bi bi-arrow-up-circle-fill"></i>
                  </div>
                  <div class="flex-grow-1">
                    <div class="d-flex justify-content-between align-items-center">
                      <strong>${escapeHtml(t.person_name)}</strong>
                      <small class="text-muted">${t.transition_date || ""}</small>
                    </div>
                    <div class="small text-secondary">
                      <span class="text-decoration-line-through text-muted">${escapeHtml(t.previous_title || "Membro")}</span>
                      <i class="bi bi-arrow-right mx-1 text-primary"></i>
                      <strong class="text-ink">${escapeHtml(t.new_title)}</strong> • ${escapeHtml(t.church_name || "Igreja Local")}
                    </div>
                    ${t.ordained_by ? `<div class="small text-muted mt-0.5"><i class="bi bi-person-check me-1"></i>${isPt ? "Consagrado por" : "Ordained by"}: ${escapeHtml(t.ordained_by)}</div>` : ""}
                    ${t.notes ? `<div class="small text-muted fst-italic mt-0.5">"${escapeHtml(t.notes)}"</div>` : ""}
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;

    if (typeof window.setPageContent === "function") {
      window.setPageContent(html);
    } else {
      const content = document.getElementById("content");
      if (content) content.innerHTML = html;
    }

    bindPastoralDirectoryEvents();
  }

  function renderLeaderCardHtml(leader, isPt) {
    const isPastor = leader.category === "pastor";
    const isCoordinator = leader.category === "coordinator";
    const isDeacon = leader.category === "deacon";

    const borderColor = isPastor ? "border-warning" : isCoordinator ? "border-info" : "border-secondary";
    const bgGradient = isPastor 
      ? "linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(217, 119, 6, 0.05))" 
      : isCoordinator 
      ? "linear-gradient(135deg, rgba(14, 165, 233, 0.12), rgba(2, 132, 199, 0.05))"
      : "linear-gradient(135deg, rgba(168, 85, 247, 0.1), rgba(124, 58, 237, 0.05))";

    const cleanPhone = String(leader.phone || "").replace(/\D/g, "");
    const waLink = cleanPhone ? `https://wa.me/${cleanPhone.startsWith("258") ? cleanPhone : `258${cleanPhone}`}` : null;

    const initials = leader.fullName.split(/\s+/).slice(0, 2).map((n) => n[0]).join("").toUpperCase() || "M";

    return `
      <div class="col-12 col-md-6 col-lg-4">
        <div class="card h-100 bg-surface border ${borderColor} shadow-sm rounded-3 overflow-hidden position-relative" style="background: ${bgGradient};">
          ${leader.isHead ? `
            <div class="position-absolute top-0 end-0 m-2">
              <span class="badge bg-warning text-dark shadow-sm" title="${isPt ? "Responsável / Titular da Igreja" : "Pastor-in-Charge"}">
                <i class="bi bi-star-fill me-1"></i>${isPt ? "Titular" : "In Charge"}
              </span>
            </div>
          ` : ""}

          <div class="card-body p-4 d-flex flex-column">
            <!-- Header with Avatar and Names -->
            <div class="d-flex align-items-center gap-3 mb-3">
              <div class="avatar-circle-lg rounded-circle text-white d-flex align-items-center justify-content-center shadow-sm fw-bold" style="width: 52px; height: 52px; min-width: 52px; font-size: 1.25rem; background: ${isPastor ? "linear-gradient(135deg, #d97706, #b45309)" : isCoordinator ? "linear-gradient(135deg, #0284c7, #0369a1)" : "linear-gradient(135deg, #7c3aed, #6d28d9)"};">
                ${escapeHtml(initials)}
              </div>
              <div class="flex-grow-1 min-w-0 pe-4">
                <div class="d-flex align-items-center gap-1.5 flex-wrap">
                  ${formatTitleCategoryBadge(leader.category, leader.title)}
                </div>
                <h5 class="card-title mb-0 fw-bold text-truncate text-ink mt-1" title="${escapeAttr(leader.fullName)}">
                  ${escapeHtml(leader.fullName)}
                </h5>
                <div class="small text-secondary text-truncate">${escapeHtml(leader.role)}</div>
              </div>
            </div>

            <!-- Church & Assignment -->
            <div class="p-2.5 rounded-2 bg-body-tertiary border mb-3 small">
              <div class="d-flex align-items-center gap-1.5 text-ink mb-1">
                <i class="bi bi-geo-alt-fill text-danger"></i>
                <strong class="text-truncate">${escapeHtml(leader.churchName)}</strong>
              </div>
              ${leader.ordinationDate || leader.ordinationYear ? `
                <div class="text-muted d-flex align-items-center gap-1">
                  <i class="bi bi-calendar-check text-success"></i>
                  <span>${isPt ? "Designado/Ordenado em" : "Ordained in"}: ${leader.ordinationDate || leader.ordinationYear}</span>
                </div>
              ` : `
                <div class="text-muted d-flex align-items-center gap-1 fst-italic">
                  <i class="bi bi-info-circle"></i>
                  <span>${isPt ? "Liderança Activa no Sistema" : "Active Leadership Record"}</span>
                </div>
              `}
              ${leader.ordainedBy ? `
                <div class="text-muted small mt-0.5 text-truncate">
                  <i class="bi bi-person-check text-primary me-1"></i>${isPt ? "Por" : "By"}: ${escapeHtml(leader.ordainedBy)}
                </div>
              ` : ""}
            </div>

            <!-- Contacts Row -->
            <div class="d-flex flex-wrap gap-2 mb-3">
              ${waLink ? `
                <a href="${waLink}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-success btn-sm flex-fill d-flex align-items-center justify-content-center gap-1" title="Abrir conversa no WhatsApp">
                  <i class="bi bi-whatsapp"></i><span>WhatsApp</span>
                </a>
              ` : ""}
              ${leader.phone ? `
                <a href="tel:${escapeAttr(leader.phone)}" class="btn btn-outline-secondary btn-sm flex-fill d-flex align-items-center justify-content-center gap-1">
                  <i class="bi bi-telephone"></i><span>${escapeHtml(leader.phone)}</span>
                </a>
              ` : ""}
              ${leader.email ? `
                <a href="mailto:${escapeAttr(leader.email)}" class="btn btn-outline-secondary btn-sm" title="${escapeAttr(leader.email)}">
                  <i class="bi bi-envelope"></i>
                </a>
              ` : ""}
            </div>

            <!-- Action Buttons Footer -->
            <div class="mt-auto pt-2 border-top d-flex gap-1.5 justify-content-between align-items-center">
              <button type="button" class="btn btn-outline-warning btn-sm btn-touch flex-fill" data-edit-pastoral-leader="${escapeAttr(leader.id)}" title="${isPt ? "Editar Dados do Ministro" : "Edit Minister Details"}">
                <i class="bi bi-pencil-square me-1"></i>${isPt ? "Editar" : "Edit"}
              </button>
              <button type="button" class="btn btn-outline-info btn-sm btn-touch flex-fill" data-upgrade-target="${escapeAttr(leader.id)}" data-upgrade-name="${escapeAttr(leader.fullName)}" data-upgrade-title="${escapeAttr(leader.title)}" data-upgrade-cat="${escapeAttr(leader.category)}" data-upgrade-church="${escapeAttr(leader.churchId)}" title="${isPt ? "Evolução Ministerial" : "Ministerial Upgrade"}">
                <i class="bi bi-arrow-up-circle me-1"></i>${isPt ? "Evolução" : "Upgrade"}
              </button>
              ${leader.memberId ? `
                <button type="button" class="btn btn-outline-glass btn-sm" data-view-member-profile="${escapeAttr(leader.memberId)}" title="${isPt ? "Ver Perfil de Membro" : "View Member Profile"}">
                  <i class="bi bi-person-lines-fill"></i>
                </button>
              ` : ""}
              <button type="button" class="btn btn-outline-danger btn-sm" data-delete-pastoral-leader="${escapeAttr(leader.id)}" data-leader-name="${escapeAttr(leader.fullName)}" data-leader-title="${escapeAttr(leader.title)}" title="${isPt ? "Remover do Diretório Pastoral" : "Remove from Pastoral Directory"}">
                <i class="bi bi-trash3-fill"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderLeaderTableRowHtml(leader, isPt) {
    const cleanPhone = String(leader.phone || "").replace(/\D/g, "");
    const waLink = cleanPhone ? `https://wa.me/${cleanPhone.startsWith("258") ? cleanPhone : `258${cleanPhone}`}` : null;

    return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            <div class="avatar-circle-sm rounded-circle text-white d-flex align-items-center justify-content-center fw-bold" style="width: 36px; height: 36px; min-width: 36px; background: ${leader.category === "pastor" ? "#d97706" : leader.category === "coordinator" ? "#0284c7" : "#7c3aed"};">
              ${escapeHtml(leader.fullName.slice(0, 1).toUpperCase())}
            </div>
            <div>
              <strong class="text-ink">${escapeHtml(leader.fullName)}</strong>
              ${leader.isHead ? `<span class="badge bg-warning text-dark ms-1.5" style="font-size: 0.68rem;">Titular</span>` : ""}
              <div class="small text-secondary">${escapeHtml(leader.role)}</div>
            </div>
          </div>
        </td>
        <td>${formatTitleCategoryBadge(leader.category, leader.title)}</td>
        <td>
          <div class="small fw-semibold text-ink"><i class="bi bi-geo-alt me-1 text-danger"></i>${escapeHtml(leader.churchName)}</div>
        </td>
        <td>
          <div class="small">${leader.ordinationDate || leader.ordinationYear || "—"}</div>
          ${leader.ordainedBy ? `<div class="small text-muted">${isPt ? "Por" : "By"}: ${escapeHtml(leader.ordainedBy)}</div>` : ""}
        </td>
        <td>
          <div class="d-flex align-items-center gap-1.5">
            ${waLink ? `<a href="${waLink}" target="_blank" class="btn btn-sm btn-outline-success p-1 py-0.5" title="WhatsApp"><i class="bi bi-whatsapp"></i></a>` : ""}
            ${leader.phone ? `<span class="small text-muted">${escapeHtml(leader.phone)}</span>` : ""}
          </div>
        </td>
        <td class="text-end">
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-warning" data-edit-pastoral-leader="${escapeAttr(leader.id)}" title="${isPt ? "Editar Dados do Ministro" : "Edit Minister Details"}">
              <i class="bi bi-pencil-square"></i>
            </button>
            <button type="button" class="btn btn-outline-info" data-upgrade-target="${escapeAttr(leader.id)}" data-upgrade-name="${escapeAttr(leader.fullName)}" data-upgrade-title="${escapeAttr(leader.title)}" data-upgrade-cat="${escapeAttr(leader.category)}" data-upgrade-church="${escapeAttr(leader.churchId)}" title="${isPt ? "Evolução Ministerial" : "Ministerial Upgrade"}">
              <i class="bi bi-arrow-up-circle"></i>
            </button>
            ${leader.memberId ? `
              <button type="button" class="btn btn-outline-glass" data-view-member-profile="${escapeAttr(leader.memberId)}" title="${isPt ? "Ver Perfil" : "View Profile"}">
                <i class="bi bi-person"></i>
              </button>
            ` : ""}
            <button type="button" class="btn btn-outline-danger" data-delete-pastoral-leader="${escapeAttr(leader.id)}" data-leader-name="${escapeAttr(leader.fullName)}" data-leader-title="${escapeAttr(leader.title)}" title="${isPt ? "Remover do Diretório Pastoral" : "Remove from Pastoral Directory"}">
              <i class="bi bi-trash3"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  function bindPastoralDirectoryEvents() {
    const searchInput = document.getElementById("pastoralDirectorySearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        pastoralDirectoryState.search = e.target.value;
        renderPastorsDirectory();
      });
    }

    document.querySelectorAll("[data-filter-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        pastoralDirectoryState.category = btn.dataset.filterCat;
        renderPastorsDirectory();
      });
    });

    const churchSelect = document.getElementById("pastoralDirectoryChurchSelect");
    if (churchSelect) {
      churchSelect.addEventListener("change", (e) => {
        pastoralDirectoryState.churchId = e.target.value;
        renderPastorsDirectory();
      });
    }

    const btnViewCards = document.getElementById("btnViewCards");
    const btnViewTable = document.getElementById("btnViewTable");
    if (btnViewCards && btnViewTable) {
      btnViewCards.addEventListener("click", () => {
        pastoralDirectoryState.viewMode = "cards";
        renderPastorsDirectory();
      });
      btnViewTable.addEventListener("click", () => {
        pastoralDirectoryState.viewMode = "table";
        renderPastorsDirectory();
      });
    }

    const btnReset = document.getElementById("btnResetPastoralFilters");
    if (btnReset) {
      btnReset.addEventListener("click", () => {
        pastoralDirectoryState.search = "";
        pastoralDirectoryState.category = "all";
        pastoralDirectoryState.churchId = "all";
        renderPastorsDirectory();
      });
    }

    const btnOpenUpgrade = document.getElementById("btnOpenMinisterialUpgrade");
    if (btnOpenUpgrade) {
      btnOpenUpgrade.addEventListener("click", () => {
        openMinisterialUpgradeModal();
      });
    }

    const btnOpenAdd = document.getElementById("btnOpenAddPastoralLeader");
    if (btnOpenAdd) {
      btnOpenAdd.addEventListener("click", () => {
        openAddPastoralLeaderModal();
      });
    }

    const btnEmptyAdd = document.getElementById("btnEmptyAddLeader");
    if (btnEmptyAdd) {
      btnEmptyAdd.addEventListener("click", () => {
        openAddPastoralLeaderModal();
      });
    }
  }

  // Helper to re-render the pastoral directory or active portal view immediately without page refresh
  function refreshPastoralDirectoryOrActiveView() {
    if (typeof window.refreshAllPastorSelects === "function") {
      try { window.refreshAllPastorSelects(); } catch (_) {}
    }
    const isPastoralView = (window.activeRoute === "pastorsDirectory") || 
      Boolean(document.getElementById("pastoralDirectorySearchInput") || document.getElementById("btnOpenMinisterialUpgrade") || document.getElementById("btnOpenAddPastoralLeader"));
    
    if (isPastoralView) {
      renderPastorsDirectory();
    } else if (window.activeRoute === "members" && typeof window.renderMembers === "function") {
      window.renderMembers();
    } else if (typeof window.refreshCurrentRoute === "function") {
      window.refreshCurrentRoute();
    }
  }

  // -------------------------------------------------------------
  // Add Pastoral Leader / Coordinator Modal Dialog
  // -------------------------------------------------------------

  function ensureAddPastoralLeaderModal() {
    let modal = document.getElementById("addPastoralLeaderModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "addPastoralLeaderModal";
      modal.className = "modal fade";
      modal.setAttribute("tabindex", "-1");
      modal.setAttribute("aria-hidden", "true");
      modal.style.zIndex = "1086";
      modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content quick-entity-modal-card shadow-lg border-0">
            <div class="modal-header border-bottom border-warning-subtle py-3" style="background: linear-gradient(135deg, rgba(217, 119, 6, 0.15), rgba(15, 23, 42, 0.95));">
              <div class="d-flex align-items-center gap-2">
                <div class="p-2 rounded-circle bg-warning text-dark"><i class="bi bi-person-plus-fill fs-5"></i></div>
                <div>
                  <h5 class="modal-title mb-0 fw-bold text-ink" id="addPastoralLeaderModalTitle">Adicionar Ministro / Líder</h5>
                  <small class="text-secondary" id="addPastoralLeaderModalSubtitle">Pastor, Coordenador de Igreja Local ou Diácono</small>
                </div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <form id="addPastoralLeaderForm" novalidate>
              <div class="modal-body p-4" id="addPastoralLeaderModalBody"></div>
              <div class="modal-footer border-top py-3 d-flex justify-content-between">
                <button type="button" class="btn btn-outline-glass btn-touch" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-ce-gold btn-touch fw-bold" id="btnSubmitAddPastoralLeader">
                  <i class="bi bi-check-circle-fill me-1.5"></i>Registar Ministro
                </button>
              </div>
            </form>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("show.bs.modal", () => {
        setTimeout(() => {
          const backdrops = document.querySelectorAll(".modal-backdrop");
          if (backdrops.length) {
            backdrops[backdrops.length - 1].style.zIndex = "1080";
          }
        }, 10);
      });

      modal.addEventListener("hidden.bs.modal", () => {
        const otherModals = document.querySelectorAll(".modal.show");
        if (otherModals.length > 0) {
          document.body.classList.add("modal-open");
        }
      });
    }
    return modal;
  }

  function openAddPastoralLeaderModal(prefill = {}) {
    const modalEl = ensureAddPastoralLeaderModal();
    const isPt = isPtLang();
    const churches = (window.state?.churches || []).sort((a, b) => (a.church_name || "").localeCompare(b.church_name || ""));
    const members = (window.state?.members || []).slice(0, 500);

    const titleEl = document.getElementById("addPastoralLeaderModalTitle");
    if (titleEl) {
      titleEl.textContent = isPt ? "Adicionar Novo Ministro / Líder" : "Add New Minister / Leader";
    }

    const defaultTitle = prefill.title || "Pastor";
    const defaultRole = prefill.role || (defaultTitle.includes("Pastor") ? "Pastor da Igreja Local" : defaultTitle.includes("Coordenad") ? "Coordenador da Igreja Local" : "Diácono");

    const body = document.getElementById("addPastoralLeaderModalBody");
    body.innerHTML = `
      <input type="hidden" name="linked_member_id" id="addLeaderLinkedMemberId" value="${escapeAttr(prefill.memberId || "")}">

      <!-- Quick Option: Link existing member -->
      <div class="mb-3 p-3 rounded-2 border bg-body-tertiary">
        <label class="form-label small fw-bold text-ink mb-1 d-flex align-items-center justify-content-between">
          <span><i class="bi bi-person-check text-info me-1"></i>${isPt ? "Vincular a Membro Existente (Opcional)" : "Link to Existing Member (Optional)"}</span>
          <span class="badge bg-secondary-subtle text-secondary" style="font-size: 0.7rem;">${isPt ? "Preenchimento Automático" : "Auto-fill"}</span>
        </label>
        <select class="form-select form-select-sm" id="addLeaderCandidateSelect">
          <option value="">${isPt ? "-- Seleccione para pré-preencher dados de membro existente --" : "-- Select to pre-fill from an existing member --"}</option>
          ${members.map((m) => {
            const name = [m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name || "Membro";
            const currentTitle = m.tratamento || m.title || "Membro";
            const phone = m.primary_phone || m.telefone || "";
            const email = m.email || "";
            const chId = m.church_id || "";
            return `<option value="${escapeAttr(m.id)}" data-name="${escapeAttr(name)}" data-phone="${escapeAttr(phone)}" data-email="${escapeAttr(email)}" data-church="${escapeAttr(chId)}" data-title="${escapeAttr(currentTitle)}">${escapeHtml(name)} — ${escapeHtml(currentTitle)}</option>`;
          }).join("")}
        </select>
        <div class="small text-muted mt-1" id="addLeaderCandidateInfo" style="display:none;"></div>
      </div>

      <div class="row g-3">
        <!-- Ecclesiastical Title -->
        <div class="col-md-5">
          <label class="form-label fw-bold text-ink"><i class="bi bi-award text-warning me-1"></i>${isPt ? "Título Eclesiástico *" : "Ecclesiastical Title *"}</label>
          <select name="title" class="form-select border-warning" id="addLeaderTitleSelect" required>
            <option value="Pastor" ${defaultTitle === "Pastor" ? "selected" : ""}>Pastor</option>
            <option value="Pastora" ${defaultTitle === "Pastora" ? "selected" : ""}>Pastora</option>
            <option value="Pastor do Grupo" ${defaultTitle === "Pastor do Grupo" ? "selected" : ""}>Pastor do Grupo</option>
            <option value="Pastor Titular" ${defaultTitle === "Pastor Titular" ? "selected" : ""}>Pastor Titular</option>
            <option value="Coordenador" ${defaultTitle === "Coordenador" ? "selected" : ""}>Coordenador (Líder Local)</option>
            <option value="Coordenadora" ${defaultTitle === "Coordenadora" ? "selected" : ""}>Coordenadora (Líder Local)</option>
            <option value="Diácono" ${defaultTitle === "Diácono" ? "selected" : ""}>Diácono</option>
            <option value="Diaconisa" ${defaultTitle === "Diaconisa" ? "selected" : ""}>Diaconisa</option>
            <option value="Evangelista" ${defaultTitle === "Evangelista" ? "selected" : ""}>Evangelista</option>
          </select>
        </div>

        <!-- Full Name -->
        <div class="col-md-7">
          <label class="form-label fw-bold text-ink">${isPt ? "Nome Completo (sem título) *" : "Full Name (without title) *"}</label>
          <input type="text" name="name" class="form-control" id="addLeaderNameInput" value="${escapeAttr(prefill.name || "")}" required placeholder="Ex.: Valdemiro Machava">
        </div>

        <!-- Assigned Church -->
        <div class="col-md-7">
          <label class="form-label fw-bold text-ink"><i class="bi bi-geo-alt-fill text-danger me-1"></i>${isPt ? "Igreja Local de Atribuição *" : "Assigned Local Church *"}</label>
          <select name="church_id" class="form-select" id="addLeaderChurchSelect" required>
            <option value="">${isPt ? "-- Seleccione a Congregação --" : "-- Select Congregation --"}</option>
            ${churches.map((c) => `<option value="${escapeAttr(c.id)}" ${String(c.id) === String(prefill.churchId || "") ? "selected" : ""}>${escapeHtml(c.church_name || c.public_name)}</option>`).join("")}
          </select>
        </div>

        <!-- Role / Function -->
        <div class="col-md-5">
          <label class="form-label fw-semibold text-secondary">${isPt ? "Cargo / Função Ministerial" : "Ministerial Role / Title"}</label>
          <input type="text" name="role" class="form-control" id="addLeaderRoleInput" value="${escapeAttr(defaultRole)}" placeholder="Ex.: Pastor da Igreja Local, Coordenador">
        </div>

        <!-- Head / Titular Toggle -->
        <div class="col-12">
          <div class="form-check form-switch p-2 ps-5 rounded-2 bg-body-tertiary border">
            <input class="form-check-input ms-n5" type="checkbox" name="is_head" id="addLeaderIsHead" value="1" ${prefill.isHead ? "checked" : ""}>
            <label class="form-check-label fw-bold text-ink" for="addLeaderIsHead">
              <i class="bi bi-star-fill text-warning me-1"></i>${isPt ? "Pastor / Líder Titular (Pastor-in-Charge da Igreja)" : "Pastor-in-Charge / Head of Church"}
            </label>
            <div class="small text-secondary">${isPt ? "Define este ministro como o pastor responsável oficial da congregação seleccionada." : "Designates this minister as the official pastor-in-charge of the selected church."}</div>
          </div>
        </div>

        <!-- Contact Phone and Email -->
        <div class="col-md-6">
          <label class="form-label fw-semibold text-secondary"><i class="bi bi-telephone me-1"></i>${isPt ? "Telefone / WhatsApp" : "Phone / WhatsApp"}</label>
          <input type="tel" name="phone" class="form-control" id="addLeaderPhoneInput" value="${escapeAttr(prefill.phone || "")}" placeholder="+258 84 ...">
        </div>

        <div class="col-md-6">
          <label class="form-label fw-semibold text-secondary"><i class="bi bi-envelope me-1"></i>Email</label>
          <input type="email" name="email" class="form-control" id="addLeaderEmailInput" value="${escapeAttr(prefill.email || "")}" placeholder="pastor@embaixadadecristo.org">
        </div>

        <!-- Ordination Details -->
        <div class="col-md-6">
          <label class="form-label fw-semibold text-secondary"><i class="bi bi-calendar-event me-1"></i>${isPt ? "Data de Consagração / Nomeação" : "Ordination / Appointment Date"}</label>
          <input type="date" name="ordination_date" class="form-control" value="${escapeAttr(prefill.ordinationDate || "")}">
        </div>

        <div class="col-md-6">
          <label class="form-label fw-semibold text-secondary"><i class="bi bi-person-check me-1"></i>${isPt ? "Ordenado / Designado Por" : "Ordained / Appointed By"}</label>
          <input type="text" name="ordained_by" class="form-control" value="${escapeAttr(prefill.ordainedBy || "")}" placeholder="Ex.: Pastor Chris Oyakhilome, Pastor Kene Ume">
        </div>

        <!-- Notes -->
        <div class="col-12">
          <label class="form-label fw-semibold text-secondary">${isPt ? "Notas Ministeriais / Histórico" : "Ministerial Notes / History"}</label>
          <textarea name="notes" class="form-control" rows="2" placeholder="${isPt ? "Observações, data de chegada, histórico pastoral..." : "Ministerial notes, history..."}">${escapeHtml(prefill.notes || "")}</textarea>
        </div>
      </div>
    `;

    // Dynamic role suggestion on title change
    const titleSelect = document.getElementById("addLeaderTitleSelect");
    const roleInput = document.getElementById("addLeaderRoleInput");
    const isHeadCheckbox = document.getElementById("addLeaderIsHead");
    if (titleSelect && roleInput) {
      titleSelect.addEventListener("change", (e) => {
        const t = e.target.value;
        if (t.includes("Pastor Titular")) {
          roleInput.value = "Pastor Titular da Igreja";
          if (isHeadCheckbox) isHeadCheckbox.checked = true;
        } else if (t.includes("Pastor do Grupo")) {
          roleInput.value = "Pastor do Grupo & Sede";
          if (isHeadCheckbox) isHeadCheckbox.checked = true;
        } else if (t.includes("Pastor") || t.includes("Pastora")) {
          roleInput.value = "Pastor da Igreja Local";
        } else if (t.includes("Coordenad")) {
          roleInput.value = "Coordenador da Igreja Local";
        } else if (t.includes("Diácono") || t.includes("Diaconisa")) {
          roleInput.value = "Diácono";
        } else if (t.includes("Evangelista")) {
          roleInput.value = "Evangelista";
        }
      });
    }

    // Auto-populate when member candidate is picked
    const candidateSelect = document.getElementById("addLeaderCandidateSelect");
    const linkedMemberInput = document.getElementById("addLeaderLinkedMemberId");
    const nameInput = document.getElementById("addLeaderNameInput");
    const phoneInput = document.getElementById("addLeaderPhoneInput");
    const emailInput = document.getElementById("addLeaderEmailInput");
    const churchSelect = document.getElementById("addLeaderChurchSelect");
    const candidateInfo = document.getElementById("addLeaderCandidateInfo");

    if (candidateSelect) {
      candidateSelect.addEventListener("change", (e) => {
        const opt = e.target.selectedOptions[0];
        if (!opt || !opt.value) {
          if (linkedMemberInput) linkedMemberInput.value = "";
          if (candidateInfo) candidateInfo.style.display = "none";
          return;
        }
        if (linkedMemberInput) linkedMemberInput.value = opt.value;
        if (nameInput && opt.dataset.name) nameInput.value = opt.dataset.name;
        if (phoneInput && opt.dataset.phone) phoneInput.value = opt.dataset.phone;
        if (emailInput && opt.dataset.email) emailInput.value = opt.dataset.email;
        if (churchSelect && opt.dataset.church) churchSelect.value = opt.dataset.church;
        if (candidateInfo) {
          candidateInfo.style.display = "block";
          candidateInfo.innerHTML = `<i class="bi bi-check-circle-fill text-success me-1"></i>${isPt ? "Dados pré-preenchidos a partir do membro" : "Pre-filled from member"}: <strong>${escapeHtml(opt.dataset.name)}</strong>`;
        }
      });
    }

    // Wire submit handler
    const form = document.getElementById("addPastoralLeaderForm");
    form.onsubmit = async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById("btnSubmitAddPastoralLeader");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1.5" role="status" aria-hidden="true"></span>${isPt ? "A registar..." : "Saving..."}`;
      }

      try {
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());

        const rawName = String(data.name || "").trim();
        const newCleanName = rawName.replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa|evangelista|irmão|irmã)\s+/i, "").trim();
        const newTitle = String(data.title || "Pastor").trim();
        const newChurchId = data.church_id || "";
        const linkedMemberId = String(data.linked_member_id || "").trim();

        if (!newCleanName) {
          alert(isPt ? "Por favor informe o Nome Completo." : "Please enter the Full Name.");
          return;
        }
        if (!newChurchId) {
          alert(isPt ? "Por favor seleccione a Igreja Local." : "Please select the Local Church.");
          return;
        }

        const targetChurch = churches.find((c) => String(c.id) === String(newChurchId));
        const newChurchName = targetChurch?.church_name || targetChurch?.public_name || "Igreja Local";
        const newRole = data.role || (newTitle.includes("Pastor") ? "Pastor da Igreja Local" : newTitle.includes("Coordenad") ? "Coordenador da Igreja Local" : "Diácono");
        const isHead = form.querySelector('[name="is_head"]')?.checked ?? false;
        const newPhone = data.phone || "";
        const newEmail = data.email || "";
        const newOrdinationDate = data.ordination_date || "";
        const newOrdainedBy = data.ordained_by || "";
        const newNotes = data.notes || "";
        const newCategory = inferEcclesiasticalCategory(newTitle, newRole);

        if (!window.state) window.state = {};
        if (!Array.isArray(window.state.members)) window.state.members = [];

        let memberObj = null;
        if (linkedMemberId) {
          memberObj = window.state.members.find((m) => String(m.id) === linkedMemberId);
        }
        if (!memberObj) {
          const lowerName = newCleanName.toLowerCase().trim();
          memberObj = window.state.members.find((m) => {
            const mName = ([m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name || "").toLowerCase().trim();
            return mName === lowerName;
          });
        }

        const nameParts = newCleanName.split(/\s+/);
        const firstName = nameParts[0] || newCleanName;
        const lastName = nameParts.slice(1).join(" ") || "";

        if (memberObj) {
          memberObj.nome = firstName;
          memberObj.apelido = lastName;
          memberObj.full_name = newCleanName;
          memberObj.tratamento = newTitle;
          memberObj.title = newTitle;
          memberObj.cargo = newRole;
          memberObj.pastor_ministry_role = newRole;
          memberObj.church_id = newChurchId;
          memberObj.igreja = newChurchName;
          memberObj.is_pastor = (newCategory === "pastor");
          memberObj.is_church_pastor = (newCategory === "pastor");
          memberObj.is_church_coordinator = (newCategory === "coordinator");
          memberObj.is_local_church_head = isHead;
          if (newPhone) {
            memberObj.primary_phone = newPhone;
            memberObj.telefone = newPhone;
            memberObj.whatsapp = newPhone;
          }
          if (newEmail) memberObj.email = newEmail;
          if (newOrdinationDate) memberObj.pastor_ordination_date = newOrdinationDate;
          if (newOrdainedBy) memberObj.pastor_ordained_by = newOrdainedBy;
          if (newNotes) memberObj.notas = newNotes;
          memberObj.updated_at = new Date().toISOString();
        } else {
          const newMemberId = (typeof window.generateUuid === "function") ? window.generateUuid() : `m-leader-${Date.now()}`;
          memberObj = {
            id: newMemberId,
            nome: firstName,
            apelido: lastName,
            full_name: newCleanName,
            name: newCleanName,
            tratamento: newTitle,
            title: newTitle,
            cargo: newRole,
            cargo_na_igreja: newRole,
            pastor_ministry_role: newRole,
            church_id: newChurchId,
            igreja: newChurchName,
            is_pastor: (newCategory === "pastor"),
            is_church_pastor: (newCategory === "pastor"),
            is_church_coordinator: (newCategory === "coordinator"),
            is_local_church_head: isHead,
            primary_phone: newPhone,
            telefone: newPhone,
            whatsapp: newPhone,
            email: newEmail,
            pastor_ordination_date: newOrdinationDate,
            pastor_ordained_by: newOrdainedBy,
            status: "Activo",
            notas: newNotes,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          window.state.members.unshift(memberObj);
        }

        // If designated as church head, update church in state
        if (isHead && targetChurch) {
          targetChurch.pastor_in_charge = `${newTitle} ${newCleanName}`;
          targetChurch.updated_at = new Date().toISOString();
        }

        // Record ministerial transition
        const transitionRecord = {
          id: `trans-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          member_id: memberObj.id,
          person_id: memberObj.id,
          person_name: newCleanName,
          previous_title: linkedMemberId ? "Membro" : "Novo Ingresso",
          new_title: newTitle,
          new_category: newCategory,
          church_id: newChurchId,
          church_name: newChurchName,
          appointed_by: newOrdainedBy || (window.activeUser?.name || "Pastor Chris Oyakhilome"),
          notes: newNotes || (isPt ? "Adicionado directamente ao Directório Pastoral" : "Added directly to Pastoral Directory"),
          effective_date: newOrdinationDate || new Date().toISOString().split("T")[0],
          created_at: new Date().toISOString()
        };
        const currentTransitions = getMinisterialTransitions();
        currentTransitions.push(transitionRecord);
        saveTransitions(currentTransitions);

        // Supabase dual-write
        try {
          const client = getSupabaseClient();
          const anonKey = window.__CE_ENV__?.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkxNDU0ODUzLCJleHAiOjIxMDY4MTQ4NTN9.xMLsM1EBKV-hJCWRsYjpXP91ESaq5Msns9FawCVMJh0";
          const baseUrl = window.__CE_ENV__?.VITE_SUPABASE_URL || "https://portal.embaixadadecristo.org/supabase";

          const validMemberData = {
            first_name: firstName,
            last_name: lastName,
            full_name: `${newTitle} ${newCleanName}`.trim(),
            title: newTitle,
            church_id: newChurchId || null,
            church_name: newChurchName || null,
            primary_phone: newPhone || null,
            phone: newPhone || null,
            email: newEmail || null,
            status: "Active",
            updated_at: new Date().toISOString()
          };
          if (newNotes) validMemberData.notes = newNotes;

          if (linkedMemberId) {
            if (client && typeof client.from === "function") {
              await client.from("members").update(validMemberData).eq("id", memberObj.id).catch(() => null);
            }
            if (typeof fetch === "function") {
              await fetch(`${baseUrl}/rest/v1/members?id=eq.${memberObj.id}`, {
                method: "PATCH",
                headers: {
                  apikey: anonKey,
                  Authorization: `Bearer ${anonKey}`,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify(validMemberData)
              }).catch(() => null);
            }
          } else {
            const insertPayload = {
              ...validMemberData,
              id: memberObj.id,
              created_at: new Date().toISOString()
            };
            if (client && typeof client.from === "function") {
              await client.from("members").insert([insertPayload]).catch(() => null);
            }
            if (typeof fetch === "function") {
              await fetch(`${baseUrl}/rest/v1/members`, {
                method: "POST",
                headers: {
                  apikey: anonKey,
                  Authorization: `Bearer ${anonKey}`,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify(insertPayload)
              }).catch(() => null);
            }
          }

          if (isHead && targetChurch && targetChurch.id) {
            const clearedRaw = typeof localStorage !== "undefined" ? (localStorage.getItem("ce-pastoral:cleared-churches") || "") : "";
            if (clearedRaw.includes(String(targetChurch.id))) {
              const clearedList = clearedRaw.split(",").filter((id) => id !== String(targetChurch.id));
              localStorage.setItem("ce-pastoral:cleared-churches", clearedList.join(","));
            }
            if (client && typeof client.from === "function") {
              await client.from("churches").update({
                pastor_in_charge: `${newTitle} ${newCleanName}`,
                updated_at: new Date().toISOString()
              }).eq("id", targetChurch.id).catch(() => null);
            }
          }
        } catch (dbErr) {
          console.warn("[PastoralDirectory] Supabase add sync error:", dbErr);
        }

        // Close modal
        bootstrap.Modal.getInstance(modalEl)?.hide();

        // Toast notification
        const toastMsg = isPt
          ? `✔ ${newTitle} ${newCleanName} registado(a) no Directório Pastoral com sucesso!`
          : `✔ ${newTitle} ${newCleanName} added to Pastoral Directory successfully!`;

        if (typeof window.showToast === "function") {
          window.showToast(toastMsg, "success");
        } else {
          alert(toastMsg);
        }

        // Refresh directory immediately
        refreshPastoralDirectoryOrActiveView();

      } catch (err) {
        console.error("[PastoralDirectory] Add leader error:", err);
        alert(isPt ? `Erro ao registar ministro: ${err.message}` : `Error: ${err.message}`);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `<i class="bi bi-check-circle-fill me-1.5"></i>Registar Ministro`;
        }
      }
    };

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  // -------------------------------------------------------------
  // Edit Pastoral Leader / Coordinator Modal Dialog
  // -------------------------------------------------------------

  function ensureEditPastoralLeaderModal() {
    let modal = document.getElementById("editPastoralLeaderModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "editPastoralLeaderModal";
      modal.className = "modal fade";
      modal.setAttribute("tabindex", "-1");
      modal.setAttribute("aria-hidden", "true");
      modal.style.zIndex = "1086";
      modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content quick-entity-modal-card shadow-lg border-0">
            <div class="modal-header border-bottom border-warning-subtle py-3" style="background: linear-gradient(135deg, rgba(217, 119, 6, 0.15), rgba(15, 23, 42, 0.9));">
              <div class="d-flex align-items-center gap-2">
                <div class="p-2 rounded-circle bg-warning text-dark"><i class="bi bi-pencil-square fs-5"></i></div>
                <div>
                  <h5 class="modal-title mb-0 fw-bold text-ink" id="editPastoralLeaderModalTitle">Editar Dados do Ministro</h5>
                  <small class="text-secondary" id="editPastoralLeaderModalSubtitle">Actualizar dados eclesiásticos, congregação e contactos</small>
                </div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <form id="editPastoralLeaderForm" novalidate>
              <div class="modal-body p-4" id="editPastoralLeaderModalBody"></div>
              <div class="modal-footer border-top py-3 d-flex justify-content-between">
                <button type="button" class="btn btn-outline-glass btn-touch" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-ce-gold btn-touch fw-bold" id="btnSubmitEditPastoralLeader">
                  <i class="bi bi-check-circle-fill me-1.5"></i>Guardar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("show.bs.modal", () => {
        setTimeout(() => {
          const backdrops = document.querySelectorAll(".modal-backdrop");
          if (backdrops.length) {
            backdrops[backdrops.length - 1].style.zIndex = "1080";
          }
        }, 10);
      });

      modal.addEventListener("hidden.bs.modal", () => {
        const otherModals = document.querySelectorAll(".modal.show");
        if (otherModals.length > 0) {
          document.body.classList.add("modal-open");
        }
      });
    }
    return modal;
  }

  function openEditPastoralLeaderModal(target = {}) {
    if (typeof target === "string") {
      target = { id: target };
    }
    const modalEl = ensureEditPastoralLeaderModal();
    const isPt = isPtLang();
    const allLeaders = getPastoralDirectoryList();
    const targetId = String(target.id || target.memberId || target.userId || "").trim();
    const targetName = String(target.name || target.fullName || "").toLowerCase().trim();

    // Find the leader record
    let leader = allLeaders.find((l) => 
      (targetId && (String(l.id) === targetId || String(l.memberId) === targetId || String(l.userId) === targetId)) ||
      (targetName && (l.fullName.toLowerCase() === targetName || l.fullName.toLowerCase().includes(targetName) || targetName.includes(l.fullName.toLowerCase())))
    );

    if (!leader && targetId) {
      // Fallback search in members or users or churches
      const m = (window.state?.members || []).find((m) => String(m.id) === targetId);
      if (m) {
        const fullName = [m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name;
        leader = {
          id: m.id,
          memberId: m.id,
          fullName: fullName.replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa)\s+/i, ""),
          title: m.tratamento || m.title || "Pastor",
          category: inferEcclesiasticalCategory(m.tratamento || m.title, m.cargo),
          role: m.cargo || m.pastor_ministry_role || "Pastor da Igreja Local",
          churchId: m.church_id || "",
          phone: m.primary_phone || m.telefone || "",
          email: m.email || "",
          ordinationDate: m.pastor_ordination_date || "",
          ordainedBy: m.pastor_ordained_by || "",
          isHead: Boolean(m.is_local_church_head || m.is_church_pastor),
          status: m.status || "Activo",
          notes: m.notas || ""
        };
      } else {
        const u = (window.state?.users || []).find((u) => String(u.id) === targetId);
        if (u) {
          const fullName = u.name || u.full_name || u.email || "Utilizador";
          leader = {
            id: u.id,
            memberId: null,
            userId: u.id,
            fullName: fullName.replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa)\s+/i, ""),
            title: u.tratamento || u.title || "Pastor",
            category: inferEcclesiasticalCategory(u.tratamento || u.title, u.role),
            role: u.role || "Pastor",
            churchId: u.church_id || "",
            phone: u.phone || u.telefone || "",
            email: u.email || "",
            ordinationDate: u.ordination_date || "",
            ordainedBy: u.ordained_by || "",
            isHead: Boolean(u.role?.includes("Pastor")),
            status: u.status || "Activo",
            notes: ""
          };
        } else if (targetId.startsWith("church-head-")) {
          const chId = targetId.replace("church-head-", "");
          const c = (window.state?.churches || []).find((c) => String(c.id) === chId);
          if (c && c.pastor_in_charge) {
            const pic = c.pastor_in_charge;
            const cleanName = pic.replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa|evangelista|irmão|irmã)\s+/i, "").trim();
            const cat = inferEcclesiasticalCategory(pic, "");
            const titleMatch = pic.match(/^(pastora|pastor|coordenadora|coordenador|diaconisa|diácono)/i);
            const title = titleMatch ? titleMatch[1] : (cat === "coordinator" ? "Coordenador" : "Pastor");
            leader = {
              id: targetId,
              memberId: null,
              userId: null,
              fullName: cleanName,
              title: title.charAt(0).toUpperCase() + title.slice(1).toLowerCase(),
              category: cat !== "other" ? cat : "pastor",
              role: cat === "coordinator" ? "Coordenador da Igreja Local" : "Pastor da Igreja Local",
              churchId: c.id,
              phone: c.phone_primary || "",
              email: c.email || "",
              ordinationDate: "",
              ordainedBy: "",
              isHead: true,
              status: "Activo",
              notes: ""
            };
          }
        }
      }
    }

    if (!leader) {
      alert(isPt ? "Registo do ministro não encontrado." : "Leader record not found.");
      return;
    }

    const churches = (window.state?.churches || []).sort((a, b) => (a.church_name || "").localeCompare(b.church_name || ""));

    const titleEl = document.getElementById("editPastoralLeaderModalTitle");
    if (titleEl) {
      titleEl.textContent = isPt ? `Editar Dados: ${leader.title} ${leader.fullName}` : `Edit Details: ${leader.title} ${leader.fullName}`;
    }

    const body = document.getElementById("editPastoralLeaderModalBody");
    body.innerHTML = `
      <input type="hidden" name="leader_id" value="${escapeAttr(leader.id)}">
      <input type="hidden" name="member_id" value="${escapeAttr(leader.memberId || "")}">
      <input type="hidden" name="user_id" value="${escapeAttr(leader.userId || "")}">

      <div class="row g-3">
        <!-- Title and Name -->
        <div class="col-md-5">
          <label class="form-label fw-bold text-ink"><i class="bi bi-award text-warning me-1"></i>${isPt ? "Título Eclesiástico *" : "Ecclesiastical Title *"}</label>
          <select name="title" class="form-select" id="editLeaderTitleSelect" required>
            <option value="Pastor" ${leader.title === "Pastor" ? "selected" : ""}>Pastor</option>
            <option value="Pastora" ${leader.title === "Pastora" ? "selected" : ""}>Pastora</option>
            <option value="Pastor do Grupo" ${leader.title === "Pastor do Grupo" ? "selected" : ""}>Pastor do Grupo</option>
            <option value="Pastor Titular" ${leader.title === "Pastor Titular" ? "selected" : ""}>Pastor Titular</option>
            <option value="Coordenador" ${leader.title === "Coordenador" ? "selected" : ""}>Coordenador (Líder Local)</option>
            <option value="Coordenadora" ${leader.title === "Coordenadora" ? "selected" : ""}>Coordenadora (Líder Local)</option>
            <option value="Diácono" ${leader.title === "Diácono" ? "selected" : ""}>Diácono</option>
            <option value="Diaconisa" ${leader.title === "Diaconisa" ? "selected" : ""}>Diaconisa</option>
            <option value="Evangelista" ${leader.title === "Evangelista" ? "selected" : ""}>Evangelista</option>
          </select>
        </div>

        <div class="col-md-7">
          <label class="form-label fw-bold text-ink">${isPt ? "Nome Completo (sem título) *" : "Full Name (without title) *"}</label>
          <input type="text" name="name" class="form-control" value="${escapeAttr(leader.fullName)}" required placeholder="Ex.: Valdemiro Machava">
        </div>

        <!-- Assigned Church -->
        <div class="col-md-7">
          <label class="form-label fw-bold text-ink"><i class="bi bi-geo-alt-fill text-danger me-1"></i>${isPt ? "Igreja Local de Atribuição *" : "Assigned Local Church *"}</label>
          <select name="church_id" class="form-select" id="editLeaderChurchSelect" required>
            <option value="">${isPt ? "-- Seleccione a Congregação --" : "-- Select Congregation --"}</option>
            ${churches.map((c) => `<option value="${escapeAttr(c.id)}" ${String(c.id) === String(leader.churchId) ? "selected" : ""}>${escapeHtml(c.church_name || c.public_name)}</option>`).join("")}
          </select>
        </div>

        <!-- Role / Function -->
        <div class="col-md-5">
          <label class="form-label fw-semibold text-secondary">${isPt ? "Cargo / Função Ministerial" : "Ministerial Role / Title"}</label>
          <input type="text" name="role" class="form-control" value="${escapeAttr(leader.role || "")}" placeholder="Ex.: Pastor da Igreja Local, Coordenador">
        </div>

        <!-- Head / Titular Toggle -->
        <div class="col-12">
          <div class="form-check form-switch p-2 ps-5 rounded-2 bg-body-tertiary border">
            <input class="form-check-input ms-n5" type="checkbox" name="is_head" id="editLeaderIsHead" value="1" ${leader.isHead ? "checked" : ""}>
            <label class="form-check-label fw-bold text-ink" for="editLeaderIsHead">
              <i class="bi bi-star-fill text-warning me-1"></i>${isPt ? "Pastor / Líder Titular (Pastor-in-Charge da Igreja)" : "Pastor-in-Charge / Head of Church"}
            </label>
            <div class="small text-secondary">${isPt ? "Define este ministro como o pastor responsável atribuído ao registo da congregação seleccionada." : "Sets this minister as the official pastor-in-charge of the selected church."}</div>
          </div>
        </div>

        <!-- Contact Phone and Email -->
        <div class="col-md-6">
          <label class="form-label fw-semibold text-secondary"><i class="bi bi-telephone me-1"></i>${isPt ? "Telefone / WhatsApp" : "Phone / WhatsApp"}</label>
          <input type="tel" name="phone" class="form-control" value="${escapeAttr(leader.phone || "")}" placeholder="+258 84 000 0000">
        </div>

        <div class="col-md-6">
          <label class="form-label fw-semibold text-secondary"><i class="bi bi-envelope me-1"></i>${isPt ? "Email" : "Email"}</label>
          <input type="email" name="email" class="form-control" value="${escapeAttr(leader.email || "")}" placeholder="pastor@embaixadadecristo.org">
        </div>

        <!-- Ordination Date and Ordained By -->
        <div class="col-md-6">
          <label class="form-label small text-secondary">${isPt ? "Data ou Ano de Consagração / Ordenação" : "Ordination Date or Year"}</label>
          <input type="text" name="ordination_date" class="form-control form-control-sm" value="${escapeAttr(leader.ordinationDate || leader.ordinationYear || "")}" placeholder="Ex.: 2024-06-15 ou 2024">
        </div>

        <div class="col-md-6">
          <label class="form-label small text-secondary">${isPt ? "Consagrado / Ordenado Por" : "Ordained / Appointed By"}</label>
          <input type="text" name="ordained_by" class="form-control form-control-sm" value="${escapeAttr(leader.ordainedBy || "")}" placeholder="Ex.: Pastor Kene Ume">
        </div>

        <!-- Status -->
        <div class="col-md-6">
          <label class="form-label small text-secondary">${isPt ? "Estado / Situação Ministerial" : "Status"}</label>
          <select name="status" class="form-select form-select-sm">
            <option value="Activo" ${leader.status === "Activo" ? "selected" : ""}>Activo</option>
            <option value="Em Transição" ${leader.status === "Em Transição" ? "selected" : ""}>Em Transição</option>
            <option value="Inactivo" ${leader.status === "Inactivo" ? "selected" : ""}>Inactivo</option>
          </select>
        </div>

        <!-- Notes -->
        <div class="col-12">
          <label class="form-label small text-secondary">${isPt ? "Notas / Observações" : "Notes / Remarks"}</label>
          <textarea name="notes" class="form-control form-control-sm" rows="2" placeholder="${isPt ? "Observações sobre a actuação ou nomeação pastoral..." : "Notes..."}">${escapeHtml(leader.notes || "")}</textarea>
        </div>
      </div>
    `;

    // Form submission handler
    const form = document.getElementById("editPastoralLeaderForm");
    form.onsubmit = async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById("btnSubmitEditPastoralLeader");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1.5"></span>${isPt ? "A guardar alterações..." : "Saving..."}`;
      }

      try {
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());

        const newTitle = String(data.title || "Pastor").trim();
        const newCleanName = String(data.name || "").trim().replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa)\s+/i, "");
        if (!newCleanName) {
          alert(isPt ? "Por favor informe o nome do ministro." : "Please enter the minister name.");
          return;
        }

        const newFormattedName = `${newTitle} ${newCleanName}`.trim();
        const newChurchId = data.church_id || "";
        const targetChurch = churches.find((c) => String(c.id) === String(newChurchId));
        const newChurchName = targetChurch?.church_name || targetChurch?.public_name || "Igreja Local";
        const newRole = data.role || (newTitle.includes("Pastor") ? "Pastor da Igreja Local" : newTitle.includes("Coordenad") ? "Coordenador da Igreja Local" : "Diácono");
        const isHead = form.querySelector('[name="is_head"]')?.checked ?? false;
        const newPhone = data.phone || "";
        const newEmail = data.email || "";
        const newOrdinationDate = data.ordination_date || "";
        const newOrdainedBy = data.ordained_by || "";
        const newStatus = data.status || "Activo";
        const newNotes = data.notes || "";
        const newCategory = inferEcclesiasticalCategory(newTitle, newRole);

        // 1. Update matching member in state.members (or create if not present, so they NEVER cease to exist in members)
        if (!window.state) window.state = {};
        if (!Array.isArray(window.state.members)) window.state.members = [];

        let memberObj = null;
        if (leader.memberId) {
          memberObj = window.state.members.find((m) => String(m.id) === String(leader.memberId));
        }
        if (!memberObj) {
          const oldNameLower = leader.fullName.toLowerCase().trim();
          memberObj = window.state.members.find((m) => {
            const mName = ([m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name || "").toLowerCase().trim();
            return mName === oldNameLower || mName.includes(oldNameLower) || oldNameLower.includes(mName);
          });
        }

        const nameParts = newCleanName.split(/\s+/);
        const firstName = nameParts[0] || newCleanName;
        const lastName = nameParts.slice(1).join(" ") || "";

        if (memberObj) {
          memberObj.nome = firstName;
          memberObj.apelido = lastName;
          memberObj.full_name = newCleanName;
          memberObj.tratamento = newTitle;
          memberObj.title = newTitle;
          memberObj.cargo = newRole;
          memberObj.pastor_ministry_role = newRole;
          memberObj.church_id = newChurchId;
          memberObj.igreja = newChurchName;
          memberObj.is_pastor = (newCategory === "pastor");
          memberObj.is_church_pastor = (newCategory === "pastor");
          memberObj.is_church_coordinator = (newCategory === "coordinator");
          memberObj.is_local_church_head = isHead;
          if (newPhone) {
            memberObj.primary_phone = newPhone;
            memberObj.telefone = newPhone;
            memberObj.whatsapp = newPhone;
          }
          if (newEmail) memberObj.email = newEmail;
          if (newOrdinationDate) memberObj.pastor_ordination_date = newOrdinationDate;
          if (newOrdainedBy) memberObj.pastor_ordained_by = newOrdainedBy;
          memberObj.status = newStatus;
          if (newNotes) memberObj.notas = newNotes;
        } else {
          // Register as member so they ALWAYS exist in members
          const newMemberId = (typeof window.generateUuid === "function") ? window.generateUuid() : `m-leader-${Date.now()}`;
          const createdMember = {
            id: newMemberId,
            nome: firstName,
            apelido: lastName,
            full_name: newCleanName,
            tratamento: newTitle,
            title: newTitle,
            cargo: newRole,
            pastor_ministry_role: newRole,
            church_id: newChurchId,
            igreja: newChurchName,
            is_pastor: (newCategory === "pastor"),
            is_church_pastor: (newCategory === "pastor"),
            is_church_coordinator: (newCategory === "coordinator"),
            is_local_church_head: isHead,
            primary_phone: newPhone,
            telefone: newPhone,
            whatsapp: newPhone,
            email: newEmail,
            pastor_ordination_date: newOrdinationDate,
            pastor_ordained_by: newOrdainedBy,
            status: newStatus,
            notas: newNotes,
            created_at: new Date().toISOString()
          };
          window.state.members.unshift(createdMember);
        }

        // 2. Update linked user account if exists
        if (Array.isArray(window.state.users)) {
          let userObj = null;
          if (leader.userId) {
            userObj = window.state.users.find((u) => String(u.id) === String(leader.userId));
          }
          if (!userObj) {
            const oldNameLower = leader.fullName.toLowerCase().trim();
            userObj = window.state.users.find((u) => (u.name || u.full_name || "").toLowerCase().trim() === oldNameLower);
          }
          if (userObj) {
            userObj.name = newCleanName;
            userObj.title = newTitle;
            userObj.tratamento = newTitle;
            if (newChurchId) userObj.church_id = newChurchId;
            if (newPhone) userObj.phone = newPhone;
            if (newEmail) userObj.email = newEmail;
            userObj.status = newStatus;
          }
        }

        // 3. Update church pastor_in_charge if designated as head
        if (targetChurch && isHead) {
          targetChurch.pastor_in_charge = newFormattedName;
          const clearedRaw = typeof localStorage !== "undefined" ? (localStorage.getItem("ce-pastoral:cleared-churches") || "") : "";
          if (clearedRaw.includes(String(targetChurch.id))) {
            const clearedList = clearedRaw.split(",").filter((id) => id !== String(targetChurch.id));
            localStorage.setItem("ce-pastoral:cleared-churches", clearedList.join(","));
          }
        } else if (targetChurch && targetChurch.pastor_in_charge) {
          const oldNameLower = leader.fullName.toLowerCase();
          if (targetChurch.pastor_in_charge.toLowerCase().includes(oldNameLower)) {
            targetChurch.pastor_in_charge = newFormattedName;
          }
        }

        // 4. Save state
        if (typeof window.saveState === "function") {
          window.saveState(`Updated pastoral leader ${newFormattedName}`);
        }

        // 5. Dual-write to Supabase if connected
        try {
          const client = getSupabaseClient();
          const memberIdToUpdate = memberObj?.id || leader.memberId;
          const anonKey = window.__CE_ENV__?.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkxNDU0ODUzLCJleHAiOjIxMDY4MTQ4NTN9.xMLsM1EBKV-hJCWRsYjpXP91ESaq5Msns9FawCVMJh0";
          const baseUrl = window.__CE_ENV__?.VITE_SUPABASE_URL || "https://portal.embaixadadecristo.org/supabase";

          const validMemberData = {
            first_name: firstName,
            last_name: lastName,
            full_name: `${newTitle} ${newCleanName}`.trim(),
            title: newTitle,
            church_id: newChurchId || null,
            church_name: newChurchName || null,
            primary_phone: newPhone || null,
            phone: newPhone || null,
            email: newEmail || null,
            status: newStatus === "Activo" ? "Active" : newStatus,
            updated_at: new Date().toISOString()
          };
          if (newNotes) validMemberData.notes = newNotes;

          if (memberIdToUpdate) {
            if (client && typeof client.from === "function") {
              await client.from("members").update(validMemberData).eq("id", memberIdToUpdate).catch(() => null);
            }
            if (typeof fetch === "function") {
              await fetch(`${baseUrl}/rest/v1/members?id=eq.${memberIdToUpdate}`, {
                method: "PATCH",
                headers: {
                  apikey: anonKey,
                  Authorization: `Bearer ${anonKey}`,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify(validMemberData)
              }).catch(() => null);
            }
          }

          if (targetChurch && isHead && targetChurch.id) {
            if (client && typeof client.from === "function") {
              await client.from("churches").update({
                pastor_in_charge: newFormattedName,
                updated_at: new Date().toISOString()
              }).eq("id", targetChurch.id).catch(() => null);
            }
          }
        } catch (dbErr) {
          console.warn("[PastoralDirectory] Supabase edit sync error:", dbErr);
        }

        // 6. Close modal
        bootstrap.Modal.getInstance(modalEl)?.hide();

        // 7. Toast notification
        const toastMsg = isPt
          ? `✔ Dados de ${newTitle} ${newCleanName} actualizados com sucesso!`
          : `✔ Details for ${newTitle} ${newCleanName} updated successfully!`;

        if (typeof window.showToast === "function") {
          window.showToast(toastMsg, "success");
        } else {
          alert(toastMsg);
        }

        // 8. Re-render directory immediately and refresh any pastor select dropdowns
        refreshPastoralDirectoryOrActiveView();

      } catch (err) {
        console.error("[PastoralDirectory] Edit leader error:", err);
        alert(isPt ? `Erro ao gravar dados: ${err.message}` : `Error: ${err.message}`);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `<i class="bi bi-check-circle-fill me-1.5"></i>Guardar Alterações`;
        }
      }
    };

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  // -------------------------------------------------------------
  // Delete / Dismissal of Pastoral Leader Modal Dialog
  // -------------------------------------------------------------

  function ensureDeletePastoralLeaderModal() {
    let modal = document.getElementById("deletePastoralLeaderModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "deletePastoralLeaderModal";
      modal.className = "modal fade";
      modal.setAttribute("tabindex", "-1");
      modal.setAttribute("aria-hidden", "true");
      modal.style.zIndex = "1088";
      modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content quick-entity-modal-card shadow-lg border-0">
            <div class="modal-header border-bottom border-danger-subtle py-3" style="background: linear-gradient(135deg, rgba(220, 38, 38, 0.15), rgba(15, 23, 42, 0.95));">
              <div class="d-flex align-items-center gap-2">
                <div class="p-2 rounded-circle bg-danger text-white"><i class="bi bi-exclamation-triangle-fill fs-5"></i></div>
                <div>
                  <h5 class="modal-title mb-0 fw-bold text-ink" id="deletePastoralLeaderModalTitle">Remover do Diretório Pastoral</h5>
                  <small class="text-secondary">Desvinculação ou cessação de função eclesiástica</small>
                </div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body p-4" id="deletePastoralLeaderModalBody">
              <!-- Dynamically populated -->
            </div>
            <div class="modal-footer border-top py-3 d-flex justify-content-between">
              <button type="button" class="btn btn-outline-glass btn-touch" data-bs-dismiss="modal">Cancelar</button>
              <button type="button" class="btn btn-danger btn-touch fw-bold" id="btnConfirmDeletePastoralLeader">
                <i class="bi bi-trash3-fill me-1.5"></i>Confirmar Remoção
              </button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("show.bs.modal", () => {
        setTimeout(() => {
          const backdrops = document.querySelectorAll(".modal-backdrop");
          if (backdrops.length) {
            backdrops[backdrops.length - 1].style.zIndex = "1080";
          }
        }, 10);
      });
    }
    return modal;
  }

  function confirmDeletePastoralLeader(leaderId) {
    if (typeof leaderId === "object" && leaderId !== null) {
      leaderId = leaderId.id || leaderId.memberId || leaderId.userId;
    }
    const isPt = isPtLang();
    const allLeaders = getPastoralDirectoryList();
    const targetId = String(leaderId || "").trim();
    let leader = allLeaders.find((l) => 
      String(l.id) === targetId ||
      String(l.memberId) === targetId ||
      String(l.userId) === targetId
    );

    if (!leader && targetId) {
      const m = (window.state?.members || []).find((m) => String(m.id) === targetId);
      if (m) {
        const fullName = [m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name;
        leader = {
          id: m.id,
          memberId: m.id,
          fullName: fullName.replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa)\s+/i, ""),
          title: m.tratamento || m.title || "Pastor",
          category: inferEcclesiasticalCategory(m.tratamento || m.title, m.cargo),
          churchId: m.church_id || "",
          churchName: m.igreja || "Igreja Local"
        };
      } else {
        const u = (window.state?.users || []).find((u) => String(u.id) === targetId);
        if (u) {
          const fullName = u.name || u.full_name || u.email || "Utilizador";
          leader = {
            id: u.id,
            memberId: null,
            userId: u.id,
            fullName: fullName.replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa)\s+/i, ""),
            title: u.tratamento || u.title || "Pastor",
            category: inferEcclesiasticalCategory(u.tratamento || u.title, u.role),
            churchId: u.church_id || "",
            churchName: u.church_name || "Igreja Local"
          };
        } else if (targetId.startsWith("church-head-")) {
          const chId = targetId.replace("church-head-", "");
          const c = (window.state?.churches || []).find((c) => String(c.id) === chId);
          if (c && c.pastor_in_charge) {
            const pic = c.pastor_in_charge;
            const cleanName = pic.replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa|evangelista|irmão|irmã)\s+/i, "").trim();
            const cat = inferEcclesiasticalCategory(pic, "");
            const titleMatch = pic.match(/^(pastora|pastor|coordenadora|coordenador|diaconisa|diácono)/i);
            const title = titleMatch ? titleMatch[1] : "Pastor";
            leader = {
              id: targetId,
              memberId: null,
              userId: null,
              fullName: cleanName,
              title: title.charAt(0).toUpperCase() + title.slice(1).toLowerCase(),
              category: cat !== "other" ? cat : "pastor",
              churchId: c.id,
              churchName: c.church_name || "Igreja Local"
            };
          }
        }
      }
    }

    if (!leader) {
      alert(isPt ? "Ministro não encontrado para remoção." : "Leader record not found for deletion.");
      return;
    }

    const modalEl = ensureDeletePastoralLeaderModal();
    const modalBody = document.getElementById("deletePastoralLeaderModalBody");
    const confirmBtn = document.getElementById("btnConfirmDeletePastoralLeader");

    modalBody.innerHTML = `
      <div class="text-center mb-3">
        <div class="avatar-circle-lg mx-auto mb-2 rounded-circle text-white d-flex align-items-center justify-content-center shadow" style="width: 56px; height: 56px; background: linear-gradient(135deg, #ef4444, #b91c1c); font-size: 1.4rem;">
          <i class="bi bi-person-x-fill"></i>
        </div>
        <h5 class="fw-bold mb-1 text-ink">${escapeHtml(leader.title)} ${escapeHtml(leader.fullName)}</h5>
        <div class="small text-secondary"><i class="bi bi-geo-alt me-1 text-danger"></i>${escapeHtml(leader.churchName || "Igreja Local")}</div>
      </div>

      <div class="alert alert-warning py-2.5 px-3 small border-0 mb-3 d-flex align-items-start gap-2">
        <i class="bi bi-info-circle-fill fs-5 text-warning flex-shrink-0 mt-0.5"></i>
        <div>
          ${isPt 
            ? "Esta acção remove o ministro do <strong>Diretório Pastoral Oficial</strong> e desvincula os títulos/funções clericais. Por padrão, o registo permanece como <strong>Membro Geral</strong> no sistema para integridade histórica."
            : "This action removes the minister from the <strong>Pastoral Directory</strong> and clears clerical titles. By default, the person is preserved as a <strong>General Member</strong> in the system."}
        </div>
      </div>

      <div class="form-check p-3 rounded-2 border bg-body-tertiary mb-2">
        <input class="form-check-input" type="checkbox" id="chkDeleteKeepAsMember" checked>
        <label class="form-check-label small fw-semibold" for="chkDeleteKeepAsMember">
          ${isPt ? "Manter registo como Membro da congregação (Recomendado)" : "Keep record as Church Member (Recommended)"}
        </label>
        <div class="form-text text-muted small ms-4">
          ${isPt ? "O título eclesiástico será alterado para 'Irmão/Irmã', preservando todo o histórico." : "Clerical title will change to 'Brother/Sister', preserving member history."}
        </div>
      </div>

      <div class="form-check p-3 rounded-2 border border-danger-subtle bg-danger-subtle bg-opacity-10">
        <input class="form-check-input" type="checkbox" id="chkDeleteClearChurchHead" ${leader.isHead ? "checked" : ""}>
        <label class="form-check-label small fw-semibold text-danger" for="chkDeleteClearChurchHead">
          ${isPt ? `Desvincular como Responsável Titular de ${escapeHtml(leader.churchName)}` : `Unassign as Church Pastor of ${escapeHtml(leader.churchName)}`}
        </label>
      </div>
    `;

    confirmBtn.onclick = async () => {
      confirmBtn.disabled = true;
      confirmBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1.5" role="status"></span>${isPt ? "A remover..." : "Removing..."}`;

      try {
        const keepAsMember = document.getElementById("chkDeleteKeepAsMember")?.checked ?? true;
        const clearChurchHead = document.getElementById("chkDeleteClearChurchHead")?.checked ?? true;

        // 1. Update/remove from state.members
        if (Array.isArray(window.state?.members)) {
          let memberIdx = -1;
          if (leader.memberId) {
            memberIdx = window.state.members.findIndex((m) => String(m.id) === String(leader.memberId));
          }
          if (memberIdx === -1) {
            const cleanLower = leader.fullName.toLowerCase().trim();
            memberIdx = window.state.members.findIndex((m) => {
              const f = [m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name || "";
              return f.toLowerCase().trim() === cleanLower || f.toLowerCase().includes(cleanLower);
            });
          }

          if (memberIdx !== -1) {
            if (keepAsMember) {
              const m = window.state.members[memberIdx];
              m.tratamento = "Irmão";
              m.title = "Irmão";
              m.cargo = "Membro";
              m.pastor_ministry_role = "";
              m.is_pastor = false;
              m.is_church_pastor = false;
              m.is_church_coordinator = false;
              m.is_local_church_head = false;
            } else {
              window.state.members.splice(memberIdx, 1);
            }
          }
        }

        // 2. Update linked user in state.users
        if (Array.isArray(window.state?.users)) {
          let userObj = null;
          if (leader.userId) {
            userObj = window.state.users.find((u) => String(u.id) === String(leader.userId));
          }
          if (!userObj) {
            const cleanLower = leader.fullName.toLowerCase().trim();
            userObj = window.state.users.find((u) => (u.name || u.full_name || "").toLowerCase().trim() === cleanLower);
          }
          if (userObj) {
            userObj.title = "Irmão";
            userObj.tratamento = "Irmão";
            userObj.is_pastor = false;
            userObj.is_church_coordinator = false;
            if (userObj.role === "Church Pastor" || userObj.role === "Church Coordinator") {
              userObj.role = "Member";
            }
          }
        }

        // 3. Clear pastor_in_charge in target church if applicable and blacklist
        if (clearChurchHead && leader.churchId) {
          const clearedRaw = typeof localStorage !== "undefined" ? (localStorage.getItem("ce-pastoral:cleared-churches") || "") : "";
          const clearedSet = new Set(clearedRaw ? clearedRaw.split(",").filter(Boolean) : []);
          clearedSet.add(String(leader.churchId));
          localStorage.setItem("ce-pastoral:cleared-churches", Array.from(clearedSet).join(","));

          if (Array.isArray(window.state?.churches)) {
            const ch = window.state.churches.find((c) => String(c.id) === String(leader.churchId));
            if (ch) {
              ch.pastor_in_charge = isPt ? "A designar" : "To be appointed";
            }
          }
        }

        // 4. Save state
        if (typeof window.saveState === "function") {
          window.saveState(`Removed pastoral leader ${leader.fullName} from pastoral directory`);
        }

        // 5. Dual-write to Supabase if connected
        try {
          const client = getSupabaseClient();
          const anonKey = window.__CE_ENV__?.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkxNDU0ODUzLCJleHAiOjIxMDY4MTQ4NTN9.xMLsM1EBKV-hJCWRsYjpXP91ESaq5Msns9FawCVMJh0";
          const baseUrl = window.__CE_ENV__?.VITE_SUPABASE_URL || "https://portal.embaixadadecristo.org/supabase";

          if (leader.memberId) {
            if (keepAsMember) {
              const validUpdate = {
                title: "Irmão",
                updated_at: new Date().toISOString()
              };
              if (client && typeof client.from === "function") {
                await client.from("members").update(validUpdate).eq("id", leader.memberId).catch(() => null);
              }
              if (typeof fetch === "function") {
                await fetch(`${baseUrl}/rest/v1/members?id=eq.${leader.memberId}`, {
                  method: "PATCH",
                  headers: {
                    apikey: anonKey,
                    Authorization: `Bearer ${anonKey}`,
                    "Content-Type": "application/json"
                  },
                  body: JSON.stringify(validUpdate)
                }).catch(() => null);
              }
            } else {
              if (client && typeof client.from === "function") {
                await client.from("members").delete().eq("id", leader.memberId).catch(() => null);
              }
              if (typeof fetch === "function") {
                await fetch(`${baseUrl}/rest/v1/members?id=eq.${leader.memberId}`, {
                  method: "DELETE",
                  headers: {
                    apikey: anonKey,
                    Authorization: `Bearer ${anonKey}`
                  }
                }).catch(() => null);
              }
            }
          }

          if (clearChurchHead && leader.churchId) {
            if (client && typeof client.from === "function") {
              await client.from("churches").update({
                pastor_in_charge: isPt ? "A designar" : "To be appointed",
                updated_at: new Date().toISOString()
              }).eq("id", leader.churchId).catch(() => null);
            }
          }
        } catch (dbErr) {
          console.warn("[PastoralDirectory] Supabase delete sync error:", dbErr);
        }

        // 6. Close modal
        bootstrap.Modal.getInstance(modalEl)?.hide();

        // 7. Toast feedback
        const toastMsg = isPt
          ? `✔ ${leader.title} ${leader.fullName} foi removido(a) do Diretório Pastoral com sucesso!`
          : `✔ ${leader.title} ${leader.fullName} was removed from Pastoral Directory!`;

        if (typeof window.showToast === "function") {
          window.showToast(toastMsg, "success");
        } else {
          alert(toastMsg);
        }

        // 8. Refresh dropdowns and active view immediately
        refreshPastoralDirectoryOrActiveView();

      } catch (err) {
        console.error("[PastoralDirectory] Delete error:", err);
        alert(isPt ? `Erro ao remover ministro: ${err.message}` : `Error: ${err.message}`);
      } finally {
        confirmBtn.disabled = false;
        confirmBtn.innerHTML = `<i class="bi bi-trash3-fill me-1.5"></i>Confirmar Remoção`;
      }
    };

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  // -------------------------------------------------------------
  // Ministerial Upgrade / Promotion Modal Dialog
  // -------------------------------------------------------------

  function ensureMinisterialUpgradeModal() {
    let modal = document.getElementById("ministerialUpgradeModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "ministerialUpgradeModal";
      modal.className = "modal fade";
      modal.setAttribute("tabindex", "-1");
      modal.setAttribute("aria-hidden", "true");
      modal.style.zIndex = "1085";
      modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content quick-entity-modal-card shadow-lg border-0">
            <div class="modal-header border-bottom border-warning-subtle py-3" style="background: linear-gradient(135deg, rgba(217, 119, 6, 0.15), rgba(15, 23, 42, 0.9));">
              <div class="d-flex align-items-center gap-2">
                <div class="p-2 rounded-circle bg-warning text-dark"><i class="bi bi-award-fill fs-5"></i></div>
                <div>
                  <h5 class="modal-title mb-0 fw-bold" id="upgradeModalTitle">Evolução Ministerial / Transição de Título</h5>
                  <small class="text-secondary" id="upgradeModalSubtitle">Consagração, Ordenação ou Designação Pastoral</small>
                </div>
              </div>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Fechar"></button>
            </div>
            <form id="ministerialUpgradeForm">
              <div class="modal-body p-4" id="upgradeModalBody">
                <!-- Content injected dynamically -->
              </div>
              <div class="modal-footer border-top py-3 d-flex justify-content-between">
                <button type="button" class="btn btn-outline-glass btn-touch" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-ce-gold btn-touch fw-bold" id="btnSubmitMinisterialUpgrade">
                  <i class="bi bi-check-circle-fill me-1.5"></i>Confirmar Evolução Ministerial
                </button>
              </div>
            </form>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.addEventListener("show.bs.modal", () => {
        setTimeout(() => {
          const backdrops = document.querySelectorAll(".modal-backdrop");
          if (backdrops.length) {
            backdrops[backdrops.length - 1].style.zIndex = "1080";
          }
        }, 10);
      });

      modal.addEventListener("hidden.bs.modal", () => {
        const otherModals = document.querySelectorAll(".modal.show");
        if (otherModals.length > 0) {
          document.body.classList.add("modal-open");
        }
      });
    }
    return modal;
  }

  function openMinisterialUpgradeModal(target = {}) {
    const modalEl = ensureMinisterialUpgradeModal();
    const isPt = isPtLang();
    const members = window.state?.members || [];
    const users = window.state?.users || [];
    const churches = (window.state?.churches || []).sort((a, b) => (a.church_name || "").localeCompare(b.church_name || ""));

    let selectedPerson = null;
    if (target.id) {
      selectedPerson = members.find((m) => String(m.id) === String(target.id)) ||
        users.find((u) => String(u.id) === String(target.id)) || {
          id: target.id,
          name: target.name,
          title: target.title || "Membro",
          church_id: target.churchId || ""
        };
    }

    const currentTitle = target.title || selectedPerson?.tratamento || selectedPerson?.title || "Membro";
    const currentName = target.name || selectedPerson?.full_name || selectedPerson?.nome || "";
    const currentChurchId = target.churchId || selectedPerson?.church_id || "";

    const body = document.getElementById("upgradeModalBody");
    body.innerHTML = `
      <div class="row g-3">
        <!-- Person Selection -->
        <div class="col-12">
          <label class="form-label fw-bold"><i class="bi bi-person-fill text-warning me-1"></i>${isPt ? "Pessoa a Consagrar / Designar *" : "Person to Ordain / Appoint *"}</label>
          ${selectedPerson ? `
            <div class="p-3 rounded-3 border bg-body-tertiary d-flex align-items-center justify-content-between">
              <div>
                <strong class="fs-5 text-ink">${escapeHtml(currentName || "Membro")}</strong>
                <div class="small text-secondary mt-0.5">
                  <span class="badge bg-secondary me-1">${escapeHtml(currentTitle)}</span>
                  <span>${escapeHtml(churches.find((c) => String(c.id) === String(currentChurchId))?.church_name || "Igreja Local")}</span>
                </div>
              </div>
              <input type="hidden" name="person_id" value="${escapeAttr(target.id || selectedPerson.id)}">
              <input type="hidden" name="person_name" value="${escapeAttr(currentName)}">
              <button type="button" class="btn btn-sm btn-link text-cyan" id="btnChangeSelectedPerson">
                ${isPt ? "Mudar pessoa" : "Change person"}
              </button>
            </div>
          ` : `
            <select name="person_id" class="form-select select2-candidate" id="upgradeCandidateSelect" required>
              <option value="">${isPt ? "-- Seleccione um Membro ou Utilizador --" : "-- Select a Member or User --"}</option>
              <optgroup label="${isPt ? "Membros Registados" : "Registered Members"}">
                ${members.slice(0, 300).map((m) => {
                  const name = [m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name;
                  const t = m.tratamento || m.title || "Membro";
                  return `<option value="member:${escapeAttr(m.id)}" data-name="${escapeAttr(name)}" data-title="${escapeAttr(t)}" data-church="${escapeAttr(m.church_id || "")}">${escapeHtml(name)} (${escapeHtml(t)})</option>`;
                }).join("")}
              </optgroup>
              <optgroup label="${isPt ? "Contas de Utilizador" : "User Accounts"}">
                ${users.map((u) => {
                  const name = u.name || u.full_name || u.email;
                  const t = u.title || u.tratamento || u.role || "Utilizador";
                  return `<option value="user:${escapeAttr(u.id)}" data-name="${escapeAttr(name)}" data-title="${escapeAttr(t)}" data-church="${escapeAttr(u.church_id || "")}">${escapeHtml(name)} (${escapeHtml(t)})</option>`;
                }).join("")}
              </optgroup>
            </select>
          `}
        </div>

        <!-- Current Rank Display -->
        <div class="col-md-6">
          <label class="form-label text-secondary small text-uppercase fw-semibold">${isPt ? "Título / Grau Actual" : "Current Rank / Title"}</label>
          <input type="text" class="form-control bg-body-tertiary" id="displayCurrentTitle" value="${escapeAttr(currentTitle)}" readonly>
        </div>

        <!-- New Title Selection -->
        <div class="col-md-6">
          <label class="form-label fw-bold text-ink"><i class="bi bi-star-fill text-warning me-1"></i>${isPt ? "Novo Título / Grau Eclesiástico *" : "New Title / Ecclesiastical Rank *"}</label>
          <select name="new_title" class="form-select border-warning" id="upgradeNewTitleSelect" required>
            <option value="Coordenador" ${currentTitle === "Membro" ? "selected" : ""}>${isPt ? "Coordenador (Líder da Igreja Local)" : "Coordinator (Local Church Leader)"}</option>
            <option value="Coordenadora">${isPt ? "Coordenadora (Líder da Igreja Local)" : "Coordinator (Local Church Leader)"}</option>
            <option value="Pastor" ${currentTitle.includes("Coordenador") ? "selected" : ""}>${isPt ? "Pastor (Consagrado / Ordenado)" : "Pastor (Ordained Minister)"}</option>
            <option value="Pastora">${isPt ? "Pastora (Consagrada / Ordenada)" : "Pastor (Ordained Minister)"}</option>
            <option value="Diácono">${isPt ? "Diácono (Oficial Eclesiástico)" : "Deacon"}</option>
            <option value="Diaconisa">${isPt ? "Diaconisa (Oficial Eclesiástica)" : "Deaconess"}</option>
            <option value="Evangelista">${isPt ? "Evangelista" : "Evangelist"}</option>
            <option value="Pastor Titular">${isPt ? "Pastor Titular / Pastor do Grupo" : "Senior / Group Pastor"}</option>
          </select>
        </div>

        <!-- Description / Meaning Banner -->
        <div class="col-12">
          <div class="p-3 rounded-2 border border-info-subtle bg-info-subtle bg-opacity-10 small" id="upgradeExplanationBox">
            <i class="bi bi-info-circle-fill text-info me-1"></i>
            <span id="upgradeExplanationText">
              ${isPt 
                ? "Designa o membro como Coordenador(a) da Igreja Local com responsabilidade pela congregação antes de futura ordenação pastoral."
                : "Appoints the member as Local Church Coordinator with oversight over the congregation prior to future pastoral ordination."}
            </span>
          </div>
        </div>

        <!-- Assigned Church Selection -->
        <div class="col-md-7">
          <label class="form-label fw-bold">${isPt ? "Igreja Local Atribuída *" : "Assigned Local Church *"}</label>
          <select name="church_id" class="form-select" id="upgradeChurchSelect" required>
            <option value="">${isPt ? "-- Seleccione a Igreja --" : "-- Select Church --"}</option>
            ${churches.map((c) => `<option value="${escapeAttr(c.id)}" ${String(c.id) === String(currentChurchId) ? "selected" : ""}>${escapeHtml(c.church_name || c.public_name)} (${escapeHtml(c.province || c.city || "")})</option>`).join("")}
          </select>
        </div>

        <!-- Make Head Checkbox -->
        <div class="col-md-5 d-flex align-items-end">
          <div class="form-check p-2 px-3 border rounded-2 bg-body-tertiary w-100">
            <input class="form-check-input ms-0 me-2" type="checkbox" id="chkSetAsChurchHead" name="set_as_church_head" checked>
            <label class="form-check-label fw-semibold" for="chkSetAsChurchHead">
              ${isPt ? "Definir como Líder Titular desta Igreja (Pastor-in-Charge)" : "Set as Church Pastor-in-Charge"}
            </label>
          </div>
        </div>

        <!-- Date & Authority -->
        <div class="col-md-6">
          <label class="form-label fw-semibold">${isPt ? "Data da Consagração / Designação *" : "Ordination / Appointment Date *"}</label>
          <input type="date" name="transition_date" class="form-control" value="${new Date().toISOString().slice(0, 10)}" required>
        </div>
        <div class="col-md-6">
          <label class="form-label fw-semibold">${isPt ? "Consagrado / Designado Por *" : "Ordained / Appointed By *"}</label>
          <input type="text" name="ordained_by" class="form-control" value="Pastor Kene Ume (Group Pastor)" placeholder="${isPt ? "ex: Pastor Kene Ume" : "e.g., Pastor Kene Ume"}" required>
        </div>

        <!-- Ministerial Notes / Minutes -->
        <div class="col-12">
          <label class="form-label">${isPt ? "Acta Ministerial / Observações da Transição" : "Ministerial Minutes / Transition Notes"}</label>
          <textarea name="notes" class="form-control" rows="2" placeholder="${isPt ? "Motivo, recomendação pastoral, referência bíblica ou notas de designação..." : "Reason, pastoral recommendation, notes..."}"></textarea>
        </div>
      </div>
    `;

    // Explanation text logic
    const titleSelect = document.getElementById("upgradeNewTitleSelect");
    const expText = document.getElementById("upgradeExplanationText");
    const updateExplanation = () => {
      if (!titleSelect || !expText) return;
      const v = titleSelect.value;
      if (v.includes("Coordenador") || v.includes("Coordenadora")) {
        expText.textContent = isPt
          ? "Designa o membro como Coordenador(a) de uma Igreja Local. Assume a supervisão pastoral da congregação e a condução dos cultos e células, posicionando-o(a) para futura consagração a Pastor."
          : "Designates member as Local Church Coordinator with pastoral oversight over congregation, positioning them for future ordination as Pastor.";
      } else if (v.includes("Pastor") || v.includes("Pastora")) {
        expText.textContent = isPt
          ? "Ordenação e Consagração Oficial ao Ministério Pastoral da Embaixada de Cristo. Concede título pastoral, estatuto de Pastor Titular e plena cobertura sacerdotal e eclesiástica."
          : "Official Ordination and Consecration to the Pastoral Ministry of Christ Embassy.";
      } else if (v.includes("Diácono") || v.includes("Diaconisa")) {
        expText.textContent = isPt
          ? "Consagração ao Diaconato Oficial da Embaixada de Cristo. Apoio direto ao Corpo Pastoral, cuidado dos sacramentos e liderança departamental."
          : "Consecration to the official Diaconate of Christ Embassy.";
      } else {
        expText.textContent = isPt
          ? "Transição de grau ministerial eclesiástico no sistema da Embaixada de Cristo."
          : "Ecclesiastical rank transition.";
      }
    };

    if (titleSelect) {
      titleSelect.addEventListener("change", updateExplanation);
      updateExplanation();
    }

    const btnChangePerson = document.getElementById("btnChangeSelectedPerson");
    if (btnChangePerson) {
      btnChangePerson.addEventListener("click", () => {
        openMinisterialUpgradeModal({});
      });
    }

    const candidateSelect = document.getElementById("upgradeCandidateSelect");
    if (candidateSelect) {
      candidateSelect.addEventListener("change", (e) => {
        const opt = e.target.selectedOptions?.[0];
        if (opt) {
          const title = opt.dataset.title || "Membro";
          const church = opt.dataset.church || "";
          const displayEl = document.getElementById("displayCurrentTitle");
          if (displayEl) displayEl.value = title;
          const churchEl = document.getElementById("upgradeChurchSelect");
          if (churchEl && church) churchEl.value = church;
        }
      });
    }

    // Submit handler
    const form = document.getElementById("ministerialUpgradeForm");
    form.onsubmit = async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById("btnSubmitMinisterialUpgrade");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1.5" role="status" aria-hidden="true"></span>${isPt ? "A Gravar Consagração..." : "Saving..."}`;
      }

      try {
        const formData = new FormData(form);
        let personVal = formData.get("person_id") || "";
        let personType = "member";
        let personId = personVal;

        if (personVal.startsWith("member:")) {
          personType = "member";
          personId = personVal.replace("member:", "");
        } else if (personVal.startsWith("user:")) {
          personType = "user";
          personId = personVal.replace("user:", "");
        }

        const personName = formData.get("person_name") || 
          document.getElementById("upgradeCandidateSelect")?.selectedOptions?.[0]?.dataset?.name || 
          currentName || "Ministro";

        const previousTitle = currentTitle || "Membro";
        const newTitle = formData.get("new_title") || "Pastor";
        const churchId = formData.get("church_id") || "";
        const setAsHead = document.getElementById("chkSetAsChurchHead")?.checked;
        const transitionDate = formData.get("transition_date") || new Date().toISOString().slice(0, 10);
        const ordainedBy = formData.get("ordained_by") || "Pastor Kene Ume";
        const notes = formData.get("notes") || "";

        const churchObj = churches.find((c) => String(c.id) === String(churchId)) || {};
        const churchName = churchObj.church_name || churchObj.public_name || "Igreja Local";

        const isNewPastor = newTitle === "Pastor" || newTitle === "Pastora" || newTitle === "Pastor Titular";
        const isNewCoordinator = newTitle.startsWith("Coordenador") || newTitle.startsWith("Coordenadora");
        const isNewDeacon = newTitle.startsWith("Diácon");

        const newRoleName = isNewPastor ? "Church Pastor" : isNewCoordinator ? "Church Coordinator" : isNewDeacon ? "Deacon / Deaconess" : "Staff Member";

        // 1. Create transition audit record
        const transitionRecord = {
          id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `trans-${Date.now()}`,
          member_id: personType === "member" ? personId : null,
          user_id: personType === "user" ? personId : null,
          person_name: personName,
          previous_title: previousTitle,
          previous_role: "",
          new_title: newTitle,
          new_role: newRoleName,
          church_id: churchId,
          church_name: churchName,
          transition_date: transitionDate,
          ordained_by: ordainedBy,
          notes: notes,
          created_by: window.activeUser?.name || "Admin",
          created_at: new Date().toISOString()
        };

        const currentTransitions = getMinisterialTransitions();
        currentTransitions.push(transitionRecord);
        saveTransitions(currentTransitions);

        // 2. Update Member in state
        let memberRecord = members.find((m) => String(m.id) === String(personId));
        if (!memberRecord && personName) {
          memberRecord = members.find((m) => 
            [m.nome, m.apelido].filter(Boolean).join(" ").toLowerCase() === personName.toLowerCase() ||
            String(m.full_name || m.name || "").toLowerCase() === personName.toLowerCase()
          );
        }

        if (memberRecord) {
          memberRecord.tratamento = newTitle;
          memberRecord.title = newTitle;
          memberRecord.cargo = newRoleName;
          memberRecord.pastor_ministry_role = isNewPastor ? "Pastor da Igreja" : isNewCoordinator ? "Coordenador da Igreja" : newRoleName;
          memberRecord.is_pastor = isNewPastor;
          memberRecord.is_church_coordinator = isNewCoordinator;
          memberRecord.is_local_church_head = Boolean(setAsHead);
          memberRecord.church_id = churchId || memberRecord.church_id;
          memberRecord.church_name = churchName || memberRecord.church_name;
          memberRecord.pastor_ordination_date = transitionDate;
          memberRecord.pastor_ordained_by = ordainedBy;
          memberRecord.updated_at = new Date().toISOString();
        }

        // 3. Update User in state if exists
        let userRecord = users.find((u) => String(u.id) === String(personId));
        if (!userRecord && personName) {
          userRecord = users.find((u) => 
            String(u.name || u.full_name || "").toLowerCase() === personName.toLowerCase()
          );
        }

        if (userRecord) {
          userRecord.tratamento = newTitle;
          userRecord.title = newTitle;
          userRecord.role = newRoleName;
          userRecord.role_name = newRoleName;
          userRecord.church_id = churchId || userRecord.church_id;
          userRecord.church_name = churchName || userRecord.church_name;
          userRecord.updated_at = new Date().toISOString();
        }

        // 4. Update Church if marked as head
        if (setAsHead && churchObj) {
          churchObj.pastor_in_charge = `${newTitle} ${personName}`;
          churchObj.updated_at = new Date().toISOString();
        }

        // 5. Dual-write to Supabase if connected
        try {
          const client = getSupabaseClient();
          const anonKey = window.__CE_ENV__?.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkxNDU0ODUzLCJleHAiOjIxMDY4MTQ4NTN9.xMLsM1EBKV-hJCWRsYjpXP91ESaq5Msns9FawCVMJh0";
          const baseUrl = window.__CE_ENV__?.VITE_SUPABASE_URL || "https://portal.embaixadadecristo.org/supabase";

          // Update member in Supabase
          if (memberRecord && memberRecord.id) {
            const validUpdate = {
              title: newTitle,
              church_id: churchId || memberRecord.church_id || null,
              church_name: churchName || memberRecord.church_name || null,
              updated_at: new Date().toISOString()
            };
            if (notes) validUpdate.notes = notes;

            if (client && typeof client.from === "function") {
              await client.from("members").update(validUpdate).eq("id", memberRecord.id).catch(() => null);
            }
            if (typeof fetch === "function") {
              await fetch(`${baseUrl}/rest/v1/members?id=eq.${memberRecord.id}`, {
                method: "PATCH",
                headers: {
                  apikey: anonKey,
                  Authorization: `Bearer ${anonKey}`,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify(validUpdate)
              }).catch(() => null);
            }
          }

          // Update user in Supabase
          if (userRecord && userRecord.id && client && typeof client.from === "function") {
            await client.from("users").update({
              tratamento: newTitle,
              role: newRoleName,
              church_id: churchId || userRecord.church_id,
              updated_at: new Date().toISOString()
            }).eq("id", userRecord.id).catch(() => null);
          }

          // Update church in Supabase
          if (setAsHead && churchId) {
            const clearedRaw = typeof localStorage !== "undefined" ? (localStorage.getItem("ce-pastoral:cleared-churches") || "") : "";
            if (clearedRaw.includes(String(churchId))) {
              const clearedList = clearedRaw.split(",").filter((id) => id !== String(churchId));
              localStorage.setItem("ce-pastoral:cleared-churches", clearedList.join(","));
            }
            if (client && typeof client.from === "function") {
              await client.from("churches").update({
                pastor_in_charge: `${newTitle} ${personName}`,
                updated_at: new Date().toISOString()
              }).eq("id", churchId).catch(() => null);
            }
          }
        } catch (dbErr) {
          console.warn("[PastoralDirectory] Supabase sync skipped", dbErr);
        }

        // Close modal
        bootstrap.Modal.getInstance(modalEl)?.hide();

        // Celebration Toast / Notification
        const toastMsg = isPt
          ? `🎉 Parabéns! ${personName} foi promovido(a) a ${newTitle} (${churchName}) com sucesso!`
          : `🎉 Congratulations! ${personName} has been appointed as ${newTitle} (${churchName})!`;

        if (typeof window.showToast === "function") {
          window.showToast(toastMsg, "success");
        } else {
          alert(toastMsg);
        }

        // Re-render active view immediately
        refreshPastoralDirectoryOrActiveView();

      } catch (err) {
        console.error("[PastoralDirectory] Upgrade error:", err);
        alert(isPt ? `Erro ao gravar transição: ${err.message}` : `Error: ${err.message}`);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `<i class="bi bi-check-circle-fill me-1.5"></i>Confirmar Evolução Ministerial`;
        }
      }
    };

    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  // Global delegation for data-ministerial-upgrade, data-edit-pastoral-leader, data-delete-pastoral-leader, and add buttons across the entire portal
  document.addEventListener("click", (e) => {
    const addLeaderBtn = e.target.closest("#btnOpenAddPastoralLeader, #btnEmptyAddLeader");
    if (addLeaderBtn) {
      e.preventDefault();
      openAddPastoralLeaderModal();
      return;
    }

    const deleteBtn = e.target.closest("[data-delete-pastoral-leader]");
    if (deleteBtn) {
      e.preventDefault();
      const leaderId = deleteBtn.dataset.deletePastoralLeader;
      confirmDeletePastoralLeader(leaderId);
      return;
    }

    const editBtn = e.target.closest("[data-edit-pastoral-leader]");
    if (editBtn) {
      e.preventDefault();
      const leaderId = editBtn.dataset.editPastoralLeader;
      openEditPastoralLeaderModal(leaderId);
      return;
    }

    const upgradeBtn = e.target.closest("[data-upgrade-target]") || e.target.closest("[data-ministerial-upgrade]");
    if (upgradeBtn) {
      e.preventDefault();
      const personId = upgradeBtn.dataset.upgradeTarget || upgradeBtn.dataset.ministerialUpgrade;
      openMinisterialUpgradeModal({
        id: personId,
        name: upgradeBtn.dataset.upgradeName,
        title: upgradeBtn.dataset.upgradeTitle,
        category: upgradeBtn.dataset.upgradeCat,
        churchId: upgradeBtn.dataset.upgradeChurch
      });
      return;
    }

    const viewMemberBtn = e.target.closest("[data-view-member-profile]");
    if (viewMemberBtn) {
      e.preventDefault();
      const id = viewMemberBtn.dataset.viewMemberProfile;
      if (id && typeof window.openMemberProfileView === "function") {
        window.openMemberProfileView(id);
      }
      return;
    }
  });

  // Export module API to window
  window.renderPastorsDirectory = renderPastorsDirectory;
  window.openAddPastoralLeaderModal = openAddPastoralLeaderModal;
  window.openEditPastoralLeaderModal = openEditPastoralLeaderModal;
  window.confirmDeletePastoralLeader = confirmDeletePastoralLeader;
  window.openMinisterialUpgradeModal = openMinisterialUpgradeModal;
  window.refreshPastoralDirectoryOrActiveView = refreshPastoralDirectoryOrActiveView;
  window.getPastoralDirectoryList = getPastoralDirectoryList;
  window.getMinisterialTransitions = getMinisterialTransitions;
  window.inferEcclesiasticalCategory = inferEcclesiasticalCategory;

  if (typeof window !== "undefined") {
    window.addEventListener("ce:languageChanged", function () {
      if (window.activeRoute === "pastorsDirectory" && typeof window.renderPastorsDirectory === "function") {
        window.renderPastorsDirectory();
      }
    });
  }

})();
