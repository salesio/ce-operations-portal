/**
 * Smoke checks for advanced Cell & Cell Group operations:
 * 1. Cell Splitting / Multiplication (Desdobramento de Célula)
 * 2. Inter-cell Member Movement (Mover Membros)
 * 3. Group Leader Cell Creation (Criar Célula)
 * 4. Cell Leadership Assignment (Designar / Alterar Líder)
 * 5. Cell Elevation to Sub-Group (Elevar a Sub-Grupo)
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dashboard = readFileSync(join(root, "js/dashboard.js"), "utf8");

let passed = 0;
let failed = 0;
const check = (name, condition) => {
  if (condition) { passed += 1; console.log(`PASS  ${name}`); }
  else { failed += 1; console.error(`FAIL  ${name}`); }
};

console.log("=== Advanced Cell & Cell Group Operations Smoke Test ===\n");

// 1. Cell Splitting / Multiplication
check("openSplitCellModal exists and is globally exported",
  dashboard.includes("function openSplitCellModal(") && dashboard.includes("window.openSplitCellModal = openSplitCellModal"));
check("submitSplitCellForm exists", dashboard.includes("async function submitSplitCellForm("));
check("splitCell submission is handled in entryForm submit dispatcher",
  dashboard.includes('modalType === "cellSplit"') && dashboard.includes("submitSplitCellForm("));
check("splitCell dual writes to cellRegistry",
  dashboard.includes('dualWriteCellMinistryRecord("cellRegistry", "create"'));
check("splitCell dual writes member transfers",
  dashboard.includes("persistMemberViaRepository") && dashboard.includes("cell_id: newCellId"));

// 2. Inter-cell Member Movement
check("openMoveMembersModal exists and is globally exported",
  dashboard.includes("function openMoveMembersModal(") && dashboard.includes("window.openMoveMembersModal = openMoveMembersModal"));
check("submitMoveMembersForm exists", dashboard.includes("async function submitMoveMembersForm("));
check("cellMoveMembers submission is handled in entryForm submit dispatcher",
  dashboard.includes('modalType === "cellMoveMembers"') && dashboard.includes("submitMoveMembersForm("));
check("cellMoveMembers moves members across cells and logs movement",
  dashboard.includes("persistMemberViaRepository") && dashboard.includes("reconciliation_notes"));

// 3. Direct Cell Creation for Group Leaders
check("openCreateCellForGroupModal exists and is globally exported",
  dashboard.includes("function openCreateCellForGroupModal(") && dashboard.includes("window.openCreateCellForGroupModal = openCreateCellForGroupModal"));
check("submitCreateCellForGroupForm exists", dashboard.includes("async function submitCreateCellForGroupForm("));
check("cellCreateForGroup submission is handled in entryForm submit dispatcher",
  dashboard.includes('modalType === "cellCreateForGroup"') && dashboard.includes("submitCreateCellForGroupForm("));
check("cellCreateForGroup assigns group_id and dual writes",
  dashboard.includes('cell_group_id: groupId') && dashboard.includes('dualWriteCellMinistryRecord("cellRegistry", "create"'));

// 4. Assign / Change Cell Leadership
check("openAssignCellLeaderModal exists and is globally exported",
  dashboard.includes("function openAssignCellLeaderModal(") && dashboard.includes("window.openAssignCellLeaderModal = openAssignCellLeaderModal"));
check("submitAssignCellLeaderForm exists", dashboard.includes("async function submitAssignCellLeaderForm("));
check("cellAssignLeader submission is handled in entryForm submit dispatcher",
  dashboard.includes('modalType === "cellAssignLeader"') && dashboard.includes("submitAssignCellLeaderForm("));
check("cellAssignLeader updates leader and assistant information",
  dashboard.includes("leader_name") && dashboard.includes("assistant_name") && dashboard.includes("dualWriteCellMinistryRecord("));

// 5. Elevate Cell to Sub-Group
check("openTurnCellIntoSubgroupModal exists and is globally exported",
  dashboard.includes("function openTurnCellIntoSubgroupModal(") && dashboard.includes("window.openTurnCellIntoSubgroupModal = openTurnCellIntoSubgroupModal"));
check("submitTurnCellIntoSubgroupForm exists", dashboard.includes("async function submitTurnCellIntoSubgroupForm("));
check("cellTurnSubgroup submission is handled in entryForm submit dispatcher",
  dashboard.includes('modalType === "cellTurnSubgroup"') && dashboard.includes("submitTurnCellIntoSubgroupForm("));
check("cellTurnSubgroup dual writes new group to cellGroup",
  dashboard.includes('dualWriteCellMinistryRecord("cellGroup", "create"'));

// 6. UI Triggers & Click Handlers
check("Members toolbar contains data-cell-portal-move-members and data-cell-portal-split",
  dashboard.includes("data-cell-portal-move-members") && dashboard.includes("data-cell-portal-split"));
check("Group Overview banner contains data-cell-group-create-cell",
  dashboard.includes("data-cell-group-create-cell"));
check("Multiplication tab cards contain data-cell-split-btn and data-cell-subgroup-btn",
  dashboard.includes("data-cell-split-btn") && dashboard.includes("data-cell-subgroup-btn"));
check("Leaders tab table rows contain data-cell-assign-leader buttons",
  dashboard.includes("data-cell-assign-leader"));
check("Supervision drawer footer contains data-cell-assign-leader and data-cell-split-btn",
  dashboard.includes('data-cell-assign-leader="${escapeAttr(cell.id)}"') && dashboard.includes('data-cell-split-btn="${escapeAttr(cell.id)}"'));

// 7. Global Click Listener Wiring
check("Click handler dispatches data-cell-portal-move-members",
  dashboard.includes("data-cell-portal-move-members") && dashboard.includes("openMoveMembersModal("));
check("Click handler dispatches data-cell-portal-split and data-cell-split-btn",
  dashboard.includes("data-cell-split-btn") && dashboard.includes("openSplitCellModal("));
check("Click handler dispatches data-cell-group-create-cell",
  dashboard.includes("data-cell-group-create-cell") && dashboard.includes("openCreateCellForGroupModal("));
check("Click handler dispatches data-cell-subgroup-btn",
  dashboard.includes("data-cell-subgroup-btn") && dashboard.includes("openTurnCellIntoSubgroupModal("));
check("Click handler dispatches data-cell-assign-leader",
  dashboard.includes("data-cell-assign-leader") && dashboard.includes("openAssignCellLeaderModal("));

console.log(`\nAdvanced Cell Operations: ${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
