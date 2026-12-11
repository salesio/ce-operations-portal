import type { PastorAgendaFollowUp, PastorAgendaFollowUpEntry } from "../types/entities";

export const PASTOR_AGENDA_FOLLOWUPS_SEED: PastorAgendaFollowUp[] = [
  {
    id: "paf-0001",
    agenda_item_id: "pa-0009",
    church_id: "a1111111-1111-4111-8111-111111111101",
    member_id: "m-2",
    person_name: "Irmã Maria",
    phone: "",
    motive_category: "health",
    expected_outcome: "Membro recuperado e a acompanhar a célula regularmente.",
    outcome_summary: "",
    checkpoint_date: "2026-12-05",
    next_check_at: "2026-12-05T09:00:00",
    status: "InProgress",
    progress_score: 40,
    assigned_to_user_id: "agenda-manager-01",
    assigned_to_name: "Gestor de Agenda",
    last_contact_at: "2026-12-01T10:00:00",
    notes: "Contacto telefónico feito; aguarda visita de acompanhamento.",
    metadata: { checkpoints: [7, 30, 90], checkpoint_index: 1 },
    created_by: "agenda-manager-01",
    created_by_name: "Gestor de Agenda",
    created_at: "2026-11-28",
    updated_at: "2026-12-01",
  },
];

export const PASTOR_AGENDA_FOLLOWUP_ENTRIES_SEED: PastorAgendaFollowUpEntry[] = [
  {
    id: "pafe-0001",
    followup_id: "paf-0001",
    entry_date: "2026-11-30T09:00:00",
    channel: "call",
    notes: "Primeiro contacto: membro em casa, a recuperar.",
    status_from: "Pending",
    status_to: "Contacted",
    score: 25,
    author_id: "agenda-manager-01",
    author_name: "Gestor de Agenda",
    created_at: "2026-11-30T09:00:00",
  },
  {
    id: "pafe-0002",
    followup_id: "paf-0001",
    entry_date: "2026-12-01T10:00:00",
    channel: "whatsapp",
    notes: "Já participou na célula desta semana. Progresso positivo.",
    status_from: "Contacted",
    status_to: "InProgress",
    score: 40,
    author_id: "agenda-manager-01",
    author_name: "Gestor de Agenda",
    created_at: "2026-12-01T10:00:00",
  },
];

export default PASTOR_AGENDA_FOLLOWUPS_SEED;
