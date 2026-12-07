import fs from "node:fs";
import assert from "node:assert";

console.log("=== Testing Cell Leadership Assignment Controls ===");

const dashboardSrc = fs.readFileSync("js/dashboard.js", "utf8");
const uiComponentsSrc = fs.readFileSync("js/ui-components.js", "utf8");

// 1. DataCard support extraHtml
assert.ok(uiComponentsSrc.includes("extraHtml = \"\""), "DataCard must accept extraHtml");
assert.ok(uiComponentsSrc.includes("${extraHtml || \"\"}"), "DataCard must render extraHtml");
console.log("✓ js/ui-components.js DataCard supports extraHtml");

// 2. canAssignCellLeadership & isCellMinistryHeadUser helpers
assert.ok(dashboardSrc.includes("function isCellMinistryHeadUser("), "dashboard.js must have isCellMinistryHeadUser");
assert.ok(dashboardSrc.includes("function canAssignCellLeadership("), "dashboard.js must have canAssignCellLeadership");
console.log("✓ canAssignCellLeadership and isCellMinistryHeadUser helpers exist");

// 3. renderCellCard renders leadership block & assignment buttons
assert.ok(dashboardSrc.includes("leadershipExtraHtml"), "renderCellCard must generate leadershipExtraHtml");
assert.ok(dashboardSrc.includes("data-action=\"assign-cell-role\" data-cell-id=\"${escapeAttr(cell.id)}\" data-role=\"Cell Leader\""), "renderCellCard must render assign Cell Leader button");
assert.ok(dashboardSrc.includes("data-action=\"assign-cell-role\" data-cell-id=\"${escapeAttr(cell.id)}\" data-role=\"Cell Assistant\""), "renderCellCard must render assign Cell Assistant button");
assert.ok(dashboardSrc.includes("data-action=\"assign-cell-role\" data-cell-id=\"${escapeAttr(cell.id)}\" data-role=\"Cell Follow-up Head\""), "renderCellCard must render assign Cell Follow-up Head button");
console.log("✓ renderCellCard renders leadership triad with direct assignment buttons");

// 4. renderCellCellsList top action cluster has Atribuir Liderança dropdown
assert.ok(dashboardSrc.includes("Atribuir Liderança..."), "renderCellCellsList must include Atribuir Liderança dropdown in action cluster");
assert.ok(dashboardSrc.includes('data-action="open-assign-leadership-modal" data-role="Cell Leader"'), "Dropdown must have option for Cell Leader");
assert.ok(dashboardSrc.includes('data-action="open-assign-leadership-modal" data-role="Cell Assistant"'), "Dropdown must have option for Cell Assistant");
assert.ok(dashboardSrc.includes('data-action="open-assign-leadership-modal" data-role="Cell Follow-up Head"'), "Dropdown must have option for Cell Follow-up Head");
console.log("✓ renderCellCellsList top action cluster contains Atribuir Liderança dropdown");

// 5. Table view in renderCellCellsList has leadership assignment dropdown
assert.ok(dashboardSrc.includes("canAssignCellLeadership(item) ? `"), "Table view must render assignment dropdown if canAssignCellLeadership");
console.log("✓ Table view in renderCellCellsList includes Atribuir dropdown for authorized users");

// 6. Supervision drawer renders all 3 leadership roles and assignment buttons
assert.ok(dashboardSrc.includes("Responsável de Follow-Up"), "Supervision drawer must render Responsável de Follow-Up");
assert.ok(dashboardSrc.includes("data-role=\"Cell Follow-up Head\""), "Supervision drawer must render button for Follow-Up Head");
console.log("✓ Supervision drawer displays leadership triad with assignment buttons");

// 7. View modal for cellRegistry has leadership assignment controls
assert.ok(dashboardSrc.includes("assignLeadershipBtn"), "openView must include assignLeadershipBtn for cellRegistry");
console.log("✓ openView modal includes assign leadership dropdown");

// 8. Global click listener handles assign-cell-role and open-assign-leadership-modal
assert.ok(dashboardSrc.includes("data-action=\"assign-cell-role\"") && dashboardSrc.includes("open-assign-leadership-modal"), "Global click listener must support assign-cell-role and open-assign-leadership-modal");
console.log("✓ Global click listener recognizes assignment actions");

console.log("\nALL VERIFICATIONS PASSED!");
