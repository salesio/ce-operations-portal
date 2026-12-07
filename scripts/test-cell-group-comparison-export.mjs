import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const sandbox = { window: {}, console };
vm.runInNewContext(fs.readFileSync("js/cell-group-comparison-export.js", "utf8"), sandbox, { filename: "cell-group-comparison-export.js" });
const report = sandbox.window.CECellGroupComparisonExport;
assert.ok(report, "comparison export module initializes");
const dashboardSource = fs.readFileSync("js/dashboard.js", "utf8");
const domainReportsSource = fs.readFileSync("js/domain-reports-module.js", "utf8");
const frameworkSource = fs.readFileSync("js/reports-framework-module.js", "utf8");
assert.match(dashboardSource, /MediaBox \[0 0 841\.89 595\.28\]/, "comparison PDF uses landscape A4 page metadata");
assert.match(dashboardSource, /const chunkSize = 32/, "comparison PDF keeps each group's rows together on its own landscape page");

const groups = [{ id: "g1", group_name: "Grace Group" }, { id: "g2", group_name: "Hope Group" }];
const cells = [
  { id: "c1", cell_group_id: "g1", cell_name: "Light Cell" },
  { id: "c2", cell_group_id: "g1", cell_name: "Faith Cell" },
  { id: "c3", cell_group_id: "g2", cell_name: "Hope Cell" },
];
const reports = [
  { id: "r-old", cell_group_id: "g1", cell_id: "c1", meeting_date: "2026-11-22", att: 7, ft: 1, nc: 0 },
  { id: "r-new", cell_group_id: "g1", cell_id: "c1", meeting_date: "2026-11-29", att: 9, ft: 2, nc: 1, metadata: JSON.stringify({ online_count: 3 }), estado: "Submetido" },
  { id: "r-other", cell_group_id: "g2", cell_id: "c3", meeting_date: "2026-11-29", att: 5, estado: "Submetido" },
  { id: "draft", cell_group_id: "g1", cell_id: "c2", meeting_date: "2026-11-29", att: 99, estado: "Rascunho" },
];
const comparisons = report.buildComparisons({ groups, cells, reports });
assert.equal(comparisons.length, 2, "all selected church groups produce comparison sections");
assert.equal(comparisons[0].submitted.length, 1, "latest submitted report is selected once per cell");
assert.equal(comparisons[0].submitted[0].attendance, 9, "latest report metrics are exported");
assert.equal(comparisons[0].submitted[0].onlineAttendance, 3, "online participation is read from report metadata");
assert.equal(comparisons[0].missing.length, 1, "cells without an accepted report appear as did not submit");
assert.equal(comparisons[1].submitted[0].cellName, "Hope Cell", "reports stay with their own group");
assert.equal(report.sortComparisons(comparisons, "consistency")[0].name, "Hope Group", "consistency ranking puts the highest submission rate first");
assert.equal(report.sortComparisons(comparisons, "attendance")[0].name, "Grace Group", "attendance ranking uses group attendance totals");

const printHtml = report.buildPrintHtml({ churchName: "Central Church", groups: comparisons, isPt: false, periodLabel: "2026-11-23 – 2026-11-29" });
assert.match(printHtml, /class="group-page/);
assert.match(printHtml, /Submitted/);
assert.match(printHtml, /Did not submit/);
assert.match(printHtml, /Central Church/);
assert.match(printHtml, /Grace Group/);
assert.match(printHtml, /Hope Group/);
assert.match(printHtml, /Online/);
assert.doesNotMatch(printHtml, /Offering|Oferta/);
const comparisonHeaders = ["Date", "Present", "Online", "FT", "NC"];
let previousHeader = -1;
for (const header of comparisonHeaders) {
  const index = printHtml.indexOf(`<th>${header}</th>`);
  assert.ok(index > previousHeader, `${header} appears in the requested order`);
  previousHeader = index;
}
assert.doesNotMatch(printHtml, /<th>RS<\/th>/, "weekly comparison excludes RS");
const rows = report.sheetRows("Central Church", comparisons[0], false);
assert.equal(rows[0][1], "Central Church");
assert.equal(rows[2][0], "Grace Group");
assert.equal(rows[5][0], "✓ SUBMITTED (1)");
assert.equal(rows[5][8], "○ DID NOT SUBMIT (1)");
assert.equal(rows[7][0], "Light Cell");
assert.equal(rows[7][2], 9, "Excel row places present attendance after date");
assert.equal(rows[7][3], 3, "Excel row places online participants after present attendance");
assert.equal(rows[7][4], 2, "Excel row places FT after online participants");
assert.equal(rows[7][5], 1, "Excel row places NC after FT");
assert.equal(rows[7][8], "Faith Cell");
assert.equal(rows[7][11], 0, "missing cell keeps online participation at zero");

let legacyPrinterCalled = false;
let writtenPrintHtml = "";
const printWindow = {
  document: {
    open() {},
    write(html) { writtenPrintHtml = html; },
    close() {}
  },
  focus() {},
  print() {}
};
const printerSandbox = {
  window: { open: () => printWindow },
  document: {},
  exportFinancePrint() { legacyPrinterCalled = true; },
  setTimeout(callback) { callback(); }
};
vm.runInNewContext(fs.readFileSync("js/reports-export-module.js", "utf8"), printerSandbox, { filename: "reports-export-module.js" });
printerSandbox.window.CEReportsExport.exportPrint(printHtml, "Comparison", { styles: "@page { size: A4 landscape; } .group-page + .group-page { page-break-before: always; }" });
assert.equal(legacyPrinterCalled, false, "custom layouts bypass the legacy finance printer");
assert.match(writtenPrintHtml, /A4 landscape/);
assert.match(writtenPrintHtml, /page-break-before: always/);

const frameworkSandbox = { window: {}, console };
vm.runInNewContext(fs.readFileSync("js/reports-framework-module.js", "utf8"), frameworkSandbox, { filename: "reports-framework-module.js" });
const framework = frameworkSandbox.window.CEReportsFramework;
const sortedReports = framework.sortCellReports([
  { id: "low", cell_id: "a", att: 2, meeting_date: "2026-11-29" },
  { id: "high", cell_id: "b", att: 12, meeting_date: "2026-11-28" }
], "attendance");
assert.equal(sortedReports[0].id, "high", "cell analytics rank report rows by the chosen metric");
const filtersHtml = framework.buildFilterBar({ period: "custom", sortBy: "attendance" }, (key) => key, { domain: "cell", churches: [], statuses: [] });
assert.match(filtersHtml, /name="sortBy"/);
assert.match(filtersHtml, /Consistência/);
assert.match(dashboardSource, /cell: \{ period: "custom", dateFrom: "", dateTo: "", churchId: "", status: "", card_filter: "", search: "", sortBy: "attendance"/);
assert.match(domainReportsSource, /headers: \[L\("cell"\), dateHeader, isPt \? "Presentes" : "Present", "Online", "FT", "NC"\]/);
assert.match(frameworkSource, /filters\?\.sortBy \|\| "attendance"/);
assert.match(frameworkSource, /filters\.sortBy === "attendance" \? "selected"/);

console.log("Cell group comparison export checks passed.");
