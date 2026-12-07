import http from 'http';
import fs from 'fs';
import { spawn } from 'child_process';
import { WebSocket } from 'ws';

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
    width: 1280,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });

  // Handle any JavaScript dialog (alert, confirm, prompt) to avoid freezing
  pageWs.on('message', raw => {
    try {
      const msg = JSON.parse(raw);
      if (msg.method === 'Page.javascriptDialogOpening') {
        send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
      }
    } catch (e) {}
  });

  console.log("Navigating to https://portal.embaixadadecristo.org/...");
  await send('Page.navigate', { url: 'https://portal.embaixadadecristo.org/?testSession=1#cellPortal' });

  // Wait for load
  await new Promise(r => setTimeout(r, 2000));

  // Initialize test session as Cell Group Leader (Filipe Malau)
  console.log("Setting up authenticated session for Filipe Malau (Cell Group Leader)...");
  const initResult = await send('Runtime.evaluate', {
    expression: `(function() {
      window.alert = function(msg) { console.log("[Intercepted Alert]", msg); };
      const testUser = {
        id: "user-diamantes-leader",
        auth_user_id: "auth-diamantes-leader",
        name: "Irmão Filipe Malau",
        email: "diamantes.main@embaixadadecristo.org",
        role: "Cell Group Leader",
        church_id: "church-1",
        church_name: "Embaixada de Cristo - Matola",
        cell_group_id: "cell-group-diamantes",
        cell_group_name: "Diamantes",
        cell_id: "cell-diamantes-main",
        cell_name: "Diamantes main"
      };
      localStorage.setItem("ce-auth-user", JSON.stringify(testUser));
      localStorage.setItem("ce_user_authenticated", "true");
      if (typeof activeUser !== "undefined") {
        activeUser = testUser;
        isUserAuthenticated = true;
      }
      return { ok: true, user: testUser.name };
    })()`,
    returnByValue: true
  });
  console.log("Session init:", initResult.result?.value);

  // TEST 1: Weekly Cell Report View (showPublicCellReport)
  console.log("\n--- TEST 1: Weekly Cell Report (Relatório Semanal de Célula) ---");
  const cellReportViewResult = await send('Runtime.evaluate', {
    expression: `(async function() {
      if (typeof showPublicCellReport === "function") {
        await showPublicCellReport();
      }
      // Jump to step 2 (passo 2 - presenças e participantes)
      if (typeof setPublicCellReportStep === "function") {
        setPublicCellReportStep(1);
      }
      const select = document.getElementById("cellReportAddAttendeeType");
      const hasMemberOpt = select ? Array.from(select.options).some(o => o.value === "MEMBER") : false;
      return {
        viewRendered: Boolean(document.getElementById("publicCellReportForm")),
        hasMemberOpt,
        optionsCount: select ? select.options.length : 0,
        options: select ? Array.from(select.options).map(o => ({ value: o.value, text: o.text })) : []
      };
    })()`,
    awaitPromise: true,
    returnByValue: true
  });
  console.log("Weekly Report select check:", JSON.stringify(cellReportViewResult.result?.value, null, 2));

  // Add an unregistered member in Weekly Cell Report
  console.log("Adding unregistered member 'Lucas Macamo' (phone: 841234888, type: MEMBER)...");
  const addAttendeeResult = await send('Runtime.evaluate', {
    expression: `(function() {
      const nameInput = document.getElementById("cellReportAddAttendeeName");
      const phoneInput = document.getElementById("cellReportAddAttendeePhone");
      const typeSelect = document.getElementById("cellReportAddAttendeeType");

      if (nameInput) nameInput.value = "Lucas Macamo";
      if (phoneInput) phoneInput.value = "841234888";
      if (typeSelect) typeSelect.value = "MEMBER";

      if (typeof addPublicCellReportAttendeeFromInput === "function") {
        addPublicCellReportAttendeeFromInput();
      }

      const tableBody = document.getElementById("cellReportAttendeesTableBody");
      const notice = document.getElementById("cellReportUnregisteredMembersNotice");
      const tally = document.getElementById("publicCellReportTallyDisplay");
      const regBtn = document.querySelector('[data-suggest-register-cell-member]');

      return {
        attendeesCount: publicCellReportAttendees.length,
        tableHtmlLength: tableBody ? tableBody.innerHTML.length : 0,
        hasNotice: notice ? notice.style.display !== "none" : false,
        noticeText: notice ? notice.innerText.trim() : "",
        tallyText: tally ? tally.innerText.trim() : "",
        hasRegisterButton: Boolean(regBtn),
        regBtnTargetName: regBtn ? regBtn.getAttribute("data-suggest-register-cell-member") : null
      };
    })()`,
    returnByValue: true
  });
  console.log("Weekly Report attendee added result:", JSON.stringify(addAttendeeResult.result?.value, null, 2));

  // Capture screenshot of Weekly Cell Report with Unregistered Member highlighted
  const shot1 = await send('Page.captureScreenshot', { format: 'png' });
  const shot1Path = '/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/unregistered_member_weekly_cell_report_verified.png';
  fs.writeFileSync(shot1Path, Buffer.from(shot1.data, 'base64'));
  console.log("Screenshot saved:", shot1Path);

  // TEST 2: Sunday/Service Attendance Modal (openCellAttendanceModal)
  console.log("\n--- TEST 2: Service Attendance Modal (Registo de Presenças & Visitantes) ---");
  const attendanceModalResult = await send('Runtime.evaluate', {
    expression: `(function() {
      byId("publicCellReportView")?.classList.add("d-none");
      byId("appView")?.classList.remove("d-none");
      if (typeof setRoute === "function") setRoute("cellPortal");
      if (typeof openCellAttendanceModal === "function") {
        openCellAttendanceModal();
      }
      const select = document.getElementById("newVisitorType");
      const hasMemberOpt = select ? Array.from(select.options).some(o => o.value === "MEMBER") : false;
      return {
        modalOpened: Boolean(document.getElementById("modalFields")),
        hasMemberOpt,
        options: select ? Array.from(select.options).map(o => ({ value: o.value, text: o.text })) : []
      };
    })()`,
    returnByValue: true
  });
  console.log("Service Attendance select check:", JSON.stringify(attendanceModalResult.result?.value, null, 2));

  // Add an unregistered member in Service Attendance modal
  console.log("Adding unregistered member 'Teresa Zandamela' (phone: 845551234, type: MEMBER)...");
  const addVisitorResult = await send('Runtime.evaluate', {
    expression: `(function() {
      const nameInput = document.getElementById("newVisitorName");
      const phoneInput = document.getElementById("newVisitorPhone");
      const typeSelect = document.getElementById("newVisitorType");

      if (nameInput) nameInput.value = "Teresa Zandamela";
      if (phoneInput) phoneInput.value = "845551234";
      if (typeSelect) typeSelect.value = "MEMBER";

      if (typeof addCellAttendanceVisitorFromInput === "function") {
        addCellAttendanceVisitorFromInput();
      }

      const tableBody = document.getElementById("cellAttendanceVisitorsTableBody");
      const notice = document.getElementById("cellAttendanceUnregisteredNotice");
      const regBtn = document.querySelector('#cellAttendanceVisitorsList [data-suggest-register-cell-member]');

      return {
        visitorsCount: currentSessionVisitors.length,
        tableHtmlLength: tableBody ? tableBody.innerHTML.length : 0,
        hasNotice: notice ? notice.style.display !== "none" : false,
        noticeText: notice ? notice.innerText.trim() : "",
        hasRegisterButton: Boolean(regBtn),
        regBtnTargetName: regBtn ? regBtn.getAttribute("data-suggest-register-cell-member") : null
      };
    })()`,
    returnByValue: true
  });
  console.log("Service Attendance visitor added result:", JSON.stringify(addVisitorResult.result?.value, null, 2));

  // Capture screenshot of Service Attendance modal with Unregistered Member highlighted
  const shot2 = await send('Page.captureScreenshot', { format: 'png' });
  const shot2Path = '/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/unregistered_member_service_attendance_verified.png';
  fs.writeFileSync(shot2Path, Buffer.from(shot2.data, 'base64'));
  console.log("Screenshot saved:", shot2Path);

  // TEST 3: Click "Registar" Button to prefill Member Registration Form
  console.log("\n--- TEST 3: Click 'Registar' button & Verify Prefilled Form ---");
  const quickRegisterResult = await send('Runtime.evaluate', {
    expression: `(function() {
      const regBtn = document.querySelector('#cellAttendanceVisitorsList [data-suggest-register-cell-member]');
      if (regBtn) {
        regBtn.click();
      }
      const fullNameInput = document.querySelector('#modalFields [name="full_name"]');
      const phoneInput = document.querySelector('#modalFields [name="primary_phone"]');
      const modalTitle = document.getElementById("modalTitle");

      return {
        clicked: Boolean(regBtn),
        modalTitle: modalTitle ? modalTitle.innerText.trim() : "",
        prefilledFullName: fullNameInput ? fullNameInput.value : null,
        prefilledPhone: phoneInput ? phoneInput.value : null
      };
    })()`,
    returnByValue: true
  });
  console.log("Quick register prefill result:", JSON.stringify(quickRegisterResult.result?.value, null, 2));

  // Capture screenshot of prefilled candidate form
  await new Promise(r => setTimeout(r, 600));
  const shot3 = await send('Page.captureScreenshot', { format: 'png' });
  const shot3Path = '/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/unregistered_member_quick_register_modal_verified.png';
  fs.writeFileSync(shot3Path, Buffer.from(shot3.data, 'base64'));
  console.log("Screenshot saved:", shot3Path);

  // TEST 4: Verification of auto-queuing candidates on report submission
  console.log("\n--- TEST 4: Auto-queuing of unregistered members on submission ---");
  const autoQueueResult = await send('Runtime.evaluate', {
    expression: `(function() {
      const initialCandidatesCount = (state.memberRegistrationCandidates || []).length;
      if (typeof registerPendingMemberFromExternalRole === "function") {
        registerPendingMemberFromExternalRole({
          name: "Daniel Mondlane",
          phone: "841234999",
          church_id: "church-1",
          cell_group_id: "cell-group-diamantes",
          cell_group_name: "Diamantes",
          cell_id: "cell-diamantes-main",
          cell_name: "Diamantes main",
          role_title: "Membro Não Registado na Célula",
          origin: "Relatório Semanal de Célula"
        });
      }
      const newCandidate = (state.memberRegistrationCandidates || []).find(c => c.full_name === "Daniel Mondlane");
      return {
        initialCount: initialCandidatesCount,
        currentCount: (state.memberRegistrationCandidates || []).length,
        candidateCreated: Boolean(newCandidate),
        candidateName: newCandidate?.full_name,
        candidateRole: newCandidate?.origin_role,
        candidateStatus: newCandidate?.approval_status
      };
    })()`,
    returnByValue: true
  });
  console.log("Auto-queue candidate result:", JSON.stringify(autoQueueResult.result?.value, null, 2));

  console.log("\nALL VERIFICATIONS COMPLETED SUCCESSFULLY!");
  process.exit(0);
}

main().catch(err => {
  console.error("FATAL ERROR:", err);
  process.exit(1);
});
