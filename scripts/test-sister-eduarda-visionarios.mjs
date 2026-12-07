import assert from "node:assert";
import fs from "node:fs";

// Read dashboard.js and cell-seed-data.js to verify state and seed definitions
const dashboardCode = fs.readFileSync("js/dashboard.js", "utf-8");
const cellSeedCode = fs.readFileSync("js/cell-seed-data.js", "utf-8");

console.log("🔍 Checking Sister Eduarda Paula & Visionários Main configuration...");

// 1. Verify Sister Eduarda in seedData.users in dashboard.js
assert(dashboardCode.includes('id: "1002af2a-86d0-4654-9aae-351a2dd546e7"'), "Sister Eduarda user ID missing in dashboard.js");
assert(dashboardCode.includes('cell_id: "83336c21-1928-4d0c-8284-fcb88b770048"'), "cell_id for Visionários Main missing in dashboard.js user seed");
assert(dashboardCode.includes('cell_name: "Visionários Main"'), "cell_name Visionários Main missing in dashboard.js");
assert(dashboardCode.includes('cell_group_id: "f9f013c8-346f-4567-8911-762379b97d40"'), "cell_group_id for Visionários missing in dashboard.js user seed");
assert(dashboardCode.includes('cell_group_name: "Visionários"'), "cell_group_name Visionários missing in dashboard.js");
console.log("✅ Sister Eduarda seed record in dashboard.js contains Visionários Main and Visionários group.");

// 2. Verify Sister Eduarda in cellLeadership.leaders in dashboard.js
assert(dashboardCode.includes('id: "cl-visionarios-main"'), "cl-visionarios-main missing in cellLeadership.leaders");
assert(dashboardCode.includes('nome_completo: "Eduarda Paula Manganhela"'), "Eduarda Paula missing in cellLeadership.leaders");
console.log("✅ Sister Eduarda has an active leader record in cellLeadership.leaders.");

// 3. Verify Visionários Main in cell-seed-data.js
assert(cellSeedCode.includes('"83336c21-1928-4d0c-8284-fcb88b770048"'), "Visionários Main ID missing in cell-seed-data.js");
assert(cellSeedCode.includes('"leader_name": "Eduarda Paula Manganhela"'), "Leader name Eduarda Paula missing in cell-seed-data.js");
console.log("✅ Visionários Main cell in cell-seed-data.js has Eduarda Paula Manganhela as leader.");

// 4. Verify report form prioritization
assert(dashboardCode.includes("const defaultCell = (activeUser?.cell_id ? authorizedCells.find((c) => String(c.id) === String(activeUser.cell_id)) : null) || authorizedCells[0];"), "Report form defaultCell does not prioritize activeUser.cell_id");
console.log("✅ Weekly report form prioritizes activeUser's assigned cell.");

console.log("🎉 All assertions passed successfully!");
