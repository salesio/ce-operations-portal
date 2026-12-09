import type { EntityId } from "../../types/entities";
import type { DataResult } from "../../types/repository";
import { apiClient, type ApiResult } from "./apiClient";
import type { PastorAgendaRecord } from "../supabase/pastorAgendaSupabaseAdapter";

const ROOT = "/pastor-agenda";
const result = <T>(response: ApiResult<T>): DataResult<T> =>
  response.ok
    ? { ok: true, data: response.data }
    : { ok: false, error: response.error, code: response.code || "API_ERROR" };
const qs = (filters: Record<string, unknown>) => {
  const value = new URLSearchParams(
    Object.entries(filters)
      .filter(([, v]) => v != null)
      .map(([k, v]) => [k, String(v)]),
  );
  return value.size ? `?${value}` : "";
};
const list = async (path = "", filters: Record<string, unknown> = {}) =>
  result(await apiClient.get<PastorAgendaRecord[]>(`${ROOT}${path ? `/${path}` : ""}${qs(filters)}`));
const get = async (path: string, id: EntityId) => result(await apiClient.get<PastorAgendaRecord | null>(`${ROOT}/${path}/${id}`));
const create = async (path: string, payload: PastorAgendaRecord) => result(await apiClient.post<PastorAgendaRecord>(`${ROOT}/${path}`, payload));
const update = async (path: string, id: EntityId, payload: PastorAgendaRecord) => result(await apiClient.patch<PastorAgendaRecord>(`${ROOT}/${path}/${id}`, payload));
const remove = async (path: string, id: EntityId) => result(await apiClient.delete<boolean>(`${ROOT}/${path}/${id}`));
const action = async (path: string, payload: PastorAgendaRecord = {}) => result(await apiClient.post<PastorAgendaRecord>(`${ROOT}/${path}`, payload));

export const listPastorAgendaItems = () => list();
export const getPastorAgendaItemById = async (id: EntityId) => result(await apiClient.get<PastorAgendaRecord | null>(`${ROOT}/items/${id}`));
export const createPastorAgendaItem = async (p: PastorAgendaRecord) => result(await apiClient.post<PastorAgendaRecord>(`${ROOT}/items`, p));
export const updatePastorAgendaItem = async (id: EntityId, p: PastorAgendaRecord) => result(await apiClient.patch<PastorAgendaRecord>(`${ROOT}/items/${id}`, p));
export const deletePastorAgendaItem = async (id: EntityId) => result(await apiClient.delete<boolean>(`${ROOT}/items/${id}`));

export const searchPastorAgendaItems = (query: string) => list("search", { query });
export const getPastorAgendaItemsByChurch = (churchId: EntityId) => list("", { church_id: churchId });
export const getPastorAgendaItemsByStatus = (status: string) => list("", { status });
export const getPastorAgendaItemsByMember = (memberId: EntityId) => list("", { member_id: memberId });
export const getPastorAgendaItemsByCell = (cellId: EntityId) => list("", { cell_id: cellId });
export const getPastorAgendaItemsByCellGroup = (cellGroupId: EntityId) => list("", { cell_group_id: cellGroupId });
export const getPastorAgendaItemsByDateRange = (startIso: string, endIso: string) => list("", { start_at: startIso, end_at: endIso });
export const getPastorAgendaItemsPendingApproval = () => list("pending");
export const getUpcomingPastorAgendaItems = () => list("upcoming");

export const approvePastorAgendaItem = (id: EntityId, p: PastorAgendaRecord = {}) => action(`items/${id}/approve`, p);
export const proposePastorAgendaReschedule = (id: EntityId, p: PastorAgendaRecord) => action(`items/${id}/propose-reschedule`, p);
export const rejectPastorAgendaItem = (id: EntityId, p: PastorAgendaRecord) => action(`items/${id}/reject`, p);
export const acceptPastorAgendaProposal = (id: EntityId, p: PastorAgendaRecord = {}) => action(`items/${id}/accept-proposal`, p);
export const postponePastorAgendaItem = (id: EntityId, p: PastorAgendaRecord) => action(`items/${id}/postpone`, p);
export const movePastorAgendaItemSooner = (id: EntityId, p: PastorAgendaRecord) => action(`items/${id}/move-sooner`, p);
export const cancelPastorAgendaItem = (id: EntityId, p: PastorAgendaRecord = {}) => action(`items/${id}/cancel`, p);
export const completePastorAgendaItem = (id: EntityId, p: PastorAgendaRecord = {}) => action(`items/${id}/complete`, p);

export const listPastorAgendaParticipants = () => list("participants");
export const getPastorAgendaParticipantsByItem = (itemId: EntityId) => list("participants", { agenda_item_id: itemId });
export const createPastorAgendaParticipant = (p: PastorAgendaRecord) => create("participants", p);
export const updatePastorAgendaParticipant = (id: EntityId, p: PastorAgendaRecord) => update("participants", id, p);
export const deletePastorAgendaParticipant = (id: EntityId) => remove("participants", id);

export const listPastorAgendaExceptions = () => list("exceptions");
export const getPastorAgendaExceptionsBySeries = (seriesId: EntityId) => list("exceptions", { series_id: seriesId });
export const createPastorAgendaException = (p: PastorAgendaRecord) => create("exceptions", p);
export const deletePastorAgendaException = (id: EntityId) => remove("exceptions", id);

export const listPastorAgendaHistory = () => list("history");
export const getPastorAgendaHistoryByItem = (itemId: EntityId) => list("history", { agenda_item_id: itemId });
export const createPastorAgendaHistory = (p: PastorAgendaRecord) => create("history", p);

export const getPastorAgendaOverviewStats = () => action("stats/overview");

export function getPastorAgendaApiInfo() {
  return { source: "api", ready: false, root: ROOT, note: "Placeholder; requires VITE_API_BASE_URL." };
}
