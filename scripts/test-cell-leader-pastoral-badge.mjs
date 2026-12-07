import fs from "fs";
import vm from "vm";

console.log("=== RUNNING CELL LEADER PASTORAL BADGE TEST SUITE ===");

const dashboardCode = fs.readFileSync("js/dashboard.js", "utf8");

function createMockElement(tag = "div", attrs = {}) {
  const classes = new Set(Array.isArray(attrs.classes) ? attrs.classes : (attrs.class ? attrs.class.split(" ") : []));
  const el = {
    tagName: tag.toUpperCase(),
    dataset: {},
    style: {},
    classList: {
      _classes: classes,
      add(...cls) { cls.forEach((c) => this._classes.add(c)); },
      remove(...cls) { cls.forEach((c) => this._classes.delete(c)); },
      contains(c) { return this._classes.has(c); },
      toggle(c, force) {
        if (force === undefined) {
          if (this.contains(c)) this.remove(c); else this.add(c);
        } else if (force) {
          this.add(c);
        } else {
          this.remove(c);
        }
      }
    },
    attributes: {},
    children: [],
    parentElement: null,
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k] || null; },
    hasAttribute(k) { return k in this.attributes; },
    appendChild(child) {
      child.parentElement = this;
      this.children.push(child);
      return child;
    },
    closest() { return null; },
    matches() { return false; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }; },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    focus() {}
  };
  Object.assign(el, attrs);
  return el;
}

const mockLocalStorage = {
  _store: {},
  getItem(k) { return this._store[k] || null; },
  setItem(k, v) { this._store[k] = String(v); },
  removeItem(k) { delete this._store[k]; },
  clear() { this._store = {}; }
};

const mockLocation = { hash: "", href: "", pathname: "" };

const mockWindow = {
  getComputedStyle: () => ({ position: "relative" }),
  Event: class { constructor(type) { this.type = type; } },
  lang: "pt",
  localStorage: mockLocalStorage,
  sessionStorage: mockLocalStorage,
  location: mockLocation,
  addEventListener: () => {},
  removeEventListener: () => {}
};

const sandbox = {
  window: mockWindow,
  location: mockLocation,
  localStorage: mockLocalStorage,
  sessionStorage: mockLocalStorage,
  Event: mockWindow.Event,
  structuredClone: (obj) => JSON.parse(JSON.stringify(obj)),
  history: { replaceState: () => {}, pushState: () => {} },
  navigator: { userAgent: "node" },
  document: {
    documentElement: createMockElement("html", { lang: "pt" }),
    createElement: (tag) => createMockElement(tag),
    getElementById: (id) => createMockElement("div", { id }),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {}
  },
  bootstrap: {
    Modal: {
      getOrCreateInstance: () => ({ show: () => {}, hide: () => {} }),
      getInstance: () => ({ show: () => {}, hide: () => {} })
    }
  },
  URL: { createObjectURL: () => "", revokeObjectURL: () => "" },
  Blob: class {},
  console,
  setTimeout,
  clearTimeout
};
mockWindow.window = mockWindow;
sandbox.globalThis = sandbox;

const context = vm.createContext(sandbox);

try {
  vm.runInContext(dashboardCode, context);
} catch (e) {
  console.error("Dashboard code load error:", e);
  process.exit(1);
}

let passed = 0;
let total = 0;

function assert(desc, condition, details = "") {
  total++;
  if (condition) {
    passed++;
    console.log(`  ✓ ${desc}`);
  } else {
    console.error(`  ✗ FAIL: ${desc} ${details ? `(${details})` : ""}`);
  }
}

// Scenario 1: Cell Leader from E.C. Choupal
vm.runInContext(`
  lang = "pt";
  activeUser = {
    id: "user-choupal-leader-1",
    name: "Ir João Taibo",
    full_name: "Brother Ir João Taibo",
    role: "Cell Leader",
    church_id: "a1111111-1111-4111-8111-111111111106",
    church_name: "E.C. Choupal",
    cell_id: "cell-choupal-1",
    cell_name: "Célula Graça e Paz",
    cell_group_id: "group-choupal-1"
  };
  state.users.push(activeUser);
  state.cellRegistry = state.cellRegistry || [];
  state.cellRegistry.push({
    id: "cell-choupal-1",
    name: "Célula Graça e Paz",
    group_id: "group-choupal-1",
    church_id: "a1111111-1111-4111-8111-111111111106",
    leader_name: "Ir João Taibo"
  });
  if (typeof state.cellMinistry !== "object") state.cellMinistry = { cells: [], groups: [] };
  state.cellMinistry.cells = state.cellMinistry.cells || [];
  state.cellMinistry.cells.push({
    id: "cell-choupal-1",
    name: "Célula Graça e Paz",
    group_id: "group-choupal-1",
    church_id: "a1111111-1111-4111-8111-111111111106",
    leader_name: "Ir João Taibo"
  });
  let lastPageContent = "";
  const origSetPageContent = typeof setPageContent === "function" ? setPageContent : null;
  setPageContent = function(html) {
    lastPageContent = html;
    if (origSetPageContent) origSetPageContent(html);
  };
  isUserAuthenticated = true;
`, context);

const choupalCtx = vm.runInContext(`getCellLeaderContext("user-choupal-leader-1")`, context);
assert("Choupal is not Sede", choupalCtx.is_sede === false, `got ${choupalCtx.is_sede}`);
assert("Choupal church resolved as E.C. Choupal", choupalCtx.church_name === "E.C. Choupal", `got ${choupalCtx.church_name}`);
assert("Choupal pastor is Pastora Reina Ume", choupalCtx.church_pastor_name === "Pastora Reina Ume", `got ${choupalCtx.church_pastor_name}`);
assert("Choupal pastor role label is 'Pastora da Igreja:'", choupalCtx.pastor_role_label === "Pastora da Igreja:", `got ${choupalCtx.pastor_role_label}`);

// Test HTML output of renderCellLeaderPortal for Choupal
vm.runInContext(`renderCellLeaderPortal()`, context);
const choupalHtml = vm.runInContext(`lastPageContent`, context);
assert("Choupal portal renders 'Pastora da Igreja:'", choupalHtml.includes("Pastora da Igreja:"), "HTML should contain 'Pastora da Igreja:'");
assert("Choupal portal renders 'Pastora Reina Ume'", choupalHtml.includes("Pastora Reina Ume"), "HTML should contain 'Pastora Reina Ume'");
assert("Choupal portal pill does NOT say 'Pastor do Grupo:' for Pastora Reina", !choupalHtml.includes("<span>Pastor do Grupo:</span>"), "HTML pill span should not say Pastor do Grupo");
assert("Choupal portal uses building icon bi-building", choupalHtml.includes("bi-building"), "HTML should use church icon");

// Scenario 2: Sede (HQ) Cell Leader
vm.runInContext(`
  lang = "pt";
  activeUser = {
    id: "user-sede-leader-1",
    name: "Irmão Marcos",
    role: "Cell Leader",
    church_id: "a1111111-1111-4111-8111-111111111101",
    cell_id: "cell-sede-1",
    cell_group_id: "a62f461e-e574-4052-8ef3-a4d0ee0c77c4"
  };
  state.users.push(activeUser);
  state.cellRegistry = state.cellRegistry || [];
  state.cellRegistry.push({
    id: "cell-sede-1",
    name: "Célula Sede 1",
    church_id: "a1111111-1111-4111-8111-111111111101",
    group_id: "a62f461e-e574-4052-8ef3-a4d0ee0c77c4",
    leader_name: "Irmão Marcos"
  });
  state.cellMinistry.cells.push({
    id: "cell-sede-1",
    name: "Célula Sede 1",
    church_id: "a1111111-1111-4111-8111-111111111101"
  });
`, context);

const sedeCtx = vm.runInContext(`getCellLeaderContext("user-sede-leader-1")`, context);
assert("Sede is marked as Sede", sedeCtx.is_sede === true, `got ${sedeCtx.is_sede}`);
assert("Sede pastor is Pastor Kene Ume", sedeCtx.church_pastor_name === "Pastor Kene Ume", `got ${sedeCtx.church_pastor_name}`);
assert("Sede pastor label is 'Pastor do Grupo:'", sedeCtx.pastor_role_label === "Pastor do Grupo:", `got ${sedeCtx.pastor_role_label}`);

vm.runInContext(`renderCellLeaderPortal()`, context);
const sedeHtml = vm.runInContext(`lastPageContent`, context);
assert("Sede portal renders 'Pastor do Grupo:'", sedeHtml.includes("Pastor do Grupo:"), "HTML should contain 'Pastor do Grupo:'");
assert("Sede portal renders 'Pastor Kene Ume'", sedeHtml.includes("Pastor Kene Ume"), "HTML should contain 'Pastor Kene Ume'");

// Scenario 3: English language check for Choupal
vm.runInContext(`
  lang = "en";
  activeUser = state.users.find(u => u.id === "user-choupal-leader-1");
`, context);
const choupalEnCtx = vm.runInContext(`getCellLeaderContext("user-choupal-leader-1")`, context);
assert("English Choupal pastor label is 'Church Pastor:'", choupalEnCtx.pastor_role_label === "Church Pastor:", `got ${choupalEnCtx.pastor_role_label}`);

// Scenario 4: Local Church with pastor found via state.users (not in church.pastor_in_charge)
vm.runInContext(`
  lang = "pt";
  state.churches.push({
    id: "church-local-test",
    church_id: "church-local-test",
    church_name: "E.C. Xai-Xai",
    type: "Igreja Local",
    pastor_in_charge: "" // empty in church record!
  });
  state.users.push({
    id: "user-pastor-xaixai",
    name: "Pastor Alberto Sitoe",
    role: "Church Pastor",
    church_id: "church-local-test"
  });
  activeUser = {
    id: "user-leader-xaixai",
    name: "Irmão Daniel",
    role: "Cell Leader",
    church_id: "church-local-test",
    cell_id: "cell-xaixai-1"
  };
  state.users.push(activeUser);
  state.cellMinistry.cells.push({
    id: "cell-xaixai-1",
    name: "Célula Vitória Xai-Xai",
    church_id: "church-local-test"
  });
`, context);

const xaiXaiCtx = vm.runInContext(`getCellLeaderContext("user-leader-xaixai")`, context);
assert("Found local pastor from users when church record has empty pastor_in_charge", xaiXaiCtx.church_pastor_name === "Pastor Alberto Sitoe", `got ${xaiXaiCtx.church_pastor_name}`);
assert("Xai-Xai label is 'Pastor da Igreja:'", xaiXaiCtx.pastor_role_label === "Pastor da Igreja:", `got ${xaiXaiCtx.pastor_role_label}`);

// Scenario 5: Local church with no pastor assigned anywhere
vm.runInContext(`
  state.churches.push({
    id: "church-unassigned",
    church_id: "church-unassigned",
    church_name: "E.C. Inhambane",
    type: "Igreja Local",
    pastor_in_charge: ""
  });
  activeUser = {
    id: "user-leader-inhambane",
    name: "Irmã Marta",
    role: "Cell Leader",
    church_id: "church-unassigned",
    cell_id: "cell-inhambane-1"
  };
  state.users.push(activeUser);
  state.cellMinistry.cells.push({
    id: "cell-inhambane-1",
    name: "Célula Inhambane 1",
    church_id: "church-unassigned"
  });
`, context);

const inhambaneCtx = vm.runInContext(`getCellLeaderContext("user-leader-inhambane")`, context);
assert("Unassigned local church pastor falls back to 'Por Confirmar' (not Pastor Kene)", inhambaneCtx.church_pastor_name === "Por Confirmar", `got ${inhambaneCtx.church_pastor_name}`);

console.log(`\nResults: ${passed} / ${total} tests passed.`);
if (passed !== total) {
  process.exit(1);
}
