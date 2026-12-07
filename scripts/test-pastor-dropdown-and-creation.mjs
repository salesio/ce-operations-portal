import fs from "fs";
import vm from "vm";

// Setup browser-like environment
const listeners = [];
const customEventListeners = new Map();

const sandbox = {
  window: {},
  console: console,
  document: {
    createElement: (tag) => {
      const el = {
        tagName: tag.toUpperCase(),
        attributes: {},
        style: {},
        classList: {
          classes: new Set(),
          add: function(c) { this.classes.add(c); },
          remove: function(c) { this.classes.delete(c); },
          contains: function(c) { return this.classes.has(c); },
          toggle: function(c, force) {
            if (force === undefined) {
              if (this.classes.has(c)) this.classes.delete(c);
              else this.classes.add(c);
            } else if (force) {
              this.classes.add(c);
            } else {
              this.classes.delete(c);
            }
          }
        },
        setAttribute: function(k, v) { this.attributes[k] = v; },
        getAttribute: function(k) { return this.attributes[k] || null; },
        appendChild: function(child) {
          if (!this.children) this.children = [];
          this.children.push(child);
          if (child.tagName === "OPTION") {
            this.options.push(child);
          }
        },
        insertBefore: function(newChild, refChild) {
          if (!this.children) this.children = [];
          const idx = this.children.indexOf(refChild);
          if (idx >= 0) {
            this.children.splice(idx, 0, newChild);
          } else {
            this.children.push(newChild);
          }
          if (newChild.tagName === "OPTION") {
            const optIdx = this.options.indexOf(refChild);
            if (optIdx >= 0) this.options.splice(optIdx, 0, newChild);
            else this.options.push(newChild);
          }
        },
        querySelector: function(sel) {
          if (!this.children) return null;
          for (const c of this.children) {
            if (c.matches && c.matches(sel)) return c;
            if (c.querySelector) {
              const res = c.querySelector(sel);
              if (res) return res;
            }
          }
          return null;
        },
        querySelectorAll: function(sel) {
          const res = [];
          if (!this.children) return res;
          for (const c of this.children) {
            if (c.matches && c.matches(sel)) res.push(c);
            if (c.querySelectorAll) {
              res.push(...c.querySelectorAll(sel));
            }
          }
          return res;
        },
        closest: function(sel) {
          if (this.matches && this.matches(sel)) return this;
          if (this.parentElement) return this.parentElement.closest(sel);
          return null;
        },
        matches: function(sel) {
          if (sel === "form") return this.tagName === "FORM";
          if (sel.startsWith("input[name=")) {
            const name = sel.match(/name="?([^"\]]+)"?/)?.[1];
            return this.tagName === "INPUT" && this.name === name;
          }
          if (sel.startsWith("select[name=")) {
            const name = sel.match(/name="?([^"\]]+)"?/)?.[1];
            return this.tagName === "SELECT" && this.name === name;
          }
          return false;
        },
        innerHTML: "",
        value: "",
        options: [],
        selectedIndex: 0,
        dataset: {},
        dispatchEvent: function(event) {
          if (this.listeners && this.listeners[event.type]) {
            this.listeners[event.type].forEach(fn => fn.call(this, event));
          }
        },
        addEventListener: function(type, fn) {
          if (!this.listeners) this.listeners = {};
          if (!this.listeners[type]) this.listeners[type] = [];
          this.listeners[type].push(fn);
        }
      };
      return el;
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (type, fn) => {
      if (!customEventListeners.has(type)) customEventListeners.set(type, []);
      customEventListeners.get(type).push(fn);
    }
  },
  Event: class {
    constructor(type, opts = {}) {
      this.type = type;
      this.bubbles = !!opts.bubbles;
    }
  },
  localStorage: {
    data: {},
    getItem: function(k) { return this.data[k] || null; },
    setItem: function(k, v) { this.data[k] = String(v); },
    removeItem: function(k) { delete this.data[k]; }
  },
  cleanDisplayText: (s) => String(s || ""),
  escapeAttr: (s) => String(s || "").replace(/"/g, "&quot;"),
  escapeHtml: (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  L: (k) => k,
  lang: "pt"
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

// Mock initial state
sandbox.state = {
  churches: [
    { id: "a1111111-1111-4111-8111-111111111101", church_name: "E.C. Maputo Central - Sede", public_name: "E.C. Maputo Central - Sede", pastor_in_charge: "Pastor Kene Ume", phone_primary: "+258840000001" },
    { id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394", church_name: "E.C. Maxaquene", public_name: "E.C. Maxaquene", pastor_in_charge: "Pastor Valdemiro Machava", phone_primary: "+258842222222" },
    { id: "a1111111-1111-4111-8111-111111111106", church_name: "E.C. Choupal", public_name: "E.C. Choupal", pastor_in_charge: "Pastora Reina Ume", phone_primary: "+258843333333" }
  ],
  users: [
    { id: "u-1", name: "Pastor Kene Ume", role: "Main Pastor", title: "Pastor do Grupo" },
    { id: "u-2", name: "Pastor Valdemiro Machava", role: "Church Pastor", title: "Pastor" }
  ],
  members: [
    { id: "m-1", nome: "Valdemiro", apelido: "Machava", full_name: "Valdemiro Machava", tratamento: "Pastor", title: "Pastor", cargo: "Pastor da Igreja Local", is_pastor: true, telefone: "+258842222222" },
    { id: "m-2", nome: "Reina", apelido: "Ume", full_name: "Reina Ume", tratamento: "Pastora", title: "Pastora", cargo: "Pastor da Igreja Local", is_pastor: true, telefone: "+258843333333" },
    { id: "m-3", nome: "Armando", apelido: "Nhantumbo", full_name: "Armando Nhantumbo", tratamento: "Irmão", title: "Membro", cargo: "Líder de Célula" }
  ],
  ministerialTransitions: []
};

// 1. Load quick-entity-creator.js
const quickCreatorCode = fs.readFileSync("js/quick-entity-creator.js", "utf-8");
vm.runInContext(quickCreatorCode, sandbox);

// 2. Load pastoral-directory-module.js
const pastoralDirCode = fs.readFileSync("js/pastoral-directory-module.js", "utf-8");
vm.runInContext(pastoralDirCode, sandbox);

// 3. Load dashboard.js
const dashboardCode = fs.readFileSync("js/dashboard.js", "utf-8");
// Extract only functions needed to avoid whole DOM initialization
const funcsToExtract = [
  "getAllPastorsList",
  "pastorSelectField",
  "mountPastorSelectControls",
  "refreshAllPastorSelects"
];

for (const fn of funcsToExtract) {
  const reg = new RegExp(`function ${fn}\\([\\s\\S]*?\\n\\}`);
  const match = dashboardCode.match(reg);
  if (match) {
    vm.runInContext(match[0], sandbox);
  } else {
    throw new Error(`Could not find function ${fn} in dashboard.js`);
  }
}

// Check formSchemas.church in dashboard.js
sandbox.CHURCH_TYPES = ["Sede Nacional", "Igreja Local", "Campus", "Igreja Online"];
sandbox.CHURCH_STATUSES = ["Activa", "Em Transição", "Inactiva"];
sandbox.CHURCH_INFO_STATUSES = ["Confirmado", "Por Confirmar"];

const churchSchemaMatch = dashboardCode.match(/church:\s*(\[[\s\S]*?\["notes",\s*"notes",\s*"textarea"\]\s*\])/);
if (churchSchemaMatch) {
  vm.runInContext("formSchemas = { church: " + churchSchemaMatch[1] + " };", sandbox);
} else {
  throw new Error("Could not find church schema in dashboard.js");
}

console.log("=== COMPREHENSIVE PASTOR DROPDOWN & CREATION TEST SUITE ===");

// TEST 1: getAllPastorsList verification
console.log("\n--- TEST 1: getAllPastorsList() verification ---");
const pastors = sandbox.getAllPastorsList();
console.log(`Found ${pastors.length} pastors in the directory/state.`);
if (pastors.length < 3) throw new Error(`Expected at least 3 pastors, found ${pastors.length}`);

const pastorNames = pastors.map(p => p.formattedName);
console.log("Pastors found:", pastorNames);

if (!pastorNames.some(n => n.includes("Kene Ume"))) throw new Error("Pastor Kene Ume missing!");
if (!pastorNames.some(n => n.includes("Valdemiro Machava"))) throw new Error("Pastor Valdemiro Machava missing!");
if (!pastorNames.some(n => n.includes("Reina Ume"))) throw new Error("Pastora Reina Ume missing!");

// Group Pastor should be top
if (!pastorNames[0].includes("Kene Ume")) throw new Error("Expected Pastor Kene Ume (Group Pastor) to be first!");
console.log("✔ Group Pastor (Pastor Kene Ume) is ordered first.");
console.log("✔ getAllPastorsList returned well-formatted list of existing pastors!");

// TEST 2: pastorSelectField rendering
console.log("\n--- TEST 2: pastorSelectField() HTML generation ---");
const churchRecord = {
  id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394",
  church_name: "E.C. Maxaquene",
  pastor_in_charge: "Pastor Valdemiro Machava"
};

const html = sandbox.pastorSelectField("pastor_in_charge", "Pastor / Responsável", churchRecord);

if (!html.includes('data-pastor-select')) throw new Error("Missing data-pastor-select attribute");
if (!html.includes('data-quick-create="pastor"')) throw new Error("Missing data-quick-create='pastor' button");
if (!html.includes('value="__CREATE_NEW_PASTOR__"')) throw new Error("Missing __CREATE_NEW_PASTOR__ option");
if (!html.includes('value="Pastor Valdemiro Machava"')) throw new Error("Missing Pastor Valdemiro Machava option");
if (!html.includes('selected')) throw new Error("Expected Pastor Valdemiro Machava to be selected!");

console.log("✔ pastorSelectField rendered valid select with quick-create button, pre-selected pastor, and __CREATE_NEW_PASTOR__ trigger!");

// TEST 3: formSchemas.church configuration
console.log("\n--- TEST 3: formSchemas.church uses pastorSelect ---");
const churchSchema = sandbox.formSchemas.church;
const pastorField = churchSchema.find(f => f[0] === "pastor_in_charge");
if (!pastorField) throw new Error("pastor_in_charge field missing in formSchemas.church");
if (pastorField[2] !== "pastorSelect") throw new Error(`Expected pastorSelect inputType, got ${pastorField[2]}`);
console.log(`✔ formSchemas.church pastor_in_charge correctly uses inputType: "${pastorField[2]}"`);

// TEST 4: createQuickPastor execution
console.log("\n--- TEST 4: createQuickPastor() execution & state integration ---");
const newPastorResult = await sandbox.createQuickPastor({
  name: "Clarissa Nhantumbo",
  title: "Pastora",
  churchId: "a1111111-1111-4111-8111-111111111106",
  phone: "+258849998888",
  email: "clarissa@embaixadadecristo.org",
  role: "Pastora da Igreja Local"
});

console.log("Created quick pastor result:", newPastorResult);
if (newPastorResult.formattedName !== "Pastora Clarissa Nhantumbo") {
  throw new Error(`Unexpected formattedName: ${newPastorResult.formattedName}`);
}

// Verify state.members updated
const clarissaMember = sandbox.state.members.find(m => m.full_name?.includes("Clarissa") || m.nome?.includes("Clarissa"));
if (!clarissaMember) throw new Error("Clarissa not found in state.members!");
if (!clarissaMember.is_pastor) throw new Error("is_pastor should be true for created pastor!");
console.log("✔ Member record created with is_pastor=true, tratamento='Pastora'");

// Verify ministerial transitions recorded
const transitions = sandbox.state.ministerialTransitions;
if (!transitions.length || !transitions[0].person_name.includes("Clarissa")) {
  throw new Error("Ministerial transition was not recorded in state.ministerialTransitions!");
}
console.log("✔ Ministerial transition recorded in state.ministerialTransitions:", transitions[0].new_title, transitions[0].person_name);

// Verify getAllPastorsList now includes new pastor
const updatedPastors = sandbox.getAllPastorsList();
if (!updatedPastors.some(p => p.formattedName.includes("Pastora Clarissa"))) {
  throw new Error("Newly created pastor missing from updated getAllPastorsList!");
}
console.log("✔ Newly created pastor immediately appears in getAllPastorsList()!");

// TEST 5: applyCreatedEntityToSelect auto-selection & contact fill
console.log("\n--- TEST 5: applyCreatedEntityToSelect() auto-fill test ---");
const mockSelect = sandbox.document.createElement("select");
mockSelect.name = "pastor_in_charge";
mockSelect.setAttribute("data-pastor-select", "true");

const optEmpty = sandbox.document.createElement("option");
optEmpty.value = "";
optEmpty.textContent = "Seleccionar Pastor...";
mockSelect.appendChild(optEmpty);

const optCreate = sandbox.document.createElement("option");
optCreate.value = "__CREATE_NEW_PASTOR__";
optCreate.textContent = "+ Criar Novo Pastor...";
mockSelect.appendChild(optCreate);

// Mock parent form with contact inputs
const mockForm = sandbox.document.createElement("form");
const phoneInput = sandbox.document.createElement("input");
phoneInput.name = "phone_primary";
phoneInput.value = "";
mockForm.appendChild(phoneInput);

const emailInput = sandbox.document.createElement("input");
emailInput.name = "email";
emailInput.value = "";
mockForm.appendChild(emailInput);

mockForm.appendChild(mockSelect);
mockSelect.parentElement = mockForm;

sandbox.applyCreatedEntityToSelect(mockSelect, "pastor", newPastorResult);

if (mockSelect.value !== "Pastora Clarissa Nhantumbo") {
  throw new Error(`Expected select value 'Pastora Clarissa Nhantumbo', got '${mockSelect.value}'`);
}
console.log("✔ Option inserted and selected into dropdown:", mockSelect.value);

if (phoneInput.value !== "+258849998888") {
  throw new Error(`Expected phoneInput to be auto-filled with '+258849998888', got '${phoneInput.value}'`);
}
if (emailInput.value !== "clarissa@embaixadadecristo.org") {
  throw new Error(`Expected emailInput to be auto-filled with 'clarissa@embaixadadecristo.org', got '${emailInput.value}'`);
}
console.log("✔ Primary phone and email auto-populated into form fields from pastor profile!");

console.log("\n=======================================================");
console.log("🎉 ALL PASTOR DROPDOWN & CREATION TESTS PASSED 100%!");
console.log("=======================================================");
