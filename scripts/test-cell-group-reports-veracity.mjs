import fs from "fs";
import vm from "vm";

const ctx = {
  window: {},
  document: { documentElement: { lang: "pt" } },
  localStorage: { getItem: () => null, setItem: () => {} },
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  fetch: () => Promise.reject(new Error("network disabled in unit test"))
};
ctx.window = ctx;

// Scenario 1: Group Leader with 0 submitted reports in database
ctx.window.state = {
  currentUser: {
    id: "cgl-101",
    name: "Pastor Grupo Teste",
    role: "Cell Group Leader",
    cell_group_name: "Ágape",
    cell_group_id: "cg-agape-1",
    church_name: "Christ Embassy Matola"
  },
  cellGroups: [
    { id: "cg-agape-1", name: "Ágape", group_name: "Ágape", leader_name: "Pastor Grupo Teste" }
  ],
  cells: [
    { id: "c-a1", name: "Ágape Fogo", cell_name: "Ágape Fogo", cell_group_id: "cg-agape-1", cell_leader: "Líder 1", leader_phone: "+258 84 000 0001" },
    { id: "c-a2", name: "Ágape Luz", cell_name: "Ágape Luz", cell_group_id: "cg-agape-1", cell_leader: "Líder 2", leader_phone: "+258 84 000 0002" },
    { id: "c-a3", name: "Ágape Vida", cell_name: "Ágape Vida", cell_group_id: "cg-agape-1", cell_leader: "Líder 3", leader_phone: "+258 84 000 0003" }
  ],
  cellLeadership: {
    cellReports: []
  },
  cellReportSubmissions: []
};
ctx.window.activeUser = ctx.window.state.currentUser;

vm.createContext(ctx);
vm.runInContext(fs.readFileSync("./js/ai-report-context-engine.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("./js/gemini-ai-service.js", "utf8"), ctx);

async function verify() {
  const payload = ctx.window.CEAIReportContextEngine.buildContextPayload({
    prompt: "Panorama do Grupo Ágape",
    domain: "cells_ministry"
  });

  const cm = payload.metrics.cellMinistry;
  if (!cm.hasZeroSubmissions) throw new Error("Expected hasZeroSubmissions to be true");
  if (cm.cellsSubmittedCount !== 0) throw new Error("Expected cellsSubmittedCount to be 0");
  if (cm.complianceRatePercent !== 0) throw new Error("Expected complianceRatePercent to be 0");
  if (cm.totalAttendanceLogged !== 0) throw new Error("Expected totalAttendanceLogged to be 0");
  if (cm.cellsBreakdown.length !== 3) throw new Error("Expected 3 cells in breakdown");

  const report = await ctx.window.CEGeminiAIService.generateReport({
    prompt: "Panorama do Grupo Ágape",
    domain: "cells_ministry"
  });

  const rep = report.data;
  if (!rep.title.includes("Ministério de Células")) {
    throw new Error(`Expected a cell-ministry report title for 0 submissions, got: ${rep.title}`);
  }

  const complianceKpi = rep.kpis.find(k => k.label.includes("Compliance Rate Percent") || k.label.includes("Conformidade"));
  if (!complianceKpi || !["0", "0%"].includes(complianceKpi.value)) {
    throw new Error(`Expected 0% compliance KPI, got ${JSON.stringify(complianceKpi)}`);
  }

  const pendingCellsKpi = rep.kpis.find(k => k.label.includes("Cells Pending Count") || k.label.includes("Falta") || k.label.includes("Pendentes"));
  if (!pendingCellsKpi || !pendingCellsKpi.value.includes("3")) {
    throw new Error(`Expected 3 pending cells KPI, got ${JSON.stringify(pendingCellsKpi)}`);
  }

  const metrics = rep.tables.flatMap((table) => table.rows || []);
  const submittedMetric = metrics.find((row) => row[1] === "Cells Submitted Count");
  const pendingMetric = metrics.find((row) => row[1] === "Cells Pending Count");
  if (!submittedMetric || submittedMetric[2] !== "0" || !pendingMetric || pendingMetric[2] !== "3") {
    throw new Error("Expected available metrics to report 0 submitted and 3 pending cells");
  }

  console.log("PASS: Cell Group Leader 0-submission report veracity verified successfully.");
}

verify().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
