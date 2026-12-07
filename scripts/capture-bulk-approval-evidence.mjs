import http from 'http';
import fs from 'fs';

function getJSON(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function main() {
  console.log("Connecting to Chrome on port 9225...");
  const targets = await getJSON('http://127.0.0.1:9225/json');
  const pageTarget = targets.find(t => t.type === 'page');
  const { WebSocket } = await import('ws');
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

  let idCounter = 1;
  const pending = new Map();
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  });

  await new Promise(resolve => ws.on('open', resolve));
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  // 1. Setup 5 candidates on Lista de Espera (including 1 with duplicate)
  console.log("Seeding realistic candidates for approval evidence...");
  await send("Runtime.evaluate", {
    expression: `(() => {
      const admin = (state.users || []).find(u => u.role === "Super Admin" || u.role === "super_admin");
      if (admin) activeUser = admin;
      const now = new Date().toISOString();

      const newCandidates = [
        {
          id: "cand-demo-01",
          full_name: "Marcos António Bila",
          primary_phone: "+258 84 911 2233",
          email: "marcos.bila@example.com",
          church_id: state.churches?.[0]?.id,
          church_name: state.churches?.[0]?.name,
          cell_group_name: "Diamantes",
          cell_name: "Diamantes 1",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        },
        {
          id: "cand-demo-02",
          full_name: "Beatriz Salomão Cossa",
          primary_phone: "+258 84 922 3344",
          email: "beatriz.cossa@example.com",
          church_id: state.churches?.[0]?.id,
          church_name: state.churches?.[0]?.name,
          cell_group_name: "Diamantes",
          cell_name: "Diamantes 2",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        },
        {
          id: "cand-demo-03",
          full_name: "Cláudio Fernando Manhique",
          primary_phone: "+258 84 933 4455",
          email: "claudio.m@example.com",
          church_id: state.churches?.[1]?.id || state.churches?.[0]?.id,
          church_name: state.churches?.[1]?.name || "E.C. Matola",
          cell_group_name: "Pioneiros",
          cell_name: "Pioneiros A",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        },
        {
          id: "cand-demo-04",
          full_name: "Delfina Xavier Mucavele",
          primary_phone: "+258 84 944 5566",
          email: "delfina.m@example.com",
          church_id: state.churches?.[0]?.id,
          church_name: state.churches?.[0]?.name,
          cell_group_name: "Vencedores",
          cell_name: "Vencedores 1",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        },
        {
          id: "cand-demo-05",
          full_name: "Edilson Cossa", // Matches an existing member to demonstrate duplicate detection!
          primary_phone: "+258 84 955 6677",
          email: "edilson.cossa@example.com",
          church_id: state.churches?.[0]?.id,
          church_name: state.churches?.[0]?.name,
          cell_group_name: "Diamantes",
          cell_name: "Diamantes 3",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        }
      ];

      state.memberRegistrationCandidates = [
        ...newCandidates,
        ...(state.memberRegistrationCandidates || []).filter(c => !String(c.id).startsWith("cand-demo-"))
      ];

      modulePageState.members.activeTab = "candidates";
      renderMembers();
    })()`
  });

  await new Promise(r => setTimeout(r, 600));

  // Screenshot 1: Waiting list with checkboxes and bulk bar
  console.log("Capturing waiting list screenshot...");
  const snap1 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(
    "/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/members_waiting_list_checkboxes_verified.png",
    Buffer.from(snap1.data, "base64")
  );
  console.log("Saved members_waiting_list_checkboxes_verified.png");

  // 2. Open bulk approve modal
  console.log("Opening bulk approval modal...");
  await send("Runtime.evaluate", {
    expression: `(() => {
      openBulkApproveMembersModal();
    })()`
  });
  await new Promise(r => setTimeout(r, 800));

  // Screenshot 2: Confirmation modal with candidate preview and duplicate detection
  console.log("Capturing modal screenshot...");
  const snap2 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(
    "/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/members_bulk_approve_modal_verified.png",
    Buffer.from(snap2.data, "base64")
  );
  console.log("Saved members_bulk_approve_modal_verified.png");

  // 3. Click Confirm Approval
  console.log("Executing bulk approval...");
  await send("Runtime.evaluate", {
    expression: `(async () => {
      const confirmBtn = document.getElementById("btnConfirmBulkApprove");
      if (confirmBtn) await confirmBtn.onclick();
    })()`,
    awaitPromise: true
  });
  await new Promise(r => setTimeout(r, 1200));

  // Screenshot 3: Official members list with newly approved members
  console.log("Capturing updated official members list...");
  await send("Runtime.evaluate", {
    expression: `(() => {
      modulePageState.members.activeTab = "official";
      renderMembers();
    })()`
  });
  await new Promise(r => setTimeout(r, 600));

  const snap3 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(
    "/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/members_official_list_after_bulk_approve_verified.png",
    Buffer.from(snap3.data, "base64")
  );
  console.log("Saved members_official_list_after_bulk_approve_verified.png");

  console.log("All evidence captured cleanly!");
  ws.close();
  process.exit(0);
}

main().catch(err => {
  console.error("Error capturing evidence:", err);
  process.exit(1);
});
