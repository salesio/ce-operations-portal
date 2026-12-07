import { spawn } from 'child_process';
import http from 'http';
import WebSocket from 'ws';

async function run() {
  const chrome = spawn('/usr/bin/google-chrome', [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--remote-debugging-port=9222',
    'http://localhost:5173'
  ]);

  await new Promise(r => setTimeout(r, 2000));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://127.0.0.1:9222/json', (r) => {
        let data = '';
        r.on('data', chunk => data += chunk);
        r.on('end', () => res(JSON.parse(data)));
      }).on('error', rej);
    });

    const pageTarget = list.find(t => t.url.includes('5173'));
    if (!pageTarget) {
      console.error("Could not find page target!", list);
      return;
    }

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.on('open', res);
      ws.on('error', rej);
    });

    let id = 1;
    function send(method, params = {}) {
      return new Promise((resolve) => {
        const msgId = id++;
        const handler = (msg) => {
          const parsed = JSON.parse(msg);
          if (parsed.id === msgId) {
            ws.off('message', handler);
            resolve(parsed.result);
          }
        };
        ws.on('message', handler);
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    }

    // Capture console messages
    ws.on('message', (msg) => {
      const parsed = JSON.parse(msg);
      if (parsed.method === 'Runtime.consoleAPICalled') {
        console.log('[BROWSER CONSOLE]', parsed.params.type, parsed.params.args.map(a => a.value || a.description).join(' '));
      }
      if (parsed.method === 'Runtime.exceptionThrown') {
        console.error('[BROWSER EXCEPTION]', parsed.params.exceptionDetails);
      }
    });

    await send('Runtime.enable');
    await send('Page.enable');

    console.log("Connected to browser. Inspecting language switch on page...");

    // 1. Evaluate info on login page
    const evalResult1 = await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('.dash-lang-switch button, [data-lang]'));
        return btns.map(b => {
          const rect = b.getBoundingClientRect();
          const elemAtPoint = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
          const computed = window.getComputedStyle(b);
          return {
            tag: b.tagName,
            lang: b.dataset.lang,
            text: b.textContent,
            classes: b.className,
            parentClass: b.parentElement ? b.parentElement.className : '',
            rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
            elemAtPoint: elemAtPoint ? { tag: elemAtPoint.tagName, class: elemAtPoint.className, text: elemAtPoint.textContent } : null,
            pointerEvents: computed.pointerEvents,
            cursor: computed.cursor,
            zIndex: computed.zIndex,
            display: computed.display,
            visibility: computed.visibility,
            opacity: computed.opacity
          };
        });
      })()`,
      returnByValue: true
    });

    console.log("Language buttons found on Login:", JSON.stringify(evalResult1.value, null, 2));

    // Test clicking EN on login
    console.log("\nAttempting click on EN button...");
    const clickResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const enBtn = document.querySelector('.login-panel .dash-lang-switch button[data-lang="en"]') || document.querySelector('.dash-lang-switch button[data-lang="en"]');
        if (!enBtn) return "EN button not found";
        console.log("EN button found, dispatching click...", enBtn);
        enBtn.click();
        return {
          currentLang: window.lang,
          htmlLang: document.documentElement.lang,
          ptActive: document.querySelector('button[data-lang="pt"]')?.classList.contains('active'),
          enActive: document.querySelector('button[data-lang="en"]')?.classList.contains('active'),
          loginTitle: document.querySelector('.login-title')?.textContent,
          loginSubtitle: document.querySelector('.login-subtitle')?.textContent
        };
      })()`,
      returnByValue: true
    });

    console.log("After clicking EN on Login:", JSON.stringify(clickResult.value, null, 2));

    // Now let's test logged-in state
    console.log("\nNow logging in to inspect dashboard topbar...");
    const loginResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const email = document.getElementById("loginEmail");
        const pass = document.getElementById("loginPassword");
        if (email) email.value = "admin@embaixadadecristo.org";
        if (pass) pass.value = "admin123";
        if (typeof window.enterDashboard === "function") {
          window.enterDashboard();
        }
        return "Logged in triggered";
      })()`,
      returnByValue: true
    });

    await new Promise(r => setTimeout(r, 2000));

    // Inspect topbar in logged-in state
    const evalTopbar = await send('Runtime.evaluate', {
      expression: `(() => {
        const topbar = document.querySelector('.ops-topbar');
        const secondary = document.querySelector('.topbar-row-secondary');
        const btns = Array.from(document.querySelectorAll('.topbar-row-secondary .dash-lang-switch button, .ops-topbar .dash-lang-switch button'));
        return {
          activeUser: window.activeUser ? window.activeUser.name : null,
          activeRoute: window.activeRoute,
          topbarRect: topbar ? topbar.getBoundingClientRect() : null,
          secondaryRect: secondary ? secondary.getBoundingClientRect() : null,
          buttons: btns.map(b => {
            const rect = b.getBoundingClientRect();
            const elemAtPoint = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
            const computed = window.getComputedStyle(b);
            return {
              lang: b.dataset.lang,
              text: b.textContent,
              classes: b.className,
              rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
              elemAtPoint: elemAtPoint ? { tag: elemAtPoint.tagName, class: elemAtPoint.className, id: elemAtPoint.id } : null,
              pointerEvents: computed.pointerEvents,
              cursor: computed.cursor,
              display: computed.display
            };
          })
        };
      })()`,
      returnByValue: true
    });

    console.log("Topbar evaluation:", JSON.stringify(evalTopbar.value, null, 2));

    // Test clicking EN in topbar
    console.log("\nClicking EN in topbar...");
    const topbarClick = await send('Runtime.evaluate', {
      expression: `(() => {
        const enBtn = document.querySelector('.topbar-row-secondary .dash-lang-switch button[data-lang="en"]');
        if (!enBtn) return "Topbar EN button not found";
        enBtn.click();
        return {
          currentLang: window.lang,
          htmlLang: document.documentElement.lang,
          ptActive: document.querySelector('.topbar-row-secondary button[data-lang="pt"]')?.classList.contains('active'),
          enActive: document.querySelector('.topbar-row-secondary button[data-lang="en"]')?.classList.contains('active'),
          pageTitle: document.getElementById('pageTitle')?.textContent,
          activeUserName: document.getElementById('activeUserName')?.textContent,
          refreshTitle: document.getElementById('manualRefreshBtn')?.getAttribute('title'),
          logoutText: document.getElementById('logoutBtnText')?.textContent
        };
      })()`,
      returnByValue: true
    });

    console.log("After clicking EN in topbar:", JSON.stringify(topbarClick.value, null, 2));

    ws.close();
  } catch (err) {
    console.error("Diagnostic error:", err);
  } finally {
    chrome.kill();
  }
}

run();
