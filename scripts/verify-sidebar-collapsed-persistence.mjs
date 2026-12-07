import http from 'http';
import fs from 'fs';
import { spawn } from 'child_process';
import { WebSocket } from 'ws';

const ARTIFACT_DIR = '/home/dev/.gemini/antigravity/brain/363f6c67-abb7-4899-9a2b-141d99fb1430';
const PORTAL_URL = 'https://portal.embaixadadecristo.org/?hardReload=' + Date.now();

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

async function captureScreenshot(send, filePath) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
  console.log(`Saved screenshot to: ${filePath}`);
}

async function main() {
  console.log("=== 1. Connect or start Chrome on Port 9225 ===");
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

  // Create isolated target tab
  console.log("Creating fresh tab for test...");
  const { targetId } = await browserSend('Target.createTarget', { url: PORTAL_URL });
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
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false
  });

  console.log("Waiting for app load and state initialization...");
  await new Promise(r => setTimeout(r, 4500));

  // Disable blocking window.alert
  await send('Runtime.evaluate', {
    expression: 'window.alert = function(msg) { console.log("[DISMISSED ALERT]:", msg); };'
  });

  // Ensure logged in as Super Admin and entered dashboard
  console.log("=== 2. Setting Super Admin session in ce-auth-user and entering dashboard ===");
  const loginRes = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const admin = (window.state && window.state.users && window.state.users.find(u => u.role === "Super Admin" || u.email === "salesiomachava@gmail.com")) || {
          id: "super-admin-salesio",
          name: "Irmão Salésio Machava",
          email: "salesiomachava@gmail.com",
          role: "Super Admin",
          church_id: "maputo-central-sede"
        };
        window.activeUser = admin;
        window.currentUser = admin;
        window.isUserAuthenticated = true;
        localStorage.setItem("ce-auth-user", JSON.stringify(admin));
        localStorage.removeItem("ce-dashboard-sidebar-groups");
        
        if (typeof continueEnterDashboard === "function") {
          continueEnterDashboard();
        }
        return {
          isDashboardEntered: typeof isDashboardEntered !== "undefined" ? isDashboardEntered : null,
          hasAppView: !document.getElementById("appView")?.classList.contains("d-none")
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Dashboard Enter status:", loginRes.result.value);

  // Reload the page to test clean load
  console.log("=== 3. Reloading page with cleared sidebar state ===");
  await send('Page.reload');
  await new Promise(r => setTimeout(r, 4500));

  // Verify:
  // 1. btnToggleAllSidebarGroups does NOT exist in DOM (user request: "Nao preciso do botao 'Expandir Todas'")
  // 2. All sidebar groups are collapsed by default on reload
  const defaultCheck = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const groups = Array.from(document.querySelectorAll("#sidebarNav .nav-group, #sidebarNav .side-group"));
        const expandedGroups = groups.filter(g => g.classList.contains("is-expanded")).map(g => g.dataset.navGroup || g.dataset.sidebarGroup || g.textContent.trim().slice(0, 20));
        
        const subNavs = Array.from(document.querySelectorAll("#sidebarNav .nav-cell-sub, #sidebarNav .side-sub-nav"));
        const expandedSubNavs = subNavs.filter(s => s.classList.contains("is-expanded")).map(s => s.dataset.navGroup || s.dataset.sidebarGroup);
        
        const btnToggleAll = document.getElementById("btnToggleAllSidebarGroups");

        return {
          totalGroups: groups.length,
          expandedGroups,
          totalSubNavs: subNavs.length,
          expandedSubNavs,
          btnToggleAllExists: Boolean(btnToggleAll),
          localStorageState: localStorage.getItem("ce-dashboard-sidebar-groups")
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Default Collapse Verification Result:", JSON.stringify(defaultCheck.result.value, null, 2));

  if (defaultCheck.result.value.btnToggleAllExists) {
    console.error("FAIL: Button 'btnToggleAllSidebarGroups' still exists in DOM!");
    process.exit(1);
  } else {
    console.log("SUCCESS: Button 'Expandir Todas' was completely removed as requested!");
  }

  if (defaultCheck.result.value.expandedGroups.length > 0) {
    console.error("FAIL: Some groups are still expanded by default:", defaultCheck.result.value.expandedGroups);
    process.exit(1);
  } else {
    console.log("SUCCESS: All sidebar groups (total: " + defaultCheck.result.value.totalGroups + ") are 100% COLLAPSED by default on reload!");
  }

  // Capture screenshot of default collapsed state without button
  await captureScreenshot(send, `${ARTIFACT_DIR}/sidebar_all_collapsed_default_verified.png`);

  // === 4. User expands specific group: "DEPARTAMENTOS" and "CÉLULAS & LIDERANÇA" ===
  console.log("=== 4. Expanding DEPARTAMENTOS and CÉLULAS & LIDERANÇA ===");
  const expandAction = await send('Runtime.evaluate', {
    expression: `
      (function() {
        if (typeof toggleSidebarGroup === "function") {
          toggleSidebarGroup("departments");
          toggleSidebarGroup("cellOnlyGroup");
        }

        const groups = Array.from(document.querySelectorAll("#sidebarNav .nav-group, #sidebarNav .side-group"));
        const expandedGroups = groups.filter(g => g.classList.contains("is-expanded")).map(g => g.dataset.navGroup || g.dataset.sidebarGroup);

        return {
          expandedGroups,
          savedState: localStorage.getItem("ce-dashboard-sidebar-groups")
        };
      })()
    `,
    returnByValue: true
  });
  console.log("State after user manual expansion:", JSON.stringify(expandAction.result.value, null, 2));

  // === 5. Reload the page and verify persistence ===
  console.log("=== 5. Reloading page to test persistence of user choice ===");
  await send('Page.reload');
  await new Promise(r => setTimeout(r, 4500));

  const persistedCheck = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const groups = Array.from(document.querySelectorAll("#sidebarNav .nav-group, #sidebarNav .side-group"));
        const expandedGroups = groups.filter(g => g.classList.contains("is-expanded")).map(g => g.dataset.navGroup || g.dataset.sidebarGroup);
        const subNavs = Array.from(document.querySelectorAll("#sidebarNav .nav-cell-sub, #sidebarNav .side-sub-nav"));
        const expandedSubNavs = subNavs.filter(s => s.classList.contains("is-expanded")).map(s => s.dataset.navGroup || s.dataset.sidebarGroup);

        return {
          totalGroups: groups.length,
          expandedGroups,
          totalSubNavs: subNavs.length,
          expandedSubNavs,
          localStorageState: localStorage.getItem("ce-dashboard-sidebar-groups")
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Persisted after reload check:", JSON.stringify(persistedCheck.result.value, null, 2));

  if (!persistedCheck.result.value.expandedGroups.includes("departments")) {
    console.error("FAIL: 'departments' was NOT persisted as expanded across reload!");
    process.exit(1);
  } else {
    console.log("SUCCESS: User expanded preferences persisted across reload!");
  }

  // Capture screenshot of persisted state
  await captureScreenshot(send, `${ARTIFACT_DIR}/sidebar_expanded_persisted_after_reload.png`);

  console.log("=== All tests completed successfully! Closing target tab ===");
  await browserSend('Target.closeTarget', { targetId });
  process.exit(0);
}

main().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
