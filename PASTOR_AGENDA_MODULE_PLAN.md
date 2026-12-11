# Pastor's Agenda / Gabinete Pastoral — Module Plan

**Status:** Pilot on data layer (`VITE_DATA_SOURCE=mock|local|api|supabase`)
**Cache busters:** `?v=20261209-pastor-agenda-v1`
**Migration:** `supabase/migrations/0082_pastor_agenda.sql` (apply manually)

## Purpose

Manage the Group Pastor's daily agenda: meetings with one person or a group,
visits to members / cells / churches, conferences, MasterClass, Wednesday and
Sunday preaching, prayer services (including Friday Watchman / Atalaias from
06h to 12h), and multi-day trips.

Every new item is submitted to the Pastor for decision. The Pastor can approve,
propose another date/time, or reject. The agenda manager can postpone, cancel
or move items sooner after approval, with an in-app notification and a full
history trail.

## Users and access

| Role | Access |
|------|--------|
| **Agenda Manager** (`role-agenda-manager`) | view, create, edit, delete, export; no approve |
| **Main Pastor / Group Pastor** | full access, including approve and propose |
| **Church Pastor** | view + approve within the church scope |
| Super Admin / National Admin | full access |
| Viewer / Global Auditor | read-only |

Module key: `pastorAgenda`. RLS is the real enforcement; the frontend check is
convenience only.

## Domain collections

| Collection | Storage key / table |
|------------|---------------------|
| Items | `ce-data-layer:pastor-agenda-items` / `pastor_agenda_items` |
| Participants | `ce-data-layer:pastor-agenda-participants` / `pastor_agenda_participants` |
| Series exceptions | `ce-data-layer:pastor-agenda-exceptions` / `pastor_agenda_exceptions` |
| History | `ce-data-layer:pastor-agenda-history` / `pastor_agenda_history` |
| Follow-ups | `ce-data-layer:pastor-agenda-followups` / `pastor_agenda_followups` |
| Follow-up timeline | `ce-data-layer:pastor-agenda-followup-entries` / `pastor_agenda_followup_entries` |
| Notification queue | `ce-data-layer:pastor-agenda-notification-queue` / `pastor_agenda_notification_queue` |

## Follow-up of outcomes

Laiza (Agenda Manager) owns follow-up. Completing an agenda item automatically
creates one follow-up (idempotent per item) with checkpoints at **7 / 30 / 90
days** and the expected outcome. The follow-up tab groups them into Em curso /
Em atraso / Resolvidos / Todos, with a timeline of contacts (call, WhatsApp,
visit, in person), progress score and final outcome (Resolvido, Em progresso,
Sem alteração, Precisa escalar, Fechado). Status: `Pending`, `Contacted`,
`InProgress`, `Overcome`, `NoChange`, `NeedsEscalation`, `Closed`.

## Reports

The Relatórios tab filters by period, church, type, origin and status and shows
activity by type, item status, audience origin, church totals and follow-up
outcomes. Exports: **CSV** and **Excel (XLSX)** through the existing lazy vendor
loader. Exports are permission-gated by `pastorAgenda` and audited.

## WhatsApp notifications

| Event | Recipient |
|-------|-----------|
| Item created | Pastor |
| Approved / rejected / rescheduled | Requester (agenda manager) |
| Approved | Person involved (member/visitor) |

Super Admin receives only the in-app Notification Center entry, unless they
are the requester or the person involved. Sends go through
`POST /api/whatsapp/send` and are recorded in
`pastor_agenda_notification_queue` with `queued` / `sent` / `failed` status.
Phone numbers come from the users/members records; visitors use the contact
phone captured on the form.

## Code map

| Piece | Path |
|-------|------|
| Types | `src/data/types/entities.ts` (`PastorAgenda*`) |
| Repository | `src/data/repositories/pastorAgendaRepository.ts` |
| Seeds | `src/data/seeds/pastorAgenda*Seed.ts` |
| Supabase adapter | `src/data/adapters/supabase/pastorAgendaSupabaseAdapter.ts` |
| API adapter | `src/data/adapters/api/pastorAgendaApiAdapter.ts` |
| Bridge | `js/pastor-agenda-data-bridge.js` (`window.CEPastorAgenda`) |
| UI | `js/pastor-agenda-module.js` (`window.renderPastorAgenda`) |
| Dashboard routes | `js/dashboard.js` (`PASTOR_AGENDA_NAV`, `pastorOffice`) |
| RBAC | `js/access-control.js` (`pastorAgenda`, `Agenda Manager`) |
| Migrations | `supabase/migrations/0082_pastor_agenda.sql`, `0083_appoint_pastor_agenda_users.sql`, `0084_pastor_agenda_followups_reports.sql` |

## Status flow

```
Pending ──approve──▶ Approved ──postpone / move sooner──▶ Approved (history)
   │  ▲                  │
   │  └─accept proposal──┤
   ├──propose──▶ Reschedule Proposed
   ├──reject───▶ Rejected
   └──cancel───▶ Cancelled
Approved ──complete──▶ Completed
```

- A recurring series is **one row** with `recurrence_rule`; per-occurrence
  changes are rows in `pastor_agenda_exceptions` (`cancelled`, `postponed`,
  `moved`). The series is approved once.
- Postponing / cancelling / moving sooner after approval does not require a new
  approval; it is recorded in history and notified in-app.
- Conflict detection warns when an item overlaps another approved occurrence.

## Item types

Encontro com membro · Visita a membro · Visita a célula · Visita a igreja ·
Grupo completo (com células) · Conferência · MasterClass · Pregação ·
Oração / Atalaias · Culto · Viagem · Outro.

## Critical rules

1. **No automatic records in other modules.** Links to Members, Cells, Cell
   Groups, Churches and Programs are soft ID references only.
2. **No finance side effects.** No `financeRecord`, expense or income is ever
   created here.
3. **No external notifications.** In-app Notification Center only.
4. **No anonymous access.** Grant/RLS policies are `authenticated` only.
5. **Multi-church ready.** Every row carries `church_id`; policies use
   `current_user_church_id()` and privileged-role checks.

## Code map

| Piece | Path |
|-------|------|
| Types | `src/data/types/entities.ts` (`PastorAgenda*`) |
| Repository | `src/data/repositories/pastorAgendaRepository.ts` |
| Seeds | `src/data/seeds/pastorAgenda*Seed.ts` |
| Supabase adapter | `src/data/adapters/supabase/pastorAgendaSupabaseAdapter.ts` |
| API adapter | `src/data/adapters/api/pastorAgendaApiAdapter.ts` |
| Bridge | `js/pastor-agenda-data-bridge.js` (`window.CEPastorAgenda`) |
| UI | `js/pastor-agenda-module.js` (`window.renderPastorAgenda`) |
| Dashboard routes | `js/dashboard.js` (`PASTOR_AGENDA_NAV`, `pastorOffice`) |
| RBAC | `js/access-control.js` (`pastorAgenda`, `Agenda Manager`) |
| Migration | `supabase/migrations/0082_pastor_agenda.sql` |

## UI

Sidebar group **Gabinete Pastoral**:

- **Agenda** (`pastorAgenda`) — upcoming/past list, day grouping, month grid,
  filters, create/edit form, detail drawer with timeline.
- **Aprovações** (`pastorAgendaApprovals`) — the Pastor's pending inbox.
- **Histórico** (`pastorAgendaHistory`) — decided items.

## How to test

```bash
npm run build
npm run test:pastor-agenda-data
npm run test:data-layer-all
npm run test:access-control-data
npm run db:schema:check
```

## Roadmap

1. ~~Data layer + bridge + UI + migration~~ (this phase)
2. Apply migration `0082` to staging, then production (manual, with backup)
3. Reminder notifications before an item
4. Export (CSV/PDF) permission-gated + audit
5. Public/staff request form (explicitly out of scope for now)
