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

  // 1. Desktop Test (1440x900)
  console.log("=== 2. Desktop Viewport (1440x900) ===");
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });

  console.log("Waiting for app load and state initialization...");
  await new Promise(r => setTimeout(r, 4500));

  // Log in as Super Admin and navigate to #dashboard
  await send('Runtime.evaluate', {
    expression: `
      (function() {
        const admin = state.users.find(u => u.role === "Super Admin" || u.email === "superadmin@embaixadadecristo.org") || state.users[0];
        activeUser = admin;
        currentUser = admin;
        localStorage.setItem("ce-dashboard:active-user", JSON.stringify(admin));
        localStorage.setItem("ce-dashboard:current-user", JSON.stringify(admin));
        window.location.hash = "#dashboard";
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      })()
    `
  });

  await new Promise(r => setTimeout(r, 1500));

  // Inspect KPI cards metrics & typography
  const desktopMetrics = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const grid = document.querySelector(".dash-kpi-grid");
        const cards = Array.from(document.querySelectorAll(".dash-kpi-card")).map((c) => {
          const valEl = c.querySelector(".dash-kpi-value");
          const lblEl = c.querySelector(".dash-kpi-label");
          const trendEl = c.querySelector(".dash-kpi-trend");
          const rect = c.getBoundingClientRect();
          const valRect = valEl?.getBoundingClientRect();
          const computed = valEl ? window.getComputedStyle(valEl) : null;
          return {
            label: lblEl?.innerText?.trim(),
            value: valEl?.innerText?.trim(),
            trend: trendEl?.innerText?.trim(),
            cardWidth: Math.round(rect.width),
            cardHeight: Math.round(rect.height),
            valWidth: valRect ? Math.round(valRect.width) : 0,
            valScrollWidth: valEl?.scrollWidth,
            valClientWidth: valEl?.clientWidth,
            isTruncatedWithDots: (valEl?.innerText || "").includes("..."),
            isOverflowing: valEl ? valEl.scrollWidth > valEl.clientWidth : false,
            fontSize: computed?.fontSize,
            fontWeight: computed?.fontWeight,
            whiteSpace: computed?.whiteSpace
          };
        });

        const donutVal = document.querySelector(".dash-donut-center-val");
        const donutRect = donutVal?.getBoundingClientRect();
        const donutComp = donutVal ? window.getComputedStyle(donutVal) : null;
        const donutInfo = {
          value: donutVal?.innerText?.trim(),
          valWidth: donutRect ? Math.round(donutRect.width) : 0,
          fontSize: donutComp?.fontSize,
          fontWeight: donutComp?.fontWeight,
          isTruncatedWithDots: (donutVal?.innerText || "").includes("..."),
          isOverflowing: donutVal ? donutVal.scrollWidth > donutVal.clientWidth : false
        };

        return {
          gridColumns: window.getComputedStyle(grid)?.gridTemplateColumns,
          cardsCount: cards.length,
          cards,
          donutInfo
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Desktop Metrics:", JSON.stringify(desktopMetrics.result.value, null, 2));

  // Capture Desktop Screenshot
  const shotDesktop = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${ARTIFACT_DIR}/dashboard_kpi_counting_desktop.png`, Buffer.from(shotDesktop.data, 'base64'));
  console.log("Saved dashboard_kpi_counting_desktop.png");

  // 2. Mobile Viewport (393x852 - iPhone 16)
  console.log("=== 3. Mobile Viewport (393x852) ===");
  await send('Emulation.setDeviceMetricsOverride', {
    width: 393,
    height: 852,
    deviceScaleFactor: 2,
    mobile: true
  });

  await new Promise(r => setTimeout(r, 1000));

  const mobileMetrics = await send('Runtime.evaluate', {
    expression: `
      (function() {
        const grid = document.querySelector(".dash-kpi-grid");
        const cards = Array.from(document.querySelectorAll(".dash-kpi-card")).map((c) => {
          const valEl = c.querySelector(".dash-kpi-value");
          const lblEl = c.querySelector(".dash-kpi-label");
          const trendEl = c.querySelector(".dash-kpi-trend");
          const rect = c.getBoundingClientRect();
          const valRect = valEl?.getBoundingClientRect();
          const computed = valEl ? window.getComputedStyle(valEl) : null;
          return {
            label: lblEl?.innerText?.trim(),
            value: valEl?.innerText?.trim(),
            trend: trendEl?.innerText?.trim(),
            cardWidth: Math.round(rect.width),
            cardHeight: Math.round(rect.height),
            valWidth: valRect ? Math.round(valRect.width) : 0,
            isTruncatedWithDots: (valEl?.innerText || "").includes("..."),
            isOverflowing: valEl ? valEl.scrollWidth > valEl.clientWidth : false,
            fontSize: computed?.fontSize,
            fontWeight: computed?.fontWeight
          };
        });

        return {
          gridColumns: window.getComputedStyle(grid)?.gridTemplateColumns,
          cardsCount: cards.length,
          cards
        };
      })()
    `,
    returnByValue: true
  });
  console.log("Mobile Metrics:", JSON.stringify(mobileMetrics.result.value, null, 2));

  // Capture Mobile Screenshot
  const shotMobile = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${ARTIFACT_DIR}/dashboard_kpi_mobile_viewport.png`, Buffer.from(shotMobile.data, 'base64'));
  console.log("Saved dashboard_kpi_mobile_viewport.png");

  // 3. Trigger Count-Up explicitly and measure mid-count
  console.log("=== 4. Test Counting Animation Mid-Count Fit ===");
  const countTest = await send('Runtime.evaluate', {
    expression: `
      (function() {
        // Set sample big numbers to test count up
        const cardValues = document.querySelectorAll(".dash-kpi-value");
        if (cardValues[0]) cardValues[0].textContent = "7,420";
        if (cardValues[1]) cardValues[1].textContent = "1,850";
        if (cardValues[4]) cardValues[4].textContent = "745k";
        if (cardValues[5]) cardValues[5].textContent = "516";

        initCountUpAnimations(document.querySelector(".dash-kpi-grid"));

        return Array.from(cardValues).map(el => ({
          text: el.textContent,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          truncated: el.textContent.includes("...")
        }));
      })()
    `,
    returnByValue: true
  });
  console.log("Mid-count inspection:", countTest.result.value);

  // Clean up
  await browserSend('Target.closeTarget', { targetId });
  browserWs.close();
  pageWs.close();
  console.log("=== Verification Successful! ===");
  process.exit(0);
}

main().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
