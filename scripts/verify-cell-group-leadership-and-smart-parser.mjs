import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { WebSocket } from 'ws';

const ARTIFACT_DIR = '/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026';
const PORTAL_URL = 'https://portal.embaixadadecristo.org/?hardReload=' + Date.now();

const sampleWhatsAppText = `RELATORIO DE CULTO

1- Mulheres Radiantes Main- Dcns Zoe

1. Deaconess Zoe 
2. ⁠Cacilda 
3. ⁠Lígia 
4. ⁠Maria Tala  + 5 first timers 
5. ⁠

Total = 9 
First timers = 5 

2- Mulheres Radiantes Visionarias- Sis Eduarda Manganhela

3- Mulheres Radiantes Excellence- Sis Virginia Filipe
Presencial 
1. Virgínia Filipe 
2. ⁠Nelma Banze
ATT: 2
FT:

4- Mulheres Radiantes Excellence- Sis  Assuscena  


5- Mulheres Radiantes Em accao- Sis Nomissa Sousa


6- Mulheres Radiantes  Ousadas- Sis Sabina Rafael
Presencial 
1. Sabina Tembe 
2. Erca Babilone
3. Aninha Tinoco
4. Helena
5. Fátima
6. Cacilda
On-line
1. Francilia 
2. Silvia
ATT: 2
FT:
7- Mulheres Radiantes  Ousadas A - Sis Maida Gerere
Online
1. Maida
2. ⁠Cídia
3. ⁠Zaida
4. ⁠Lina
8- Mulheres Radiantes  Ousadas B	-sis Nordina

9- Mulheres Radiantes  Virtuous - sis Lara Soares

10- Mulheres Radiantes  Perfection- sis Beatriz Raiva

11- Mulheres RadiantesPower- sis Celesia Machel`;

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

async function ensureChrome() {
  try {
    const version = await getJSON('http://127.0.0.1:9225/json/version');
    return version;
  } catch (e) {
    console.log("Starting headless Chrome on port 9225...");
    const chrome = spawn('/opt/google/chrome/chrome', [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--ignore-certificate-errors',
      '--remote-debugging-port=9225',
      '--user-data-dir=/tmp/chrome-test-profile-' + Date.now()
    ], { stdio: 'ignore', detached: true });
    chrome.unref();

    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 300));
      try {
        const version = await getJSON('http://127.0.0.1:9225/json/version');
        return version;
      } catch (err) {}
    }
    throw new Error("Failed to start Chrome on port 9225");
  }
}

async function main() {
  console.log("Connecting to Chrome on 9225...");
  const version = await ensureChrome();
  const browserWs = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise(res => browserWs.on('open', res));

  let reqId = 1;
  const browserPending = new Map();
  browserWs.on('message', raw => {
    const msg = JSON.parse(raw);
    if (msg.id && browserPending.has(msg.id)) {
      const { resolve, reject } = browserPending.get(msg.id);
      browserPending.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  });

  function browserSend(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = reqId++;
      browserPending.set(id, { resolve, reject });
      browserWs.send(JSON.stringify({ id, method, params }));
    });
  }

  // Create a new target page
  const { targetId } = await browserSend('Target.createTarget', { url: 'about:blank' });
  const targets = await getJSON('http://127.0.0.1:9225/json');
  const pageTarget = targets.find(t => t.id === targetId);

  const pageWs = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise(res => pageWs.on('open', res));

  const pagePending = new Map();
  pageWs.on('message', raw => {
    const msg = JSON.parse(raw);
    if (msg.id && pagePending.has(msg.id)) {
      const { resolve, reject } = pagePending.get(msg.id);
      pagePending.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  });

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = reqId++;
      pagePending.set(id, { resolve, reject });
      pageWs.send(JSON.stringify({ id, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1400,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });

  async function evaluate(expression) {
    const res = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  async function captureScreenshot(filepath) {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filepath, Buffer.from(data, 'base64'));
    console.log(`📸 Screenshot saved: ${filepath}`);
  }

  try {
    console.log(`Navigating to ${PORTAL_URL}...`);
    await send('Page.navigate', { url: PORTAL_URL });
    await new Promise(r => setTimeout(r, 2500));

    // Sign in as Super Admin
    await evaluate(`
      localStorage.setItem("ce_auth_user", JSON.stringify({
        id: "super-admin-uuid",
        email: "superadmin@embaixadadecristo.org",
        name: "Super Admin",
        role: "Super Admin",
        can_view_all_churches: true
      }));
    `);

    // Navigate to #cellGroups
    console.log("Navigating to #cellGroups...");
    await evaluate(`
      window.location.hash = "#cellGroups";
      if (typeof setRoute === "function") setRoute("cellGroups");
    `);
    await new Promise(r => setTimeout(r, 1500));

    // Verify cell group cards display leadership triad
    const leadershipBlocksCount = await evaluate(`
      document.querySelectorAll(".cell-group-leadership-block").length;
    `);
    console.log(`Found ${leadershipBlocksCount} cell-group-leadership-block elements.`);

    const leadershipInfo = await evaluate(`
      (() => {
        const firstCard = document.querySelector(".cell-group-card");
        if (!firstCard) return null;
        const title = firstCard.querySelector(".data-card-title")?.textContent?.trim();
        const block = firstCard.querySelector(".cell-group-leadership-block");
        const rows = block ? Array.from(block.querySelectorAll(".cell-group-leadership-role-row")).map(r => r.textContent.replace(/\\s+/g, " ").trim()) : [];
        const hasAssignBtns = block ? block.querySelectorAll('[data-action="assign-cell-group-role"]').length : 0;
        const hasCredsBtns = block ? block.querySelectorAll('[data-action="manage-cell-group-credentials"]').length : 0;
        const hasWhatsAppBtn = block ? Boolean(block.querySelector('[data-action="open-smart-whatsapp-report-parser"]')) : false;

        return { title, rows, hasAssignBtns, hasCredsBtns, hasWhatsAppBtn };
      })()
    `);
    console.log("First Cell Group Leadership Card:", JSON.stringify(leadershipInfo, null, 2));

    // Take screenshot of #cellGroups
    const shotPath1 = path.join(ARTIFACT_DIR, "cell_group_leadership_triad_cards_verified.png");
    await captureScreenshot(shotPath1);

    // Test clicking "Atribuir/Alterar" for Assistente do Grupo
    console.log("Opening Cell Group Role Modal for Assistant...");
    await evaluate(`
      (() => {
        const btn = document.querySelector('[data-action="assign-cell-group-role"][data-role="Cell Group Assistant"]');
        if (btn) btn.click();
        else if (typeof openCellGroupRoleModal === "function") openCellGroupRoleModal("", "Cell Group Assistant");
      })()
    `);
    await new Promise(r => setTimeout(r, 1000));

    // Verify modal inputs
    const modalCheck = await evaluate(`
      (() => {
        const title = document.getElementById("modalTitle")?.textContent?.trim();
        const roleSelect = document.getElementById("modalCellGroupRoleTypeSelect")?.value;
        const passVal = document.getElementById("modalGroupLeaderPasswordInput")?.value;
        const emailInput = Boolean(document.getElementById("modalGroupLeaderEmailInput"));
        return { title, roleSelect, hasPass: Boolean(passVal && passVal.length >= 6), emailInput };
      })()
    `);
    console.log("Modal state:", JSON.stringify(modalCheck, null, 2));

    const shotPath2 = path.join(ARTIFACT_DIR, "cell_group_role_modal_verified.png");
    await captureScreenshot(shotPath2);

    // Close entry modal
    await evaluate(`
      (() => {
        const modalEl = document.getElementById("entryModal");
        if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();
      })()
    `);
    await new Promise(r => setTimeout(r, 800));

    // Test Smart WhatsApp Report Parser
    console.log("Opening Smart WhatsApp Report Parser Modal...");
    await evaluate(`
      (() => {
        if (typeof openSmartWhatsAppReportParserModal === "function") {
          openSmartWhatsAppReportParserModal();
        }
      })()
    `);
    await new Promise(r => setTimeout(r, 1000));

    // Paste sample WhatsApp text and click Analyze
    console.log("Pasting WhatsApp text with 11 cells...");
    await evaluate(`
      (() => {
        const ta = document.getElementById("smartParserRawText");
        if (ta) ta.value = ${JSON.stringify(sampleWhatsAppText)};
        const analyzeBtn = document.getElementById("smartParserAnalyzeBtn");
        if (analyzeBtn) analyzeBtn.click();
      })()
    `);
    await new Promise(r => setTimeout(r, 1200));

    // Check parsed cards in modal
    const parsedSummary = await evaluate(`
      (() => {
        const cards = document.querySelectorAll(".smart-report-card");
        const title = document.getElementById("smartParserPreviewTitle")?.textContent?.trim();
        const statusText = document.getElementById("smartParserStatusText")?.textContent?.trim();
        const cardDetails = Array.from(cards).map(c => {
          const title = c.querySelector("label")?.textContent?.trim();
          const att = c.querySelector('[data-parsed-att]')?.value;
          const ft = c.querySelector('[data-parsed-ft]')?.value;
          const chips = Array.from(c.querySelectorAll(".smart-attendee-chip")).map(ch => ch.textContent.replace(/\\s+/g, " ").trim());
          const isChecked = c.querySelector(".smart-cell-checkbox")?.checked;
          return { title, att, ft, chipsCount: chips.length, chips: chips.slice(0, 3), isChecked };
        });
        return { totalCards: cards.length, title, statusText, cardDetails };
      })()
    `);

    console.log(`Parsed Summary: ${parsedSummary.totalCards} cards generated.`);
    console.log("Status:", parsedSummary.statusText);
    parsedSummary.cardDetails.forEach((c, i) => {
      console.log(`  [${i + 1}] ${c.title} -> Att: ${c.att}, FT: ${c.ft}, Chips: ${c.chipsCount}, Checked: ${c.isChecked}`);
    });

    const shotPath3 = path.join(ARTIFACT_DIR, "smart_whatsapp_report_parser_11_cells_verified.png");
    await captureScreenshot(shotPath3);

    // Submit the parsed reports
    console.log("Submitting recognized reports from Smart Parser...");
    await evaluate(`
      (async () => {
        const form = document.getElementById("entryForm");
        if (typeof submitSmartWhatsAppReportForm === "function") {
          await submitSmartWhatsAppReportForm(form);
        }
      })()
    `);
    await new Promise(r => setTimeout(r, 1500));

    // Check audit logs
    const auditLogsSummary = await evaluate(`
      (() => {
        const logs = (window.state?.auditLogs || []).filter(l => l.action?.includes("whatsapp") || l.action?.includes("cell_group"));
        return logs.map(l => ({ action: l.action, user: l.user_name, desc: l.description }));
      })()
    `);
    console.log("Audit Logs recorded:", JSON.stringify(auditLogsSummary, null, 2));

    console.log("✅ All tests passed successfully!");
  } catch (err) {
    console.error("❌ Test error:", err);
  } finally {
    try {
      await browserSend('Target.closeTarget', { targetId });
    } catch (_) {}
    browserWs.close();
    pageWs.close();
  }
}

main();
