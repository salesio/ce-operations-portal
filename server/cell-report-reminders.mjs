import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendGatewayMessage } from "./whatsapp-gateway.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPABASE_ENV_FILE = "/opt/supabase/.env";
const STATE_FILE = path.join(__dirname, "cell-reminder-state.json");
const PORTAL_URL = "https://portal.embaixadadecristo.org";
const MAPUTO_OFFSET_MINUTES = 120; // Africa/Maputo (UTC+2, no DST)

const DEFAULT_CONFIG = {
  enabled: false,
  delayHours: 5,
  sundayCutoffTime: "21:00",
  checkIntervalMinutes: 5,
};

let schedulerRunning = false;

function readSupabaseConfig() {
  const cfg = {
    url: process.env.SUPABASE_URL || "https://portal.embaixadadecristo.org/supabase",
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  };
  try {
    if (fs.existsSync(SUPABASE_ENV_FILE)) {
      const content = fs.readFileSync(SUPABASE_ENV_FILE, "utf8");
      for (const rawLine of content.split("\n")) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#") || !line.includes("=")) continue;
        const idx = line.indexOf("=");
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim().replace(/^['"]|['"]$/g, "");
        if (k === "SERVICE_ROLE_KEY" && v && !cfg.serviceKey) cfg.serviceKey = v;
        if (k === "API_EXTERNAL_URL" && v && !process.env.SUPABASE_URL) cfg.url = v;
      }
    }
  } catch (_) {}
  return cfg;
}

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
      return {
        config: { ...DEFAULT_CONFIG, ...(parsed.config || {}) },
        sent: parsed.sent && typeof parsed.sent === "object" ? parsed.sent : {},
        history: Array.isArray(parsed.history) ? parsed.history : [],
        lastRunAt: parsed.lastRunAt || null,
        lastRunSummary: parsed.lastRunSummary || null,
      };
    }
  } catch (_) {}
  return {
    config: { ...DEFAULT_CONFIG },
    sent: {},
    history: [],
    lastRunAt: null,
    lastRunSummary: null,
  };
}

function saveState(state) {
  try {
    const trimmed = {
      ...state,
      history: (state.history || []).slice(0, 200),
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(trimmed, null, 2), "utf8");
  } catch (err) {
    console.warn("[CE CellReminders] Failed to save state:", err?.message || err);
  }
}

export function normalizePhone(raw) {
  let digits = String(raw || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9 && /^(8[2-7])/.test(digits)) {
    digits = `258${digits}`;
  }
  if (digits.length < 8) return "";
  return digits;
}

function normalizeText(val) {
  return String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function parseMeetingDayIndex(rawDay) {
  const d = normalizeText(rawDay);
  if (!d || d.includes("escolher") || d.includes("later") || d.includes("tbd")) return null;
  if (d.includes("segunda") || d === "monday" || d === "mon") return 1;
  if (d.includes("terca") || d === "tuesday" || d === "tue") return 2;
  if (d.includes("quarta") || d === "wednesday" || d === "wed") return 3;
  if (d.includes("quinta") || d === "thursday" || d === "thu") return 4;
  if (d.includes("sexta") || d === "friday" || d === "fri") return 5;
  if (d.includes("sabado") || d === "saturday" || d === "sat") return 6;
  if (d.includes("domingo") || d === "sunday" || d === "sun") return 0;
  return null;
}

function parseTimeParts(rawTime, fallback = "18:00") {
  const src = String(rawTime || "").trim() || fallback;
  const match = src.match(/(\d{1,2})\s*[:hH]\s*(\d{2})?/);
  if (!match) {
    const fb = fallback.match(/(\d{1,2}):(\d{2})/);
    return { hour: Number(fb?.[1] ?? 18), minute: Number(fb?.[2] ?? 0), formatted: fallback };
  }
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2] ?? 0)));
  return {
    hour,
    minute,
    formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

/**
 * Convert a UTC Date to Maputo wall-clock components (UTC+2)
 */
function toMaputoParts(date) {
  const shifted = new Date(date.getTime() + MAPUTO_OFFSET_MINUTES * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(), // 0=Sun..6=Sat
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    dateStr: shifted.toISOString().slice(0, 10),
  };
}

/**
 * Create a UTC Date from Maputo wall-clock (year, monthIndex, day, hour, minute)
 */
function fromMaputoWallClock(year, month, day, hour = 0, minute = 0) {
  const utcMs = Date.UTC(year, month, day, hour, minute, 0, 0) - MAPUTO_OFFSET_MINUTES * 60_000;
  return new Date(utcMs);
}

export function getMaputoWeekWindow(now = new Date(), sundayCutoffTime = "21:00") {
  const p = toMaputoParts(now);
  const daysSinceMonday = p.dayOfWeek === 0 ? 6 : p.dayOfWeek - 1;
  const mondayUtc = fromMaputoWallClock(p.year, p.month, p.day - daysSinceMonday, 0, 0);
  const mondayParts = toMaputoParts(mondayUtc);
  const sundayDateUtc = fromMaputoWallClock(mondayParts.year, mondayParts.month, mondayParts.day + 6, 23, 59);
  const sundayParts = toMaputoParts(sundayDateUtc);
  const cutoff = parseTimeParts(sundayCutoffTime, "21:00");
  const sundayCutoffAt = fromMaputoWallClock(
    sundayParts.year,
    sundayParts.month,
    sundayParts.day,
    cutoff.hour,
    cutoff.minute
  );

  return {
    weekKey: mondayParts.dateStr,
    weekStartDateStr: mondayParts.dateStr,
    weekEndDateStr: sundayParts.dateStr,
    mondayParts,
    sundayCutoffAt,
    sundayCutoffFormatted: cutoff.formatted,
  };
}

async function fetchSupabaseTable(cfg, table, query = "select=*&limit=2000") {
  const base = cfg.url.replace(/\/+$/, "");
  const res = await fetch(`${base}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase ${table} HTTP ${res.status}: ${body.slice(0, 180)}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function getUserPhone(user) {
  if (!user) return "";
  return normalizePhone(
    user.phone ||
      user.whatsapp ||
      user.metadata?.whatsapp ||
      user.metadata?.phone ||
      ""
  );
}

function resolveRecipientsForCell(cell, group, users, rolesById) {
  const meta = cell.metadata && typeof cell.metadata === "object" ? cell.metadata : {};
  const gMeta = group?.metadata && typeof group.metadata === "object" ? group.metadata : {};
  const churchUsers = users.filter((u) => !cell.church_id || !u.church_id || String(u.church_id) === String(cell.church_id));

  // 1. Cell Leader
  const leaderName = String(cell.leader_name || meta.leader_name || "").trim();
  const leaderUserId = String(meta.primary_leader_user_id || meta.leader_user_id || "").trim();
  const leaderUser =
    churchUsers.find((u) => leaderUserId && (String(u.id) === leaderUserId || String(u.auth_user_id) === leaderUserId)) ||
    churchUsers.find((u) => leaderName && normalizeText(u.full_name) === normalizeText(leaderName)) ||
    null;
  const leaderPhone = normalizePhone(cell.leader_phone || meta.leader_phone || getUserPhone(leaderUser));

  // 2. Cell Assistant
  const assistantNamesArr = Array.isArray(meta.assistant_leader_names) ? meta.assistant_leader_names : [];
  const assistantPhonesArr = Array.isArray(meta.assistant_leader_phones) ? meta.assistant_leader_phones : [];
  const assistantIdsArr = [
    ...(Array.isArray(meta.assistant_leader_user_ids) ? meta.assistant_leader_user_ids : []),
    ...(Array.isArray(meta.assistant_user_ids) ? meta.assistant_user_ids : []),
  ].map(String);

  let assistantName = String(
    assistantNamesArr[0] ||
      meta.assistant_leader_name ||
      meta.assistant_name ||
      meta.assistente ||
      ""
  ).trim();
  const assistantUser =
    churchUsers.find((u) => assistantIdsArr.includes(String(u.id)) || assistantIdsArr.includes(String(u.auth_user_id))) ||
    churchUsers.find((u) => assistantName && normalizeText(u.full_name) === normalizeText(assistantName)) ||
    churchUsers.find((u) => {
      if (String(u.cell_id || "") !== String(cell.id)) return false;
      const roleName = normalizeText(rolesById.get(String(u.role_id)) || u.metadata?.role || "");
      return roleName.includes("assistant") || roleName.includes("assistente");
    }) ||
    null;
  if (!assistantName && assistantUser) assistantName = String(assistantUser.full_name || "").trim();
  const assistantPhone = normalizePhone(
    assistantPhonesArr[0] ||
      meta.assistant_leader_phone ||
      meta.assistant_phone ||
      getUserPhone(assistantUser)
  );

  // 3. Follow-up Director (group triad first, then group/church follow-up role fallback)
  let followupName = String(gMeta.followup_director_name || gMeta.director_seguimento_nome || "").trim();
  const fId = String(gMeta.followup_director_id || gMeta.followup_director_user_id || "").trim();
  const fEmail = normalizeText(gMeta.followup_director_email);
  const fNameLow = normalizeText(followupName);

  const followupUser =
    users.find((u) => fId && (String(u.id) === fId || String(u.auth_user_id) === fId)) ||
    users.find((u) => fEmail && normalizeText(u.email) === fEmail) ||
    churchUsers.find((u) => fNameLow && normalizeText(u.full_name) === fNameLow) ||
    churchUsers.find((u) => {
      const roleName = normalizeText(rolesById.get(String(u.role_id)) || u.metadata?.role || "");
      const secRoles = Array.isArray(u.metadata?.secondary_roles) ? u.metadata.secondary_roles.map(normalizeText) : [];
      const isFollowupRole =
        roleName.includes("follow-up") ||
        roleName.includes("follow_up") ||
        roleName.includes("followup") ||
        roleName.includes("seguimento") ||
        secRoles.some((r) => r.includes("follow-up") || r.includes("follow_up") || r.includes("followup") || r.includes("seguimento"));
      if (!isFollowupRole) return false;
      if (group?.id && String(u.cell_group_id || "") === String(group.id)) return true;
      if (group?.id && Array.isArray(u.assigned_cell_groups) && u.assigned_cell_groups.map(String).includes(String(group.id))) return true;
      return !group?.id;
    }) ||
    churchUsers.find((u) => {
      const roleName = normalizeText(rolesById.get(String(u.role_id)) || u.metadata?.role || "");
      return roleName.includes("follow-up") || roleName.includes("follow_up") || roleName.includes("followup") || roleName.includes("seguimento");
    }) ||
    null;

  if (!followupName && followupUser) followupName = String(followupUser.full_name || "").trim();
  const followupPhone = normalizePhone(gMeta.followup_director_phone || getUserPhone(followupUser));

  return {
    leader: { name: leaderName || "Líder da Célula", phone: leaderPhone },
    assistant: { name: assistantName || "", phone: assistantPhone },
    followupDirector: { name: followupName || "", phone: followupPhone },
  };
}

function findWeeklyReportForCell(cell, reports, weekWindow) {
  const cellIdStr = String(cell.id || "");
  const cellNameLow = normalizeText(cell.cell_name || cell.name);
  const churchIdStr = String(cell.church_id || "");

  return (
    reports.find((r) => {
      const statusLow = normalizeText(r.estado);
      if (statusLow === "rascunho" || statusLow === "draft") return false;

      const matchesCell =
        (r.cell_id && String(r.cell_id) === cellIdStr) ||
        (!r.cell_id && cellNameLow && normalizeText(r.celula) === cellNameLow && (!churchIdStr || !r.church_id || String(r.church_id) === churchIdStr));
      if (!matchesCell) return false;

      const dateRaw = String(r.meeting_date || r.created_at || "").slice(0, 10);
      if (dateRaw && dateRaw >= weekWindow.weekStartDateStr && dateRaw <= weekWindow.weekEndDateStr) {
        return true;
      }
      return false;
    }) || null
  );
}

export async function evaluateCellReportReminders({ now = new Date(), churchId = "" } = {}) {
  const cfg = readSupabaseConfig();
  if (!cfg.serviceKey) {
    throw new Error("Supabase SERVICE_ROLE_KEY not configured");
  }

  const state = loadState();
  const weekWindow = getMaputoWeekWindow(now, state.config.sundayCutoffTime);

  const [cells, groups, reports, users, roles, churches] = await Promise.all([
    fetchSupabaseTable(cfg, "cells"),
    fetchSupabaseTable(cfg, "cell_groups"),
    fetchSupabaseTable(cfg, "cell_reports", "select=id,church_id,cell_group_id,cell_id,celula,semana,meeting_date,estado,created_at&limit=2000"),
    fetchSupabaseTable(cfg, "users", "select=id,auth_user_id,full_name,email,phone,role_id,church_id,cell_group_id,cell_id,assigned_cell_groups,metadata,status&limit=2000"),
    fetchSupabaseTable(cfg, "roles", "select=id,name&limit=200"),
    fetchSupabaseTable(cfg, "churches", "select=*&limit=200"),
  ]);

  const rolesById = new Map(roles.map((r) => [String(r.id), r.name]));
  const groupsById = new Map(groups.map((g) => [String(g.id), g]));
  const churchesById = new Map(churches.map((c) => [String(c.id), c.church_name || c.name || c.nome || "Embaixada de Cristo"]));

  const delayMs = Math.max(1, Number(state.config.delayHours || 5)) * 3600_000;
  const nowMs = now.getTime();

  const evaluatedCells = [];
  for (const cell of cells) {
    const statusLow = normalizeText(cell.status);
    if (statusLow && !["activa", "active", "activo"].includes(statusLow)) continue;
    if (churchId && String(cell.church_id || "") !== String(churchId)) continue;

    const group = groupsById.get(String(cell.cell_group_id || "")) || null;
    const churchName = churchesById.get(String(cell.church_id || "")) || "Embaixada de Cristo";
    const cellName = String(cell.cell_name || cell.name || "Célula").trim();

    const dayIdx = parseMeetingDayIndex(cell.meeting_day);
    const timeParts = parseTimeParts(cell.meeting_time, "18:00");
    let scheduledMeetingAt = null;
    let overdue5hAt = null;

    if (dayIdx !== null) {
      const offsetFromMonday = dayIdx === 0 ? 6 : dayIdx - 1;
      scheduledMeetingAt = fromMaputoWallClock(
        weekWindow.mondayParts.year,
        weekWindow.mondayParts.month,
        weekWindow.mondayParts.day + offsetFromMonday,
        timeParts.hour,
        timeParts.minute
      );
      overdue5hAt = new Date(scheduledMeetingAt.getTime() + delayMs);
    }

    const submittedReport = findWeeklyReportForCell(cell, reports, weekWindow);
    const recipients = resolveRecipientsForCell(cell, group, users, rolesById);

    const isMeetingHeld = Boolean(scheduledMeetingAt && nowMs >= scheduledMeetingAt.getTime());
    const isOverdue5h = Boolean(!submittedReport && overdue5hAt && nowMs >= overdue5hAt.getTime());
    const isSundayDeadlineMissed = Boolean(!submittedReport && nowMs >= weekWindow.sundayCutoffAt.getTime());

    const key5h = `${weekWindow.weekKey}::${cell.id}::meeting_5h`;
    const keySun = `${weekWindow.weekKey}::${cell.id}::sunday_cutoff`;
    const keyEsc = `${weekWindow.weekKey}::${cell.id}::sunday_followup_escalation`;

    evaluatedCells.push({
      cellId: cell.id,
      cellName,
      churchId: cell.church_id || "",
      churchName,
      cellGroupId: cell.cell_group_id || "",
      cellGroupName: cell.cell_group_name || group?.group_name || group?.name || "—",
      meetingDay: cell.meeting_day || "—",
      meetingTime: cell.meeting_time || (dayIdx !== null ? timeParts.formatted : "—"),
      hasSchedule: dayIdx !== null,
      scheduledMeetingAt: scheduledMeetingAt ? scheduledMeetingAt.toISOString() : null,
      overdue5hAt: overdue5hAt ? overdue5hAt.toISOString() : null,
      sundayCutoffAt: weekWindow.sundayCutoffAt.toISOString(),
      submitted: Boolean(submittedReport),
      submittedReportId: submittedReport?.id || null,
      submittedReportStatus: submittedReport?.estado || null,
      isMeetingHeld,
      isOverdue5h,
      isSundayDeadlineMissed,
      recipients,
      sent5h: state.sent[key5h] || null,
      sentSundayCutoff: state.sent[keySun] || null,
      sentFollowupEscalation: state.sent[keyEsc] || null,
    });
  }

  return {
    ok: true,
    now: now.toISOString(),
    weekWindow: {
      weekKey: weekWindow.weekKey,
      weekStartDateStr: weekWindow.weekStartDateStr,
      weekEndDateStr: weekWindow.weekEndDateStr,
      sundayCutoffAt: weekWindow.sundayCutoffAt.toISOString(),
      sundayCutoffFormatted: weekWindow.sundayCutoffFormatted,
    },
    config: state.config,
    lastRunAt: state.lastRunAt,
    lastRunSummary: state.lastRunSummary,
    summary: {
      totalActiveCells: evaluatedCells.length,
      withSchedule: evaluatedCells.filter((c) => c.hasSchedule).length,
      submitted: evaluatedCells.filter((c) => c.submitted).length,
      pending: evaluatedCells.filter((c) => !c.submitted).length,
      overdue5h: evaluatedCells.filter((c) => c.isOverdue5h).length,
      sundayDeadlineMissed: evaluatedCells.filter((c) => c.isSundayDeadlineMissed).length,
    },
    cells: evaluatedCells,
    history: state.history.slice(0, 50),
  };
}

function buildLeaderReminderMessage(cellEval, kind, delayHours) {
  const isSunday = kind === "sunday_cutoff";
  const header = isSunday
    ? "⏰ *LEMBRETE URGENTE — RELATÓRIO DE CÉLULA (DOMINGO)*"
    : "🔔 *LEMBRETE — SUBMISSÃO DE RELATÓRIO DE CÉLULA*";
  const reason = isSunday
    ? `O prazo semanal de domingo já foi atingido e o relatório da célula *${cellEval.cellName}* ainda não foi submetido.`
    : `A reunião da célula *${cellEval.cellName}* (${cellEval.meetingDay} às ${cellEval.meetingTime}) terminou há mais de ${delayHours} horas e o relatório semanal ainda não foi submetido.`;

  return [
    header,
    "",
    `Shalom, *${cellEval.recipients.leader.name}*!`,
    reason,
    "",
    `📍 *Igreja:* ${cellEval.churchName}`,
    `👥 *Grupo:* ${cellEval.cellGroupName}`,
    "",
    `Por favor, submeta o relatório no portal: ${PORTAL_URL}`,
    "",
    "_Ministério de Células — Embaixada de Cristo_",
  ].join("\n");
}

function buildFollowupEscalationMessage(directorName, missingCells, weekWindow) {
  const lines = [
    "⚠️ *ESCALAÇÃO — RELATÓRIOS DE CÉLULA EM FALTA*",
    "",
    `Shalom${directorName ? `, *${directorName}*` : ""}!`,
    `As seguintes células ainda não submeteram o relatório semanal (${weekWindow.weekStartDateStr} a ${weekWindow.weekEndDateStr}) até ao limite de domingo (${weekWindow.sundayCutoffFormatted}):`,
    "",
  ];
  for (const c of missingCells.slice(0, 20)) {
    lines.push(
      `• *${c.cellName}* (${c.churchName}) — Líder: ${c.recipients.leader.name}${c.recipients.leader.phone ? ` (+${c.recipients.leader.phone})` : ""} | Reunião: ${c.meetingDay} ${c.meetingTime}`
    );
  }
  if (missingCells.length > 20) {
    lines.push(`... e mais ${missingCells.length - 20} célula(s).`);
  }
  lines.push("", `Consulte o painel de controlo: ${PORTAL_URL}`, "", "_Acompanhamento & Ministério de Células — Embaixada de Cristo_");
  return lines.join("\n");
}

async function dispatchToPhone(phone, message, dryRun) {
  if (!phone) return { ok: false, skipped: true, reason: "no_phone" };
  if (dryRun) return { ok: true, dryRun: true, phone };
  return sendGatewayMessage(phone, message);
}

export async function runCellReportReminderCheck({ dryRun = false, now = new Date(), churchId = "" } = {}) {
  const evaluation = await evaluateCellReportReminders({ now, churchId });
  const state = loadState();
  const weekKey = evaluation.weekWindow.weekKey;
  const delayHours = Number(state.config.delayHours || 5);

  const actions = [];
  const sundayEscalationsByPhone = new Map();

  for (const cell of evaluation.cells) {
    // 1. Meeting + 5 hours reminder to Leader & Assistant
    if (cell.isOverdue5h) {
      const key5h = `${weekKey}::${cell.cellId}::meeting_5h`;
      if (!state.sent[key5h]) {
        const msg = buildLeaderReminderMessage(cell, "meeting_5h", delayHours);
        const targets = [];
        if (cell.recipients.leader.phone) targets.push({ role: "leader", ...cell.recipients.leader });
        if (cell.recipients.assistant.phone && cell.recipients.assistant.phone !== cell.recipients.leader.phone) {
          targets.push({ role: "assistant", ...cell.recipients.assistant });
        }

        const results = [];
        for (const t of targets) {
          const r = await dispatchToPhone(t.phone, msg, dryRun);
          results.push({ role: t.role, name: t.name, phone: t.phone, ok: Boolean(r?.ok), queued: Boolean(r?.queued), dryRun });
        }

        const record = {
          sentAt: now.toISOString(),
          type: "meeting_5h",
          cellId: cell.cellId,
          cellName: cell.cellName,
          churchName: cell.churchName,
          results,
          dryRun,
        };
        if (!dryRun && results.some((r) => r.ok)) {
          state.sent[key5h] = record;
          state.history.unshift(record);
        }
        actions.push(record);
      }
    }

    // 2. Sunday cutoff reminder to Leader & Assistant + queue Follow-up Director escalation
    if (cell.isSundayDeadlineMissed) {
      const keySun = `${weekKey}::${cell.cellId}::sunday_cutoff`;
      if (!state.sent[keySun]) {
        const msg = buildLeaderReminderMessage(cell, "sunday_cutoff", delayHours);
        const targets = [];
        if (cell.recipients.leader.phone) targets.push({ role: "leader", ...cell.recipients.leader });
        if (cell.recipients.assistant.phone && cell.recipients.assistant.phone !== cell.recipients.leader.phone) {
          targets.push({ role: "assistant", ...cell.recipients.assistant });
        }

        const results = [];
        for (const t of targets) {
          const r = await dispatchToPhone(t.phone, msg, dryRun);
          results.push({ role: t.role, name: t.name, phone: t.phone, ok: Boolean(r?.ok), queued: Boolean(r?.queued), dryRun });
        }

        const record = {
          sentAt: now.toISOString(),
          type: "sunday_cutoff",
          cellId: cell.cellId,
          cellName: cell.cellName,
          churchName: cell.churchName,
          results,
          dryRun,
        };
        if (!dryRun && results.some((r) => r.ok)) {
          state.sent[keySun] = record;
          state.history.unshift(record);
        }
        actions.push(record);
      }

      const keyEsc = `${weekKey}::${cell.cellId}::sunday_followup_escalation`;
      const fPhone = cell.recipients.followupDirector.phone;
      if (!state.sent[keyEsc] && fPhone) {
        if (!sundayEscalationsByPhone.has(fPhone)) {
          sundayEscalationsByPhone.set(fPhone, {
            directorName: cell.recipients.followupDirector.name,
            phone: fPhone,
            cells: [],
          });
        }
        sundayEscalationsByPhone.get(fPhone).cells.push(cell);
      }
    }
  }

  // 3. Dispatch consolidated Sunday escalations to Follow-up Directors
  for (const [fPhone, bundle] of sundayEscalationsByPhone.entries()) {
    const msg = buildFollowupEscalationMessage(bundle.directorName, bundle.cells, evaluation.weekWindow);
    const res = await dispatchToPhone(fPhone, msg, dryRun);
    const record = {
      sentAt: now.toISOString(),
      type: "sunday_followup_escalation",
      directorName: bundle.directorName,
      phone: fPhone,
      cellCount: bundle.cells.length,
      cellNames: bundle.cells.map((c) => c.cellName),
      ok: Boolean(res?.ok),
      queued: Boolean(res?.queued),
      dryRun,
    };
    if (!dryRun && res?.ok) {
      for (const c of bundle.cells) {
        state.sent[`${weekKey}::${c.cellId}::sunday_followup_escalation`] = record;
      }
      state.history.unshift(record);
    }
    actions.push(record);
  }

  if (!dryRun) {
    state.lastRunAt = now.toISOString();
    state.lastRunSummary = {
      checkedCells: evaluation.summary.totalActiveCells,
      overdue5h: evaluation.summary.overdue5h,
      sundayDeadlineMissed: evaluation.summary.sundayDeadlineMissed,
      dispatchedCount: actions.length,
    };
    saveState(state);
  }

  return {
    ok: true,
    dryRun,
    weekKey,
    summary: evaluation.summary,
    actions,
  };
}

export async function sendManualCellReminder({ cellId, includeFollowupDirector = true, dryRun = false } = {}) {
  if (!cellId) return { ok: false, error: "cellId is required" };
  const evaluation = await evaluateCellReportReminders();
  const cell = evaluation.cells.find((c) => String(c.cellId) === String(cellId));
  if (!cell) return { ok: false, error: "Cell not found or inactive" };

  const state = loadState();
  const weekKey = evaluation.weekWindow.weekKey;
  const delayHours = Number(state.config.delayHours || 5);
  const kind = cell.isSundayDeadlineMissed ? "sunday_cutoff" : "meeting_5h";
  const msg = buildLeaderReminderMessage(cell, kind, delayHours);

  const results = [];
  if (cell.recipients.leader.phone) {
    const r = await dispatchToPhone(cell.recipients.leader.phone, msg, dryRun);
    results.push({ role: "leader", name: cell.recipients.leader.name, phone: cell.recipients.leader.phone, ok: Boolean(r?.ok), queued: Boolean(r?.queued), dryRun });
  }
  if (cell.recipients.assistant.phone && cell.recipients.assistant.phone !== cell.recipients.leader.phone) {
    const r = await dispatchToPhone(cell.recipients.assistant.phone, msg, dryRun);
    results.push({ role: "assistant", name: cell.recipients.assistant.name, phone: cell.recipients.assistant.phone, ok: Boolean(r?.ok), queued: Boolean(r?.queued), dryRun });
  }
  if (includeFollowupDirector && cell.recipients.followupDirector.phone) {
    const escMsg = buildFollowupEscalationMessage(cell.recipients.followupDirector.name, [cell], evaluation.weekWindow);
    const r = await dispatchToPhone(cell.recipients.followupDirector.phone, escMsg, dryRun);
    results.push({
      role: "followup_director",
      name: cell.recipients.followupDirector.name,
      phone: cell.recipients.followupDirector.phone,
      ok: Boolean(r?.ok),
      queued: Boolean(r?.queued),
      dryRun,
    });
  }

  const record = {
    sentAt: new Date().toISOString(),
    type: "manual",
    cellId: cell.cellId,
    cellName: cell.cellName,
    churchName: cell.churchName,
    results,
    dryRun,
  };
  if (!dryRun && results.some((r) => r.ok)) {
    state.history.unshift(record);
    saveState(state);
  }

  return { ok: true, cell: cell.cellName, weekKey, results, dryRun };
}

export function updateReminderConfig(patch = {}) {
  const state = loadState();
  if (typeof patch.enabled === "boolean") state.config.enabled = patch.enabled;
  if (patch.delayHours !== undefined) {
    const h = Number(patch.delayHours);
    if (Number.isFinite(h) && h >= 1 && h <= 72) state.config.delayHours = h;
  }
  if (typeof patch.sundayCutoffTime === "string" && /^\d{1,2}:\d{2}$/.test(patch.sundayCutoffTime.trim())) {
    state.config.sundayCutoffTime = parseTimeParts(patch.sundayCutoffTime.trim(), "21:00").formatted;
  }
  saveState(state);
  return { ok: true, config: state.config };
}

export function startCellReminderScheduler() {
  if (globalThis.__ceCellReminderSchedulerStarted) return;
  globalThis.__ceCellReminderSchedulerStarted = true;

  const tick = async () => {
    if (schedulerRunning) return;
    const state = loadState();
    if (!state.config.enabled) return;
    schedulerRunning = true;
    try {
      await runCellReportReminderCheck({ dryRun: false });
    } catch (err) {
      console.warn("[CE CellReminders] Scheduler tick failed:", err?.message || err);
    } finally {
      schedulerRunning = false;
    }
  };

  // Run initial check 30s after startup, then every 5 minutes
  setTimeout(tick, 30_000).unref?.();
  setInterval(tick, 5 * 60_000).unref?.();
}
