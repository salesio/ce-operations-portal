import fs from "fs";
import vm from "vm";

console.log("=== INITIATING MEMBER & PASTOR SUGGESTIONS TEST SUITE ===");

// Read dashboard.js
const dashboardCode = fs.readFileSync("js/dashboard.js", "utf8");

// Mock DOM element factory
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
    setAttribute(k, v) { this.attributes[k] = String(v); if (k === "name") this.name = String(v); if (k === "type") this.type = String(v); },
    getAttribute(k) { return this.attributes[k] || (k === "name" ? this.name : null); },
    hasAttribute(k) { return k in this.attributes; },
    appendChild(child) {
      child.parentElement = this;
      this.children.push(child);
      return child;
    },
    closest(selector) {
      let cur = this;
      while (cur) {
        if (cur.matches && cur.matches(selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    matches(sel) {
      if (sel.includes(".col-") || sel.includes(".form-group")) return true;
      return false;
    },
    querySelector(sel) {
      const q = sel.trim();
      const match = (item) => {
        if (q.startsWith("#") && item.id === q.slice(1)) return true;
        if (q.startsWith(".") && item.classList.contains(q.slice(1))) return true;
        if (q.includes('name="')) {
          const m = q.match(/name="([^"]+)"/);
          if (m && item.name === m[1]) return true;
        }
        return false;
      };
      const search = (node) => {
        for (const child of node.children) {
          if (match(child)) return child;
          const found = search(child);
          if (found) return found;
        }
        return null;
      };
      return search(this);
    },
    querySelectorAll(sel) {
      const res = [];
      const match = (item) => {
        if (sel.includes('input[name="')) {
          const names = Array.from(sel.matchAll(/name="([^"]+)"/g)).map((m) => m[1]);
          if (item.tagName === "INPUT" && names.includes(item.name)) return true;
        }
        if (sel.includes("button") && item.tagName === "BUTTON") return true;
        return false;
      };
      const search = (node) => {
        for (const child of node.children) {
          if (match(child)) res.push(child);
          search(child);
        }
      };
      search(this);
      return res;
    },
    getBoundingClientRect() {
      return { top: 100, bottom: 140, left: 50, right: 250, width: 200, height: 40 };
    },
    addEventListener(ev, fn) {
      if (!this._listeners) this._listeners = {};
      if (!this._listeners[ev]) this._listeners[ev] = [];
      this._listeners[ev].push(fn);
    },
    dispatchEvent(ev) {
      const list = this._listeners?.[ev.type] || [];
      list.forEach((fn) => fn(ev));
    },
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

const mockWindow = {
  getComputedStyle: () => ({ position: "relative" }),
  Event: class { constructor(type) { this.type = type; } },
  lang: "pt",
  localStorage: mockLocalStorage,
  addEventListener: () => {},
  removeEventListener: () => {}
};

const mockLocation = { hash: "", href: "", pathname: "" };
mockWindow.location = mockLocation;

const sandbox = {
  window: mockWindow,
  location: mockLocation,
  localStorage: mockLocalStorage,
  Event: mockWindow.Event,
  structuredClone: (obj) => JSON.parse(JSON.stringify(obj)),
  history: { replaceState: () => {}, pushState: () => {} },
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
  console,
  setTimeout,
  clearTimeout,
  state: {
    churches: [
      { id: "church-sede", church_name: "E.C. Maputo Central - Sede", public_name: "Sede Nacional", pastor_in_charge: "Pastor Kene Ume", phone_primary: "+258841111111" },
      { id: "church-maxaquene", church_name: "E.C. Maxaquene", public_name: "Maxaquene", pastor_in_charge: "Pastor Valdemiro Machava", phone_primary: "+258842222222" },
      { id: "church-choupal", church_name: "E.C. Choupal", public_name: "Choupal", pastor_in_charge: "Pastora Reina Ume", phone_primary: "+258843333333" }
    ],
    members: [
      { id: "m-1", full_name: "Armando Nhantumbo", first_name: "Armando", last_name: "Nhantumbo", phone: "+258845550001", church_id: "church-maxaquene", cell_name: "Estrelas A", title: "Irmão" },
      { id: "m-2", full_name: "Beatriz Langa", first_name: "Beatriz", last_name: "Langa", phone: "+258845550002", church_id: "church-choupal", cell_name: "Vencedores 1", title: "Irmã" },
      { id: "m-3", full_name: "Filipe Chamango", first_name: "Filipe", last_name: "Chamango", phone: "+258845550003", church_id: "church-sede", cell_name: "Diamantes Main", title: "Líder" },
      { id: "m-4", full_name: "Valdemiro Machava", first_name: "Valdemiro", last_name: "Machava", phone: "+258842222222", church_id: "church-maxaquene", title: "Pastor" }
    ],
    users: [
      { id: "u-1", name: "Pastor Kene Ume", full_name: "Pastor Kene Ume", role: "Main Pastor", title: "Pastor", church_id: "church-sede", phone: "+258841111111", email: "pastor.kene@embaixadadecristo.org" },
      { id: "u-2", name: "Pastor Valdemiro Machava", full_name: "Pastor Valdemiro Machava", role: "Church Pastor", title: "Pastor", church_id: "church-maxaquene", phone: "+258842222222", email: "p.care@embaixadadecristo.org" },
      { id: "u-3", name: "Pastora Reina Ume", full_name: "Pastora Reina Ume", role: "Church Pastor", title: "Pastora", church_id: "church-choupal", phone: "+258843333333", email: "reina.ume@embaixadadecristo.org" },
      { id: "u-4", name: "Pastora Clarissa", full_name: "Pastora Clarissa", role: "Church Pastor", title: "Pastora", church_id: "church-sede", phone: "+258844444444", email: "clarissa@embaixadadecristo.org" }
    ],
    memberRegistrationCandidates: [],
    cellLeadership: { leaders: [] },
    staffProfiles: [],
    firstTimers: [],
    foundationStudents: [],
    cellGroups: [],
    cellRegistry: []
  },
  modalType: "cellGroup"
};

sandbox.window.state = sandbox.state;

// Execute dashboard.js in sandbox
vm.createContext(sandbox);
vm.runInContext(dashboardCode, sandbox);

vm.runInContext(`
  state.members.push({ id: "m-armando", full_name: "Armando Nhantumbo", first_name: "Armando", last_name: "Nhantumbo", phone: "+258845550001", church_id: "church-maxaquene", cell_name: "Estrelas A", title: "Irmão" });
  state.users.push({ id: "u-valdemiro", name: "Pastor Valdemiro Machava", full_name: "Pastor Valdemiro Machava", role: "Church Pastor", title: "Pastor", church_id: "church-maxaquene", phone: "+258842222222", email: "p.care@embaixadadecristo.org" });
  state.users.push({ id: "u-kene", name: "Pastor Kene Ume", full_name: "Pastor Kene Ume", role: "Main Pastor", title: "Pastor", church_id: "church-sede", phone: "+258841111111", email: "pastor.kene@embaixadadecristo.org" });
  state.users.push({ id: "u-clarissa", name: "Pastora Clarissa", full_name: "Pastora Clarissa", role: "Church Pastor", title: "Pastora", church_id: "church-sede", phone: "+258844444444", email: "clarissa@embaixadadecristo.org" });
`, sandbox);

async function runTests() {
  console.log("\n--- TEST 1: searchPersonsAcrossSystem verification ---");
  
  // Test search for regular member
  const res1 = await sandbox.searchPersonsAcrossSystem("Armando");
  console.log(`Found ${res1.length} results for 'Armando':`, res1.map(r => r.displayName));
  if (res1.length === 0 || !res1[0].displayName.includes("Armando")) {
    throw new Error("Failed to find member 'Armando'");
  }
  console.log("✔ Search member 'Armando' passed!");

  // Test search for pastor without title prefix
  const res2 = await sandbox.searchPersonsAcrossSystem("Valdemiro");
  console.log(`Found ${res2.length} results for 'Valdemiro':`, res2.map(r => `${r.title} ${r.displayName}`));
  if (res2.length === 0 || !res2.some(r => r.displayName.includes("Valdemiro"))) {
    throw new Error("Failed to find pastor 'Valdemiro'");
  }
  console.log("✔ Search pastor 'Valdemiro' passed!");

  // Test search with "Pastor" prefix
  const res3 = await sandbox.searchPersonsAcrossSystem("Pastor Kene");
  console.log(`Found ${res3.length} results for 'Pastor Kene':`, res3.map(r => r.displayName));
  if (res3.length === 0 || !res3.some(r => r.displayName.includes("Kene"))) {
    throw new Error("Failed to find 'Pastor Kene' with prefix");
  }
  console.log("✔ Search with prefix 'Pastor Kene' passed!");

  // Test search for Pastora Clarissa
  const res4 = await sandbox.searchPersonsAcrossSystem("Clarissa");
  console.log(`Found ${res4.length} results for 'Clarissa':`, res4.map(r => `${r.title} ${r.displayName}`));
  if (res4.length === 0 || !res4.some(r => r.displayName.includes("Clarissa"))) {
    throw new Error("Failed to find 'Pastora Clarissa'");
  }
  console.log("✔ Search 'Pastora Clarissa' passed!");

  console.log("\n--- TEST 2: applyPersonToForm verification ---");
  
  // Test 2A: Applying a leader to Cell Group form
  const groupForm = createMockElement("form");
  const grpNameInput = createMockElement("input", { name: "group_name", value: "Grupo Vencedores" });
  const grpLeaderNameInput = createMockElement("input", { name: "leader_name", value: "" });
  const grpLeaderPhoneInput = createMockElement("input", { name: "leader_phone", value: "" });
  const grpChurchSelect = createMockElement("input", { name: "church_id", value: "" });
  const badgeEl = createMockElement("div", { class: "d-none" });
  
  groupForm.appendChild(grpNameInput);
  groupForm.appendChild(grpLeaderNameInput);
  groupForm.appendChild(grpLeaderPhoneInput);
  groupForm.appendChild(grpChurchSelect);
  groupForm.appendChild(badgeEl);

  const chosenLeader = res1[0]; // Armando Nhantumbo
  sandbox.applyPersonToForm(groupForm, grpLeaderNameInput, chosenLeader, badgeEl);

  console.log("Group Form Leader Name:", grpLeaderNameInput.value);
  console.log("Group Form Leader Phone:", grpLeaderPhoneInput.value);
  console.log("Group Form Church ID:", grpChurchSelect.value);

  if (grpLeaderNameInput.value !== "Armando Nhantumbo") throw new Error("Leader name was not applied!");
  if (grpLeaderPhoneInput.value !== "+258845550001") throw new Error("Leader phone was not applied!");
  if (grpChurchSelect.value !== "church-maxaquene") throw new Error("Leader church was not applied!");
  console.log("✔ applyPersonToForm for Cell Group leader passed!");

  // Test 2B: Applying a pastor to Church form (pastor_in_charge)
  const churchForm = createMockElement("form");
  const pastorInChargeInput = createMockElement("input", { name: "pastor_in_charge", value: "" });
  const phonePrimaryInput = createMockElement("input", { name: "phone_primary", value: "" });
  const churchEmailInput = createMockElement("input", { name: "email", value: "" });
  const churchBadge = createMockElement("div");

  churchForm.appendChild(pastorInChargeInput);
  churchForm.appendChild(phonePrimaryInput);
  churchForm.appendChild(churchEmailInput);
  churchForm.appendChild(churchBadge);

  const chosenPastor = res2.find(r => r.displayName.includes("Valdemiro") && (r.primary_phone || r.phone));
  console.log("Chosen Pastor for Church Form:", { name: chosenPastor?.displayName, phone: chosenPastor?.primary_phone, source: chosenPastor?.source_label });
  sandbox.applyPersonToForm(churchForm, pastorInChargeInput, chosenPastor, churchBadge);

  console.log("Church Form Pastor in Charge:", pastorInChargeInput.value);
  console.log("Church Form Phone Primary:", phonePrimaryInput.value);

  if (!pastorInChargeInput.value.includes("Valdemiro Machava")) throw new Error("Pastor was not applied to pastor_in_charge!");
  if (phonePrimaryInput.value !== "+258842222222") throw new Error("Pastor phone was not applied to church form!");
  console.log("✔ applyPersonToForm for Pastor in Charge passed!");

  // Test 2C: Applying a cell name & auto-filling leader
  const cellForm = createMockElement("form");
  const cellNameInput = createMockElement("input", { name: "cell_name", value: "" });
  const cellLeaderNameInput = createMockElement("input", { name: "leader_name", value: "" });
  const cellLeaderPhoneInput = createMockElement("input", { name: "leader_phone", value: "" });

  cellForm.appendChild(cellNameInput);
  cellForm.appendChild(cellLeaderNameInput);
  cellForm.appendChild(cellLeaderPhoneInput);

  const chosenCellPerson = res1[0]; // Armando Nhantumbo
  sandbox.applyPersonToForm(cellForm, cellNameInput, chosenCellPerson, null);

  console.log("Cell Name (from member's cell or name):", cellNameInput.value);
  console.log("Cell Leader Name (auto-populated):", cellLeaderNameInput.value);
  console.log("Cell Leader Phone (auto-populated):", cellLeaderPhoneInput.value);

  if (!cellNameInput.value) throw new Error("Cell name was not applied!");
  if (cellLeaderNameInput.value !== "Armando Nhantumbo") throw new Error("Cell leader was not auto-populated!");
  if (cellLeaderPhoneInput.value !== "+258845550001") throw new Error("Cell leader phone was not auto-populated!");
  console.log("✔ applyPersonToForm for Cell name with leader auto-population passed!");

  console.log("\n=======================================================");
  console.log("🎉 ALL MEMBER & PASTOR AUTOCOMPLETE TESTS PASSED 100%!");
  console.log("=======================================================");
}

runTests().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
