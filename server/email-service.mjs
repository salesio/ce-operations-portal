/**
 * CE Portal — Professional Email Notification & SMTP Dispatch Engine
 * Standardized after Google and GitHub security notification architectures.
 * Provides localized (PT-MZ) transactional security and welcome alerts for:
 *  - New account association (welcome note & credential confirmation)
 *  - Email address replacement (security alert to new & previous address)
 *  - Password reset / modification (security alert with timestamp & device info)
 *  - SMTP health verification & test email dispatch
 */

import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";

const CONFIG_FILE = path.resolve(process.cwd(), ".smtp-config.json");
const SUPABASE_ENV_FILE = "/opt/supabase/.env";

let cachedTransporter = null;
let currentConfigHash = "";
const dispatchHistory = [];
const MAX_HISTORY = 50;

/**
 * Emails that should NEVER receive email notifications (per leadership preference: notifications delivered via WhatsApp).
 */
export const SUPPRESSED_EMAIL_RECIPIENTS = new Set([
  "eduardapaula.jm@gmail.com",
  "mev@embaixadadecristo.org",
  "pastor.kene@embaixadadecristo.org",
  "pr@embaixadadecristo.org"
]);

/**
 * Format date in Maputo Time (CAT, UTC+2) in Portuguese
 */
export function formatMaputoDateTime(date = new Date()) {
  try {
    const d = typeof date === "string" || typeof date === "number" ? new Date(date) : date;
    const formatter = new Intl.DateTimeFormat("pt-PT", {
      timeZone: "Africa/Maputo",
      dateStyle: "full",
      timeStyle: "medium",
    });
    return `${formatter.format(d)} (Horário de Maputo / CAT)`;
  } catch (_) {
    return new Date().toLocaleString("pt-PT") + " (CAT)";
  }
}

/**
 * Read default config from /opt/supabase/.env if available
 */
function readSupabaseEnvDefaults() {
  const defaults = {
    host: "smtp.example.com",
    port: 587,
    secure: false,
    user: "user",
    pass: "password",
    fromEmail: "admin@embaixadadecristo.org",
    fromName: "Embaixada de Cristo",
  };

  try {
    if (fs.existsSync(SUPABASE_ENV_FILE)) {
      const content = fs.readFileSync(SUPABASE_ENV_FILE, "utf8");
      const lines = content.split("\n");
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const [k, ...vParts] = trimmed.split("=");
        const v = vParts.join("=").replace(/^['"]|['"]$/g, "").trim();
        if (k === "SMTP_HOST" && v) defaults.host = v;
        if (k === "SMTP_PORT" && v) defaults.port = Number(v) || 587;
        if (k === "SMTP_USER" && v) defaults.user = v;
        if (k === "SMTP_PASS" && v) defaults.pass = v;
        if (k === "SMTP_ADMIN_EMAIL" && v) defaults.fromEmail = v;
        if (k === "SMTP_SENDER_NAME" && v) defaults.fromName = v;
      }
    }
  } catch (_) {}

  return defaults;
}

/**
 * Load active SMTP configuration
 */
export function getSmtpConfig() {
  const supDefaults = readSupabaseEnvDefaults();

  let fileConfig = {};
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      fileConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")) || {};
    }
  } catch (_) {}

  const host = process.env.SMTP_HOST || fileConfig.host || supDefaults.host || "smtp.example.com";
  const port = Number(process.env.SMTP_PORT || fileConfig.port || supDefaults.port || 587);
  const secure = fileConfig.secure !== undefined ? Boolean(fileConfig.secure) : (port === 465);
  const user = process.env.SMTP_USER || fileConfig.user || supDefaults.user || "";
  const pass = process.env.SMTP_PASS || fileConfig.pass || supDefaults.pass || "";
  const fromEmail = process.env.SMTP_ADMIN_EMAIL || fileConfig.fromEmail || supDefaults.fromEmail || "admin@embaixadadecristo.org";
  const fromName = process.env.SMTP_SENDER_NAME || fileConfig.fromName || supDefaults.fromName || "Embaixada de Cristo";

  const isConfigured = Boolean(
    host &&
    host !== "smtp.example.com" &&
    user &&
    user !== "user" &&
    pass &&
    pass !== "password"
  );

  return {
    host,
    port,
    secure,
    user,
    pass,
    fromEmail,
    fromName,
    isConfigured,
  };
}

/**
 * Save user-overridden SMTP configuration
 */
export function saveSmtpConfig(updates = {}) {
  const current = getSmtpConfig();
  const next = {
    host: updates.host !== undefined ? String(updates.host).trim() : current.host,
    port: updates.port !== undefined ? Number(updates.port) || 587 : current.port,
    secure: updates.secure !== undefined ? Boolean(updates.secure) : current.secure,
    user: updates.user !== undefined ? String(updates.user).trim() : current.user,
    pass: updates.pass !== undefined ? String(updates.pass).trim() : current.pass,
    fromEmail: updates.fromEmail !== undefined ? String(updates.fromEmail).trim() : current.fromEmail,
    fromName: updates.fromName !== undefined ? String(updates.fromName).trim() : current.fromName,
  };

  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), "utf8");
  cachedTransporter = null;
  return getSmtpConfig();
}

/**
 * Create or reuse nodemailer transporter
 */
export function getTransporter() {
  const config = getSmtpConfig();
  const hash = `${config.host}:${config.port}:${config.user}:${config.secure}`;

  if (cachedTransporter && currentConfigHash === hash) {
    return cachedTransporter;
  }

  const transportOptions = {
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: (config.user && config.pass) ? {
      user: config.user,
      pass: config.pass,
    } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  };

  cachedTransporter = nodemailer.createTransport(transportOptions);
  currentConfigHash = hash;
  return cachedTransporter;
}

/**
 * Verify SMTP connection
 */
export async function verifySmtpConnection() {
  const config = getSmtpConfig();
  const startTime = Date.now();

  if (!config.isConfigured) {
    return {
      ok: false,
      configured: false,
      host: config.host,
      port: config.port,
      user: config.user,
      latencyMs: 0,
      message: "Servidor SMTP com credenciais padrão ou incompletas (ex: smtp.example.com). Insira credenciais válidas para conexão ativa.",
    };
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();
    const latencyMs = Date.now() - startTime;
    return {
      ok: true,
      configured: true,
      host: config.host,
      port: config.port,
      user: config.user,
      latencyMs,
      message: `Conexão SMTP verificada com sucesso com ${config.host}:${config.port} (${latencyMs}ms).`,
    };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    return {
      ok: false,
      configured: true,
      host: config.host,
      port: config.port,
      user: config.user,
      latencyMs,
      message: err.message || "Falha na conexão SMTP",
      code: err.code || "SMTP_VERIFY_ERROR",
    };
  }
}

/**
 * Generate standard HTML and Text body following Google & GitHub design patterns
 */
export function renderNotificationTemplate({
  type = "account_associated",
  userName = "Membro / Líder",
  userEmail = "",
  userRole = "Líder de Célula",
  churchName = "E.C. Maputo Central - Sede",
  cellName = "",
  cellGroupName = "",
  oldEmail = "",
  newEmail = "",
  password = "",
  supervisorName = "",
  cellLeaderName = "",
  targetPersonName = "",
  targetRole = "",
  targetPhone = "",
  targetEmail = "",
  actionSummary = "",
  performedBy = "Administração / Líder de Grupo",
  performedByRole = "",
  customTitle = "",
  portalUrl = "https://portal.embaixadadecristo.org",
  supportEmail = "suporte@embaixadadecristo.org",
}) {
  const dateFormatted = formatMaputoDateTime();
  let badgeBg = "#ecfdf5";
  let badgeBorder = "#a7f3d0";
  let badgeColor = "#059669"; // Emerald
  let badgeIcon = "🛡️";
  let title = customTitle || "Notificação de Conta";
  let subject = "";
  let leadText = "";
  let detailsRows = [];
  let securityNotice = "";

  const normRole = String(userRole || targetRole || "").toLowerCase().trim();
  const isCellLeader = normRole.includes("líder de célula") || normRole.includes("cell leader");
  const isCellAssistant = normRole.includes("assistente") || normRole.includes("assistant");
  const isFollowUpHead = normRole.includes("follow-up") || normRole.includes("followup") || normRole.includes("acompanhamento");

  // 1. Administrative Event Alert (Sent directly to Super Admin)
  if (type === "admin_event_notification" || type === "leadership_notification" || type === "leadership_cc_notification" || type === "cell_created" || type === "cell_created_in_group" || type === "cell_leader_assigned") {
    badgeBg = "#fef3c7";
    badgeBorder = "#fde68a";
    badgeColor = "#b45309"; // Amber / Gold
    badgeIcon = "📋";
    title = customTitle || (actionSummary ? actionSummary : (cellName ? `Registo Ministerial: Célula "${cellName}" (${cellGroupName || churchName})` : "Notificação Administrativa de Células"));
    subject = `[Embaixada de Cristo — Notificação Admin] ${title}`;
    leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName || "Super Admin")}</strong>,<br>Informamos sobre uma nova actividade registada no Ministério de Células e Liderança no Portal de Operações da Embaixada de Cristo:`;
    detailsRows = [
      ["Quem Realizou", `${escapeHtml(performedBy)}${performedByRole ? ` (${escapeHtml(performedByRole)})` : ""}`],
      ["Actividade / Acção", escapeHtml(actionSummary || title)],
      ["Igreja / Congregação", escapeHtml(churchName)],
      ...(cellGroupName ? [["Grupo de Células", escapeHtml(cellGroupName)]] : []),
      ...(cellName ? [["Célula", escapeHtml(cellName)]] : []),
      ...(targetPersonName ? [["Pessoa Nomeada / Atribuída", `${escapeHtml(targetPersonName)}${targetRole ? ` (${escapeHtml(targetRole)})` : ""}`]] : []),
      ...(targetPhone || targetEmail ? [["Contacto da Pessoa", [targetPhone, targetEmail].filter(Boolean).map(escapeHtml).join(" • ")]] : []),
      ["Data e Hora do Registo", dateFormatted],
      ["Origem da Acção", "Portal Web de Operações"],
    ];
    securityNotice = `Esta notificação informativa foi gerada automaticamente e enviada exclusivamente à administração para efeitos de auditoria, acompanhamento em tempo real e supervisão pastoral.`;
  }
  // 2. Account Welcome & Role Assignment (Sent directly to the newly assigned person)
  else if (type === "account_associated" || type === "welcome") {
    if (isCellLeader) {
      badgeBg = "#fefce8";
      badgeBorder = "#fef08a";
      badgeColor = "#a16207"; // Gold
      badgeIcon = "👑";
      title = `Bem-vindo(a) à Liderança da Célula ${cellName || ""}`;
      subject = `[Embaixada de Cristo] Bem-vindo(a) à Liderança da Célula ${cellName || ""}`;
      leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName)}</strong>,<br>A sua conta foi configurada e associada com sucesso como <strong style="color: #ca8a04;">Líder da Célula ${escapeHtml(cellName || "")}</strong> no grupo de células <strong style="color: #0f172a;">${escapeHtml(cellGroupName || "—")}</strong> (${escapeHtml(churchName)}).`;
      detailsRows = [
        ["Nome Completo", escapeHtml(userName)],
        ["Utilizador / E-mail de Acesso", escapeHtml(userEmail)],
        ["Palavra-passe Temporária", escapeHtml(password || "Definida na criação da conta")],
        ["Função Atribuída", "Líder de Célula"],
        ["Célula Designada", escapeHtml(cellName || "—")],
        ["Grupo de Células", escapeHtml(cellGroupName || "—")],
        ["Líder de Grupo Supervisor", escapeHtml(supervisorName || performedBy || "Líder de Grupo")],
        ["Igreja / Congregação", escapeHtml(churchName)],
        ["Data da Associação", dateFormatted],
      ];
      securityNotice = `Como Líder de Célula, tem agora acesso ao Portal do Líder para registar os membros da sua célula, marcar presenças semanais nos cultos e cadastrar primeiras vezes e novos convertidos.<br><br><strong>Tem alguma dúvida ou precisa de apoio?</strong> Pode contactar a qualquer momento o seu Líder de Grupo (<strong>${escapeHtml(supervisorName || performedBy || "Líder de Grupo")}</strong>) ou a equipa de apoio do Ministério de Células.`;
    } else if (isCellAssistant) {
      badgeBg = "#f0f9ff";
      badgeBorder = "#bae6fd";
      badgeColor = "#0284c7"; // Cyan
      badgeIcon = "🤝";
      title = `Nomeação como Assistente da Célula ${cellName || ""}`;
      subject = `[Embaixada de Cristo] Nomeação como Assistente da Célula ${cellName || ""}`;
      leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName)}</strong>,<br>Informamos que foi nomeado(a) e a sua conta foi associada como <strong style="color: #0284c7;">Assistente da Célula ${escapeHtml(cellName || "")}</strong> no grupo de células <strong style="color: #0f172a;">${escapeHtml(cellGroupName || "—")}</strong> (${escapeHtml(churchName)}).`;
      detailsRows = [
        ["Nome Completo", escapeHtml(userName)],
        ["Utilizador / E-mail de Acesso", escapeHtml(userEmail)],
        ["Palavra-passe Temporária", escapeHtml(password || "Definida na criação da conta")],
        ["Função Atribuída", "Assistente de Célula"],
        ["Célula", escapeHtml(cellName || "—")],
        ["Líder da Célula", escapeHtml(cellLeaderName || "Líder da Célula")],
        ["Grupo de Células", escapeHtml(cellGroupName || "—")],
        ["Nomeado(a) por", escapeHtml(performedBy || "Líder de Grupo")],
        ["Igreja / Congregação", escapeHtml(churchName)],
        ["Data da Nomeação", dateFormatted],
      ];
      securityNotice = `Como Assistente de Célula, o seu papel é apoiar activamente o seu Líder na mobilização de membros, confirmação de presenças nos cultos e acompanhamento de visitantes.<br><br><strong>Tem alguma dúvida ou precisa de apoio?</strong> Contacte o seu Líder de Célula (<strong>${escapeHtml(cellLeaderName || "Líder da Célula")}</strong>) ou o seu Líder de Grupo (<strong>${escapeHtml(supervisorName || performedBy || "Líder de Grupo")}</strong>).`;
    } else if (isFollowUpHead) {
      badgeBg = "#fff1f2";
      badgeBorder = "#fecdd3";
      badgeColor = "#e11d48"; // Rose
      badgeIcon = "❤️";
      title = `Atribuição de Função: Responsável de Follow-Up da Célula ${cellName || ""}`;
      subject = `[Embaixada de Cristo] Responsável de Follow-Up — Célula ${cellName || ""}`;
      leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName)}</strong>,<br>Informamos que foi nomeado(a) como <strong style="color: #e11d48;">Responsável de Follow-Up da Célula ${escapeHtml(cellName || "")}</strong> no grupo <strong style="color: #0f172a;">${escapeHtml(cellGroupName || "—")}</strong> (${escapeHtml(churchName)}).`;
      detailsRows = [
        ["Nome Completo", escapeHtml(userName)],
        ["Utilizador / E-mail de Acesso", escapeHtml(userEmail)],
        ["Palavra-passe Temporária", escapeHtml(password || "Definida na criação da conta")],
        ["Função Atribuída", "Responsável de Follow-Up da Célula"],
        ["Célula", escapeHtml(cellName || "—")],
        ["Grupo de Células", escapeHtml(cellGroupName || "—")],
        ["Atribuído por", escapeHtml(performedBy || "Líder de Grupo")],
        ["Igreja / Congregação", escapeHtml(churchName)],
        ["Data da Atribuição", dateFormatted],
      ];
      securityNotice = `Como Responsável de Follow-Up, você terá acesso ao módulo de acompanhamento para cuidar de almas ganhas e primeiras vezes. Em caso de dúvidas, contacte o seu Líder de Célula ou Líder de Grupo.`;
    } else {
      badgeBg = "#ecfdf5";
      badgeBorder = "#a7f3d0";
      badgeColor = "#059669"; // Emerald
      badgeIcon = "🛡️";
      title = "A sua conta foi associada com sucesso ao Portal de Operações";
      subject = `[Embaixada de Cristo] A sua conta foi configurada no Portal`;
      leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName)}</strong>,<br>Informamos que o seu endereço de e-mail (<strong style="color: #0284c7;">${escapeHtml(userEmail)}</strong>) foi associado a uma conta activa no <strong style="color: #0f172a;">Portal de Gestão e Liderança da Embaixada de Cristo</strong>.`;
      detailsRows = [
        ["Nome do Utilizador", escapeHtml(userName)],
        ["E-mail de Acesso", escapeHtml(userEmail)],
        ...(password ? [["Palavra-passe Temporária", escapeHtml(password)]] : []),
        ["Função / Perfil", escapeHtml(userRole)],
        ["Igreja / Congregação", escapeHtml(churchName)],
        ...(cellGroupName ? [["Grupo de Células", escapeHtml(cellGroupName)]] : []),
        ...(cellName ? [["Célula", escapeHtml(cellName)]] : []),
        ["Atribuído por", escapeHtml(performedBy)],
        ["Data e Hora da Associação", dateFormatted],
        ["Estado da Conta", "Activa — Pronta para Início de Sessão"],
      ];
      securityNotice = `Este e-mail confirma que a sua conta está configurada. Com o seu e-mail pessoal, você tem total autonomia para iniciar sessão e recuperar ou redefinir a sua palavra-passe com segurança a qualquer momento. Se necessitar de assistência, contacte o seu líder ou o suporte do portal.`;
    }
  } else if (type === "email_changed") {
    badgeBg = "#fffbeb";
    badgeBorder = "#fde68a";
    badgeColor = "#d97706"; // Amber / Gold
    badgeIcon = "📧";
    title = "Alerta de Segurança: Endereço de e-mail atualizado";
    subject = `[Embaixada de Cristo] ${title}`;
    leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName)}</strong>,<br>O endereço de e-mail associado à sua conta no Portal de Operações da Embaixada de Cristo foi recentemente alterado.`;
    detailsRows = [
      ["Nome do Utilizador", escapeHtml(userName)],
      ["Novo E-mail", escapeHtml(newEmail || userEmail)],
      ["E-mail Anterior", escapeHtml(oldEmail || "—")],
      ["Função no Portal", escapeHtml(userRole)],
      ["Igreja", escapeHtml(churchName)],
      ["Data da Alteração", dateFormatted],
      ["Origem da Acção", "Portal Web de Operações (Gestão de Perfil)"],
    ];
    securityNotice = `Todas as futuras notificações de segurança, relatórios e pedidos de recuperação de palavra-passe passarão a ser remetidos exclusivamente para este novo endereço de e-mail.`;
  } else if (type === "password_changed") {
    badgeBg = "#f0f9ff";
    badgeBorder = "#bae6fd";
    badgeColor = "#0284c7"; // Cyan / Blue
    badgeIcon = "🔑";
    title = "Alerta de Segurança: Palavra-passe alterada";
    subject = `[Embaixada de Cristo] ${title}`;
    leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName)}</strong>,<br>A palavra-passe de acesso ao Portal de Operações associada ao endereço <strong style="color: #0284c7;">${escapeHtml(userEmail)}</strong> foi alterada com sucesso.`;
    detailsRows = [
      ["Nome do Utilizador", escapeHtml(userName)],
      ["E-mail de Acesso", escapeHtml(userEmail)],
      ["Função", escapeHtml(userRole)],
      ["Data da Alteração", dateFormatted],
      ["Origem", "Portal Web de Operações (Segurança de Credenciais)"],
    ];
    securityNotice = `Se foi você quem solicitou ou efectuou a alteração da sua palavra-passe, pode ignorar este aviso com total segurança.`;
  } else if (type === "test_email") {
    badgeBg = "#f0f9ff";
    badgeBorder = "#bae6fd";
    badgeColor = "#0284c7"; // Cyan
    badgeIcon = "⚙️";
    title = "Teste de Conexão SMTP e Servidor de Notificações";
    subject = `[Embaixada de Cristo] ${title}`;
    leadText = `Olá <strong style="color: #0f172a;">${escapeHtml(userName)}</strong>,<br>Este é um e-mail de teste disparado pelo Portal de Operações da Embaixada de Cristo para confirmar a integridade e prontidão da comunicação SMTP.`;
    detailsRows = [
      ["Destinatário de Teste", escapeHtml(userEmail)],
      ["Ambiente", "Embaixada de Cristo — Portal de Operações"],
      ["Data e Hora do Envio", dateFormatted],
      ["Servidor SMTP", getSmtpConfig().host],
      ["Porta", String(getSmtpConfig().port)],
      ["Status do Canal", "Operacional & Conectado"],
    ];
    securityNotice = `Se você está a visualizar esta mensagem no seu cliente de e-mail (Gmail, Outlook/Hotmail, etc.), confirma-se que a infra-estrutura de correio eletrónico está plenamente funcional e pronta para notificações aos líderes.`;
  }

  const tableRowsHtml = detailsRows.map(([label, val]) => {
    let valStyle = "color: #0f172a; font-weight: 600;";
    if (String(val).includes("@")) {
      valStyle = "color: #0284c7; font-weight: 700; word-break: break-all;";
    } else if (String(val).includes("Activa") || String(val).includes("Operacional")) {
      valStyle = "color: #059669; font-weight: 700;";
    }
    return `
    <tr>
      <td style="padding: 11px 16px; font-size: 13px; color: #64748b; font-weight: 600; border-bottom: 1px solid #edf2f7; width: 38%; vertical-align: middle;">${escapeHtml(label)}</td>
      <td style="padding: 11px 16px; font-size: 13px; ${valStyle} border-bottom: 1px solid #edf2f7; vertical-align: middle;">${escapeHtml(val)}</td>
    </tr>
    `;
  }).join("");

  const logoUrl = "https://portal.embaixadadecristo.org/logo-ce.png";

  const html = `
<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: 'Barlow', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 32px 12px;">
    <tr>
      <td align="center">
        <!-- Main Card Container (Clean Executive Light Theme) -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.06);">
          
          <!-- Top Accent Line (Gold & Cyan) -->
          <tr>
            <td style="height: 4px; background: linear-gradient(90deg, #eab308 0%, #38bdf8 50%, #eab308 100%);"></td>
          </tr>

          <!-- Header Bar (Brand Identity Navy Banner) -->
          <tr>
            <td style="background-color: #0a1324; padding: 20px 28px; border-bottom: 2px solid #eab308;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="52" style="vertical-align: middle; padding-right: 14px;">
                    <img src="${logoUrl}" alt="Logo Embaixada de Cristo" width="46" height="46" style="display: block; border-radius: 8px; border: 1px solid rgba(234, 179, 8, 0.4); object-fit: contain; background-color: #0a1324;">
                  </td>
                  <td style="vertical-align: middle;">
                    <div style="color: #eab308; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 3px;">
                      Christ Embassy • Embaixada de Cristo
                    </div>
                    <div style="color: #ffffff; font-size: 17px; font-weight: 700; letter-spacing: -0.2px;">
                      Portal de Operações e Liderança
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Banner / Event Badge -->
          <tr>
            <td style="padding: 28px 28px 14px 28px; background-color: #ffffff;">
              <div style="display: inline-block; padding: 5px 14px; border-radius: 9999px; background-color: ${badgeBg}; border: 1px solid ${badgeBorder}; color: ${badgeColor}; font-size: 12px; font-weight: 700; letter-spacing: 0.3px; margin-bottom: 14px;">
                ${badgeIcon} &nbsp; ${escapeHtml(title)}
              </div>
              <h1 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #0f172a; line-height: 1.35; letter-spacing: -0.3px;">
                ${escapeHtml(title)}
              </h1>
              <p style="margin: 0 0 20px 0; font-size: 14px; color: #334155; line-height: 1.6;">
                ${leadText}
              </p>
            </td>
          </tr>

          <!-- Details Table Card (Subtle Light Panel) -->
          <tr>
            <td style="padding: 0 28px 22px 28px; background-color: #ffffff;">
              <div style="background-color: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0; overflow: hidden;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  ${tableRowsHtml}
                </table>
              </div>
            </td>
          </tr>

          <!-- Action Button (Luxury Gold Button) -->
          <tr>
            <td align="center" style="padding: 4px 28px 26px 28px; background-color: #ffffff;">
              <a href="${portalUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: linear-gradient(135deg, #eab308 0%, #ca8a04 100%); color: #0a1324 !important; font-size: 13px; font-weight: 800; text-decoration: none; padding: 13px 32px; border-radius: 8px; box-shadow: 0 4px 12px rgba(202, 138, 4, 0.28); text-transform: uppercase; letter-spacing: 0.6px;">
                Aceder ao Portal de Operações &rarr;
              </a>
            </td>
          </tr>

          <!-- Security Context Box -->
          <tr>
            <td style="padding: 0 28px 28px 28px; background-color: #ffffff;">
              <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-left: 4px solid #eab308; padding: 15px 18px; border-radius: 8px;">
                <div style="font-size: 13px; font-weight: 700; color: #92400e; margin-bottom: 6px;">
                  🔒 Verificação de Segurança
                </div>
                <div style="font-size: 12px; color: #78350f; line-height: 1.6;">
                  ${securityNotice}
                  <br><br>
                  <strong style="color: #451a03;">Não reconhece esta acção?</strong> Se não autorizou esta alteração ou suspeita de uso indevido, por favor contacte imediatamente a equipa pastoral ou o suporte do portal através de <a href="mailto:${supportEmail}" style="color: #0284c7; font-weight: 700; text-decoration: underline;">${supportEmail}</a>.
                </div>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 22px 28px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0 0 6px 0; font-size: 12px; color: #475569; font-weight: 700; letter-spacing: 0.2px;">
                Christ Embassy Mozambique • Embaixada de Cristo
              </p>
              <p style="margin: 0 0 6px 0; font-size: 11px; color: #64748b;">
                Avenida de Angola, Nº 1818, Maputo Central • Departamento de Tecnologias & Liderança
              </p>
              <p style="margin: 0; font-size: 11px; color: #94a3b8; line-height: 1.5;">
                Esta é uma notificação automática de segurança do sistema. Por favor não responda directamente a este e-mail.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const textLines = [
    `CHRIST EMBASSY — EMBAIXADA DE CRISTO`,
    `PORTAL DE OPERAÇÕES E LIDERANÇA`,
    `========================================`,
    title.toUpperCase(),
    `----------------------------------------`,
    `Olá, ${userName}`,
    ``,
    leadText.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""),
    ``,
    `DETALHES DA CONTA:`,
    ...detailsRows.map(([k, v]) => `• ${k}: ${v}`),
    ``,
    `LINK DO PORTAL: ${portalUrl}`,
    ``,
    `AVISO DE SEGURANÇA:`,
    securityNotice,
    `Se não reconhece esta actividade, contacte imediatamente: ${supportEmail}`,
    `========================================`,
    `Endereço: Avenida de Angola, Nº 1818, Maputo Central`,
    `Data do registo: ${dateFormatted}`,
  ];

  return {
    subject: subject || `[Embaixada de Cristo] ${title}`,
    html,
    text: textLines.join("\n"),
  };
}

export async function dispatchEmailNotification(payload = {}) {
  const {
    type = "account_associated",
    to = "",
    name = "Membro / Líder",
    role = "Líder de Célula",
    church = "E.C. Maputo Central - Sede",
    cell = "",
    cellGroup = "",
    oldEmail = "",
    newEmail = "",
    password = "",
    supervisorName = "",
    cellLeaderName = "",
    targetPersonName = "",
    targetRole = "",
    targetPhone = "",
    targetEmail = "",
    actionSummary = "",
    performedBy = "Administração",
    performedByRole = "",
    title = "",
    subject: customSubject,
    cc = [],
  } = payload;

  const recipient = String(to || newEmail || "").trim().toLowerCase();
  if (!recipient || !recipient.includes("@")) {
    const err = "Endereço de e-mail de destino inválido ou ausente";
    recordHistory({
      type,
      recipient,
      name,
      status: "error",
      error: err,
      timestamp: new Date().toISOString(),
    });
    return { ok: false, error: err };
  }

  // Check email suppression (Sister Eduarda and Pastor Kene prefer WhatsApp exclusively)
  if (SUPPRESSED_EMAIL_RECIPIENTS.has(recipient)) {
    const notice = `Notificação por e-mail suprimida para ${recipient} a pedido da liderança (canalizada exclusivamente para WhatsApp).`;
    recordHistory({
      type,
      recipient,
      name,
      subject: customSubject || `[WhatsApp Exclusivo] ${type}`,
      status: "suppressed",
      note: notice,
      timestamp: new Date().toISOString(),
    });
    return {
      ok: true,
      suppressed: true,
      recipient,
      message: notice,
    };
  }

  // Sanitize CC list: filter out suppressed recipients and primary recipient
  const rawCc = Array.isArray(cc) ? cc : (typeof cc === "string" && cc.trim() ? cc.split(/[;,]+/) : []);
  const cleanCc = Array.from(new Set(
    rawCc
      .map((c) => String(c || "").trim().toLowerCase())
      .filter((c) => c && c.includes("@") && c !== recipient && !SUPPRESSED_EMAIL_RECIPIENTS.has(c))
  ));

  const rendered = renderNotificationTemplate({
    type,
    userName: name,
    userEmail: recipient,
    userRole: role,
    churchName: church,
    cellName: cell,
    cellGroupName: cellGroup,
    oldEmail,
    newEmail,
    password,
    supervisorName,
    cellLeaderName,
    targetPersonName,
    targetRole,
    targetPhone,
    targetEmail,
    actionSummary,
    performedBy,
    performedByRole,
    customTitle: title,
  });

  const finalSubject = customSubject || rendered.subject;
  const config = getSmtpConfig();

  // If SMTP is not actively configured or using test placeholder, handle as simulation
  if (!config.isConfigured) {
    const notice = `SMTP em modo de simulação (host: ${config.host}). Notificação formatada com sucesso nos padrões GitHub/Google.`;
    recordHistory({
      type,
      recipient,
      name,
      subject: finalSubject,
      status: "simulated",
      note: notice,
      timestamp: new Date().toISOString(),
    });
    return {
      ok: true,
      simulated: true,
      recipient,
      subject: finalSubject,
      message: notice,
    };
  }

  try {
    const transporter = getTransporter();
    const mailOptions = {
      from: `"${config.fromName}" <${config.fromEmail}>`,
      to: recipient,
      ...(cleanCc.length > 0 ? { cc: cleanCc } : {}),
      subject: finalSubject,
      text: rendered.text,
      html: rendered.html,
    };

    const info = await transporter.sendMail(mailOptions);
    recordHistory({
      type,
      recipient,
      name,
      subject: finalSubject,
      status: "sent",
      messageId: info.messageId,
      timestamp: new Date().toISOString(),
    });

    return {
      ok: true,
      simulated: false,
      recipient,
      subject: finalSubject,
      messageId: info.messageId,
      message: "E-mail enviado com sucesso via SMTP.",
    };
  } catch (err) {
    recordHistory({
      type,
      recipient,
      name,
      subject: finalSubject,
      status: "error",
      error: err.message,
      timestamp: new Date().toISOString(),
    });

    return {
      ok: false,
      error: err.message || "Erro no envio de e-mail SMTP",
      code: err.code || "SMTP_SEND_FAILED",
      recipient,
    };
  }
}

/**
 * Record dispatch in memory log
 */
function recordHistory(entry) {
  dispatchHistory.unshift({
    id: `disp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...entry,
  });
  if (dispatchHistory.length > MAX_HISTORY) {
    dispatchHistory.pop();
  }
}

/**
 * Retrieve recent dispatch log
 */
export function getDispatchHistory() {
  return dispatchHistory.slice();
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
