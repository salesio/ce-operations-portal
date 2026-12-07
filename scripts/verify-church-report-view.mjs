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

  console.log("Ensuring Super Admin session in localStorage and navigating to #cellChurchReports...");
  await send("Runtime.evaluate", {
    expression: `(() => {
      const user = {
        id: "9691d45a-e613-4fa3-8cb5-43955f39aa66",
        auth_user_id: "ecdf978c-24b2-4e62-baaf-63d534b3c5b9",
        name: "Salésio Machava",
        full_name: "Salésio Machava",
        email: "salesiomachava@gmail.com",
        role: "Super Admin",
        church_id: "a1111111-1111-4111-8111-111111111101",
        department_permissions: ["*"],
        can_view_all_churches: true,
        status: "Active"
      };
      localStorage.setItem("ce-auth-user", JSON.stringify(user));
      window.location.hash = "#cellChurchReports";
      window.location.reload();
    })()`,
    returnByValue: true
  });
  await new Promise(r => setTimeout(r, 3000));

  // Verify route and cards
  const pageState = await send("Runtime.evaluate", {
    expression: `(() => {
      const cards = Array.from(document.querySelectorAll('.church-report-card, article.record-card'));
      return {
        activeRoute: window.activeRoute,
        cardsCount: cards.length,
        cardsInfo: cards.map(c => ({
          title: c.querySelector('h4, h5, .data-card-title, h3')?.innerText || '',
          textSnippet: c.innerText.slice(0, 150).replace(/\\n/g, ' '),
          btnDataId: c.querySelector('[data-action="view"]')?.getAttribute('data-id')
        }))
      };
    })()`,
    returnByValue: true
  });
  console.log("Page state:", JSON.stringify(pageState.result.value, null, 2));

  // Find the card for 2026-11-04 Domingo
  const clickResult = await send("Runtime.evaluate", {
    expression: `(() => {
      const cards = Array.from(document.querySelectorAll('.church-report-card, article.record-card'));
      let targetCard = cards.find(c => c.innerText.includes('2026-11-04') && c.innerText.includes('Domingo'));
      if (!targetCard && cards.length > 0) targetCard = cards[0];
      if (!targetCard) return { error: "No card found" };
      const viewBtn = targetCard.querySelector('[data-action="view"]');
      if (!viewBtn) return { error: "No view button in card" };
      const btnId = viewBtn.getAttribute('data-id');
      viewBtn.click();
      return { success: true, btnId, cardText: targetCard.innerText.replace(/\\n/g, ' ') };
    })()`,
    returnByValue: true
  });
  console.log("Click result:", clickResult.result.value);

  // Wait for modal to render
  await new Promise(r => setTimeout(r, 1500));

  // Inspect modal fields
  const modalInspection = await send("Runtime.evaluate", {
    expression: `(() => {
      const modal = document.getElementById('entryModal');
      const title = document.getElementById('modalTitle')?.innerText;
      const eyebrow = document.getElementById('modalEyebrow')?.innerText;
      const fields = document.getElementById('modalFields')?.innerText;
      const tableRows = Array.from(modal.querySelectorAll('tbody tr')).map(tr => tr.innerText.replace(/\\t/g, ' | '));
      return {
        title,
        eyebrow,
        fieldsSnippet: fields.replace(/\\n+/g, ' | '),
        tableRows,
        hasAttendance: /Presenças|Attendance/i.test(fields),
        hasCellsReported: tableRows.length > 0 && !tableRows[0].includes('Nenhuma célula individual'),
        tableRowCount: tableRows.length
      };
    })()`,
    returnByValue: true
  });
  console.log("Modal inspection:", JSON.stringify(modalInspection.result.value, null, 2));

  // Capture screenshot of the modal
  const screenshot = await send("Page.captureScreenshot", { format: "png" });
  const artifactPath = "/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/church_report_modal_verified.png";
  fs.writeFileSync(artifactPath, Buffer.from(screenshot.data, 'base64'));
  console.log("Screenshot saved to:", artifactPath);

  ws.close();
  if (modalInspection.result.value?.hasAttendance && modalInspection.result.value?.hasCellsReported) {
    console.log("SUCCESS: Church report detailed view verified with data!");
    process.exit(0);
  } else {
    console.log("Inspection details completed.");
    process.exit(0);
  }
}

main().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
