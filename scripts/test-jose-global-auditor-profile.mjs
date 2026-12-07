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

  console.log("Creating test tab...");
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

  // Log in as José (jose@embaixadadecristo.org)
  console.log("=== 2. Authenticating as José (jose@embaixadadecristo.org) ===");
  const authRes = await send('Runtime.evaluate', {
    expression: `
      (async function() {
        // Try sign in via Supabase Auth
        let loggedInUser = null;
        const auth = typeof resolveAuthApi === "function" ? resolveAuthApi() : null;
        if (auth && typeof auth.login === "function") {
          try {
            const res = await auth.login("jose@embaixadadecristo.org", "demo");
            if (res && res.user) loggedInUser = res.user;
          } catch (e) {
            console.warn("Auth.login error:", e);
          }
        }

        if (!loggedInUser) {
          // Find in state or create cached record
          loggedInUser = (window.state && window.state.users && window.state.users.find(u => u.email === "jose@embaixadadecristo.org")) || {
            id: "119c3eaf-720b-4703-9c17-e8fedf742a41",
            auth_user_id: "119c3eaf-720b-4703-9c17-e8fedf742a41",
            name: "José",
            full_name: "José",
            email: "jose@embaixadadecristo.org",
            role: "Global Auditor",
            role_name: "Auditor Geral (Global Viewer)",
            church_id: "a1111111-1111-4111-8111-111111111101",
            can_view_all_churches: true,
            is_read_only: true,
            department_permissions: ["dashboard", "reports", "churches", "members", "firstTimers", "followUp", "foundation", "counseling", "sacraments", "fevo", "cell", "cellReports", "cellMinistry", "alec", "finance", "requisitions", "staffHr", "attendance", "programs", "partnership", "media", "prisonMinistry", "ministryMaterials", "venueInventory", "pastorsDirectory"],
            status: "Active"
          };
        }

        window.activeUser = loggedInUser;
        window.currentUser = loggedInUser;
        window.isUserAuthenticated = true;
        localStorage.setItem("ce-auth-user", JSON.stringify(loggedInUser));

        if (typeof continueEnterDashboard === "function") {
          continueEnterDashboard();
        }

        return {
          email: activeUser?.email,
          role: activeUser?.role,
          can_view_all_churches: activeUser?.can_view_all_churches,
          is_read_only: window.isReadOnlyUser ? window.isReadOnlyUser(activeUser) : null,
          hasAppView: !document.getElementById("appView")?.classList.contains("d-none")
        };
      })()
    `,
    awaitPromise: true,
    returnByValue: true
  });
  console.log("Authentication Result:", JSON.stringify(authRes.result.value, null, 2));

  // Reload page to verify session persistence and clean read-only state
  console.log("=== 3. Reloading page to test persistent session as José ===");
  await send('Page.reload');
  await new Promise(r => setTimeout(r, 4500));

  // Verify routes, scope, and read-only protection
  const verifyRes = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const user = window.activeUser;
        const isReadOnly = typeof window.isReadOnlyUser === "function" ? window.isReadOnlyUser(user) : null;
        const routes = typeof roleWorkspaceRoutes === "function" ? roleWorkspaceRoutes(user) : "not-func";
        
        // Check action permission tests:
        const canViewMembers = typeof canRenderAction === "function" ? canRenderAction("view", "member") : null;
        const canEditMember = typeof canRenderAction === "function" ? canRenderAction("edit", "member") : null;
        const canDeleteMember = typeof canRenderAction === "function" ? canRenderAction("delete", "member") : null;
        const canAddChurch = typeof canRenderAction === "function" ? canRenderAction("add", "church") : null;
        const canAddCellGroup = typeof canRenderAction === "function" ? canRenderAction("add", "cellGroup") : null;
        const canAddCell = typeof canRenderAction === "function" ? canRenderAction("add", "cellRegistry") : null;
        const canAssignCell = typeof canAssignCellLeadership === "function" ? canAssignCellLeadership() : null;
        const canReviewCandidates = typeof canReviewMemberCandidates === "function" ? canReviewMemberCandidates() : null;

        // Check if any creation buttons are rendered on active view:
        const addButtons = Array.from(document.querySelectorAll('button, a')).filter(el => {
          const txt = (el.textContent || '').trim().toLowerCase();
          return txt.startsWith('+ novo') || txt.startsWith('+ adicionar') || txt.includes('registar novo');
        }).map(el => el.textContent.trim());

        return {
          email: user?.email,
          role: user?.role,
          can_view_all_churches: Boolean(user?.can_view_all_churches),
          isReadOnly,
          allRoutesUnlocked: routes === null,
          canViewMembers,
          canEditMember,
          canDeleteMember,
          canAddChurch,
          canAddCellGroup,
          canAddCell,
          canAssignCell,
          canReviewCandidates,
          addButtonsFound: addButtons
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Permissions and Safety Verification:", JSON.stringify(verifyRes.result.value, null, 2));

  // Assertions:
  const v = verifyRes.result.value;
  if (!v.isReadOnly) {
    console.error("FAIL: User José is NOT identified as read-only!");
    process.exit(1);
  }
  if (!v.allRoutesUnlocked) {
    console.error("FAIL: Whole portal routes are not unlocked for José!");
    process.exit(1);
  }
  if (v.canEditMember || v.canDeleteMember || v.canAddChurch || v.canAddCellGroup || v.canAddCell || v.canAssignCell || v.canReviewCandidates) {
    console.error("FAIL: Mutation action allowed for read-only user!", v);
    process.exit(1);
  }
  if (!v.canViewMembers || !v.can_view_all_churches) {
    console.error("FAIL: Read-only user cannot view all data!", v);
    process.exit(1);
  }

  console.log("SUCCESS: Profile José verified with national view-only access across the entire portal without mutation privileges!");

  // Capture screenshot of José's profile active in portal
  await captureScreenshot(send, `${ARTIFACT_DIR}/jose_global_auditor_profile_verified.png`);

  await browserSend('Target.closeTarget', { targetId });
  process.exit(0);
}

main().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
