import { getDataProvider } from "../dataProvider";
import { getDataSource } from "../config";
import type {
  EntityId,
  PastorAgendaException,
  PastorAgendaHistoryEntry,
  PastorAgendaItem,
  PastorAgendaParticipant,
} from "../types/entities";
import type { DataResult } from "../types/repository";
import { PASTOR_AGENDA_ITEMS_SEED } from "../seeds/pastorAgendaItemsSeed";
import { PASTOR_AGENDA_PARTICIPANTS_SEED } from "../seeds/pastorAgendaParticipantsSeed";
import { PASTOR_AGENDA_EXCEPTIONS_SEED } from "../seeds/pastorAgendaExceptionsSeed";
import { PASTOR_AGENDA_HISTORY_SEED } from "../seeds/pastorAgendaHistorySeed";

/**
 * Pastor's Agenda / Gabinete Pastoral.
 *
 * Rules:
 * - Every new agenda item is submitted for the Pastor's approval.
 * - After approval, the agenda manager may postpone / cancel / move sooner;
 *   each change is recorded in history.
 * - A recurring series is one row; per-occurrence changes live in exceptions.
 * - Soft links to Members / Cells / Churches / Programs only. Nothing here
 *   creates records in those modules.
 */

export const PASTOR_AGENDA_STATUS = {
  PENDING: "Pending",
  APPROVED: "Approved",
  RESCHEDULE_PROPOSED: "Reschedule Proposed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
} as const;

export const PASTOR_AGENDA_TYPES = [
  "member_meeting",
  "member_visit",
  "cell_visit",
  "church_visit",
  "group_meeting",
  "conference",
  "masterclass",
  "preaching",
  "prayer",
  "counseling",
  "service",
  "trip",
  "other",
] as const;

function fail<T>(error: string, code = "PASTOR_AGENDA_ERROR"): DataResult<T> {
  return { ok: false, error, code };
}
function ok<T>(data: T): DataResult<T> {
  return { ok: true, data };
}
function nowIso(): string {
  return new Date().toISOString();
}
function sk(s: string | null | undefined): string {
  return String(s || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}
function toMs(value: string | null | undefined): number {
  const ms = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(ms) ? ms : NaN;
}

async function softAudit(action: string, entityId: string, details = "") {
  try {
    const root = globalThis as unknown as {
      CEAccessControlData?: { createAuditLog?: (p: Record<string, unknown>) => Promise<unknown> };
      CEDataLayer?: {
        accessControl?: { createAuditLog?: (p: Record<string, unknown>) => Promise<unknown> };
      };
    };
    const api = root.CEAccessControlData || root.CEDataLayer?.accessControl;
    if (api?.createAuditLog) {
      await api.createAuditLog({
        action,
        entity_type: "PastorAgendaItem",
        entity_id: entityId,
        module: "pastorAgenda",
        details,
        severity: /cancel|reject|delete|export/i.test(action) ? "warning" : "info",
      });
    }
  } catch {
    /* soft */
  }
}

// ---------------------------------------------------------------------------
// Normalizers
// ---------------------------------------------------------------------------

export function normalizePastorAgendaItem(
  input: Partial<PastorAgendaItem> & { id?: string },
): PastorAgendaItem {
  return {
    ...input,
    id: input.id || `pa-${Date.now()}`,
    item_type: input.item_type || "other",
    title: input.title || "Compromisso pastoral",
    audience_kind: input.audience_kind || "other",
    status: input.status || PASTOR_AGENDA_STATUS.PENDING,
    all_day: !!input.all_day,
    include_group_cells: !!input.include_group_cells,
    expected_people: Number(input.expected_people ?? 0),
    start_at: input.start_at || null,
    end_at: input.end_at || input.start_at || null,
    church_id: input.church_id || null,
    metadata: input.metadata && typeof input.metadata === "object" ? input.metadata : {},
    created_at: input.created_at || nowIso(),
    updated_at: input.updated_at || nowIso(),
  };
}

export function normalizePastorAgendaParticipant(
  input: Partial<PastorAgendaParticipant> & { id?: string },
): PastorAgendaParticipant {
  return {
    ...input,
    id: input.id || `pap-${Date.now()}`,
    name: input.name || "",
    headcount: Number(input.headcount ?? 1),
    created_at: input.created_at || nowIso(),
    updated_at: input.updated_at || nowIso(),
  };
}

export function normalizePastorAgendaException(
  input: Partial<PastorAgendaException> & { id?: string },
): PastorAgendaException {
  return {
    ...input,
    id: input.id || `pae-${Date.now()}`,
    action: input.action || "cancelled",
    created_at: input.created_at || nowIso(),
    updated_at: input.updated_at || nowIso(),
  };
}

export function normalizePastorAgendaHistory(
  input: Partial<PastorAgendaHistoryEntry> & { id?: string },
): PastorAgendaHistoryEntry {
  return {
    ...input,
    id: input.id || `pah-${Date.now()}`,
    action: input.action || "updated",
    created_at: input.created_at || nowIso(),
  };
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export async function listPastorAgendaItems(): Promise<DataResult<PastorAgendaItem[]>> {
  try {
    const r = await getDataProvider().pastorAgendaItems.list();
    if (!r.ok) return r as DataResult<PastorAgendaItem[]>;
    return ok((r.data || []).map((x) => normalizePastorAgendaItem(x as PastorAgendaItem)));
  } catch (e) {
    return fail(e instanceof Error ? e.message : "listPastorAgendaItems failed");
  }
}

export async function getPastorAgendaItemById(id: EntityId) {
  try {
    const r = await getDataProvider().pastorAgendaItems.getById(id);
    if (!r.ok) return r as DataResult<PastorAgendaItem | null>;
    return ok(r.data ? normalizePastorAgendaItem(r.data as PastorAgendaItem) : null);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "getPastorAgendaItemById failed");
  }
}

export async function createPastorAgendaItem(payload: Partial<PastorAgendaItem>) {
  try {
    const row = normalizePastorAgendaItem(payload);
    const created = await getDataProvider().pastorAgendaItems.create!(row);
    if (!created.ok) return created as DataResult<PastorAgendaItem>;
    const item = normalizePastorAgendaItem(created.data as PastorAgendaItem);
    await recordPastorAgendaHistory({
      agenda_item_id: item.id,
      action: "created",
      to_status: item.status,
      to_start_at: item.start_at,
      to_end_at: item.end_at,
      actor_user_id: item.requested_by || item.created_by || null,
      actor_name: item.requested_by_name || item.created_by_name || "",
    });
    await softAudit("create_agenda_item", item.id, item.title || "");
    return ok(item);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "createPastorAgendaItem failed");
  }
}

export async function updatePastorAgendaItem(id: EntityId, payload: Partial<PastorAgendaItem>) {
  try {
    const existing = await getPastorAgendaItemById(id);
    if (!existing.ok || !existing.data) return fail("Compromisso não encontrado", "NOT_FOUND");
    const merged = normalizePastorAgendaItem({
      ...existing.data,
      ...payload,
      id,
      updated_at: nowIso(),
    });
    const r = await getDataProvider().pastorAgendaItems.update!(id, merged);
    if (!r.ok) return r as DataResult<PastorAgendaItem>;
    await softAudit("update_agenda_item", id);
    return ok(normalizePastorAgendaItem(r.data as PastorAgendaItem));
  } catch (e) {
    return fail(e instanceof Error ? e.message : "updatePastorAgendaItem failed");
  }
}

export async function deletePastorAgendaItem(id: EntityId) {
  try {
    const r = await getDataProvider().pastorAgendaItems.remove!(id);
    if (!r.ok) return r as DataResult<boolean>;
    await softAudit("delete_agenda_item", id);
    return ok(true);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "deletePastorAgendaItem failed");
  }
}

export async function searchPastorAgendaItems(query: string) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  const q = sk(query);
  if (!q) return list;
  return ok(
    list.data.filter(
      (item) =>
        sk(item.title).includes(q) ||
        sk(item.description).includes(q) ||
        sk(item.member_name).includes(q) ||
        sk(item.cell_name).includes(q) ||
        sk(item.cell_group_name).includes(q) ||
        sk(item.location).includes(q) ||
        sk(item.item_type).includes(q),
    ),
  );
}

export async function getPastorAgendaItemsByChurch(churchId: EntityId) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  return ok(list.data.filter((item) => String(item.church_id || "") === String(churchId)));
}

export async function getPastorAgendaItemsByStatus(status: string) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  return ok(list.data.filter((item) => sk(item.status) === sk(status)));
}

export async function getPastorAgendaItemsByDateRange(startIso: string, endIso: string) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  const from = toMs(startIso);
  const to = toMs(endIso);
  return ok(
    list.data.filter((item) => {
      const start = toMs(item.start_at);
      const end = toMs(item.end_at) || start;
      return Number.isFinite(start) && start <= to && end >= from;
    }),
  );
}

export async function getPastorAgendaItemsByMember(memberId: EntityId) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  return ok(list.data.filter((item) => String(item.member_id || "") === String(memberId)));
}

export async function getPastorAgendaItemsByCell(cellId: EntityId) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  return ok(list.data.filter((item) => String(item.cell_id || "") === String(cellId)));
}

export async function getPastorAgendaItemsByCellGroup(cellGroupId: EntityId) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  return ok(list.data.filter((item) => String(item.cell_group_id || "") === String(cellGroupId)));
}

export async function getPastorAgendaItemsPendingApproval() {
  return getPastorAgendaItemsByStatus(PASTOR_AGENDA_STATUS.PENDING);
}

export async function getTodayPastorAgendaItems() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).toISOString();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString();
  return getPastorAgendaItemsByDateRange(start, end);
}

/** Upcoming occurrences, series expanded, cancelled exceptions removed. */
export async function getUpcomingPastorAgendaItems(fromIso?: string, days = 30) {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  const exceptions = await listPastorAgendaExceptions();
  const from = fromIso || nowIso();
  const to = new Date(new Date(from).getTime() + days * 86400000).toISOString();
  const occurrences = expandPastorAgendaOccurrences(
    list.data,
    exceptions.ok ? exceptions.data : [],
    from,
    to,
  );
  return ok(occurrences.map((occurrence) => occurrence.item));
}

// ---------------------------------------------------------------------------
// Decisions and changes
// ---------------------------------------------------------------------------

async function recordPastorAgendaHistory(
  entry: Partial<PastorAgendaHistoryEntry>,
): Promise<void> {
  try {
    const row = normalizePastorAgendaHistory(entry);
    await getDataProvider().pastorAgendaHistory.create?.(row);
  } catch {
    /* soft */
  }
}

async function applyItemChange(
  id: EntityId,
  patch: Partial<PastorAgendaItem>,
  action: string,
  note: string,
  actor?: Partial<PastorAgendaItem>,
): Promise<DataResult<PastorAgendaItem>> {
  const existing = await getPastorAgendaItemById(id);
  if (!existing.ok || !existing.data) return fail("Compromisso não encontrado", "NOT_FOUND");
  const before = existing.data;
  const changed = await updatePastorAgendaItem(id, { ...patch, updated_at: nowIso() });
  if (!changed.ok) return changed;
  await recordPastorAgendaHistory({
    agenda_item_id: id,
    action,
    from_status: before.status,
    to_status: changed.data.status,
    from_start_at: before.start_at,
    to_start_at: changed.data.start_at,
    from_end_at: before.end_at,
    to_end_at: changed.data.end_at,
    note,
    actor_user_id: actor?.decided_by || actor?.last_changed_by || null,
    actor_name: actor?.decided_by_name || actor?.last_changed_by_name || "",
  });
  return changed;
}

export async function approvePastorAgendaItem(id: EntityId, input: Partial<PastorAgendaItem> = {}) {
  const existing = await getPastorAgendaItemById(id);
  if (!existing.ok || !existing.data) return fail("Compromisso não encontrado", "NOT_FOUND");
  const target =
    input.start_at ||
    existing.data.proposed_start_at ||
    existing.data.start_at ||
    null;
  const targetEnd =
    input.end_at ||
    existing.data.proposed_end_at ||
    existing.data.end_at ||
    target;
  const result = await applyItemChange(
    id,
    {
      status: PASTOR_AGENDA_STATUS.APPROVED,
      start_at: target,
      end_at: targetEnd,
      decided_by: input.decided_by || null,
      decided_by_name: input.decided_by_name || "",
      decided_at: nowIso(),
      decision_note: input.decision_note || "",
      proposed_start_at: null,
      proposed_end_at: null,
    },
    "approved",
    input.decision_note || "",
    input,
  );
  if (result.ok) await softAudit("approve_agenda_item", id);
  return result;
}

export async function proposePastorAgendaReschedule(
  id: EntityId,
  proposedStartAt: string,
  proposedEndAt: string,
  note: string,
  input: Partial<PastorAgendaItem> = {},
) {
  if (!proposedStartAt) return fail("Nova data/hora é obrigatória", "VALIDATION");
  const result = await applyItemChange(
    id,
    {
      status: PASTOR_AGENDA_STATUS.RESCHEDULE_PROPOSED,
      proposed_start_at: proposedStartAt,
      proposed_end_at: proposedEndAt || proposedStartAt,
      proposed_by: input.proposed_by || null,
      proposed_by_name: input.proposed_by_name || "",
      proposed_at: nowIso(),
      decision_note: note || "",
      decided_by: input.proposed_by || null,
      decided_by_name: input.proposed_by_name || "",
      decided_at: nowIso(),
    },
    "reschedule_proposed",
    note || "",
    input,
  );
  if (result.ok) await softAudit("propose_agenda_reschedule", id);
  return result;
}

export async function rejectPastorAgendaItem(id: EntityId, note: string, input: Partial<PastorAgendaItem> = {}) {
  if (!String(note || "").trim()) return fail("Motivo da rejeição é obrigatório", "VALIDATION");
  const result = await applyItemChange(
    id,
    {
      status: PASTOR_AGENDA_STATUS.REJECTED,
      decision_note: note,
      decided_by: input.decided_by || null,
      decided_by_name: input.decided_by_name || "",
      decided_at: nowIso(),
    },
    "rejected",
    note,
    input,
  );
  if (result.ok) await softAudit("reject_agenda_item", id, note);
  return result;
}

export async function acceptPastorAgendaProposal(id: EntityId, input: Partial<PastorAgendaItem> = {}) {
  const existing = await getPastorAgendaItemById(id);
  if (!existing.ok || !existing.data) return fail("Compromisso não encontrado", "NOT_FOUND");
  if (!existing.data.proposed_start_at) return fail("Não existe proposta de reagendamento", "VALIDATION");
  return applyItemChange(
    id,
    {
      status: PASTOR_AGENDA_STATUS.APPROVED,
      start_at: existing.data.proposed_start_at,
      end_at: existing.data.proposed_end_at || existing.data.proposed_start_at,
      proposed_start_at: null,
      proposed_end_at: null,
      decided_at: nowIso(),
      last_changed_by: input.last_changed_by || null,
      last_changed_by_name: input.last_changed_by_name || "",
      last_change_reason: input.last_change_reason || "Proposta aceite",
    },
    "reschedule_accepted",
    input.last_change_reason || "Proposta aceite",
    input,
  );
}

export async function postponePastorAgendaItem(
  id: EntityId,
  newStartAt: string,
  newEndAt: string,
  reason: string,
  input: Partial<PastorAgendaItem> = {},
) {
  return movePastorAgendaItem(id, newStartAt, newEndAt, reason, "postponed", input);
}

export async function movePastorAgendaItemSooner(
  id: EntityId,
  newStartAt: string,
  newEndAt: string,
  reason: string,
  input: Partial<PastorAgendaItem> = {},
) {
  return movePastorAgendaItem(id, newStartAt, newEndAt, reason, "moved_sooner", input);
}

async function movePastorAgendaItem(
  id: EntityId,
  newStartAt: string,
  newEndAt: string,
  reason: string,
  action: string,
  input: Partial<PastorAgendaItem>,
) {
  if (!newStartAt) return fail("Nova data/hora é obrigatória", "VALIDATION");
  const result = await applyItemChange(
    id,
    {
      start_at: newStartAt,
      end_at: newEndAt || newStartAt,
      last_changed_by: input.last_changed_by || null,
      last_changed_by_name: input.last_changed_by_name || "",
      last_change_reason: reason || "",
    },
    action,
    reason || "",
    input,
  );
  if (result.ok) await softAudit(action, id, reason || "");
  return result;
}

export async function cancelPastorAgendaItem(id: EntityId, reason = "", input: Partial<PastorAgendaItem> = {}) {
  const result = await applyItemChange(
    id,
    {
      status: PASTOR_AGENDA_STATUS.CANCELLED,
      last_changed_by: input.last_changed_by || null,
      last_changed_by_name: input.last_changed_by_name || "",
      last_change_reason: reason || "",
    },
    "cancelled",
    reason,
    input,
  );
  if (result.ok) await softAudit("cancel_agenda_item", id, reason);
  return result;
}

export async function completePastorAgendaItem(id: EntityId, input: Partial<PastorAgendaItem> = {}) {
  return applyItemChange(
    id,
    {
      status: PASTOR_AGENDA_STATUS.COMPLETED,
      last_changed_by: input.last_changed_by || null,
      last_changed_by_name: input.last_changed_by_name || "",
    },
    "completed",
    input.last_change_reason || "",
    input,
  );
}

// ---------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------

export async function listPastorAgendaParticipants(itemId?: EntityId) {
  try {
    const r = await getDataProvider().pastorAgendaParticipants.list();
    if (!r.ok) return r as DataResult<PastorAgendaParticipant[]>;
    const rows = (r.data || []).map((x) => normalizePastorAgendaParticipant(x as PastorAgendaParticipant));
    return ok(itemId ? rows.filter((row) => String(row.agenda_item_id || "") === String(itemId)) : rows);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "listPastorAgendaParticipants failed");
  }
}

export async function createPastorAgendaParticipant(payload: Partial<PastorAgendaParticipant>) {
  try {
    const row = normalizePastorAgendaParticipant(payload);
    const created = await getDataProvider().pastorAgendaParticipants.create!(row);
    return created.ok
      ? ok(normalizePastorAgendaParticipant(created.data as PastorAgendaParticipant))
      : (created as DataResult<PastorAgendaParticipant>);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "createPastorAgendaParticipant failed");
  }
}

export async function updatePastorAgendaParticipant(id: EntityId, payload: Partial<PastorAgendaParticipant>) {
  try {
    const r = await getDataProvider().pastorAgendaParticipants.update!(id, payload);
    return r.ok
      ? ok(normalizePastorAgendaParticipant(r.data as PastorAgendaParticipant))
      : (r as DataResult<PastorAgendaParticipant>);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "updatePastorAgendaParticipant failed");
  }
}

export async function deletePastorAgendaParticipant(id: EntityId) {
  try {
    const r = await getDataProvider().pastorAgendaParticipants.remove!(id);
    return r.ok ? ok(true) : (r as DataResult<boolean>);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "deletePastorAgendaParticipant failed");
  }
}

// ---------------------------------------------------------------------------
// Series exceptions
// ---------------------------------------------------------------------------

export async function listPastorAgendaExceptions(seriesId?: EntityId) {
  try {
    const r = await getDataProvider().pastorAgendaExceptions.list();
    if (!r.ok) return r as DataResult<PastorAgendaException[]>;
    const rows = (r.data || []).map((x) => normalizePastorAgendaException(x as PastorAgendaException));
    return ok(seriesId ? rows.filter((row) => String(row.series_id || "") === String(seriesId)) : rows);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "listPastorAgendaExceptions failed");
  }
}

export async function createPastorAgendaException(payload: Partial<PastorAgendaException>) {
  try {
    const row = normalizePastorAgendaException(payload);
    const created = await getDataProvider().pastorAgendaExceptions.create!(row);
    return created.ok
      ? ok(normalizePastorAgendaException(created.data as PastorAgendaException))
      : (created as DataResult<PastorAgendaException>);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "createPastorAgendaException failed");
  }
}

export async function deletePastorAgendaException(id: EntityId) {
  try {
    const r = await getDataProvider().pastorAgendaExceptions.remove!(id);
    return r.ok ? ok(true) : (r as DataResult<boolean>);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "deletePastorAgendaException failed");
  }
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

export async function listPastorAgendaHistory(itemId?: EntityId) {
  try {
    const r = await getDataProvider().pastorAgendaHistory.list();
    if (!r.ok) return r as DataResult<PastorAgendaHistoryEntry[]>;
    const rows = (r.data || []).map((x) => normalizePastorAgendaHistory(x as PastorAgendaHistoryEntry));
    const filtered = itemId ? rows.filter((row) => String(row.agenda_item_id || "") === String(itemId)) : rows;
    return ok(filtered.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))));
  } catch (e) {
    return fail(e instanceof Error ? e.message : "listPastorAgendaHistory failed");
  }
}

export async function createPastorAgendaHistory(payload: Partial<PastorAgendaHistoryEntry>) {
  try {
    const row = normalizePastorAgendaHistory(payload);
    const created = await getDataProvider().pastorAgendaHistory.create!(row);
    return created.ok
      ? ok(normalizePastorAgendaHistory(created.data as PastorAgendaHistoryEntry))
      : (created as DataResult<PastorAgendaHistoryEntry>);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "createPastorAgendaHistory failed");
  }
}

// ---------------------------------------------------------------------------
// Recurrence expansion
// ---------------------------------------------------------------------------

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function parseRecurrence(rule: string | null | undefined) {
  const parts = String(rule || "")
    .split(";")
    .map((part) => part.split("="))
    .filter((pair) => pair.length === 2);
  const map: Record<string, string> = {};
  for (const [key, value] of parts) map[key.trim().toUpperCase()] = value.trim().toUpperCase();
  return {
    freq: map.FREQ || "",
    byDay: map.BYDAY ? map.BYDAY.split(",").filter(Boolean) : [],
  };
}

export interface PastorAgendaOccurrence {
  item: PastorAgendaItem;
  occurrence_start_at: string;
  occurrence_end_at: string;
  is_exception: boolean;
  exception_action?: string | null;
}

/**
 * Expand recurring series into concrete occurrences inside a range.
 * Kept intentionally small: DAILY and WEEKLY (+BYDAY) with an until date.
 */
export function expandPastorAgendaOccurrences(
  items: PastorAgendaItem[],
  exceptions: PastorAgendaException[],
  rangeStartIso: string,
  rangeEndIso: string,
): PastorAgendaOccurrence[] {
  const rangeStart = toMs(rangeStartIso);
  const rangeEnd = toMs(rangeEndIso);
  if (!Number.isFinite(rangeStart) || !Number.isFinite(rangeEnd)) return [];
  const result: PastorAgendaOccurrence[] = [];

  for (const raw of items) {
    const item = normalizePastorAgendaItem(raw);
    if (item.status === PASTOR_AGENDA_STATUS.CANCELLED || item.status === PASTOR_AGENDA_STATUS.REJECTED) continue;
    const start = toMs(item.start_at);
    if (!Number.isFinite(start)) continue;
    const end = toMs(item.end_at);
    const duration = Number.isFinite(end) ? Math.max(0, end - start) : 0;
    const rule = parseRecurrence(item.recurrence_rule);
    const seriesId = String(item.series_id || item.id);
    const itemExceptions = exceptions.filter((x) => String(x.series_id || "") === seriesId);

    const pushOccurrence = (occStartMs: number) => {
      if (occStartMs > rangeEnd || occStartMs + duration < rangeStart) return;
      const occStartIso = new Date(occStartMs).toISOString();
      const match = itemExceptions.find((x) => toMs(x.occurrence_start_at) === occStartMs);
      if (match) {
        if (sk(match.action) === "cancelled") return;
        const newStart = toMs(match.new_start_at);
        if (Number.isFinite(newStart)) {
          result.push({
            item,
            occurrence_start_at: new Date(newStart).toISOString(),
            occurrence_end_at: new Date(newStart + duration).toISOString(),
            is_exception: true,
            exception_action: match.action || null,
          });
          return;
        }
      }
      result.push({
        item,
        occurrence_start_at: occStartIso,
        occurrence_end_at: new Date(occStartMs + duration).toISOString(),
        is_exception: false,
      });
    };

    if (!rule.freq) {
      pushOccurrence(start);
      continue;
    }

    const untilMs = item.recurrence_until
      ? new Date(`${item.recurrence_until}T23:59:59`).getTime()
      : Infinity;
    if (rule.freq === "DAILY") {
      const cursor = new Date(start);
      cursor.setHours(0, 0, 0, 0);
      for (let day = new Date(cursor); day.getTime() <= rangeEnd && day.getTime() <= untilMs; day.setDate(day.getDate() + 1)) {
        const occ = new Date(day);
        const template = new Date(start);
        occ.setHours(template.getHours(), template.getMinutes(), template.getSeconds(), 0);
        if (occ.getTime() >= start) pushOccurrence(occ.getTime());
      }
    } else if (rule.freq === "WEEKLY") {
      const days = rule.byDay.length ? rule.byDay : [WEEKDAYS[new Date(start).getDay()]];
      const cursor = new Date(start);
      cursor.setHours(0, 0, 0, 0);
      cursor.setDate(cursor.getDate() - 7);
      for (let day = new Date(cursor); day.getTime() <= rangeEnd && day.getTime() <= untilMs; day.setDate(day.getDate() + 1)) {
        if (!days.includes(WEEKDAYS[day.getDay()])) continue;
        const occ = new Date(day);
        const template = new Date(start);
        occ.setHours(template.getHours(), template.getMinutes(), template.getSeconds(), 0);
        if (occ.getTime() >= start) pushOccurrence(occ.getTime());
      }
    } else {
      pushOccurrence(start);
    }
  }

  return result.sort((a, b) => a.occurrence_start_at.localeCompare(b.occurrence_start_at));
}

/** Approved/other occurrences that overlap a candidate window. */
export function detectPastorAgendaConflicts(
  candidate: Partial<PastorAgendaItem>,
  items: PastorAgendaItem[],
  exceptions: PastorAgendaException[] = [],
): PastorAgendaItem[] {
  const start = toMs(candidate.start_at);
  const end = toMs(candidate.end_at) || start;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return [];
  const from = new Date(start - 86400000).toISOString();
  const to = new Date(end + 86400000).toISOString();
  const occurrences = expandPastorAgendaOccurrences(items, exceptions, from, to);
  const seen = new Set<string>();
  const conflicts: PastorAgendaItem[] = [];
  for (const occurrence of occurrences) {
    if (String(occurrence.item.id) === String(candidate.id || "")) continue;
    if (occurrence.item.status === PASTOR_AGENDA_STATUS.CANCELLED || occurrence.item.status === PASTOR_AGENDA_STATUS.REJECTED) continue;
    const occStart = toMs(occurrence.occurrence_start_at);
    const occEnd = toMs(occurrence.occurrence_end_at) || occStart;
    if (occStart < end && occEnd > start) {
      const key = String(occurrence.item.id);
      if (!seen.has(key)) {
        seen.add(key);
        conflicts.push({ ...occurrence.item, start_at: occurrence.occurrence_start_at, end_at: occurrence.occurrence_end_at });
      }
    }
  }
  return conflicts.sort((a, b) => String(a.start_at || "").localeCompare(String(b.start_at || "")));
}

// ---------------------------------------------------------------------------
// Stats, seed, info
// ---------------------------------------------------------------------------

export async function getPastorAgendaOverviewStats() {
  const list = await listPastorAgendaItems();
  if (!list.ok) return list;
  const items = list.data;
  const byStatus: Record<string, number> = {};
  const byType: Record<string, number> = {};
  for (const item of items) {
    byStatus[item.status || "Pending"] = (byStatus[item.status || "Pending"] || 0) + 1;
    byType[item.item_type || "other"] = (byType[item.item_type || "other"] || 0) + 1;
  }
  const from = nowIso();
  const to = new Date(Date.now() + 7 * 86400000).toISOString();
  const upcoming = expandPastorAgendaOccurrences(items, [], from, to);
  return ok({
    total: items.length,
    pending: byStatus[PASTOR_AGENDA_STATUS.PENDING] || 0,
    approved: byStatus[PASTOR_AGENDA_STATUS.APPROVED] || 0,
    rescheduleProposed: byStatus[PASTOR_AGENDA_STATUS.RESCHEDULE_PROPOSED] || 0,
    rejected: byStatus[PASTOR_AGENDA_STATUS.REJECTED] || 0,
    cancelled: byStatus[PASTOR_AGENDA_STATUS.CANCELLED] || 0,
    completed: byStatus[PASTOR_AGENDA_STATUS.COMPLETED] || 0,
    next7Days: upcoming.length,
    byStatus,
    byType,
  });
}

export async function ensurePastorAgendaSeeded(): Promise<DataResult<boolean>> {
  try {
    if (getDataSource() === "supabase") return ok(true);
    const p = getDataProvider();
    async function seed<T extends { id: string }>(
      listFn: () => Promise<DataResult<T[]>>,
      createFn: (row: T) => Promise<DataResult<T>>,
      rows: T[],
    ) {
      const existing = await listFn();
      if (existing.ok && existing.data.length) return;
      for (const row of rows) await createFn(row);
    }
    await seed(listPastorAgendaItems, (r) => p.pastorAgendaItems.create!(normalizePastorAgendaItem(r)), PASTOR_AGENDA_ITEMS_SEED as PastorAgendaItem[]);
    await seed(listPastorAgendaParticipants, (r) => p.pastorAgendaParticipants.create!(normalizePastorAgendaParticipant(r)), PASTOR_AGENDA_PARTICIPANTS_SEED as PastorAgendaParticipant[]);
    await seed(listPastorAgendaExceptions, (r) => p.pastorAgendaExceptions.create!(normalizePastorAgendaException(r)), PASTOR_AGENDA_EXCEPTIONS_SEED as PastorAgendaException[]);
    await seed(listPastorAgendaHistory, (r) => p.pastorAgendaHistory.create!(normalizePastorAgendaHistory(r)), PASTOR_AGENDA_HISTORY_SEED as PastorAgendaHistoryEntry[]);
    return ok(true);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "ensurePastorAgendaSeeded failed");
  }
}

export function getPastorAgendaDataSourceInfo() {
  const source = getDataSource();
  const provider = getDataProvider();
  return {
    source,
    provider: provider.name,
    ready: provider.isReady(),
    description: provider.description,
    domain: "pastorAgenda",
    migration: "0082_pastor_agenda.sql",
    approvalRequired: true,
    externalNotifications: false,
    automaticRecordsInOtherModules: false,
  };
}

export {
  PASTOR_AGENDA_ITEMS_SEED,
  PASTOR_AGENDA_PARTICIPANTS_SEED,
  PASTOR_AGENDA_EXCEPTIONS_SEED,
  PASTOR_AGENDA_HISTORY_SEED,
};

export const pastorAgendaRepository = {
  listPastorAgendaItems,
  getPastorAgendaItemById,
  createPastorAgendaItem,
  updatePastorAgendaItem,
  deletePastorAgendaItem,
  searchPastorAgendaItems,
  getPastorAgendaItemsByChurch,
  getPastorAgendaItemsByStatus,
  getPastorAgendaItemsByDateRange,
  getPastorAgendaItemsByMember,
  getPastorAgendaItemsByCell,
  getPastorAgendaItemsByCellGroup,
  getPastorAgendaItemsPendingApproval,
  getTodayPastorAgendaItems,
  getUpcomingPastorAgendaItems,
  approvePastorAgendaItem,
  proposePastorAgendaReschedule,
  rejectPastorAgendaItem,
  acceptPastorAgendaProposal,
  postponePastorAgendaItem,
  movePastorAgendaItemSooner,
  cancelPastorAgendaItem,
  completePastorAgendaItem,
  listPastorAgendaParticipants,
  createPastorAgendaParticipant,
  updatePastorAgendaParticipant,
  deletePastorAgendaParticipant,
  listPastorAgendaExceptions,
  createPastorAgendaException,
  deletePastorAgendaException,
  listPastorAgendaHistory,
  createPastorAgendaHistory,
  expandPastorAgendaOccurrences,
  detectPastorAgendaConflicts,
  getPastorAgendaOverviewStats,
  ensurePastorAgendaSeeded,
  getPastorAgendaDataSourceInfo,
  getInfo: getPastorAgendaDataSourceInfo,
};
