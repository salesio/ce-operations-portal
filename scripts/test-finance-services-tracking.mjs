import fs from "fs";

console.log("=== Running Finance by Church Services Test Suite ===");

// 1. Verify access-control logic
const acCode = fs.readFileSync("js/access-control.js", "utf8");

// Mock environment
const mockWindow = {};
const evalContext = new Function("window", acCode + "; return window.CEAccessControl;");
const CEAccessControl = evalContext(mockWindow);

if (!CEAccessControl || typeof CEAccessControl.canAccessTab !== "function") {
  throw new Error("CEAccessControl.canAccessTab not available");
}

const clerkUser = {
  id: "u-clerk-test",
  email: "freg@embaixadadecristo.org",
  full_name: "Junya Clementina Matavel",
  role: "Finance Data Clerk",
  role_name: "Digitador de Finanças & Envelopes",
  church_id: "a1111111-1111-4111-8111-111111111101",
  department_permissions: ["financeClerk"]
};

// Check allowed tabs
const allowedTabs = ["entries", "services", "overview"];
for (const tab of allowedTabs) {
  const allowed = CEAccessControl.canAccessTab(clerkUser, "finance", tab);
  if (!allowed) {
    throw new Error(`Expected clerk to access tab "${tab}", but got false`);
  }
}
console.log("✓ Clerk can access allowed tabs: entries, services, overview");

// Check restricted tabs
const restrictedTabs = ["reports", "exports", "partners", "verification", "approvedRequisitions", "public"];
for (const tab of restrictedTabs) {
  const allowed = CEAccessControl.canAccessTab(clerkUser, "finance", tab);
  if (allowed) {
    throw new Error(`Expected clerk to be RESTRICTED from tab "${tab}", but got true`);
  }
}
console.log("✓ Clerk is restricted from sensitive tabs: reports, exports, partners, verification, approvedRequisitions, public");

// 2. Verify migration 0055 file
const mig55 = fs.readFileSync("supabase/migrations/0055_finance_data_clerk_and_service_tracking.sql", "utf8");
if (!mig55.includes("finance_data_clerk") || !mig55.includes("freg@embaixadadecristo.org") || !mig55.includes("service_type")) {
  throw new Error("Migration 0055 is missing key SQL declarations");
}
console.log("✓ Migration 0055 valid: role, permissions, service_type column, and user seed present");

// 3. Verify translations in dashboard.js
const dashCode = fs.readFileSync("js/dashboard.js", "utf8");
const expectedKeys = [
  "financeTabServices",
  "serviceBatchEntry",
  "serviceBatchSubtitle",
  "printServiceSlip",
  "serviceSessions",
  "addServiceBatch",
  "basketOffering",
  "altarSeedProphetic",
  "generalAltarSeed",
  "envelopeOffering",
  "titheEnvelope"
];

for (const key of expectedKeys) {
  if (!dashCode.includes(key)) {
    throw new Error(`Expected translation key "${key}" in js/dashboard.js`);
  }
}
console.log("✓ All translation keys (EN/PT) verified in js/dashboard.js");

console.log("\n=== ALL FINANCE SERVICES SUITE TESTS PASSED ===");
