/**
 * Smoke tests — Pastor's Agenda / Gabinete Pastoral data layer.
 * Run: node scripts/smoke-pastor-agenda-data.mjs  (after npm run build)
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
let passed = 0;
let failed = 0;
const results = [];

function ok(name, cond, detail = "") {
  if (cond) {
    passed += 1;
    results.push(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failed += 1;
    results.push(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

// Static structure -----------------------------------------------------------
ok("pastor agenda repository exists", existsSync(join(root, "src/data/repositories/pastorAgendaRepository.ts")));
ok("items seed exists", existsSync(join(root, "src/data/seeds/pastorAgendaItemsSeed.ts")));
ok("participants seed exists", existsSync(join(root, "src/data/seeds/pastorAgendaParticipantsSeed.ts")));
ok("exceptions seed exists", existsSync(join(root, "src/data/seeds/pastorAgendaExceptionsSeed.ts")));
ok("history seed exists", existsSync(join(root, "src/data/seeds/pastorAgendaHistorySeed.ts")));
ok("supabase adapter exists", existsSync(join(root, "src/data/adapters/supabase/pastorAgendaSupabaseAdapter.ts")));
ok("api adapter exists", existsSync(join(root, "src/data/adapters/api/pastorAgendaApiAdapter.ts")));
ok("bridge exists", existsSync(join(root, "js/pastor-agenda-data-bridge.js")));
ok("UI module exists", existsSync(join(root, "js/pastor-agenda-module.js")));
ok("migration exists", existsSync(join(root, "supabase/migrations/0082_pastor_agenda.sql")));
ok("index includes agenda bridge", /pastor-agenda-data-bridge\.js\?v=[^"']+/.test(read("index.html")));
ok("index includes agenda module", /pastor-agenda-module\.js\?v=[^"']+/.test(read("index.html")));

const dashboard = read("js/dashboard.js");
ok("dashboard registers agenda routes", /pastorAgendaApprovals/.test(dashboard) && /renderPastorAgenda/.test(dashboard));
const accessControl = read("js/access-control.js");
ok("access control has pastorAgenda module", /pastorAgenda/.test(accessControl) && /"Agenda Manager"/.test(accessControl));
ok("users modal offers the pastorAgenda appointment", /value="pastorAgenda"/.test(dashboard));
ok("appointment migration exists", existsSync(join(root, "supabase/migrations/0083_appoint_pastor_agenda_users.sql")));
ok("RLS honors explicit appointments", /is_pastor_agenda_appointed/.test(read("supabase/migrations/0083_appoint_pastor_agenda_users.sql")));

const migration = read("supabase/migrations/0082_pastor_agenda.sql");
ok("migration creates all four tables", ["pastor_agenda_items", "pastor_agenda_participants", "pastor_agenda_exceptions", "pastor_agenda_history"].every((t) => migration.includes(t)));
ok("migration enables RLS on all tables", (migration.match(/ENABLE ROW LEVEL SECURITY/g) || []).length >= 4);
ok("migration uses module permission", /has_module_permission\('pastorAgenda'/.test(migration));
ok("migration does not drop existing tables", !/DROP TABLE/i.test(migration));
ok("migration revokes anon", /REVOKE ALL ON TABLE public\.pastor_agenda_items FROM PUBLIC, anon/.test(migration));

const bridgeSource = read("js/pastor-agenda-data-bridge.js");
ok("bridge never touches finance", !/createFinanceRecord|financeRecord/i.test(bridgeSource));
ok("bridge never writes members or cells", !/createMember|createCell\(/.test(bridgeSource));
ok("no service role in agenda frontend", !/service_role|SERVICE_ROLE/i.test(bridgeSource) && !/service_role|SERVICE_ROLE/i.test(read("js/pastor-agenda-module.js")));

// Runtime --------------------------------------------------------------------
const store = new Map();
globalThis.window = globalThis;
globalThis.document = {
  readyState: "complete",
  addEventListener() {},
  querySelector() {
    return null;
  },
  getElementById() {
    return null;
  },
  createElement() {
    return { set textContent(v) {}, set id(v) {}, style: {} };
  },
  head: { appendChild() {} },
};
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  key: (i) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
};
globalThis.__CE_ENV__ = { VITE_DATA_SOURCE: "local" };

const bundlePath = join(root, "js/supabase-bundle.js");
ok("bundle present", existsSync(bundlePath), "run npm run build first");
if (existsSync(bundlePath)) {
  runInThisContext(readFileSync(bundlePath, "utf8"), { filename: "supabase-bundle.js" });
}
runInThisContext(readFileSync(join(root, "js/pastor-agenda-data-bridge.js"), "utf8"), {
  filename: "pastor-agenda-data-bridge.js",
});

const api = globalThis.CEDataLayer?.pastorAgenda || globalThis.CEPastorAgenda || globalThis.CESupabase;
ok("CEPastorAgenda exposed", !!(api && typeof api.createPastorAgendaItem === "function"));
ok("existing programs still exposed", !!(globalThis.CEPrograms || globalThis.CEDataLayer?.programs));
ok("existing cell ministry still exposed", !!(globalThis.CECellMinistry || globalThis.CEDataLayer?.cellMinistry));
ok("existing finance still exposed", !!(globalThis.CEFinance || globalThis.CEDataLayer?.finance));

if (api?.createPastorAgendaItem) {
  const created = await api.createPastorAgendaItem({
    id: "pa-smoke-1",
    church_id: "a1111111-1111-4111-8111-111111111101",
    item_type: "member_meeting",
    title: "Smoke meeting",
    start_at: "2026-12-09T10:00:00",
    end_at: "2026-12-09T10:30:00",
    status: "Pending",
    requested_by_name: "Smoke Manager",
  });
  ok("createPastorAgendaItem ok", !!created?.ok, created?.error || "");
  const id = created?.ok ? created.data.id : "pa-smoke-1";

  const listed = await api.listPastorAgendaItems();
  ok("listPastorAgendaItems ok", !!listed?.ok, listed?.error || "");
  ok("created item is listed", !!listed?.ok && listed.data.some((r) => String(r.id) === String(id)));

  const approved = await api.approvePastorAgendaItem(id, { decided_by_name: "Pastor Smoke", decision_note: "OK" });
  ok("approvePastorAgendaItem ok", !!approved?.ok && approved.data.status === "Approved", approved?.error || "");

  const proposed = await api.proposePastorAgendaReschedule(id, "2026-12-10T09:00:00", "2026-12-10T09:30:00", "Better tomorrow");
  ok("proposePastorAgendaReschedule ok", !!proposed?.ok && proposed.data.status === "Reschedule Proposed", proposed?.error || "");

  const accepted = await api.acceptPastorAgendaProposal(id, { last_changed_by_name: "Smoke Manager" });
  ok("acceptPastorAgendaProposal ok", !!accepted?.ok && accepted.data.status === "Approved" && String(accepted.data.start_at).startsWith("2026-12-10"), accepted?.error || "");

  const postponed = await api.postponePastorAgendaItem(id, "2026-12-11T09:00:00", "2026-12-11T09:30:00", "Postponed by smoke");
  ok("postponePastorAgendaItem ok", !!postponed?.ok && String(postponed.data.start_at).startsWith("2026-12-11"), postponed?.error || "");

  const sooner = await api.movePastorAgendaItemSooner(id, "2026-12-10T09:00:00", "2026-12-10T09:30:00", "Sooner by smoke");
  ok("movePastorAgendaItemSooner ok", !!sooner?.ok && String(sooner.data.start_at).startsWith("2026-12-10"), sooner?.error || "");

  const participant = await api.createPastorAgendaParticipant({ agenda_item_id: id, name: "Irmão Teste", headcount: 2 });
  ok("createPastorAgendaParticipant ok", !!participant?.ok, participant?.error || "");
  const participants = await api.listPastorAgendaParticipants(id);
  ok("participants filtered by item", !!participants?.ok && participants.data.length === 1);

  const history = await api.listPastorAgendaHistory(id);
  ok("history records decisions", !!history?.ok && history.data.length >= 4, String(history?.data?.length || 0));

  const second = await api.createPastorAgendaItem({
    id: "pa-smoke-2",
    church_id: "a1111111-1111-4111-8111-111111111101",
    item_type: "preaching",
    title: "Series smoke",
    start_at: "2026-12-09T18:00:00",
    end_at: "2026-12-09T20:00:00",
    recurrence_rule: "FREQ=WEEKLY;BYDAY=WE",
    status: "Approved",
  });
  ok("create recurring item ok", !!second?.ok, second?.error || "");

  const expanded = await api.expandPastorAgendaOccurrences(
    [{ id: "s1", title: "Weekly", start_at: "2026-12-09T18:00:00", end_at: "2026-12-09T20:00:00", recurrence_rule: "FREQ=WEEKLY;BYDAY=WE", status: "Approved" }],
    [{ series_id: "s1", occurrence_start_at: new Date("2026-12-16T18:00:00").toISOString(), action: "cancelled" }],
    "2026-12-09T00:00:00",
    "2026-12-31T23:59:59",
  );
  const occurrences = Array.isArray(expanded) ? expanded : Array.isArray(expanded?.data) ? expanded.data : [];
  ok("recurrence expands weekly", occurrences.length >= 3, String(occurrences.length));
  ok("cancelled exception removed", !occurrences.some((o) => String(o.occurrence_start_at).startsWith("2026-12-16")));

  const conflicts = await api.detectPastorAgendaConflicts(
    { id: "candidate", start_at: "2026-12-09T19:00:00", end_at: "2026-12-09T19:30:00" },
    [{ id: "s1", title: "Weekly", start_at: "2026-12-09T18:00:00", end_at: "2026-12-09T20:00:00", status: "Approved" }],
    [],
  );
  const conflictRows = Array.isArray(conflicts) ? conflicts : Array.isArray(conflicts?.data) ? conflicts.data : [];
  ok("conflict detected", conflictRows.length === 1);

  const noConflict = await api.detectPastorAgendaConflicts(
    { id: "candidate", start_at: "2026-12-09T21:00:00", end_at: "2026-12-09T21:30:00" },
    [{ id: "s1", title: "Weekly", start_at: "2026-12-09T18:00:00", end_at: "2026-12-09T20:00:00", status: "Approved" }],
    [],
  );
  const noConflictRows = Array.isArray(noConflict) ? noConflict : Array.isArray(noConflict?.data) ? noConflict.data : [];
  ok("no conflict outside the window", noConflictRows.length === 0);

  const cancelled = await api.cancelPastorAgendaItem(id, "Smoke cancel");
  ok("cancelPastorAgendaItem ok", !!cancelled?.ok && cancelled.data.status === "Cancelled", cancelled?.error || "");

  const follow = await api.createPastorAgendaFollowUpFromItem(id, { assigned_to_name: "Smoke Manager" });
  ok("createPastorAgendaFollowUpFromItem ok", !!follow?.ok, follow?.error || "");
  const followId = follow?.ok ? follow.data.id : null;
  const entry = await api.addPastorAgendaFollowUpEntry(followId, { channel: "call", notes: "Smoke contact", status_to: "InProgress", score: 50 });
  ok("addPastorAgendaFollowUpEntry ok", !!entry?.ok, entry?.error || "");
  const resolved = await api.resolvePastorAgendaFollowUp(followId, "Smoke resolved", 100, { updated_by_name: "Smoke Manager" });
  ok("resolvePastorAgendaFollowUp ok", !!resolved?.ok && resolved.data.status === "Overcome", resolved?.error || "");
  const followList = await api.listPastorAgendaFollowUps();
  ok("follow-up listed", !!followList?.ok && followList.data.some((f) => String(f.id) === String(followId)));
  const followStats = await api.getPastorAgendaFollowUpStats();
  ok("follow-up stats ok", !!followStats?.ok && typeof followStats.data.total === "number");
  const queued = await api.enqueuePastorAgendaNotification({ agenda_item_id: id, event_type: "smoke", phone: "+258840000000", message: "Smoke" });
  ok("enqueuePastorAgendaNotification ok", !!queued?.ok, queued?.error || "");

  const stats = await api.getPastorAgendaOverviewStats();
  ok("stats ok", !!stats?.ok && typeof stats.data.total === "number");
}

console.log(results.join("\n"));
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
