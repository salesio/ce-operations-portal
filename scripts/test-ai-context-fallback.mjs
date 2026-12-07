import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const storage = new Map();
globalThis.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
globalThis.window = { localStorage, state: {}, activeUser: null, lang: "en" };
globalThis.document = { documentElement: { lang: "en" } };
for (const rel of ["js/ai-report-context-engine.js", "js/gemini-ai-service.js"]) {
  new Function(fs.readFileSync(path.join(root, rel), "utf8"))();
}

const today = new Date();
const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
window.state = {
  churches: [{ id: "church-1", church_name: "CE Maputo Central" }],
  members: [{ id: "m1", church_id: "church-1", status: "Active" }],
  cellGroups: [{ id: "group-1", group_name: "Group One", church_id: "church-1" }],
  cellRegistry: [
    { id: "cell-1", cell_name: "Cell One", church_id: "church-1", cell_group_id: "group-1" },
    { id: "cell-2", cell_name: "Cell Two", church_id: "church-1", cell_group_id: "group-1" }
  ],
  cellReportSubmissions: [{ id: "cr1", cell_id: "cell-1", meeting_date: isoToday, att: 11 }],
  staffAttendance: [
    { id: "a1", church_id: "church-1", attendance_date: isoToday, status: "on_time", is_present: true, delay_minutes: 0 },
    { id: "a2", church_id: "church-1", attendance_date: isoToday, status: "late", is_present: true, delay_minutes: 7 }
  ],
  staffProfiles: [{ id: "s1", church_id: "church-1", full_name: "Real Staff Record" }],
  financeRecords: [{ id: "f1", church_id: "church-1", data: isoToday, tipo: "Entrada", categoria: "Dízimos", valor: 1234 }]
};

window.activeUser = { id: "leader-1", full_name: "Cell Leader", role: "Cell Leader", church_id: "church-1", cell_id: "cell-1" };
const cellContext = window.CEAIReportContextEngine.buildContextPayload({ domain: "cells_ministry", period: "this_month", prompt: "cell report" });
assert.equal(cellContext.metrics.cellMinistry.totalCells, 1, "cell leader context must not expose other cells in totals");
assert.equal(cellContext.metrics.finances, null, "cell leader context must not include finance metrics");
const cellReport = await window.CEGeminiAIService.generateReport({ domain: "cells_ministry", period: "this_month", prompt: "cell report" });
assert.equal(cellReport.ok, true);
assert.doesNotMatch(JSON.stringify(cellReport.data), /1,234|Finance Report|totalIncomeMZN/i, "cell fallback must not reveal finance data");

const soulsReport = await window.CEGeminiAIService.generateReport({ domain: "souls_growth", period: "last_month", prompt: "first timers and new converts" });
assert.match(soulsReport.data.executive_summary, /No relevant records|no source records/i, "souls report with no first-timer records must clearly say data is unavailable");
assert.doesNotMatch(JSON.stringify(soulsReport.data), /totalRegistered|activeMembers|newMembersInPeriod|Members In Period/i, "souls report must never substitute general membership counts");

window.activeUser = { id: "pastor-1", full_name: "Pastor", role: "Church Pastor", church_id: "church-1" };
const staffReport = await window.CEGeminiAIService.generateReport({ domain: "staff_attendance", period: "this_month", prompt: "staff attendance" });
assert.equal(staffReport.ok, true);
assert.match(JSON.stringify(staffReport.data), /2/);
assert.doesNotMatch(JSON.stringify(staffReport.data), /Angélica Amílcar|Marcelo Panguene|Janet Marquel|245,000|480 members/i, "fallback must not invent people or performance figures");
assert.ok(staffReport.data.tables[0].rows.some((row) => row.includes("2")), "fallback should report source counts");

window.state.staffAttendance = [];
window.state.staffProfiles = [];
const emptyStaffReport = await window.CEGeminiAIService.generateReport({ domain: "staff_attendance", period: "this_month", prompt: "staff attendance" });
assert.match(emptyStaffReport.data.executive_summary, /No relevant records|no source records/i, "empty source data must be reported as unavailable");
assert.doesNotMatch(JSON.stringify(emptyStaffReport.data), /Angélica Amílcar|Marcelo Panguene|87%|94%/i, "empty source data must not be filled with canned staff figures");

const detectedWeek = window.CEAIReportContextEngine.detectPeriodFromPrompt("staff attendance this week", true);
const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
const expectedStart = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
const weekContext = window.CEAIReportContextEngine.buildContextPayload({ domain: "staff_attendance", prompt: "staff attendance this week" });
assert.equal(detectedWeek.id, "this_week");
assert.equal(window.CEAIReportContextEngine.detectIntentFromPrompt("Report first timers and new converts in my cell group"), "souls_growth", "first-timer intent must not be misclassified as cell member intake");
const churchAttendanceSubmissionPrompt = "What cells submitted Church attendance reports this December in E.C. Maputo Central?";
assert.equal(window.CEAIReportContextEngine.detectIntentFromPrompt(churchAttendanceSubmissionPrompt), "cell_submissions_audit", "a request to identify cells that submitted attendance reports must be classified as a cell-submission audit");
const submittedCellReport = await window.CEGeminiAIService.generateReport({ domain: "auto", period: "this_month", prompt: "Which cells submitted attendance reports this month?" });
assert.equal(submittedCellReport.ok, true);
assert.match(submittedCellReport.data.tables[0].title, /submitted attendance reports/i, "positive submission queries must receive a submitted-cells table");
assert.ok(submittedCellReport.data.tables[0].rows.some((row) => row.includes("Cell One")), "submitted-cells output must identify the cell with a report in the selected period");
assert.doesNotMatch(submittedCellReport.data.tables[0].title, /not recorded as submitted/i, "positive submission queries must not return the pending-cells table");
assert.doesNotMatch(submittedCellReport.data.strategic_observations.join(" "), /No relevant records were available/i, "a populated submission audit must not also claim that no relevant records exist");
const selectedDomainWins = window.CEAIReportContextEngine.buildContextPayload({ domain: "souls_growth", period: "last_month", prompt: "How many cells registered new members this week?" });
assert.equal(selectedDomainWins.metadata.requestedDomain, "souls_growth", "selected domain must override conflicting prompt classification");
assert.equal(selectedDomainWins.metadata.period.id, "last_month", "selected period must override conflicting period words in the prompt");
assert.equal(weekContext.metadata.period.startDate, expectedStart, "this-week range must be computed from the current date");
assert.doesNotMatch(detectedWeek.label, /October 2026|05 - 11, 2026/i, "period label must not be fixed to an old date");

window.state.staffAttendance = [
  { id: "a1", church_id: "church-1", attendance_date: isoToday, status: "on_time", is_present: true, delay_minutes: 0 },
  { id: "a2", church_id: "church-1", attendance_date: isoToday, status: "late", is_present: true, delay_minutes: 7 },
  { id: "old-attendance", church_id: "church-1", attendance_date: "2000-01-01", status: "late", is_present: true, delay_minutes: 20 }
];
const customRangeContext = window.CEAIReportContextEngine.buildContextPayload({
  domain: "staff_attendance",
  period: "custom",
  startDate: isoToday,
  endDate: isoToday,
  periodLabel: `Custom: ${isoToday} – ${isoToday}`,
  prompt: "staff attendance this week"
});
assert.equal(customRangeContext.metadata.period.id, "custom", "an explicitly selected custom range must override period wording in the prompt");
assert.equal(customRangeContext.metadata.period.startDate, isoToday, "custom range start date must reach the context engine");
assert.equal(customRangeContext.metadata.period.endDate, isoToday, "custom range end date must reach the context engine");
assert.equal(customRangeContext.metrics.staffAttendance.totalRecordsEvaluated, 2, `custom range dates must filter report data: ${JSON.stringify(customRangeContext.metrics.staffAttendance)}`);

console.log("AI contextual fallback checks passed: grounded metrics, empty data, scope, dynamic periods, and custom date ranges.");
