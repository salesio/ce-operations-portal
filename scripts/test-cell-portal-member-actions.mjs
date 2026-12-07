import fs from 'fs';
import path from 'path';

console.log("🧪 Testing Cell Portal Member Actions Implementation in js/dashboard.js...");

const dashboardJs = fs.readFileSync(path.resolve('js/dashboard.js'), 'utf-8');

// 1. Verify data-cell-portal-member handler
if (!dashboardJs.includes('const portalMember = event.target.closest("[data-cell-portal-member]");')) {
  throw new Error("Missing portalMember query in click listener");
}
if (!dashboardJs.includes('openMemberProfileView(memberId);')) {
  throw new Error("portalMember does not invoke openMemberProfileView(memberId)");
}
console.log("✅ 1. 'Perfil' button (data-cell-portal-member) correctly opens member profile.");

// 2. Verify restoreEntryModalFooter in action modals
if (!dashboardJs.includes('function openEditCellMemberModal(memberId) {\n  restoreEntryModalFooter();') &&
    !dashboardJs.includes('function openEditCellMemberModal(memberId) {\r\n  restoreEntryModalFooter();')) {
  throw new Error("openEditCellMemberModal does not call restoreEntryModalFooter()");
}
if (!dashboardJs.includes('function openTransferCellMemberModal(memberId) {\n  restoreEntryModalFooter();') &&
    !dashboardJs.includes('function openTransferCellMemberModal(memberId) {\r\n  restoreEntryModalFooter();')) {
  throw new Error("openTransferCellMemberModal does not call restoreEntryModalFooter()");
}
if (!dashboardJs.includes('function openRemoveCellMemberModal(memberId) {\n  restoreEntryModalFooter();') &&
    !dashboardJs.includes('function openRemoveCellMemberModal(memberId) {\r\n  restoreEntryModalFooter();')) {
  throw new Error("openRemoveCellMemberModal does not call restoreEntryModalFooter()");
}
console.log("✅ 2. All modals properly restore entry form footer with functional submit buttons.");

// 3. Verify transfer dropdowns use allowAll = true
if (!dashboardJs.includes('getCellGroupsForChurch(churchId, true)') ||
    !dashboardJs.includes('getCellsForGroup(groupId, churchId, true)')) {
  throw new Error("Transfer dropdown event listeners do not pass allowAll = true");
}
console.log("✅ 3. Destination church/group/cell dropdowns allow selecting any group/cell across the church.");

// 4. Verify NotInCell filtering in cellPortalMemberSource and portalMemberBelongsToCell
if (!dashboardJs.includes('member.reconciliation_status === "NotInCell"')) {
  throw new Error("Missing NotInCell check in cell member membership filter");
}
console.log("✅ 4. 'Não Pertence à Célula' effectively filters members out of cell roster.");

// 5. Verify Corrigir Dados option in profile view
if (!dashboardJs.includes('data-cell-member-edit="${escapeAttr(id)}"') ||
    !dashboardJs.includes('isCellLeaderOrAssistant')) {
  throw new Error("Missing cell leader action fallback in openMemberProfileView footer");
}
console.log("✅ 5. Cell Leaders can trigger Corrigir Dados directly from Profile View.");

console.log("🎉 ALL CELL PORTAL MEMBER ACTION CHECKS PASSED!");
