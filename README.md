# Christ Embassy Mozambique Dashboard

## Cell Leader Portal

Líderes e Assistentes autenticados entram no painel independente `#cellPortal`, limitado às células atribuídas. O portal agrega membros, progresso espiritual, relatórios, actividades, ganhar almas, programas, alertas e indicadores financeiros seguros, sem notas confidenciais, comprovativos, valores detalhados ou criação de `financeRecord`. Ver `docs/backend/CELL_LEADER_PORTAL.md` e executar `npm run test:cell-leader-portal`.

First dashboard prototype for the church team portal.

**HQ legacy members readiness:** Members now have additive master-data support and a read-only multi-sheet HQ importer. `npm run dry-run:hq-members-import` inspects `DATA BASE NOVEMBER.xlsx` without changing the original or writing to Supabase. See [HQ legacy import guidance](docs/backend/HQ_LEGACY_MEMBERS_IMPORT.md).

**Pastoral Supabase access:** the Reitor and Responsável de Acompanhamento have focused workspaces, but their live data access must be assigned server-side. Apply `supabase/migrations/0014_pastoral_care_access.sql` manually and follow [docs/backend/PASTORAL_SUPABASE_ACCESS_SETUP.md](docs/backend/PASTORAL_SUPABASE_ACCESS_SETUP.md). No service-role key is used in the frontend.

Pastoral Care First Timers now uses an explicit intake → Rector review → Follow-Up handoff workflow. The intake records only visitor data and interests; it never auto-creates a member, cell assignment, Foundation School enrolment or Follow-Up case. Run `npm run test:first-timers-intake-workflow` for its safety/wiring check.

**Live demo:** https://salesio.github.io/ce-operations-portal/

Login with the demo credentials on the page (`admin@ce-mozambique.org` / `demo`).

### Local development (npm)

```bash
npm install
npm run dev          # dashboard at http://localhost:5173
npm run build        # rebuild js/supabase-bundle.js
npm run test:public-cell-report   # smoke: public form wiring + createCellReport
npm run test:finance-data         # smoke: finance records + verify public giving
npm run test:partnerships-data    # smoke: partnership analytics rules
npm run test:requisitions-data    # smoke: requisitions workflow + finance disbursement
npm run test:pastor-agenda-data   # smoke: pastor agenda approval + recurrence + conflicts
```

### Data layer (progressive DB migration)

The UI still uses **localStorage mock** for most modules. Typed adapters live under `src/data/`.

**Pilots already on the data layer:** Churches, Members, First Timers, Follow-Up, Foundation School, Cell Ministry, Finance, Requisitions & Approvals, Venue & Inventory, Staff & HR, Users / Roles / Access Control / Audit, Media Department, Counseling / Aconselhamento, Sacraments / Sacramentos, F.E.V.O, Prison Ministry, Ministry Materials, Programs & Events, **Settings + Notification Center**, **Pastor's Agenda / Gabinete Pastoral**  
(`VITE_DATA_SOURCE=mock|local|api|supabase` — default `mock`).

**Escola de Fundação (functional):** full tabs (overview → reports), 20+ teachers at HQ, delivery modes (in-person / online / home / prison), lesson sessions & attendance, online tests 1–7 (mock Forms; 20×6+10), soul winning (lesson 4), physical final exam + attachment prep, grading 40/60, audit log. No real Google API / scan app / Postgres yet.

**Células & Liderança (pilot):** cell groups, cells, leaders, weekly reports via data layer + accordion UI. Offering → Finance is placeholder only (no auto verified receipt).

**Finance (pilot):** finance records, public giving submissions, and disbursements via data layer + `CEFinance` bridge. Public giving becomes verified income only after Finance Head verifies. Cell offerings stay Pending Finance Review (not auto revenue). Income and expense stay separated.

**Partnerships / Parcerias:** analytics layer on **verified** partnership financeRecords (no duplicate ledger). Loveworld SAT is a partnership arm, not a department. Sidebar: Finanças → Parcerias.

**Requisitions & Approvals:** data-layer dual-write + workflow (Officer reviews → Main Pastor approves → Finance releases). Approval prepares **expense** disbursement only; no auto-verified income. Equipment/material may be sent to **Venue Inventory** after release.

**Venue & Inventory (pilot):** inventory items, movements, maintenance, venue spaces, and service checklists via data layer + `CEVenueInventory` bridge. Items can come from approved requisitions (`request_number` linked). Inventory never creates finance income/expense — Finance stays the source of values/releases.

**Staff & HR (pilot):** staff profiles, departments, roles, salaries, performance, documents, attendance via data layer + `CEStaffHR` bridge. Salaries/documents are RBAC-sensitive. Assigned equipment is read from Venue & Inventory. No automatic salary expense in Finance.

**Foundation School Backend Phase 8 (optional Supabase/API pilot):** enrollments, classes, students, linked staff/teachers, lessons 1–7, attendance, external-test metadata/results, Lesson 4 practical, final exams and explicit graduations. Mock/local remain available. It never creates Members or certificates automatically and does not integrate the Google Forms API. See [docs/backend/FOUNDATION_SCHOOL_SUPABASE_PILOT.md](docs/backend/FOUNDATION_SCHOOL_SUPABASE_PILOT.md).

**Programs + Media Backend Phase 9 (optional Supabase/API pilot):** Programs sessions, teams, participants, registrations, resources, planning budgets, checklists and reports; Media team, roles, services, schedules, public channels, performance and awards. Finance/Requisition/Inventory/Staff links stay explicit or soft-linked. No Finance records, expenses, inventory movements, automatic Media Services, channel credentials or heavy livestream hosting are created. See [docs/backend/PROGRAMS_MEDIA_SUPABASE_PILOT.md](docs/backend/PROGRAMS_MEDIA_SUPABASE_PILOT.md).

**Counseling + Sacraments Backend Phase 10 (optional Supabase/API pilot):** Counseling requests, cases, appointments, counselors, feedback/referrals, plus Baptisms, Marriages, Baby Dedications, private document metadata, appointments and explicit certificates. Confidential Counseling data is masked from normal paths; Follow-Ups, certificates and Finance records are never created automatically. See [docs/backend/COUNSELING_SACRAMENTS_SUPABASE_PILOT.md](docs/backend/COUNSELING_SACRAMENTS_SUPABASE_PILOT.md).

**F.E.V.O + Prison Ministry + Ministry Materials Backend Phase 11:** optional Supabase/API routing for F.E.V.O reporting, aggregate prison operations/separate prison classes, and a separate Ministry Materials catalog/stock with internal-only sales and funds. No automatic people, Follow-Up, Finance, Requisition, Foundation School, or Venue/Inventory records are created; criminal/judicial inmate data is prohibited. See [docs/backend/FEVO_PRISON_MATERIALS_SUPABASE_PILOT.md](docs/backend/FEVO_PRISON_MATERIALS_SUPABASE_PILOT.md).

**Users, Roles & Access Control (pilot):** users, app roles, permissions, templates, and audit logs via data layer + `access-control-data-bridge` (merges with live `CEAccessControl` templates). No real passwords; login remains demo. Access denied writes audit `access_denied`. Real Supabase Auth = future.

**Media Department (pilot):** technical team, roles, services/programs, schedules (confirm/check-in/out), streaming channels, performance reviews, and awards via data layer + `CEMedia` bridge. Optional `staff_id` from Staff & HR. Equipment soft-linked from Venue & Inventory. Live TV remains external embed/link; **no real stream keys** in localStorage. See **[MEDIA_MODULE_PLAN.md](MEDIA_MODULE_PLAN.md)**.

**Counseling / Aconselhamento (pilot):** requests, cases, appointments, counselors, feedback, and referrals via data layer + `CECounseling` bridge. Confidential notes restricted by RBAC; reports aggregated by default; soft audit on sensitive actions; optional Follow-Up creation when `CEFollowUps` exists. See **[COUNSELING_MODULE_PLAN.md](COUNSELING_MODULE_PLAN.md)**.

**Sacraments / Sacramentos (pilot):** baptisms, marriages, baby dedications, certificates, documents, and appointments via data layer + `CESacraments` bridge. Certificate payment status is internal only (no auto financeRecord). Dual-map PT UI fields preserved. See **[SACRAMENTS_MODULE_PLAN.md](SACRAMENTS_MODULE_PLAN.md)**.

**F.E.V.O (pilot):** weekly configuration, teams A–D, activities, reports, missing-report tracking, and typed detail records (Follow-Up / Evangelism / Visitation / Prayer) via data layer + `CEFevo` bridge. Soft-link to Follow-Up when referral flag set. Analytics: overview, weekly, team performance, evangelism/prayer stats. See **[FEVO_MODULE_PLAN.md](FEVO_MODULE_PLAN.md)**.

**Prison Ministry (pilot):** locations, representatives, weekly agenda (Mon–Sun workflow), prison services, minimal participant records (no criminal data), foundation-in-prison track, follow-ups, reports, and materials requests prepared for Ministry Materials — via data layer + `CEPrisonMinistry` bridge. Aggregate reports by default; RBAC + soft audit. See **[PRISON_MINISTRY_MODULE_PLAN.md](PRISON_MINISTRY_MODULE_PLAN.md)**.

**Ministry Materials (pilot):** catalogue, stock, sales, distributions, material requests (including Prison Ministry via `source_id`), and **internal funds** via data layer + `CEMinistryMaterials` bridge. Sales/funds **do not** create `financeRecord` automatically. Stock is own collection (not Venue Inventory). See **[MINISTRY_MATERIALS_MODULE_PLAN.md](MINISTRY_MATERIALS_MODULE_PLAN.md)**.

**Programs & Events (pilot):** programs, sessions, teams, registrations, participants, resources, budgets, checklists, and reports via data layer + `CEPrograms` bridge. Coordinator module with soft links to Media / Requisitions / Materials / Venue. **No automatic `financeRecord`**; budget is planning only. See **[PROGRAMS_MODULE_PLAN.md](PROGRAMS_MODULE_PLAN.md)**.

**Settings + Notifications (pilot):** system settings, languages (pt default), categories, status definitions, UI preferences, in-app notification center + templates via `CESettings` / `CENotifications`. Helpers: `notify`, `createSystemNotification`, `recordAuditLog`. No push. See **[SETTINGS_MODULE_PLAN.md](SETTINGS_MODULE_PLAN.md)**, **[NOTIFICATION_CENTER_PLAN.md](NOTIFICATION_CENTER_PLAN.md)**, **[MILESTONES.md](MILESTONES.md)**.

**Authenticated Cell Report Portal:**
- The login-screen button now requires authentication before `#cell-report-submit`
- Leaders and assistants receive a restricted portal, not the full staff navigation
- The multi-step form only offers cells assigned to the authenticated user
- Writes through **`cellReportsRepository` / `createCellReport`** (+ dual-write to existing `cellReports` tab)
- Offering → `finance_review_status = Pending Finance Review` only (never auto-verified revenue)
- Real backend/RLS enforcement remains a reviewed Supabase step; the frontend guard is active now
- Mobile-first, simple UX

See **[DATA_LAYER_PLAN.md](DATA_LAYER_PLAN.md)** § *Public Cell Report Form*.
### Local development (Docker)

Optional. See **[DOCKER_SETUP.md](DOCKER_SETUP.md)** for frontend + PostgreSQL + pgAdmin.

```bash
cp .env.example .env
docker compose up -d
# → http://localhost:5173
```

### Backend/Supabase Foundation (Phase 1) + Auth pilot (Phase 2)

The **frontend still uses mock/local** data sources by default. Supabase and API are **prepared but disabled** unless flags are enabled.

#### Demo mode (default)

```env
VITE_DATA_SOURCE=local
VITE_ENABLE_SUPABASE=false
VITE_ENABLE_REAL_AUTH=false
```

Login with demo emails (password hint `demo`), e.g. `admin@ce-mozambique.org`.

#### Real auth pilot (optional — Users/Roles only)

```env
VITE_ENABLE_SUPABASE=true
VITE_ENABLE_REAL_AUTH=true
VITE_SUPABASE_URL=https://YOUR_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_only
```

Requires a provisioned app user (same email) so Auth can link `auth_user_id`.  
See **[docs/backend/SUPABASE_AUTH_PILOT_PLAN.md](docs/backend/SUPABASE_AUTH_PILOT_PLAN.md)**.

#### Churches + Members Supabase pilot (Phase 3)

```env
VITE_DATA_SOURCE=supabase
VITE_ENABLE_SUPABASE=true
VITE_SUPABASE_URL=https://YOUR_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_only
```

Only **Igrejas** and **Membros** use remote tables. All other modules stay mock/local.  
Apply `supabase/migrations/0003_churches_members_pilot.sql` + optional `supabase/seeds/churches_members_seed.sql`.  
See **[docs/backend/CHURCHES_MEMBERS_SUPABASE_PILOT.md](docs/backend/CHURCHES_MEMBERS_SUPABASE_PILOT.md)**.

```bash
npm run test:churches-members-supabase
```

#### First Timers + Follow-Up Supabase pilot (Phase 4)

Same Supabase env as Phase 3. Apply migration `0004_first_timers_followups_pilot.sql`  
and optional seed `supabase/seeds/first_timers_followups_seed.sql`.

Only **Primeira Vez** + **Acompanhamento** join the remote pilot (plus churches/members).  
No auto-convert to members. See **[docs/backend/FIRST_TIMERS_FOLLOWUPS_SUPABASE_PILOT.md](docs/backend/FIRST_TIMERS_FOLLOWUPS_SUPABASE_PILOT.md)**.

```bash
npm run test:first-timers-followups-supabase
```

#### Finance + Public Giving + Storage pilot (Phase 5)

```env
VITE_DATA_SOURCE=supabase
VITE_ENABLE_SUPABASE=true
VITE_ENABLE_STORAGE=false   # set true only with private finance-proofs bucket
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

Apply migration `0005_finance_public_giving_storage_pilot.sql`.  
Public Giving creates **Verified income only after explicit Finance verification** (no duplicates on re-verify).  
Partnerships still analytics on Verified partnership income only.  
See **[docs/backend/FINANCE_PUBLIC_GIVING_STORAGE_SUPABASE_PILOT.md](docs/backend/FINANCE_PUBLIC_GIVING_STORAGE_SUPABASE_PILOT.md)**.

```bash
npm run test:finance-public-giving-supabase
```

#### Requisitions + Venue/Inventory Supabase/API pilot (Phase 6)

Same Supabase env as Phase 5. Apply migration `0006_requisitions_inventory_pilot.sql`  
and optional seed `supabase/seeds/requisitions_inventory_seed.sql`.

Only **Requisitions & Approvals** and **Venue & Inventory** join this remote pilot.  
Requisition approval prepares a finance disbursement when needed, but does **not** create a finance expense record. Inventory acquisition values remain asset metadata only.  
See **[docs/backend/REQUISITIONS_INVENTORY_SUPABASE_PILOT.md](docs/backend/REQUISITIONS_INVENTORY_SUPABASE_PILOT.md)**.

```bash
npm run test:requisitions-inventory-supabase
```

| Item | Location |
|------|----------|
| Core SQL schema / seed / RLS / storage notes | `database/` |
| Supabase migrations & CLI example | `supabase/` |
| Public client + generic helpers | `src/data/adapters/supabase/` |
| REST client placeholder | `src/data/adapters/api/` |
| Architecture & roadmap docs | `docs/backend/` |

```bash
cp .env.example .env
# Keep defaults for local/GitHub Pages:
#   VITE_DATA_SOURCE=local   (or mock)
#   VITE_ENABLE_SUPABASE=false
#   VITE_ENABLE_REAL_AUTH=false
# Never put SUPABASE_SERVICE_ROLE_KEY or DATABASE_URL into VITE_* / browser code.

npm install
npm run build
npm run test:backend-foundation
npm run test:data-layer-all
npm run db:schema:check
```

Optional future flags (leave off until pilots):

```env
VITE_ENABLE_SUPABASE=true
VITE_SUPABASE_URL=https://YOUR_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_only
VITE_API_BASE_URL=http://localhost:4000
```

See **[docs/backend/BACKEND_ARCHITECTURE_PLAN.md](docs/backend/BACKEND_ARCHITECTURE_PLAN.md)**, **[docs/backend/MIGRATION_ROADMAP.md](docs/backend/MIGRATION_ROADMAP.md)**, and **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)**.

Without env variables, the dashboard keeps using **mock / localStorage** data.

Backend Phase 7 adds an optional Staff & RH + Documents Supabase/API pilot. It keeps salaries as HR metadata only and stores staff document metadata as sensitive/private by default. See [docs/backend/STAFF_HR_DOCUMENTS_SUPABASE_PILOT.md](docs/backend/STAFF_HR_DOCUMENTS_SUPABASE_PILOT.md).

### Supabase (database backend — future pilots)

PostgreSQL, auth, and file storage will run on **Supabase** (or an API → Postgres) — not on GitHub Pages.

Quick start when cloud is ready:

```bash
cp .env.example .env
# fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (public only)
# set VITE_ENABLE_SUPABASE=true only for client experiments
npm install
npm run build:supabase
```

### Publishing updates

GitHub Pages is automatically deployed from `main` by
`.github/workflows/deploy-github-pages.yml`. Each push publishes the current
static dashboard to the `gh-pages` branch.

To enable the live Supabase pilot on Pages, add these **GitHub Actions
Secrets** (Settings → Secrets and variables → Actions):

- `CE_SUPABASE_URL`
- `CE_SUPABASE_ANON_KEY`

The deployment then enables `VITE_DATA_SOURCE=supabase`. These values are
public client configuration and are visible to browser users; secure access
must be enforced by Supabase RLS. Never add a service-role key, `DATABASE_URL`,
or any backend secret to GitHub Pages or Actions frontend build variables.

## Included in v1 prototype

- Login screen placeholder
- Dashboard home
- Members
- Departments
- Cell groups
- Counseling / first timers
- Escola de Fundação tracking
- Users and roles

## Counseling workflow

The first timer form includes:

- Nome
- Número de telefone
- Data de nascimento
- Bairro
- Profissão
- Quem convidou
- Nasceu de novo?
- Quer fazer Escola de Fundação?
- Quer fazer parte de uma célula?
- Vai participar no próximo culto?
- Notas de acompanhamento

If a first timer chooses Escola de Fundação, they are automatically enrolled in the Foundation School tracker.

## Foundation School workflow

- 7 classes
- Exam score
- Graduation status

## Current technical note

This prototype stores data in browser localStorage only. The production version should connect to Supabase for authentication, database, roles and backups.

Optional progressive Supabase pilots now cover operational modules through Phase 11 and transversal Reports/Notifications/Audit metadata in Phase 12. Mock/local remain the default. See [Phase 12 pilot](docs/backend/REPORTS_NOTIFICATIONS_AUDIT_SUPABASE_PILOT.md) and [production readiness](docs/backend/PRODUCTION_READINESS_PLAN.md).

Phase 13 adds production-readiness documentation and non-destructive validation only. Start with the [Supabase real setup guide](docs/backend/SUPABASE_REAL_SETUP_GUIDE.md), [migration execution plan](docs/backend/MIGRATION_EXECUTION_PLAN.md), [test matrix](docs/backend/TEST_MATRIX.md), and [backup/rollback plan](docs/backend/BACKUP_ROLLBACK_PLAN.md). No real migration is applied automatically.

## Phase 14 — Supabase staging dry run

Phase 14 adds staging preparation and non-destructive live validation without new operational modules. Use the [staging dry-run guide](docs/backend/SUPABASE_STAGING_DRY_RUN_GUIDE.md), [manual QA checklist](docs/qa/STAGING_MANUAL_QA_CHECKLIST.md), and [rollback/fallback checklist](docs/backend/STAGING_ROLLBACK_FALLBACK_CHECKLIST.md). The live connection/schema scripts skip safely when staging env is absent; no migrations, seeds or buckets are applied automatically.

Key commands: `npm run test:supabase-staging-connection`, `npm run test:supabase-live-schema`, and `npm run test:phase-14-staging-dry-run`.
# Security Fix — Authenticated Cell Report Submission

Cell reports now require login by default and are restricted to cells assigned to the authenticated leader or assistant. Reviewer/head roles process reports within scope, denied attempts are audited, and offerings remain pending finance review. The legacy anonymous form is disabled with `VITE_ENABLE_PUBLIC_CELL_REPORT=false`; see [Authenticated Cell Report Submission](docs/backend/AUTHENTICATED_CELL_REPORT_SUBMISSION.md).
