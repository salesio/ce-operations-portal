/**
 * Test Suite for AI Reports Integration
 * Christ Embassy Mozambique Operations Portal
 */
import fs from "fs";
import path from "path";
import assert from "node:assert/strict";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

console.log("=== INITIATING AI REPORTS INTEGRATION TEST SUITE ===");
console.assert = (condition, ...message) => {
  if (!condition) throw new assert.AssertionError({ message: message.join(" ") || "AI reports assertion failed" });
};

// 1. Mock Browser Environment
const mockLocalStorage = {
  store: {},
  getItem(k) { return this.store[k] || null; },
  setItem(k, v) { this.store[k] = String(v); },
  removeItem(k) { delete this.store[k]; }
};

globalThis.window = {
  localStorage: mockLocalStorage,
  state: {},
  activeUser: null,
  CEAccessControl: {
    resolveModuleAccess(user, mod) {
      if (mod === "finance") {
        const canFinance = ["Super Admin", "Main Pastor", "Finance Head"].includes(user?.role);
        return { can_view: canFinance, scope: user?.role === "Super Admin" ? "national" : "church" };
      }
      return { can_view: true, scope: "church" };
    }
  }
};
globalThis.localStorage = mockLocalStorage;
globalThis.document = {
  createElement(tag) {
    return {
      tagName: tag,
      style: {},
      classList: {
        add() {},
        remove() {},
        toggle() {}
      },
      setAttribute() {},
      getAttribute() {},
      appendChild() {},
      querySelectorAll() { return []; },
      querySelector() { return null; },
      addEventListener() {}
    };
  },
  body: {
    appendChild() {},
    removeChild() {}
  },
  getElementById() { return null; }
};

// 2. Load Modules into Global Context
function loadModule(relPath) {
  const code = fs.readFileSync(path.join(rootDir, relPath), "utf8");
  const fn = new Function(code);
  fn();
}

loadModule("js/ai-reports-data-bridge.js");
loadModule("js/ai-report-context-engine.js");
loadModule("js/gemini-ai-service.js");
loadModule("js/ai-report-a4-viewer.js");
loadModule("js/ai-report-whatsapp-modal.js");

console.log("✓ All 5 AI modules evaluated successfully in mock environment.");

// Mock Portal State
const mockState = {
  churches: [
    { id: "church-1", church_name: "CE Maputo Central", province: "Maputo Cidade", pastor_in_charge: "Pastor John" },
    { id: "church-2", church_name: "CE Matola", province: "Maputo Província", pastor_in_charge: "Pastor David" }
  ],
  members: [
    { id: "m-1", full_name: "Carlos Nhaca", church_id: "church-1", cell_id: "cell-1", status: "Active" },
    { id: "m-2", full_name: "Maria Cossa", church_id: "church-1", cell_id: "cell-1", status: "Active" },
    { id: "m-3", full_name: "Pedro Tembe", church_id: "church-1", cell_id: "cell-2", status: "Active" },
    { id: "m-4", full_name: "Lucas Sithole", church_id: "church-2", cell_id: "cell-3", status: "Active" }
  ],
  firstTimers: [
    { id: "ft-1", full_name: "Novo Visitante 1", church_id: "church-1", cell_id: "cell-1", status: "Foundation School", is_converted: true },
    { id: "ft-2", full_name: "Novo Visitante 2", church_id: "church-2", cell_id: "cell-3", status: "Visitante" }
  ],
  followUps: [
    { id: "fu-1", church_id: "church-1", status: "Completed" },
    { id: "fu-2", church_id: "church-2", status: "Pending" }
  ],
  cells: [
    { id: "cell-1", name: "Célula Graça Abundante", church_id: "church-1", leader_name: "Líder Marta", members_count: 12 },
    { id: "cell-2", name: "Célula Vitória", church_id: "church-1", leader_name: "Líder Tomás", members_count: 8 },
    { id: "cell-3", name: "Célula Luz de Cristo", church_id: "church-2", leader_name: "Líder João", members_count: 15 }
  ],
  attendance: [
    { id: "att-1", church_id: "church-1", status: "on_time", service_type: "Culto de Domingo", date: "2026-10-11" },
    { id: "att-2", church_id: "church-2", status: "present", service_type: "Culto de Domingo", date: "2026-10-11" }
  ],
  financeRecords: [
    { id: "f-1", church_id: "church-1", valor: 25000, tipo: "Entrada", categoria: "Dízimos" },
    { id: "f-2", church_id: "church-2", valor: 15000, tipo: "Entrada", categoria: "Ofertas" }
  ],
  foundationStudents: [
    { id: "fs-1", church_id: "church-1", student_name: "Carlos Nhaca", status: "Graduado" },
    { id: "fs-2", church_id: "church-2", student_name: "Lucas Sithole", status: "Inscrito" }
  ]
};

window.state = mockState;

// TEST 1: Role Scoping - Super Admin (National Scope)
console.log("\n--- TEST 1: Super Admin Context Scoping ---");
window.activeUser = {
  id: "u-1",
  full_name: "Pastor Chris National",
  role: "Super Admin",
  church_id: null
};

const superAdminContext = window.CEAIReportContextEngine.buildContextPayload({
  domain: "general_executive",
  period: "all",
  periodLabel: "Outubro 2026"
});

console.assert(superAdminContext.metadata.scopeType === "national_all", "Scope type should be national_all");
console.assert(superAdminContext.metrics.members.totalRegistered === 4, "Should count all 4 members across all churches");
console.assert(superAdminContext.metrics.cellMinistry.totalCells === 3, "Should count all 3 cells");
console.assert(superAdminContext.metrics.finances.totalIncomeMZN === 40000, "Finance income should include all churches (40000 MT)");
console.log("✓ Super Admin sees national data across all congregations with finance access: PASSED");

const superAdminChurchContext = window.CEAIReportContextEngine.buildContextPayload({
  domain: "souls_growth",
  period: "all",
  churchId: "church-1"
});
console.assert(superAdminChurchContext.metadata.scopeType === "church_filtered", "A selected church must constrain Super Admin report context");
console.assert(superAdminChurchContext.metadata.user.churchName === "CE Maputo Central", "Selected church name must be reflected in report context");
console.assert(superAdminChurchContext.metrics.members.totalRegistered === 3, "Selected church context must exclude national member records");
console.log("✓ Super Admin selected-church scope is respected: PASSED");

// TEST 2: Role Scoping - Church Pastor (Church 1 Scope)
console.log("\n--- TEST 2: Church Pastor Context Scoping ---");
window.activeUser = {
  id: "u-2",
  full_name: "Pastor John Maputo",
  role: "Church Pastor",
  church_id: "church-1"
};

const churchPastorContext = window.CEAIReportContextEngine.buildContextPayload({
  domain: "souls_growth",
  period: "all",
  periodLabel: "Outubro 2026"
});

console.assert(churchPastorContext.metadata.scopeType === "church", "Scope should be church");
console.assert(churchPastorContext.metadata.user.churchName === "CE Maputo Central", "Church name should be CE Maputo Central");
console.assert(churchPastorContext.metrics.members.totalRegistered === 3, "Should only count 3 members of church-1");
console.assert(churchPastorContext.metrics.cellMinistry.totalCells === 2, "Should only count 2 cells of church-1");
console.assert(churchPastorContext.metrics.soulsAndFirstTimers.totalFirstTimers === 1, "Should only count 1 first timer in church-1");
console.log("✓ Church Pastor is strictly restricted to Church 1 data: PASSED");

// TEST 3: Role Scoping - Cell Leader (Cell 1 Scope, NO Finance Access)
console.log("\n--- TEST 3: Cell Leader Context Scoping & Finance Security ---");
window.activeUser = {
  id: "u-3",
  full_name: "Líder Marta",
  role: "Cell Leader",
  church_id: "church-1",
  cell_id: "cell-1"
};

const cellContext = window.CEAIReportContextEngine.buildContextPayload({
  domain: "cells_ministry",
  period: "all",
  periodLabel: "Semana Atual"
});

console.assert(cellContext.metadata.scopeType === "cell", "Scope should be cell");
console.assert(cellContext.metrics.cellMinistry.totalCells === 1, "Should only count 1 cell for this leader");
console.assert(cellContext.metrics.finances === null, "Finances must be NULL for Cell Leader");
console.log("✓ Cell Leader data is strictly scoped to Cell 1 and financial data is completely protected: PASSED");

// TEST 4: Gemini AI Service & Realistic Fallback Generation
console.log("\n--- TEST 4: Gemini Service & Realistic Output Verification ---");
window.activeUser = {
  id: "u-2",
  full_name: "Pastor John Maputo",
  role: "Church Pastor",
  church_id: "church-1"
};

const result = await window.CEGeminiAIService.generateReport({
  prompt: "Relatório de consolidação de células e retenção de almas",
  domain: "cells_ministry",
  tone: "pastoral_executive"
});

console.assert(result.ok === true, "Result must be ok: true");
const reportData = result.data;
console.assert(reportData.title && reportData.title.length > 5, "Report must have a valid title");
console.assert(Array.isArray(reportData.kpis) && reportData.kpis.length >= 3, "Report must contain at least 3 KPIs");
console.assert(Array.isArray(reportData.tables) && reportData.tables.length > 0, "Report must contain structured table");
console.assert(reportData.executive_summary && reportData.executive_summary.length > 20, "Report must have executive summary");
console.assert(reportData.whatsapp_summary && reportData.whatsapp_summary.includes("*"), "WhatsApp summary must be formatted with markdown bold");
console.log("✓ Gemini Generation returned complete schema conforming to ministerial standard: PASSED");

// TEST 5: Data Bridge Dual-Write & Role Filtering
console.log("\n--- TEST 5: Data Bridge & Persistence ---");
const savedReport = await window.CEAIReportsBridge.saveReport({
  report_number: "REP-TEST-001",
  title: reportData.title,
  report_type: "executive",
  scope: churchPastorContext.metadata.scopeType,
  church_id: "church-1",
  church_name: "CE Maputo Central",
  period: "Outubro 2026",
  author_id: "u-2",
  author_name: "Pastor John Maputo",
  author_role: "Church Pastor",
  department: "cells_ministry",
  prompt: "Relatório de consolidação de células",
  report_data: reportData,
  whatsapp_summary: reportData.whatsapp_summary
});

console.assert(savedReport.id, "Saved report must have an ID");
const retrieved = await window.CEAIReportsBridge.getReportById(savedReport.id);
console.assert(retrieved && retrieved.title === reportData.title, "Report must be retrievable by ID");

// Verify that a user from church-2 CANNOT see reports from church-1
const church2Pastor = { id: "u-4", role: "Church Pastor", church_id: "church-2" };
const church2List = window.CEAIReportsBridge.filterReportsByRole([savedReport], church2Pastor);
console.assert(church2List.length === 0, "Church 2 Pastor must not see reports from Church 1");

// But Super Admin can see it
const superAdminList = window.CEAIReportsBridge.filterReportsByRole([savedReport], { role: "Super Admin" });
console.assert(superAdminList.length === 1, "Super Admin must see all reports");
console.log("✓ Data bridge storage, retrieval, and role isolation: PASSED");

// TEST 6: A4 Paper Preview HTML generation
console.log("\n--- TEST 6: A4 Paper Viewer HTML Rendering ---");
const a4Html = window.CEAIReportA4Viewer.buildA4Html(savedReport);
console.assert(a4Html.includes("a4-page-sheet"), "HTML must contain A4 sheet element");
console.assert(a4Html.includes("REP-TEST-001") || a4Html.includes(savedReport.title), "HTML must contain report code/title");
console.assert(a4Html.includes("EMBAIXADA DE CRISTO MOÇAMBIQUE") || a4Html.includes("CHRIST EMBASSY"), "HTML must contain official ministry header");
const allRowsA4Report = {
  ...savedReport,
  report_data: {
    ...reportData,
    tables: [{ title: "Cells with submitted attendance reports", headers: ["Cell"], rows: Array.from({ length: 13 }, (_, i) => [`Cell ${i + 1}`]) }],
    strategic_observations: ["47 cells submitted reports.", "No relevant records were available in the scoped portal data when this report was prepared."]
  }
};
const allRowsA4Html = window.CEAIReportA4Viewer.buildA4Html(allRowsA4Report);
console.assert(allRowsA4Html.includes("Cell 13"), "submission audit tables marked showAllRowsInA4 must keep all rows in the A4 view");
console.assert(!allRowsA4Html.includes("Showing top 12 prioritized records"), "complete A4 audit tables must not display a truncation notice");
console.assert(!allRowsA4Html.includes("No relevant records were available"), "A4 must suppress stale no-data observations when a submitted-cell audit contains rows");
console.log("✓ A4 Paper Sheet rendering with exact print styling: PASSED");

// TEST 7: WhatsApp Share Modal Formatting & Link Generation
console.log("\n--- TEST 7: WhatsApp Integration & URL Formatting ---");
const waSummary = window.CEAIReportWhatsAppModal.formatReportForWhatsApp(savedReport);
console.assert(waSummary.includes("EMBAIXADA DE CRISTO") || waSummary.includes("CHRIST EMBASSY"), "WhatsApp message must contain ministry heading");
console.assert(waSummary.includes("📊 *INDICADORES-CHAVE*") || waSummary.includes("INDICADORES"), "WhatsApp message must include KPI section with emojis");

const waUrl = window.CEAIReportWhatsAppModal.buildWhatsAppUrl("+258841234567", waSummary);
console.assert(waUrl.startsWith("https://wa.me/258841234567?text="), "WhatsApp direct link must be properly formatted");
console.log("✓ WhatsApp formatting and link generation: PASSED");

// TEST 8: Dedicated Verification for User's Prompt: Staff Attendance This Week
console.log("\n--- TEST 8: User Prompt Replication — Staff Attendance This Week ---");
const userStaffPrompt = "acabo de pedir um relatorio compreensivo de assiduidade do staff essa semana";
const detectedIntent = window.CEAIReportContextEngine.detectIntentFromPrompt(userStaffPrompt);
console.assert(detectedIntent === "staff_attendance", "Prompt must resolve to staff_attendance intent");

const detectedPeriod = window.CEAIReportContextEngine.detectPeriodFromPrompt(userStaffPrompt);
console.assert(detectedPeriod && detectedPeriod.id === "this_week", "Prompt must resolve to this_week period");

const staffReportResult = await window.CEGeminiAIService.generateReport({
  prompt: userStaffPrompt,
  domain: "general_executive" // Even if user leaves default dropdown on general_executive!
});

console.assert(staffReportResult.ok === true, "Report generation must succeed");
const staffData = staffReportResult.data;
console.assert(staffData.title.includes("Staff") && staffData.title.includes("Assiduidade"), "Title must be about Staff Attendance");
console.assert(staffData.executive_summary.includes("Não havia registos relevantes"), "No staff rows must be reported as unavailable instead of inventing attendance");
console.assert(!JSON.stringify(staffData).includes("Angélica Amílcar"), "Fallback must not insert sample staff identities");
console.log("✓ User prompt 'assiduidade do staff essa semana' stays focused and does not invent missing data: PASSED");

// TEST 9: English Mode Selection & Generation Verification
console.log("\n--- TEST 9: English Mode Selection (window.lang = 'en') ---");
window.lang = "en";
mockLocalStorage.setItem("ce-dashboard-lang", "en");

const userEnglishPrompt = "give me a comprehensive report on staff attendance this week";
const enIntent = window.CEAIReportContextEngine.detectIntentFromPrompt(userEnglishPrompt);
console.assert(enIntent === "staff_attendance", "English prompt must resolve to staff_attendance intent");

const enPeriod = window.CEAIReportContextEngine.detectPeriodFromPrompt(userEnglishPrompt, true);
console.assert(enPeriod && enPeriod.id === "this_week", "English prompt must resolve to this_week period");
console.assert(enPeriod.label.includes("Current Week") || enPeriod.label.includes("October"), "Period label must be in English");

const enReportResult = await window.CEGeminiAIService.generateReport({
  prompt: userEnglishPrompt,
  domain: "general_executive" // Even if user leaves default on general_executive
});

console.assert(enReportResult.ok === true, "English report generation must succeed");
const enData = enReportResult.data;
console.assert(enData.title.includes("Staff Attendance"), "Title must be in English: " + enData.title);
console.assert(enData.executive_summary.includes("No relevant records"), "English fallback must identify the lack of source records");
console.assert(!JSON.stringify(enData).includes("Angélica Amílcar"), "English fallback must not insert canned staff identities");
console.assert(enData.whatsapp_summary.includes("Staff Attendance"), "WhatsApp summary must retain the requested report focus");
console.log("✓ English mode generates a focused report without invented figures: PASSED");

// TEST 10: English A4 Paper Viewer and WhatsApp Dispatch Modal
console.log("\n--- TEST 10: English A4 Viewer & WhatsApp Modal Rendering ---");
const enSavedReport = {
  id: "rep-en-001",
  report_number: "REP-EN-001",
  title: enData.title,
  author_name: "Pastor John Maputo",
  author_role: "Church Pastor",
  report_data: enData,
  whatsapp_summary: enData.whatsapp_summary,
  created_at: new Date().toISOString()
};

const enA4Html = window.CEAIReportA4Viewer.buildA4Html(enSavedReport);
console.assert(enA4Html.includes(enData.title), "A4 output must contain the generated report title");
console.assert(enA4Html.includes(enData.executive_summary), "A4 output must contain the generated summary");
console.assert(enA4Html.includes("No relevant records"), "A4 output must preserve the missing-data notice");

const enWaText = window.CEAIReportWhatsAppModal.formatReportForWhatsApp(enSavedReport);
console.assert(enWaText.includes(enData.title), "WhatsApp format must preserve the generated title");
console.assert(enWaText.includes("No relevant records"), "WhatsApp format must preserve the missing-data notice");

console.log("✓ English A4 paper sheet and WhatsApp dispatch rendering: PASSED");

// Reset language back to pt for neutral state
window.lang = "pt";
mockLocalStorage.setItem("ce-dashboard-lang", "pt");

console.log("\n=======================================================");
console.log("ALL 10 AI INTEGRATION TEST SUITES PASSED SUCCESSFULLY! ✓");
console.log("=======================================================");
