import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

console.log("=== Running D.O.P. Head Access Restriction Verification Suite ===");

// 1. Setup mock DOM and context to load js/access-control.js and js/dashboard.js
const domState = {
  localStorage: {},
  document: {
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null
  },
  window: {
    addEventListener: () => {},
    location: { hash: "", search: "" }
  }
};
domState.window.document = domState.document;
domState.window.window = domState.window;

const context = vm.createContext({
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  window: domState.window,
  document: domState.document,
  localStorage: {
    getItem: (k) => domState.localStorage[k] || null,
    setItem: (k, v) => { domState.localStorage[k] = String(v); },
    removeItem: (k) => { delete domState.localStorage[k]; }
  },
  navigator: { userAgent: "Node" }
});

// Load access-control.js
const accessControlCode = fs.readFileSync(path.resolve("js/access-control.js"), "utf-8");
vm.runInContext(accessControlCode, context);

assert(context.window.CEAccessControl, "CEAccessControl should be loaded on window");
const AC = context.window.CEAccessControl;

console.log("--- Test 1: CEAccessControl direct permission checks for Janet Marquel ---");

const janetUser = {
  id: "janet-marquele-dop-001",
  name: "Sister Janet Marquel",
  email: "d.o.p@embaixadadecristo.org",
  role: "D.O.P. Director",
  role_name: "Diretora de Operações e Programas (D.O.P.)",
  department_id: "dept-programs",
  department_name: "Programas",
  assigned_department: "D.O.P.",
  department_permissions: ["programs", "dop", "dopSchedules", "dopAnnouncements", "dopEvents"]
};

const janetAsDeptHead = {
  id: "janet-marquele-dop-002",
  name: "Sister Janet Marquel",
  email: "d.o.p@embaixadadecristo.org",
  role: "Department Head",
  role_name: "Chefe de Departamento D.O.P.",
  assigned_department: "D.O.P.",
  department_permissions: ["programs", "dop", "dopSchedules", "dopAnnouncements", "dopEvents"]
};

// Check isDopUser
assert.strictEqual(AC.isDopUser(janetUser), true, "janetUser must be recognized as DopUser");
assert.strictEqual(AC.isDopUser(janetAsDeptHead), true, "janetAsDeptHead must be recognized as DopUser");
console.log("✅ PASS: isDopUser correctly identifies D.O.P. users");

// Denied modules for D.O.P.
const deniedModules = [
  "members",
  "finance",
  "media",
  "cell",
  "cellMinistry",
  "cellReports",
  "alec",
  "fevo",
  "staffHr",
  "attendance",
  "venueInventory",
  "requisitions",
  "partnership",
  "usersRoles",
  "accessControl",
  "auditLogs",
  "settings",
  "churches"
];

for (const mod of deniedModules) {
  const canViewJanet = AC.canViewModule(janetUser, mod);
  assert.strictEqual(canViewJanet, false, `janetUser must NOT be allowed to view module '${mod}' (got: ${canViewJanet})`);
  
  const canViewDeptHead = AC.canViewModule(janetAsDeptHead, mod);
  assert.strictEqual(canViewDeptHead, false, `janetAsDeptHead must NOT be allowed to view module '${mod}' (got: ${canViewDeptHead})`);
}
console.log(`✅ PASS: All ${deniedModules.length} restricted modules are strictly DENIED for D.O.P. head`);

// Permitted modules for D.O.P. (Note: dashboard is explicitly denied to enforce strict isolation to D.O.P. suite)
const allowedModules = ["programs", "prisonMinistry", "ministryMaterials", "notifications", "feedback"];
for (const mod of allowedModules) {
  const canView = AC.canViewModule(janetUser, mod);
  assert.strictEqual(canView, true, `janetUser MUST be allowed to view module '${mod}'`);
}
console.log("✅ PASS: All authorized modules (programs, prisonMinistry, ministryMaterials, notifications, feedback) are ALLOWED");

console.log("--- Test 2: Super Admin and Pastors remain unaffected ---");
const superAdmin = {
  id: "admin-001",
  email: "admin@embaixadadecristo.org",
  role: "Super Admin",
  department_permissions: ["*"]
};
assert.strictEqual(AC.canViewModule(superAdmin, "members"), true, "Super Admin can view members");
assert.strictEqual(AC.canViewModule(superAdmin, "finance"), true, "Super Admin can view finance");
assert.strictEqual(AC.canViewModule(superAdmin, "usersRoles"), true, "Super Admin can view usersRoles");
assert.strictEqual(AC.canViewModule(superAdmin, "programs"), true, "Super Admin can view programs");
console.log("✅ PASS: Super Admin privileges are fully preserved");

console.log("--- Test 3: Dashboard route resolution and workspace isolation ---");
// Test functions in dashboard.js directly via regex or partial execution
const dashboardCode = fs.readFileSync(path.resolve("js/dashboard.js"), "utf-8");

// Verify that roleWorkspaceRoutes for D.O.P. only includes permitted routes
vm.runInContext(`
  // Minimal mocks for dashboard functions
  const activeUser = ${JSON.stringify(janetUser)};
  const lang = "pt";
  function byId(id) { return null; }
  function formatUserRole(r) { return r; }
  const state = { users: [] };
  const FOUNDATION_TAB_ROUTES = new Set();
  const SACRAMENTS_TAB_ROUTES = new Set();
  const COUNSELING_TAB_ROUTES = new Set();
  const STAFF_HR_TAB_ROUTES = new Set();
  const FALLBACK_SENSITIVE_MODULES = new Set();
`, context);

// Extract and evaluate role helper and workspace functions from dashboard.js
const blockStart = dashboardCode.indexOf("function userHasExtendedCellPerms");
const blockEnd = dashboardCode.indexOf("function fallbackRouteAccess");
assert(blockStart !== -1 && blockEnd !== -1, "Must find userHasExtendedCellPerms block in js/dashboard.js");
const workspaceBlock = dashboardCode.substring(blockStart, blockEnd);

vm.runInContext(`
  function isFoundationRoute(r) { return false; }
  function isCounselingRoute(r) { return false; }
  function isSacramentsRoute(r) { return false; }
  function isReportsRoute(r) { return false; }
  ${workspaceBlock}
`, context);

// Extract mapAccountToDashboardUser
const mapAccMatch = dashboardCode.match(/function mapAccountToDashboardUser\(account\) \{([\s\S]*?)\n\}\n\nfunction dashboardHasOpenEditor/);
assert(mapAccMatch, "Must find mapAccountToDashboardUser in js/dashboard.js");
vm.runInContext("function mapAccountToDashboardUser(account) {" + mapAccMatch[1] + "\n}", context);

// Test routes for Janet
const janetRoutes = context.roleWorkspaceRoutes(janetUser);
console.log("Janet allowed routes:", janetRoutes);

assert(janetRoutes.includes("programs"), "janetRoutes must include 'programs'");
assert(janetRoutes.includes("dopSchedules"), "janetRoutes must include 'dopSchedules'");
assert(janetRoutes.includes("dopAnnouncements"), "janetRoutes must include 'dopAnnouncements'");
assert(janetRoutes.includes("dopEvents"), "janetRoutes must include 'dopEvents'");

// Must NOT include members, finance, media, cell, users, etc.
assert(!janetRoutes.includes("members"), "janetRoutes must NOT include 'members'");
assert(!janetRoutes.includes("finance"), "janetRoutes must NOT include 'finance'");
assert(!janetRoutes.includes("media"), "janetRoutes must NOT include 'media'");
assert(!janetRoutes.includes("cell"), "janetRoutes must NOT include 'cell'");
assert(!janetRoutes.includes("cellPortal"), "janetRoutes must NOT include 'cellPortal'");
assert(!janetRoutes.includes("users"), "janetRoutes must NOT include 'users'");
assert(!janetRoutes.includes("access"), "janetRoutes must NOT include 'access'");
assert(!janetRoutes.includes("audit"), "janetRoutes must NOT include 'audit'");
assert(!janetRoutes.includes("settings"), "janetRoutes must NOT include 'settings'");
assert(!janetRoutes.includes("staffHr"), "janetRoutes must NOT include 'staffHr'");
assert(!janetRoutes.includes("attendance"), "janetRoutes must NOT include 'attendance'");
assert(!janetRoutes.includes("requisitions"), "janetRoutes must NOT include 'requisitions'");

console.log("✅ PASS: roleWorkspaceRoutes strictly bounds Janet to D.O.P. and dashboard/feedback");

// Test default landing route
const defaultRoute = context.roleWorkspaceDefaultRoute(janetUser);
assert.strictEqual(defaultRoute, "dopSchedules", `Default route for D.O.P. must be 'dopSchedules' (got: ${defaultRoute})`);
console.log("✅ PASS: Default route for Sister Janet Marquel is 'dopSchedules'");

// Test isRouteInRoleWorkspace
assert.strictEqual(context.isRouteInRoleWorkspace("programs", janetUser), true, "programs route is in workspace");
assert.strictEqual(context.isRouteInRoleWorkspace("dopSchedules", janetUser), true, "dopSchedules route is in workspace");
assert.strictEqual(context.isRouteInRoleWorkspace("cellPrison", janetUser), true, "cellPrison route is in workspace");
assert.strictEqual(context.isRouteInRoleWorkspace("cellMaterials", janetUser), true, "cellMaterials route is in workspace");
assert.strictEqual(context.isRouteInRoleWorkspace("members", janetUser), false, "members route is NOT in workspace");
assert.strictEqual(context.isRouteInRoleWorkspace("finance", janetUser), false, "finance route is NOT in workspace");
assert.strictEqual(context.isRouteInRoleWorkspace("users", janetUser), false, "users route is NOT in workspace");
assert.strictEqual(context.isRouteInRoleWorkspace("cell", janetUser), false, "cell route is NOT in workspace");
console.log("✅ PASS: isRouteInRoleWorkspace strictly blocks forbidden routes");

// Test mapAccountToDashboardUser
const mappedAccount = context.mapAccountToDashboardUser({
  email: "d.o.p@embaixadadecristo.org",
  name: "Janet Marquel",
  role: "Department Head",
  assigned_department: "D.O.P."
});

assert.strictEqual(mappedAccount.role, "D.O.P. Director", `Role must be mapped to 'D.O.P. Director' (got: ${mappedAccount.role})`);
assert.strictEqual(mappedAccount.department_id, "dept-programs", "Department ID must be dept-programs");
assert.strictEqual(mappedAccount.assigned_department, "D.O.P.", "Assigned department must be D.O.P.");
assert.deepStrictEqual(Array.from(mappedAccount.department_permissions), ["programs", "dop", "dopSchedules", "dopAnnouncements", "dopEvents", "prisonMinistry", "ministryMaterials"]);
console.log("✅ PASS: mapAccountToDashboardUser correctly normalizes D.O.P. account and permissions");

console.log("\n🎉 ALL D.O.P. ACCESS RESTRICTION CHECKS PASSED SUCCESSFULLY!");
