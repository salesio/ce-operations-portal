import fs from "node:fs";
import vm from "node:vm";

console.log("=== Testing Notification Scoping & Role Isolation ===");

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.error(`FAIL: ${message}`);
    failed++;
  }
}

// 1. Setup a browser-like sandbox to load dashboard notification functions
const dashboardSrc = fs.readFileSync("js/dashboard.js", "utf8");

// Extract notificationModuleAccess and notificationMatchesUser functions from dashboard.js
const sandbox = {
  window: {},
  document: {
    addEventListener: () => {},
    getElementById: () => null,
    querySelector: () => null,
  },
  console,
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  },
  state: { notifications: [] },
  activeUser: null,
  saveState: () => {},
  updateNotificationCenter: () => {},
  L: (k) => k,
  notificationModules: [
    "system", "members", "cell", "cellReports", "finance", "requisitions",
    "staffHr", "counseling", "media", "fevo", "firstTimers", "followUps",
    "foundation", "sacraments", "reports", "accessControl", "settings"
  ],
  normalizeRoleKey: (role) => {
    const raw = String(role || "").trim();
    const l = raw.toLowerCase();
    if (l.includes("cell leader") || l.includes("líder de célula") || l.includes("lider de celula")) return "Cell Leader";
    if (l.includes("cell group leader") || l.includes("líder de grupo")) return "Cell Group Leader";
    if (l.includes("cell ministry") || l.includes("ministério de células") || l.includes("manganhela")) return "Cell Ministry Head";
    if (l.includes("super admin") || l.includes("superadmin")) return "Super Admin";
    if (l.includes("finance head") || l.includes("responsável pelas finanças")) return "Finance Head";
    if (l.includes("finance officer") || l.includes("tesoureiro")) return "Finance Officer";
    if (l.includes("main pastor") || l.includes("pastor presidente") || l.includes("pastor sénior")) return "Main Pastor";
    if (l.includes("pastor")) return "Pastor";
    if (l.includes("media")) return "Media Director";
    if (l.includes("counselor") || l.includes("conselheiro")) return "Counselor";
    return raw;
  }
};

sandbox.window = sandbox;

// Run the script or extract the functions
vm.createContext(sandbox);

// Extract the relevant functions using regex or slice
const moduleAccessMatch = dashboardSrc.match(/function notificationModuleAccess[\s\S]*?\n\}/);
const matchesUserMatch = dashboardSrc.match(/function notificationMatchesUser[\s\S]*?\n\}/);

if (!moduleAccessMatch || !matchesUserMatch) {
  console.error("Could not find notification functions in dashboard.js");
  process.exit(1);
}

vm.runInContext(moduleAccessMatch[0], sandbox);
vm.runInContext(matchesUserMatch[0], sandbox);

const notificationMatchesUser = sandbox.notificationMatchesUser;
const notificationModuleAccess = sandbox.notificationModuleAccess;

assert(typeof notificationMatchesUser === "function", "notificationMatchesUser is defined");
assert(typeof notificationModuleAccess === "function", "notificationModuleAccess is defined");

// --- Define Test Users ---
const userEduarda = {
  id: "u-eduarda-001",
  name: "Eduarda Paula Manganhela",
  email: "eduardapaula.jm@gmail.com",
  role: "Cell Ministry Head",
  role_name: "Responsável do Ministério de Células & Relatórios",
  roles: ["cell ministry head", "responsável do ministério de células & relatórios", "cell leader", "staff member"],
  department_permissions: ["cell", "cellReports", "cellMinistry", "cellEvaluation", "reports", "members"],
  can_view_all_churches: true,
  church_id: "ch-maputo-central"
};

const userFinanceHead = {
  id: "u-finance-001",
  name: "Finance Administrator",
  email: "finance@embaixadadecristo.org",
  role: "Finance Head",
  role_name: "Responsável pelas Finanças",
  roles: ["finance head", "finance officer"],
  department_permissions: ["finance", "requisitions", "reports"],
  can_view_all_churches: true,
  church_id: "ch-maputo-central"
};

const userMainPastor = {
  id: "u-pastor-001",
  name: "Pastor Valdemiro Sitoe",
  email: "pastor@embaixadadecristo.org",
  role: "Main Pastor",
  role_name: "Pastor Presidente",
  roles: ["main pastor", "pastor"],
  department_permissions: ["counseling", "members", "firstTimers", "reports", "finance"],
  can_view_all_churches: true,
  church_id: "ch-maputo-central"
};

const userCellLeaderA = {
  id: "u-cell-leader-a",
  name: "Líder Célula Betel",
  role: "Cell Leader",
  role_name: "Líder de Célula",
  roles: ["cell leader"],
  department_permissions: ["cell"],
  cell_id: "cell-betel-01",
  church_id: "ch-maputo-central",
  can_view_all_churches: false
};

const userCellLeaderB = {
  id: "u-cell-leader-b",
  name: "Líder Célula Sinai",
  role: "Cell Leader",
  role_name: "Líder de Célula",
  roles: ["cell leader"],
  department_permissions: ["cell"],
  cell_id: "cell-sinai-02",
  church_id: "ch-maputo-central",
  can_view_all_churches: false
};

const userSuperAdmin = {
  id: "u-superadmin-001",
  name: "Super Administrator",
  role: "Super Admin",
  roles: ["superadmin"],
  department_permissions: ["*"],
  can_view_all_churches: true
};

// --- Test Cases ---

// Test 1: Module access checks for Eduarda
assert(notificationModuleAccess("cell", userEduarda) === true, "Eduarda has access to 'cell' module notifications");
assert(notificationModuleAccess("cellReports", userEduarda) === true, "Eduarda has access to 'cellReports' module notifications");
assert(notificationModuleAccess("members", userEduarda) === true, "Eduarda has access to 'members' module notifications");
assert(notificationModuleAccess("finance", userEduarda) === false, "Eduarda DOES NOT have access to 'finance' module notifications");
assert(notificationModuleAccess("counseling", userEduarda) === false, "Eduarda DOES NOT have access to 'counseling' module notifications");
assert(notificationModuleAccess("media", userEduarda) === false, "Eduarda DOES NOT have access to 'media' module notifications");
assert(notificationModuleAccess("fevo", userEduarda) === false, "Eduarda DOES NOT have access to 'fevo' module notifications");

// Test 2: Finance notification targeted to Finance Head
const financeNotif = {
  id: "not-fin-001",
  title: "Reconciliação Bancária Pendente",
  message: "Existe uma reconciliação que necessita de aprovação",
  module: "finance",
  scope: "role",
  recipient_role: "Finance Head"
};

assert(notificationMatchesUser(financeNotif, userFinanceHead) === true, "Finance Head receives finance notification");
assert(notificationMatchesUser(financeNotif, userEduarda) === false, "Eduarda DOES NOT receive Finance Head notification");
assert(notificationMatchesUser(financeNotif, userCellLeaderA) === false, "Cell Leader DOES NOT receive Finance Head notification");

// Test 3: Finance notification created with legacy/default scope "national" but recipient_role: "Finance Head"
const financeNotifNationalLeak = {
  id: "not-fin-002",
  title: "Alerta de Caixa",
  message: "Saldo abaixo do limite mínimo",
  module: "finance",
  scope: "national",
  recipient_role: "Finance Head"
};

assert(notificationMatchesUser(financeNotifNationalLeak, userFinanceHead) === true, "Finance Head matches finance alert");
assert(notificationMatchesUser(financeNotifNationalLeak, userEduarda) === false, "Eduarda DOES NOT receive national-scoped Finance notification");
assert(notificationMatchesUser(financeNotifNationalLeak, userCellLeaderA) === false, "Cell Leader DOES NOT receive national-scoped Finance notification");

// Test 4: Private direct notification for Pastor
const privatePastorNotif = {
  id: "not-priv-001",
  title: "Pedido de Aconselhamento Confidencial",
  message: "Membro solicita atendimento urgente",
  module: "counseling",
  scope: "user",
  recipient_user_id: "u-pastor-001"
};

assert(notificationMatchesUser(privatePastorNotif, userMainPastor) === true, "Pastor receives confidential counseling request");
assert(notificationMatchesUser(privatePastorNotif, userEduarda) === false, "Eduarda CANNOT see Pastor's private notification");
assert(notificationMatchesUser(privatePastorNotif, userFinanceHead) === false, "Finance Head CANNOT see Pastor's private notification");

// Test 5: Private notification with mismatched user id even if scope was set to "national"
const privateLeakNotif = {
  id: "not-priv-002",
  title: "Mensagem Pessoal",
  message: "Nota privada",
  module: "system",
  scope: "national",
  recipient_user_id: "u-pastor-001"
};

assert(notificationMatchesUser(privateLeakNotif, userMainPastor) === true, "Target user matches private notification");
assert(notificationMatchesUser(privateLeakNotif, userEduarda) === false, "Eduarda DOES NOT receive private notification for someone else (even if scope=national)");
assert(notificationMatchesUser(privateLeakNotif, userSuperAdmin) === false, "Super Admin does NOT intercept private user notifications");

// Test 6: Cell Ministry notification targeted to Cell Ministry Head
const cellMinistryNotif = {
  id: "not-cell-001",
  title: "Relatório de Célula Submetido",
  message: "Novo relatório semanal recebido da Província",
  module: "cellReports",
  scope: "role",
  recipient_role: "Cell Ministry Head"
};

assert(notificationMatchesUser(cellMinistryNotif, userEduarda) === true, "Eduarda receives Cell Ministry Head notifications");
assert(notificationMatchesUser(cellMinistryNotif, userFinanceHead) === false, "Finance Head DOES NOT receive Cell Ministry notification");

// Test 7: Cell specific notification targeted to a specific cell
const cellSpecificNotif = {
  id: "not-cell-002",
  title: "Reunião de Líderes Betel",
  message: "Avisos específicos da célula Betel",
  module: "cell",
  scope: "national",
  recipient_role: "Cell Leader",
  metadata: { cell_id: "cell-betel-01" }
};

assert(notificationMatchesUser(cellSpecificNotif, userCellLeaderA) === true, "Betel Leader receives Betel cell notification");
assert(notificationMatchesUser(cellSpecificNotif, userCellLeaderB) === false, "Sinai Leader DOES NOT receive Betel cell notification");

// Test 8: Super Admin receives system-wide notifications
const broadcastNotif = {
  id: "not-sys-001",
  title: "Manutenção do Portal Agendada",
  message: "O portal estará em manutenção domingo às 23h",
  module: "system",
  scope: "national"
};

assert(notificationMatchesUser(broadcastNotif, userSuperAdmin) === true, "Super Admin receives system broadcast");
assert(notificationMatchesUser(broadcastNotif, userMainPastor) === true, "Pastor receives system broadcast");
assert(notificationMatchesUser(broadcastNotif, userEduarda) === true, "Eduarda receives system broadcast");
assert(notificationMatchesUser(broadcastNotif, userFinanceHead) === true, "Finance Head receives system broadcast");

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
