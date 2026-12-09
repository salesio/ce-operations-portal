import type { PastorAgendaHistoryEntry } from "../types/entities";

export const PASTOR_AGENDA_HISTORY_SEED: PastorAgendaHistoryEntry[] = [
  {
    id: "pah-0001",
    agenda_item_id: "pa-0004",
    action: "created",
    to_status: "Pending",
    actor_user_id: "agenda-manager-01",
    actor_name: "Gestor de Agenda",
    created_at: "2026-12-08T08:00:00",
  },
  {
    id: "pah-0002",
    agenda_item_id: "pa-0006",
    action: "reschedule_proposed",
    from_status: "Pending",
    to_status: "Reschedule Proposed",
    from_start_at: "2026-12-11T14:00:00",
    to_start_at: "2026-12-15T10:00:00",
    note: "Proponho terça-feira às 10h.",
    actor_user_id: "c2979caf-5f56-4c41-a273-01b829379caa",
    actor_name: "Pastor Kene Ume",
    created_at: "2026-12-08T18:00:00",
  },
  {
    id: "pah-0003",
    agenda_item_id: "pa-0007",
    action: "approved",
    from_status: "Pending",
    to_status: "Approved",
    actor_user_id: "c2979caf-5f56-4c41-a273-01b829379caa",
    actor_name: "Pastor Kene Ume",
    created_at: "2026-12-07T10:00:00",
  },
];

export default PASTOR_AGENDA_HISTORY_SEED;
