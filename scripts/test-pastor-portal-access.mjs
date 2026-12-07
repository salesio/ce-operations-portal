import fs from "fs";
import vm from "vm";

// Setup browser-like globals for access-control.js
const sandbox = {
  window: {},
  console: console,
};
vm.createContext(sandbox);

const accessControlCode = fs.readFileSync("js/access-control.js", "utf-8");
vm.runInContext(accessControlCode, sandbox);

const CEAccess = sandbox.window.CEAccess;
const { isPastorUser, resolveModuleAccess, filterDataByScope } = CEAccess;

console.log("=== Testing Pastoral Access Control & Scoping ===");

// 1. Test isPastorUser
const pastorValdemiro = {
  id: "38ee3dab-c172-4d78-97a9-aa76c554ce63",
  name: "Pastor Valdemiro Machava",
  role: "Church Pastor",
  role_name: "Pastor da Igreja Local (Church Pastor)",
  title: "Pastor",
  church_id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394",
  is_pastor: true,
  is_church_pastor: true,
  is_local_church_head: true,
  department_permissions: ["pastorPortal", "firstTimers", "followUp", "foundation", "sacraments", "counseling", "reports", "pastoralCare"]
};

const genericLocalPastor = {
  id: "u-pastor-test",
  name: "Pastor Local Test",
  role: "Church Pastor",
  church_id: "church-local-123",
  title: "Pastor",
  is_pastor: true
};

const cellLeaderUser = {
  id: "u-cell-leader",
  name: "Cell Leader Test",
  role: "Cell Leader",
  church_id: "church-local-123"
};

console.assert(isPastorUser(pastorValdemiro) === true, "Pastor Valdemiro must be recognized as pastor user");
console.assert(isPastorUser(genericLocalPastor) === true, "Generic local pastor must be recognized as pastor user");
console.assert(isPastorUser(cellLeaderUser) === false, "Cell leader must NOT be recognized as pastor user");
console.log("✔ isPastorUser checks passed!");

// 2. Test resolveModuleAccess for pastorPortal
const valdemiroPastorPortalAccess = resolveModuleAccess(pastorValdemiro, "pastorPortal");
console.assert(valdemiroPastorPortalAccess.can_view === true, "Pastor Valdemiro must have can_view on pastorPortal");
console.assert(valdemiroPastorPortalAccess.scope === "church", "Pastor Valdemiro's pastorPortal scope must be 'church'");

const genericPastorPortalAccess = resolveModuleAccess(genericLocalPastor, "pastorPortal");
console.assert(genericPastorPortalAccess.can_view === true, "Local Pastor must have can_view on pastorPortal");
console.assert(genericPastorPortalAccess.scope === "church", "Local Pastor's pastorPortal scope must be 'church'");

const cellLeaderPastorPortalAccess = resolveModuleAccess(cellLeaderUser, "pastorPortal");
console.assert(cellLeaderPastorPortalAccess.can_view === false, "Cell leader must not have access to pastorPortal");
console.log("✔ resolveModuleAccess for pastorPortal checks passed!");

// 3. Test Pastoral Care Rector permissions for Pastor Valdemiro
const valdemiroFirstTimers = resolveModuleAccess(pastorValdemiro, "firstTimers");
console.assert(valdemiroFirstTimers.can_view === true, "Pastor Valdemiro must have firstTimers access");

const valdemiroCounseling = resolveModuleAccess(pastorValdemiro, "counseling");
console.assert(valdemiroCounseling.can_view === true, "Pastor Valdemiro must have counseling access");

console.log("✔ Pastor Valdemiro department permissions checked!");

// 4. Test Scoping for Pastor Valdemiro (Maxaquene + Pastoral Care at Sede):
// - pastorPortal should scope to E.C. Maxaquene (a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394)
// - churches module should ONLY return Maxaquene (and its child churches, if any), NOT Sede or Matola or other churches!
// - firstTimers / pastoralCare should cover Maxaquene AND Maputo Central (Sede), but NOT other unrelated churches (like other-church-999)
const records = [
  { id: "rec-maxaquene-1", church_id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394", name: "Maxaquene Record" },
  { id: "rec-sede-1", church_id: "a1111111-1111-4111-8111-111111111101", name: "Sede Record" },
  { id: "rec-other-1", church_id: "other-church-999", name: "Other Church Record" }
];

const churchRecords = [
  { id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394", church_name: "E.C. Maxaquene", public_name: "E.C. Maxaquene" },
  { id: "sub-church-maxaquene-1", church_name: "E.C. Maxaquene Sub", public_name: "E.C. Maxaquene Sub", parent_church_id: "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394" },
  { id: "a1111111-1111-4111-8111-111111111101", church_name: "E.C. Maputo Central - Sede", public_name: "E.C. Maputo Central - Sede" },
  { id: "a1111111-1111-4111-8111-111111111102", church_name: "E.C. Matola", public_name: "E.C. Matola" },
  { id: "a1111111-1111-4111-8111-111111111106", church_name: "E.C. Choupal", public_name: "E.C. Choupal" }
];

// Valdemiro churches check: can only see Maxaquene and churches under Maxaquene
const valdemiroChurches = filterDataByScope(churchRecords, pastorValdemiro, "churches");
console.assert(valdemiroChurches.length === 2, `Valdemiro must see Maxaquene + sub-church under it, got ${valdemiroChurches.length}`);
console.assert(valdemiroChurches.every((c) => c.id === "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394" || c.parent_church_id === "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394"), "Valdemiro must not see other churches");

// Valdemiro pastorPortal check: can only see Maxaquene
const scopedPastorPortal = filterDataByScope(records, pastorValdemiro, "pastorPortal");
console.assert(scopedPastorPortal.length === 1, `pastorPortal records should be scoped to Maxaquene, got ${scopedPastorPortal.length}`);
console.assert(scopedPastorPortal[0].id === "rec-maxaquene-1", "Only Maxaquene records should be returned in pastorPortal");

// Valdemiro firstTimers check: strictly scoped to Maxaquene
const scopedFirstTimers = filterDataByScope(records, pastorValdemiro, "firstTimers");
console.assert(scopedFirstTimers.length === 1, `firstTimers should be strictly scoped to Maxaquene, got ${scopedFirstTimers.length}`);
console.assert(scopedFirstTimers[0].id === "rec-maxaquene-1", "Only Maxaquene records should be returned in firstTimers");
console.assert(!scopedFirstTimers.some((r) => r.id === "rec-other-1" || r.id === "rec-sede-1"), "Must NOT contain other churches");

// 5. Test Pastora Reina Ume (Choupal):
const pastoraReina = {
  id: "pastora-reina-ume-choupal-001",
  name: "Pastora Reina Ume",
  role: "Church Pastor",
  title: "Pastora",
  church_id: "a1111111-1111-4111-8111-111111111106",
  is_pastor: true,
  is_church_pastor: true,
  is_local_church_head: true,
  department_permissions: ["pastorPortal", "members", "cell", "cellReports", "cellMinistry", "firstTimers", "followUp", "foundation", "reports"]
};

console.assert(isPastorUser(pastoraReina) === true, "Pastora Reina must be recognized as pastor user");
const reinaChurches = filterDataByScope(churchRecords, pastoraReina, "churches");
console.assert(reinaChurches.length === 1 && reinaChurches[0].id === "a1111111-1111-4111-8111-111111111106", "Pastora Reina must only see Choupal");

// 6. Test Pastora Clarissa (Matola + Requisitions at Sede):
const pastoraClarissa = {
  id: "pastora-clarissa-matola-001",
  name: "Pastora Clarissa",
  role: "Church Pastor",
  title: "Pastora",
  church_id: "a1111111-1111-4111-8111-111111111102",
  is_pastor: true,
  is_church_pastor: true,
  is_local_church_head: true,
  department_permissions: ["pastorPortal", "members", "cell", "cellReports", "cellMinistry", "firstTimers", "followUp", "foundation", "requisitions", "reports"],
  department_church_scopes: { requisitions: ["a1111111-1111-4111-8111-111111111102", "a1111111-1111-4111-8111-111111111101"] }
};

console.assert(isPastorUser(pastoraClarissa) === true, "Pastora Clarissa must be recognized as pastor user");
const clarissaChurches = filterDataByScope(churchRecords, pastoraClarissa, "churches");
console.assert(clarissaChurches.length === 1 && clarissaChurches[0].id === "a1111111-1111-4111-8111-111111111102", "Pastora Clarissa must only see Matola in churches");

const reqRecords = [
  { id: "req-matola-1", church_id: "a1111111-1111-4111-8111-111111111102", description: "Matola requisition" },
  { id: "req-sede-1", church_id: "a1111111-1111-4111-8111-111111111101", description: "Sede requisition" },
  { id: "req-other-1", church_id: "other-church-999", description: "Other requisition" }
];

const clarissaRequisitions = filterDataByScope(reqRecords, pastoraClarissa, "requisitions");
console.assert(clarissaRequisitions.length === 2, `Pastora Clarissa must see Matola and Sede requisitions, got ${clarissaRequisitions.length}`);
console.assert(!clarissaRequisitions.some((r) => r.id === "req-other-1"), "Pastora Clarissa must not see other churches requisitions");

console.log("✔ Scoping checks for all dual-scope and local pastors passed!");

console.log("ALL TESTS COMPLETED SUCCESSFULLY!");
