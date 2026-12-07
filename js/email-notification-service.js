/**
 * CE Portal — Client-side Email Notification & Security Alert Service
 * Connects to the backend SMTP engine to dispatch transactional notifications
 * for new user account association, email replacement (Gmail, Hotmail, etc.),
 * password changes, and SMTP connectivity testing.
 * Standardized according to Google & GitHub security alert notification practices.
 */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CEEmailService = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var API_BASE = "/api/email";

  /**
   * Helper for fetch API with graceful fallback
   */
  async function apiRequest(endpoint, method = "GET", data = null) {
    try {
      var options = {
        method: method,
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
      };
      if (data && method !== "GET") {
        options.body = JSON.stringify(data);
      }
      var res = await fetch(API_BASE + endpoint, options);
      if (!res.ok) {
        var errBody = {};
        try { errBody = await res.json(); } catch (_) {}
        return {
          ok: false,
          error: errBody.error || `HTTP ${res.status}: ${res.statusText}`,
          status: res.status,
        };
      }
      return await res.json();
    } catch (netErr) {
      console.warn("[CE Email Service] Network notice:", endpoint, netErr);
      return {
        ok: false,
        error: netErr.message || "Erro de conexão ao servidor de e-mail",
        simulated: true,
      };
    }
  }

  /**
   * Get active SMTP configuration and connection status
   */
  async function getSmtpStatus() {
    return await apiRequest("/status", "GET");
  }

  /**
   * Test SMTP server handshake and credentials
   */
  async function verifySmtpConnection() {
    return await apiRequest("/verify", "POST");
  }

  /**
   * Send test email to target address (e.g. personal Gmail or Hotmail)
   */
  async function sendTestEmail(targetEmail, userName = "Administrador") {
    var email = String(targetEmail || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return { ok: false, error: "Por favor, indique um endereço de e-mail válido para o teste." };
    }
    return await apiRequest("/test", "POST", {
      to: email,
      name: userName,
    });
  }

  var SUPPRESSED_EMAIL_RECIPIENTS = new Set([
    "eduardapaula.jm@gmail.com",
    "mev@embaixadadecristo.org",
    "pastor.kene@embaixadadecristo.org",
    "pr@embaixadadecristo.org"
  ]);

  var DEFAULT_LEADERSHIP_CC = [
    "salesiomachava@gmail.com"
  ];

  function resolveCcList(ccOption, primaryTo) {
    var raw = Array.isArray(ccOption)
      ? ccOption
      : (typeof ccOption === "string" && ccOption.trim()
        ? ccOption.split(/[;,]+/)
        : DEFAULT_LEADERSHIP_CC);
    var normTo = String(primaryTo || "").trim().toLowerCase();
    var seen = new Set();
    return raw
      .map(function (item) { return String(item || "").trim().toLowerCase(); })
      .filter(function (email) {
        if (!email || !email.includes("@") || email === normTo || seen.has(email) || SUPPRESSED_EMAIL_RECIPIENTS.has(email)) return false;
        seen.add(email);
        return true;
      });
  }

  /**
   * Dispatch notification when a new account is created or associated with a personal email
   */
  async function notifyAccountAssociation(options = {}) {
    var user = options.user || {};
    var email = String(options.email || user.email || "").trim().toLowerCase();
    var name = options.name || user.name || user.full_name || "Membro / Líder";
    var role = options.role || user.role || user.role_name || "Líder de Célula";
    var church = options.church || user.church_name || "Embaixada de Cristo";
    var cell = options.cell || user.cell_name || "";
    var cellGroup = options.cellGroup || user.cell_group_name || "";
    var password = options.password || user.password || "";
    var supervisorName = options.supervisorName || "";
    var cellLeaderName = options.cellLeaderName || "";
    var performedBy = options.performedBy || options.changedBy || (window.activeUser?.name || "Administração");
    var performedByRole = options.performedByRole || (window.activeUser?.role || "");

    if (!email || !email.includes("@")) {
      return { ok: false, error: "E-mail de destinatário ausente ou inválido." };
    }

    // Check if the recipient themselves has email suppressed (e.g. Sister Eduarda or Pastor Kene)
    if (SUPPRESSED_EMAIL_RECIPIENTS.has(email)) {
      return { ok: true, suppressed: true, message: "E-mail suprimido a pedido do utilizador (WhatsApp exclusivo)." };
    }

    // 1. Send clean, personalized welcome email to the assigned user (no CC so user's email remains personal)
    var result = await apiRequest("/send", "POST", {
      type: "account_associated",
      to: email,
      cc: [],
      name: name,
      role: role,
      church: church,
      cell: cell,
      cellGroup: cellGroup,
      password: password,
      supervisorName: supervisorName,
      cellLeaderName: cellLeaderName,
      performedBy: performedBy,
      performedByRole: performedByRole,
    });

    // 2. Separately notify Super Admin with a dedicated administrative report email
    if (options.notifyAdmin !== false && email !== "salesiomachava@gmail.com") {
      try {
        await notifyAdminLeadershipEvent({
          title: `Nova Conta Associada: ${name} (${role})`,
          actionSummary: `Atribuição de Conta / Perfil (${role}) para ${name} na Célula "${cell || "—"}"`,
          church: church,
          cell: cell,
          cellGroup: cellGroup,
          targetPersonName: name,
          targetRole: role,
          targetEmail: email,
          targetPhone: user.phone || options.phone || "",
          performedBy: performedBy,
          performedByRole: performedByRole,
        });
      } catch (adminErr) {
        console.warn("[CE Email Service] Admin notification notice:", adminErr);
      }
    }

    // Mirror in audit log
    try {
      if (typeof window.recordAuditLog === "function") {
        window.recordAuditLog("USER_EMAIL_ASSOCIATED", {
          user_id: user.id || "",
          user_name: name,
          email: email,
          role: role,
          cell: cell,
          cell_group: cellGroup,
          performed_by: performedBy,
        });
      }
    } catch (_) {}

    return result;
  }

  /**
   * Dispatch dedicated administrative event notification to Super Admin (Salésio Machava)
   */
  async function notifyAdminLeadershipEvent(options = {}) {
    var adminEmail = "salesiomachava@gmail.com";
    var actionSummary = options.actionSummary || options.title || "Actividade Ministerial no Portal";
    var cell = options.cell || options.cellName || "";
    var cellGroup = options.cellGroup || options.cellGroupName || "";
    var church = options.church || options.churchName || "Embaixada de Cristo";
    var targetName = options.targetPersonName || options.name || "";
    var targetRole = options.targetRole || options.role || "";
    var targetPhone = options.targetPhone || options.phone || "";
    var targetEmail = options.targetEmail || options.email || "";
    var performedBy = options.performedBy || (window.activeUser?.name || "Liderança");
    var performedByRole = options.performedByRole || (window.activeUser?.role || "");

    return await apiRequest("/send", "POST", {
      type: "admin_event_notification",
      to: adminEmail,
      cc: [],
      name: "Salésio Machava",
      role: "Super Admin",
      church: church,
      cell: cell,
      cellGroup: cellGroup,
      targetPersonName: targetName,
      targetRole: targetRole,
      targetPhone: targetPhone,
      targetEmail: targetEmail,
      actionSummary: actionSummary,
      performedBy: performedBy,
      performedByRole: performedByRole,
      title: options.title || `Actividade Ministerial: ${actionSummary}`,
    });
  }

  /**
   * Dispatch security alert when an email address is updated / replaced
   */
  async function notifyEmailChanged(options = {}) {
    var user = options.user || {};
    var oldEmail = String(options.oldEmail || "").trim().toLowerCase();
    var newEmail = String(options.newEmail || user.email || "").trim().toLowerCase();
    var name = options.name || user.name || user.full_name || "Utilizador";
    var role = options.role || user.role || user.role_name || "Utilizador do Portal";
    var church = options.church || user.church_name || "Embaixada de Cristo";
    var performedBy = options.performedBy || options.changedBy || (window.activeUser?.name || "Administração");
    var ccList = resolveCcList(options.cc, newEmail);

    if (!newEmail || !newEmail.includes("@")) {
      return { ok: false, error: "Novo endereço de e-mail inválido." };
    }

    // Send security notification to the new email address with CC to leadership
    var resultNew = await apiRequest("/send", "POST", {
      type: "email_changed",
      to: newEmail,
      cc: ccList,
      name: name,
      role: role,
      church: church,
      oldEmail: oldEmail,
      newEmail: newEmail,
      performedBy: performedBy,
    });

    // Optionally notify old email if it was a valid personal address
    if (oldEmail && oldEmail.includes("@") && oldEmail !== newEmail && !oldEmail.endsWith("@example.com")) {
      try {
        await apiRequest("/send", "POST", {
          type: "email_changed",
          to: oldEmail,
          cc: ccList,
          name: name,
          role: role,
          church: church,
          oldEmail: oldEmail,
          newEmail: newEmail,
          performedBy: performedBy,
        });
      } catch (_) {}
    }

    try {
      if (typeof window.recordAuditLog === "function") {
        window.recordAuditLog("USER_EMAIL_CHANGED", {
          user_id: user.id || "",
          user_name: name,
          old_email: oldEmail,
          new_email: newEmail,
          cc: ccList,
          performed_by: performedBy,
        });
      }
    } catch (_) {}

    return resultNew;
  }

  /**
   * Dispatch security alert when a password is reset or modified
   */
  async function notifyPasswordChanged(options = {}) {
    var user = options.user || {};
    var email = String(options.email || user.email || "").trim().toLowerCase();
    var name = options.name || user.name || user.full_name || "Utilizador";
    var role = options.role || user.role || user.role_name || "Utilizador do Portal";
    var church = options.church || user.church_name || "Embaixada de Cristo";
    var performedBy = options.performedBy || options.changedBy || (window.activeUser?.name || "Administração");
    var ccList = resolveCcList(options.cc, email);

    if (!email || !email.includes("@")) {
      return { ok: false, error: "E-mail de destinatário ausente." };
    }

    var result = await apiRequest("/send", "POST", {
      type: "password_changed",
      to: email,
      cc: ccList,
      name: name,
      role: role,
      church: church,
      performedBy: performedBy,
    });

    try {
      if (typeof window.recordAuditLog === "function") {
        window.recordAuditLog("USER_PASSWORD_CHANGED", {
          user_id: user.id || "",
          user_name: name,
          email: email,
          cc: ccList,
          performed_by: performedBy,
        });
      }
    } catch (_) {}

    return result;
  }

  /**
   * Dispatch leadership notification (Admin Event Notification)
   * Sends exclusively to Super Admin (and local pastor if applicable); Sister Eduarda and Pastor Kene receive WhatsApp.
   */
  async function notifyLeadershipWithCc(options = {}) {
    var adminEmail = "salesiomachava@gmail.com";
    var ccList = resolveCcList(options.cc, adminEmail);
    var payload = {
      type: "admin_event_notification",
      to: adminEmail,
      cc: ccList,
      subject: options.subject || options.title || "[Embaixada de Cristo] Notificação de Liderança",
      title: options.title || "Notificação do Ministério de Células",
      actionSummary: options.message || options.title || "",
      name: "Salésio Machava",
      role: "Super Admin",
      church: options.church || "Embaixada de Cristo",
      cell: options.cell || "",
      cellGroup: options.cellGroup || "",
      targetPersonName: options.targetPersonName || options.target_name || "",
      targetRole: options.targetRole || options.target_role || "",
      targetPhone: options.targetPhone || options.target_phone || "",
      targetEmail: options.targetEmail || options.target_email || "",
      performedBy: options.performedBy || (window.activeUser?.name || "Portal CE"),
      performedByRole: options.performedByRole || (window.activeUser?.role || "Liderança"),
    };
    return await apiRequest("/send", "POST", payload);
  }

  /**
   * Save updated SMTP configuration
   */
  async function updateSmtpConfig(config) {
    return await apiRequest("/config", "POST", config);
  }

  /**
   * Render SMTP Diagnostics & Testing Card in Settings
   */
  function renderSmtpSettingsCard(containerId) {
    var container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = `
      <div class="card glass-card border-0 shadow-sm mb-4" id="smtpSettingsCard">
        <div class="card-header bg-transparent border-secondary border-opacity-25 py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div class="d-flex align-items-center gap-2">
            <span class="p-2 rounded-3 text-warning" style="background: rgba(217, 119, 6, 0.15);">
              <i class="bi bi-envelope-at-fill fs-5"></i>
            </span>
            <div>
              <h5 class="mb-0 text-white fw-bold">Servidor de E-mail (SMTP) & Notificações de Segurança</h5>
              <small class="text-secondary">Padrão Google & GitHub para alertas de associação de contas, alteração de e-mail e redefinição de senhas</small>
            </div>
          </div>
          <span id="smtpStatusBadge" class="badge bg-secondary-subtle text-secondary border border-secondary-subtle">
            <span class="spinner-border spinner-border-sm me-1" role="status"></span> A verificar...
          </span>
        </div>
        <div class="card-body p-3 p-md-4">
          <div class="row g-3">
            <div class="col-12 col-md-4">
              <label class="form-label small text-secondary">Servidor SMTP (Host)</label>
              <input type="text" id="smtpInputHost" class="form-control form-control-sm font-monospace" placeholder="smtp.gmail.com / mail.embaixadadecristo.org">
            </div>
            <div class="col-6 col-md-2">
              <label class="form-label small text-secondary">Porta</label>
              <input type="number" id="smtpInputPort" class="form-control form-control-sm font-monospace" placeholder="587 / 465">
            </div>
            <div class="col-6 col-md-3">
              <label class="form-label small text-secondary">Utilizador / E-mail</label>
              <input type="text" id="smtpInputUser" class="form-control form-control-sm" placeholder="notificacoes@embaixadadecristo.org">
            </div>
            <div class="col-12 col-md-3">
              <label class="form-label small text-secondary">Palavra-passe / App Key</label>
              <input type="password" id="smtpInputPass" class="form-control form-control-sm" placeholder="••••••••••••">
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label small text-secondary">Nome do Remetente Oficial</label>
              <input type="text" id="smtpInputFromName" class="form-control form-control-sm" placeholder="Embaixada de Cristo • Portal">
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label small text-secondary">E-mail do Remetente (From)</label>
              <input type="email" id="smtpInputFromEmail" class="form-control form-control-sm" placeholder="admin@embaixadadecristo.org">
            </div>
          </div>

          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3 pt-3 border-top border-secondary border-opacity-25">
            <div class="d-flex align-items-center gap-2">
              <button type="button" class="btn btn-sm btn-outline-cyan" id="btnSaveSmtpConfig">
                <i class="bi bi-save me-1"></i> Guardar Configuração
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary" id="btnRefreshSmtpStatus">
                <i class="bi bi-arrow-repeat me-1"></i> Testar Conexão
              </button>
            </div>
            <div class="d-flex align-items-center gap-2 w-100 w-md-auto mt-2 mt-md-0">
              <input type="email" id="smtpTestRecipientInput" class="form-control form-control-sm" placeholder="seu.email@gmail.com" style="min-width: 220px;">
              <button type="button" class="btn btn-sm btn-ce-gold text-nowrap" id="btnSendTestEmail">
                <i class="bi bi-send me-1"></i> Enviar E-mail de Teste
              </button>
            </div>
          </div>

          <div id="smtpActionFeedback" class="mt-3 d-none"></div>

          <!-- Recent Dispatch History -->
          <div class="mt-4 pt-3 border-top border-secondary border-opacity-25">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="small fw-semibold text-white text-uppercase" style="letter-spacing: 0.5px;">
                <i class="bi bi-clock-history me-1 text-info"></i> Registo Recente de Envios de E-mail
              </span>
              <span class="badge bg-dark-subtle text-secondary small" id="smtpHistoryCount">0 envios</span>
            </div>
            <div class="table-responsive rounded border border-secondary border-opacity-25" style="max-height: 220px; overflow-y: auto;">
              <table class="table table-sm table-dark table-hover mb-0 small" style="background: rgba(15, 23, 42, 0.6);">
                <thead class="table-secondary table-opacity-10 text-secondary sticky-top">
                  <tr>
                    <th class="ps-3">Data / Hora</th>
                    <th>Tipo</th>
                    <th>Destinatário</th>
                    <th>Assunto</th>
                    <th class="text-end pe-3">Estado</th>
                  </tr>
                </thead>
                <tbody id="smtpHistoryTableBody">
                  <tr><td colspan="5" class="text-center text-muted py-3">Nenhum registo de envio recente.</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    loadSmtpCardData();
    bindSmtpCardEvents();
  }

  async function loadSmtpCardData() {
    var status = await getSmtpStatus();
    var badge = document.getElementById("smtpStatusBadge");
    var hostInp = document.getElementById("smtpInputHost");
    var portInp = document.getElementById("smtpInputPort");
    var userInp = document.getElementById("smtpInputUser");
    var passInp = document.getElementById("smtpInputPass");
    var fromNameInp = document.getElementById("smtpInputFromName");
    var fromEmailInp = document.getElementById("smtpInputFromEmail");
    var historyCount = document.getElementById("smtpHistoryCount");
    var historyBody = document.getElementById("smtpHistoryTableBody");

    if (status && status.config) {
      if (hostInp && !hostInp.value) hostInp.value = status.config.host || "";
      if (portInp && !portInp.value) portInp.value = status.config.port || 587;
      if (userInp && !userInp.value) userInp.value = status.config.user || "";
      if (fromNameInp && !fromNameInp.value) fromNameInp.value = status.config.fromName || "";
      if (fromEmailInp && !fromEmailInp.value) fromEmailInp.value = status.config.fromEmail || "";
    }

    if (badge) {
      if (status && status.ok && status.connection && status.connection.ok) {
        badge.className = "badge bg-success-subtle text-success border border-success-subtle";
        badge.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i> Conectado (${status.connection.latencyMs || 0}ms)`;
      } else if (status && status.config && status.config.isConfigured) {
        badge.className = "badge bg-warning-subtle text-warning border border-warning-subtle";
        badge.innerHTML = `<i class="bi bi-exclamation-triangle-fill me-1"></i> Configurado / Teste Pendente`;
      } else {
        badge.className = "badge bg-info-subtle text-info border border-info-subtle";
        badge.innerHTML = `<i class="bi bi-info-circle me-1"></i> Modo Simulação Ativo`;
      }
    }

    if (status && Array.isArray(status.history)) {
      if (historyCount) historyCount.textContent = `${status.history.length} envios`;
      if (historyBody) {
        if (!status.history.length) {
          historyBody.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-3">Nenhum registo de envio recente.</td></tr>`;
        } else {
          historyBody.innerHTML = status.history.map(function (item) {
            var statusBadge = item.status === "sent"
              ? `<span class="badge bg-success">Enviado</span>`
              : item.status === "simulated"
                ? `<span class="badge bg-info text-dark">Simulado</span>`
                : `<span class="badge bg-danger">Falha</span>`;
            var timeStr = item.timestamp ? new Date(item.timestamp).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";
            var typeLabel = item.type === "account_associated"
              ? "Nova Conta"
              : item.type === "email_changed"
                ? "E-mail Alterado"
                : item.type === "password_changed"
                  ? "Senha Alterada"
                  : "Teste";
            return `
              <tr>
                <td class="ps-3 text-secondary">${timeStr}</td>
                <td><span class="badge bg-secondary-subtle text-white border border-secondary">${typeLabel}</span></td>
                <td class="font-monospace text-info">${escapeHtml(item.recipient)}</td>
                <td class="text-truncate" style="max-width: 200px;">${escapeHtml(item.subject || "Notificação")}</td>
                <td class="text-end pe-3">${statusBadge}</td>
              </tr>
            `;
          }).join("");
        }
      }
    }
  }

  function bindSmtpCardEvents() {
    var saveBtn = document.getElementById("btnSaveSmtpConfig");
    var testBtn = document.getElementById("btnSendTestEmail");
    var refreshBtn = document.getElementById("btnRefreshSmtpStatus");
    var feedback = document.getElementById("smtpActionFeedback");

    function showFeedback(msg, isSuccess = true) {
      if (!feedback) return;
      feedback.className = `alert ${isSuccess ? "alert-success" : "alert-warning"} d-flex align-items-center gap-2 p-2 small`;
      feedback.innerHTML = `<i class="bi bi-${isSuccess ? "check-circle" : "exclamation-triangle"}-fill"></i> <div>${escapeHtml(msg)}</div>`;
      feedback.classList.remove("d-none");
      setTimeout(function () { feedback.classList.add("d-none"); }, 6000);
    }

    if (saveBtn) {
      saveBtn.onclick = async function () {
        saveBtn.disabled = true;
        saveBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> A guardar...`;
        var updates = {
          host: document.getElementById("smtpInputHost")?.value,
          port: document.getElementById("smtpInputPort")?.value,
          user: document.getElementById("smtpInputUser")?.value,
          pass: document.getElementById("smtpInputPass")?.value,
          fromName: document.getElementById("smtpInputFromName")?.value,
          fromEmail: document.getElementById("smtpInputFromEmail")?.value,
        };
        var res = await updateSmtpConfig(updates);
        saveBtn.disabled = false;
        saveBtn.innerHTML = `<i class="bi bi-save me-1"></i> Guardar Configuração`;
        if (res && res.ok) {
          showFeedback("Configuração SMTP guardada com sucesso!");
          loadSmtpCardData();
        } else {
          showFeedback(res?.error || "Falha ao guardar configuração SMTP", false);
        }
      };
    }

    if (refreshBtn) {
      refreshBtn.onclick = async function () {
        refreshBtn.disabled = true;
        refreshBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> A testar...`;
        var res = await verifySmtpConnection();
        refreshBtn.disabled = false;
        refreshBtn.innerHTML = `<i class="bi bi-arrow-repeat me-1"></i> Testar Conexão`;
        if (res && res.ok) {
          showFeedback(res.message || "Conexão SMTP validada com sucesso!");
        } else {
          showFeedback(res?.message || res?.error || "Servidor SMTP não respondeu", false);
        }
        loadSmtpCardData();
      };
    }

    if (testBtn) {
      testBtn.onclick = async function () {
        var inp = document.getElementById("smtpTestRecipientInput");
        var target = inp ? inp.value.trim() : "";
        if (!target) {
          showFeedback("Por favor, introduza um e-mail de teste (ex: seu.email@gmail.com).", false);
          return;
        }
        testBtn.disabled = true;
        testBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> A enviar...`;
        var res = await sendTestEmail(target, window.activeUser?.name || "Administrador");
        testBtn.disabled = false;
        testBtn.innerHTML = `<i class="bi bi-send me-1"></i> Enviar E-mail de Teste`;
        if (res && res.ok) {
          showFeedback(`E-mail de teste enviado para ${target}! ${res.simulated ? "(Modo Simulação)" : ""}`);
        } else {
          showFeedback(res?.error || "Falha ao enviar e-mail de teste.", false);
        }
        loadSmtpCardData();
      };
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  return {
    getSmtpStatus: getSmtpStatus,
    verifySmtpConnection: verifySmtpConnection,
    sendTestEmail: sendTestEmail,
    notifyAccountAssociation: notifyAccountAssociation,
    notifyEmailChanged: notifyEmailChanged,
    notifyPasswordChanged: notifyPasswordChanged,
    notifyLeadershipWithCc: notifyLeadershipWithCc,
    notifyAdminLeadershipEvent: notifyAdminLeadershipEvent,
    updateSmtpConfig: updateSmtpConfig,
    renderSmtpSettingsCard: renderSmtpSettingsCard,
  };
});
