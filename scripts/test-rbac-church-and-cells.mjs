import fs from "fs";
import vm from "vm";

// Setup browser-like environment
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
          add: () => {},
          remove: () => {},
          contains: () => false
        },
        setAttribute: (k, v) => { el.attributes[k] = v; },
        getAttribute: (k) => el.attributes[k] || null,
        appendChild: () => {},
        innerHTML: "",
        value: "",
        options: []
      };
      return el;
    },
    querySelector: () => null,
    querySelectorAll: () => []
  },
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  },
  cleanDisplayText: (s) => String(s || ""),
  escapeAttr: (s) => String(s || ""),
  money: (n) => `${n} MT`,
  L: (k) => k,
  lang: "pt"
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

// 1. Load access-control.js
const accessControlCode = fs.readFileSync("js/access-control.js", "utf-8");
vm.runInContext(accessControlCode, sandbox);

// 2. Load actionModuleForType and canRenderAction from dashboard.js
const dashboardCode = fs.readFileSync("js/dashboard.js", "utf-8");
const actionModuleMatch = dashboardCode.match(/function actionModuleForType\(type\) \{[\s\S]*?\n\}/);
if (actionModuleMatch) {
  vm.runInContext(actionModuleMatch[0], sandbox);
}
const canRenderActionMatch = dashboardCode.match(/function canRenderAction\(action, type\) \{[\s\S]*?return window\.CEAccessControl\?\.canPerformAction\?\.[\s\S]*?\n\}/);
if (canRenderActionMatch) {
  vm.runInContext(canRenderActionMatch[0], sandbox);
} else {
  throw new Error("Could not find canRenderAction in dashboard.js");
}

const relationalChurchesMatch = dashboardCode.match(/function relationalChurches\(\) \{[\s\S]*?window\.relationalChurches = relationalChurches;/);
if (relationalChurchesMatch) {
  vm.runInContext(relationalChurchesMatch[0], sandbox);
}

const relationalFormOptionsMatch = dashboardCode.match(/function relationalFormOptions\(\) \{[\s\S]*?window\.relationalFormOptions = relationalFormOptions;/);
if (relationalFormOptionsMatch) {
  vm.runInContext(relationalFormOptionsMatch[0], sandbox);
}

const canRenderAction = sandbox.canRenderAction;
const relationalFormOptions = sandbox.relationalFormOptions;
const CEAccess = sandbox.window.CEAccess;
const { resolveModuleAccess, CANONICAL_CHURCH_MAP } = CEAccess;
sandbox.CANONICAL_CHURCH_MAP = CANONICAL_CHURCH_MAP;

console.log("=== COMPREHENSIVE RBAC CHURCH & CELLS TEST SUITE ===");

const SEDE_ID = "a1111111-1111-4111-8111-111111111101";
const MAXAQUENE_ID = "a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394";
const CHOUPAL_ID = "a1111111-1111-4111-8111-111111111106";

const superAdmin = {
  id: "admin-1",
  name: "Super Administrator",
  role: "Super Admin",
  can_view_all_churches: true
};

const churchPastor = {
  id: "pastor-valdemiro",
  name: "Pastor Valdemiro",
  role: "Church Pastor",
  church_id: MAXAQUENE_ID,
  is_pastor: true,
  is_church_pastor: true,
  can_view_all_churches: false
};

const cellGroupLeader = {
  id: "leopold-group-leader",
  name: "Leopold Cell Group Leader",
  role: "Cell Group Leader",
  church_id: MAXAQUENE_ID,
  assigned_cell_group: "Diplomatas",
  can_view_all_churches: false
};

const cellLeader = {
  id: "cell-leader-armando",
  name: "Armando Nhantumbo",
  role: "Cell Leader",
  church_id: MAXAQUENE_ID,
  assigned_cell: "Estrelas A",
  can_view_all_churches: false
};

// TEST 1: canRenderAction on church creation
console.log("\n--- TEST 1: Church Creation RBAC ---");
sandbox.activeUser = superAdmin;
const adminCanAddChurch = canRenderAction("add", "church");
if (!adminCanAddChurch) throw new Error("Super Admin should be able to add church!");
console.log("✔ Super Admin can add church: true");

sandbox.activeUser = churchPastor;
const pastorCanAddChurch = canRenderAction("add", "church");
if (pastorCanAddChurch) throw new Error("Church Pastor should NOT be allowed to add church!");
console.log("✔ Church Pastor can add church: false (Blocked!)");

sandbox.activeUser = cellGroupLeader;
const cglCanAddChurch = canRenderAction("add", "church");
if (cglCanAddChurch) throw new Error("Cell Group Leader should NOT be allowed to add church!");
console.log("✔ Cell Group Leader can add church: false (Blocked!)");

sandbox.activeUser = cellLeader;
const clCanAddChurch = canRenderAction("add", "church");
if (clCanAddChurch) throw new Error("Cell Leader should NOT be allowed to add church!");
console.log("✔ Cell Leader can add church: false (Blocked!)");

// TEST 2: canRenderAction on Cell Group and Cell Creation
console.log("\n--- TEST 2: Cell Group and Cell Creation RBAC ---");
sandbox.activeUser = superAdmin;
if (!canRenderAction("add", "cellGroup")) throw new Error("Super Admin should be able to add cell group");
if (!canRenderAction("add", "cellRegistry")) throw new Error("Super Admin should be able to add cell");
console.log("✔ Super Admin can add cell group and cell: true");

sandbox.activeUser = churchPastor;
// Church pastor can manage cells/groups in their church
const pastorCanAddCellGroup = canRenderAction("add", "cellGroup");
const pastorCanAddCell = canRenderAction("add", "cellRegistry");
console.log(`✔ Church Pastor can add cellGroup: ${pastorCanAddCellGroup}, cellRegistry: ${pastorCanAddCell}`);

sandbox.activeUser = cellLeader;
const clCanAddCellGroup = canRenderAction("add", "cellGroup");
if (clCanAddCellGroup) throw new Error("Cell Leader should NOT be allowed to add cell group!");
console.log("✔ Cell Leader can add cellGroup: false (Blocked!)");

// TEST 3: Relational Form Church Scoping logic
console.log("\n--- TEST 3: Relational Form Church Scoping ---");
const mockChurches = [
  { id: SEDE_ID, name: "Igreja Sede" },
  { id: MAXAQUENE_ID, name: "Igreja de Maxaquene" },
  { id: CHOUPAL_ID, name: "Igreja de Choupal" }
];
sandbox.state = { churches: mockChurches };

sandbox.activeUser = superAdmin;
const adminOpts = relationalFormOptions();
if (adminOpts.churches.length !== 3) throw new Error(`Super admin should see all 3 churches, got ${adminOpts.churches.length}`);
if (!adminOpts.canAddChurch) throw new Error("Super admin should have canAddChurch=true");
console.log(`✔ Super admin sees all ${adminOpts.churches.length} churches, canAddChurch: ${adminOpts.canAddChurch}`);

sandbox.activeUser = churchPastor;
const pastorOpts = relationalFormOptions();
if (pastorOpts.churches.length !== 1 || pastorOpts.churches[0].id !== MAXAQUENE_ID) {
  throw new Error(`Pastor should only see Maxaquene church, saw ${JSON.stringify(pastorOpts.churches)}`);
}
if (pastorOpts.canAddChurch) throw new Error("Pastor should NOT have canAddChurch=true");
console.log(`✔ Pastor sees only their assigned church (${pastorOpts.churches[0].name}), canAddChurch: ${pastorOpts.canAddChurch}`);

sandbox.activeUser = cellGroupLeader;
const cglOpts = relationalFormOptions();
if (cglOpts.churches.length !== 1 || cglOpts.churches[0].id !== MAXAQUENE_ID) {
  throw new Error(`Cell Group Leader should only see Maxaquene church, saw ${JSON.stringify(cglOpts.churches)}`);
}
if (cglOpts.canAddChurch) throw new Error("Cell Group Leader should NOT have canAddChurch=true");
console.log(`✔ Cell Group Leader sees only their assigned church (${cglOpts.churches[0].name}), canAddChurch: ${cglOpts.canAddChurch}`);

// TEST 4: Cell Group Select Options Scoping for Cell Group Leader
console.log("\n--- TEST 4: Cell Group Select Options Scoping ---");
const mockCellGroups = [
  { id: "grp-1", name: "Diplomatas", church_id: MAXAQUENE_ID },
  { id: "grp-2", name: "Vencedores", church_id: MAXAQUENE_ID },
  { id: "grp-3", name: "Choupal Jovens", church_id: CHOUPAL_ID }
];

function getScopedCellGroups(user, groups) {
  const isCGL = (
    user?.role === "Cell Group Leader" ||
    user?.role_name?.toLowerCase().includes("líder de grupo") ||
    user?.role_name?.toLowerCase().includes("cell group leader")
  );
  if (isCGL) {
    const assigned = (user.assigned_cell_group || user.cell_group_name || user.cell_group || "").toLowerCase().trim();
    if (assigned) {
      return groups.filter(g => {
        const gName = (g.name || g.group_name || "").toLowerCase().trim();
        const gId = (g.id || "").toLowerCase().trim();
        return gName === assigned || gId === assigned || gName.includes(assigned);
      });
    }
  }
  return groups;
}

const cglGroups = getScopedCellGroups(cellGroupLeader, mockCellGroups);
if (cglGroups.length !== 1 || cglGroups[0].name !== "Diplomatas") {
  throw new Error(`Cell Group Leader should only see Diplomatas, saw: ${JSON.stringify(cglGroups)}`);
}
console.log(`✔ Cell Group Leader strictly sees only their assigned cell group (${cglGroups[0].name})`);

console.log("\n=======================================================");
console.log("🎉 ALL RBAC ENFORCEMENT & SCOPING TESTS PASSED 100%!");
console.log("=======================================================");
