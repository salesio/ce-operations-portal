import assert from "assert";
import {
  getSmtpConfig,
  renderNotificationTemplate,
  dispatchEmailNotification,
  getDispatchHistory,
  formatMaputoDateTime,
  verifySmtpConnection,
} from "../server/email-service.mjs";

console.log("=== RUNNING EMAIL NOTIFICATION & SMTP TEST SUITE ===");

// TEST 1: Config loading
console.log("\n--- TEST 1: SMTP Config Loading ---");
const config = getSmtpConfig();
assert(config.host, "SMTP host must be defined");
assert(config.port, "SMTP port must be defined");
assert(config.fromEmail, "Sender email must be defined");
assert(config.fromName, "Sender name must be defined");
console.log("PASS: getSmtpConfig loaded defaults:", {
  host: config.host,
  port: config.port,
  fromEmail: config.fromEmail,
  isConfigured: config.isConfigured,
});

// TEST 2: Template Rendering for Google & GitHub standards in Portuguese
console.log("\n--- TEST 2: Template Rendering (Portuguese & Security Standards) ---");
const welcomeTpl = renderNotificationTemplate({
  type: "account_associated",
  userName: "Marcos Langa",
  userEmail: "marcos.langa@gmail.com",
  userRole: "Líder de Célula",
  churchName: "E.C. Maputo Central - Sede",
  cellName: "Betel",
  cellGroupName: "Diamantes",
  performedBy: "Pastor Valdemiro",
});

assert(welcomeTpl.subject.includes("associada com sucesso"), "Subject must indicate successful association");
assert(welcomeTpl.html.includes("Christ Embassy"), "Header must include Christ Embassy branding");
assert(welcomeTpl.html.includes("marcos.langa@gmail.com"), "Must include personal email");
assert(welcomeTpl.html.includes("Diamantes") && welcomeTpl.html.includes("Betel"), "Must include cell and group name");
assert(welcomeTpl.html.includes("Horário de Maputo"), "Timestamp must be in Maputo time");
assert(welcomeTpl.html.includes("Verificação de Segurança"), "Must have standard security disclaimer");

const emailChangedTpl = renderNotificationTemplate({
  type: "email_changed",
  userName: "Adriano Ouana",
  userEmail: "adriano.novo@hotmail.com",
  oldEmail: "adriano.antigo@ce-mozambique.org",
  newEmail: "adriano.novo@hotmail.com",
  userRole: "Líder de Grupo",
});
assert(emailChangedTpl.subject.includes("Alerta de Segurança"), "Email change must be flagged as Security Alert");
assert(emailChangedTpl.html.includes("adriano.novo@hotmail.com"), "HTML must show new email");
assert(emailChangedTpl.html.includes("adriano.antigo@ce-mozambique.org"), "HTML must show previous email");

const pwChangedTpl = renderNotificationTemplate({
  type: "password_changed",
  userName: "Kassandra Mutaca",
  userEmail: "kassandra@gmail.com",
  userRole: "Directora F.E.V.O",
});
assert(pwChangedTpl.subject.includes("Palavra-passe alterada"), "Password change must have clear subject");
assert(pwChangedTpl.html.includes("kassandra@gmail.com"), "Must show account email");

console.log("PASS: All 3 transactional security templates render compliant HTML/Text in Portuguese");

// TEST 3: Email Dispatch & Simulation Handling
console.log("\n--- TEST 3: Email Dispatch & Audit Trail ---");
const dispatchRes = await dispatchEmailNotification({
  type: "account_associated",
  to: "novo.lider@gmail.com",
  name: "Irmão Teste Langa",
  role: "Líder de Célula",
  church: "E.C. Maputo Central - Sede",
  cell: "Betel",
  cellGroup: "Diamantes",
});
assert(dispatchRes.ok, "Dispatch must succeed (in real or simulated mode)");
assert.strictEqual(dispatchRes.recipient, "novo.lider@gmail.com", "Recipient must match");

const history = getDispatchHistory();
assert(history.length >= 1, "Dispatch must be recorded in history");
const last = history[0];
assert.strictEqual(last.recipient, "novo.lider@gmail.com", "History must record recipient");
assert.strictEqual(last.type, "account_associated", "History must record type");
console.log("PASS: dispatchEmailNotification recorded successfully in dispatch history:", {
  recipient: last.recipient,
  status: last.status,
  type: last.type,
});

// TEST 4: Live HTTP API verification against local server
console.log("\n--- TEST 4: HTTP API Endpoints (/api/email/*) ---");
const statusRes = await fetch("http://localhost:5173/api/email/status");
assert.strictEqual(statusRes.status, 200, "GET /api/email/status must return 200");
const statusJson = await statusRes.json();
assert(statusJson.ok, "Status response ok must be true");
assert(statusJson.config, "Must return active config");

const testRes = await fetch("http://localhost:5173/api/email/test", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ to: "lider.celula@gmail.com", name: "Líder de Teste" }),
});
assert.strictEqual(testRes.status, 200, "POST /api/email/test must return 200");
const testJson = await testRes.json();
assert(testJson.ok, "Test email dispatch must succeed");
assert.strictEqual(testJson.recipient, "lider.celula@gmail.com");

console.log("PASS: /api/email/status and /api/email/test endpoints responded with 200 OK");

console.log("\n==========================================");
console.log("ALL EMAIL NOTIFICATION SYSTEM TESTS PASSED!");
console.log("==========================================");
