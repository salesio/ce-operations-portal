import type { PastorAgendaParticipant } from "../types/entities";

export const PASTOR_AGENDA_PARTICIPANTS_SEED: PastorAgendaParticipant[] = [
  {
    id: "pap-0001",
    agenda_item_id: "pa-0005",
    member_id: "m-1",
    name: "Irmão João",
    participant_role: "Membro",
    headcount: 1,
    created_at: "2026-12-08",
    updated_at: "2026-12-08",
  },
  {
    id: "pap-0002",
    agenda_item_id: "pa-0005",
    name: "Irmã Teresa",
    participant_role: "Líder de célula",
    headcount: 1,
    created_at: "2026-12-08",
    updated_at: "2026-12-08",
  },
  {
    id: "pap-0003",
    agenda_item_id: "pa-0008",
    name: "Células do Grupo Diplomatas",
    participant_role: "Grupo completo",
    headcount: 67,
    created_at: "2026-12-08",
    updated_at: "2026-12-08",
  },
];

export default PASTOR_AGENDA_PARTICIPANTS_SEED;
