/**
 * Smoke tests for the Cell Group Leader Portal & Executive Supervision Cockpit.
 * Validates role detection, tab navigation, WhatsApp link generation,
 * multi-cell aggregation, and single-cell backwards compatibility.
 */
import fs from "fs";
import vm from "vm";

// Set up mock DOM / browser environment
const elementMap = new Map();
function makeMockElement(tag = "div") {
  const dataset = {};
  const classes = new Set();
  const attributes = new Map();
  return {
    tagName: tag.toUpperCase(),
    classList: {
      add(...cls) { cls.forEach(c => classes.add(c)); },
      remove(...cls) { cls.forEach(c => classes.delete(c)); },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) classes.add(c);
        else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    },
    style: { setProperty: () => {}, getPropertyValue: () => "" },
    setAttribute(k, v) { attributes.set(k, String(v)); },
    getAttribute(k) { return attributes.get(k) || null; },
    removeAttribute(k) { attributes.delete(k); },
    addEventListener: () => {},
    appendChild(child) { return child; },
    querySelector: () => null,
    querySelectorAll: () => [],
    innerHTML: "",
    textContent: "",
    dataset
  };
}

const context = {
  window: {
    addEventListener: () => {},
    removeEventListener: () => {}
  },
  document: {
    addEventListener: () => {},
    querySelector: () => makeMockElement(),
    querySelectorAll: () => [],
    getElementById: (id) => {
      if (!elementMap.has(id)) elementMap.set(id, makeMockElement());
      return elementMap.get(id);
    },
    documentElement: makeMockElement("html"),
    createElement: (tag) => makeMockElement(tag)
  },
  localStorage: {
    getItem: () => null,
    setItem: () => {}
  },
  location: { hash: "" },
  history: { replaceState: () => {} },
  structuredClone: (obj) => JSON.parse(JSON.stringify(obj)),
  console: console,
  addEventListener: () => {},
  removeEventListener: () => {},
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  setInterval: setInterval,
  clearInterval: clearInterval
};
context.window = context;
context.globalThis = context;
vm.createContext(context);

// 1. Load access-control.js
const accessControlCode = fs.readFileSync("./js/access-control.js", "utf8");
vm.runInContext(accessControlCode, context);

// 2. Load dashboard.js
const dashboardCode = fs.readFileSync("./js/dashboard.js", "utf8");
vm.runInContext(dashboardCode, context);

let passed = 0;
let failed = 0;
const check = (name, condition) => {
  if (condition) { passed += 1; console.log(`PASS  ${name}`); }
  else { failed += 1; console.error(`FAIL  ${name}`); }
};

console.log("=== Cell Group Leader Portal Smoke Test Suite ===\n");

// --- Test 1: Helper functions exist ---
check("isCellGroupLeaderUser function exists", typeof context.isCellGroupLeaderUser === "function");
check("formatCellPhoneForWhatsApp function exists", typeof context.formatCellPhoneForWhatsApp === "function");
check("makeCellWhatsAppReminderUrl function exists", typeof context.makeCellWhatsAppReminderUrl === "function");
check("makeCellWhatsAppChatUrl function exists", typeof context.makeCellWhatsAppChatUrl === "function");
check("getCellAssistantDetails function exists", typeof context.getCellAssistantDetails === "function");

// --- Test 2: Role detection ---
const groupLeaderRoles = [
  "Cell Group Leader",
  "cell_group_leader",
  "cell group leader",
  "Líder de Grupo de Células",
  "Lider de Grupo",
  "lider_de_grupo_de_celulas"
];
for (const r of groupLeaderRoles) {
  check(`Detects role "${r}" as Cell Group Leader`, context.isCellGroupLeaderUser({ id: "u-gl", role: r, cell_group_id: "grp-1" }) === true);
}

const singleCellLeaderRoles = [
  "Cell Leader",
  "cell_leader",
  "Cell Assistant",
  "Assistant Cell Leader",
  "Líder de Célula"
];
for (const r of singleCellLeaderRoles) {
  check(`Does NOT detect single cell role "${r}" as Cell Group Leader without group assignment`,
    context.isCellGroupLeaderUser({ id: "u-cl", role: r, cell_id: "c-1" }) === false);
}

// Higher administrative roles with cell_group_id
check("Admin role with cell_group_id recognized as supervisor",
  context.isCellGroupLeaderUser({ id: "u-admin", role: "Super Admin", cell_group_id: "grp-1" }) === true);

// --- Test 3: WhatsApp URL formatting ---
const mozPhone = context.formatCellPhoneForWhatsApp("841234567");
check("Mozambican 9-digit phone prefixed with country code 258", mozPhone === "258841234567");

const alreadyPrefixed = context.formatCellPhoneForWhatsApp("+258 84 123 4567");
check("Formatted phone strips non-digits cleanly", alreadyPrefixed === "258841234567");

const reminderUrlPt = context.makeCellWhatsAppReminderUrl("841234567", "Leopold", "Ágape", true);
check("Reminder WhatsApp URL contains wa.me and encoded PT reminder",
  reminderUrlPt.includes("wa.me/258841234567") && reminderUrlPt.includes("relat%C3%B3rio"));

const chatUrlEn = context.makeCellWhatsAppChatUrl("841234567", "John", "Victory", false);
check("Chat WhatsApp URL contains wa.me and encoded EN greeting",
  chatUrlEn.includes("wa.me/258841234567") && chatUrlEn.includes("Victory"));

// --- Test 4: Mock state setup for multi-cell group supervision ---
context.state.cellGroups = [
  { id: "grp-alpha", group_name: "Grupo Alpha", church_id: "church-1", leader_name: "Leopold Nyongbet Kusi" },
  { id: "grp-beta", group_name: "Grupo Beta", church_id: "church-1", leader_name: "Outro Líder" }
];

context.state.cellRegistry = [
  {
    id: "cell-1",
    cell_name: "Célula Alpha Vida",
    cell_group_id: "grp-alpha",
    church_id: "church-1",
    leader_id: "user-alpha-1",
    leader_name: "Irmão Carlos",
    leader_phone: "841112222",
    meeting_day: "Quarta-feira",
    meeting_time: "18:00",
    members_count: 18,
    status: "active"
  },
  {
    id: "cell-2",
    cell_name: "Célula Alpha Esperança",
    cell_group_id: "grp-alpha",
    church_id: "church-1",
    leader_id: "user-alpha-2",
    leader_name: "Irmã Maria",
    leader_phone: "823334444",
    meeting_day: "Quinta-feira",
    meeting_time: "18:30",
    members_count: 12,
    status: "active"
  },
  {
    id: "cell-3",
    cell_name: "Célula Alpha Graça",
    cell_group_id: "grp-alpha",
    church_id: "church-1",
    leader_id: "user-alpha-3",
    leader_name: "Irmão Pedro",
    leader_phone: "855556666",
    meeting_day: "Sábado",
    meeting_time: "17:00",
    members_count: 7,
    status: "active"
  },
  {
    id: "cell-4",
    cell_name: "Célula Beta 1",
    cell_group_id: "grp-beta",
    church_id: "church-1",
    leader_id: "user-beta-1",
    leader_name: "Líder Beta",
    members_count: 15,
    status: "active"
  }
];

context.state.cellReports = [
  {
    id: "rep-1",
    cell_id: "cell-1",
    cell_name: "Célula Alpha Vida",
    cell_group_id: "grp-alpha",
    meeting_date: "2026-10-25",
    total_attendance: 19,
    first_timers: 3,
    new_converts: 2,
    status: "submitted"
  },
  {
    id: "rep-2",
    cell_id: "cell-2",
    cell_name: "Célula Alpha Esperança",
    cell_group_id: "grp-alpha",
    meeting_date: "2026-10-25",
    total_attendance: 11,
    first_timers: 1,
    new_converts: 0,
    status: "submitted"
  }
];

const groupLeaderUser = {
  id: "user-leopold",
  name: "Leopold Nyongbet Kusi",
  email: "leopold@embaixadadecristo.org",
  role: "Cell Group Leader",
  cell_group_id: "grp-alpha",
  church_id: "church-1",
  department_permissions: []
};

context.state.users = [groupLeaderUser];
context.activeUser = groupLeaderUser;
context.isUserAuthenticated = true;

// --- Test 5: Authorized cells scoping ---
const leopoldCells = context.getAuthorizedCellsForUser(groupLeaderUser.id);
check("Group leader gets all cells in assigned group (3 cells in grp-alpha)", leopoldCells.length === 3);
check("Group leader does not see cells from another group (grp-beta excluded)",
  !leopoldCells.some(c => c.id === "cell-4"));

// --- Test 6: Cell Group Tab Bar rendering ---
const renderedTabBar = context.renderCellGroupTabBar("overview", true, "", 0, 0, 3);
check("Tab bar contains Overview / Visão Geral tab", renderedTabBar.includes('data-cell-group-tab="overview"'));
check("Tab bar contains Comparison / Comparativo tab", renderedTabBar.includes('data-cell-group-tab="comparison"'));
check("Tab bar contains Multiplication / Multiplicação tab", renderedTabBar.includes('data-cell-group-tab="multiplication"'));
check("Tab bar contains Reports / Relatórios tab", renderedTabBar.includes('data-cell-group-tab="reports"'));
check("Tab bar contains Leaders / Líderes tab", renderedTabBar.includes('data-cell-group-tab="leaders"'));
check("Overview tab is marked active when activeTab is overview",
  renderedTabBar.includes('data-cell-group-tab="overview"') && renderedTabBar.includes('class="cell-group-tab-btn active"'));

// --- Test 7: Sidebar Subnav rendering ---
const sidebarSubnav = context.renderCellPortalSidebarSubnav("cellPortal");
check("Sidebar subnav contains group tabs for group leader",
  sidebarSubnav.includes('data-cell-group-tab="overview"') &&
  sidebarSubnav.includes('data-cell-group-tab="comparison"') &&
  sidebarSubnav.includes('data-cell-group-tab="multiplication"'));

// --- Test 8: Full renderCellLeaderPortal execution for Group Leader ---
context.cellPortalContextState.ready = true;
context.cellPortalContextState.loading = false;
context.cellPortalPageState.groupTab = "overview";
const portalContainer = elementMap.get("content") || makeMockElement();
elementMap.set("content", portalContainer);

context.renderCellLeaderPortal();

const portalHtml = portalContainer.innerHTML;
check("Portal renders Group Leader supervision cockpit",
  portalHtml.includes("cell-group-cockpit-hero") || portalHtml.includes("cell-group-tab-bar"));
check("Renders consolidated group metrics (KPI cards)",
  portalHtml.includes("cell-portal-kpis") && portalHtml.includes("Células no Grupo"));
check("Renders visual health distribution bar",
  portalHtml.includes("cell-group-health-bar"));

// --- Test 9: Tab 2 (Comparison Matrix / Cards) rendering & view mode toggle ---
context.cellPortalPageState.groupTab = "comparison";
context.cellPortalPageState.groupSearch = "";
context.cellPortalPageState.groupHealthFilter = "all";
context.cellPortalPageState.groupCellsView = "cards";
context.renderCellLeaderPortal();
const compHtml = portalContainer.innerHTML;
check("Comparison tab renders cards with all 3 cells by default",
  compHtml.includes("Célula Alpha Vida") &&
  compHtml.includes("Célula Alpha Esperança") &&
  compHtml.includes("Célula Alpha Graça") &&
  compHtml.includes("cell-group-cards-grid"));
check("Comparison tab contains search filter data-cell-group-search",
  compHtml.includes("data-cell-group-search"));
check("Comparison tab contains view mode toggle buttons for Card and Table",
  compHtml.includes('data-cell-group-cells-view="cards"') &&
  compHtml.includes('data-cell-group-cells-view="table"'));
check("Comparison tab contains cell inspection button data-cell-group-inspect",
  compHtml.includes('data-cell-group-inspect="cell-1"'));
check("Comparison tab contains WhatsApp contact link",
  compHtml.includes("wa.me/258841112222"));

// Test switching to Table mode
context.cellPortalPageState.groupCellsView = "table";
context.renderCellLeaderPortal();
const compTableHtml = portalContainer.innerHTML;
check("Comparison tab switches cleanly to table mode",
  compTableHtml.includes("cell-group-matrix-row") &&
  compTableHtml.includes("Célula Alpha Vida"));

// Restore default cards mode
context.cellPortalPageState.groupCellsView = "cards";

// --- Test 10: Tab 3 (Multiplication & Readiness) rendering ---
context.cellPortalPageState.groupTab = "multiplication";
context.renderCellLeaderPortal();
const multHtml = portalContainer.innerHTML;
check("Multiplication tab renders pipeline card",
  multHtml.includes("cell-group-multiplication-card") || multHtml.includes("Princípio Bíblico"));
check("Multiplication tab shows readiness criteria (15+ members, assistant, etc.)",
  multHtml.includes("15 Membros") || multHtml.includes("15+ membros"));

// --- Test 11: Tab 4 (Reports & Compliance Board) rendering ---
context.cellPortalPageState.groupTab = "reports";
context.renderCellLeaderPortal();
const repHtml = portalContainer.innerHTML;
check("Reports compliance board highlights missing report for Célula Alpha Graça",
  repHtml.includes("Célula Alpha Graça") && repHtml.includes("Pendente"));
check("Reports compliance board provides 1-click WhatsApp reminder",
  repHtml.includes("wa.me/258855556666"));

// --- Test 12: Tab 5 (Leaders & Training Pipeline) rendering ---
context.cellPortalPageState.groupTab = "leaders";
context.renderCellLeaderPortal();
const leadHtml = portalContainer.innerHTML;
check("Leaders tab lists cell leaders with training status",
  leadHtml.includes("Irmão Carlos") && leadHtml.includes("Escola de Fundação"));

// --- Test 13: Cell Inspection Mode (cellDetail) ---
context.cellPortalPageState.groupTab = "cellDetail";
context.cellPortalPageState.cellId = "cell-1";
context.renderCellLeaderPortal();
const detailHtml = portalContainer.innerHTML;
check("Inspection mode renders top back banner to group dashboard",
  detailHtml.includes("data-cell-group-tab=\"overview\"") && detailHtml.includes("Voltar ao Painel do Grupo"));
check("Inspection mode displays individual cell details and modules",
  detailHtml.includes("Célula Alpha Vida") && detailHtml.includes("cell-portal-chart-grid"));

// --- Test 14: Single Cell Leader Backwards Compatibility ---
const singleCellLeader = {
  id: "user-single",
  name: "Líder Solitário",
  role: "Cell Leader",
  cell_id: "cell-1",
  department_permissions: []
};
context.activeUser = singleCellLeader;
context.cellPortalPageState.groupTab = "overview";
context.cellPortalPageState.cellId = "cell-1";
context.renderCellLeaderPortal();
const singleLeaderHtml = portalContainer.innerHTML;
check("Single cell leader does not render group tab bar",
  !singleLeaderHtml.includes("cell-group-tab-bar"));
check("Single cell leader renders 12 modules directly without supervision hero",
  singleLeaderHtml.includes("cell-portal-hero") && singleLeaderHtml.includes("cell-portal-chart-grid"));

console.log(`\n========================================`);
console.log(`Cell Group Leader Portal: ${passed} passed, ${failed} failed`);
console.log(`========================================\n`);

process.exit(failed ? 1 : 0);
