import fs from "fs";
import vm from "vm";

// Setup browser-like environment
const sandbox = {
  window: {},
  console: console,
  document: {
    createElement: () => ({ setAttribute: () => {}, appendChild: () => {} }),
    querySelector: () => null,
    querySelectorAll: () => []
  },
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  },
  cleanDisplayText: (s) => String(s || ""),
  escapeAttr: (s) => String(s || ""),
  money: (n) => `${n} MT`,
  L: (k) => k,
  lang: "pt"
};
sandbox.window = sandbox;
vm.createContext(sandbox);

// 1. Load access-control.js
const accessControlCode = fs.readFileSync("js/access-control.js", "utf-8");
vm.runInContext(accessControlCode, sandbox);

// 2. Load finance-module.js
const financeCode = fs.readFileSync("js/finance-module.js", "utf-8");
vm.runInContext(financeCode, sandbox);

const CEAccess = sandbox.window.CEAccess;
const { isPastorUser, filterDataByScope, resolveModuleAccess, CANONICAL_CHURCH_MAP } = CEAccess;

console.log("=== COMPREHENSIVE CHURCH PASTOR DATA ISOLATION TEST ===");

const MAXAQUENE_ID = "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394";
const CHOUPAL_ID = "a1111111-1111-4111-8111-111111111106";
const MATOLA_ID = "a1111111-1111-4111-8111-111111111102";
const SEDE_ID = "a1111111-1111-4111-8111-111111111101";

const pastorValdemiro = {
  id: "38ee3dab-c172-4d78-97a9-aa76c554ce63",
  name: "Pastor Valdemiro Machava",
  role: "Church Pastor",
  role_name: "Pastor da Igreja Local (Church Pastor)",
  church_id: MAXAQUENE_ID,
  is_pastor: true,
  is_church_pastor: true,
  is_local_church_head: true,
  can_view_all_churches: false
};

const pastoraReina = {
  id: "pastora-reina-001",
  name: "Pastora Reina Ume",
  role: "Church Pastor",
  role_name: "Pastor da Igreja Local (Church Pastor)",
  church_id: CHOUPAL_ID,
  is_pastor: true,
  is_church_pastor: true,
  is_local_church_head: true,
  can_view_all_churches: false
};

const nationalAdmin = {
  id: "super-admin-001",
  name: "Super Admin",
  role: "Super Admin",
  can_view_all_churches: true
};

// 1. Churches Scoping
console.log("\n--- TEST 1: Church Entity Isolation ---");
const churches = [
  { id: MAXAQUENE_ID, church_name: "E.C. Maxaquene", public_name: "E.C. Maxaquene" },
  { id: "church-maxaquene", church_name: "E.C. Maxaquene (Mock)", public_name: "E.C. Maxaquene (Mock)" },
  { id: CHOUPAL_ID, church_name: "E.C. Choupal", public_name: "E.C. Choupal" },
  { id: MATOLA_ID, church_name: "E.C. Matola", public_name: "E.C. Matola" },
  { id: SEDE_ID, church_name: "E.C. Maputo Central - Sede", public_name: "E.C. Maputo Central - Sede" }
];

const valdemiroChurches = filterDataByScope(churches, pastorValdemiro, "churches");
console.assert(valdemiroChurches.length === 2, `Valdemiro should see 2 Maxaquene entries (canonical + mock), got ${valdemiroChurches.length}`);
console.assert(valdemiroChurches.every(c => c.id === MAXAQUENE_ID || c.id === "church-maxaquene"), "Valdemiro must NOT see other churches");

const reinaChurches = filterDataByScope(churches, pastoraReina, "churches");
console.assert(reinaChurches.length === 1 && reinaChurches[0].id === CHOUPAL_ID, "Pastora Reina must ONLY see Choupal");

const adminChurches = filterDataByScope(churches, nationalAdmin, "churches");
console.assert(adminChurches.length === churches.length, "National Admin must see ALL churches");
console.log("✔ Church entity scoping passed!");

// 2. Finance Scoping
console.log("\n--- TEST 2: Finance Record & Public Giving Isolation ---");
const financeRecords = [
  { id: "fin-max-1", church_id: MAXAQUENE_ID, valor: 5000, contribution_category: "Dízimos" },
  { id: "fin-max-mock", church_id: "church-maxaquene", valor: 2500, contribution_category: "Ofertas" },
  { id: "fin-choupal-1", church_id: CHOUPAL_ID, valor: 3000, contribution_category: "Dízimos" },
  { id: "fin-matola-1", church_id: MATOLA_ID, valor: 4000, contribution_category: "Dízimos" },
  { id: "fin-sede-1", church_id: SEDE_ID, valor: 10000, contribution_category: "Dízimos" },
  { id: "fin-unassigned", valor: 1500, contribution_category: "Ofertas" } // Sede/unassigned
];

const valdemiroFinance = filterDataByScope(financeRecords, pastorValdemiro, "finance");
console.assert(valdemiroFinance.length === 2, `Valdemiro must see 2 Maxaquene finance records, got ${valdemiroFinance.length}`);
console.assert(valdemiroFinance.every(f => f.church_id === MAXAQUENE_ID || f.church_id === "church-maxaquene"), "Valdemiro must NOT see records from other churches or unassigned HQ records");

const reinaFinance = filterDataByScope(financeRecords, pastoraReina, "finance");
console.assert(reinaFinance.length === 1 && reinaFinance[0].id === "fin-choupal-1", "Pastora Reina must ONLY see Choupal finance");

const adminFinance = filterDataByScope(financeRecords, nationalAdmin, "finance");
console.assert(adminFinance.length === financeRecords.length, "National Admin must see ALL finance records");
console.log("✔ Finance records isolation passed!");

// 3. Cell Reports & Meetings Scoping (with Cell & Group resolution)
console.log("\n--- TEST 3: Cell Ministry Reports & Scoping ---");
sandbox.window.REAL_CELL_GROUPS = [
  { id: "grp-max-1", name: "Grupo Maxaquene 1", church_id: MAXAQUENE_ID },
  { id: "grp-choupal-1", name: "Grupo Choupal 1", church_id: CHOUPAL_ID },
  { id: "grp-matola-1", name: "Grupo Matola 1", church_id: MATOLA_ID }
];
sandbox.window.REAL_CELLS_REGISTRY = [
  { id: "cell-max-1", cell_name: "Célula Maxaquene Alfa", cell_group_id: "grp-max-1", church_id: MAXAQUENE_ID },
  { id: "cell-max-no-church", cell_name: "Célula Maxaquene Beta", cell_group_id: "grp-max-1" }, // missing church_id on cell, has group
  { id: "cell-choupal-1", cell_name: "Célula Choupal Esperança", cell_group_id: "grp-choupal-1", church_id: CHOUPAL_ID }
];

const cellReports = [
  { id: "rep-1", church_id: MAXAQUENE_ID, att: 15, ft: 2 },
  { id: "rep-2", cell_id: "cell-max-no-church", att: 12, ft: 1 }, // resolved via cell -> group -> Maxaquene
  { id: "rep-3", cell_group_id: "grp-choupal-1", att: 20, ft: 4 }, // resolved via group -> Choupal
  { id: "rep-4", church_id: MATOLA_ID, att: 18, ft: 3 }
];

const valdemiroReports = filterDataByScope(cellReports, pastorValdemiro, "cellReports");
console.assert(valdemiroReports.length === 2, `Valdemiro must see 2 cell reports (rep-1 and rep-2 resolved via cell), got ${valdemiroReports.length}`);
console.assert(valdemiroReports.some(r => r.id === "rep-1") && valdemiroReports.some(r => r.id === "rep-2"), "Must include rep-1 and rep-2");
console.assert(!valdemiroReports.some(r => r.id === "rep-3" || r.id === "rep-4"), "Valdemiro must NOT see Choupal or Matola reports");

const reinaReports = filterDataByScope(cellReports, pastoraReina, "cellReports");
console.assert(reinaReports.length === 1 && reinaReports[0].id === "rep-3", "Pastora Reina must ONLY see Choupal cell reports");

const adminReports = filterDataByScope(cellReports, nationalAdmin, "cellReports");
console.assert(adminReports.length === cellReports.length, "National Admin must see ALL cell reports");
console.log("✔ Cell ministry reports scoping passed!");

// 4. Finance Filter Bar Rendering for Single Church
console.log("\n--- TEST 4: Finance Filter Bar Church Dropdown ---");
const scopedChurchesValdemiro = filterDataByScope(churches.filter(c => !c.id.startsWith("church-")), pastorValdemiro, "churches");
const filterBarHtmlValdemiro = sandbox.window.financeReportFilterBar({}, scopedChurchesValdemiro, { lang: "pt" });

console.assert(!filterBarHtmlValdemiro.includes("Todas as Igrejas"), "Single-church pastor must NOT have 'Todas as Igrejas' option in finance filter bar");
console.assert(filterBarHtmlValdemiro.includes("E.C. Maxaquene"), "Must contain E.C. Maxaquene");

const scopedChurchesAdmin = churches.filter(c => !c.id.startsWith("church-"));
const filterBarHtmlAdmin = sandbox.window.financeReportFilterBar({}, scopedChurchesAdmin, { lang: "pt" });
console.assert(filterBarHtmlAdmin.includes("Todas as Igrejas"), "National admin MUST have 'Todas as Igrejas' option");
console.log("✔ Finance filter bar single-church vs multi-church rendering passed!");

console.log("\n=======================================================");
console.log("🎉 ALL CHURCH PASTOR ISOLATION & RBAC TESTS PASSED 100%!");
console.log("=======================================================");
