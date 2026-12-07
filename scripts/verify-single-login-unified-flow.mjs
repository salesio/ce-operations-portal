import http from 'http';
import fs from 'fs';
import { WebSocket } from 'ws';

const ARTIFACT_DIR = '/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026';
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

async function main() {
  console.log("=== 1. Connect to Chrome on Port 9225 ===");
  const version = await getJSON('http://127.0.0.1:9225/json/version');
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

  // Verify state loaded
  const stateCheck = await send('Runtime.evaluate', {
    expression: 'Boolean(window.state && window.state.users && window.state.cellGroups)',
    returnByValue: true
  });
  console.log("State initialized:", stateCheck.result.value);

  // 1. Navigate to #cellGroups as Super Admin
  console.log("=== 2. Log in as Super Admin and navigate to #cellGroups ===");
  await send('Runtime.evaluate', {
    expression: `
      (function() {
        const admin = state.users.find(u => u.role === "Super Admin" || u.email === "superadmin@embaixadadecristo.org") || state.users[0];
        activeUser = admin;
        currentUser = admin;
        localStorage.setItem("ce-dashboard:active-user", JSON.stringify(admin));
        localStorage.setItem("ce-dashboard:current-user", JSON.stringify(admin));
        window.location.hash = "#cellGroups";
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      })()
    `
  });
  await new Promise(r => setTimeout(r, 1500));

  // 2. Open role modal for group "Visionários" to assign Sister Eduarda as Follow-up Director
  console.log("=== 3. Open Role Modal for Sister Eduarda as Follow-up Director ===");
  await send('Runtime.evaluate', {
    expression: `
      (function() {
        const visionariosGroup = (state.cellGroups || []).find(g => (g.group_name || g.name || "").includes("Visionários")) || state.cellGroups[0];
        openCellGroupRoleModal(visionariosGroup.id, "Cell Group Follow-up Director");
      })()
    `
  });

  // Wait for modal DOM and internal event attachments
  await new Promise(r => setTimeout(r, 300));

  const pickCandidateRes = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const picker = document.getElementById("modalQuickGroupMemberSelect");
        if (!picker) return { error: "Picker not found" };

        let eduardaOpt = null;
        for (let i = 0; i < picker.options.length; i++) {
          if (picker.options[i].text.includes("Eduarda")) {
            picker.selectedIndex = i;
            eduardaOpt = picker.options[i];
            break;
          }
        }

        if (eduardaOpt) {
          const nameInp = document.getElementById("modalGroupLeaderNameInput");
          const emailInp = document.getElementById("modalGroupLeaderEmailInput");
          const phoneInp = document.getElementById("modalGroupLeaderPhoneInput");
          if (nameInp && eduardaOpt.dataset.name) nameInp.value = eduardaOpt.dataset.name;
          if (emailInp && eduardaOpt.dataset.email) emailInp.value = eduardaOpt.dataset.email;
          if (phoneInp && eduardaOpt.dataset.phone) phoneInp.value = eduardaOpt.dataset.phone;

          // Dispatch events
          if (typeof picker.onchange === "function") picker.onchange();
          picker.dispatchEvent(new Event("change"));
          emailInp?.dispatchEvent(new Event("input"));
        }

        return {
          picked: eduardaOpt ? eduardaOpt.text : null,
          nameVal: document.getElementById("modalGroupLeaderNameInput")?.value,
          emailVal: document.getElementById("modalGroupLeaderEmailInput")?.value,
          phoneVal: document.getElementById("modalGroupLeaderPhoneInput")?.value
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Candidate Selection:", pickCandidateRes.result.value);

  await new Promise(r => setTimeout(r, 400));

  // Check detection badge & credentials container
  const detectionRes = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const badge = document.getElementById("modalExistingUserBadge");
        const badgeVisible = badge && !badge.classList.contains("d-none");
        const credContainer = document.getElementById("modalCredentialOptionsContainer");
        const credVisible = credContainer && !credContainer.classList.contains("d-none");
        const detectedName = document.getElementById("detectedUserName")?.innerText;
        const detectedRole = document.getElementById("detectedUserRole")?.innerText;
        const passInp = document.getElementById("modalGroupLeaderPasswordInput");
        const keepRadio = document.getElementById("credModeKeep");

        return {
          badgeVisible,
          credVisible,
          detectedName,
          detectedRole,
          passDisabled: passInp?.disabled,
          passValue: passInp?.value,
          keepChecked: keepRadio?.checked
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Unified detection verification:", detectionRes.result.value);

  // Capture screenshot: existing user detected badge
  const shotModal = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${ARTIFACT_DIR}/cell_group_role_modal_existing_user_detected.png`, Buffer.from(shotModal.data, 'base64'));
  console.log("Saved artifact: cell_group_role_modal_existing_user_detected.png");

  // 3. Submit form to assign Sister Eduarda
  console.log("=== 4. Submit Assignment & Verify Unified Single Login ===");
  const submitRes = await send('Runtime.evaluate', {
    expression: `
      (async function() {
        const form = document.getElementById("entryForm");
        await submitCellGroupRoleForm(form);

        // Eduarda in state.users
        const eduarda = state.users.find(u => u.email === "eduardapaula.jm@gmail.com" || (u.name && u.name.includes("Eduarda")));
        // Visionários in state.cellGroups
        const visionarios = (state.cellGroups || []).find(g => (g.group_name || g.name || "").includes("Visionários")) || state.cellGroups[0];
        const successModal = document.getElementById("cellGroupSuccessModal");

        return {
          eduardaPrimaryRole: eduarda.role,
          eduardaSecondaryRoles: eduarda.secondary_roles,
          eduardaCellId: eduarda.cell_id,
          eduardaCellName: eduarda.cell_name,
          eduardaAssignedGroups: eduarda.assigned_cell_groups,
          groupFollowupName: visionarios.followup_director_name,
          groupFollowupEmail: visionarios.followup_director_email,
          groupFollowupId: visionarios.followup_director_id,
          successModalVisible: Boolean(successModal),
          successModalTitle: successModal?.querySelector(".modal-title")?.innerText,
          successModalBody: successModal?.querySelector(".modal-body")?.innerText
        };
      })()
    `,
    awaitPromise: true,
    returnByValue: true
  });
  console.log("Submit result:", submitRes.result.value);

  await new Promise(r => setTimeout(r, 600));

  // Capture screenshot: unified credentials success modal
  const shotSuccess = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${ARTIFACT_DIR}/cell_group_role_unified_success_modal.png`, Buffer.from(shotSuccess.data, 'base64'));
  console.log("Saved artifact: cell_group_role_unified_success_modal.png");

  // 4. Switch active session to Sister Eduarda and test #cellPortal
  console.log("=== 5. Switch to Sister Eduarda and Verify #cellPortal Dual-Hat Access ===");
  await send('Runtime.evaluate', {
    expression: `
      (function() {
        document.getElementById("cellGroupSuccessModal")?.remove();
        document.querySelectorAll(".modal-backdrop").forEach(b => b.remove());
        document.body.classList.remove("modal-open");

        const eduarda = state.users.find(u => u.email === "eduardapaula.jm@gmail.com");
        activeUser = eduarda;
        currentUser = eduarda;
        localStorage.setItem("ce-dashboard:active-user", JSON.stringify(eduarda));
        localStorage.setItem("ce-dashboard:current-user", JSON.stringify(eduarda));
        window.location.hash = "#cellPortal";
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      })()
    `
  });
  await new Promise(r => setTimeout(r, 2000));

  const portalCheck = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const isGroupLdr = typeof isCellGroupLeaderUser === "function" ? isCellGroupLeaderUser(activeUser) : false;
        const myCellTab = document.querySelector('[data-cell-group-tab="myCell"]');
        const overviewTab = document.querySelector('[data-cell-group-tab="overview"]');
        const cellsTab = document.querySelector('[data-cell-group-tab="cells"]');
        const heroTitle = document.querySelector(".cell-portal-hero h2")?.innerText;
        const heroEyebrow = document.querySelector(".cell-portal-hero .eyebrow")?.innerText;

        return {
          user: activeUser.name,
          role: activeUser.role,
          secondaryRoles: activeUser.secondary_roles,
          isCellGroupLeaderUser: isGroupLdr,
          hasMyCellTab: Boolean(myCellTab),
          myCellTabText: myCellTab?.innerText?.trim(),
          hasOverviewTab: Boolean(overviewTab),
          hasCellsTab: Boolean(cellsTab),
          heroTitle,
          heroEyebrow
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Eduarda Dual-Hat Portal Access Check:", portalCheck.result.value);

  // Capture screenshot: Eduarda unified access in #cellPortal
  const shotEduardaPortal = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${ARTIFACT_DIR}/cell_portal_eduarda_unified_access.png`, Buffer.from(shotEduardaPortal.data, 'base64'));
  console.log("Saved artifact: cell_portal_eduarda_unified_access.png");

  // Clean up tab
  await browserSend('Target.closeTarget', { targetId });
  browserWs.close();
  pageWs.close();
  console.log("=== Verification Complete! ===");
  process.exit(0);
}

main().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
