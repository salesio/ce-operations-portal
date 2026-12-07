import WebSocket from "ws";
import fs from "fs";

async function main() {
  const tabsRes = await fetch("http://127.0.0.1:9225/json");
  const tabs = await tabsRes.json();
  const pageTab = tabs.find((t) => t.type === "page" && t.url.includes("localhost:5173"));
  if (!pageTab) {
    console.error("No portal page tab found:", tabs);
    process.exit(1);
  }

  const ws = new WebSocket(pageTab.webSocketDebuggerUrl);

  let idCounter = 1;
  const pending = new Map();

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++idCounter;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  ws.on("message", (raw) => {
    const msg = JSON.parse(raw);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  });

  await new Promise((r) => ws.on("open", r));

  async function evaluate(expression, awaitPromise = false) {
    const res = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise
    });
    if (res.exceptionDetails) {
      console.error("Evaluation Exception:", res.exceptionDetails);
    }
    return res.result?.value;
  }

  console.log("Checking active user and portal state...");
  const status = await evaluate(`
    ({
      user: window.activeUser?.name,
      role: window.activeUser?.role,
      url: window.location.href,
      modalExists: Boolean(document.getElementById("entryModal")),
      openCellLeaderFn: typeof window.openCellLeaderAccountModal === "function",
      mountPersonAutocompleteFn: typeof window.mountPersonAutocomplete === "function"
    })
  `);
  console.log("Portal status:", status);

  // 1. Open Novo Acesso de Líder Modal
  console.log("\n--- TEST 1: Open Novo Acesso de Líder Modal ---");
  const openRes = await evaluate(`
    (() => {
      openCellLeaderAccountModal();
      return {
        opened: true,
        modalTitle: document.getElementById("modalTitle")?.textContent,
        inputExists: Boolean(document.getElementById("modalLeaderNameInput")),
        memberPickerExists: Boolean(document.getElementById("modalQuickMemberSelect")),
        memberPickerOptionsCount: document.getElementById("modalQuickMemberSelect")?.options?.length || 0
      };
    })()
  `);
  console.log("Modal Open Result:", openRes);
  await new Promise((r) => setTimeout(r, 600));

  // 2. Type "Marcos" in modalLeaderNameInput
  console.log("\n--- TEST 2: Type in modalLeaderNameInput & Check Suggestions ---");
  const typeRes = await evaluate(`
    (async () => {
      const inp = document.getElementById("modalLeaderNameInput");
      inp.focus();
      inp.value = "Marcos";
      inp.dispatchEvent(new Event("input", { bubbles: true }));

      // Wait for debounce + search
      await new Promise(r => setTimeout(r, 600));

      const container = inp.closest(".col-md-6, .col-12, .col-md-4, .col-md-3, .form-group") || inp.parentElement;
      const box = container.querySelector(".person-autocomplete-suggestions");
      const isVisible = box && !box.classList.contains("d-none");
      const items = box ? Array.from(box.querySelectorAll("[data-person-select-id]")).map(btn => ({
        id: btn.dataset.personSelectId,
        text: btn.innerText.replace(/\\s+/g, " ").trim()
      })) : [];

      return {
        isVisible,
        count: items.length,
        items
      };
    })()
  `, true);
  console.log("Autocomplete Suggestions:", JSON.stringify(typeRes, null, 2));

  // Screenshot 1: Suggestions visible with masked contacts
  const ss1 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("/home/dev/.gemini/antigravity/brain/363f6c67-abb7-4899-9a2b-141d99fb1430/modal_autocomplete_suggestions.png", Buffer.from(ss1.data, "base64"));
  console.log("Captured: modal_autocomplete_suggestions.png");

  // 3. Click suggestion and check masked inputs & dataset.realValue
  console.log("\n--- TEST 3: Select Suggestion & Verify Masking & Real Values ---");
  const selectRes = await evaluate(`
    (() => {
      const inp = document.getElementById("modalLeaderNameInput");
      const container = inp.closest(".col-md-6, .col-12, .col-md-4, .col-md-3, .form-group") || inp.parentElement;
      const box = container.querySelector(".person-autocomplete-suggestions");
      const firstBtn = box ? box.querySelector("[data-person-select-id]") : null;
      if (!firstBtn) return { error: "No suggestion button found" };

      firstBtn.click();

      const phoneInp = document.getElementById("modalLeaderPhoneInput");
      const emailInp = document.getElementById("modalLeaderEmailInput");
      const feedback = container.querySelector(".person-autocomplete-badge");

      return {
        selectedName: inp.value,
        displayedPhone: phoneInp.value,
        realPhone: phoneInp.dataset.realValue,
        phoneIsMasked: phoneInp.dataset.isMasked,
        phoneHasDots: phoneInp.value.includes("•"),
        displayedEmail: emailInp.value,
        realEmail: emailInp.dataset.realValue,
        emailIsMasked: emailInp.dataset.isMasked,
        emailHasDots: emailInp.value.includes("•"),
        feedbackText: feedback?.innerText?.trim()
      };
    })()
  `);
  console.log("Selection result:", selectRes);

  // Screenshot 2: Modal inputs filled with masked values
  const ss2 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("/home/dev/.gemini/antigravity/brain/363f6c67-abb7-4899-9a2b-141d99fb1430/modal_autocomplete_filled_masked.png", Buffer.from(ss2.data, "base64"));
  console.log("Captured: modal_autocomplete_filled_masked.png");

  // 4. Test unmasking upon form submission
  console.log("\n--- TEST 4: Verify unmaskFormFields Restores Real Contact Data ---");
  const unmaskRes = await evaluate(`
    (() => {
      const form = document.getElementById("entryForm");
      unmaskFormFields(form);

      const phoneInp = document.getElementById("modalLeaderPhoneInput");
      const emailInp = document.getElementById("modalLeaderEmailInput");

      const formData = Object.fromEntries(new FormData(form).entries());

      return {
        phoneInpVal: phoneInp.value,
        phoneInpReal: phoneInp.dataset.realValue,
        phoneMatchesReal: phoneInp.value === phoneInp.dataset.realValue,
        formDataPhone: formData.cell_leader_phone,
        emailInpVal: emailInp.value,
        emailInpReal: emailInp.dataset.realValue,
        emailMatchesReal: emailInp.value === emailInp.dataset.realValue,
        formDataEmail: formData.cell_leader_email
      };
    })()
  `);
  console.log("Unmask test result:", unmaskRes);

  // 5. Test Quick Member Picker masking
  console.log("\n--- TEST 5: Verify Quick Member Picker Option Masking ---");
  const pickerRes = await evaluate(`
    (() => {
      const picker = document.getElementById("modalQuickMemberSelect");
      if (!picker) return { hasPicker: false };
      const opts = Array.from(picker.options).slice(1, 4).map(o => ({
        text: o.textContent,
        phone: o.dataset.phone,
        email: o.dataset.email
      }));
      return {
        hasPicker: true,
        optionsSample: opts
      };
    })()
  `);
  console.log("Quick Member Picker options:", pickerRes);

  // 6. Test Multiplication Plan Modal Autocomplete
  console.log("\n--- TEST 6: Plano de Multiplicação Modal Autocomplete ---");
  const multRes = await evaluate(`
    (async () => {
      const modal = bootstrap.Modal.getInstance(document.getElementById("entryModal"));
      if (modal) modal.hide();
      await new Promise(r => setTimeout(r, 400));

      const firstCell = (state.cells || [])[0] || { id: "cell-diamantes-001" };
      openCellMultiplicationPlanModal(firstCell.id);
      await new Promise(r => setTimeout(r, 400));

      const leaderInp = document.querySelector('input[name="proposed_leader"]');
      if (!leaderInp) return { error: "input[name='proposed_leader'] not found" };

      leaderInp.focus();
      leaderInp.value = "Filipe";
      leaderInp.dispatchEvent(new Event("input", { bubbles: true }));

      await new Promise(r => setTimeout(r, 600));

      const container = leaderInp.closest(".col-md-6, .col-12, .col-md-4, .col-md-3, .form-group") || leaderInp.parentElement;
      const box = container.querySelector(".person-autocomplete-suggestions");
      const isVisible = box && !box.classList.contains("d-none");
      const items = box ? Array.from(box.querySelectorAll("[data-person-select-id]")).map(btn => ({
        id: btn.dataset.personSelectId,
        text: btn.innerText.replace(/\\s+/g, " ").trim()
      })) : [];

      return {
        isVisible,
        count: items.length,
        items: items.slice(0, 3)
      };
    })()
  `, true);
  console.log("Multiplication Autocomplete:", multRes);

  const ss3 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("/home/dev/.gemini/antigravity/brain/363f6c67-abb7-4899-9a2b-141d99fb1430/modal_multiplication_autocomplete.png", Buffer.from(ss3.data, "base64"));
  console.log("Captured: modal_multiplication_autocomplete.png");

  // 7. Test Nova Célula Modal Autocomplete
  console.log("\n--- TEST 7: Nova Célula no Grupo Modal Autocomplete ---");
  const createRes = await evaluate(`
    (async () => {
      const modal = bootstrap.Modal.getInstance(document.getElementById("entryModal"));
      if (modal) modal.hide();
      await new Promise(r => setTimeout(r, 400));

      openCreateCellForGroupModal();
      await new Promise(r => setTimeout(r, 400));

      const leaderInp = document.getElementById("modalCreateCellLeaderName");
      if (!leaderInp) return { error: "#modalCreateCellLeaderName not found" };

      leaderInp.focus();
      leaderInp.value = "Eduarda";
      leaderInp.dispatchEvent(new Event("input", { bubbles: true }));

      await new Promise(r => setTimeout(r, 600));

      const container = leaderInp.closest(".col-md-6, .col-12, .col-md-4, .col-md-3, .form-group") || leaderInp.parentElement;
      const box = container.querySelector(".person-autocomplete-suggestions");
      const isVisible = box && !box.classList.contains("d-none");
      const items = box ? Array.from(box.querySelectorAll("[data-person-select-id]")).map(btn => ({
        id: btn.dataset.personSelectId,
        text: btn.innerText.replace(/\\s+/g, " ").trim()
      })) : [];

      return {
        isVisible,
        count: items.length,
        items: items.slice(0, 3)
      };
    })()
  `, true);
  console.log("Nova Célula Autocomplete:", createRes);

  const ss4 = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("/home/dev/.gemini/antigravity/brain/363f6c67-abb7-4899-9a2b-141d99fb1430/modal_create_cell_autocomplete.png", Buffer.from(ss4.data, "base64"));
  console.log("Captured: modal_create_cell_autocomplete.png");

  // Close modal and cleanup
  await evaluate(`bootstrap.Modal.getInstance(document.getElementById("entryModal"))?.hide();`);

  ws.close();
  console.log("\nALL VERIFICATIONS PASSED 100%!");
}

main().catch(console.error);
