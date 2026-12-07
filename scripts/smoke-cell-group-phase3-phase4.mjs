/**
 * Smoke test suite for Phase 3 and Phase 4 of the Cell Group Leader Executive Cockpit.
 * Validates:
 * - Phase 3: Multiplication & Growth Indicators, Strategic Scoreboard, Reports Accountability Board & WhatsApp reminders
 * - Phase 4: Slide-over Supervision Drawer (#cellSupervisionDrawer), Vital Stats, Latest Report Breakdown, Action Plans CRUD & WhatsApp Coaching
 */

import fs from "fs";
import vm from "vm";

let passed = 0;
let failed = 0;

const check = (name, condition) => {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${name}`);
  }
};

console.log("=== Phase 3 & 4 Smoke Test Suite ===\n");

// --- 1. HTML Verification ---
console.log("--- Checking index.html Structure ---");
const html = fs.readFileSync("./index.html", "utf8");
check("index.html contains #cellSupervisionDrawerBackdrop", html.includes('id="cellSupervisionDrawerBackdrop"'));
check("index.html contains #cellSupervisionDrawer aside element", html.includes('id="cellSupervisionDrawer"'));
check("index.html contains #cellSupervisionDrawerEyebrow", html.includes('id="cellSupervisionDrawerEyebrow"'));
check("index.html contains #cellSupervisionDrawerTitle", html.includes('id="cellSupervisionDrawerTitle"'));
check("index.html contains #cellSupervisionDrawerBody", html.includes('id="cellSupervisionDrawerBody"'));
check("index.html contains #cellSupervisionDrawerFoot", html.includes('id="cellSupervisionDrawerFoot"'));
check("index.html contains close button data-cell-supervision-drawer-close", html.includes('data-cell-supervision-drawer-close'));

// --- 2. CSS Verification ---
console.log("\n--- Checking css/dashboard.css Styles ---");
const css = fs.readFileSync("./css/dashboard.css", "utf8");
check("CSS contains .cell-supervision-drawer rules", css.includes(".cell-supervision-drawer"));
check("CSS contains .drawer-section-title rules", css.includes(".drawer-section-title"));
check("CSS contains .cell-multiplication-target-box rules", css.includes(".cell-multiplication-target-box"));
check("CSS contains .cell-report-filter-pill rules", css.includes(".cell-report-filter-pill"));
check("CSS contains .cell-action-plan-item rules", css.includes(".cell-action-plan-item"));

// --- 3. JavaScript Runtime Environment Setup ---
console.log("\n--- Setting Up Mock Browser Environment ---");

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
    querySelector: () => makeMockElement(),
    querySelectorAll: () => [],
    innerHTML: "",
    textContent: "",
    dataset,
    value: ""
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
  navigator: {
    clipboard: {
      writeText: async () => Promise.resolve()
    }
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
  clearInterval: clearInterval,
  requestAnimationFrame: (cb) => { if (typeof cb === "function") cb(); }
};
context.window = context;
context.globalThis = context;
vm.createContext(context);

// Load access-control.js and dashboard.js
const accessControlCode = fs.readFileSync("./js/access-control.js", "utf8");
vm.runInContext(accessControlCode, context);

const dashboardCode = fs.readFileSync("./js/dashboard.js", "utf8");
vm.runInContext(dashboardCode, context);

// Register DOM elements matching index.html
elementMap.set("cellSupervisionDrawer", makeMockElement("aside"));
elementMap.set("cellSupervisionDrawerBackdrop", makeMockElement("div"));
elementMap.set("cellSupervisionDrawerEyebrow", makeMockElement("span"));
elementMap.set("cellSupervisionDrawerTitle", makeMockElement("h2"));
elementMap.set("cellSupervisionDrawerBody", makeMockElement("div"));
elementMap.set("cellSupervisionDrawerFoot", makeMockElement("div"));

// Verify Phase 3 & 4 functions exist
console.log("\n--- Checking Phase 3 & 4 Functions ---");
check("makeCellWhatsAppMultiplicationUrl function exists", typeof context.makeCellWhatsAppMultiplicationUrl === "function");
check("makeActionPlanWhatsAppUrl function exists", typeof context.makeActionPlanWhatsAppUrl === "function");
check("openCellSupervisionDrawer function exists", typeof context.openCellSupervisionDrawer === "function");
check("closeCellSupervisionDrawer function exists", typeof context.closeCellSupervisionDrawer === "function");
check("renderCellDrawerActionPlansList function exists", typeof context.renderCellDrawerActionPlansList === "function");
check("openCellMultiplicationPlanModal function exists", typeof context.openCellMultiplicationPlanModal === "function");
check("submitCellMultiplicationPlanForm function exists", typeof context.submitCellMultiplicationPlanForm === "function");
check("openCellGroupTargetsModal function exists", typeof context.openCellGroupTargetsModal === "function");
check("submitCellGroupTargetsForm function exists", typeof context.submitCellGroupTargetsForm === "function");
check("copyPendingCellReportsList function exists", typeof context.copyPendingCellReportsList === "function");

// Test makeCellWhatsAppMultiplicationUrl
const multUrl = context.makeCellWhatsAppMultiplicationUrl("841234567", "Pastor Paulo", "Alpha Vida", true);
check("makeCellWhatsAppMultiplicationUrl generates valid WhatsApp URL with +258", multUrl.startsWith("https://wa.me/258841234567?text="));
check("makeCellWhatsAppMultiplicationUrl contains cell name and leader name", multUrl.includes(encodeURIComponent("Alpha Vida")) && multUrl.includes(encodeURIComponent("Pastor Paulo")));

// Test makeActionPlanWhatsAppUrl
const apUrl = context.makeActionPlanWhatsAppUrl("849998877", "Irmão Gilberto", "Alpha Vida", "Treinar anfitriões", "2026-11-20", true);
check("makeActionPlanWhatsAppUrl generates valid WhatsApp URL with wa.me/258", apUrl.startsWith("https://wa.me/258849998877?text="));
check("makeActionPlanWhatsAppUrl contains encoded action text", apUrl.includes(encodeURIComponent("Treinar anfitriões")));
check("makeActionPlanWhatsAppUrl contains target due date", apUrl.includes(encodeURIComponent("2026-11-20")));

// --- Set Up Mock State for Group Leader ---
context.state.cellGroups = [
  { id: "grp-alpha", group_name: "Grupo Alpha", church_id: "church-1", leader_name: "Leopold Nyongbet Kusi" }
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
    status: "active",
    target_multiplication_date: "2026-11-30",
    proposed_daughter_leader: "Diácono Lucas",
    proposed_daughter_venue: "Bairro Central Rua 4"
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
  }
];

context.state.cells = context.state.cellRegistry;

context.state.cellReports = [
  {
    id: "rep-1",
    cell_id: "cell-1",
    cell_name: "Célula Alpha Vida",
    cell_group_id: "grp-alpha",
    meeting_date: "2026-10-25",
    attendance_count: 19,
    first_timers: 3,
    new_converts: 2,
    topic: "O Poder da Oração",
    status: "submitted",
    notes: "Grande mover do Espírito."
  },
  {
    id: "rep-2",
    cell_id: "cell-2",
    cell_name: "Célula Alpha Esperança",
    cell_group_id: "grp-alpha",
    meeting_date: "2026-10-25",
    attendance_count: 11,
    first_timers: 1,
    new_converts: 0,
    topic: "Fé Vitoriosa",
    status: "submitted"
  }
];

context.state.members = [
  { id: "m-1", full_name: "Diácono Lucas", cell_id: "cell-1", alec_graduated: true, foundation_school_graduated: true },
  { id: "m-2", full_name: "Irmão Pedro", cell_id: "cell-3", alec_graduated: false, foundation_school_graduated: true }
];

context.state.cellLeadership = {
  cells: context.state.cellRegistry,
  actionPlans: [
    {
      id: "plan-1",
      church_id: "church-1",
      cell_id: "cell-1",
      cell_name: "Célula Alpha Vida",
      leader_name: "Irmão Carlos",
      action: "Formar 2 novos anfitriões",
      owner: "Diácono Lucas",
      due_date: "2026-11-20",
      status: "in_progress",
      notes: "Em andamento"
    }
  ],
  groupTargets: {
    "grp-alpha": {
      souls_target: 60,
      cells_target: 4,
      assistants_target: 5
    }
  }
};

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
context.cellPortalContextState.ready = true;
context.cellPortalContextState.loading = false;

const portalContainer = elementMap.get("content") || makeMockElement();
elementMap.set("content", portalContainer);

// --- 4. Verify Phase 3: Multiplication & Growth Indicators Tab ---
console.log("\n--- Checking Phase 3: Multiplication & Growth Indicators Tab ---");
context.cellPortalPageState.groupTab = "multiplication";
context.cellPortalPageState.groupSoulsTarget = 60;
context.cellPortalPageState.groupCellsTarget = 4;
context.cellPortalPageState.groupAssistantsTarget = 5;

context.renderCellLeaderPortal();
const multHtml = portalContainer.innerHTML;

check("Multiplication tab renders Quarterly Strategic Scoreboard", multHtml.includes("Metas Estratégicas do Grupo") || multHtml.includes("Group Strategic Targets"));
check("Multiplication tab displays Souls to Win target", multHtml.includes("Almas Ganhas") && multHtml.includes("60"));
check("Multiplication tab displays New Cells to Plant target", multHtml.includes("Novas Células a Plantar") && multHtml.includes("4"));
check("Multiplication tab displays Assistant Leaders target", multHtml.includes("Assistentes em Formação") && multHtml.includes("5"));
check("Multiplication tab contains edit targets button data-open-group-targets-modal", multHtml.includes("data-open-group-targets-modal"));
check("Multiplication tab renders 4-point readiness checklist per cell", multHtml.includes("15+ Membros") || multHtml.includes("15 Membros"));
check("Multiplication tab renders multiplication target box with date", multHtml.includes("cell-multiplication-target-box") && multHtml.includes("2026-11-30"));
check("Multiplication tab contains data-cell-multiplication-plan trigger", multHtml.includes('data-cell-multiplication-plan="cell-1"'));
check("Multiplication tab contains 1-click WhatsApp coaching link", multHtml.includes("wa.me/258841112222"));
check("Multiplication tab contains data-cell-group-drawer button", multHtml.includes('data-cell-group-drawer="cell-1"'));

// --- 5. Verify Phase 3: Reports Accountability Board Tab ---
console.log("\n--- Checking Phase 3: Reports Accountability Board Tab ---");
context.cellPortalPageState.groupTab = "reports";
context.renderCellLeaderPortal();
const reportsHtml = portalContainer.innerHTML;

check("Reports tab contains filter pills (all, pending, submitted)",
  reportsHtml.includes('data-cell-reports-filter="all"') &&
  reportsHtml.includes('data-cell-reports-filter="pending"') &&
  reportsHtml.includes('data-cell-reports-filter="submitted"'));
check("Reports tab contains instant search input data-cell-reports-search", reportsHtml.includes("data-cell-reports-search"));
check("Reports tab contains bulk action [Copiar Pendentes]", reportsHtml.includes("data-cell-copy-pending-list"));
check("Reports tab highlights pending cell (Célula Alpha Graça) with WhatsApp reminder",
  reportsHtml.includes("Célula Alpha Graça") && reportsHtml.includes("wa.me/258855556666"));
check("Reports tab submitted cell has data-cell-group-drawer button",
  reportsHtml.includes('data-cell-group-drawer="cell-1"'));

// --- 6. Verify Phase 4: Slide-over Supervision Drawer & Supervisory Action Plans ---
console.log("\n--- Checking Phase 4: Slide-over Supervision Drawer & Supervisory Action Plans ---");
const drawerEl = elementMap.get("cellSupervisionDrawer");
const backdropEl = elementMap.get("cellSupervisionDrawerBackdrop");
const titleEl = elementMap.get("cellSupervisionDrawerTitle");
const bodyEl = elementMap.get("cellSupervisionDrawerBody");
const footEl = elementMap.get("cellSupervisionDrawerFoot");

// Open drawer for cell-1
context.openCellSupervisionDrawer("cell-1");

check("openCellSupervisionDrawer removes d-none and adds is-open to drawer",
  drawerEl.classList.contains("is-open") && !drawerEl.classList.contains("d-none"));
check("openCellSupervisionDrawer removes d-none from backdrop",
  backdropEl.classList.contains("is-open") && !backdropEl.classList.contains("d-none"));
check("Drawer title displays cell name (Célula Alpha Vida)",
  titleEl.textContent === "Célula Alpha Vida");
check("Drawer body renders vital stats (membros & presenças)",
  bodyEl.innerHTML.includes("18") && bodyEl.innerHTML.includes("membros"));
check("Drawer body renders main leader contact card with WhatsApp link",
  bodyEl.innerHTML.includes("Irmão Carlos") && bodyEl.innerHTML.includes("wa.me/258841112222"));
check("Drawer body renders assistant leader card with ALEC badge",
  bodyEl.innerHTML.includes("ALEC"));
check("Drawer body renders latest report breakdown (O Poder da Oração, 19 presentes)",
  bodyEl.innerHTML.includes("O Poder da Oração") && bodyEl.innerHTML.includes("19"));
check("Drawer body renders action plans form container",
  bodyEl.innerHTML.includes("cellDrawerActionPlanForm"));
check("Drawer body renders existing action plans list",
  bodyEl.innerHTML.includes("Formar 2 novos anfitriões"));
check("Drawer foot contains [Fechar] and [Abrir Portal Completo da Célula] buttons",
  footEl.innerHTML.includes("data-cell-supervision-drawer-close") && footEl.innerHTML.includes("data-cell-group-inspect"));

// Test closeCellSupervisionDrawer
context.closeCellSupervisionDrawer();
check("closeCellSupervisionDrawer removes is-open class from drawer",
  !drawerEl.classList.contains("is-open"));

// --- 7. Verify Phase 4: Comparison Table [Supervisionar] Drawer Trigger ---
console.log("\n--- Checking Phase 4: Comparison Table Drawer Trigger ---");
context.cellPortalPageState.groupTab = "comparison";
context.renderCellLeaderPortal();
const compHtml = portalContainer.innerHTML;

check("Comparison tab table contains [Supervisionar] data-cell-group-drawer trigger",
  compHtml.includes('data-cell-group-drawer="cell-1"'));
check("Comparison tab table preserves [Inspecionar] data-cell-group-inspect trigger",
  compHtml.includes('data-cell-group-inspect="cell-1"'));

console.log("\n========================================");
console.log(`Phase 3 & 4 Tests: ${passed} passed, ${failed} failed`);
console.log("========================================");

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
