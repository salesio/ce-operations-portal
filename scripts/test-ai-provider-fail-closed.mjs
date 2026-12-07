import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const store = new Map([["ce_gemini_api_key", "test-gemini-key"]]);
globalThis.localStorage = {
  getItem(key) { return store.get(key) || null; },
  setItem(key, value) { store.set(key, String(value)); },
  removeItem(key) { store.delete(key); }
};
globalThis.window = {
  localStorage,
  state: {},
  activeUser: { role: "Church Pastor", church_id: "church-1" },
  lang: "en",
  CEAIReportContextEngine: {
    buildContextPayload() {
      return { metadata: { isEn: true, requestedDomain: "souls_growth", period: { label: "November 2026" }, user: { churchName: "Test Church", name: "Test Pastor", role: "Church Pastor" } }, metrics: { soulsAndFirstTimers: { totalFirstTimers: 1 } } };
    }
  }
};
globalThis.document = { documentElement: { lang: "en" } };
globalThis.setTimeout = () => 0;
new Function(fs.readFileSync(path.join(root, "js/gemini-ai-service.js"), "utf8"))();

globalThis.fetch = async () => { throw new Error("simulated provider outage"); };
const failed = await window.CEGeminiAIService.generateReport({ prompt: "First timers in November", domain: "souls_growth", period: "last_month", lang: "en" });
assert.equal(failed.ok, false, "provider outage must not be reported as a successful AI report");
assert.equal(failed.engine, "provider_error");
assert.match(failed.message, /simulated provider outage/);
assert.equal(failed.data, undefined, "failed provider calls must not silently return the local fallback as AI content");

const validReport = {
  title: "First Timers",
  period_label: "November 2026",
  church_scope: "Test Church",
  author_info: "Test Pastor",
  executive_summary: "One record is available in the selected scope.",
  kpis: [{ label: "First timers", value: "1", subtext: "From source data", type: "primary" }],
  tables: [{ title: "Source records", headers: ["Metric", "Value"], rows: [["First timers", "1"]] }],
  strategic_observations: ["One record is available."],
  pastoral_recommendations: ["Review the record."],
  whatsapp_summary: "First timers: 1"
};
globalThis.fetch = async (_url, request) => {
  const body = JSON.parse(request.body);
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.ok(body.generationConfig.responseJsonSchema?.required?.includes("tables"), "Gemini must receive the report JSON schema");
  return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(validReport) }] } }] }) };
};
const succeeded = await window.CEGeminiAIService.generateReport({ prompt: "First timers in November", domain: "souls_growth", period: "last_month", lang: "en" });
assert.equal(succeeded.ok, true);
assert.equal(succeeded.engine, "gemini");
assert.equal(succeeded.data.tables[0].rows[0][1], "1");

globalThis.fetch = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ title: "Broken" }) }] } }] }) });
const invalid = await window.CEGeminiAIService.generateReport({ prompt: "First timers in November", domain: "souls_growth", period: "last_month", lang: "en" });
assert.equal(invalid.ok, false, "malformed structured output must be rejected");
assert.equal(invalid.engine, "provider_error");

console.log("AI provider fail-closed and structured report validation checks passed.");
