import fs from 'node:fs';

console.log("=== TESTING FOUNDATION SCHOOL & BAPTISM SYNC ===");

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
  documentElement: {
    lang: 'pt',
    dataset: {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    style: { setProperty: () => {}, getPropertyValue: () => '' },
    setAttribute: () => {},
    getAttribute: () => null
  }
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
    getInstance: () => ({ hide: () => {}, show: () => {} }),
    getOrCreateInstance: () => ({ hide: () => {}, show: () => {} })
  }
};

globalThis.location = {
  hash: '#cellPortal',
  pathname: '/',
  search: ''
};

// Evaluate scripts
new Function(cellSeedCode)();
new Function(dashboardCode)();

const assert = (cond, msg) => {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("✓ " + msg);
};

console.log("\n--- 1. Testing normalizeFoundationStatus ---");
assert(normalizeFoundationStatus("Graduado") === "Graduado", "Graduado -> Graduado");
assert(normalizeFoundationStatus("graduated") === "Graduado", "graduated -> Graduado");
assert(normalizeFoundationStatus("Concluído") === "Graduado", "Concluído -> Graduado");
assert(normalizeFoundationStatus("Em Curso") === "Em Curso", "Em Curso -> Em Curso");
assert(normalizeFoundationStatus("in progress") === "Em Curso", "in progress -> Em Curso");
assert(normalizeFoundationStatus("Inscrito") === "Inscrito", "Inscrito -> Inscrito");
assert(normalizeFoundationStatus("Aguardando exame") === "Aguardando exame", "Aguardando exame -> Aguardando exame");
assert(normalizeFoundationStatus("Não inscrito") === "Não inscrito", "Não inscrito -> Não inscrito");

console.log("\n--- 2. Testing isMemberBaptized ---");
assert(isMemberBaptized({ baptized: true }) === true, "baptized: true");
assert(isMemberBaptized({ is_baptized: true }) === true, "is_baptized: true");
assert(isMemberBaptized({ legacy_baptism_status: "Yes" }) === true, "legacy_baptism_status: Yes");
assert(isMemberBaptized({ legacy_baptism_status: "Sim" }) === true, "legacy_baptism_status: Sim");
assert(isMemberBaptized({ legacy_baptism_status: "No" }) === false, "legacy_baptism_status: No");
assert(isMemberBaptized({}) === false, "empty object -> false");

console.log("\n--- 3. Testing syncMemberFoundationAndSacraments ---");
state.foundationStudents = [];
state.sacraments = { baptisms: [] };

const candidate = {
  id: "cand-123",
  full_name: "Mateus Silva",
  telefone: "849999999",
  church_id: "church-1",
  cell_id: "cell-1",
  foundation_status: "Graduado",
  baptized: true
};

syncMemberFoundationAndSacraments(candidate);

assert(candidate.foundation_status === "Graduado", "candidate.foundation_status is Graduado");
assert(candidate.legacy_foundation_status === "Graduated", "candidate.legacy_foundation_status is Graduated");
assert(candidate.baptized === true, "candidate.baptized is true");
assert(candidate.is_baptized === true, "candidate.is_baptized is true");
assert(candidate.legacy_baptism_status === "Yes", "candidate.legacy_baptism_status is Yes");

assert(state.foundationStudents.length === 1, "state.foundationStudents has 1 record");
assert(state.foundationStudents[0].member_id === "cand-123", "student member_id is cand-123");
assert(state.foundationStudents[0].graduado === true, "student is marked graduado");
assert(state.foundationStudents[0].estado === "Graduado", "student estado is Graduado");

assert(state.sacraments.baptisms.length === 1, "state.sacraments.baptisms has 1 record");
assert(state.sacraments.baptisms[0].member_id === "cand-123", "baptism member_id is cand-123");
assert(state.sacraments.baptisms[0].status === "Completed", "baptism status is Completed");

console.log("\n--- 4. Testing getCellMemberSpiritualProgress with Candidate and Member ---");
const spiritualCandidate = getCellMemberSpiritualProgress(candidate);
assert(spiritualCandidate.foundation.status === "Graduado", "Spiritual foundation status is Graduado");
assert(spiritualCandidate.foundation.graduated === true, "Spiritual foundation graduated is true");
assert(spiritualCandidate.sacraments.baptized === true, "Spiritual baptism is true");
assert(spiritualCandidate.sacraments.baptisms === 1, "Spiritual sacraments count is 1");

console.log("\n--- 5. Testing Member Profile View Model ---");
const profileVm = buildMemberProfileViewModel(candidate);
const fRow = profileVm.spiritual.find(([k]) => k.includes("Fundação") || k.includes("Foundation"));
const bRow = profileVm.spiritual.find(([k]) => k.includes("Batismo") || k.includes("Baptism"));
const gRow = profileVm.spiritual.find(([k]) => k.includes("Graduação") || k.includes("Graduation"));

assert(fRow && fRow[1].toLowerCase().includes("gradua"), "Profile displays Graduado foundation status");
assert(bRow && bRow[1].toLowerCase().includes("batiz"), "Profile displays Batizado status");
assert(gRow && gRow[1].toLowerCase().includes("conclu"), "Profile displays Completed graduation status");

console.log("\n--- 6. Testing Foundation Buckets in Cell Foundation Progress ---");
const testCellMembers = [
  { id: "m1", foundation_status: "Graduado", baptized: true },
  { id: "m2", foundation_status: "Em Curso", baptized: false },
  { id: "m3", foundation_status: "Inscrito", baptized: false },
  { id: "m4", foundation_status: "Aguardando exame", baptized: true }
];
const buckets = getCellFoundationProgress("fake-cell", testCellMembers);
assert(buckets["Graduado"] === 1, "Buckets has 1 Graduado");
assert(buckets["Em Curso"] === 1 && buckets["Em curso"] === 1, "Buckets has 1 Em Curso/Em curso");
assert(buckets["Inscrito"] === 1, "Buckets has 1 Inscrito");
assert(buckets["Aguardando exame"] === 1, "Buckets has 1 Aguardando exame");

console.log("\n--- 7. Testing syncFoundationStudentToMember and syncBaptismToMember ---");
state.members = [
  { id: "mem-999", full_name: "Ana Lucas", telefone: "821112233", foundation_status: "Não inscrito", baptized: false }
];
syncFoundationStudentToMember({
  member_id: "mem-999",
  estado: "Graduado",
  graduado: true
});
assert(state.members[0].foundation_status === "Graduado", "syncFoundationStudentToMember updated foundation_status to Graduado");
assert(state.members[0].legacy_foundation_status === "Graduated", "syncFoundationStudentToMember updated legacy_foundation_status to Graduated");

syncBaptismToMember({
  member_id: "mem-999"
});
assert(state.members[0].baptized === true, "syncBaptismToMember updated baptized to true");
assert(state.members[0].is_baptized === true, "syncBaptismToMember updated is_baptized to true");
assert(state.members[0].legacy_baptism_status === "Yes", "syncBaptismToMember updated legacy_baptism_status to Yes");

console.log("\n🎉 ALL 7 FOUNDATION & BAPTISM SYNC TESTS PASSED PERFECTLY!");
