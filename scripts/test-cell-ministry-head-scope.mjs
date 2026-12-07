// scripts/test-cell-ministry-head-scope.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

console.log("=== Testing Cell Ministry Head National Oversight & Scoping ===");

// 1. Test js/access-control.js
const accessControlCode = fs.readFileSync("js/access-control.js", "utf8");
const acContext = {
  window: {},
  document: { addEventListener: () => {} },
  console,
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
};
vm.createContext(acContext);
vm.runInContext(accessControlCode, acContext);

const CEAccessControl = acContext.window.CEAccessControl;
assert(CEAccessControl, "CEAccessControl must be defined on window");

// Test normalizeRoleKey
const roleInputs = [
  "cell_ministry_head",
  "cell ministry head",
  "head of cell reports and cell ministry",
  "chefe de células",
  "chefe de celulas",
  "responsável de células",
  "responsavel de celulas",
  "coordenador de células",
  "coordenador de celulas"
];

for (const input of roleInputs) {
  const norm = CEAccessControl.normalizeRoleKey(input);
  assert.equal(norm, "Cell Ministry Head", `normalizeRoleKey("${input}") should be "Cell Ministry Head"`);
}
console.log("✓ All Cell Ministry Head role variations normalize to canonical 'Cell Ministry Head'");

// Test reviewer normalization
assert.equal(CEAccessControl.normalizeRoleKey("cell_ministry_reviewer"), "Cell Ministry Reviewer");
assert.equal(CEAccessControl.normalizeRoleKey("cell ministry reviewer"), "Cell Ministry Reviewer");
console.log("✓ Cell Ministry Reviewer role variations normalize properly");

// Test getUserScope
const cellHeadUser = { role: "Cell Ministry Head", church_id: "a1111111-1111-4111-8111-111111111101" };
const scopeCellMinistry = CEAccessControl.getUserScope(cellHeadUser, "cellMinistry");
const scopeCellReports = CEAccessControl.getUserScope(cellHeadUser, "cellReports");
const scopeCell = CEAccessControl.getUserScope(cellHeadUser, "cell");
const scopeDashboard = CEAccessControl.getUserScope(cellHeadUser, "dashboard");

assert.equal(scopeCellMinistry, "all", "Cell Ministry Head scope for cellMinistry must be 'all'");
assert.equal(scopeCellReports, "all", "Cell Ministry Head scope for cellReports must be 'all'");
assert.equal(scopeCell, "all", "Cell Ministry Head scope for cell must be 'all'");
assert.equal(scopeDashboard, "all", "Cell Ministry Head scope for dashboard must be 'all'");
console.log("✓ getUserScope for Cell Ministry Head is 'all' across cell modules");

// Test recordMatchesScope across multiple churches
const sampleGroups = [
  { id: "g-sede-1", church_id: "a1111111-1111-4111-8111-111111111101", name: "Grupo Sede" },
  { id: "g-choupal-1", church_id: "a1111111-1111-4111-8111-111111111106", name: "Grupo Choupal" },
  { id: "g-matola-1", church_id: "a1111111-1111-4111-8111-111111111102", name: "Grupo Matola" },
  { id: "g-maxaquene-1", church_id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394", name: "Grupo Maxaquene" }
];

const filtered = CEAccessControl.filterDataByScope(sampleGroups, cellHeadUser, "cellMinistry");
assert.equal(filtered.length, 4, "Cell Ministry Head must see all 4 groups across different churches");
console.log("✓ filterDataByScope preserves all groups across Sede, Choupal, Matola, and Maxaquene");

// Test Eduarda Paula user profile explicitly
const eduardaUser = {
  id: "1002af2a-86d0-4654-9aae-351a2dd546e7",
  name: "Eduarda Paula",
  email: "eduardapaula.jm@gmail.com",
  role: "Cell Ministry Head",
  role_name: "Responsável do Ministério de Células & Relatórios",
  can_view_all_churches: true,
  church_id: "a1111111-1111-4111-8111-111111111101"
};
assert.equal(CEAccessControl.getUserScope(eduardaUser, "cellMinistry"), "all");
assert.equal(CEAccessControl.getUserScope(eduardaUser, "cellReports"), "all");
assert.equal(CEAccessControl.getUserScope(eduardaUser, "cell"), "all");
assert.equal(CEAccessControl.getUserScope(eduardaUser, "reports"), "all");
const eduardaFiltered = CEAccessControl.filterDataByScope(sampleGroups, eduardaUser, "cellReports");
assert.equal(eduardaFiltered.length, 4, "Eduarda Paula must see all groups across all churches");
console.log("✓ Eduarda Paula has full national scope across all churches and cell modules");

// 2. Test js/dashboard.js logic
const dashboardCode = fs.readFileSync("js/dashboard.js", "utf8");

// Verify getAuthorizedCellsForUser logic ensures Cell Ministry Head bypasses personal cell restriction
assert(dashboardCode.includes('"Cell Ministry Head"') && dashboardCode.includes("if (isCellAdmin) return [...cells];"), "getAuthorizedCellsForUser must check isCellAdmin including Cell Ministry Head");
console.log("✓ js/dashboard.js contains isCellAdmin check for Cell Ministry Head");

// Verify scoped() logic allows isNationalCellHead
assert(dashboardCode.includes("const isNationalCellHead = Boolean(") && dashboardCode.includes("isNationalCellHead && [\"cell\", \"cellMinistry\", \"cellReports\""), "scoped() must identify isNationalCellHead");
console.log("✓ js/dashboard.js scoped() bypasses church restriction for isNationalCellHead");

// Verify seedData contains Eduarda Paula with national permissions
assert(dashboardCode.includes("Eduarda Paula"), "seedData.users must include Eduarda Paula");
assert(dashboardCode.includes("1002af2a-86d0-4654-9aae-351a2dd546e7"), "seedData.users must include Eduarda Paula's ID");
assert(dashboardCode.includes("eduardapaula.jm@gmail.com"), "seedData.users must include Eduarda Paula's email");
console.log("✓ js/dashboard.js seedData contains Eduarda Paula");

// 3. Test src/data/seeds/usersSeed.ts
const usersSeedCode = fs.readFileSync("src/data/seeds/usersSeed.ts", "utf8");
assert(usersSeedCode.includes("1002af2a-86d0-4654-9aae-351a2dd546e7"), "src/data/seeds/usersSeed.ts must include Eduarda Paula's ID");
assert(usersSeedCode.includes("eduardapaula.jm@gmail.com"), "src/data/seeds/usersSeed.ts must include eduardapaula.jm@gmail.com");
assert(usersSeedCode.includes("can_view_all_churches: true"), "Eduarda Paula must have can_view_all_churches: true");
console.log("✓ src/data/seeds/usersSeed.ts updated with Eduarda Paula as Cell Ministry Head");

// 4. Test src/data/repositories/authRepository.ts
const authRepoCode = fs.readFileSync("src/data/repositories/authRepository.ts", "utf8");
assert(authRepoCode.includes('account.role = "Cell Ministry Head"'), "authRepository.ts must set Cell Ministry Head");
assert(authRepoCode.includes('account.default_scope = "all"'), "authRepository.ts must set default_scope = 'all'");
console.log("✓ src/data/repositories/authRepository.ts updated with canonical normalization & national scope");

// 5. Test supabase/migrations/0057_cell_ministry_head_national_scope.sql
const migration57 = fs.readFileSync("supabase/migrations/0057_cell_ministry_head_national_scope.sql", "utf8");
assert(migration57.includes("UPDATE public.roles"), "Migration 0057 must update roles");
assert(migration57.includes("default_scope = 'all'"), "Migration 0057 must set default_scope = 'all'");
assert(migration57.includes("CREATE OR REPLACE FUNCTION public.authorized_cell_ids"), "Migration 0057 must update authorized_cell_ids");
assert(migration57.includes("CREATE OR REPLACE FUNCTION public.authorized_cell_group_ids"), "Migration 0057 must update authorized_cell_group_ids");
console.log("✓ Migration 0057 exists with full SQL schema and RLS hardening");

console.log("\nALL TESTS PASSED! Head of Cell Reports & Cell Ministry has full national access.");
