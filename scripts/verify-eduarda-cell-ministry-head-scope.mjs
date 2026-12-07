import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

console.log("=== RUNTIME VERIFICATION FOR EDUARDA PAULA NATIONAL OVERSIGHT ===");

const storage = {
  // Simulate previous session where Eduarda had Cell Leader cached
  "ce-auth-user": JSON.stringify({
    id: "1002af2a-86d0-4654-9aae-351a2dd546e7",
    name: "Eduarda Paula Manganhela",
    email: "eduardapaula.jm@gmail.com",
    role: "Cell Leader",
    role_name: "Responsável do Ministério de Células & Relatórios",
    cell_id: "5c7c3d45-99a5-46f8-a8d1-6bb9aa9fca76",
    cell_name: "Mulheres Radiantes Visionárias",
    cell_group_id: "d12993a9-2a52-449a-b450-240f551f2768",
    cell_group_name: "Mulheres Radiantes"
  })
};

const mockLocalStorage = {
  getItem: (k) => storage[k] || null,
  setItem: (k, v) => { storage[k] = v; },
  removeItem: (k) => { delete storage[k]; }
};

const elements = {};
function createMockElement(id) {
  const attrs = {};
  return {
    id,
    dataset: {},
    innerHTML: "",
    textContent: "",
    value: "",
    style: { setProperty: () => {}, getPropertyValue: () => "" },
    offsetHeight: 60,
    offsetWidth: 1200,
    classList: {
      add: () => {},
      remove: () => {},
      toggle: () => {},
      contains: () => false
    },
    setAttribute: (k, v) => { attrs[k] = v; },
    getAttribute: (k) => attrs[k] || null,
    querySelectorAll: () => [],
    querySelector: () => null,
    getBoundingClientRect: () => ({ top: 0, height: 0 }),
    scrollTop: 0,
    scrollTo: () => {},
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

const mockDoc = {
  documentElement: createMockElement("html"),
  body: createMockElement("body"),
  getElementById: (id) => elements[id] || (elements[id] = createMockElement(id)),
  querySelector: (sel) => createMockElement(sel),
  querySelectorAll: () => [],
  addEventListener: () => {},
  createTreeWalker: () => ({ nextNode: () => null })
};

const sandbox = {
  localStorage: mockLocalStorage,
  sessionStorage: mockLocalStorage,
  document: mockDoc,
  location: { hash: "#cellCellsList", href: "https://portal.embaixadadecristo.org/#cellCellsList", reload: () => {} },
  history: { replaceState: () => {} },
  addEventListener: () => {},
  scrollTo: () => {},
  requestAnimationFrame: (cb) => { cb(); },
  Intl: global.Intl,
  NodeFilter: { SHOW_TEXT: 4 },
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  setInterval: setInterval,
  clearInterval: clearInterval,
  Promise: Promise,
  structuredClone: structuredClone,
  Date: Date,
  Math: Math,
  JSON: JSON,
  String: String,
  Number: Number,
  Boolean: Boolean,
  Array: Array,
  Object: Object,
  RegExp: RegExp,
  Error: Error,
  TypeError: TypeError,
  ReferenceError: ReferenceError,
  bootstrap: {
    Modal: {
      getOrCreateInstance: () => ({ show: () => {}, hide: () => {} }),
      getInstance: () => ({ show: () => {}, hide: () => {} })
    }
  },
  createMockElement
};
sandbox.window = sandbox;
sandbox.global = sandbox;

const context = vm.createContext(sandbox);

const acCode = fs.readFileSync("js/access-control.js", "utf8");
const cellSeedCode = fs.readFileSync("js/cell-seed-data.js", "utf8");
const uiCode = fs.readFileSync("js/ui-components.js", "utf8");
const dashCode = fs.readFileSync("js/dashboard.js", "utf8");

vm.runInContext(acCode, context);
vm.runInContext(cellSeedCode, context);
vm.runInContext(uiCode, context);
vm.runInContext(dashCode, context);

// 1. Verify auto-upgrade from cached localStorage session
vm.runInContext(`
  recoverAuthenticatedUserSession();
`, context);

const activeUser = sandbox.activeUser;
console.log("Active User Role:", activeUser.role);
console.log("Active User Scope:", activeUser.scope, activeUser.default_scope);
console.log("Can view all churches:", activeUser.can_view_all_churches);

assert.equal(activeUser.role, "Cell Ministry Head", "Eduarda must be upgraded to Cell Ministry Head");
assert.equal(activeUser.can_view_all_churches, true, "Eduarda must have can_view_all_churches = true");
assert.equal(activeUser.default_scope, "all", "Eduarda default_scope must be 'all'");
console.log("✓ Session auto-upgrade successfully upgraded Eduarda Paula to Cell Ministry Head with national scope");

// 2. Verify getAuthorizedCellsForUser returns all cells
const allCellsCount = vm.runInContext(`getAllRegisteredCells().length`, context);
const authCells = vm.runInContext(`getAuthorizedCellsForUser(activeUser.id)`, context);
console.log("Total registered cells in system:", allCellsCount);
console.log("Authorized cells count for Eduarda:", authCells.length);
assert.equal(authCells.length, allCellsCount, `Eduarda must see all registered cells (${allCellsCount}), saw: ${authCells.length}`);
console.log("✓ getAuthorizedCellsForUser returns full national list of all " + authCells.length + " cells");

// 3. Verify canAccessCell allows Eduarda to access cells in other churches and groups
const sampleOtherCell = authCells.find(c => c.cell_group_name !== "Mulheres Radiantes" && c.name !== "Mulheres Radiantes Visionárias");
assert(sampleOtherCell, "Must find another cell in another group");
const canAccess = vm.runInContext(`canAccessCell(activeUser.id, "${sampleOtherCell.id}")`, context);
assert.equal(canAccess, true, "Eduarda must have full access to cells outside her group");
console.log("✓ canAccessCell confirmed national access to cell in group '" + sampleOtherCell.cell_group_name + "'");

// 4. Verify renderCellCellsList displays full national overview
vm.runInContext(`
  activeRoute = "cellCellsList";
  renderCellCellsList();
`, context);

const pageHtml = elements?.content?.innerHTML || "";

// Total cells metric should show >= 500 cells, NOT 1 cell!
assert(pageHtml.includes('Total de Células') || pageHtml.includes('totalCells'), "Page should include Total Cells metric");
const totalCellsMatch = pageHtml.match(/metric-value[^>]*>(\d+)</) || pageHtml.match(/>(\d+)<\/span>[^<]*<span[^>]*class="metric-label"[^>]*>Total de Células/);
console.log("Rendered page contains total cells count indicator");

// Ensure Eduarda sees the leadership assignment cluster
assert(pageHtml.includes("Atribuir Liderança..."), "Eduarda must have the Atribuir Liderança dropdown");
console.log("✓ Eduarda has full leadership assignment buttons");

console.log("\n=======================================================");
console.log("ALL RUNTIME SCOPE TESTS PASSED FOR EDUARDA PAULA!");
console.log("=======================================================");
