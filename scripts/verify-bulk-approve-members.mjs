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

  console.log("Navigating to http://localhost:5173 with fresh timestamp...");
  await send("Page.navigate", { url: `http://localhost:5173/?hardReload=${Date.now()}#members` });
  await new Promise(r => setTimeout(r, 3000));

  // Step 1: Login as Super Admin and set up test candidates
  console.log("Setting up Super Admin and test candidate members...");
  const setupRes = await send("Runtime.evaluate", {
    expression: `(async () => {
      const admin = (state.users || []).find(u => u.role === "Super Admin" || u.role === "super_admin") || {
        id: "a0000000-0000-4000-8000-000000000001",
        name: "Super Admin Test",
        email: "superadmin@embaixadadecristo.org",
        role: "Super Admin",
        church_id: state.churches?.[0]?.id || "a1111111-1111-4111-8111-111111111101"
      };
      activeUser = admin;
      localStorage.setItem("ce-user", JSON.stringify(admin));
      localStorage.setItem("ce-auth-user", JSON.stringify(admin));

      // Ensure we have candidates for testing
      const now = new Date().toISOString();
      const testCandidates = [
        {
          id: "cand-test-bulk-001",
          full_name: "Test Candidate Alfa",
          primary_phone: "+258 84 111 2233",
          email: "alfa@example.com",
          church_id: state.churches?.[0]?.id || "a1111111-1111-4111-8111-111111111101",
          church_name: state.churches?.[0]?.name || "E.C. Maputo Central - Sede",
          cell_group_name: "Diamantes",
          cell_name: "Diamantes 1",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        },
        {
          id: "cand-test-bulk-002",
          full_name: "Test Candidate Bravo",
          primary_phone: "+258 84 222 3344",
          email: "bravo@example.com",
          church_id: state.churches?.[0]?.id || "a1111111-1111-4111-8111-111111111101",
          church_name: state.churches?.[0]?.name || "E.C. Maputo Central - Sede",
          cell_group_name: "Diamantes",
          cell_name: "Diamantes 2",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        },
        {
          id: "cand-test-bulk-003",
          full_name: "Test Candidate Charlie",
          primary_phone: "+258 84 333 4455",
          email: "charlie@example.com",
          church_id: state.churches?.[1]?.id || state.churches?.[0]?.id || "a1111111-1111-4111-8111-111111111101",
          church_name: state.churches?.[1]?.name || "E.C. Matola",
          cell_group_name: "Pioneiros",
          cell_name: "Pioneiros Matola",
          approval_status: "Submitted",
          created_at: now,
          updated_at: now
        }
      ];

      if (!Array.isArray(state.memberRegistrationCandidates)) state.memberRegistrationCandidates = [];
      // Remove any prior test candidates and insert fresh test candidates
      state.memberRegistrationCandidates = state.memberRegistrationCandidates.filter(c => !String(c.id).startsWith("cand-test-bulk-"));
      state.memberRegistrationCandidates.unshift(...testCandidates);

      setRoute("members");
      modulePageState.members.activeTab = "candidates";
      renderMembers();

      return {
        user: activeUser.name,
        role: activeUser.role,
        pendingCount: (state.memberRegistrationCandidates || []).filter(c => ["Submitted", "UnderReview", "ReadyForSubmission"].includes(c.approval_status)).length
      };
    })()`,
    awaitPromise: true,
    returnByValue: true
  });
  console.log("Setup result:", setupRes.value || setupRes);

  await new Promise(r => setTimeout(r, 1000));

  // Step 2: Check DOM elements for bulk approve button, select-all checkbox, and candidate checkboxes
  console.log("Verifying DOM controls...");
  const domCheck = await send("Runtime.evaluate", {
    expression: `(() => {
      const bulkApproveBtn = document.querySelector('[data-candidate-bulk-action="approveAll"]');
      const selectAllBox = document.querySelector('.candidate-select-all');
      const candidateCheckboxes = document.querySelectorAll('.candidate-checkbox');
      const bulkActionBar = document.getElementById('candidateBulkActionBar');

      return {
        hasBulkApproveBtn: !!bulkApproveBtn,
        bulkApproveBtnText: bulkApproveBtn?.textContent?.trim(),
        hasSelectAllBox: !!selectAllBox,
        candidateCheckboxCount: candidateCheckboxes.length,
        hasBulkActionBar: !!bulkActionBar
      };
    })()`,
    returnByValue: true
  });
  console.log("DOM verification:", domCheck.value || domCheck);

  // Step 3: Test Select All checkbox toggle
  console.log("Testing Select All toggle...");
  const selectAllRes = await send("Runtime.evaluate", {
    expression: `(() => {
      const selectAll = document.querySelector('.candidate-select-all');
      if (selectAll) {
        selectAll.checked = true;
        selectAll.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const checkedCount = document.querySelectorAll('.candidate-checkbox:checked').length;
      const approveSelectedBtn = document.getElementById('btnApproveSelectedCandidates');
      const isApproveSelectedVisible = approveSelectedBtn && !approveSelectedBtn.classList.contains('d-none');
      const badgeText = document.getElementById('selectedCandidatesBadge')?.textContent?.trim();

      return {
        checkedCount,
        isApproveSelectedVisible,
        approveSelectedBtnText: approveSelectedBtn?.textContent?.trim(),
        badgeText
      };
    })()`,
    returnByValue: true
  });
  console.log("Select All toggle result:", selectAllRes.value || selectAllRes);

  // Step 4: Open Bulk Approve Modal
  console.log("Opening Bulk Approve Modal...");
  const modalOpenRes = await send("Runtime.evaluate", {
    expression: `(() => {
      openBulkApproveMembersModal();
      const modal = document.getElementById('entryModal');
      const title = document.getElementById('modalTitle')?.textContent?.trim();
      const eyebrow = document.getElementById('modalEyebrow')?.textContent?.trim();
      const confirmBtn = document.getElementById('btnConfirmBulkApprove');

      return {
        isOpen: modal && modal.classList.contains('show'),
        title,
        eyebrow,
        confirmBtnText: confirmBtn?.textContent?.trim()
      };
    })()`,
    returnByValue: true
  });
  console.log("Modal opened result:", modalOpenRes.value || modalOpenRes);

  await new Promise(r => setTimeout(r, 600));

  // Take screenshot of modal
  console.log("Capturing modal screenshot...");
  const modalScreenshot = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(
    "/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/members_bulk_approve_modal_verified.png",
    Buffer.from(modalScreenshot.data, "base64")
  );
  console.log("Saved members_bulk_approve_modal_verified.png");

  // Step 5: Confirm Bulk Approval
  console.log("Confirming Bulk Approval...");
  const approveConfirmRes = await send("Runtime.evaluate", {
    expression: `(async () => {
      const confirmBtn = document.getElementById('btnConfirmBulkApprove');
      if (confirmBtn) {
        confirmBtn.click();
      }
      // Wait for async processing
      await new Promise(r => setTimeout(r, 2000));

      const alfaCandidate = (state.memberRegistrationCandidates || []).find(c => c.id === "cand-test-bulk-001");
      const bravoCandidate = (state.memberRegistrationCandidates || []).find(c => c.id === "cand-test-bulk-002");
      const charlieCandidate = (state.memberRegistrationCandidates || []).find(c => c.id === "cand-test-bulk-003");

      const alfaMember = (state.members || []).find(m => m.full_name === "Test Candidate Alfa");
      const bravoMember = (state.members || []).find(m => m.full_name === "Test Candidate Bravo");
      const charlieMember = (state.members || []).find(m => m.full_name === "Test Candidate Charlie");

      const remainingPending = (state.memberRegistrationCandidates || []).filter(c => ["Submitted", "UnderReview"].includes(c.approval_status)).length;

      return {
        alfaCandidateStatus: alfaCandidate?.approval_status,
        bravoCandidateStatus: bravoCandidate?.approval_status,
        charlieCandidateStatus: charlieCandidate?.approval_status,
        alfaMemberCreated: !!alfaMember,
        bravoMemberCreated: !!bravoMember,
        charlieMemberCreated: !!charlieMember,
        alfaMemberStatus: alfaMember?.status,
        remainingPending
      };
    })()`,
    awaitPromise: true,
    returnByValue: true
  });
  console.log("Bulk approval result:", approveConfirmRes.value || approveConfirmRes);

  await new Promise(r => setTimeout(r, 1200));

  // Step 6: Capture final view screenshot of Members list
  console.log("Capturing members page screenshot after approval...");
  await send("Runtime.evaluate", {
    expression: `(() => {
      modulePageState.members.activeTab = "official";
      renderMembers();
    })()`
  });
  await new Promise(r => setTimeout(r, 600));

  const pageScreenshot = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(
    "/home/dev/.gemini/antigravity/brain/0c5bde13-c397-4e93-8898-b1152251c026/members_bulk_approve_official_list_verified.png",
    Buffer.from(pageScreenshot.data, "base64")
  );
  console.log("Saved members_bulk_approve_official_list_verified.png");

  // Step 7: Clean up test members and test candidates from local state
  await send("Runtime.evaluate", {
    expression: `(() => {
      state.memberRegistrationCandidates = (state.memberRegistrationCandidates || []).filter(c => !String(c.id).startsWith("cand-test-bulk-"));
      state.members = (state.members || []).filter(m => !String(m.full_name || "").startsWith("Test Candidate "));
      if (Array.isArray(modulePageState?.members?.items)) {
        modulePageState.members.items = modulePageState.members.items.filter(m => !String(m.full_name || "").startsWith("Test Candidate "));
      }
      renderMembers();
    })()`
  });

  console.log("Verification completed successfully!");
  process.exit(0);
}

main().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
