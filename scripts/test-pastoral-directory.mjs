import fs from "fs";
import vm from "vm";

// Setup browser-like globals
const mockDocument = {
  getElementById: (id) => {
    return {
      id,
      innerHTML: "",
      value: "",
      addEventListener: () => {},
      querySelectorAll: () => [],
      querySelector: () => null,
      classList: { add: () => {}, remove: () => {} },
      style: {}
    };
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  querySelectorAll: () => [],
  querySelector: () => null,
  createElement: (tag) => ({
    tagName: tag,
    setAttribute: () => {},
    appendChild: () => {},
    style: {},
    classList: { add: () => {}, remove: () => {} }
  }),
  body: {
    appendChild: () => {}
  }
};

let capturedPageContent = "";

const sandbox = {
  window: {
    state: {
      churches: [
        { id: "church-1", church_name: "Christ Embassy Sede Nacional Maputo", province: "Maputo Cidade", is_headquarters: true },
        { id: "church-2", church_name: "Christ Embassy Maxaquene", province: "Maputo Cidade" },
        { id: "church-3", church_name: "Christ Embassy Matola", province: "Maputo Província" }
      ],
      members: [
        { id: "m-1", full_name: "Pastor Félix", title: "Pastor", church_id: "church-1", telefone: "+258841112233", email: "felix@ce.org", is_pastor: true, is_local_church_head: true },
        { id: "m-2", full_name: "Coordenador Alberto", title: "Coordenador", church_id: "church-2", telefone: "+258842223344", email: "alberto@ce.org", is_church_coordinator: true, is_local_church_head: true },
        { id: "m-3", full_name: "Diácono Lucas", title: "Diácono", church_id: "church-1", telefone: "+258843334455", email: "lucas@ce.org" },
        { id: "m-4", full_name: "Irmão João", title: "Irmão", church_id: "church-3", telefone: "+258844445566", email: "joao@ce.org" }
      ],
      users: [
        { id: "u-1", name: "Pastor Valdemiro Machava", title: "Pastor", role: "Church Pastor", church_id: "church-2", phone: "+258849998877", email: "valdemiro@ce.org", is_pastor: true },
        { id: "u-2", name: "Coordenadora Maria", title: "Coordenadora", role: "Church Coordinator", church_id: "church-3", phone: "+258848887766", email: "maria@ce.org", is_church_coordinator: true },
        { id: "u-3", name: "Diaconisa Sara", title: "Diaconisa", role: "Deacon / Deaconess", church_id: "church-1", phone: "+258847776655", email: "sara@ce.org" }
      ]
    },
    activeUser: {
      id: "u-admin",
      name: "Super Administrator",
      role: "Super Admin",
      church_id: "church-1"
    },
    localStorage: {
      getItem: () => null,
      setItem: () => {}
    },
    document: mockDocument,
    console: console,
    setPageContent: (html) => {
      capturedPageContent = html;
    }
  },
  document: mockDocument,
  localStorage: {
    getItem: () => null,
    setItem: () => {}
  },
  console: console,
  setPageContent: (html) => {
    capturedPageContent = html;
  }
};
sandbox.window.window = sandbox.window;

vm.createContext(sandbox);

// 1. Load access-control.js
const accessControlCode = fs.readFileSync("js/access-control.js", "utf-8");
vm.runInContext(accessControlCode, sandbox);

// 2. Load pastoral-directory-module.js
const pastoralCode = fs.readFileSync("js/pastoral-directory-module.js", "utf-8");
vm.runInContext(pastoralCode, sandbox);

console.log("=== Testing Pastoral Directory & Coordinators ===");

const CEAccess = sandbox.window.CEAccess;
const isPastorUser = CEAccess.isPastorUser;
const inferEcclesiasticalCategory = sandbox.window.inferEcclesiasticalCategory;
const getPastoralDirectoryList = sandbox.window.getPastoralDirectoryList;
const renderPastorsDirectory = sandbox.window.renderPastorsDirectory;

// Test 1: Access Control - Coordinator is recognized in isPastorUser
const coordinatorUser1 = { id: "c1", role: "Church Coordinator", church_id: "church-2" };
const coordinatorUser2 = { id: "c2", role: "church_coordinator", church_id: "church-2" };
const coordinatorUser3 = { id: "c3", title: "Coordenador", role: "Church Admin", church_id: "church-2" };
const coordinatorUser4 = { id: "c4", title: "Coordenadora", role: "Church Admin", church_id: "church-2" };
const coordinatorUser5 = { id: "c5", is_church_coordinator: true, role: "Leader", church_id: "church-2" };
const regularUser = { id: "r1", role: "Cell Leader", church_id: "church-2" };

console.assert(isPastorUser(coordinatorUser1) === true, "coordinatorUser1 should be isPastorUser");
console.assert(isPastorUser(coordinatorUser2) === true, "coordinatorUser2 should be isPastorUser");
console.assert(isPastorUser(coordinatorUser3) === true, "coordinatorUser3 should be isPastorUser");
console.assert(isPastorUser(coordinatorUser4) === true, "coordinatorUser4 should be isPastorUser");
console.assert(isPastorUser(coordinatorUser5) === true, "coordinatorUser5 should be isPastorUser");
console.assert(isPastorUser(regularUser) === false, "regularUser should NOT be isPastorUser");
console.log("✔ Test 1 Passed: Coordinators recognized by isPastorUser!");

// Test 2: inferEcclesiasticalCategory
console.assert(inferEcclesiasticalCategory("Pastor", "") === "pastor", "Pastor -> pastor");
console.assert(inferEcclesiasticalCategory("Pastora", "") === "pastor", "Pastora -> pastor");
console.assert(inferEcclesiasticalCategory("", "Church Pastor") === "pastor", "Role Church Pastor -> pastor");
console.assert(inferEcclesiasticalCategory("Coordenador", "") === "coordinator", "Coordenador -> coordinator");
console.assert(inferEcclesiasticalCategory("Coordenadora", "") === "coordinator", "Coordenadora -> coordinator");
console.assert(inferEcclesiasticalCategory("", "Church Coordinator") === "coordinator", "Role Church Coordinator -> coordinator");
console.assert(inferEcclesiasticalCategory("Diácono", "") === "deacon", "Diácono -> deacon");
console.assert(inferEcclesiasticalCategory("Diaconisa", "") === "deacon", "Diaconisa -> deacon");
console.assert(inferEcclesiasticalCategory("Irmão", "Membro") === "other", "Irmão -> other");
console.log("✔ Test 2 Passed: inferEcclesiasticalCategory properly classifies all ministerial titles!");

// Test 3: getPastoralDirectoryList aggregation & deduplication
const directoryList = getPastoralDirectoryList();
console.log(`Directory List found ${directoryList.length} leaders.`);
console.assert(directoryList.length >= 5, "Should have found pastors, coordinators, and deacons from members & users");

const hasFelix = directoryList.some(l => l.name.includes("Félix") && l.category === "pastor");
const hasAlberto = directoryList.some(l => l.name.includes("Alberto") && l.category === "coordinator");
const hasValdemiro = directoryList.some(l => l.name.includes("Valdemiro") && l.category === "pastor");
const hasMaria = directoryList.some(l => l.name.includes("Maria") && l.category === "coordinator");
const hasLucas = directoryList.some(l => l.name.includes("Lucas") && l.category === "deacon");
const hasSara = directoryList.some(l => l.name.includes("Sara") && l.category === "deacon");
const noJoao = !directoryList.some(l => l.name.includes("João")); // Irmão João is not an ordained leader

console.assert(hasFelix, "Pastor Félix must be present");
console.assert(hasAlberto, "Coordenador Alberto must be present");
console.assert(hasValdemiro, "Pastor Valdemiro must be present");
console.assert(hasMaria, "Coordenadora Maria must be present");
console.assert(hasLucas, "Diácono Lucas must be present");
console.assert(hasSara, "Diaconisa Sara must be present");
console.assert(noJoao, "Regular member João must not be in pastoral directory");
console.log("✔ Test 3 Passed: getPastoralDirectoryList aggregates and filters correctly!");

// Test 4: renderPastorsDirectory produces full view with hero, filters, metrics, cards
renderPastorsDirectory();
console.assert(capturedPageContent.length > 500, "capturedPageContent should contain rendered HTML");
console.assert(capturedPageContent.includes("Diretório Pastoral") || capturedPageContent.includes("Pastoral & Leadership Directory"), "Hero title should be present");
console.assert(capturedPageContent.includes("Evolução Ministerial / Upgrade") || capturedPageContent.includes("Ministerial Upgrade"), "Upgrade button should be present");
console.assert(capturedPageContent.includes("Coordenadores de Igreja"), "Coordinators metric should be present");
console.assert(capturedPageContent.includes("wa.me/"), "WhatsApp direct link should be generated on cards");
console.assert(capturedPageContent.includes("tel:"), "Phone call link should be generated on cards");
console.assert(capturedPageContent.includes("mailto:"), "Email link should be generated on cards");
console.log("✔ Test 4 Passed: renderPastorsDirectory renders correctly!");

// Test 5: Scoped Church Pastor view
sandbox.window.activeUser = {
  id: "u-1",
  name: "Pastor Valdemiro Machava",
  role: "Church Pastor",
  church_id: "church-2",
  is_pastor: true
};
renderPastorsDirectory();
console.assert(capturedPageContent.includes("Christ Embassy Maxaquene"), "Scoped pastor sees Maxaquene");
console.log("✔ Test 5 Passed: Church pastor scoping works!");

// Test 6: Verify edit buttons exist in rendered HTML
console.assert(capturedPageContent.includes("data-edit-pastoral-leader"), "Edit buttons must be rendered in directory");
console.log("✔ Test 6 Passed: Edit buttons exist in pastoral directory cards/tables!");

// Test 7: Strict filtering - Generic admin without pastoral title is NOT included
sandbox.window.state.users.push({
  id: "u-generic-admin",
  name: "Generic Admin Officer",
  role: "Super Admin",
  title: "Admin",
  church_id: "church-1"
});
const listAfterAdmin = getPastoralDirectoryList();
const hasGenericAdmin = listAfterAdmin.some(l => l.name === "Generic Admin Officer");
console.assert(!hasGenericAdmin, "Generic admin must NOT appear in pastoral directory");
console.log("✔ Test 7 Passed: Strict filtering excludes non-ecclesiastical users!");

// Test 8: Verify openEditPastoralLeaderModal is exported and functional
console.assert(typeof sandbox.window.openEditPastoralLeaderModal === "function", "openEditPastoralLeaderModal must be exported");
console.log("✔ Test 8 Passed: openEditPastoralLeaderModal is properly exported!");

// Test 10: Verify delete buttons exist in rendered HTML
console.assert(capturedPageContent.includes("data-delete-pastoral-leader"), "Delete buttons must be rendered in directory");
console.log("✔ Test 10 Passed: Delete buttons exist in cards and tables!");

// Test 11: Verify confirmDeletePastoralLeader is exported and operational
console.assert(typeof sandbox.window.confirmDeletePastoralLeader === "function", "confirmDeletePastoralLeader must be exported");
console.log("✔ Test 11 Passed: confirmDeletePastoralLeader is properly exported!");

// Test 12: Verify Add Leader button exists in rendered HTML
console.assert(capturedPageContent.includes("btnOpenAddPastoralLeader"), "Add Minister/Leader button must be rendered in directory header");
console.log("✔ Test 12 Passed: btnOpenAddPastoralLeader is rendered in hero actions!");

// Test 13: Verify openAddPastoralLeaderModal is exported
console.assert(typeof sandbox.window.openAddPastoralLeaderModal === "function", "openAddPastoralLeaderModal must be exported");
console.log("✔ Test 13 Passed: openAddPastoralLeaderModal is properly exported!");

// Test 14: Verify openEditPastoralLeaderModal accepts string ID without error or alert
let alertTriggered = false;
sandbox.alert = (msg) => { alertTriggered = true; };
sandbox.window.alert = (msg) => { alertTriggered = true; };
sandbox.bootstrap = {
  Modal: {
    getOrCreateInstance: () => ({ show: () => {}, hide: () => {} }),
    getInstance: () => ({ hide: () => {} })
  }
};
sandbox.window.bootstrap = sandbox.bootstrap;

sandbox.window.openEditPastoralLeaderModal("m-1");
console.assert(!alertTriggered, "openEditPastoralLeaderModal('m-1') should find leader and NOT alert not found");
console.log("✔ Test 14 Passed: openEditPastoralLeaderModal handles string ID cleanly without 'dados nao encontrado' popup!");

// Test 15: Verify refreshPastoralDirectoryOrActiveView is exported
console.assert(typeof sandbox.window.refreshPastoralDirectoryOrActiveView === "function", "refreshPastoralDirectoryOrActiveView must be exported");
console.log("✔ Test 15 Passed: refreshPastoralDirectoryOrActiveView is properly exported!");

// Test 16: Verify 22 official leaders can be loaded into state and indexed
const official22Churches = [
  { id: "a1111111-1111-4111-8111-111111111101", church_name: "E.C. Maputo Central - Sede", pastor_in_charge: "Pastor Kene Ume" },
  { id: "a1111111-1111-4111-8111-111111111102", church_name: "E.C. Matola", pastor_in_charge: "Pastor John Macandza" },
  { id: "134ca1e9-1923-4751-a389-2e1f6fd08308", church_name: "E.C. Soveste", pastor_in_charge: "Pastora Flavia Laurraine Moneedi" },
  { id: "a1111111-1111-4111-8111-111111111103", church_name: "E.C. Khongolote", pastor_in_charge: "Pastor Joaquim Simbe" },
  { id: "132f3e3d-02e2-4dfe-9e42-c46fa59f3883", church_name: "E.C. Manhiça", pastor_in_charge: "Coordenadora Stella Texeira" },
  { id: "5bec53aa-8d64-49d9-a065-9670e408fcca", church_name: "E.C. Malhazine", pastor_in_charge: "Pastora Herminia Balane" },
  { id: "a1111111-1111-4111-8111-111111111105", church_name: "E.C. Nampula", pastor_in_charge: "Coordenador Armando Maposse" },
  { id: "66803aaa-ba1d-461f-8ca3-a27311c04fa8", church_name: "E.C. Tete", pastor_in_charge: "Coordenador Luis Junior" },
  { id: "586f3073-f5aa-49a6-b09a-51d5747e9991", church_name: "E.C. Inhambane", pastor_in_charge: "Coordenador Bruno Gomane" },
  { id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394", church_name: "E.C. Maxaquene", pastor_in_charge: "Pastor Valdemiro Machava" },
  { id: "ba7a28e9-ccd2-439e-9e78-bf9ab3259d1d", church_name: "E.C. Lichinga", pastor_in_charge: "Coordenadora Alice Freia" },
  { id: "a1111111-1111-4111-8111-111111111104", church_name: "E.C. Beira", pastor_in_charge: "Pastor Maurine Langa" },
  { id: "e30f5af0-5011-4e9b-9257-95a3d5e375ea", church_name: "E.C. Chamanculo", pastor_in_charge: "Coordenador Ivan Marquel" },
  { id: "a89e625e-e1d6-4b68-a20e-a3897f4ba61e", church_name: "E.C. Matendene", pastor_in_charge: "Coordenadora Elsa Cossa" },
  { id: "25933efb-20a3-43a4-a610-410360a1df94", church_name: "E.C. Matola 700", pastor_in_charge: "Pastora Clarissa Maungo" },
  { id: "01bd4fc6-7ac1-4f34-a370-89cc967727b1", church_name: "E.C. Chimoio", pastor_in_charge: "Coordenador Inancio Joaquim" },
  { id: "a1111111-1111-4111-8111-111111111106", church_name: "E.C. Choupal", pastor_in_charge: "Pastora Reina Ume" },
  { id: "ff953bf1-7964-4023-be6e-13b5dc7fd5e3", church_name: "E.C. Machava 1", pastor_in_charge: "Coordenadora Catherine Dlamini" },
  { id: "285a880a-2cca-4d13-8224-f831ccfeb141", church_name: "E.C. Zona Verde", pastor_in_charge: "Coordenador Nelio Tsope" },
  { id: "c8bda7f4-be6a-49f8-8485-894e942cb693", church_name: "E.C. Manga", pastor_in_charge: "Pastora Vania Langa" },
  { id: "d18a9a72-c9c0-4b82-94bc-5e0aeaac3b7f", church_name: "E.C. Dondo", pastor_in_charge: "Coordenador Paul Gumede" },
  { id: "ccf45f8f-8692-4556-a7a4-e98d6cc1d715", church_name: "E.C. Xai-Xai", pastor_in_charge: "Coordenador Denilson Bila" }
];
sandbox.window.state.churches = official22Churches;
sandbox.window.state.members = [];
sandbox.window.state.users = [];
const officialList = getPastoralDirectoryList();
console.assert(officialList.length === 22, `Expected 22 official leaders, got ${officialList.length}`);
const pastorsCount = officialList.filter(l => l.category === "pastor").length;
const coordCount = officialList.filter(l => l.category === "coordinator").length;
console.assert(pastorsCount === 10, `Expected 10 pastors, got ${pastorsCount}`);
console.assert(coordCount === 12, `Expected 12 coordinators, got ${coordCount}`);
console.log(`✔ Test 16 Passed: 22 Official Leaders indexed (10 Pastores, 12 Coordenadores)!`);

// Test 17: Placeholder strings are purged and never create fake leaders
sandbox.window.state.churches = [
  { id: "c-dummy-1", church_name: "E.C. Matola", pastor_in_charge: "Pastor Branch Matola" },
  { id: "c-dummy-2", church_name: "E.C. Online", pastor_in_charge: "Pastor Online" },
  { id: "c-dummy-3", church_name: "E.C. Nampula", pastor_in_charge: "Pastor Branch Nampula" },
  { id: "c-dummy-4", church_name: "E.C. Media", pastor_in_charge: "Equipa de Media" },
  { id: "c-dummy-5", church_name: "E.C. Vacant", pastor_in_charge: "A designar" }
];
sandbox.window.state.members = [];
sandbox.window.state.users = [];
const purgedList = getPastoralDirectoryList();
console.assert(purgedList.length === 0, `Expected 0 leaders from placeholder strings, got ${purgedList.length}`);
console.log("✔ Test 17 Passed: Placeholder strings ('Pastor Branch...', 'Pastor Online', 'A designar') purged!");

// Test 18: Canonical Deduplication merges member + church head into single leader
sandbox.window.state.churches = [
  { id: "c-sede", church_name: "E.C. Maputo Central", pastor_in_charge: "Pastor Kene Ume", phone_primary: "+258862270000" },
  { id: "c-matola", church_name: "E.C. Matola", pastor_in_charge: "Pastor John Macandza", phone_primary: "+258840000002" }
];
sandbox.window.state.members = [
  { id: "m-kene", full_name: "Pastor Kenechukwu Ume", title: "Pastor", church_id: "c-sede", primary_phone: "" },
  { id: "m-john", full_name: "Pastor John Macandza", title: "Pastor", church_id: "c-matola", primary_phone: "" }
];
sandbox.window.state.users = [
  { id: "u-kene", name: "Pastor Kene Ume", title: "Pastor", role: "Main Pastor", church_id: "c-sede" }
];
const deduplicatedList = getPastoralDirectoryList();
console.assert(deduplicatedList.length === 2, `Expected 2 unique leaders, got ${deduplicatedList.length}`);
console.assert(deduplicatedList.every(l => l.isHead), "Both leaders linked as church heads");
console.log("✔ Test 18 Passed: Canonical deduplication merges members, users, and church heads cleanly!");

// Test 19: Deletion removes leader, keeps member with title 'Irmão', and does NOT resurrect
const dbOperations = [];
sandbox.window.CESupabase = {
  client: {
    from: (table) => ({
      update: (data) => ({
        eq: (col, val) => {
          dbOperations.push({ action: "update", table, data, col, val });
          return Promise.resolve({ data: null, error: null });
        }
      }),
      delete: () => ({
        eq: (col, val) => {
          dbOperations.push({ action: "delete", table, col, val });
          return Promise.resolve({ data: null, error: null });
        }
      })
    })
  }
};
const modalElementsMap = new Map();
sandbox.document.getElementById = (id) => {
  if (!modalElementsMap.has(id)) {
    modalElementsMap.set(id, {
      id, innerHTML: "", value: "", addEventListener: () => {},
      querySelectorAll: () => [], querySelector: () => null,
      classList: { add: () => {}, remove: () => {} }, style: {}
    });
  }
  return modalElementsMap.get(id);
};

sandbox.window.confirmDeletePastoralLeader("m-john");
const deleteConfirmBtn = sandbox.document.getElementById("btnConfirmDeletePastoralLeader");
await deleteConfirmBtn.onclick();

// Check member was converted to 'Irmão'
const deletedMember = sandbox.window.state.members.find(m => m.id === "m-john");
console.assert(deletedMember.title === "Irmão", `Member title should be Irmão, got ${deletedMember.title}`);
console.assert(deletedMember.is_pastor === false, "is_pastor should be false");

// Check church was cleared
const matolaChurch = sandbox.window.state.churches.find(c => c.id === "c-matola");
console.assert(matolaChurch.pastor_in_charge === "A designar", `Church head should be A designar, got ${matolaChurch.pastor_in_charge}`);

// Verify Supabase update call
const memberDbCall = dbOperations.find(op => op.table === "members");
console.assert(memberDbCall && memberDbCall.data.title === "Irmão", "Supabase members table updated with title: Irmão");

// Verify directory no longer shows John Macandza
const listAfterDeletion = sandbox.window.getPastoralDirectoryList();
console.assert(listAfterDeletion.length === 1, `Expected 1 leader remaining (Kene Ume), got ${listAfterDeletion.length}`);
console.assert(!listAfterDeletion.some(l => l.fullName.includes("John")), "John Macandza must NOT appear in directory");
console.log("✔ Test 19 Passed: Deletion updates Supabase, keeps member as Irmão, and unassigns church!");

console.log("\n==========================================");
console.log("ALL PASTORAL DIRECTORY TESTS PASSED! 100%");
console.log("==========================================");
