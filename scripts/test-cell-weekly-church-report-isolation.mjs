import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const adapters = new Map();
const sandbox = {
  window: { CEReportsFramework: { registerAdapter: (adapter) => adapters.set(adapter.id, adapter) } },
  scopedNested: (rows) => rows,
  console,
};
vm.runInNewContext(fs.readFileSync("js/domain-reports-module.js", "utf8"), sandbox, { filename: "domain-reports-module.js" });
const cellAdapter = adapters.get("cell");
assert.ok(cellAdapter, "cell report adapter registers");
const weekly = { id: "weekly", report_type: "weekly_cell_meeting", cell_id: "cell-1", celula: "Cell One", att: 8 };
const churchAttendance = { id: "attendance", report_type: "church_service_attendance", cell_id: "cell-1", celula: "Cell One", att: 40 };
const legacyChurchAttendance = { id: "legacy-attendance", origem: "Relatório do Culto", culto: "Domingo", att: 60 };
const churchReportTableRow = { id: "church-report", church_name: "Central", att: 100 };
const list = cellAdapter.getList({ cellLeadership: { cellReports: [weekly, churchAttendance, legacyChurchAttendance], churchReports: [churchReportTableRow] } }, {});
assert.deepEqual(list.map((row) => row.id), ["weekly"], "weekly cell list excludes both church report sources");
assert.equal(list[0].report_type, "weekly_cell_meeting", "weekly record type is preserved");

const dashboard = fs.readFileSync("js/dashboard.js", "utf8");
assert.match(dashboard, /function consolidateCellReportToChurchReport\(cellReport, shouldSave = true\) \{\s*if \(!cellReport \|\| !state\.cellLeadership \|\| !isChurchServiceAttendanceReport\(cellReport\)\) return null;/, "only church attendance records can consolidate into church reports");
assert.match(dashboard, /<input name="meeting_date" type="date" class="form-control" value="" required>/, "leader meeting date starts blank and is required");
assert.match(dashboard, /if \(!String\(data\.get\("meeting_date"\) \|\| ""\)\.trim\(\)\)/, "submission rejects missing meeting date");
assert.doesNotMatch(dashboard, /<div><span>\$\{cellReportPublicText\("reportWeek"\)\}<\/span>/, "confirmation printout omits generated week number");
console.log("Cell weekly / church report isolation checks passed.");
