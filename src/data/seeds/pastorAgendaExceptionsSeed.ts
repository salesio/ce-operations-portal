import type { PastorAgendaException } from "../types/entities";

export const PASTOR_AGENDA_EXCEPTIONS_SEED: PastorAgendaException[] = [
  {
    id: "pae-0001",
    series_id: "pa-0002",
    occurrence_start_at: "2026-12-18T06:00:00",
    action: "cancelled",
    note: "Conferência na Beira.",
    created_by: "agenda-manager-01",
    created_by_name: "Gestor de Agenda",
    created_at: "2026-12-08",
    updated_at: "2026-12-08",
  },
  {
    id: "pae-0002",
    series_id: "pa-0002",
    occurrence_start_at: "2026-12-25T06:00:00",
    action: "postponed",
    new_start_at: "2026-12-26T06:00:00",
    new_end_at: "2026-12-26T12:00:00",
    note: "Natal — transferido para sábado.",
    created_by: "agenda-manager-01",
    created_by_name: "Gestor de Agenda",
    created_at: "2026-12-08",
    updated_at: "2026-12-08",
  },
];

export default PASTOR_AGENDA_EXCEPTIONS_SEED;
