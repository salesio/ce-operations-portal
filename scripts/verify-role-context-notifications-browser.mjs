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
  if (!pageTarget) {
    console.error("No page target found on 9225");
    process.exit(1);
  }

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

  console.log("Navigating to http://localhost:5173 with cache refresh...");
  await send("Page.navigate", { url: "http://localhost:5173" });
  await new Promise(r => setTimeout(r, 2500));

  // Run comprehensive browser test suite
  const testResults = await send("Runtime.evaluate", {
    expression: `(async () => {
      const results = [];
      const assert = (cond, msg) => {
        results.push({ passed: !!cond, message: msg });
        if (!cond) console.error("FAILED:", msg);
      };

      // 1. Ensure Super Admin is logged in
      const sa = (window.state?.users || []).find(u => u.role === "Super Admin") || {
        id: "9691d45a-e613-4fa3-8cb5-43955f39aa66",
        name: "Salésio Machava",
        role: "Super Admin",
        email: "salesiomachava@gmail.com",
        phone: "+258845942760"
      };
      window.activeUser = sa;
      try { localStorage.setItem("ce-auth-user", JSON.stringify(sa)); } catch (_) {}
      if (typeof window.continueEnterDashboard === "function") window.continueEnterDashboard();

      // 2. Test resolveKeyLeadershipNotificationTargets
      const leadership = window.resolveKeyLeadershipNotificationTargets({ church_id: "a1111111-1111-4111-8111-111111111101" });
      assert(leadership.superAdmin.email === "salesiomachava@gmail.com", "Super admin target resolved");
      assert(leadership.headOfCellMinistry.phone === "+258849246778", "Sister Eduarda WhatsApp phone resolved");
      assert(leadership.groupPastor.phone === "+258878139176", "Pastor Kene WhatsApp phone resolved");
      assert(!leadership.ccEmails.includes("eduardapaula.jm@gmail.com"), "Sister Eduarda EXCLUDED from email CC list");
      assert(!leadership.ccEmails.includes("pastor.kene@embaixadadecristo.org"), "Pastor Kene EXCLUDED from email CC list");
      assert(leadership.ccEmails.includes("salesiomachava@gmail.com"), "Super admin INCLUDED in email CC list");
      assert(leadership.whatsappNumbers.includes("+258849246778"), "Sister Eduarda INCLUDED in WhatsApp targets");
      assert(leadership.whatsappNumbers.includes("+258878139176"), "Pastor Kene INCLUDED in WhatsApp targets");
      assert(leadership.whatsappNumbers.includes("+258845942760"), "Super admin INCLUDED in WhatsApp targets");

      // 3. Test dispatchLeadershipEventNotification WhatsApp formatting
      window.dispatchLeadershipEventNotification({
        eventType: "cell_created_in_group",
        title: "Nova Célula Criada no Grupo",
        message: "A nova célula Fruto da Fé foi criada no Grupo Pais de Fé.",
        church_name: "E.C. Maputo Central - Sede",
        cell_name: "Fruto da Fé",
        cell_group_name: "Pais de Fé",
        target_name: "Irmã Maria Santos",
        target_role: "Líder de Célula",
        target_phone: "+258 84 123 4567",
        performedBy: "Leopold Nyongbet Kusi",
        performedByRole: "Líder de Grupo"
      });

      const lastWa = (window.state?.whatsappDispatchLog || [])[0];
      assert(!!lastWa, "WhatsApp message logged in state.whatsappDispatchLog");
      assert(lastWa.message.includes("Quem realizou:* Leopold Nyongbet Kusi (Líder de Grupo)"), "WhatsApp message shows who performed the action");
      assert(lastWa.message.includes("Nova Célula Criada no Grupo"), "WhatsApp message title is clear");
      assert(lastWa.message.includes("Grupo:* Pais de Fé"), "WhatsApp message contextualizes cell group");
      assert(lastWa.message.includes("Célula:* Fruto da Fé"), "WhatsApp message contextualizes cell name");
      assert(lastWa.message.includes("Designado:* Irmã Maria Santos (Líder de Célula) • +258 84 123 4567"), "WhatsApp message includes assigned person & phone");
      assert(!lastWa.message.includes("Destinatários (Via CC):"), "WhatsApp message does NOT include redundant CC bullet points");
      assert(!lastWa.message.includes("O utilizador que efectuou a operação não recebe"), "WhatsApp message does NOT include verbose disclaimer");

      // 4. Test Email Service notifyAccountAssociation for Cell Leader
      const leaderEmailRes = await window.CEEmailService.notifyAccountAssociation({
        user: {
          name: "Irmã Maria Santos",
          email: "maria.santos@gmail.com",
          role: "Líder de Célula",
          phone: "+258 84 123 4567"
        },
        password: "PassLeader2026!",
        cell: "Fruto da Fé",
        cellGroup: "Pais de Fé",
        church: "E.C. Maputo Central - Sede",
        supervisorName: "Leopold Nyongbet Kusi",
        performedBy: "Leopold Nyongbet Kusi",
        performedByRole: "Líder de Grupo"
      });
      assert(leaderEmailRes.ok, "Cell leader email dispatch succeeded");

      // 5. Test Email Service notifyAccountAssociation for Cell Assistant
      const assistantEmailRes = await window.CEEmailService.notifyAccountAssociation({
        user: {
          name: "Irmão João Silva",
          email: "joao.silva@gmail.com",
          role: "Assistente de Célula",
          phone: "+258 84 987 6543"
        },
        password: "PassAssistant2026!",
        cell: "Fruto da Fé",
        cellGroup: "Pais de Fé",
        church: "E.C. Maputo Central - Sede",
        cellLeaderName: "Irmã Maria Santos",
        supervisorName: "Leopold Nyongbet Kusi",
        performedBy: "Leopold Nyongbet Kusi",
        performedByRole: "Líder de Grupo"
      });
      assert(assistantEmailRes.ok, "Cell assistant email dispatch succeeded");

      // 6. Test Email Suppression for Sister Eduarda & Pastor Kene
      const eduardaEmailRes = await window.CEEmailService.notifyAccountAssociation({
        user: {
          name: "Eduarda Paula Manganhela",
          email: "eduardapaula.jm@gmail.com",
          role: "Cell Ministry Head"
        }
      });
      assert(eduardaEmailRes.suppressed === true, "Email to Sister Eduarda is suppressed (WhatsApp only)");

      return {
        results,
        allPassed: results.every(r => r.passed),
        waPreview: lastWa ? lastWa.message : ""
      };
    })()`,
    awaitPromise: true,
    returnByValue: true
  });

  console.log("Browser Test Results:", JSON.stringify(testResults.result.value, null, 2));

  // Capture screenshot of portal
  const screenshot = await send("Page.captureScreenshot", { format: "png" });
  const artifactPath = "/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/notifications_context_browser_verified.png";
  fs.writeFileSync(artifactPath, Buffer.from(screenshot.data, 'base64'));
  console.log("Screenshot saved to:", artifactPath);

  ws.close();
  if (!testResults.result.value.allPassed) {
    process.exit(1);
  }
  process.exit(0);
}

main().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
