/**
 * AI Report WhatsApp Dispatcher — Christ Embassy Mozambique Operations
 * Formats, customizes, and dispatches executive report summaries directly to WhatsApp
 * (web or mobile) with direct contact selector for Pastors, Deacons & Cell Leaders.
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

  function getLeadersContacts() {
    const list = [];
    const st = window.state || {};
    const users = st.users || [];

    users.forEach((u) => {
      const phone = u.phone || u.telefone || u.whatsapp;
      if (phone) {
        list.push({
          name: u.name || u.full_name || "Líder",
          role: u.role || "Obreiro",
          phone: String(phone).trim(),
          church: u.church_name || ""
        });
      }
    });

    // Add standard pastoral defaults if empty
    if (list.length === 0) {
      list.push(
        { name: "Pastor Principal / Gabinete Pastoral", role: "Main Pastor", phone: "+258840001000", church: "Maputo HQ" },
        { name: "Pastora Clarissa", role: "Church Pastor", phone: "+258840001002", church: "E.C. Matola" },
        { name: "Pastora Reina Ume", role: "Church Pastor", phone: "+258840001006", church: "E.C. Choupal" },
        { name: "Pastor Valdemiro", role: "Church Pastor", phone: "+258840001003", church: "E.C. Maxaquene" }
      );
    }
    return list;
  }

  function cleanPhone(raw) {
    let p = String(raw || "").replace(/\D/g, "");
    if (p.startsWith("258")) return p;
    if (p.length === 9 && (p.startsWith("84") || p.startsWith("82") || p.startsWith("87") || p.startsWith("86") || p.startsWith("85") || p.startsWith("83"))) {
      return `258${p}`;
    }
    return p;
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

  const CEAIReportWhatsAppModal = {
    formatReportForWhatsApp(report) {
      if (!report) return "";
      if (report.whatsapp_summary) return report.whatsapp_summary;
      const isEn = getLang() === "en";
      const d = report.report_data || {};
      const title = (d.title || report.title || (isEn ? "OFFICIAL REPORT" : "RELATÓRIO OFICIAL")).toUpperCase();
      const church = d.church_scope || report.church_name || (isEn ? "Local Church" : "Igreja Local");
      const period = d.period_label || report.period_range || (isEn ? "Recent" : "Recente");
      const author = `${report.author_name} (${report.author_role})`;
      const summary = d.executive_summary || (isEn ? "Executive report generated successfully." : "Relatório executivo gerado com sucesso.");

      if (isEn) {
        return `🕊️ *CHRIST EMBASSY MOZAMBIQUE*\n📊 *${title}*\n📍 *Church:* ${church}\n📅 *Period:* ${period}\n👤 *Author:* ${author}\n\n📝 *SUMMARY:* ${summary}\n\n🔗 *Full A4 Document available in the CE Portal.*`;
      }
      return `🕊️ *CHRIST EMBASSY MOÇAMBIQUE*\n📊 *${title}*\n📍 *Igreja:* ${church}\n📅 *Período:* ${period}\n👤 *Autor:* ${author}\n\n📝 *RESUMO:* ${summary}\n\n🔗 *Documento Completo A4 disponível no CE Portal.*`;
    },

    buildWhatsAppUrl(phone, text) {
      const cleaned = cleanPhone(phone);
      const encodedText = encodeURIComponent(text || "");
      if (cleaned) {
        return `https://wa.me/${cleaned}?text=${encodedText}`;
      }
      return `https://api.whatsapp.com/send?text=${encodedText}`;
    },

    open(report) {
      if (!report) return;
      const isEn = getLang() === "en";
      let text = this.formatReportForWhatsApp(report);

      const leaders = getLeadersContacts();

      let modalEl = document.getElementById("ceAIReportWhatsAppModal");
      if (!modalEl) {
        modalEl = document.createElement("div");
        modalEl.id = "ceAIReportWhatsAppModal";
        modalEl.className = "modal fade";
        modalEl.tabIndex = -1;
        modalEl.setAttribute("aria-hidden", "true");
        document.body.appendChild(modalEl);
      }

      const modalTitle = isEn ? "Send Report Summary to WhatsApp" : "Enviar Resumo do Relatório para o WhatsApp";
      const selectLeaderLabel = isEn ? "SELECT RECIPIENT (PASTORS / LEADERS):" : "SELECIONAR DESTINATÁRIO (PASTORES / LÍDERES):";
      const chooseLeaderPlaceholder = isEn ? "-- Choose a leader from the list --" : "-- Escolha um líder da lista --";
      const directPhoneLabel = isEn ? "OR DIRECT NUMBER (+258...):" : "OU NÚMERO DIRECTO (+258...):";
      const formattedMsgLabel = isEn ? "MESSAGE FORMATTED FOR WHATSAPP:" : "MENSAGEM FORMATADA PARA O WHATSAPP:";
      const editMsgBtn = isEn ? "Edit message" : "Editar mensagem";
      const formattingHint = isEn
        ? "The *bold* and _italic_ symbols are natively styled by WhatsApp."
        : "Os símbolos *negrito* e _itálico_ são formatados nativamente pelo WhatsApp.";
      const cancelBtn = isEn ? "Cancel" : "Cancelar";
      const copyBtnText = isEn ? "Copy Message" : "Copiar Mensagem";
      const openWaBtn = isEn ? "Open in WhatsApp" : "Abrir no WhatsApp";

      modalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content text-white" style="background: #0f172a; border: 1px solid #1e293b; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);">
            <div class="modal-header" style="border-bottom: 1px solid #1e293b; background: rgba(37, 211, 102, 0.08);">
              <h5 class="modal-title d-flex align-items-center gap-2" style="color: #4ade80;">
                <i class="bi bi-whatsapp fs-4"></i>
                <span>${modalTitle}</span>
              </h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="${isEn ? "Close" : "Fechar"}"></button>
            </div>

            <div class="modal-body p-4">
              <!-- Recipient Selector -->
              <div class="row g-3 mb-3">
                <div class="col-md-6">
                  <label class="form-label small fw-semibold text-secondary">${selectLeaderLabel}</label>
                  <select class="form-select form-select-sm" id="waRecipientSelect" style="background: #1e293b; border-color: #334155; color: #f8fafc;">
                    <option value="">${chooseLeaderPlaceholder}</option>
                    ${leaders.map((l) => `
                      <option value="${escapeHtml(l.phone)}">${escapeHtml(l.name)} (${escapeHtml(l.role)} - ${escapeHtml(l.church)})</option>
                    `).join("")}
                  </select>
                </div>

                <div class="col-md-6">
                  <label class="form-label small fw-semibold text-secondary">${directPhoneLabel}</label>
                  <div class="input-group input-group-sm">
                    <span class="input-group-text" style="background: #1e293b; border-color: #334155; color: #94a3b8;"><i class="bi bi-telephone"></i></span>
                    <input type="tel" class="form-control" id="waDirectPhone" placeholder="+258 84 000 0000" style="background: #1e293b; border-color: #334155; color: #f8fafc;">
                  </div>
                </div>
              </div>

              <!-- Message Preview / Edit -->
              <div class="mb-3">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <label class="form-label small fw-semibold text-secondary mb-0">${formattedMsgLabel}</label>
                  <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none text-info" id="btnWaToggleEdit" style="font-size: 0.78rem;">
                    <i class="bi bi-pencil me-1"></i>${editMsgBtn}
                  </button>
                </div>
                <div class="position-relative">
                  <textarea class="form-control font-monospace" id="waMessageText" rows="11" style="background: #09101d; border: 1px solid #1e293b; color: #e2e8f0; font-size: 0.85rem; line-height: 1.5; resize: vertical;" readonly>${escapeHtml(text)}</textarea>
                </div>
                <small class="text-secondary" style="font-size: 0.75rem;">
                  <i class="bi bi-info-circle me-1"></i>${formattingHint}
                </small>
              </div>
            </div>

            <div class="modal-footer d-flex justify-content-between align-items-center" style="border-top: 1px solid #1e293b;">
              <button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">${cancelBtn}</button>
              <div class="d-flex align-items-center gap-2">
                <button type="button" class="btn btn-outline-info btn-sm" id="btnWaCopyText">
                  <i class="bi bi-clipboard me-1"></i>${copyBtnText}
                </button>
                <button type="button" class="btn btn-outline-light btn-sm" id="btnWaOpenAppManual" title="Abrir no aplicativo WhatsApp">
                  <i class="bi bi-box-arrow-up-right me-1"></i>${openWaBtn}
                </button>
                <button type="button" class="btn btn-success btn-sm fw-bold px-3 d-inline-flex align-items-center gap-1" id="btnWaOpenApp" style="background: #25D366; border-color: #25D366; color: #000;">
                  <i class="bi bi-send-fill"></i><span>${isEn ? "Send" : "Enviar"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
      bsModal.show();

      // Events
      const recipientSelect = modalEl.querySelector("#waRecipientSelect");
      const directPhoneInput = modalEl.querySelector("#waDirectPhone");
      const messageTextEl = modalEl.querySelector("#waMessageText");
      const toggleEditBtn = modalEl.querySelector("#btnWaToggleEdit");
      const copyBtn = modalEl.querySelector("#btnWaCopyText");
      const sendDirectBtn = modalEl.querySelector("#btnWaOpenApp");
      const manualOpenBtn = modalEl.querySelector("#btnWaOpenAppManual");

      recipientSelect?.addEventListener("change", (e) => {
        if (e.target.value) {
          directPhoneInput.value = e.target.value;
        }
      });

      toggleEditBtn?.addEventListener("click", () => {
        const isReadonly = messageTextEl.hasAttribute("readonly");
        if (isReadonly) {
          messageTextEl.removeAttribute("readonly");
          messageTextEl.focus();
          toggleEditBtn.innerHTML = isEn
            ? '<i class="bi bi-check-lg me-1"></i>Finish editing'
            : '<i class="bi bi-check-lg me-1"></i>Concluir edição';
        } else {
          messageTextEl.setAttribute("readonly", "true");
          toggleEditBtn.innerHTML = isEn
            ? '<i class="bi bi-pencil me-1"></i>Edit message'
            : '<i class="bi bi-pencil me-1"></i>Editar mensagem';
        }
      });

      copyBtn?.addEventListener("click", () => {
        navigator.clipboard.writeText(messageTextEl.value).then(() => {
          copyBtn.innerHTML = isEn
            ? '<i class="bi bi-check2 me-1"></i>Copied!'
            : '<i class="bi bi-check2 me-1"></i>Copiado!';
          setTimeout(() => {
            copyBtn.innerHTML = `<i class="bi bi-clipboard me-1"></i>${copyBtnText}`;
          }, 2000);
        });
      });

      manualOpenBtn?.addEventListener("click", () => {
        const phone = cleanPhone(directPhoneInput.value);
        const encodedText = encodeURIComponent(messageTextEl.value);
        const url = phone ? `https://wa.me/${phone}?text=${encodedText}` : `https://api.whatsapp.com/send?text=${encodedText}`;
        window.open(url, "_blank");
      });

      sendDirectBtn?.addEventListener("click", async () => {
        const phone = cleanPhone(directPhoneInput.value);
        const messageText = messageTextEl.value;

        if (!phone) {
          if (typeof window.showToast === "function") {
            window.showToast(isEn ? "Please select a recipient or type a phone number." : "Por favor, seleccione um destinatário ou introduza um número.", "warning");
          }
          directPhoneInput?.focus();
          return;
        }

        const origHtml = sendDirectBtn.innerHTML;
        sendDirectBtn.disabled = true;
        sendDirectBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> ${isEn ? "Sending..." : "A enviar..."}`;

        try {
          if (window.CEWhatsAppHub?.sendDirectWhatsAppMessage) {
            const res = await window.CEWhatsAppHub.sendDirectWhatsAppMessage(phone, messageText);
            if (res && res.ok) {
              sendDirectBtn.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i> ${isEn ? "Sent!" : "Enviado!"}`;
              if (typeof window.showToast === "function") {
                window.showToast(isEn ? `Message sent directly to ${phone}!` : `Mensagem enviada com sucesso para ${phone}!`, "success");
              }
              setTimeout(() => {
                bsModal.hide();
                sendDirectBtn.disabled = false;
                sendDirectBtn.innerHTML = origHtml;
              }, 1400);
              return;
            }
          }
          sendDirectBtn.disabled = false;
          sendDirectBtn.innerHTML = origHtml;
          if (typeof window.showToast === "function") {
            window.showToast(isEn ? "Gateway could not send directly. Check WhatsApp Gateway connection." : "Não foi possível enviar directamente. Verifique a ligação do Gateway WhatsApp.", "warning");
          }
        } catch (_) {
          sendDirectBtn.disabled = false;
          sendDirectBtn.innerHTML = origHtml;
        }
      });
    }
  };

  window.CEAIReportWhatsAppModal = CEAIReportWhatsAppModal;
})();
