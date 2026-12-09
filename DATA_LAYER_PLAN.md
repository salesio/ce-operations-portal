# Data layer plan — CE Mozambique Operations Dashboard

## Members Master Data + HQ Legacy Import Readiness

Migration `0015_members_master_data_legacy_import_readiness.sql` is additive. It extends member master data and adds batch/row staging tables for review. The HQ workbook is processed only through `dry-run:hq-members-import`; it creates no member, Finance, Sacrament, Foundation, Cell, Cell Group or permission record.

## Pastoral Care — First Timers Intake Workflow Refactor

Migration `0013_first_timers_intake_workflow.sql` adds a lightweight batch and explicit workflow fields to `first_timers`. The intake uses the Supabase-safe First Timers adapter, accepts no cell assignment or enrolment fields, and never automatically creates a member, Foundation School enrolment or Follow-Up case.

## Current state (today)

| Layer | Status |
|-------|--------|
| **Dashboard UI** (`index.html`, `js/dashboard.js`, …) | Fully functional with **localStorage** mock state |
| **Supabase finance bridge** (`js/supabase-bridge.js` + bundle) | Optional; falls back to local mock when not configured |
| **Docker PostgreSQL** | Running for local dev (`localhost:5433`) — **not used by the UI yet** |
| **Typed data layer** (`src/data/…`) | Ready — adapters + **Churches** + **Members** + **First Timers** pilot repositories |
| **Churches / Igrejas UI** | Writes/reads through `churchesRepository` (+ fallback to existing state) |
| **Members / Membros UI** | Writes/reads through `membersRepository` (+ fallback to existing state) |
| **First Timers / Primeira Vez UI** | Writes/reads through `firstTimersRepository` (+ fallback to existing state) |
| **Follow-Up / Acompanhamento UI** | Contact logs + create-from-FT via `followUpsRepository` (+ first-timer status dual-write) |
| **Foundation School / ESF UI** | Full operational module on data layer + local state (sessions, tests, soul winning, final exam, audit) |
| **Cell Ministry / Células & Liderança** | Groups, cells, leaders, reports via `cellMinistryRepository` + bridge |
| **Finance / Finanças** | Records, public giving submissions, disbursements via `financeRepository` + bridge |
| **Requisitions & Approvals** | Workflow + timeline via `requisitionsRepository`; approved → financeDisbursement (expense) |
| **Venue & Inventory** | Items, movements, maintenance, spaces, checklists via `venueInventoryRepository` + bridge |
| **Staff & Human Resources** | Staff, departments, roles, salaries, performance, documents, attendance via `staffHrRepository` + bridge |
| **Users, Roles & Access Control** | Users, app roles, permissions, templates, audit logs via `accessControlRepository` + bridge |

**Other modules** still use the classic `dashboard.js` localStorage blob only.  
**Nothing is abandoned:** open http://localhost:5173 and the app still works.

---

## Why this layer exists

We need a path to real data without a big-bang rewrite:

1. **mock** — in-memory samples (safe experiments)
2. **local** — isolated `localStorage` keys (`ce-data-layer:*`) for module prototypes
3. **api** — future HTTP backend → Docker PostgreSQL
4. **supabase** — future / partial Supabase repositories (finance already has a special bridge)

A **feature flag** selects the active provider:

```env
VITE_DATA_SOURCE=mock
```

Options: `mock` | `local` | `api` | `supabase`  
Default: **`mock`**

---

## Architecture

```
src/data/
  config.ts                 # reads VITE_DATA_SOURCE
  dataProvider.ts           # getDataProvider() factory
  types/
    entities.ts             # User, Church, Member, FirstTimer, …
    repository.ts           # DataProvider + EntityRepository contracts
  adapters/
    mockProvider.ts
    localStorageProvider.ts
    apiProvider.ts          # placeholder (NOT_IMPLEMENTED)
    supabaseProvider.ts     # placeholder (NOT_IMPLEMENTED)
    memoryRepo.ts           # shared in-memory CRUD helper
  index.ts
```

Built into `js/supabase-bundle.js` (global `CESupabase`) via `npm run build`.

### Usage (future modules — not required by UI today)

```js
// After supabase-bundle.js is loaded:
const provider = window.CESupabase.getDataProvider();
console.log(provider.name); // "mock" | "local" | …

const churches = await provider.churches.list();
// { ok: true, data: [...] } or { ok: false, error, code }
```

Or from TypeScript:

```ts
import { getDataProvider } from "./data";
const dp = getDataProvider();
```

---

## Important separation

| Storage | Purpose |
|---------|---------|
| Dashboard `localStorage` key (existing `STORAGE_KEY` in `dashboard.js`) | **Live UI** — do not replace yet |
| `ce-data-layer:*` keys (`local` provider) | **New** isolated store for gradual adapters |
| Docker Postgres (`database/schema.sql`) | Infrastructure ready; no app traffic yet |
| Supabase cloud | Optional finance + future tables |

Migrating a module means:

1. Define/confirm entity type in `src/data/types/entities.ts`
2. Implement real methods on the target adapter (or a module-specific adapter)
3. Point **only that module’s** UI code at `getDataProvider().…`
4. Leave other modules on dashboard localStorage until ready

---

## Migration order (suggested)

Do **one domain at a time**:

1. Churches / users (reference data)
2. Members
3. First timers + follow-ups
4. Cells + cell reports
5. Foundation School
6. Finance (align with existing Supabase bridge)
7. Requisitions, notifications, media

Each step:

- [ ] Repository methods on adapter return real data  
- [ ] UI reads/writes through provider  
- [ ] Fallback or dual-write plan if needed  
- [ ] Manual test of that module only  

---

## PostgreSQL readiness

- Compose service: healthy on host **port 5433**
- Evolving schema: `database/schema.sql` + `database/seed.sql`
- Production-oriented Supabase SQL: `supabase/schema.sql`

When a **backend/API** exists, set:

```env
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=http://localhost:4000
DATABASE_URL=postgresql://ce_admin:ce_dev_password@localhost:5433/ce_dashboard
```

(`DATABASE_URL` is for the **server**, never expose DB credentials to the browser.)

---

## What we will NOT do yet

- Force full schema migration  
- Point `dashboard.js` wholesale at Postgres  
- Delete mock/localStorage paths  
- Require Supabase for login/demo  
- Migrate Members, First Timers, Finance, Foundation, Cells, etc.

---

## Pilot migration: Churches

**Status: live (pilot)**

Churches / Igrejas is the first module wired to the data layer.

### What changed

| Piece | Role |
|-------|------|
| `src/data/repositories/churchesRepository.ts` | `listChurches`, `getChurchById`, `createChurch`, `updateChurch`, `deleteChurch`, `searchChurches`, `getChurchServiceTimes` |
| `src/data/seeds/churchesSeed.ts` | Seed = existing dashboard mock churches |
| `js/churches-data-bridge.js` | `window.CEChurches` bridge used by the UI |
| `js/dashboard.js` | Create/update/status + hydrate via repository; **UI unchanged** |

### Behaviour by `VITE_DATA_SOURCE`

| Value | Behaviour |
|-------|-----------|
| **`mock`** (default) | In-memory provider pre-seeded with the 7 prototype churches. UI hydrates from repository on login. |
| **`local`** | Persists to `localStorage` key **`ce-data-layer:churches`**. Seeds automatically if empty. Independent from the main `ce-ops-dashboard-v3` blob (UI state still dual-written for compatibility). |
| **`api`** | Placeholder — writes fail with a friendly error; existing `state.churches` is kept. |
| **`supabase`** | Placeholder for full table repos (finance bridge remains separate). |

### Safety / fallback

- Globals: `window.CEDataLayer.churches`, `window.CESupabase.*`, `window.CEChurches` (bridge).
- Resolution order for writes: **TS repository** → **pure JS bridge fallback** (`mock` / `ce-data-layer:churches`) → **dashboard `state` + localStorage**.
- Soft failures (`UNAVAILABLE` / `NOT_IMPLEMENTED`) no longer block “Guardar”; the classic local path still saves.
- Hard repository errors still show a friendly alert and keep previous data on failed updates.
- Hydrate never blocks first paint; it runs after login in the background.
- Browser **never** talks to PostgreSQL. `DATABASE_URL` stays for a future backend only.

Console diagnostics:

```js
window.CEChurches.getInfo()
window.CEChurches._debugResolve()
window.CEDataLayer
```

### How to test

```bash
# 1) Rebuild data-layer bundle (required after TS changes)
npm run build

# 2) Default mock
# .env → VITE_DATA_SOURCE=mock
npm run dev
# Login → Igrejas → add / edit / service times / filters

# 3) Isolated localStorage provider
# .env → VITE_DATA_SOURCE=local
npm run build
npm run dev
# Clear ce-data-layer:churches in DevTools to re-seed
# Create a church → refresh → still present under ce-data-layer:churches
```

Console helper:

```js
window.CEChurches.getInfo()
// { source, provider, ready, description }
```

### Dual-write note

Until all modules read churches only from the repository, `dashboard.js` still keeps `state.churches` and saves the full app blob (`ce-ops-dashboard-v3`).  
The repository is the **write path** for church mutations and the **preferred hydrate source** for the Churches page.

---

## Verification checklist

```bash
npm run build                 # must succeed (exports data layer + churches repo)
docker compose up -d          # postgres + frontend still work
# open http://localhost:5173  # login demo still works
# open Igrejas — cards, filters, add/edit, service times, RBAC
```

With default `VITE_DATA_SOURCE=mock`, the Churches + Members + First Timers pilots use the repository; other modules stay on classic localStorage.

---

## Pilot migration: Members

**Status: live (pilot)** — follows the same pattern as Churches.

Members / Membros is the second module wired to the data layer.

### What changed

| Piece | Role |
|-------|------|
| `src/data/repositories/membersRepository.ts` | `listMembers`, `getMemberById`, `createMember`, `updateMember`, `deleteMember`, `searchMembers`, `getMembersByChurch/Cell/CellGroup/Department`, `getActiveMembers`, `getInactiveMembers` |
| `src/data/seeds/membersSeed.ts` | Seed = existing dashboard mock members |
| `js/members-data-bridge.js` | `window.CEMembers` bridge used by the UI |
| `js/dashboard.js` | Create/update/delete + hydrate via repository; **UI unchanged** |
| Church selects | Still driven by `state.churches` after Churches hydrate — new local churches appear in member forms |

### Behaviour by `VITE_DATA_SOURCE`

| Value | Behaviour |
|-------|-----------|
| **`mock`** (default) | In-memory provider pre-seeded with prototype members. UI hydrates from repository on login. |
| **`local`** | Persists to `localStorage` key **`ce-data-layer:members`**. Seeds automatically if empty. Dual-write to main blob continues for compatibility. |
| **`api`** | Placeholder — soft-fail then local fallback. |
| **`supabase`** | Placeholder. |

### Safety / fallback

- Globals: `window.CEDataLayer.members`, `window.CESupabase.*`, `window.CEMembers` (bridge).
- Resolution: **TS repository** → **pure JS bridge fallback** → **dashboard `state` + localStorage**.
- Soft failures do not block “Guardar”.
- Hard errors show: *“Não foi possível guardar o membro. Tente novamente.”*
- Members resolve `church_name` via `listChurches()` when possible.

Console diagnostics:

```js
window.CEMembers.getInfo()
window.CEMembers._debugResolve()
window.CEDataLayer.members
```

### How to test

```bash
npm run build

# mock (default)
# .env → VITE_DATA_SOURCE=mock
npm run dev
# Login → Membros → add / edit / filter / status

# local persistence
# .env → VITE_DATA_SOURCE=local
npm run build
npm run dev
# DevTools → ce-data-layer:members
```

### Dual-write note

Until all modules read members only from the repository, `dashboard.js` still keeps `state.members` and saves the full app blob (`ce-ops-dashboard-v3`).

---

## Pilot migration: First Timers

**Status: live (pilot)** — follows the same pattern as Churches and Members.

First Timers / Primeira Vez is the third module wired to the data layer.

### What changed

| Piece | Role |
|-------|------|
| `src/data/repositories/firstTimersRepository.ts` | list/create/update/delete/search + filters + **`convertFirstTimerToMember`** (prepared, not auto) |
| `src/data/seeds/firstTimersSeed.ts` | Seed = existing dashboard mock first timers (+ 1 extra realistic row) |
| `js/first-timers-data-bridge.js` | `window.CEFirstTimers` bridge |
| `js/dashboard.js` | Create/update/delete + hydrate; filters (church/cell/group/status/search); dashboard cards; church select refresh; **UI unchanged** |

### Model notes

Dashboard PT fields (`nome`, `nasceu_de_novo`, `estado_do_seguimento`, …) plus English aliases  
(`visit_date`, `born_again`, `wants_foundation_school`, `follow_up_status`, `converted_to_member`, `member_id`, …).

### Behaviour by `VITE_DATA_SOURCE`

| Value | Behaviour |
|-------|-----------|
| **`mock`** (default) | In-memory provider pre-seeded with prototype first timers. Hydrate on login. |
| **`local`** | Persists to **`ce-data-layer:first-timers`**. Seeds if empty. Dual-write to main blob continues. |
| **`api`** / **`supabase`** | Placeholder + soft fallback. |

### Safety / fallback

- Globals: `window.CEDataLayer.firstTimers`, `window.CESupabase.*`, `window.CEFirstTimers`.
- Resolution: **TS repository** → **pure JS bridge fallback** → **dashboard `state` + localStorage**.
- Hard errors: *“Não foi possível guardar o registo de primeira vez. Tente novamente.”*
- Church name resolved via `listChurches()` when possible.
- Follow-Up UI lists First Timers by status; contact logs live in `followUpsRepository` (see pilot below).

```js
window.CEFirstTimers.getInfo()
window.CEDataLayer.firstTimers
```

### How to test

```bash
npm run build
# .env → VITE_DATA_SOURCE=mock|local
npm run dev
# Login → Primeira Vez → add / edit / filters / follow-up status
# DevTools → ce-data-layer:first-timers (when local)
```

---

## Pilot migration: Follow-Up / Acompanhamento

**Status: live (pilot)** — same pattern as Churches, Members, First Timers.

### Architecture note

- **Kanban / lista de Acompanhamento** still shows **First Timers** by `estado_do_seguimento` (status workflow).
- **Contact history / timeline** and dashboard overdue/today metrics use **`followUpsRepository`** → `state.followUps`.
- Updating follow-up from a First Timer: dual-writes FT status + creates a FollowUp log (+ timeline event).

### What changed

| Piece | Role |
|-------|------|
| `src/data/repositories/followUpsRepository.ts` | Full API + `createFollowUpFromFirstTimer` + `markFollowUpBecameMember` |
| `src/data/seeds/followUpsSeed.ts` | 6 seed logs linked to ft-1/ft-2/ft-3 |
| `js/follow-ups-data-bridge.js` | `window.CEFollowUps` |
| `js/dashboard.js` | `submitFollowup` / timeline / hydrate / dashboard cards |

### Behaviour by `VITE_DATA_SOURCE`

| Value | Behaviour |
|-------|-----------|
| **`mock`** (default) | In-memory seed follow-ups |
| **`local`** | **`ce-data-layer:follow-ups`** |
| **`api`** / **`supabase`** | Placeholder + soft fallback |

### Console

```js
window.CEFollowUps.getInfo()
window.CEDataLayer.followUps
window.CEFollowUps.getPendingFollowUps()
window.CEFollowUps.getOverdueFollowUps()
```

### How to test

```bash
npm run build
npm run dev
# Login → Acompanhamento → Actualizar Acompanhamento on a visitor
# DevTools → ce-data-layer:follow-ups (when local)
```

---

## Foundation School — functional upgrade (on data layer)

**Status: live** — pilot persistence + full operational UI logic (no real Google API / scan app / PostgreSQL).

### Data layer

| Piece | Role |
|-------|------|
| `src/data/repositories/foundationSchoolRepository.ts` | Students + teachers + classes API + normalize |
| Thin re-exports | `foundationStudents/Teachers/ClassesRepository.ts` |
| Seeds | 20+ HQ teachers (Reitor + Coordenador + formats), turmas presencial/online/domicílio/prisional, alunos com delivery modes |
| Entity types | Student, Teacher (`role_type`), ClassGroup, LessonSession, Attendance, OnlineTest, TestSubmission, SoulWinning, FinalExam, AuditLog, GradingSettings |
| `js/foundation-school-data-bridge.js` | `window.CEFoundationSchool` dual-write students/teachers/classes |

### Local keys (repository)

- `ce-data-layer:foundation-students`
- `ce-data-layer:foundation-teachers`
- `ce-data-layer:foundation-classes`

Extended collections (sessions, attendance, online tests, soul winning, final exams, audit) live in the main dashboard `state` / localStorage blob.

### Operational model (UI)

- **Tabs:** Visão Geral · Inscrições · Turmas · Alunos · Aulas & Presenças · Testes Online · Ganhar Almas · Exame Final · Professores · Graduação · Relatórios
- **Delivery modes:** presencial, online, ao domicílio, Ministério Prisional, híbrido
- **Teachers:** role_type (Reitor/Coordenador/Professor/Assistente), 20+ Sede, filters by lesson/format/church/status/prison
- **Online tests 1–7:** Google Forms mock links; max 20 (aulas 1–6) / 10 (aula 7); total 130; Reitor review with override + reason + audit
- **Lesson 4:** soul winning with exact souls count + confirmed_by
- **Final exam:** physical only; score + PDF/image attachment prep (`document_type = foundation_final_exam`)
- **Grading:** tests 40% + final 60%; `getLessonMaxScore(n)`; auto student status
- **Audit log + notifications** for key school events
- **Prison Ministry:** fields/filters prepared; no Prison module redesign

### Integration with migrated domains

- Church selects use `state.churches` hydrated from **churchesRepository**
- Students keep **`first_timer_id`** / **`member_id`**
- Follow-Up / Members / First Timers remain independent and must keep working

### Fallback

Soft-fail → local `state` + blob. Message: *“Não foi possível guardar os dados da Escola de Fundação. Tente novamente.”*

### How to test

```bash
npm run build
npm run dev
# Login → #foundation → professors, turmas, session attendance, simulate online test,
# soul winning, final exam + attachment, refresh with VITE_DATA_SOURCE=local
```

**Not in this phase:** real Google Forms API, Scan App, direct PostgreSQL.

---

## Pilot migration: Cell Ministry

**Status: live (pilot)** — same dual-write / hydrate pattern as Churches → Foundation School.

### Scope

| Collection | Local key | UI state |
|------------|-----------|----------|
| Cell groups | `ce-data-layer:cell-groups` | `state.cellGroups` |
| Cells | `ce-data-layer:cells` | `state.cellRegistry` |
| Cell leaders | `ce-data-layer:cell-leaders` | `state.cellLeadership.leaders` |
| Cell reports | `ce-data-layer:cell-reports` | `state.cellLeadership.cellReports` + submissions |

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/cellMinistryRepository.ts` | Groups + cells + leaders + reports API |
| Thin re-exports | `cellGroups/cells/cellLeaders/cellReportsRepository.ts` |
| Seeds | 42 groups, sample cells/leaders/reports |
| `js/cell-ministry-data-bridge.js` | `window.CECellMinistry` pure-JS fallback |
| `js/dashboard.js` | Dual-write on create/edit; hydrate on login; accordion + forms |

### What works

- List/expand cell groups accordion
- Create/edit group (`cellGroup`) and cell (`cellRegistry`)
- Leaders and cell reports dual-write
- Approve / correct / validate / reject reports
- “Send offering to Finance” = **placeholder only** (`finance_review_status = Pending Finance Review`) — no verified finance receipt
- Cell Group / Cell dependent selects unchanged for other modules

### Authenticated Cell Report Form

Authenticated weekly report form for assigned **cell leaders and assistants**.

**Phase rules (non-negotiable) — §24:**
- Cell leader enters a restricted report portal, not the full staff dashboard
- Entry button stays on the **login** screen only
- Form requires login and assignment authorization by default
- Uses the **existing data layer** (`cellReportsRepository` / `createCellReport` + dual-write)
- **Group and cell** are selectable and **dependent** (cells filter by group + church)
- Report lands in the **existing** tab: Células & Liderança → Relatórios de Células → Submissões Semanais
- Offering does **not** become verified finance income automatically (`Pending Finance Review` only)
- Real Finance = **future phase**
- Backend RLS must mirror the active frontend ownership guard before live writes
- Keep UX **simple and mobile-friendly**

| Item | Detail |
|------|--------|
| Entry | Login screen button **Submeter Relatório de Célula** → hash `#cell-report-submit` (aliases: `#submit-cell-report`, `#cell-report`) |
| Auth | Required by default; demo leader/assistant/reviewer accounts are seeded without real passwords |
| UI | 7-step mobile-first form on navy shell + premium light card |
| Data sources | Churches / groups / cells / leaders from `CEDataLayer` / `CECellMinistry` / existing `state` |
| Write path | `cellReportsRepository.createCellReport` (+ dual-write into `state.cellLeadership.cellReports` + `state.cellReportSubmissions` + localStorage) |
| Local key | `ce-data-layer:cell-reports` (same collection as internal reports) |

#### Payload meta (auto)

| Field | Value |
|-------|--------|
| `status` | `Submitted` or `Pending Review` (duplicate / manual cell / missing offer ref / health flags) |
| `submitted_by_type` | `Authenticated Cell Leader` |
| `submission_source` | `cell_leader_portal` |
| `auth_required` | `true` |
| `needs_review` | `true` when manual cell, duplicate, pastoral/follow-up health, or missing payment ref with offering |
| `possible_duplicate` | same week + group + cell already submitted |
| `finance_review_status` | `Pending Finance Review` if offering; else `Not Applicable` |
| `currency` | `MZN` |

**Critical:** offering never creates a verified finance income record. Finance action is a **placeholder** only.

#### Internal dashboard integration

Reports land in the **existing** module tab (no separate report type):

**Células & Liderança → Relatórios de Células → Submissões Semanais**  
(also **Cell Ministry → Submissões Semanais** / received reports — same `cellReports` list)

Columns include status, source badge (public form), `needs_review`, possible duplicate, and finance review under offering.

#### Internal actions (same list)

- Ver Detalhes / Aprovar / Pedir Correção / Validar / Rejeitar
- Enviar para Finanças — **placeholder** (`finance_review_status` only)
- Criar Acompanhamento — soft flag / placeholder
- Encaminhar para Visita Pastoral — soft flag / placeholder

#### Notifications (mock / data layer)

On submit (non-blocking; TODO console if `createNotification` missing):

1. **Novo relatório de célula submetido** → Cell Ministry Head (Pastora Flávia) + Final Coordinator (Sister Eduarda)
2. If offering → **Relatório de célula com oferta** → Finance Head + same coordinators
3. If needs review / duplicate → extra review alert

#### Frontend-first security (no login)

- Honeypot hidden field `website`
- Strong client validation (identity, meeting type, attendance, health, confirmation, numbers ≥ 0, offering amount when given)
- Simple rate limit via `localStorage` (`ce-public-cell-report-last-submit`, 15s)
- `possible_duplicate` + `needs_review` flags

**Future backend / Supabase (documented only — not implemented):**

- Controlled public insert (edge function / RPC)
- RLS for anonymous insert with validation
- Server-side validation
- Per-cell token / access code
- Unique shareable link per cell

#### Cache buster

`index.html` scripts/CSS for this feature: `?v=20260723-cell-report-submit-v1`

### Not in this phase

- Real Finance auto-posting / verified receipts for cell offerings
- Direct PostgreSQL
- WhatsApp/SMS
- Excel import
- Cell leader admin accounts / authentication
- Real RLS / public insert API

### How to test

```bash
npm run build
npm run test:public-cell-report   # smoke: UI wiring + cellReportsRepository create path
npm run dev
# Manual:
# 1) Login page → Submeter Relatório de Célula → fill 7 steps → submit
# 2) Success screen → Submeter outro relatório / Voltar ao Login
# 3) Staff login → Células & Liderança → Relatórios de Células → Submissões Semanais
#    Expect: status Submitted|Pending Review, Public form badge, finance_review if offering
# 4) Actions: Ver / Aprovar / Pedir Correção / Validar / Rejeitar / Enviar Finanças (placeholder)
# 5) F5 with VITE_DATA_SOURCE=local — report still present
```

---

## Pilot migration: Finance

**Status: live (pilot)** — dual-write / hydrate pattern as Churches → Cell Ministry.

### Scope

| Collection | Local key | UI state |
|------------|-----------|----------|
| Finance records | `ce-data-layer:finance-records` | `state.finance` |
| Public giving submissions | `ce-data-layer:public-giving-submissions` | `state.publicGivingSubmissions` |
| Finance disbursements | `ce-data-layer:finance-disbursements` | `state.financeDisbursements` |

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/financeRepository.ts` | Records + public giving + disbursements API |
| Thin re-exports | `financeRecords/publicGivingSubmissions/financeDisbursementsRepository.ts` |
| Seeds | Realistic dízimos/ofertas/parcerias + pending public + disbursements |
| `js/finance-data-bridge.js` | `window.CEFinance` pure-JS fallback |
| `js/dashboard.js` | Dual-write on create/edit/verify; hydrate on login |

### Rules (non-negotiable)

- **Income vs expense separated** (`transaction_type`)
- Public Giving creates **Verified** `financeRecord`s only after Finance Head **Verificar**
- Manual entry starts as **Pending Verification** / `source = Manual Entry`
- Cell report offerings stay **Pending Finance Review** — never auto-verified income
- `createFinanceRecordFromCellReport` exists as future hook only
- Partnerships: `partnership_arm_id` / `partnership_arm_name` prepared (module not migrated)
- Direct PostgreSQL / real bank / M-Pesa = **future phase**
- Existing RBAC + finance visual unchanged

### How to test Finance

```bash
npm run build
npm run test:finance-data   # smoke repository create/verify/monthly
npm run dev
# 1) Finanças → listar lançamentos
# 2) Adicionar → status Pending Verification
# 3) Verificar → Verified
# 4) Submissão pública → Verificar → financeRecords criados
# 5) Monthly Giving só conta Verified
# 6) Oferta de célula com Pending Finance Review NÃO entra como receita
# 7) F5 com VITE_DATA_SOURCE=local — persistência
# 8) Churches / Members / FT / Follow-Up / Foundation / Cells still OK
```

---

## Partnerships analytics layer

**Status: live** — view/analytics over **verified** finance income; no duplicate ledger.

### Rules

| Rule | Detail |
|------|--------|
| Source of truth | `financeRecords` (`transaction_type=income`, status **Verified**) with partnership arm or `contribution_group=Parcerias` |
| Not included | Pending Verification, Rejected, expense, disbursements, cell `Pending Finance Review` |
| Loveworld SAT | **Partnership arm only** — not a sidebar department |
| Sidebar | Finanças → **Parcerias** → Mídia / … |
| Module file | `js/partnerships-module.js` (`window.CEPartnerships`, `renderPartnerships`) |
| Tabs | Visão Geral · Braços · Parceiros · Contribuições · Destaques · Análise · Relatórios · Exportações |

### Promotion logic

`getPartnershipArmPromotionStatus` marks **Precisa de Promoção** when donors &lt; 3, total &lt; 40% of monthly goal, growth &lt; −20%, no gift &gt; 30 days, or total = 0.

### Integration

- Public giving verified with partnership arm → appears automatically in Parcerias
- Finanças creates/verifies; Parcerias only analyses
- Cache buster: `?v=20260723-partnerships-v1`

### How to test Partnerships

```bash
npm run build
npm run test:partnerships-data
npm run dev
# Finanças → verify partnership gift (e.g. Loveworld SAT)
# Parcerias → arm shows value; Pending does not; expense does not
# needs_promotion / top partners / refresh local
```

---

## Pilot migration: Requisitions & Approvals

**Status: live (pilot)** — dual-write / hydrate; UI workflow remains in `js/requisitions-module.js`.

### Local keys

| Collection | Key |
|------------|-----|
| Requisitions | `ce-data-layer:requisitions` |
| Timeline | `ce-data-layer:requisition-timeline` |

(Reviews/approvals are events on the requisition + timeline, not separate ledgers.)

### Workflow

1. Staff/Department creates → Draft / Submitted  
2. Requisition Officer reviews → Under Review → **Send to Main Pastor** (does **not** approve pastorally)  
3. Main Pastor → Approve / Reject / Return  
4. On **Approve** → `finance_status = Awaiting Release` + `createFinanceDisbursement` (**expense**, never income)  
5. Finance Head releases → Partially Released / Released (may create expense `financeRecord` on full release)  
6. Optional → Sent to Inventory → **Venue Inventory** registers physical item (`request_number` linked)

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/requisitionsRepository.ts` | CRUD + workflow API |
| Thin re-exports | reviews / approvals / workflow aggregators |
| `js/requisitions-data-bridge.js` | Dual-write + wrap `applyWorkflowAction` |
| `js/finance-disbursements-module.js` | Syncs disbursement to `CEFinance` on approve/release |

### Rules

- Resources release is **expense**, never income  
- No verified expense without Finance action  
- Inventory registration is physical goods only (no auto finance record)  
- PostgreSQL direct = future  
- Cache buster: `?v=20260723-requisitions-data-v1`

### How to test Requisitions

```bash
npm run build
npm run test:requisitions-data
npm run test:finance-data   # regression
# Manual: create → submit → review → send pastor → approve → finance release
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Venue & Inventory

**Status: live (pilot)** — dual-write / hydrate; UI remains in `js/dashboard.js` (`renderVenueInventory`).

### Local keys

| Collection | Key |
|------------|-----|
| Inventory items | `ce-data-layer:inventory-items` |
| Movements | `ce-data-layer:inventory-movements` |
| Maintenance | `ce-data-layer:inventory-maintenance` |
| Venue spaces | `ce-data-layer:venue-spaces` |
| Service checklists | `ce-data-layer:service-checklists` |

### Domain rules

- **Inventory** manages physical goods, spaces, maintenance, staff equipment, and service checklists  
- Items may originate from **Requisitions** after finance resource release (`acquisition_source = Requisition`, keep `request_number`)  
- **Finance** remains the source of truth for amounts / disbursements  
- Inventory **never** creates income or expense records  
- PostgreSQL direct = future phase  

### Flow

```
Requisition approved → Finance releases resources
  → if material/equipment/repair → Sent to Inventory (Pending Registration)
  → Venue Manager registers item → Available / Assigned
  → movements, maintenance, disposal
  → reports show inventory state
```

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/venueInventoryRepository.ts` | Aggregator: items, movements, maintenance, spaces, checklists |
| Seeds | `inventoryItemsSeed`, `inventoryMovementsSeed`, `inventoryMaintenanceSeed`, `venueSpacesSeed`, `serviceChecklistsSeed` |
| `js/venue-inventory-data-bridge.js` | Dual-write + pure-JS fallback (`CEVenueInventory`) |
| UI | `renderVenueInventory` + dual-write on form save + hydrate on enter |

### Globals

```js
window.CEVenueInventory = { listInventoryItems, createInventoryItem, … }
window.CEDataLayer.venueInventory / inventoryItems / inventoryMovements /
  inventoryMaintenance / venueSpaces / serviceChecklists
```

Cache buster: `?v=20260723-venue-inventory-data-v1`

### How to test Venue Inventory

```bash
npm run build
npm run test:venue-inventory-data
npm run test:requisitions-data   # regression
npm run test:finance-data        # regression
# Manual: Espaços & Inventário → create item → assign → maintenance → checklist
# Register from requisition on Novas Aquisições
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Staff & Human Resources

**Status: live (pilot)** — dual-write / hydrate; UI helpers remain in `js/staff-hr-module.js` (RBAC, birthdays, masking).

### Local keys

| Collection | Key |
|------------|-----|
| Staff | `ce-data-layer:staff` |
| Departments | `ce-data-layer:staff-departments` |
| Roles | `ce-data-layer:staff-roles` |
| Salaries | `ce-data-layer:staff-salaries` |
| Performance | `ce-data-layer:staff-performance` |
| Documents | `ce-data-layer:staff-documents` |
| Attendance | `ce-data-layer:staff-attendance` |

### Domain rules

- **Staff & RH** manages people, departments, roles, performance, documents, attendance  
- **Salaries and documents are sensitive** — UI must hide amounts/bank/ID from unauthorized roles (`canViewSalary`)  
- **Assigned equipment** comes from **Venue & Inventory** (not duplicated as finance)  
- Requisitions can be viewed per staff when `CERequisitions` is available  
- Staff & RH **does not** create finance salary expense automatically in this phase  
- Staff roles prepare future permission templates; they do not replace current login/RBAC  
- PostgreSQL direct = future  

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/staffHrRepository.ts` | Aggregator CRUD + birthday/salary/performance queries |
| Seeds | staff, departments, roles, salaries, performance, documents, attendance |
| `js/staff-hr-data-bridge.js` | Dual-write + pure-JS fallback (`CEStaffHR`) |
| `js/staff-hr-module.js` | UI helpers: mask salary, birthdays, scope filter |
| Dashboard | dual-write on staff/performance save + hydrate |

### Globals

```js
window.CEStaffHR = { listStaff, createStaff, listStaffSalaries, … }
window.CEStaffHr  // legacy UI helpers + data methods
window.CEDataLayer.staffHR / staff / staffSalaries / …
```

Cache buster: `?v=20260723-staff-hr-data-v1`

### How to test Staff & HR

```bash
npm run build
npm run test:staff-hr-data
npm run test:venue-inventory-data   # regression
npm run test:requisitions-data
npm run test:finance-data
# Manual: Staff & RH → create staff → performance → birthday
# Login as non-HR → salary masked
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Users, Roles & Access Control

**Status: live (pilot)** — dual-write / hydrate; live RBAC remains in `js/access-control.js` (`ROLE_TEMPLATES`, `resolveModuleAccess`).

### Local keys

| Collection | Key |
|------------|-----|
| Users | `ce-data-layer:users` |
| Roles | `ce-data-layer:roles` |
| Permissions | `ce-data-layer:permissions` |
| Permission templates | `ce-data-layer:permission-templates` |
| Audit logs | `ce-data-layer:audit-logs` |

### Domain rules

- **No real auth yet** — demo login unchanged; **no real passwords** in localStorage  
- Live RBAC continues via `CEAccessControl.resolveModuleAccess` / `ROLE_TEMPLATES`  
- Data layer stores users, roles, explicit permissions, templates, audit  
- Bridge adds `canUser`, dual-write, audit helpers **without replacing** templates  
- Sensitive modules: finance, staffHr, requisitions, usersRoles, accessControl, auditLogs  
- Access denied routes write `access_denied` audit log  
- Staff link optional via `staff_id`  
- PostgreSQL / Supabase Auth = future  

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/accessControlRepository.ts` | Aggregator |
| Seeds | users, roles, permissions, templates, audit |
| `js/access-control.js` | Live RBAC templates (unchanged core) |
| `js/access-control-data-bridge.js` | Data layer merge + canUser + dual-write |
| Dashboard | hydrate users/audit; saveState audit dual-write; access_denied log |

Cache buster: `?v=20260723-access-control-data-v1`

### How to test Access Control

```bash
npm run build
npm run test:access-control-data
npm run test:staff-hr-data
npm run test:finance-data
# Super Admin sees all; Staff Member blocked on finance
# Direct #finance as staff → Access Restricted + audit access_denied
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Media Department

**Status: live (pilot)** — dual-write / hydrate; UI remains in `js/dashboard.js` (`renderMedia`, `state.media`).

See also **[MEDIA_MODULE_PLAN.md](MEDIA_MODULE_PLAN.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| Media team | `ce-data-layer:media-team` |
| Roles | `ce-data-layer:media-roles` |
| Services / programs | `ce-data-layer:media-services` |
| Schedules | `ce-data-layer:media-schedules` |
| Channels | `ce-data-layer:media-channels` |
| Performance | `ce-data-layer:media-performance` |
| Awards | `ce-data-layer:media-awards` |

### Domain rules

- **Mídia** usa data layer; equipa técnica pode ligar a **Staff & RH** (`staff_id`)  
- **Equipamentos** vêm de **Venue & Inventory** (categoria Media) — soft link, sem duplicar inventário  
- **Live TV** fica embed/link externo; **sem** livestream próprio no VPS nesta fase  
- **Stream keys reais** **não** são guardadas no frontend / localStorage (apenas `stream_key_status`)  
- **Performance** calcula `overall_score` automaticamente  
- **Prémios** são internos  
- **RBAC** central protege o módulo; scopes Media Director / Supervisor / Team Member  
- PostgreSQL direct = fase futura  

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/mediaRepository.ts` | Aggregator CRUD + check-in/out + awards candidates + overview |
| Seeds | team, roles, services, schedules, channels, performance, awards |
| `js/media-data-bridge.js` | Dual-write + pure-JS fallback (`CEMedia`) |
| Dashboard | dual-write on media form save + hydrate on enter |

### Globals

```js
window.CEMedia = { listMediaTeam, createMediaTeamMember, … markCheckIn, getMediaOverviewStats, getInfo }
window.CEDataLayer.media / mediaTeam / mediaRoles / mediaServices /
  mediaSchedules / mediaChannels / mediaPerformance / mediaAwards
```

Cache buster: `?v=20260723-media-data-v1`

### How to test Media

```bash
npm run build
npm run test:media-data
npm run test:access-control-data   # regression
npm run test:staff-hr-data
npm run test:venue-inventory-data
# Manual: Mídia → equipa → escala → check-in → performance → canais (sem stream key)
# Media Team Member vê só o próprio âmbito (quando RBAC aplica)
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Counseling

**Status: live (pilot)** — dual-write / hydrate; UI remains in `js/dashboard.js` (`renderCounseling`, `state.counseling`).

See also **[COUNSELING_MODULE_PLAN.md](COUNSELING_MODULE_PLAN.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| Requests | `ce-data-layer:counseling-requests` |
| Cases | `ce-data-layer:counseling-cases` |
| Appointments | `ce-data-layer:counseling-appointments` |
| Counselors | `ce-data-layer:counselors` |
| Feedback | `ce-data-layer:counseling-feedback` |
| Referrals | `ce-data-layer:counseling-referrals` |

### Domain rules

- **Counseling** usa data layer; pedidos → casos → sessões → feedback → referrals  
- **Dados confidenciais** protegidos por RBAC (notas confidenciais só roles permitidas na UI)  
- **Audit log** soft-regista acessos/acções sensíveis (view case, close, referral, confidential report)  
- Casos ligam a Members / First Timers; Follow-Up via bridge se `CEFollowUps` existir  
- Conselheiros podem ter `staff_id`  
- **Relatórios agregados por padrão** — sem `confidential_notes` no export  
- PostgreSQL direct = fase futura  

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/counselingRepository.ts` | Aggregator |
| Seeds | requests, cases, appointments, counselors, feedback, referrals |
| `js/counseling-data-bridge.js` | Dual-write + pure-JS fallback (`CECounseling`) |
| Dashboard | dual-write on counseling form save + hydrate |

### Globals

```js
window.CECounseling = { listCounselingRequests, createCounselingCase, … getInfo }
window.CEDataLayer.counseling / counselingRequests / counselingCases / …
```

Cache buster: `?v=20260723-counseling-data-v1`

### How to test Counseling

```bash
npm run build
npm run test:counseling-data
npm run test:access-control-data
npm run test:staff-hr-data
npm run test:media-data
# Manual: Aconselhamento → pedido → caso → agendar → feedback → referral
# Staff Member bloqueado; VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Sacraments

**Status: live (pilot)** — dual-write / hydrate; UI remains in `js/dashboard.js` (`renderSacraments`, `state.sacraments`).

See also **[SACRAMENTS_MODULE_PLAN.md](SACRAMENTS_MODULE_PLAN.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| Baptisms | `ce-data-layer:baptisms` |
| Marriages | `ce-data-layer:marriages` |
| Baby dedications | `ce-data-layer:baby-dedications` |
| Certificates | `ce-data-layer:sacrament-certificates` |
| Documents | `ce-data-layer:sacrament-documents` |
| Appointments | `ce-data-layer:sacrament-appointments` |

### Domain rules

- **Sacramentos** usa data layer; baptismos, casamentos e dedicações ficam **separados**  
- **Certificados pagos** **não** criam `financeRecord` nesta fase (`payment_status` interno)  
- Documentos sensíveis respeitam RBAC; relatórios agregados omitem `file_url`  
- Integração preparada com Members / First Timers / Counseling (`counseling_case_id`)  
- Audit soft em create/complete, issue/cancel certificate, verify/reject document  
- PostgreSQL direct = fase futura  

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/sacramentsRepository.ts` | Aggregator |
| Seeds | baptisms, marriages, babies, certificates, documents, appointments |
| `js/sacraments-data-bridge.js` | Dual-write + pure-JS fallback (`CESacraments`) |
| Dashboard | dual-write baptism/marriage/baby + hydrate |

Cache buster: `?v=20260723-sacraments-data-v1`

### How to test Sacraments

```bash
npm run build
npm run test:sacraments-data
npm run test:counseling-data
npm run test:access-control-data
npm run test:staff-hr-data
# Manual: Sacramentos → baptismo → casamento → dedicação → certificado (sem finance)
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: F.E.V.O

**Status: live (pilot)** — dual-write / hydrate; UI remains in `js/dashboard.js` (`renderFevo`, `state.fevo`).

See also **[FEVO_MODULE_PLAN.md](FEVO_MODULE_PLAN.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| Weekly configs | `ce-data-layer:fevo-weekly-configs` |
| Teams | `ce-data-layer:fevo-teams` |
| Activities | `ce-data-layer:fevo-activities` |
| Reports | `ce-data-layer:fevo-reports` |
| Missing reports | `ce-data-layer:fevo-missing-reports` |
| Follow-Up records | `ce-data-layer:fevo-follow-up-records` |
| Evangelism records | `ce-data-layer:fevo-evangelism-records` |
| Visitation records | `ce-data-layer:fevo-visitation-records` |
| Prayer records | `ce-data-layer:fevo-prayer-records` |

### Domain rules

- **F.E.V.O** = Follow-Up, Evangelização, Visitação, Oração  
- Configuração semanal + equipas A/B/C/D + relatórios + grupos sem relatório  
- Registos tipados (follow-up / evangelism / visitation / prayer) em colecções próprias, ligados por `report_id`  
- Soft-link a **Follow-Up** ao criar registo com `referred_to_follow_up_department` (se bridge existir)  
- Analytics: overview, weekly report, team performance, missing stats, evangelism/prayer stats  
- Não duplica Members / Cells — só referências  
- Audit soft em activate/close, submit/validate/reject, resolve missing  
- PostgreSQL direct = fase futura  

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/fevoRepository.ts` | Aggregator |
| Seeds | configs, teams, activities, reports, missing |
| `js/fevo-data-bridge.js` | Dual-write + pure-JS fallback (`CEFevo`) |
| Dashboard | dual-write fevoConfig/Report/NoReport + hydrate |

Cache buster: `?v=20260723-fevo-data-v1`

### How to test F.E.V.O

```bash
npm run build
npm run test:fevo-data
npm run test:sacraments-data
npm run test:counseling-data
npm run test:access-control-data
# Manual: F.E.V.O → config semanal → relatório → grupos sem relatório
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Prison Ministry

**Status: live (pilot)** — dual-write / hydrate; UI remains in `js/dashboard.js` (`renderPrisonMinistry`, `state.prisonMinistry`).

See also **[PRISON_MINISTRY_MODULE_PLAN.md](PRISON_MINISTRY_MODULE_PLAN.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| Locations | `ce-data-layer:prison-locations` |
| Representatives | `ce-data-layer:prison-representatives` |
| Services | `ce-data-layer:prison-services` |
| Participants | `ce-data-layer:prison-participants` |
| Foundation students | `ce-data-layer:prison-foundation-students` |
| Weekly agendas | `ce-data-layer:prison-weekly-agendas` |
| Follow-ups | `ce-data-layer:prison-follow-ups` |
| Reports | `ce-data-layer:prison-reports` |
| Materials requests | `ce-data-layer:prison-materials-requests` |

### Domain rules

- **Prison Ministry** uses the data layer (mock / local / api / supabase placeholders).
- Internos/participants: **minimal** ministry fields only — **no criminal data**.
- Foundation School in prisons is prepared (`prison_foundation_students`); no auto-enroll into main Foundation School.
- Ministry Materials integration prepared via `prison_materials_requests` (next module).
- Reports aggregated by default; sensitive detail gated by RBAC.
- Soft audit when Access Control exists.
- Does not break Foundation School, Follow-Up, F.E.V.O, or Access Control.
- PostgreSQL direct is a future phase (not browser → Postgres).

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/prisonMinistryRepository.ts` | Aggregator |
| Seeds | locations, reps, services, participants, foundation, agendas, follow-ups, reports, materials |
| `js/prison-ministry-data-bridge.js` | Dual-write + pure-JS fallback (`CEPrisonMinistry`) |
| Dashboard | dual-write prisonLocation/Service/Foundation/Agenda/Report + hydrate |

Cache buster: `?v=20260723-prison-ministry-data-v1`

### How to test Prison Ministry

```bash
npm run build
npm run test:prison-ministry-data
npm run test:fevo-data
npm run test:access-control-data
# Manual: Ministério Prisional → prisão → agenda → serviço → relatório → fundação
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Ministry Materials

**Status: live (pilot)** — dual-write / hydrate; UI remains in `js/dashboard.js` (`renderMinistryMaterials`, `state.ministryMaterials`).

See also **[MINISTRY_MATERIALS_MODULE_PLAN.md](MINISTRY_MATERIALS_MODULE_PLAN.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| Catalog | `ce-data-layer:ministry-materials-catalog` |
| Stock | `ce-data-layer:ministry-materials-stock` |
| Stock movements | `ce-data-layer:ministry-materials-stock-movements` |
| Sales | `ce-data-layer:ministry-materials-sales` |
| Distributions | `ce-data-layer:ministry-materials-distributions` |
| Requests | `ce-data-layer:ministry-materials-requests` |
| Funds | `ce-data-layer:ministry-materials-funds` |
| Reports | `ce-data-layer:ministry-materials-reports` |

### Domain rules

- Ministry Materials uses the data layer (mock / local / api / supabase placeholders).
- Stock, sales, distributions, requests and **internal funds** are own collections.
- **Sales / funds do not create `financeRecord` automatically** (`finance_record_id` stays null).
- Prison Ministry requests can be consumed with `source_id` preserved.
- Stock is separate from Venue & Inventory (optional future `storage_space_id`).
- Soft audit when Access Control exists.
- Does not break Prison Ministry, Finance, Venue & Inventory, or Access Control.
- PostgreSQL direct is a future phase.

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/ministryMaterialsRepository.ts` | Aggregator |
| Seeds | catalog, stock, sales, distributions, requests, funds, reports |
| `js/ministry-materials-data-bridge.js` | Dual-write + pure-JS fallback (`CEMinistryMaterials`) |
| Dashboard | dual-write materialCatalogue/Sale/Distribution/Stock/Fund + hydrate |

Cache buster: `?v=20260723-ministry-materials-data-v1`

### How to test Ministry Materials

```bash
npm run build
npm run test:ministry-materials-data
npm run test:prison-ministry-data
npm run test:finance-data
npm run test:access-control-data
# Manual: Materiais → catálogo → venda → fundo interno (sem finance) → distribuição → pedido prisional
# VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Programs & Events

**Status: live (pilot)** — dual-write / hydrate; UI list remains `renderSimple("programs")` + extended `state.programEvents`.

See also **[PROGRAMS_MODULE_PLAN.md](PROGRAMS_MODULE_PLAN.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| Programs | `ce-data-layer:programs` |
| Sessions | `ce-data-layer:program-sessions` |
| Teams | `ce-data-layer:program-teams` |
| Participants | `ce-data-layer:program-participants` |
| Registrations | `ce-data-layer:program-registrations` |
| Resources | `ce-data-layer:program-resources` |
| Budgets | `ce-data-layer:program-budgets` |
| Checklists | `ce-data-layer:program-checklists` |
| Reports | `ce-data-layer:program-reports` |

### Domain rules

- Programas uses the data layer as a **coordinator** (sessions, teams, registrations, resources, budgets, checklists, reports).
- Soft integrations prepared for Media, Requisitions, Ministry Materials, Venue, Finance.
- **No automatic `financeRecord`.**
- Budget is not verified expense.
- Does not break Media, Requisitions, Ministry Materials, Venue, Finance, or Access Control.
- PostgreSQL direct is a future phase.

### Code

| Piece | Role |
|-------|------|
| `src/data/repositories/programsEventsRepository.ts` | Aggregator |
| Seeds | programs + 8 related collections |
| `js/programs-data-bridge.js` | Dual-write + fallback (`CEPrograms`) |
| Dashboard | dual-write programs + hydrate list + `programEvents` |

Cache buster: `?v=20260723-programs-data-v1`

### How to test Programs

```bash
npm run build
npm run test:programs-data
npm run test:ministry-materials-data
npm run test:media-data
npm run test:requisitions-data
npm run test:access-control-data
# Manual: Programas → criar → listar → VITE_DATA_SOURCE=local + F5
```

---

## Pilot migration: Settings + Notification Center

**Status: live (pilot)** — settings system + in-app notifications on data layer.

See **[SETTINGS_MODULE_PLAN.md](SETTINGS_MODULE_PLAN.md)**, **[NOTIFICATION_CENTER_PLAN.md](NOTIFICATION_CENTER_PLAN.md)**, **[MILESTONES.md](MILESTONES.md)**.

### Local keys

| Collection | Key |
|------------|-----|
| System settings | `ce-data-layer:system-settings` |
| Global categories | `ce-data-layer:global-categories` |
| Status definitions | `ce-data-layer:status-definitions` |
| Languages | `ce-data-layer:language-settings` |
| Notification settings | `ce-data-layer:notification-settings` |
| UI preferences | `ce-data-layer:ui-preferences` |
| Notifications | `ce-data-layer:notifications` |
| Templates | `ce-data-layer:notification-templates` |

### Domain rules

- Settings + Notifications use data layer (mock/local).
- No real push notifications.
- No browser → PostgreSQL.
- `CENotifications.notify` uses templates with safe fallback.
- `recordAuditLog` central soft helper.
- Public site flags prepared in system settings.
- Does not break Access Control, Finance, Programs, Materials, Prison, etc.

Cache buster: `?v=20260723-settings-notifications-v1`

### How to test

```bash
npm run build
npm run test:settings-notifications-data
npm run test:data-layer-all
```

---

## Backend Phase 1 — Foundation

**Status: prepared (no domain auto-migration)**

This phase adds backend/API/Supabase **foundation only**. The app continues on:

```env
VITE_DATA_SOURCE=mock
# or
VITE_DATA_SOURCE=local
```

### What was added

| Piece | Role |
|-------|------|
| `database/schema.sql` | Core + pilot tables (uuid, audit columns, triggers) |
| `database/seed.sql` | Roles, HQ church, default settings (pt / MZN / Maputo) |
| `database/rls.sql` | RLS principles + stubs (not forced) |
| `database/storage.sql` | Bucket plan notes |
| `src/data/adapters/supabase/*` | Public client, config, types, generic CRUD helpers |
| `src/data/adapters/api/*` | Fetch wrapper, config, generic REST helpers |
| `supabaseProvider` / `apiProvider` | Placeholders + `getInfo()` + generic methods |
| `docs/backend/*` | Architecture, Auth, RLS, Storage, Migration roadmap |
| Feature flags | `VITE_ENABLE_SUPABASE`, `REAL_AUTH`, `STORAGE`, `RLS` (default false) |

### What was **not** done

- No module switched off mock/local automatically  
- No service role in frontend  
- No browser → PostgreSQL  
- No full real Auth across modules  
- No production deploy  

### Provider control

`VITE_DATA_SOURCE` still selects the active provider.  
`supabase` / `api` remain stubs for domain collections; foundation helpers exist for future pilots.

### How to test foundation

```bash
npm run build
npm run test:backend-foundation
npm run db:schema:check
npm run test:data-layer-all
```

See **[docs/backend/BACKEND_ARCHITECTURE_PLAN.md](docs/backend/BACKEND_ARCHITECTURE_PLAN.md)** and **[docs/backend/MIGRATION_ROADMAP.md](docs/backend/MIGRATION_ROADMAP.md)**.

---

## Backend Phase 2 — Auth + Users/Roles pilot

**Status: optional pilot (demo login remains default)**

### Flags

| Flag | Default | Effect |
|------|---------|--------|
| `VITE_ENABLE_REAL_AUTH` | `false` | Demo login |
| `VITE_ENABLE_SUPABASE` | `false` | Must be true with real auth |
| `VITE_SUPABASE_URL` / `ANON_KEY` | empty | Required for real auth |

### What was added

| Piece | Role |
|-------|------|
| `supabaseAuthClient.ts` | signIn / signOut / session / reset (anon only) |
| `authRepository.ts` | loginDemo, loginWithSupabase, link resolve, audit |
| User link methods | `getUserByAuthUserId`, `linkAuthUserToUser`, … |
| Login UI | Demo badge, errors, forgot password when real auth |
| SQL | indexes + RLS helpers + migration `0002_auth_users_roles_pilot.sql` |
| Docs | `docs/backend/SUPABASE_AUTH_PILOT_PLAN.md` |

### What was **not** done

- Churches / Members / Finance not migrated  
- Real auth **not** required for GitHub Pages  
- Service role never in frontend  
- Strict RLS policies not forced on  

### How to test auth foundation

```bash
npm run build
npm run test:auth-foundation
npm run test:backend-foundation
npm run test:data-layer-all
```

---

## Backend Phase 3 — Churches + Members Supabase pilot

**Status: optional pilot (`VITE_DATA_SOURCE=supabase` only)**

### Routing

| Source | Churches / Members |
|--------|--------------------|
| `mock` / `local` | Existing in-memory / localStorage (unchanged) |
| `supabase` + flags | `churchesSupabaseAdapter` / `membersSupabaseAdapter` |
| `api` | Placeholder API adapters (`NOT_CONFIGURED` if no base URL) |

### Files

- `src/data/adapters/supabase/churchesSupabaseAdapter.ts`
- `src/data/adapters/supabase/membersSupabaseAdapter.ts`
- `supabase/migrations/0003_churches_members_pilot.sql`
- `supabase/seeds/churches_members_seed.sql`
- Docs: `docs/backend/CHURCHES_MEMBERS_SUPABASE_PILOT.md`

### Not migrated

Finance, First Timers, Foundation, Staff, etc. remain mock/local.

### How to test

```bash
npm run build
npm run test:churches-members-supabase
npm run test:data-layer-all
```

---

## Backend Phase 4 — First Timers + Follow-Up Supabase pilot

**Status: optional (`VITE_DATA_SOURCE=supabase` only)**

### Routing

| Source | First Timers / Follow-Up |
|--------|--------------------------|
| `mock` / `local` | Existing seed / localStorage |
| `supabase` + flags | `firstTimersSupabaseAdapter` / `followUpsSupabaseAdapter` |
| `api` | Placeholder adapters |

### Tables

- `public.first_timers`
- `public.follow_ups`
- `public.follow_up_timeline_events`

### Rules

- No automatic First Timer → Member conversion  
- Timeline events on create/status change  
- Soft sync of `first_timers.follow_up_status` when linked  

### How to test

```bash
npm run build
npm run test:first-timers-followups-supabase
npm run test:churches-members-supabase
npm run test:data-layer-all
```

See **[docs/backend/FIRST_TIMERS_FOLLOWUPS_SUPABASE_PILOT.md](docs/backend/FIRST_TIMERS_FOLLOWUPS_SUPABASE_PILOT.md)**.

---

## Backend Phase 5 — Finance + Public Giving + Storage pilot

**Status: optional (`VITE_DATA_SOURCE=supabase`)**

### Domain

- `finance_records` (income/expense)
- `public_giving_submissions` (verify → income only after explicit action)
- `finance_disbursements` (expense release)
- `documents` + private `finance-proofs` storage metadata

### Rules

- Public Giving does **not** create revenue until verification  
- Re-verify is **idempotent** (no duplicate finance records)  
- Pending/Rejected do not enter Partnerships / monthly verified giving  
- Expense never enters Partnerships  
- Storage private; `VITE_ENABLE_STORAGE=true` required for real uploads  

### How to test

```bash
npm run build
npm run test:finance-public-giving-supabase
npm run test:finance-data
npm run test:partnerships-data
npm run test:data-layer-all
```

See **[docs/backend/FINANCE_PUBLIC_GIVING_STORAGE_SUPABASE_PILOT.md](docs/backend/FINANCE_PUBLIC_GIVING_STORAGE_SUPABASE_PILOT.md)**.

## Backend Phase 6 — Requisitions + Venue/Inventory Supabase/API pilot

**Status: optional pilot** — active only with `VITE_DATA_SOURCE=supabase` + `VITE_ENABLE_SUPABASE=true`.

### Domain

- `requisitions`
- `requisition_timeline_events`
- `inventory_items`
- `inventory_movements`
- `inventory_maintenance_records`
- `venue_spaces`
- `service_checklists`

### Files

| Area | Path |
|------|------|
| Supabase migration | `supabase/migrations/0006_requisitions_inventory_pilot.sql` |
| Optional seed | `supabase/seeds/requisitions_inventory_seed.sql` |
| Supabase adapters | `src/data/adapters/supabase/requisitionsSupabaseAdapter.ts`, `src/data/adapters/supabase/venueInventorySupabaseAdapter.ts` |
| API adapters | `src/data/adapters/api/requisitionsApiAdapter.ts`, `src/data/adapters/api/venueInventoryApiAdapter.ts` |
| Docs | `docs/backend/REQUISITIONS_INVENTORY_SUPABASE_PILOT.md` |

### Rules

- Browser never connects directly to PostgreSQL.
- Frontend uses anon Supabase key only; service role remains backend-only.
- Requisition approval can prepare `finance_disbursements`.
- Requisition approval does **not** create a `finance_record` expense.
- Inventory acquisition cost is asset metadata only.
- Inventory does **not** create finance records automatically.
- Expense is recorded only through Finance disbursement release.

### How to test

```bash
npm run build
npm run test:requisitions-inventory-supabase
npm run test:requisitions-data
npm run test:venue-inventory-data
npm run test:finance-public-giving-supabase
npm run test:data-layer-all
```

See **[docs/backend/REQUISITIONS_INVENTORY_SUPABASE_PILOT.md](docs/backend/REQUISITIONS_INVENTORY_SUPABASE_PILOT.md)**.

---

## Backend Phase 7 - Staff & RH + Documents Supabase/API pilot

**Status: optional pilot** - active only with `VITE_DATA_SOURCE=supabase` + `VITE_ENABLE_SUPABASE=true`.

### Domain

- `staff_departments`
- `staff_roles`
- `staff_members`
- `staff_salaries`
- `staff_performance_reviews`
- `staff_documents`
- `staff_attendance`

### Rules

- Staff salaries are sensitive HR metadata and do not create finance records.
- Staff documents are sensitive metadata; private `staff-documents` storage is reserved for later.
- Staff records can link to Users/Roles through `user_id`, `auth_user_id`, `access_role_id`, and `can_access_dashboard`.
- Mock/local remains default until Supabase/API is explicitly enabled.

### How to test

```bash
npm run build
npm run test:staff-hr-supabase
npm run test:staff-hr-data
npm run test:access-control-data
npm run test:venue-inventory-data
npm run test:data-layer-all
```

See **[docs/backend/STAFF_HR_DOCUMENTS_SUPABASE_PILOT.md](docs/backend/STAFF_HR_DOCUMENTS_SUPABASE_PILOT.md)**.

---

## Backend Phase 8 - Foundation School Supabase/API pilot

**Status: optional pilot** - enabled only by `VITE_DATA_SOURCE=supabase`, `VITE_ENABLE_SUPABASE=true`, and valid public Supabase URL/anon key.

The existing `foundationSchoolRepository` API and mock/local seeds remain intact. In Supabase mode its students, teachers, classes and final-exam collections use the Phase 8 adapter; advanced enrollment, progress, attendance, tests, Lesson 4 practical, explicit graduation and reporting operations live in `foundationSchoolSupabaseAdapter.ts`.

Database tables use the `foundation_school_*` prefix and are installed by `0008_foundation_school_pilot.sql`. The optional SQL seed is never injected automatically into a remote project.

Safety rules:

- First Timers and Members are linked only by explicit enrollment actions; Foundation School never creates a Member automatically.
- Staff records can be linked to teachers but are not created or changed automatically.
- Seven completed lessons move a student toward the final exam; graduation remains explicit.
- External forms and scan/certificate documents remain metadata only.
- Final grade is test average 40% + final exam percentage 60%, with pass mark 50.
- RLS intent is documented but production policies and private signed uploads remain future work.

See **[docs/backend/FOUNDATION_SCHOOL_SUPABASE_PILOT.md](docs/backend/FOUNDATION_SCHOOL_SUPABASE_PILOT.md)**.

---

## Backend Phase 9 - Programs + Media Supabase/API pilot

**Status: optional pilot** — active only with the complete Supabase feature flags and public environment configuration.

Programs routes all nine existing provider collections to `programsSupabaseAdapter`; Media routes team, roles, services, schedules, channels, performance and awards to `mediaSupabaseAdapter`. The existing repositories, aliases and mock/local providers remain unchanged.

Safety boundaries:

- Program budgets are planning only and never create expenses or Finance records.
- Requisition, Finance Disbursement, inventory and Staff links are explicit/soft links.
- A Program requiring Media does not automatically create a Media Service.
- Media Channels accept public metadata only and actively reject credential-shaped fields.
- Media does not manage heavy livestream workloads or create Finance records.
- Remote seeds are optional and never injected automatically.

See **[docs/backend/PROGRAMS_MEDIA_SUPABASE_PILOT.md](docs/backend/PROGRAMS_MEDIA_SUPABASE_PILOT.md)**.

---

## Backend Phase 10 - Counseling + Sacraments Supabase/API pilot

**Status: optional pilot** — enabled only by the complete Supabase flags and public URL/anon-key configuration.

Six Counseling and six Sacraments collections now route through dedicated Supabase adapters while the existing repository and browser APIs remain intact. API adapters remain controlled placeholders.

- Normal Counseling paths mask confidential fields; confidential access requires permission and soft audit.
- Feedback never creates a Follow-Up automatically.
- Marriage/Counseling links are explicit and non-creating.
- Sacrament completion never creates or issues a certificate.
- Payment status never creates a Finance record.
- Sacrament documents default sensitive and require private storage metadata.
- F.E.V.O, Prison Ministry and Ministry Materials remain local/mock.

See **[docs/backend/COUNSELING_SACRAMENTS_SUPABASE_PILOT.md](docs/backend/COUNSELING_SACRAMENTS_SUPABASE_PILOT.md)**.

---

## Backend Phase 11 - F.E.V.O + Prison Ministry + Ministry Materials pilot

**Status: optional pilot** — active only with complete Supabase flags and public URL/anon configuration.

- F.E.V.O routes configs, activities, reports, typed records, and missing reports without automatic First Timers/Follow-Ups.
- Prison Ministry stores operational locations, aggregate services/reports, separated prison classes/students, and agenda items; criminal/judicial data is prohibited.
- Ministry Materials uses separate catalog/stock, explicit stock actions, internal sales/funds, requests, distributions, and reports without Finance/Requisition/Inventory automation.
- Existing bridges and mock/local APIs remain intact.

See **[docs/backend/FEVO_PRISON_MATERIALS_SUPABASE_PILOT.md](docs/backend/FEVO_PRISON_MATERIALS_SUPABASE_PILOT.md)**.

## Phase 12 — transversal Supabase/API pilot

- Reports: read-only definitions, saved views, sanitized snapshots and export-job metadata.
- Notifications: in-app only; external delivery channels remain disabled.
- Audit/System: sanitized audit logs, sensitive-access references, system events and health checks.
- Existing mock/local providers and public bridges remain compatible.

See **[docs/backend/REPORTS_NOTIFICATIONS_AUDIT_SUPABASE_PILOT.md](docs/backend/REPORTS_NOTIFICATIONS_AUDIT_SUPABASE_PILOT.md)**.

## Phase 13 — production readiness

No operational repository is added or rerouted. Readiness scripts validate the four provider modes, migration/seed inventory and browser configuration safety. Real Supabase application remains a manual staging-first operation documented in `SUPABASE_REAL_SETUP_GUIDE.md` and `MIGRATION_EXECUTION_PLAN.md`.

## Phase 14 — staging dry-run data-layer validation

- Adds no operational repositories or domain behavior.
- Keeps `local` and `mock` providers as verified fallbacks.
- Uses the existing anon Supabase client only when an intentional staging env is supplied.
- Live connection and minimum-table checks skip safely by default and become mandatory only with `REQUIRE_SUPABASE_LIVE=true`.
- SQL, seeds, buckets and RLS activation remain human-confirmed actions.
# Authenticated Cell Report Security Update

The former anonymous-first Cell Report Form is now authenticated by default. `VITE_ENABLE_PUBLIC_CELL_REPORT=false`; the legacy form is demo/dev-only. Submissions use `submission_source=cell_leader_portal`, authenticated actor metadata, and an assignment-based `authorized_cell_id`. Repository bridges remain compatible and offerings continue as `Pending Finance Review` without automatic finance posting.

# Pastor's Agenda / Gabinete Pastoral

New module key `pastorAgenda` on the progressive data layer. It manages the Group Pastor's agenda with an explicit approval workflow (Pending → Approved / Reschedule Proposed / Rejected), recurring series with per-occurrence exceptions, and a history trail. The agenda manager can postpone, cancel or move items sooner after approval; the Pastor is notified in-app.

- Collections: `pastor_agenda_items`, `pastor_agenda_participants`, `pastor_agenda_exceptions`, `pastor_agenda_history`.
- Soft links only to Members, Cells, Cell Groups, Churches and Programs. No records are created in those modules, and no finance records are ever created.
- Anonymous access is revoked; RLS uses `has_module_permission('pastorAgenda', ...)`, `current_user_church_id()` and privileged-role checks.
- Migration: `supabase/migrations/0082_pastor_agenda.sql` (manual, staging-first).
- See `PASTOR_AGENDA_MODULE_PLAN.md` and `npm run test:pastor-agenda-data`.
