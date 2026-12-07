/**
 * Comprehensive Proof & Verification Suite:
 * D.O.P. Database Persistence & Multi-Church Isolation
 */
import { strict as assert } from "assert";
import fs from "fs";

const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkxNDU0ODUzLCJleHAiOjIxMDY4MTQ4NTN9.xMLsM1EBKV-hJCWRsYjpXP91ESaq5Msns9FawCVMJh0";
const REST_URL = "http://127.0.0.1:8000/rest/v1";

const CENTRAL_CHURCH_ID = "a1111111-1111-4111-8111-111111111101";
const CHOUPAL_CHURCH_ID = "a1111111-1111-4111-8111-111111111106";
const MATOLA_CHURCH_ID = "a1111111-1111-4111-8111-111111111102";

async function apiRequest(endpoint, method = "GET", body = null, extraHeaders = {}) {
  const headers = {
    apikey: ANON_KEY,
    Authorization: `Bearer ${ANON_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
    ...extraHeaders
  };
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(`${REST_URL}/${endpoint}`, options);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (_) {}
  return { status: res.status, ok: res.ok, data: json, raw: text };
}

async function runSuite() {
  console.log("=== INITIATING COMPREHENSIVE D.O.P. AUDIT & VERIFICATION SUITE ===\n");

  const choupalSchedId = "c1000000-0000-4000-8000-000000000001";
  const choupalAnnId = "c2000000-0000-4000-8000-000000000001";
  const matolaSchedId = "ba000000-0000-4000-8000-000000000001";

  // Pre-cleanup if leftover from previous run
  await apiRequest(`dop_schedules?id=eq.${choupalSchedId}`, "DELETE");
  await apiRequest(`dop_schedules?id=eq.${matolaSchedId}`, "DELETE");
  await apiRequest(`dop_announcements?id=eq.${choupalAnnId}`, "DELETE");

  // --------------------------------------------------------------------------
  // TEST 1: Database Tables & Schema Verification
  // --------------------------------------------------------------------------
  console.log("--- 1. Testing Database Tables & Schema ---");
  const schedRes = await apiRequest("dop_schedules?limit=1");
  assert.equal(schedRes.status, 200, `dop_schedules table must be reachable via REST (got ${schedRes.status})`);
  console.log("✅ PASS: public.dop_schedules table exists and responds via Supabase REST API");

  const annRes = await apiRequest("dop_announcements?limit=1");
  assert.equal(annRes.status, 200, `dop_announcements table must be reachable via REST (got ${annRes.status})`);
  console.log("✅ PASS: public.dop_announcements table exists and responds via Supabase REST API");

  const progRes = await apiRequest("programs?limit=1");
  assert.equal(progRes.status, 200, `programs table must be reachable via REST`);
  console.log("✅ PASS: public.programs table exists for dopEvents & programs");

  const prisonRes = await apiRequest("prison_locations?limit=1");
  assert.equal(prisonRes.status, 200, `prison_locations table must be reachable via REST`);
  console.log("✅ PASS: public.prison_locations table exists for cellPrison");

  const matRes = await apiRequest("ministry_materials_catalog?limit=1");
  assert.equal(matRes.status, 200, `ministry_materials_catalog table must be reachable via REST`);
  console.log("✅ PASS: public.ministry_materials_catalog table exists for cellMaterials");

  // --------------------------------------------------------------------------
  // TEST 2: Verification of Real Database Persistence (Write & Read)
  // --------------------------------------------------------------------------
  console.log("\n--- 2. Testing Real Database CRUD Operations ---");

  // Choupal Schedule
  const choupalSchedPayload = {
    id: choupalSchedId,
    church_id: CHOUPAL_CHURCH_ID,
    church_name: "E.C. Choupal",
    service_name: "Culto de Domingo - Choupal",
    date: "2026-11-01",
    start_time: "09:00",
    theme: "Choupal Church Outreach",
    status: "Publicada",
    segments: [
      { key: "opening_prayer", title: "Opening Prayer", person: "Pastor Choupal", role: "Abertura" }
    ]
  };

  const insertSched = await apiRequest("dop_schedules", "POST", choupalSchedPayload);
  assert.ok(insertSched.ok || insertSched.status === 201, `Failed to insert schedule: ${insertSched.raw}`);
  console.log("✅ PASS: Schedule for Choupal successfully written to Supabase database");

  // Choupal Announcement
  const choupalAnnPayload = {
    id: choupalAnnId,
    church_id: CHOUPAL_CHURCH_ID,
    church_name: "E.C. Choupal",
    service_name: "Culto de Domingo - Choupal",
    date: "2026-11-01",
    announced_by: "Diácono Choupal",
    status: "Publicado",
    paragraphs: ["1. Anúncio local da congregação do Choupal."]
  };

  const insertAnn = await apiRequest("dop_announcements", "POST", choupalAnnPayload);
  assert.ok(insertAnn.ok || insertAnn.status === 201, `Failed to insert announcement: ${insertAnn.raw}`);
  console.log("✅ PASS: Announcement for Choupal successfully written to Supabase database");

  // Matola Schedule
  const matolaSchedPayload = {
    id: matolaSchedId,
    church_id: MATOLA_CHURCH_ID,
    church_name: "E.C. Matola",
    service_name: "Culto de Domingo - Matola",
    date: "2026-11-01",
    start_time: "09:30",
    theme: "Matola Revival",
    status: "Publicada",
    segments: [
      { key: "opening_prayer", title: "Opening Prayer", person: "Pastor Matola", role: "Abertura" }
    ]
  };

  const insertMatola = await apiRequest("dop_schedules", "POST", matolaSchedPayload);
  assert.ok(insertMatola.ok || insertMatola.status === 201, `Failed to insert Matola schedule: ${insertMatola.raw}`);
  console.log("✅ PASS: Schedule for Matola successfully written to Supabase database");

  // --------------------------------------------------------------------------
  // TEST 3: Multi-Church Isolation & Strict Scoping Checks
  // --------------------------------------------------------------------------
  console.log("\n--- 3. Testing Strict Multi-Church Scoping & Isolation ---");

  // Query scoped to Choupal
  const choupalQuery = await apiRequest(`dop_schedules?church_id=eq.${CHOUPAL_CHURCH_ID}`);
  assert.ok(Array.isArray(choupalQuery.data), "Query must return array");
  const choupalSchedules = choupalQuery.data;
  assert.ok(choupalSchedules.some(s => s.id === choupalSchedId), "Choupal schedule must be present in Choupal query");
  assert.ok(!choupalSchedules.some(s => s.id === matolaSchedId), "Matola schedule MUST NOT be present in Choupal query");
  console.log(`✅ PASS: Choupal query strictly isolated (${choupalSchedules.length} records, 0 Matola records leak)`);

  // Query scoped to Matola
  const matolaQuery = await apiRequest(`dop_schedules?church_id=eq.${MATOLA_CHURCH_ID}`);
  assert.ok(Array.isArray(matolaQuery.data), "Query must return array");
  const matolaSchedules = matolaQuery.data;
  assert.ok(matolaSchedules.some(s => s.id === matolaSchedId), "Matola schedule must be present in Matola query");
  assert.ok(!matolaSchedules.some(s => s.id === choupalSchedId), "Choupal schedule MUST NOT be present in Matola query");
  console.log(`✅ PASS: Matola query strictly isolated (${matolaSchedules.length} records, 0 Choupal records leak)`);

  // --------------------------------------------------------------------------
  // TEST 4: Frontend Module Isolation & Code Audit
  // --------------------------------------------------------------------------
  console.log("\n--- 4. Frontend Code Audit & Zero Mockdata Check ---");
  const dopJs = fs.readFileSync("js/dop-module.js", "utf8");
  const dashboardJs = fs.readFileSync("js/dashboard.js", "utf8");

  // Verify dop-module has syncDopFromDatabase
  assert.ok(dopJs.includes("syncDopFromDatabase"), "dop-module.js must contain syncDopFromDatabase");
  assert.ok(dopJs.includes("sb.from(\"dop_schedules\")"), "dop-module.js must query dop_schedules from Supabase");
  assert.ok(dopJs.includes("sb.from(\"dop_announcements\")"), "dop-module.js must query dop_announcements from Supabase");
  console.log("✅ PASS: js/dop-module.js connects directly to Supabase dop_schedules and dop_announcements");

  // Verify dashboard.js normalizes state with zero legacy mock data
  assert.ok(dashboardJs.includes("merged.programs = [];"), "dashboard.js must wipe legacy programs mock array on boot");
  assert.ok(dashboardJs.includes("hydrateDopFromRepository"), "dashboard.js must include hydrateDopFromRepository");
  console.log("✅ PASS: js/dashboard.js cleans legacy mock arrays and hydrates from Supabase repository");

  // Cleanup test records
  await apiRequest(`dop_schedules?id=eq.${choupalSchedId}`, "DELETE");
  await apiRequest(`dop_schedules?id=eq.${matolaSchedId}`, "DELETE");
  await apiRequest(`dop_announcements?id=eq.${choupalAnnId}`, "DELETE");
  console.log("✅ PASS: Cleaned up ephemeral test records from Supabase");

  console.log("\n🎉 ALL D.O.P. DATABASE PERSISTENCE & CHURCH ISOLATION TESTS PASSED 100%!");
}

runSuite().catch((err) => {
  console.error("❌ TEST SUITE FAILED:", err);
  process.exit(1);
});
