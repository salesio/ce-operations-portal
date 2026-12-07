import fs from "node:fs";

console.log("=== Testing Notification System & User Prompting ===");

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.error(`FAIL: ${message}`);
    failed++;
  }
}

// 1. Check Migration Files
const migration0012 = fs.readFileSync("supabase/migrations/0012_reports_notifications_audit_hardening.sql", "utf8");
assert(migration0012.includes("CREATE TABLE IF NOT EXISTS public.notifications"), "Migration 0012 defines public.notifications");
assert(migration0012.includes("CREATE TABLE IF NOT EXISTS public.notification_templates"), "Migration 0012 defines public.notification_templates");
assert(migration0012.includes("CREATE TABLE IF NOT EXISTS public.notification_preferences"), "Migration 0012 defines public.notification_preferences");

const migration0054 = fs.readFileSync("supabase/migrations/0054_notifications_and_preferences_enhancements.sql", "utf8");
assert(migration0054.includes("uq_notification_preferences_user_module"), "Migration 0054 adds unique constraint for preferences upsert");
assert(migration0054.includes("notifications_select_policy"), "Migration 0054 configures RLS select policy");
assert(migration0054.includes("notification_preferences_insert_policy"), "Migration 0054 configures RLS preferences insert policy");
assert(migration0054.includes("cell-report-submitted"), "Migration 0054 seeds cell report template");

// 2. Check Database Schema definition
const schema = fs.readFileSync("database/schema.sql", "utf8");
assert(schema.includes("public.notifications"), "database/schema.sql includes public.notifications");
assert(schema.includes("public.notification_preferences"), "database/schema.sql includes public.notification_preferences");
assert(schema.includes("public.notification_templates"), "database/schema.sql includes public.notification_templates");

// 3. Check notifications-data-bridge.js
const bridge = fs.readFileSync("js/notifications-data-bridge.js", "utf8");
assert(bridge.includes("listNotificationPreferences"), "notifications bridge includes listNotificationPreferences");
assert(bridge.includes("getNotificationPreferencesByUser"), "notifications bridge includes getNotificationPreferencesByUser");
assert(bridge.includes("upsertNotificationPreference"), "notifications bridge includes upsertNotificationPreference");
assert(bridge.includes("requestBrowserPermission"), "notifications bridge includes requestBrowserPermission helper");
assert(bridge.includes("sendBrowserNotification"), "notifications bridge includes sendBrowserNotification helper");
assert(bridge.includes("getBrowserPermission"), "notifications bridge includes getBrowserPermission helper");

// 4. Check dashboard.js
const dashboard = fs.readFileSync("js/dashboard.js", "utf8");
assert(dashboard.includes("checkAndPromptNotificationPermission"), "dashboard.js includes checkAndPromptNotificationPermission");
assert(dashboard.includes("requestNotificationPermission"), "dashboard.js includes requestNotificationPermission");
assert(dashboard.includes("dismissNotificationPrompt"), "dashboard.js includes dismissNotificationPrompt");
assert(dashboard.includes("sendTestNotification"), "dashboard.js includes sendTestNotification");
assert(dashboard.includes("notificationPromptHost"), "dashboard.js and index.html include notificationPromptHost container");
assert(dashboard.includes("btnRequestNotifPerm"), "dashboard.js includes btnRequestNotifPerm handler");
assert(dashboard.includes("btnTestNotif"), "dashboard.js includes btnTestNotif handler");

// 5. Check index.html
const indexHtml = fs.readFileSync("index.html", "utf8");
assert(indexHtml.includes('id="notificationPromptHost"'), "index.html defines notificationPromptHost");
assert(indexHtml.includes('id="notificationBell"'), "index.html defines notificationBell button");
assert(indexHtml.includes('id="notificationBadge"'), "index.html defines notificationBadge counter");
assert(indexHtml.includes('id="notificationPanel"'), "index.html defines notificationPanel dropdown");

// 6. Test Live REST connectivity to Supabase for notifications & preferences
const url = "https://api.embaixadadecristo.org/rest/v1/";
const key = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkxNDU0ODUzLCJleHAiOjIxMDY4MTQ4NTN9.xMLsM1EBKV-hJCWRsYjpXP91ESaq5Msns9FawCVMJh0";

async function verifySupabaseRest() {
  try {
    const notifs = await fetch(`${url}notifications?select=id,title&limit=1`, {
      headers: { "apikey": key, "Authorization": `Bearer ${key}` }
    });
    assert(notifs.ok, `Supabase notifications endpoint responds 200 OK (${notifs.status})`);

    const prefs = await fetch(`${url}notification_preferences?select=id,user_id&limit=1`, {
      headers: { "apikey": key, "Authorization": `Bearer ${key}` }
    });
    assert(prefs.ok, `Supabase notification_preferences endpoint responds 200 OK (${prefs.status})`);

    const tpls = await fetch(`${url}notification_templates?select=id,template_key&limit=1`, {
      headers: { "apikey": key, "Authorization": `Bearer ${key}` }
    });
    assert(tpls.ok, `Supabase notification_templates endpoint responds 200 OK (${tpls.status})`);
  } catch (err) {
    assert(false, `Supabase REST verification error: ${err.message}`);
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

verifySupabaseRest();
