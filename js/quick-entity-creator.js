/**
 * Quick Entity Creation Module
 * Christ Embassy Mozambique Operations Portal
 * Enables inline creation of Cell Groups, Cells, Churches and Departments
 * directly from any dropdown across the portal without leaving the current form.
 */

(function (window) {
  "use strict";

  // Create or return modal container
  function ensureQuickEntityModal() {
    let modalEl = document.getElementById("quickEntityModal");
    if (modalEl) return modalEl;

    modalEl = document.createElement("div");
    modalEl.id = "quickEntityModal";
    modalEl.className = "modal fade";
    modalEl.tabIndex = -1;
    modalEl.setAttribute("aria-hidden", "true");
    modalEl.style.zIndex = "1085";

    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-md">
        <div class="modal-content shadow-lg border-0 quick-entity-modal-card">
          <div class="modal-header border-bottom border-secondary border-opacity-25 py-3">
            <div>
              <span class="badge bg-primary text-white mb-1" id="quickEntityBadge">Criação Rápida</span>
              <h5 class="modal-title fw-bold mb-0 text-white" id="quickEntityModalTitle">Criar Novo Item</h5>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <form id="quickEntityForm" novalidate>
            <div class="modal-body py-3" id="quickEntityModalBody">
              <!-- Dynamic Fields -->
            </div>
            <div class="modal-footer border-top border-secondary border-opacity-25 py-2">
              <button type="button" class="btn btn-outline-secondary btn-sm px-3" data-bs-dismiss="modal">
                <i class="bi bi-x me-1"></i><span data-i18n="cancel">Cancelar</span>
              </button>
              <button type="submit" class="btn btn-ce-gold btn-sm px-4 fw-semibold" id="btnQuickEntitySubmit">
                <i class="bi bi-check2-circle me-1"></i><span id="quickEntitySubmitText">Guardar e Selecionar</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.appendChild(modalEl);

    // Ensure secondary backdrop has proper z-index so it sits above parent modals (e.g. entryModal z-index: 1055)
    modalEl.addEventListener("show.bs.modal", () => {
      requestAnimationFrame(() => {
        const backdrops = document.querySelectorAll(".modal-backdrop");
        if (backdrops.length > 1) {
          const topBackdrop = backdrops[backdrops.length - 1];
          topBackdrop.style.zIndex = "1080";
        }
      });
    });

    return modalEl;
  }

  // Toast / notification helper
  function notifySuccess(message) {
    if (typeof window.showToast === "function") {
      window.showToast(message);
      return;
    }
    const toast = document.createElement("div");
    toast.className = "position-fixed top-0 end-0 p-3";
    toast.style.zIndex = "9999";
    toast.innerHTML = `
      <div class="toast align-items-center text-white bg-success border-0 show shadow-lg" role="alert">
        <div class="d-flex">
          <div class="toast-body fw-semibold"><i class="bi bi-check-circle-fill me-2"></i>${message}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
      </div>
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4000);
  }

  // =========================================================================
  // CORE ENTITY CREATION LOGIC WITH CACHE & SUPABASE PERSISTENCE
  // =========================================================================

  async function createQuickCellGroup({ name, churchId, leaderName = "", leaderPhone = "" }) {
    const cleanName = String(name || "").trim();
    if (!cleanName) throw new Error("O nome do grupo de célula é obrigatório.");

    const targetChurchId = churchId || window.activeUser?.church_id || "a1111111-1111-4111-8111-111111111101";
    const churches = (typeof window.relationalChurches === "function" ? window.relationalChurches() : (window.state?.churches || []));
    const churchObj = churches.find((c) => String(c.id) === String(targetChurchId)) || {};
    const churchNameVal = churchObj.public_name || churchObj.church_name || (window.EC_CHURCH_DISPLAY_NAMES && window.EC_CHURCH_DISPLAY_NAMES[targetChurchId]) || "";

    const newId = (typeof window.generateUuid === "function") ? window.generateUuid() : (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `group-${Date.now()}`);

    const newGroup = {
      id: newId,
      name: cleanName,
      group_name: cleanName,
      church_id: targetChurchId,
      church_name: churchNameVal,
      leader_name: String(leaderName || "").trim(),
      leader_phone: String(leaderPhone || "").trim(),
      total_cells: 0,
      total_members: 0,
      status: "Active",
      created_at: new Date().toISOString()
    };

    if (!window.state) window.state = {};
    if (!Array.isArray(window.state.cellGroups)) window.state.cellGroups = [];
    window.state.cellGroups.unshift(newGroup);

    // Save to local data layer cache
    try {
      const raw = localStorage.getItem("ce-data-layer:cell-groups");
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.unshift(newGroup);
        localStorage.setItem("ce-data-layer:cell-groups", JSON.stringify(list));
      }
    } catch (_) {}

    // Invalidate cell ministry cache
    if (typeof window.invalidateCellMinistryCache === "function") {
      window.invalidateCellMinistryCache();
    }

    if (typeof window.saveState === "function") {
      window.saveState(`Created quick cell group ${cleanName}`);
    }

    // Dual write to Supabase
    if (typeof window.dualWriteCellMinistryRecord === "function") {
      void window.dualWriteCellMinistryRecord("cellGroup", "create", newGroup);
    }

    return newGroup;
  }

  async function createQuickCell({ name, groupId, churchId, leaderName = "", leaderPhone = "", meetingDay = "Quarta-feira", meetingTime = "18:00", meetingLocation = "" }) {
    const cleanName = String(name || "").trim();
    if (!cleanName) throw new Error("O nome da célula é obrigatório.");

    const allGroups = typeof window.getAllRegisteredCellGroups === "function" ? window.getAllRegisteredCellGroups() : (window.state?.cellGroups || []);
    const parentGroup = allGroups.find((g) => String(g.id) === String(groupId) || (g.group_name || g.name) === groupId) || {};
    const targetGroupId = parentGroup.id || groupId || "";
    const targetGroupName = parentGroup.group_name || parentGroup.name || "";
    const targetChurchId = churchId || parentGroup.church_id || window.activeUser?.church_id || "a1111111-1111-4111-8111-111111111101";

    const churches = (typeof window.relationalChurches === "function" ? window.relationalChurches() : (window.state?.churches || []));
    const churchObj = churches.find((c) => String(c.id) === String(targetChurchId)) || {};
    const churchNameVal = churchObj.public_name || churchObj.church_name || (window.EC_CHURCH_DISPLAY_NAMES && window.EC_CHURCH_DISPLAY_NAMES[targetChurchId]) || "";

    const newId = (typeof window.generateUuid === "function") ? window.generateUuid() : (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `cell-${Date.now()}`);

    const newCell = {
      id: newId,
      name: cleanName,
      cell_name: cleanName,
      group_id: targetGroupId,
      cell_group_id: targetGroupId,
      group_name: targetGroupName,
      cell_group_name: targetGroupName,
      church_id: targetChurchId,
      church_name: churchNameVal,
      leader_name: String(leaderName || "").trim(),
      leader_phone: String(leaderPhone || "").trim(),
      meeting_day: meetingDay,
      meeting_time: meetingTime,
      meeting_type: "Presencial",
      meeting_location: String(meetingLocation || "").trim(),
      status: "Active",
      created_at: new Date().toISOString()
    };

    if (!window.state) window.state = {};
    if (!Array.isArray(window.state.cellRegistry)) window.state.cellRegistry = [];
    if (!Array.isArray(window.state.cells)) window.state.cells = [];
    window.state.cellRegistry.unshift(newCell);
    window.state.cells.unshift(newCell);

    // Save to local data layer cache
    try {
      const raw = localStorage.getItem("ce-data-layer:cells");
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.unshift(newCell);
        localStorage.setItem("ce-data-layer:cells", JSON.stringify(list));
      }
    } catch (_) {}

    // Invalidate cell ministry cache
    if (typeof window.invalidateCellMinistryCache === "function") {
      window.invalidateCellMinistryCache();
    }

    if (typeof window.saveState === "function") {
      window.saveState(`Created quick cell ${cleanName}`);
    }

    // Dual write to Supabase
    if (typeof window.dualWriteCellMinistryRecord === "function") {
      void window.dualWriteCellMinistryRecord("cellRegistry", "create", newCell);
    }

    return newCell;
  }

  async function createQuickChurch({ name, province = "Maputo Cidade", city = "Maputo", district = "" }) {
    const cleanName = String(name || "").trim();
    if (!cleanName) throw new Error("O nome da igreja é obrigatório.");

    const newId = (typeof window.generateUuid === "function") ? window.generateUuid() : (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `church-${Date.now()}`);

    const newChurch = {
      id: newId,
      church_name: cleanName,
      public_name: cleanName,
      name: cleanName,
      province: province,
      city: city,
      district_or_area: String(district || "").trim(),
      type: "Local",
      status: "Active",
      created_at: new Date().toISOString()
    };

    if (!window.state) window.state = {};
    if (!Array.isArray(window.state.churches)) window.state.churches = [];
    window.state.churches.unshift(newChurch);

    if (typeof window.saveState === "function") {
      window.saveState(`Created quick church ${cleanName}`);
    }

    if (typeof window.saveChurchToSupabase === "function") {
      void window.saveChurchToSupabase(newChurch);
    }

    return newChurch;
  }

  async function createQuickPastor({ name, title = "Pastor", churchId = "", phone = "", email = "", role = "Pastor da Igreja Local" }) {
    const cleanName = String(name || "").trim().replace(/^(pastor|pastora|coordenador|coordenadora|diácono|diacono|diaconisa)\s+/i, "");
    if (!cleanName) throw new Error("O nome do pastor é obrigatório.");

    const formattedTitle = title || "Pastor";
    const formattedName = `${formattedTitle} ${cleanName}`.trim();

    const targetChurchId = churchId || window.activeUser?.church_id || "";
    const churches = (typeof window.relationalChurches === "function" ? window.relationalChurches() : (window.state?.churches || []));
    const churchObj = churches.find((c) => String(c.id) === String(targetChurchId)) || {};
    const churchNameVal = churchObj.public_name || churchObj.church_name || (window.EC_CHURCH_DISPLAY_NAMES && window.EC_CHURCH_DISPLAY_NAMES[targetChurchId]) || "";

    const newId = (typeof window.generateUuid === "function") ? window.generateUuid() : (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `pastor-${Date.now()}`);

    if (!window.state) window.state = {};
    if (!Array.isArray(window.state.members)) window.state.members = [];

    // Check if member already exists
    let existingMember = window.state.members.find((m) => {
      const mName = [m.nome, m.apelido].filter(Boolean).join(" ") || m.full_name || m.name || "";
      return mName.toLowerCase().trim() === cleanName.toLowerCase() || mName.toLowerCase().includes(cleanName.toLowerCase());
    });

    if (existingMember) {
      existingMember.tratamento = formattedTitle;
      existingMember.title = formattedTitle;
      existingMember.cargo = role || "Pastor da Igreja Local";
      existingMember.pastor_ministry_role = role || "Pastor da Igreja Local";
      existingMember.is_pastor = true;
      existingMember.is_church_pastor = true;
      existingMember.is_local_church_head = true;
      if (targetChurchId) existingMember.church_id = targetChurchId;
      if (phone && !existingMember.telefone) {
        existingMember.telefone = phone;
        existingMember.primary_phone = phone;
      }
      if (email && !existingMember.email) existingMember.email = email;
    } else {
      const newMember = {
        id: newId,
        nome: cleanName,
        full_name: cleanName,
        tratamento: formattedTitle,
        title: formattedTitle,
        cargo: role || "Pastor da Igreja Local",
        pastor_ministry_role: role || "Pastor da Igreja Local",
        church_id: targetChurchId,
        igreja: churchNameVal,
        telefone: phone,
        primary_phone: phone,
        whatsapp: phone,
        email: email,
        is_pastor: true,
        is_church_pastor: true,
        is_local_church_head: true,
        status: "Activo",
        created_at: new Date().toISOString()
      };
      window.state.members.unshift(newMember);
    }

    // Also update target church's pastor_in_charge if church selected
    if (targetChurchId && churchObj) {
      churchObj.pastor_in_charge = formattedName;
    }

    // Record ministerial transition
    const transitionRecord = {
      id: (typeof window.generateUuid === "function") ? window.generateUuid() : `trans-${Date.now()}`,
      member_id: existingMember ? existingMember.id : newId,
      person_name: cleanName,
      previous_title: existingMember?.title || "Membro",
      new_title: formattedTitle,
      assigned_church_id: targetChurchId,
      assigned_church_name: churchNameVal,
      transition_date: new Date().toISOString().slice(0, 10),
      ordained_by: window.activeUser?.name || "Pastor Kene Ume",
      notes: "Nomeação pastoral via criador rápido de pastor",
      created_at: new Date().toISOString()
    };

    if (!Array.isArray(window.state.ministerialTransitions)) {
      window.state.ministerialTransitions = [];
    }
    window.state.ministerialTransitions.unshift(transitionRecord);

    // Save state
    if (typeof window.saveState === "function") {
      window.saveState(`Created / appointed pastor ${formattedName}`);
    }

    // Save ministerial transitions to localStorage
    try {
      localStorage.setItem("ce-data-layer:ministerial-transitions", JSON.stringify(window.state.ministerialTransitions));
    } catch (_) {}

    // Refresh all pastor select dropdowns across the application
    if (typeof window.refreshAllPastorSelects === "function") {
      window.refreshAllPastorSelects();
    }

    return {
      id: newId,
      formattedName,
      name: formattedName,
      title: formattedTitle,
      fullName: cleanName,
      churchId: targetChurchId,
      churchName: churchNameVal,
      phone,
      email,
      role
    };
  }

  // =========================================================================
  // MODAL RENDERING & SUBMIT INTERACTION
  // =========================================================================

  let activeQuickEntityContext = null;

  function openQuickEntityModal({ type, selectEl, defaultChurchId = "", defaultGroupId = "", onCreated = null }) {
    const modalEl = ensureQuickEntityModal();
    const isEn = window.lang === "en";

    // Remember previous value on select to revert on cancel
    const previousVal = selectEl ? (selectEl.dataset.prevVal || selectEl.value || "") : "";
    if (selectEl) {
      selectEl.dataset.prevVal = previousVal;
    }

    activeQuickEntityContext = {
      type,
      selectEl,
      previousVal,
      created: false,
      onCreated
    };

    const titleEl = modalEl.querySelector("#quickEntityModalTitle");
    const badgeEl = modalEl.querySelector("#quickEntityBadge");
    const bodyEl = modalEl.querySelector("#quickEntityModalBody");
    const formEl = modalEl.querySelector("#quickEntityForm");
    const submitBtn = modalEl.querySelector("#btnQuickEntitySubmit");

    submitBtn.disabled = false;
    submitBtn.innerHTML = `<i class="bi bi-check2-circle me-1"></i><span>${isEn ? "Save & Select" : "Guardar e Selecionar"}</span>`;

    const churches = (typeof window.relationalChurches === "function" ? window.relationalChurches() : (window.state?.churches || []));
    const activeChurchId = defaultChurchId || window.activeUser?.church_id || "a1111111-1111-4111-8111-111111111101";

    if (type === "cellGroup") {
      titleEl.textContent = isEn ? "Create New Cell Group" : "Criar Novo Grupo de Célula";
      badgeEl.textContent = isEn ? "Cell Group" : "Grupo de Células";

      bodyEl.innerHTML = `
        <div class="row g-3">
          <div class="col-12">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Congregation / Church *" : "Igreja Pertencente *"}</label>
            <select name="church_id" id="quickGroupChurch" class="form-select form-select-sm" required>
              ${churches.map((c) => `<option value="${c.id}" ${String(c.id) === String(activeChurchId) ? "selected" : ""}>${c.public_name || c.church_name || "Igreja"}</option>`).join("")}
            </select>
          </div>
          <div class="col-12">
            <label class="form-label small fw-semibold">${isEn ? "Cell Group Name *" : "Nome do Grupo de Célula *"} <span class="text-danger">*</span></label>
            <input name="name" id="quickGroupName" type="text" class="form-control" required placeholder="${isEn ? "e.g. Victorious Group" : "Ex.: Grupo Vitória / Grupo Conquistadores"}" autocomplete="off" data-no-person-autocomplete="true">
            <small class="text-secondary" style="font-size: 0.72rem;">${isEn ? "Enter the official name for this cell group" : "Digite a designação oficial do grupo de célula"}</small>
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Leader Name (Optional)" : "Nome do Líder (Opcional)"}</label>
            <input name="leader_name" type="text" class="form-control form-control-sm" placeholder="${isEn ? "Leader's full name" : "Nome do líder do grupo"}">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Leader Phone (Optional)" : "Contacto do Líder (Opcional)"}</label>
            <input name="leader_phone" type="tel" class="form-control form-control-sm" placeholder="+258 84 000 0000">
          </div>
        </div>
      `;
    } else if (type === "cell") {
      titleEl.textContent = isEn ? "Create New Cell" : "Criar Nova Célula";
      badgeEl.textContent = isEn ? "Cell Unit" : "Unidade Celular";

      const allGroups = typeof window.getAllRegisteredCellGroups === "function" ? window.getAllRegisteredCellGroups() : (window.state?.cellGroups || []);
      const churchGroups = allGroups.filter((g) => !activeChurchId || (typeof window.matchesSelectedCellChurch === "function" ? window.matchesSelectedCellChurch(g, activeChurchId) : true));

      bodyEl.innerHTML = `
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Church *" : "Igreja *"}</label>
            <select name="church_id" id="quickCellChurch" class="form-select form-select-sm" required>
              ${churches.map((c) => `<option value="${c.id}" ${String(c.id) === String(activeChurchId) ? "selected" : ""}>${c.public_name || c.church_name || "Igreja"}</option>`).join("")}
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold">${isEn ? "Cell Group *" : "Grupo de Célula *"} <span class="text-danger">*</span></label>
            <select name="cell_group_id" id="quickCellGroup" class="form-select form-select-sm" required>
              <option value="">${isEn ? "-- Select Cell Group --" : "-- Selecionar Grupo --"}</option>
              ${churchGroups.map((g) => `<option value="${g.id}" ${String(g.id) === String(defaultGroupId) ? "selected" : ""}>${g.group_name || g.name}</option>`).join("")}
            </select>
          </div>
          <div class="col-12">
            <label class="form-label small fw-semibold">${isEn ? "Cell Name *" : "Nome da Célula *"} <span class="text-danger">*</span></label>
            <input name="name" id="quickCellName" type="text" class="form-control" required placeholder="${isEn ? "e.g. Ebenezer Cell / Cell Alpha" : "Ex.: Célula Emanuel / Célula Alpha 1"}" autocomplete="off" data-no-person-autocomplete="true">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Cell Leader Name" : "Nome do Líder da Célula"}</label>
            <input name="leader_name" type="text" class="form-control form-control-sm" placeholder="${isEn ? "Leader's full name" : "Nome completo do líder"}">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Leader Phone" : "Telefone do Líder"}</label>
            <input name="leader_phone" type="tel" class="form-control form-control-sm" placeholder="+258 84 000 0000">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Meeting Day" : "Dia do Encontro"}</label>
            <select name="meeting_day" class="form-select form-select-sm">
              <option value="Quarta-feira" selected>Quarta-feira (Wednesday)</option>
              <option value="Quinta-feira">Quinta-feira (Thursday)</option>
              <option value="Sexta-feira">Sexta-feira (Friday)</option>
              <option value="Sábado">Sábado (Saturday)</option>
              <option value="Domingo">Domingo (Sunday)</option>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Meeting Time" : "Horário"}</label>
            <input name="meeting_time" type="time" class="form-control form-control-sm" value="18:00">
          </div>
          <div class="col-12">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Location / Area" : "Localização / Bairro / Área"}</label>
            <input name="meeting_location" type="text" class="form-control form-control-sm" placeholder="${isEn ? "e.g. Bairro Choupal, Rua 5, Casa 24" : "Ex.: Bairro Choupal, Rua 5, Casa 24"}">
          </div>
        </div>
      `;

      // Update groups dropdown if church changed inside quick modal
      const churchSelInside = bodyEl.querySelector("#quickCellChurch");
      const groupSelInside = bodyEl.querySelector("#quickCellGroup");
      if (churchSelInside && groupSelInside) {
        churchSelInside.addEventListener("change", () => {
          const chId = churchSelInside.value;
          const filtered = allGroups.filter((g) => !chId || (typeof window.matchesSelectedCellChurch === "function" ? window.matchesSelectedCellChurch(g, chId) : true));
          groupSelInside.innerHTML = `<option value="">${isEn ? "-- Select Cell Group --" : "-- Selecionar Grupo --"}</option>` +
            filtered.map((g) => `<option value="${g.id}">${g.group_name || g.name}</option>`).join("");
        });
      }
      } else if (type === "church") {
      titleEl.textContent = isEn ? "Create New Church" : "Criar Nova Igreja Local";
      badgeEl.textContent = isEn ? "Church" : "Igreja";

      bodyEl.innerHTML = `
        <div class="row g-3">
          <div class="col-12">
            <label class="form-label small fw-semibold">${isEn ? "Official Church Name *" : "Nome Oficial da Igreja *"} <span class="text-danger">*</span></label>
            <input name="name" id="quickChurchName" type="text" class="form-control" required placeholder="${isEn ? "e.g. E.C. Zimpeto" : "Ex.: E.C. Zimpeto / E.C. Costa do Sol"}" autocomplete="off" data-no-person-autocomplete="true">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Province" : "Província"}</label>
            <select name="province" class="form-select form-select-sm">
              <option value="Maputo Cidade" selected>Maputo Cidade</option>
              <option value="Maputo Província">Maputo Província</option>
              <option value="Gaza">Gaza</option>
              <option value="Inhambane">Inhambane</option>
              <option value="Sofala">Sofala</option>
              <option value="Manica">Manica</option>
              <option value="Tete">Tete</option>
              <option value="Zambézia">Zambézia</option>
              <option value="Nampula">Nampula</option>
              <option value="Cabo Delgado">Cabo Delgado</option>
              <option value="Niassa">Niassa</option>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "City / District" : "Cidade / Distrito"}</label>
            <input name="city" type="text" class="form-control form-control-sm" value="Maputo">
          </div>
        </div>
      `;
    } else if (type === "pastor") {
      titleEl.textContent = isEn ? "Register / Appoint New Pastor" : "Criar / Registar Novo Pastor";
      badgeEl.textContent = isEn ? "Pastoral Directory" : "Diretório Pastoral";

      bodyEl.innerHTML = `
        <div class="row g-3">
          <div class="col-md-5">
            <label class="form-label small fw-semibold">${isEn ? "Ecclesiastical Title *" : "Título Eclesiástico *"} <span class="text-danger">*</span></label>
            <select name="title" id="quickPastorTitle" class="form-select form-select-sm" required>
              <option value="Pastor" selected>Pastor</option>
              <option value="Pastora">Pastora</option>
              <option value="Pastor Titular">Pastor Titular</option>
              <option value="Coordenador">Coordenador (Líder Local)</option>
              <option value="Coordenadora">Coordenadora (Líder Local)</option>
              <option value="Diácono">Diácono</option>
              <option value="Diaconisa">Diaconisa</option>
              <option value="Evangelista">Evangelista</option>
            </select>
          </div>
          <div class="col-md-7">
            <label class="form-label small fw-semibold">${isEn ? "Pastor Name *" : "Nome Completo do Pastor / Ministro *"} <span class="text-danger">*</span></label>
            <input name="name" id="quickPastorName" type="text" class="form-control" required placeholder="${isEn ? "e.g. Valdemiro Machava" : "Ex.: Valdemiro Machava"}" autocomplete="off">
            <small class="text-secondary" style="font-size: 0.72rem;">${isEn ? "Type name or select from member suggestions" : "Digite o nome ou use as sugestões de membros"}</small>
          </div>
          <div class="col-12">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Assigned Church" : "Igreja Pertencente / Atribuída"}</label>
            <select name="church_id" id="quickPastorChurch" class="form-select form-select-sm">
              <option value="">${isEn ? "-- Select Church --" : "-- Selecionar Igreja --"}</option>
              ${churches.map((c) => `<option value="${c.id}" ${String(c.id) === String(activeChurchId) ? "selected" : ""}>${c.public_name || c.church_name || "Igreja"}</option>`).join("")}
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Phone / WhatsApp" : "Telefone / WhatsApp"}</label>
            <input name="phone" type="tel" class="form-control form-control-sm" placeholder="+258 84 000 0000">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Email (Optional)" : "Email (Opcional)"}</label>
            <input name="email" type="email" class="form-control form-control-sm" placeholder="pastor@embaixada-de-cristo.org">
          </div>
          <div class="col-12">
            <label class="form-label small fw-semibold text-secondary">${isEn ? "Ministerial Function / Role" : "Função Ministerial / Cargo"}</label>
            <input name="role" type="text" class="form-control form-control-sm" value="Pastor da Igreja Local" placeholder="Ex.: Pastor da Igreja Local, Pastor Assistente">
          </div>
        </div>
      `;
    }

    // Modal submit handler
    formEl.onsubmit = async (e) => {
      e.preventDefault();
      const formData = new FormData(formEl);
      const data = Object.fromEntries(formData.entries());

      if (!String(data.name || "").trim()) {
        const nameInput = formEl.querySelector('[name="name"]');
        nameInput?.focus();
        nameInput?.classList.add("is-invalid");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1" role="status"></span><span>${isEn ? "Saving..." : "A guardar..."}</span>`;

      try {
        let createdEntity = null;
        if (type === "cellGroup") {
          createdEntity = await createQuickCellGroup({
            name: data.name,
            churchId: data.church_id || activeChurchId,
            leaderName: data.leader_name,
            leaderPhone: data.leader_phone
          });
        } else if (type === "cell") {
          createdEntity = await createQuickCell({
            name: data.name,
            groupId: data.cell_group_id,
            churchId: data.church_id || activeChurchId,
            leaderName: data.leader_name,
            leaderPhone: data.leader_phone,
            meetingDay: data.meeting_day,
            meetingTime: data.meeting_time,
            meetingLocation: data.meeting_location
          });
        } else if (type === "church") {
          createdEntity = await createQuickChurch({
            name: data.name,
            province: data.province,
            city: data.city
          });
        } else if (type === "pastor") {
          createdEntity = await createQuickPastor({
            name: data.name,
            title: data.title,
            churchId: data.church_id || activeChurchId,
            phone: data.phone,
            email: data.email,
            role: data.role
          });
        }

        if (activeQuickEntityContext) {
          activeQuickEntityContext.created = true;
        }

        // Close modal
        if (typeof window.bootstrap !== "undefined") {
          const bsModal = window.bootstrap.Modal.getInstance(modalEl);
          bsModal?.hide();
        }

        // Handle auto-selection and cascading in parent form
        if (createdEntity) {
          const entityName = createdEntity.formattedName || createdEntity.group_name || createdEntity.cell_name || createdEntity.public_name || createdEntity.name;
          const entityTypeLabel = type === "cellGroup" ? (isEn ? "Cell Group" : "Grupo de Célula") : type === "cell" ? (isEn ? "Cell" : "Célula") : type === "pastor" ? (isEn ? "Pastor" : "Pastor(a)") : (isEn ? "Church" : "Igreja");

          notifySuccess(`${entityTypeLabel} "${entityName}" ${isEn ? "created and selected!" : "criado e selecionado com sucesso!"}`);

          if (typeof onCreated === "function") {
            onCreated(createdEntity);
          } else if (selectEl) {
            applyCreatedEntityToSelect(selectEl, type, createdEntity);
          }
        }
      } catch (err) {
        console.error("[QuickEntity] Create error:", err);
        alert(err.message || (isEn ? "Error creating item." : "Erro ao criar item."));
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<i class="bi bi-check2-circle me-1"></i><span>${isEn ? "Save & Select" : "Guardar e Selecionar"}</span>`;
      }
    };

    // Modal dismiss handler
    modalEl.addEventListener("hidden.bs.modal", function onModalHidden() {
      modalEl.removeEventListener("hidden.bs.modal", onModalHidden);
      if (activeQuickEntityContext && !activeQuickEntityContext.created && selectEl) {
        // Revert to previous value
        selectEl.value = activeQuickEntityContext.previousVal || "";
        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
      activeQuickEntityContext = null;

      // Keep parent modal scrollable if open
      if (document.querySelector(".modal.show")) {
        document.body.classList.add("modal-open");
      }
    });

    // Show modal
    if (typeof window.bootstrap !== "undefined") {
      const bsModal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
      bsModal.show();
      setTimeout(() => {
        const firstInput = formEl.querySelector('#quickGroupName, #quickCellName, #quickChurchName, input[name="name"]');
        firstInput?.focus();
        if (typeof window.mountPersonAutocomplete === "function") {
          window.mountPersonAutocomplete(formEl);
        }
      }, 250);
    }
  }

  // =========================================================================
  // APPLY CREATED ENTITY DIRECTLY INTO CALLING SELECT & CASCADE
  // =========================================================================

  function applyCreatedEntityToSelect(selectEl, type, entity) {
    if (!selectEl) return;
    const isPastor = type === "pastor";
    const entityId = isPastor ? (entity.formattedName || entity.name || entity.id) : entity.id;
    const churchLabel = entity.churchName ? ` (${entity.churchName})` : "";
    const entityLabel = isPastor
      ? `${entity.formattedName || entity.name}${churchLabel}`
      : (entity.group_name || entity.cell_name || entity.public_name || entity.name || entityId);

    // Check if option already exists
    let opt = Array.from(selectEl.options).find((o) => String(o.value).toLowerCase() === String(entityId).toLowerCase());
    if (!opt) {
      opt = document.createElement("option");
      opt.value = entityId;
      opt.textContent = entityLabel;

      if (isPastor) {
        if (entity.phone) opt.setAttribute("data-phone", entity.phone);
        if (entity.email) opt.setAttribute("data-email", entity.email);
        if (entity.churchId) opt.setAttribute("data-church-id", entity.churchId);
      }

      // Insert before the special "+ Criar..." option if present, else append
      const createOpt = Array.from(selectEl.options).find((o) => String(o.value).startsWith("__CREATE_NEW_"));
      if (createOpt) {
        selectEl.insertBefore(opt, createOpt);
      } else {
        selectEl.appendChild(opt);
      }
    }

    opt.selected = true;
    selectEl.value = entityId;

    // If pastor has contact info and parent form fields are empty, auto-populate them
    if (isPastor) {
      const form = selectEl.closest("form");
      if (form) {
        if (entity.phone) {
          const phoneInput = form.querySelector('input[name="phone_primary"], input[name="phone"]');
          if (phoneInput && !phoneInput.value.trim()) {
            phoneInput.value = entity.phone;
            phoneInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }
        if (entity.email) {
          const emailInput = form.querySelector('input[name="email"]');
          if (emailInput && !emailInput.value.trim()) {
            emailInput.value = entity.email;
            emailInput.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }
      }
    }

    // Trigger change event to fire all parent cascade listeners
    selectEl.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // =========================================================================
  // GLOBAL DELEGATED SELECT LISTENER FOR CREATION TRIGGERS
  // =========================================================================

  function handleQuickEntitySelect(selectEl, explicitType = null) {
    if (!selectEl) return;
    const val = selectEl.value;
    const type = explicitType || (
      val === "__CREATE_NEW_CELL_GROUP__" ? "cellGroup" :
      val === "__CREATE_NEW_CELL__" ? "cell" :
      val === "__CREATE_NEW_CHURCH__" ? "church" :
      val === "__CREATE_NEW_PASTOR__" ? "pastor" :
      null
    );
    if (!type) return;

    const form = selectEl.closest("form") || document;
    const churchId = form.querySelector('[name="church_id"], [name="igreja_id"], [name="id"], #userFormChurchSelect')?.value || (typeof churchDrawerRecordId !== "undefined" ? churchDrawerRecordId : "") || window.activeUser?.church_id || "";
    const groupId = form.querySelector('[name="cell_group_id"], [name="group_id"], #userFormCellGroupSelect, [data-cell-group-select]')?.value || "";

    openQuickEntityModal({
      type,
      selectEl,
      defaultChurchId: churchId,
      defaultGroupId: groupId,
      onCreated: (newEntity) => {
        applyCreatedEntityToSelect(selectEl, type, newEntity);
      }
    });
  }

  document.addEventListener("change", (e) => {
    const target = e.target;
    if (!target || target.tagName !== "SELECT") return;
    const val = target.value;
    if (val === "__CREATE_NEW_CELL_GROUP__" || val === "__CREATE_NEW_CELL__" || val === "__CREATE_NEW_CHURCH__" || val === "__CREATE_NEW_PASTOR__") {
      handleQuickEntitySelect(target);
    }
  });

  // Also support clicking any button or element with data-quick-create="cellGroup|cell|church|pastor"
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-create]");
    if (!btn) return;
    e.preventDefault();
    const type = btn.dataset.quickCreate;
    const form = btn.closest("form") || document;
    let selectEl = null;

    if (type === "cellGroup") {
      selectEl = form.querySelector("#userFormCellGroupSelect, [data-cell-group-select], [name='cell_group_id'], [name='group_id']");
    } else if (type === "cell") {
      selectEl = form.querySelector("#userFormCellSelect, [data-cell-select], [name='cell_id']");
    } else if (type === "church") {
      selectEl = form.querySelector("#userFormChurchSelect, [data-church-select], [name='church_id']");
    } else if (type === "pastor") {
      selectEl = form.querySelector("[data-pastor-select], [name='pastor_in_charge'], [name='pastor_responsavel'], [name='baptizado_por']");
    }

    handleQuickEntitySelect(selectEl, type);
  });

  // Export functions globally
  window.openQuickEntityModal = openQuickEntityModal;
  window.handleQuickEntitySelect = handleQuickEntitySelect;
  window.createQuickCellGroup = createQuickCellGroup;
  window.createQuickCell = createQuickCell;
  window.createQuickChurch = createQuickChurch;
  window.createQuickPastor = createQuickPastor;
  window.applyCreatedEntityToSelect = applyCreatedEntityToSelect;

})(typeof window !== "undefined" ? window : globalThis);
