import type { EntityId } from "../../types/entities";
import type { DataResult } from "../../types/repository";
import type { SupabaseRow } from "./supabaseTypes";
import {
  createRow,
  dateRangeRows,
  deleteRow,
  filterRows,
  getRowById,
  isValidUuid,
  listRows,
  searchRows,
  updateRow,
} from "./supabaseRepositoryBase";

export type PastorAgendaRecord = Record<string, unknown> & { id?: EntityId };
type Table = keyof typeof TABLES;

const TABLES = {
  items: "pastor_agenda_items",
  participants: "pastor_agenda_participants",
  exceptions: "pastor_agenda_exceptions",
  history: "pastor_agenda_history",
} as const;

const COLUMNS: Record<Table, string[]> = {
  items: [
    "id", "church_id", "church_name", "item_type", "title", "description", "location",
    "start_at", "end_at", "all_day", "audience_kind", "member_id", "member_name",
    "cell_id", "cell_name", "cell_group_id", "cell_group_name", "target_church_id",
    "target_church_name", "program_id", "program_name", "include_group_cells",
    "expected_people", "recurrence_rule", "recurrence_until", "series_id",
    "is_series_template", "status", "requested_by", "requested_by_name", "decided_by",
    "decided_by_name", "decided_at", "decision_note", "proposed_start_at",
    "proposed_end_at", "proposed_by", "proposed_by_name", "proposed_at",
    "last_changed_by", "last_changed_by_name", "last_change_reason", "notes",
    "metadata", "created_by", "created_by_name", "updated_by", "updated_by_name",
    "created_at", "updated_at",
  ],
  participants: [
    "id", "agenda_item_id", "member_id", "name", "participant_role", "headcount",
    "phone", "notes", "created_at", "updated_at",
  ],
  exceptions: [
    "id", "series_id", "occurrence_start_at", "action", "new_start_at",
    "new_end_at", "note", "created_by", "created_by_name", "created_at", "updated_at",
  ],
  history: [
    "id", "agenda_item_id", "action", "from_status", "to_status", "from_start_at",
    "to_start_at", "from_end_at", "to_end_at", "note", "actor_user_id",
    "actor_name", "created_at",
  ],
};

const UUID_COLUMNS: Record<Table, string[]> = {
  items: [
    "id", "church_id", "member_id", "cell_id", "cell_group_id", "target_church_id",
    "program_id", "series_id", "requested_by", "decided_by", "proposed_by",
    "last_changed_by", "created_by", "updated_by",
  ],
  participants: ["id", "agenda_item_id", "member_id"],
  exceptions: ["id", "series_id", "created_by"],
  history: ["id", "agenda_item_id", "actor_user_id"],
};

function ok<T>(data: T): DataResult<T> { return { ok: true, data }; }
function fail<T>(error: string, code = "PASTOR_AGENDA_ERROR"): DataResult<T> { return { ok: false, error, code }; }
function cast<T>(result: { ok: boolean; data?: unknown; error?: string; code?: string }): DataResult<T> {
  if (result.ok) return ok(result.data as T);
  if (result.code === "SUPABASE_TABLE_MISSING") {
    return fail("Tabelas da Agenda Pastoral ainda não foram criadas ou a migration não foi aplicada. / Pastor Agenda tables have not been created or the migration has not been applied.", result.code);
  }
  if (result.code === "SUPABASE_RLS_DENIED") {
    return fail("Sem permissão para aceder à Agenda Pastoral. / You do not have permission to access Pastor Agenda records.", result.code);
  }
  return fail(result.error || "Pastor Agenda Supabase error", result.code);
}

function payload(table: Table, raw: PastorAgendaRecord): SupabaseRow {
  const row: PastorAgendaRecord = { ...raw };
  for (const column of UUID_COLUMNS[table]) {
    if (row[column] && !isValidUuid(String(row[column]))) {
      if ((column === "created_by" || column === "updated_by") && typeof row[column] === "string") {
        row.metadata = {
          ...((row.metadata as Record<string, unknown>) || {}),
          [`${column}_name`]: row[column],
        };
      }
      delete row[column];
    }
  }
  return Object.fromEntries(
    Object.entries(row).filter(([key, value]) => COLUMNS[table].includes(key) && value !== undefined),
  ) as SupabaseRow;
}

async function list(table: Table, filters: Record<string, string | number | boolean | null> = {}, orderBy = "start_at") {
  const result = await listRows(TABLES[table], { filters, orderBy, ascending: true });
  return result.ok ? ok(result.data as PastorAgendaRecord[]) : cast<PastorAgendaRecord[]>(result);
}
async function get(table: Table, id: EntityId) {
  const result = await getRowById(TABLES[table], String(id));
  return result.ok ? ok((result.data as PastorAgendaRecord | null) || null) : cast<PastorAgendaRecord | null>(result);
}
async function create(table: Table, input: PastorAgendaRecord) {
  const result = await createRow(TABLES[table], payload(table, input));
  return result.ok ? ok(result.data as PastorAgendaRecord) : cast<PastorAgendaRecord>(result);
}
async function update(table: Table, id: EntityId, input: PastorAgendaRecord) {
  const row = payload(table, input);
  delete row.id;
  delete row.created_at;
  const result = await updateRow(TABLES[table], String(id), row);
  return result.ok ? ok(result.data as PastorAgendaRecord) : cast<PastorAgendaRecord>(result);
}
const remove = async (table: Table, id: EntityId) => cast<boolean>(await deleteRow(TABLES[table], String(id)));

// Items ----------------------------------------------------------------------

export const listPastorAgendaItems = () => list("items", {}, "start_at");
export const getPastorAgendaItemById = (id: EntityId) => get("items", id);
export const createPastorAgendaItem = (input: PastorAgendaRecord) =>
  create("items", { status: "Pending", ...input });
export const updatePastorAgendaItem = (id: EntityId, input: PastorAgendaRecord) => update("items", id, input);
export const deletePastorAgendaItem = (id: EntityId) => remove("items", id);

export async function searchPastorAgendaItems(query: string) {
  const result = await searchRows(TABLES.items, ["title", "description", "member_name", "cell_name", "cell_group_name", "location"], query);
  return result.ok ? ok(result.data as PastorAgendaRecord[]) : cast<PastorAgendaRecord[]>(result);
}
export const getPastorAgendaItemsByChurch = (churchId: EntityId) => list("items", { church_id: String(churchId) });
export const getPastorAgendaItemsByStatus = (status: string) => list("items", { status });
export const getPastorAgendaItemsByMember = (memberId: EntityId) => list("items", { member_id: String(memberId) });
export const getPastorAgendaItemsByCell = (cellId: EntityId) => list("items", { cell_id: String(cellId) });
export const getPastorAgendaItemsByCellGroup = (cellGroupId: EntityId) => list("items", { cell_group_id: String(cellGroupId) });
export const getPastorAgendaItemsPendingApproval = () => list("items", { status: "Pending" });

export async function getPastorAgendaItemsByDateRange(startIso: string, endIso: string) {
  const result = await dateRangeRows(TABLES.items, "start_at", startIso, endIso);
  return result.ok ? ok(result.data as PastorAgendaRecord[]) : cast<PastorAgendaRecord[]>(result);
}

export async function getUpcomingPastorAgendaItems(fromIso?: string) {
  const from = fromIso || new Date().toISOString();
  const to = new Date(new Date(from).getTime() + 30 * 86400000).toISOString();
  return getPastorAgendaItemsByDateRange(from, to);
}

// Participants ---------------------------------------------------------------

export const listPastorAgendaParticipants = () => list("participants", {}, "created_at");
export const getPastorAgendaParticipantsByItem = (itemId: EntityId) => list("participants", { agenda_item_id: String(itemId) }, "created_at");
export const createPastorAgendaParticipant = (input: PastorAgendaRecord) => create("participants", input);
export const updatePastorAgendaParticipant = (id: EntityId, input: PastorAgendaRecord) => update("participants", id, input);
export const deletePastorAgendaParticipant = (id: EntityId) => remove("participants", id);

// Series exceptions ----------------------------------------------------------

export const listPastorAgendaExceptions = () => list("exceptions", {}, "occurrence_start_at");
export const getPastorAgendaExceptionsBySeries = (seriesId: EntityId) => list("exceptions", { series_id: String(seriesId) }, "occurrence_start_at");
export const createPastorAgendaException = (input: PastorAgendaRecord) => create("exceptions", input);
export const deletePastorAgendaException = (id: EntityId) => remove("exceptions", id);

// History --------------------------------------------------------------------

export const listPastorAgendaHistory = () => list("history", {}, "created_at");
export const getPastorAgendaHistoryByItem = (itemId: EntityId) => list("history", { agenda_item_id: String(itemId) }, "created_at");
export const createPastorAgendaHistory = (input: PastorAgendaRecord) => create("history", input);

// Stats / info ---------------------------------------------------------------

export async function getPastorAgendaOverviewStats() {
  const rows = await list("items", {}, "start_at");
  if (!rows.ok) return rows;
  const items = rows.data;
  const byStatus: Record<string, number> = {};
  for (const item of items) {
    const key = String(item.status || "Pending");
    byStatus[key] = (byStatus[key] || 0) + 1;
  }
  return ok({
    total: items.length,
    pending: byStatus.Pending || 0,
    approved: byStatus.Approved || 0,
    rescheduleProposed: byStatus["Reschedule Proposed"] || 0,
    rejected: byStatus.Rejected || 0,
    cancelled: byStatus.Cancelled || 0,
    completed: byStatus.Completed || 0,
    byStatus,
  });
}

export function getPastorAgendaSupabaseInfo() {
  return {
    source: "supabase",
    migration: "0082_pastor_agenda.sql",
    approvalRequired: true,
    externalNotifications: false,
    tables: Object.values(TABLES),
  };
}
