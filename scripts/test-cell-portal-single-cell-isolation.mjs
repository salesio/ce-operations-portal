import fs from 'node:fs';

console.log("================================================================================");
console.log("TEST: CELL PORTAL CELL-LEVEL DATA ISOLATION VERIFICATION");
console.log("================================================================================");

const cellSeedCode = fs.readFileSync('js/cell-seed-data.js', 'utf8');
const dashboardCode = fs.readFileSync('js/dashboard.js', 'utf8');

const elements = new Map();
function makeElement(id) {
  return {
    id,
    innerHTML: '',
    textContent: '',
    classList: {
      add: () => {},
      remove: () => {},
      toggle: () => {},
      contains: () => false
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    setAttribute: () => {},
    getAttribute: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
    style: {}
  };
}

globalThis.window = globalThis;
globalThis.navigator = { userAgent: 'Mozilla/5.0' };
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.NodeFilter = { SHOW_TEXT: 4, FILTER_ACCEPT: 1 };
globalThis.document = {
  getElementById: (id) => {
    if (!elements.has(id)) elements.set(id, makeElement(id));
    return elements.get(id);
  },
  querySelector: (sel) => makeElement(sel),
  querySelectorAll: () => [],
  createTreeWalker: () => ({ nextNode: () => null }),
  addEventListener: () => {},
  removeEventListener: () => {},
  documentElement: { lang: 'pt', dataset: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false }, style: { setProperty: () => {}, getPropertyValue: () => '' }, setAttribute: () => {}, getAttribute: () => null }
};

globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {}
};

globalThis.history = {
  replaceState: () => {},
  pushState: () => {}
};

globalThis.bootstrap = {
  Modal: {
    getInstance: () => ({ hide: () => {}, show: () => {} })
  }
};

globalThis.location = {
  hash: '#cellPortal',
  pathname: '/'
};

// Execute cell-seed-data.js
eval(cellSeedCode);

// Evaluate dashboard.js
try {
  eval(dashboardCode);
  console.log("✓ dashboard.js evaluated successfully.");
} catch (e) {
  console.error("Error evaluating dashboard.js:", e);
  process.exit(1);
}

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
  }
}

// -----------------------------------------------------------------------------
// TEST CASE 1: Single Cell Leader (Irmão Gilberto Baúle - Pioneiros Change)
// -----------------------------------------------------------------------------
console.log("\n[TEST 1] Single Cell Leader: Pioneiros Change (Irmão Gilberto Baúle)");

const cellLeaderUser = {
  id: "u-gilberto-baule-001",
  name: "Irmão Gilberto Baúle",
  email: "pioneiros.change@embaixadadecristo.org",
  role: "Cell Leader",
  cell_id: "17de71f5-1926-4b34-8cc6-4c690c3c0262", // Pioneiros Change
  cell_name: "Pioneiros Change",
  cell_group_id: "ef444bdd-cac5-4f0e-89f8-08d37e97a947", // Pioneiro group
  church_id: "a1111111-1111-4111-8111-111111111101",
  permissions: ["cell_portal.view", "cell_portal.view_members"]
};

window.activeUser = cellLeaderUser;
window.isUserAuthenticated = true;
window.state.users = [cellLeaderUser];

// Reset cellPortalPageState
window.cellPortalPageState.cellId = "17de71f5-1926-4b34-8cc6-4c690c3c0262";
window.cellPortalPageState.cellGroupId = "ef444bdd-cac5-4f0e-89f8-08d37e97a947";


const authCells = window.getAuthorizedCellsForUser(cellLeaderUser.id);

assert(authCells.length === 1, `Authorized cells count is strictly 1 (got ${authCells.length})`);
assert(String(authCells[0]?.id) === "17de71f5-1926-4b34-8cc6-4c690c3c0262", `Authorized cell is strictly 'Pioneiros Change' (got ${authCells[0]?.name || authCells[0]?.cell_name})`);

const canAccessOwnCell = window.canAccessCell(cellLeaderUser.id, "17de71f5-1926-4b34-8cc6-4c690c3c0262");
assert(canAccessOwnCell === true, "canAccessCell allows access to own cell (Pioneiros Change)");

const canAccessOtherCellInGroup = window.canAccessCell(cellLeaderUser.id, "7801e558-0932-464b-8755-95510ef83073"); // Pioneiros Sub Grace
assert(canAccessOtherCellInGroup === false, "canAccessCell BLOCKS access to other cell in same group (Pioneiros Sub Grace)");

// Attempt to tamper with cellPortalPageState to another cell
window.cellPortalPageState.cellId = "7801e558-0932-464b-8755-95510ef83073";
window.renderCellLeaderPortal();
const renderedHtml = document.getElementById("content").innerHTML;

assert(window.cellPortalPageState.cellId === "17de71f5-1926-4b34-8cc6-4c690c3c0262", "cellPortalPageState.cellId was automatically restored to leader's assigned cell");
assert(!renderedHtml.includes("cell-portal-group-supervision"), "Section #cell-portal-group-supervision is NOT rendered for single cell leader");
assert(!renderedHtml.includes("Células no Grupo"), "'Células no Grupo' KPI is NOT displayed for single cell leader");
assert(!renderedHtml.includes("Total Membros (Grupo)"), "'Total Membros (Grupo)' KPI is NOT displayed for single cell leader");
assert(!renderedHtml.includes("data-cell-portal-cell"), "Dropdown <select data-cell-portal-cell> is NOT rendered for single cell leader");
assert(renderedHtml.includes("PORTAL DO LÍDER DE CÉLULA"), "Eyebrow correctly says 'PORTAL DO LÍDER DE CÉLULA'");
assert(renderedHtml.includes("1 célula(s)"), "Escopo indicates strictly '1 célula(s)'");

// -----------------------------------------------------------------------------
// TEST CASE 2: Single Cell Leader from different group: Diplomatas Victory (Group Diplomatas)
// -----------------------------------------------------------------------------
console.log("\n[TEST 2] Single Cell Leader: Diplomatas Victory (Group Diplomatas)");

const diplomatasLeaderUser = {
  id: "u-diplomatas-leader-002",
  name: "Irmão Lázaro Diplomatas",
  email: "diplomatas.victory@embaixadadecristo.org",
  role: "Cell Leader",
  cell_id: "2b3a5652-b8be-4c76-8b64-b84200c8bcd4", // Diplomatas Victory
  cell_name: "Diplomatas Victory",
  cell_group_id: "a62f461e-e574-4052-8ef3-a4d0ee0c77c4", // Diplomatas group
  church_id: "a1111111-1111-4111-8111-111111111101",
  permissions: ["cell_portal.view", "cell_portal.view_members"]
};

window.activeUser = diplomatasLeaderUser;
window.state.users = [cellLeaderUser, diplomatasLeaderUser];
window.cellPortalPageState.cellId = "2b3a5652-b8be-4c76-8b64-b84200c8bcd4";
window.cellPortalPageState.cellGroupId = "a62f461e-e574-4052-8ef3-a4d0ee0c77c4";

const authCellsDiplomatas = window.getAuthorizedCellsForUser(diplomatasLeaderUser.id);
assert(authCellsDiplomatas.length === 1, `Diplomatas leader authorized cells count is strictly 1 (got ${authCellsDiplomatas.length})`);
assert(String(authCellsDiplomatas[0]?.id) === "2b3a5652-b8be-4c76-8b64-b84200c8bcd4", `Authorized cell is strictly 'Diplomatas Victory'`);

assert(window.canAccessCell(diplomatasLeaderUser.id, "2b3a5652-b8be-4c76-8b64-b84200c8bcd4") === true, "canAccessCell allows access to own cell (Diplomatas Victory)");
assert(window.canAccessCell(diplomatasLeaderUser.id, "6c53fbb1-02b5-476d-8088-b8db2ddeaa48") === false, "canAccessCell BLOCKS access to sibling cell in same group (Diplomats Victory B)");
assert(window.canAccessCell(diplomatasLeaderUser.id, "17de71f5-1926-4b34-8cc6-4c690c3c0262") === false, "canAccessCell BLOCKS access to other group cell (Pioneiros Change)");

// Attempt to tamper with cellPortalPageState to sibling cell
window.cellPortalPageState.cellId = "6c53fbb1-02b5-476d-8088-b8db2ddeaa48";
window.renderCellLeaderPortal();
const renderedHtmlDiplomatas = document.getElementById("content").innerHTML;

assert(window.cellPortalPageState.cellId === "2b3a5652-b8be-4c76-8b64-b84200c8bcd4", "cellPortalPageState.cellId restored to leader's assigned cell");
assert(!renderedHtmlDiplomatas.includes("cell-portal-group-supervision"), "Section #cell-portal-group-supervision is NOT rendered for Diplomatas leader");
assert(!renderedHtmlDiplomatas.includes("Células no Grupo"), "'Células no Grupo' KPI is NOT displayed for Diplomatas leader");
assert(!renderedHtmlDiplomatas.includes("Total Membros (Grupo)"), "'Total Membros (Grupo)' KPI is NOT displayed for Diplomatas leader");
assert(!renderedHtmlDiplomatas.includes("data-cell-portal-cell"), "Dropdown <select data-cell-portal-cell> is NOT rendered for Diplomatas leader");
assert(renderedHtmlDiplomatas.includes("PORTAL DO LÍDER DE CÉLULA"), "Eyebrow correctly says 'PORTAL DO LÍDER DE CÉLULA'");

// -----------------------------------------------------------------------------
// TEST CASE 3: Cell Group Leader (Supervising Group Pioneiro)
// -----------------------------------------------------------------------------
console.log("\n[TEST 3] Cell Group Leader (Group Pioneiro)");

const groupLeaderUser = {
  id: "u-group-leader-pioneiro",
  name: "Pastor / Diácono Coordenador",
  email: "group.leader@embaixadadecristo.org",
  role: "Cell Group Leader",
  cell_group_id: "ef444bdd-cac5-4f0e-89f8-08d37e97a947", // Pioneiro group
  church_id: "a1111111-1111-4111-8111-111111111101",
  permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.export_summary"]
};

window.activeUser = groupLeaderUser;
window.state.users = [cellLeaderUser, diplomatasLeaderUser, groupLeaderUser];
window.cellPortalPageState.cellGroupId = "ef444bdd-cac5-4f0e-89f8-08d37e97a947";
window.cellPortalPageState.cellId = "17de71f5-1926-4b34-8cc6-4c690c3c0262";

const groupAuthCells = window.getAuthorizedCellsForUser(groupLeaderUser.id);
assert(groupAuthCells.length > 1, `Group Leader authorized cells count > 1 (got ${groupAuthCells.length})`);
assert(window.canAccessCell(groupLeaderUser.id, "17de71f5-1926-4b34-8cc6-4c690c3c0262") === true, "Group Leader can access Pioneiros Change");
assert(window.canAccessCell(groupLeaderUser.id, "7801e558-0932-464b-8755-95510ef83073") === true, "Group Leader can access Pioneiros Sub Grace");

window.renderCellLeaderPortal();
const groupLeaderHtml = document.getElementById("content").innerHTML;

assert(groupLeaderHtml.includes("cell-portal-group-supervision"), "Section #cell-portal-group-supervision IS rendered for Cell Group Leader");
assert(groupLeaderHtml.includes("Células no Grupo"), "'Células no Grupo' KPI IS displayed for Cell Group Leader");
assert(groupLeaderHtml.includes("Total Membros (Grupo)"), "'Total Membros (Grupo)' KPI IS displayed for Cell Group Leader");
assert(groupLeaderHtml.includes("data-cell-portal-cell"), "Dropdown <select data-cell-portal-cell> IS rendered for Cell Group Leader");
assert(groupLeaderHtml.includes("PORTAL DO LÍDER DE GRUPO DE CÉLULAS"), "Eyebrow correctly says 'PORTAL DO LÍDER DE GRUPO DE CÉLULAS'");

// -----------------------------------------------------------------------------
// TEST RESULTS SUMMARY
// -----------------------------------------------------------------------------
console.log("\n================================================================================");
console.log(`TEST SUMMARY: ${passedTests} / ${totalTests} assertions passed.`);
if (passedTests === totalTests) {
  console.log("ALL TESTS PASSED! Strict cell-level isolation verified.");
  process.exit(0);
} else {
  console.error("SOME TESTS FAILED!");
  process.exit(1);
}
