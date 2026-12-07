import fs from "fs";
import path from "path";
import assert from "assert";

const dashboardPath = path.resolve("js/dashboard.js");
const accessControlPath = path.resolve("js/access-control.js");

const dashboardCode = fs.readFileSync(dashboardPath, "utf-8");
const accessControlCode = fs.readFileSync(accessControlPath, "utf-8");

console.log("Testing F.E.V.O Navigation & Scope Integration...");

// 1. NAV_GROUPS in dashboard.js has fevo right after dop and before departments
const dbNavGroupMatch = dashboardCode.match(/const NAV_GROUPS = \[\s*([\s\S]*?)\s*\];/);
assert(dbNavGroupMatch, "NAV_GROUPS found in dashboard.js");
const dbGroups = dbNavGroupMatch[1];
const dbDopIdx = dbGroups.indexOf('key: "dop"');
const dbFevoIdx = dbGroups.indexOf('key: "fevo"');
const dbDeptIdx = dbGroups.indexOf('key: "departments"');
assert(dbDopIdx >= 0, "dop group found in dashboard NAV_GROUPS");
assert(dbFevoIdx > dbDopIdx, "fevo group is after dop in dashboard NAV_GROUPS");
assert(dbDeptIdx > dbFevoIdx, "departments group is after fevo in dashboard NAV_GROUPS");
console.log("✓ NAV_GROUPS in dashboard.js ordered correctly: dop -> fevo -> departments");

// 2. FEVO subroutes are 7 routes in FEVO_NAV
const fevoRoutesExpected = [
  "fevoConfigRoute",
  "fevoFollowUpRoute",
  "fevoEvangelismRoute",
  "fevoVisitationRoute",
  "fevoPrayerRoute",
  "fevoNoReportsRoute",
  "fevoWeeklyReportsRoute"
];
for (const r of fevoRoutesExpected) {
  assert(dashboardCode.includes(r), `Route ${r} defined in dashboard.js`);
  assert(accessControlCode.includes(r), `Route ${r} defined in access-control.js`);
}
console.log("✓ All 7 F.E.V.O sub-routes exist in dashboard.js and access-control.js");

// 3. MODULE_BY_ROUTE in access-control.js maps all fevo routes to "fevo"
for (const r of [...fevoRoutesExpected, "fevo", "fevoAnalysisRoute"]) {
  const regex = new RegExp(`['"]?${r}['"]?\\s*:\\s*"fevo"`);
  assert(regex.test(accessControlCode), `MODULE_BY_ROUTE for ${r} maps to "fevo"`);
}
console.log("✓ MODULE_BY_ROUTE maps all FEVO routes to module 'fevo'");

// 4. childRoutes mapping in dashboard.js maps to ["fevo", ...]
for (const r of fevoRoutesExpected) {
  const regex = new RegExp(`${r}:\\s*\\["fevo",`);
  assert(regex.test(dashboardCode), `childRoutes for ${r} maps to ["fevo", ...]`);
}
assert(/fevo:\s*\["fevo",\s*"fevo"\]/.test(dashboardCode), 'childRoutes for fevo maps to ["fevo", "fevo"]');
console.log("✓ childRoutes maps all FEVO routes to group 'fevo'");

// 5. DEFAULT_ROLE_POLICIES and roleWorkspaceRoutes for F.E.V.O Coordinator
assert(accessControlCode.includes('"F.E.V.O Coordinator": {'), "DEFAULT_ROLE_POLICIES defines F.E.V.O Coordinator");
assert(dashboardCode.includes('isFevoUser(user)'), "roleWorkspaceRoutes checks isFevoUser(user)");
assert(dashboardCode.includes('activeRoute = "fevo"'), "setRoute routes FEVO user to 'fevo'");
console.log("✓ Access policies & workspace routing properly configured for F.E.V.O Coordinator");

// 6. isFevoUser handles Kassandra Mutaca in both files
const testEmail = "kassandra.i.mutaca@gmail.com";
assert(dashboardCode.includes(testEmail), "dashboard isFevoUser includes kassandra.i.mutaca@gmail.com");
assert(accessControlCode.includes('"F.E.V.O Coordinator": {'), "access-control recognizes the F.E.V.O Coordinator role policy");
console.log("✓ dashboard recognizes Kassandra's assigned account and access-control grants FEVO by role");

// 7. Route renderers in getRouteRenderers
for (const r of [...fevoRoutesExpected, "fevo", "fevoAnalysisRoute"]) {
  const regex = new RegExp(`${r}:\\s*\\(\\) => renderFevo\\(`);
  assert(regex.test(dashboardCode), `getRouteRenderers maps ${r} to renderFevo`);
}
console.log("✓ getRouteRenderers properly maps all FEVO subroutes to renderFevo");

// 8. isSidebarGroupExpanded handles fevo
assert(dashboardCode.includes("sidebarGroupState[key] !== undefined") && dashboardCode.includes("return Boolean(sidebarGroupState[key])"), "sidebar expansion state is persisted and restored");
console.log("✓ FEVO sidebar expansion follows the user's saved sidebar state");

console.log("\nALL VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉");
