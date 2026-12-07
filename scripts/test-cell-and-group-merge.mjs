import { readFileSync } from 'fs';
import vm from 'vm';

console.log('--- Testing Cell Group & Cell Deduplication and Merging ---');

const code = readFileSync('js/dashboard.js', 'utf-8');

// Build minimal mock DOM & environment
const listeners = {};
const mockElements = {
  entryModal: { id: 'entryModal' },
  entryForm: {
    id: 'entryForm',
    querySelector: (sel) => {
      if (sel === '.ops-modal-footer') return { innerHTML: '', querySelector: () => ({ onclick: null }) };
      return null;
    },
    querySelectorAll: () => []
  },
  modalEyebrow: { textContent: '' },
  modalTitle: { textContent: '' },
  modalFields: { innerHTML: '' },
  btnConfirmCellGroupMerge: { disabled: false, onclick: null },
  btnConfirmCellMerge: { disabled: false, onclick: null },
  btnConfirmCrossMerge: { disabled: false, onclick: null }
};

const domWindow = {
  addEventListener: () => {},
  removeEventListener: () => {},
  document: {
    addEventListener: () => {},
    removeEventListener: () => {},
    getElementById: (id) => mockElements[id] || null,
    querySelector: (sel) => null,
    querySelectorAll: () => []
  },
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  },
  bootstrap: {
    Modal: {
      getOrCreateInstance: () => ({ show: () => {}, hide: () => {} }),
      getInstance: () => ({ show: () => {}, hide: () => {} })
    }
  },
  alert: (msg) => { console.log('[Mock Alert]', msg.slice(0, 50)); },
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout
};

// Test duplicate detection algorithms directly from code
// Extract functions using regex or eval in sandbox
const sandbox = {
  ...domWindow,
  window: domWindow,
  state: {
    cellGroups: [
      { id: 'cg-1', group_name: 'Grupo Josué', church_id: 'church-1', leader_name: 'Carlos Silva', leader_phone: '841234567', status: 'Active' },
      { id: 'cg-2', group_name: 'Grupo Josue (Duplicado)', church_id: 'church-1', leader_name: 'Carlos Silva', leader_phone: '841234567', status: 'Active' },
      { id: 'cg-3', group_name: 'Grupo Ester', church_id: 'church-1', leader_name: 'Maria Santos', leader_phone: '849999999', status: 'Active' },
      { id: 'cg-dest', group_name: 'Grupo Central', church_id: 'church-1', leader_name: 'Paulo Ramos', leader_phone: '847777777', status: 'Active' }
    ],
    cellRegistry: [
      { id: 'cell-1', cell_name: 'Célula Emanuel', group_id: 'cg-1', church_id: 'church-1', leader_name: 'João Pedro', leader_phone: '841112233', attendance: 12, offering: 500 },
      { id: 'cell-2', cell_name: 'Celula Emanuel', group_id: 'cg-2', church_id: 'church-1', leader_name: 'João Pedro', leader_phone: '841112233', attendance: 8, offering: 300 },
      { id: 'cell-3', cell_name: 'Célula Betel', group_id: 'cg-1', church_id: 'church-1', leader_name: 'Ana Costa', leader_phone: '845556677', attendance: 15, offering: 800 }
    ],
    members: [
      { id: 'mem-1', full_name: 'Membro 1', cell_id: 'cell-1', cell_group_id: 'cg-1', church_id: 'church-1' },
      { id: 'mem-2', full_name: 'Membro 2', cell_id: 'cell-2', cell_group_id: 'cg-2', church_id: 'church-1' },
      { id: 'mem-3', full_name: 'Membro 3 (Só Grupo)', cell_id: null, cell_group_id: 'cg-1', church_id: 'church-1' }
    ],
    memberRegistrationCandidates: [
      { id: 'cand-1', full_name: 'Candidato 1', cell_id: 'cell-2', cell_group_id: 'cg-2' },
      { id: 'cand-2', full_name: 'Candidato 2', cell_id: null, cell_group_id: 'cg-1' }
    ],
    firstTimers: [
      { id: 'ft-1', full_name: 'Visitante 1', cell_id: 'cell-2', assigned_cell_id: 'cell-2' },
      { id: 'ft-2', full_name: 'Visitante 2', cell_group_id: 'cg-1' }
    ],
    cellLeadership: {
      cellReports: [
        { id: 'cr-1', cell_id: 'cell-2', cell_group_id: 'cg-2', members_present: 5 },
        { id: 'cr-2', cell_id: 'cell-1', cell_group_id: 'cg-1', members_present: 7 }
      ],
      cellMeetings: [
        { id: 'cm-1', cell_id: 'cell-2', meeting_topic: 'Comunhão' },
        { id: 'cm-2', cell_id: 'cell-1', meeting_topic: 'Oração' }
      ]
    },
    auditLogs: []
  },
  activeUser: { id: 'usr-admin', name: 'Pastor Valdemiro', role: 'Main Pastor' },
  activeRoute: 'cellGroups',
  lang: 'pt',
  byId: (id) => mockElements[id] || null,
  churchName: (id) => 'Sede Maputo',
  escapeAttr: (s) => String(s || ''),
  saveState: (msg) => { console.log('[Mock saveState]', msg); },
  registerDeletedCellGroup: (id) => { console.log('[Mock registerDeletedCellGroup]', id); },
  registerDeletedCell: (id) => { console.log('[Mock registerDeletedCell]', id); },
  isCellDeleted: (c) => false,
  isCellGroupDeleted: (g) => false,
  getCellMembersCount: (c) => 0,
  dualWriteCellMinistryRecord: async (type, op, rec) => { console.log('[Mock dualWriteCellMinistryRecord]', type, op, rec?.id); },
  invalidateCellMinistryCache: () => {},
  process: process,
  renderCellGroups: () => { console.log('[Mock renderCellGroups called]'); },
  renderCellCellsList: () => { console.log('[Mock renderCellCellsList called]'); }
};

vm.createContext(sandbox);

// Execute dashboard code up to our new functions or load the relevant functions
const match = code.match(/\/\/ CELL GROUP MERGE & DEDUPLICATION SYSTEM[\s\S]*?window\.submitMergeCellToGroup = submitMergeCellToGroup;/);
if (!match) throw new Error("Could not find cell merge functions block in js/dashboard.js");
const testScript = `
${match[0]}

// 1. Test candidate duplicate detection (homologous)
const cgDuplicates = candidateCellGroupDuplicates(state.cellGroups[0]);
console.log('Cell Group Duplicates found for cg-1:', cgDuplicates.map(d => ({ name: d.group.group_name, score: d.score, reason: d.reason })));

const cellDuplicates = candidateCellDuplicates(state.cellRegistry[0]);
console.log('Cell Duplicates found for cell-1:', cellDuplicates.map(d => ({ name: d.cell.cell_name, score: d.score, reason: d.reason })));

// 2. Test candidate cross-duplicates
const crossForGroup = candidateCrossDuplicates(state.cellGroups[0], 'group');
console.log('Cross candidates (cells) for cg-1:', crossForGroup.map(d => ({ name: d.cell.cell_name, score: d.score, reason: d.reason })));

const crossForCell = candidateCrossDuplicates(state.cellRegistry[0], 'cell');
console.log('Cross candidates (groups) for cell-1:', crossForCell.map(d => ({ name: d.group.group_name, score: d.score, reason: d.reason })));

// 3. Test openMergeCellGroupModal
openMergeCellGroupModal('cg-2', 'cg-1');
console.log('Current Cell Group Merge State after open:', {
  primary: currentCellGroupMergeState.primary?.group_name,
  secondary: currentCellGroupMergeState.secondary?.group_name
});

// 4. Test submitMergeCellGroups
const mockFormCG = {
  querySelector: (sel) => ({ value: 'primary' }),
  querySelectorAll: () => []
};
await submitMergeCellGroups(mockFormCG);

console.log('Post-merge checks for Cell Groups:');
console.log('- Repointed cell group_ids in cellRegistry:', state.cellRegistry.map(c => ({ id: c.id, group_id: c.group_id })));
console.log('- Repointed member cell_group_ids:', state.members.map(m => ({ id: m.id, cell_group_id: m.cell_group_id })));
console.log('- Repointed candidate cell_group_ids:', state.memberRegistrationCandidates.map(c => ({ id: c.id, cell_group_id: c.cell_group_id })));
console.log('- Cell groups remaining:', state.cellGroups.map(g => g.id));
console.log('- Audit logs count:', state.auditLogs.length);

// 5. Test openMergeCellModal and submitMergeCells
openMergeCellModal('cell-2', 'cell-1');
console.log('Current Cell Merge State after open:', {
  primary: currentCellMergeState.primary?.cell_name,
  secondary: currentCellMergeState.secondary?.cell_name
});

const mockFormCell = {
  querySelector: (sel) => ({ value: 'primary' }),
  querySelectorAll: () => []
};
await submitMergeCells(mockFormCell);

console.log('Post-merge checks for Cells:');
console.log('- Cells remaining in registry:', state.cellRegistry.map(c => c.id));
console.log('- Repointed member cell_ids:', state.members.map(m => ({ id: m.id, cell_id: m.cell_id })));
console.log('- Repointed candidate cell_ids:', state.memberRegistrationCandidates.map(c => ({ id: c.id, cell_id: c.cell_id })));
console.log('- Repointed first-timer cell_ids:', state.firstTimers.map(ft => ({ id: ft.id, cell_id: ft.cell_id })));
console.log('- Repointed report cell_ids:', state.cellLeadership.cellReports.map(r => ({ id: r.id, cell_id: r.cell_id })));
console.log('- Primary cell attendance:', state.cellRegistry[0].attendance);
console.log('- Primary cell offering:', state.cellRegistry[0].offering);
console.log('- Audit logs count:', state.auditLogs.length);

// 6. Test CROSS-MERGE: Group -> Cell (Absorbing cg-1 into cell-1)
console.log('\\n--- Testing Cross-Merge: Group ➔ Cell ---');
openCrossMergeModal('group_cell', 'cg-1', 'cell-1');
console.log('Cross Merge State after open (group_cell):', {
  mode: currentCrossMergeState.mode,
  group: currentCrossMergeState.group?.group_name,
  cell: currentCrossMergeState.cell?.cell_name
});

const mockFormCrossGC = {
  querySelector: (sel) => {
    if (sel === '#merge_cross_custom_cell_name') return { value: 'Célula Emanuel Unificada' };
    if (sel === '#merge_cross_target_group') return { value: 'cg-dest' };
    return null;
  },
  querySelectorAll: () => []
};
await submitMergeGroupToCell(mockFormCrossGC);

console.log('Post cross-merge checks (Group -> Cell):');
console.log('- Remaining cell groups:', state.cellGroups.map(g => g.id));
console.log('- Surviving cell-1 group_id:', state.cellRegistry.find(c => c.id === 'cell-1')?.group_id);
console.log('- Surviving cell-1 name:', state.cellRegistry.find(c => c.id === 'cell-1')?.cell_name);
console.log('- Other cell (cell-3) repointed group_id:', state.cellRegistry.find(c => c.id === 'cell-3')?.group_id);
console.log('- Member mem-3 (previously group-level only) cell_id:', state.members.find(m => m.id === 'mem-3')?.cell_id);
console.log('- Member mem-3 cell_group_id:', state.members.find(m => m.id === 'mem-3')?.cell_group_id);
console.log('- Candidate cand-2 cell_id:', state.memberRegistrationCandidates.find(c => c.id === 'cand-2')?.cell_id);
console.log('- First-timer ft-2 cell_group_id:', state.firstTimers.find(ft => ft.id === 'ft-2')?.cell_group_id);

// 7. Test CROSS-MERGE: Cell -> Group (Absorbing cell-3 into cg-dest)
console.log('\\n--- Testing Cross-Merge: Cell ➔ Group ---');
openCrossMergeModal('cell_group', 'cell-3', 'cg-dest');
console.log('Cross Merge State after open (cell_group):', {
  mode: currentCrossMergeState.mode,
  group: currentCrossMergeState.group?.group_name,
  cell: currentCrossMergeState.cell?.cell_name
});

const mockFormCrossCG = {
  querySelector: (sel) => {
    if (sel === '#merge_cross_custom_group_name') return { value: 'Grupo Central Consolidado' };
    if (sel === '#merge_cross_target_child_cell') return { value: 'cell-1' }; // redirect members to cell-1
    return null;
  },
  querySelectorAll: () => []
};
await submitMergeCellToGroup(mockFormCrossCG);

console.log('Post cross-merge checks (Cell -> Group):');
console.log('- Remaining cells in registry:', state.cellRegistry.map(c => c.id));
console.log('- Surviving group name:', state.cellGroups.find(g => g.id === 'cg-dest')?.group_name);
console.log('- Audit logs count:', state.auditLogs.length);
`;

const asyncRunner = `(async () => {
  ${testScript}
})().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});`;

vm.runInContext(asyncRunner, sandbox);
