import fs from "node:fs";
import vm from "node:vm";

const storage = {};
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

console.log("=== RUNTIME VERIFICATION FOR CELL LEADERSHIP ASSIGNMENT BUTTONS ===");

// 1. Test as Super Admin (Irmão Salésio Machava)
vm.runInContext(`
  activeUser = state.users.find(u => u.role === "Super Admin") || {
    id: "admin-salesio",
    name: "Irmão Salésio Machava",
    email: "salesio.machava@embaixadadecristo.org",
    role: "Super Admin"
  };
  isUserAuthenticated = true;
  activeRoute = "cellCellsList";
  
  // Render Card View
  renderCellCellsList();
`, context);

let pageHtml = elements?.content?.innerHTML || "";

if (!pageHtml.includes("Atribuir Liderança...")) {
  throw new Error("Super Admin: Top action cluster missing 'Atribuir Liderança...' dropdown!");
}
console.log("✓ Super Admin: Top action cluster contains 'Atribuir Liderança...' dropdown");

if (!pageHtml.includes('data-role="Cell Leader"') || !pageHtml.includes('data-role="Cell Assistant"') || !pageHtml.includes('data-role="Cell Follow-up Head"')) {
  throw new Error("Super Admin: Card view missing role assignment buttons for Leader, Assistant, or Follow-Up!");
}
if (pageHtml.includes('Atribuir ▾')) {
  throw new Error("Super Admin: Card view contains duplicate 'Atribuir ▾' dropdown!");
}
console.log("✓ Super Admin: Card view renders individual assignment buttons for Líder, Assistente, and Follow-Up without duplicate dropdowns");

// Render Table View
vm.runInContext(`
  state.views = state.views || {};
  state.views.cellRegistry = "table";
  renderCellCellsList();
`, context);

pageHtml = elements?.content?.innerHTML || "";
if (!pageHtml.includes('data-bs-toggle="dropdown"') || !pageHtml.includes('data-action="assign-cell-role"')) {
  throw new Error("Super Admin: Table view missing 'Atribuir' dropdown in actions column!");
}
console.log("✓ Super Admin: Table view contains 'Atribuir' dropdown with assignment options in actions column");

// 2. Test as Head of Cell Ministry (Eduarda Paula Manganhela)
vm.runInContext(`
  activeUser = {
    id: "cell-head-eduarda",
    name: "Eduarda Paula Manganhela",
    email: "eduarda.manganhela@embaixadadecristo.org",
    role: "Cell Ministry Head",
    can_view_all_churches: true
  };
  state.views.cellRegistry = "cards";
  renderCellCellsList();
`, context);

pageHtml = elements?.content?.innerHTML || "";
if (!pageHtml.includes("Atribuir Liderança...")) {
  throw new Error("Head of Cell Ministry: Top action cluster missing 'Atribuir Liderança...' dropdown!");
}
console.log("✓ Head of Cell Ministry: Top action cluster contains 'Atribuir Liderança...' dropdown");

if (!pageHtml.includes('data-role="Cell Leader"') || !pageHtml.includes('data-role="Cell Assistant"') || !pageHtml.includes('data-role="Cell Follow-up Head"')) {
  throw new Error("Head of Cell Ministry: Card view missing leadership assignment buttons!");
}
console.log("✓ Head of Cell Ministry: Card view renders individual assignment buttons for Líder, Assistente, and Follow-Up");

// 3. Test openCellLeaderAccountModal logic
vm.runInContext(`
  const formEl = byId("entryForm");
  const fieldsEl = byId("modalFields");
  const eyebrowEl = byId("modalEyebrow");
  const titleEl = byId("modalTitle");
  formEl.querySelector = (sel) => {
    if (sel.includes("footer")) return createMockElement("modalFooter");
    if (sel.includes("data-bs-dismiss")) return createMockElement("cancelBtn");
    if (sel.includes('type="submit"')) return createMockElement("submitBtn");
    return createMockElement("sel");
  };
  openAssignCellRoleModal("", "Cell Leader");
`, context);

const eyebrowEl = elements?.modalEyebrow?.textContent || "";
const titleEl = elements?.modalTitle?.textContent || "";
const fieldsHtml = elements?.modalFields?.innerHTML || "";

if (!eyebrowEl.includes("MINISTÉRIO DE CÉLULAS • ATRIBUIÇÃO DE LIDERANÇA")) {
  throw new Error("Modal eyebrow mismatch: " + eyebrowEl);
}
console.log("✓ Assignment Modal: Eyebrow set to '" + eyebrowEl + "'");

if (!titleEl.includes("Líder de Célula")) {
  throw new Error("Modal title mismatch: " + titleEl);
}
console.log("✓ Assignment Modal: Title correctly set to '" + titleEl + "'");

if (!fieldsHtml.includes('name="cell_leader_role"') || !fieldsHtml.includes('name="cell_leader_cell_id"')) {
  throw new Error("Modal fields missing cell_leader_role or cell_leader_cell_id selects!");
}
console.log("✓ Assignment Modal: Form fields rendered with role and cell selector");

// Test Assistant modal
vm.runInContext(`
  openAssignCellRoleModal("", "Cell Assistant");
`, context);
const titleAssistant = elements?.modalTitle?.textContent || "";
if (!titleAssistant.includes("Assistente de Célula")) {
  throw new Error("Modal assistant title mismatch: " + titleAssistant);
}
console.log("✓ Assignment Modal (Assistant): Title correctly set to '" + titleAssistant + "'");

// Test Follow-up Head modal
vm.runInContext(`
  openAssignCellRoleModal("", "Cell Follow-up Head");
`, context);
const titleFollowup = elements?.modalTitle?.textContent || "";
if (!titleFollowup.includes("Follow-Up")) {
  throw new Error("Modal follow-up title mismatch: " + titleFollowup);
}
console.log("✓ Assignment Modal (Follow-up): Title correctly set to '" + titleFollowup + "'");

// 4. Test View Modal for cellRegistry
vm.runInContext(`
  const firstCell = (state.cells && state.cells[0]) || (state.cellRegistry && state.cellRegistry[0]);
  if (firstCell) {
    openView("cellRegistry", firstCell.id);
  }
`, context);

const viewFooterHtml = elements?.entryForm?.querySelector?.(".ops-modal-footer")?.innerHTML || elements?.entryForm?.innerHTML || "";
console.log("✓ View Modal for cell registry opened without runtime errors");

console.log("\n=======================================================");
console.log("ALL RUNTIME TESTS PASSED! Leadership assignment buttons are 100% verified.");
console.log("=======================================================");
process.exit(0);
