import fs from "fs";
import path from "path";
import vm from "vm";
import assert from "assert";

const projectRoot = path.resolve(".");

const elements = new Map();
function makeElement(id) {
  const el = {
    id,
    value: "",
    innerHTML: "",
    textContent: "",
    classList: {
      add: () => {},
      remove: () => {},
      toggle: () => {},
      contains: () => false
    },
    querySelectorAll: (sel) => [],
    querySelector: (sel) => null,
    setAttribute: (k, v) => {},
    getAttribute: (k) => null,
    addEventListener: () => {},
    removeEventListener: () => {},
    toggleAttribute: () => {},
    style: {}
  };
  return el;
}

const context = {
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  Date,
  Math,
  String,
  Number,
  Boolean,
  Array,
  Object,
  RegExp,
  Map,
  Set,
  Error,
  JSON,
  structuredClone: typeof structuredClone !== "undefined" ? structuredClone : (obj) => JSON.parse(JSON.stringify(obj)),
  navigator: { userAgent: "Mozilla/5.0" },
  location: { hash: "#cell-report-submit", href: "http://localhost:3000/#cell-report-submit" },
  history: { replaceState: () => {}, pushState: () => {} },
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {}
  },
  sessionStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  },
  document: {
    getElementById: (id) => {
      if (!elements.has(id)) elements.set(id, makeElement(id));
      return elements.get(id);
    },
    querySelector: (sel) => {
      if (!elements.has(sel)) elements.set(sel, makeElement(sel));
      return elements.get(sel);
    },
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
    documentElement: {
      lang: "pt",
      dataset: {},
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      style: { setProperty: () => {}, getPropertyValue: () => "" },
      setAttribute: () => {},
      getAttribute: () => null
    }
  },
  addEventListener: () => {},
  removeEventListener: () => {}
};
context.window = context;
context.globalThis = context;

vm.createContext(context);

// 1. Load cell-seed-data.js
const cellSeedCode = fs.readFileSync(path.join(projectRoot, "js/cell-seed-data.js"), "utf8");
vm.runInContext(cellSeedCode, context);

// 2. Load supabase bundle
const supabaseBundleCode = fs.readFileSync(path.join(projectRoot, "js/supabase-bundle.js"), "utf8");
vm.runInContext(supabaseBundleCode, context);

// 3. Load cell-ministry-data-bridge.js
const cellBridgeCode = fs.readFileSync(path.join(projectRoot, "js/cell-ministry-data-bridge.js"), "utf8");
vm.runInContext(cellBridgeCode, context);

// 4. Load dashboard.js
const dashboardCode = fs.readFileSync(path.join(projectRoot, "js/dashboard.js"), "utf8");
vm.runInContext(dashboardCode, context);

console.log("=== Testing Pioneiros Change Cell Leader (Gilberto Baúle) ===");

// TEST 1: Verify REAL_CELLS_REGISTRY
const cellId = "17de71f5-1926-4b34-8cc6-4c690c3c0262";
const seedCell = context.REAL_CELLS_REGISTRY?.find((c) => c.id === cellId);
assert(seedCell, "Pioneiros Change exists in REAL_CELLS_REGISTRY");
console.log(`[TEST 1] REAL_CELLS_REGISTRY leader: '${seedCell.leader_name}', phone: '${seedCell.leader_phone}'`);
assert.strictEqual(seedCell.leader_name, "Gilberto Baúle", "REAL_CELLS_REGISTRY leader_name is 'Gilberto Baúle'");
assert.notStrictEqual(seedCell.leader_name, "Aminata Chivinda", "leader_name is NOT 'Aminata Chivinda'");

// TEST 2: Verify getCellLeaderDetails
const leaderDetails = context.getCellLeaderDetails(seedCell);
console.log(`[TEST 2] getCellLeaderDetails: name='${leaderDetails.name}', phone='${leaderDetails.phone}'`);
assert.strictEqual(leaderDetails.name, "Gilberto Baúle", "getCellLeaderDetails returns 'Gilberto Baúle'");
assert.notStrictEqual(leaderDetails.name, "Aminata Chivinda", "getCellLeaderDetails is NOT 'Aminata Chivinda'");

// TEST 3: Verify leaders in state.cellLeadership.leaders
const stateLeader = (context.state.cellLeadership?.leaders || []).find((l) => l.cell_id === cellId || l.celula === "Pioneiros Change");
assert(stateLeader, "Leader for Pioneiros Change exists in state.cellLeadership.leaders");
console.log(`[TEST 3] state.cellLeadership leader: '${stateLeader.nome_completo || stateLeader.full_name}'`);
assert.strictEqual(stateLeader.nome_completo, "Gilberto Baúle");
assert.notStrictEqual(stateLeader.nome_completo, "Aminata Chivinda");

// TEST 4: Verify state.users contains Gilberto Baúle
const gilbertoUser = (context.state.users || []).find((u) => u.id === "u-gilberto-baule-001" || u.cell_id === cellId);
assert(gilbertoUser, "Gilberto Baúle exists in state.users");
console.log(`[TEST 4] state.users: '${gilbertoUser.name}' (role: ${gilbertoUser.role})`);
assert.strictEqual(gilbertoUser.name, "Gilberto Baúle");
assert.strictEqual(gilbertoUser.cell_id, cellId);

// TEST 5: Verify renderPublicCellReportForm for Gilberto Baúle authenticated
context.gilbertoUser = gilbertoUser;
vm.runInContext("activeUser = gilbertoUser; window.activeUser = gilbertoUser; isUserAuthenticated = true; window.isUserAuthenticated = true;", context);
const authCells = context.getAuthorizedCellsForUser(gilbertoUser.id);
console.log(`[TEST 5] Authorized cells for Gilberto: count=${authCells.length}, names=${authCells.map(c => c.name || c.cell_name).join(", ")}`);
console.log(`[TEST 5] isCellLeaderOrAssistant:`, context.isCellLeaderOrAssistant(gilbertoUser));
console.log(`[TEST 5] hasCellReportPermission:`, context.hasCellReportPermission("cell_reports.create_own"));

try {
  context.renderPublicCellReportForm();
} catch (err) {
  console.error("[TEST 5] Error calling renderPublicCellReportForm:", err);
}

const publicCellReportView = context.document.getElementById("publicCellReportView");
const reportHtml = publicCellReportView?.innerHTML || "";
console.log(`[TEST 5] reportHtml length:`, reportHtml.length);
if (reportHtml.length > 0) {
  console.log(`[TEST 5] reportHtml snippet:`, reportHtml.slice(0, 300));
} else {
  console.log(`[TEST 5] publicCellReportView keys:`, Object.keys(publicCellReportView || {}));
}
assert(reportHtml.includes("Gilberto Baúle"), "Public report form includes 'Gilberto Baúle'");
assert(!reportHtml.includes("Aminata Chivinda"), "Public report form DOES NOT include 'Aminata Chivinda'");
console.log("[TEST 5] ✓ Public report form renders with Gilberto Baúle as leader and NOT Aminata Chivinda");

// TEST 6: Action plan in cellLeadership
const actionPlan = (context.state.cellLeadership?.actionPlans || []).find((ap) => ap.cell_id === cellId);
if (actionPlan) {
  console.log(`[TEST 6] Action plan for Pioneiros Change leader: '${actionPlan.leader_name}'`);
  assert.strictEqual(actionPlan.leader_name, "Gilberto Baúle");
  assert.notStrictEqual(actionPlan.leader_name, "Aminata Chivinda");
}

// TEST 7: Legacy public mode cell selection leader resolution
const pioneirosChangeCell = (context.state.cellRegistry || []).find((c) => c.id === cellId);
assert(pioneirosChangeCell, "Pioneiros Change found in state.cellRegistry");
const details = context.getCellLeaderDetails(pioneirosChangeCell);
console.log(`[TEST 7] getCellLeaderDetails for cellRegistry item: name='${details.name}', phone='${details.phone}'`);
assert.strictEqual(details.name, "Gilberto Baúle");
assert.notStrictEqual(details.name, "Aminata Chivinda");

console.log("\nALL TESTS PASSED SUCCESSFULLY! ✓");
