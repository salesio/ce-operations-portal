// scripts/test-local-church-isolation-salma.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

console.log("=== Testing Local Church Isolation (Salma Mussa & Other Local Churches) ===");

// 1. Load js/access-control.js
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

// Sample groups across churches
const mockCellGroups = [
  { id: "grp-sede-1", church_id: "a1111111-1111-4111-8111-111111111101", group_name: "Visionários Main", name: "Visionários Main" },
  { id: "grp-sede-2", church_id: "a1111111-1111-4111-8111-111111111101", group_name: "Diamantes Sede", name: "Diamantes Sede" },
  { id: "grp-choupal-1", church_id: "a1111111-1111-4111-8111-111111111106", group_name: "Choupal Vencedores", name: "Choupal Vencedores" },
  { id: "grp-matola-1", church_id: "a1111111-1111-4111-8111-111111111102", group_name: "Matola Ágape", name: "Matola Ágape" },
  { id: "grp-maxaquene-1", church_id: "ff953bf1-7964-4023-be6e-13b5dc7fd5e3", group_name: "Maxaquene Luz", name: "Maxaquene Luz" }
];

// Sample cells across churches
const mockCells = [
  { id: "cell-sede-1", church_id: "a1111111-1111-4111-8111-111111111101", cell_name: "Célula Bereia Sede", group_id: "grp-sede-1" },
  { id: "cell-sede-2", church_id: "a1111111-1111-4111-8111-111111111101", cell_name: "Célula Betel Sede", group_id: "grp-sede-2" },
  { id: "cell-choupal-1", church_id: "a1111111-1111-4111-8111-111111111106", cell_name: "Célula Graça Choupal", group_id: "grp-choupal-1" },
  { id: "cell-choupal-2", cell_name: "Célula Vida Choupal", group_id: "grp-choupal-1" }, // cell with church derived from group
  { id: "cell-matola-1", church_id: "a1111111-1111-4111-8111-111111111102", cell_name: "Célula Paz Matola", group_id: "grp-matola-1" }
];

// Register globals for cell/group lookups in recordMatchesScope
acContext.window.REAL_CELL_GROUPS = mockCellGroups;
acContext.window.REAL_CELLS_REGISTRY = mockCells;
acContext.getAllRegisteredCellGroups = () => mockCellGroups;
acContext.getAllRegisteredCells = () => mockCells;

// Define Salma Mussa (E.C. Choupal with DOP + Cell Ministry + Cell Reports grants and Cell Group Leader role)
const salmaMussa = {
  id: "salma-choupal-uuid",
  name: "Salma Mussa",
  email: "salma.mussa@choupal.org",
  role: "Cell Group Leader",
  role_name: "Líder de Grupo de Células",
  church_id: "a1111111-1111-4111-8111-111111111106",
  department_permissions: ["dop", "cellMinistry", "cellReports"],
  can_view_all_churches: false,
  scope: "church"
};

// Test 1: Salma Mussa cellGroups filtering via CEAccessControl
const salmaGroups = CEAccessControl.filterDataByScope(mockCellGroups, salmaMussa, "cellReports");
console.log("Salma visible groups count:", salmaGroups.length);
assert.equal(salmaGroups.length, 1, "Salma must only see 1 group (Choupal Vencedores)");
assert.equal(salmaGroups[0].id, "grp-choupal-1", "Salma must see Choupal Vencedores");
console.log("✓ Salma Mussa (Choupal) sees ONLY Choupal cell groups");

// Test 2: Salma Mussa cells filtering via CEAccessControl
const salmaCells = CEAccessControl.filterDataByScope(mockCells, salmaMussa, "cellReports");
console.log("Salma visible cells count:", salmaCells.length);
assert.equal(salmaCells.length, 2, "Salma must see 2 Choupal cells");
assert(salmaCells.every(c => c.id === "cell-choupal-1" || c.id === "cell-choupal-2"), "All visible cells must belong to Choupal");
console.log("✓ Salma Mussa (Choupal) sees ONLY Choupal cells (including cells whose church is resolved via group)");

// Test 3: Local Pastor of Matola with cell permissions
const pastorMatola = {
  id: "pastor-matola-uuid",
  name: "Pastor Matola",
  email: "pastor.matola@ce.org",
  role: "Church Pastor",
  church_id: "church-matola", // using mock slug church-matola
  department_permissions: ["cellMinistry", "cellReports"],
  can_view_all_churches: false
};
const matolaGroups = CEAccessControl.filterDataByScope(mockCellGroups, pastorMatola, "cellMinistry");
assert.equal(matolaGroups.length, 1, "Pastor Matola must only see Matola group");
assert.equal(matolaGroups[0].id, "grp-matola-1", "Pastor Matola sees grp-matola-1");
console.log("✓ Pastor Matola sees ONLY Matola cell groups (using canonical alias mapping)");

// Test 4: Sister Eduarda (National Cell Ministry Head)
const eduardaPaula = {
  id: "1002af2a-86d0-4654-9aae-351a2dd546e7",
  name: "Eduarda Paula",
  email: "eduardapaula.jm@gmail.com",
  role: "Cell Ministry Head",
  can_view_all_churches: true,
  church_id: "a1111111-1111-4111-8111-111111111101"
};
const eduardaGroups = CEAccessControl.filterDataByScope(mockCellGroups, eduardaPaula, "cellReports");
assert.equal(eduardaGroups.length, 5, "Sister Eduarda must see all 5 groups across all churches");
const eduardaCells = CEAccessControl.filterDataByScope(mockCells, eduardaPaula, "cellReports");
assert.equal(eduardaCells.length, 5, "Sister Eduarda must see all 5 cells across all churches");
console.log("✓ Sister Eduarda sees ALL groups and cells nationwide");

// Test 5: Verify scoped() helper behavior in dashboard context
const dashboardCode = fs.readFileSync("js/dashboard.js", "utf8");
assert(dashboardCode.includes("const isNationalCellHead = Boolean("), "dashboard.js must contain isNationalCellHead");
assert(dashboardCode.includes("CEAccessControl.filterDataByScope"), "dashboard.js must defer to CEAccessControl.filterDataByScope");

console.log("\nALL LOCAL CHURCH ISOLATION TESTS PASSED SUCCESSFULLY! ✓");
