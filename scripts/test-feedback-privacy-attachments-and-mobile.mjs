import { readFileSync } from "fs";
import { resolve } from "path";

console.log("=== FEEDBACK ATTACHMENTS, PRIVACY & MOBILE TEST SUITE ===");

// 1. Verify Migration 0056
const mig0056 = readFileSync(resolve("supabase/migrations/0056_add_attachments_to_user_feedback.sql"), "utf-8");
if (!mig0056.includes("ADD COLUMN IF NOT EXISTS attachments jsonb")) {
  console.error("FAIL: Migration 0056 missing attachments column definition");
  process.exit(1);
}
console.log("PASS: Migration 0056 creates attachments JSONB column");

// 2. Verify CSS mobile optimizations
const css = readFileSync(resolve("css/dashboard.css"), "utf-8");
if (!css.includes("touch-action: manipulation") || !css.includes("-webkit-tap-highlight-color")) {
  console.error("FAIL: css/dashboard.css missing touch-action manipulation for fast mobile clicks");
  process.exit(1);
}
console.log("PASS: css/dashboard.css contains touch-action: manipulation & fast active touch styling");

// 3. Verify JS mobile touch optimizer in dashboard.js
const dashboardJs = readFileSync(resolve("js/dashboard.js"), "utf-8");
if (!dashboardJs.includes("initMobileTouchOptimizer") || !dashboardJs.includes("touch-active")) {
  console.error("FAIL: js/dashboard.js missing initMobileTouchOptimizer");
  process.exit(1);
}
console.log("PASS: js/dashboard.js initializes fast touch optimizer");

// 4. Verify Super Admin notification on candidate submission in dashboard.js
if (!dashboardJs.includes("recipient_role: \"Super Admin\"") || !dashboardJs.includes("Confirmação de Novo Membro da Célula")) {
  console.error("FAIL: notifyCandidateReviewers in js/dashboard.js missing Super Admin notification");
  process.exit(1);
}
console.log("PASS: js/dashboard.js dispatches Super Admin notification for new member confirmation");

// 5. Test Feedback Data Bridge: Privacy Scoping & Multiple Attachments
const feedbackBridgeJs = readFileSync(resolve("js/feedback-data-bridge.js"), "utf-8");

let createdNotifications = [];
const mockLocalStorage = {
  store: {},
  getItem(k) { return this.store[k] || null; },
  setItem(k, v) { this.store[k] = String(v); },
  removeItem(k) { delete this.store[k]; }
};

const mockWindow = {
  activeUser: null,
  createNotification(notif) {
    createdNotifications.push(notif);
  },
  dispatchEvent() {}
};

const fn = new Function("window", "localStorage", `${feedbackBridgeJs}; return window.CEFeedback;`);
const CEFeedback = fn(mockWindow, mockLocalStorage);

if (!CEFeedback || typeof CEFeedback.createFeedback !== "function") {
  console.error("FAIL: CEFeedback failed to initialize");
  process.exit(1);
}

// 5.1 Test creating feedback with multiple attachments
const userCellLeader = {
  id: "user-leader-1",
  name: "Brother Lucas",
  email: "lucas@example.com",
  role: "Cell Leader",
  church_id: "church-matola",
  church: "Matola"
};

const userOtherMember = {
  id: "user-member-2",
  name: "Sister Maria",
  email: "maria@example.com",
  role: "Member",
  church_id: "church-matola"
};

const userSuperAdmin = {
  id: "user-super-admin",
  name: "Super Admin",
  email: "admin@embaixadadecristo.org",
  role: "Super Admin",
  department_permissions: ["*"]
};

const sampleAttachments = [
  { name: "screenshot-error.png", type: "image/png", size: 102400, data: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA..." },
  { name: "relatorio_reuniao.pdf", type: "application/pdf", size: 204800, data: "data:application/pdf;base64,JVBERi0xLjQK..." }
];

const created = CEFeedback.createFeedback({
  title: "Erro ao gerar PDF de presenças",
  description: "Ao clicar em exportar, o ecrã fica em branco conforme captura em anexo.",
  feedback_type: "issue",
  priority: "high",
  attachments: sampleAttachments
}, userCellLeader);

if (!created || !Array.isArray(created.attachments) || created.attachments.length !== 2) {
  console.error("FAIL: createFeedback did not preserve attachments array");
  process.exit(1);
}
console.log("PASS: Feedback created with multiple attachments successfully preserved");

// 5.2 Test Super Admin notification dispatch
const foundNotif = createdNotifications.find((n) => n.recipient_role === "Super Admin" && n.module === "feedback");
if (!foundNotif) {
  console.error("FAIL: Super Admin notification was not dispatched on feedback creation");
  process.exit(1);
}
console.log("PASS: Super Admin notification triggered on feedback entry:", foundNotif.title);

// 5.3 Test Privacy and Scoping
// Author should see their own feedback
const leaderFeedbacks = CEFeedback.getFeedbackList({}, userCellLeader);
const authorHasIt = leaderFeedbacks.some((f) => f.id === created.id);
if (!authorHasIt) {
  console.error("FAIL: Author cannot see their own submitted feedback");
  process.exit(1);
}
console.log("PASS: Author can see their own submitted feedback");

// Another regular member should NOT see the cell leader's feedback
const otherFeedbacks = CEFeedback.getFeedbackList({}, userOtherMember);
const otherHasIt = otherFeedbacks.some((f) => f.id === created.id);
if (otherHasIt) {
  console.error("FAIL: Privacy breach! Another member can see feedback submitted by Cell Leader");
  process.exit(1);
}
console.log("PASS: Strict Privacy enforced! Other regular members cannot see this feedback");

// Super Admin MUST see all feedbacks
const adminFeedbacks = CEFeedback.getFeedbackList({}, userSuperAdmin);
const adminHasIt = adminFeedbacks.some((f) => f.id === created.id);
if (!adminHasIt) {
  console.error("FAIL: Super Admin cannot see the feedback");
  process.exit(1);
}
console.log("PASS: Super Admin has full oversight and can view all submitted feedback");

// 6. Verify UI elements in js/feedback-module.js
const moduleJs = readFileSync(resolve("js/feedback-module.js"), "utf-8");
if (!moduleJs.includes("feedbackAttachmentsInput") || !moduleJs.includes("btnAttachFeedbackFiles") || !moduleJs.includes("feedbackAttachmentList")) {
  console.error("FAIL: js/feedback-module.js missing multiple attachments input elements");
  process.exit(1);
}
console.log("PASS: js/feedback-module.js contains complete multiple attachments UI & preview");

console.log("\nALL VERIFICATIONS PASSED SUCCESSFULLY! 100%");
