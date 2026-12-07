import fs from "fs";

async function run() {
  const content = fs.readFileSync("./js/supabase-config.js", "utf8");
  const urlMatch = content.match(/VITE_SUPABASE_URL\s*:\s*["']([^"']+)["']/);
  const keyMatch = content.match(/VITE_SUPABASE_ANON_KEY\s*:\s*["']([^"']+)["']/);
  const url = urlMatch ? urlMatch[1] : "https://api.embaixadadecristo.org";
  const key = keyMatch ? keyMatch[1] : "";

  console.log("Supabase endpoint:", url);

  const testId = "11111111-2222-3333-4444-555555555555";
  const createPayload = {
    id: testId,
    request_number: "REQ-TEST-0001",
    title: "Live E2E Verification Requisition",
    description: "Testing CRUD and workflow operations against live Supabase",
    justification: "System verification test",
    request_type: "Equipamento",
    urgency: "Alta",
    church_id: "a1111111-1111-4111-8111-111111111101",
    church_name: "Maputo HQ",
    department_name: "Informática",
    requested_by_name: "Test Engineer",
    estimated_amount: 15000,
    approved_amount: 0,
    currency: "MZN",
    needed_by: "2026-11-01",
    status: "Submetido",
    metadata: { test: true }
  };

  console.log("\n1. Testing CREATE (POST)...");
  const postRes = await fetch(`${url}/rest/v1/requisitions`, {
    method: "POST",
    headers: {
      "apikey": key,
      "Authorization": `Bearer ${key}`,
      "Content-Type": "application/json",
      "Prefer": "return=representation"
    },
    body: JSON.stringify(createPayload)
  });
  console.log("Create HTTP status:", postRes.status);
  const created = await postRes.json();
  console.log("Created record title:", created[0]?.title, "| Status:", created[0]?.status);

  console.log("\n2. Testing READ (GET)...");
  const getRes = await fetch(`${url}/rest/v1/requisitions?id=eq.${testId}`, {
    headers: { "apikey": key, "Authorization": `Bearer ${key}` }
  });
  const fetched = await getRes.json();
  console.log("Read count:", fetched.length, "| Request number:", fetched[0]?.request_number);

  console.log("\n3. Testing UPDATE / APPROVAL (PATCH)...");
  const updatePayload = {
    status: "Aprovado — Aguardando Liberação de Recursos",
    approved_amount: 14500,
    approved_by_name: "Pastor Kene",
    approved_at: new Date().toISOString(),
    approval_notes: "Aprovado para aquisição",
    finance_status: "Aguardando Liberação"
  };
  const patchRes = await fetch(`${url}/rest/v1/requisitions?id=eq.${testId}`, {
    method: "PATCH",
    headers: {
      "apikey": key,
      "Authorization": `Bearer ${key}`,
      "Content-Type": "application/json",
      "Prefer": "return=representation"
    },
    body: JSON.stringify(updatePayload)
  });
  console.log("Patch HTTP status:", patchRes.status);
  const updated = await patchRes.json();
  console.log("Updated status:", updated[0]?.status, "| Approved amount:", updated[0]?.approved_amount);

  console.log("\n4. Testing DELETE...");
  const delRes = await fetch(`${url}/rest/v1/requisitions?id=eq.${testId}`, {
    method: "DELETE",
    headers: { "apikey": key, "Authorization": `Bearer ${key}` }
  });
  console.log("Delete HTTP status:", delRes.status);

  console.log("\n5. Verifying table cleanliness...");
  const verifyRes = await fetch(`${url}/rest/v1/requisitions?select=id`, {
    headers: { "apikey": key, "Authorization": `Bearer ${key}` }
  });
  const remaining = await verifyRes.json();
  console.log("Remaining rows in public.requisitions:", remaining.length);
}

run().catch(console.error);
