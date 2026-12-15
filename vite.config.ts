import { defineConfig, loadEnv } from "vite";
import { resolve } from "path";
import { readFileSync } from "fs";

/**
 * Dual-purpose Vite config:
 * - `vite` / `npm run dev`  → static file server for the dashboard (index.html, css/, js/)
 * - `vite build`            → existing Supabase IIFE bundle into js/supabase-bundle.js
 *
 * Existing `build:supabase` / `dev:supabase` scripts keep working unchanged.
 */
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const embedPublicSupabaseConfig = /^(1|true|yes|on)$/i.test(
    env.VITE_EMBED_PUBLIC_SUPABASE_CONFIG || "false",
  );
  // The tracked IIFE bundle must remain secret-free. Development receives the
  // public URL/anon key at request time; an explicit opt-in is required to bake
  // public Supabase config into an untracked deployment artifact.
  const compiledEnv = command === "build" && !embedPublicSupabaseConfig
    ? {
        ...env,
        VITE_DATA_SOURCE: "mock",
        VITE_ENABLE_SUPABASE: "false",
        VITE_SUPABASE_URL: "",
        VITE_SUPABASE_ANON_KEY: "",
      }
    : env;
  const envDefines = {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(compiledEnv.VITE_SUPABASE_URL || ""),
    "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(compiledEnv.VITE_SUPABASE_ANON_KEY || ""),
    "import.meta.env.VITE_DATA_SOURCE": JSON.stringify(compiledEnv.VITE_DATA_SOURCE || "mock"),
    "import.meta.env.VITE_API_BASE_URL": JSON.stringify(compiledEnv.VITE_API_BASE_URL || ""),
    "import.meta.env.VITE_APP_ENV": JSON.stringify(compiledEnv.VITE_APP_ENV || "development"),
    "import.meta.env.VITE_ENABLE_SUPABASE": JSON.stringify(compiledEnv.VITE_ENABLE_SUPABASE || "false"),
    "import.meta.env.VITE_ENABLE_REAL_AUTH": JSON.stringify(compiledEnv.VITE_ENABLE_REAL_AUTH || "false"),
    "import.meta.env.VITE_ENABLE_STORAGE": JSON.stringify(compiledEnv.VITE_ENABLE_STORAGE || "false"),
    "import.meta.env.VITE_ENABLE_RLS": JSON.stringify(compiledEnv.VITE_ENABLE_RLS || "false"),
    "import.meta.env.VITE_ENABLE_PUBLIC_CELL_REPORT": JSON.stringify(compiledEnv.VITE_ENABLE_PUBLIC_CELL_REPORT || "false"),
  };

  // Local / Docker development: serve the static dashboard.
  // Classic non-module scripts (dashboard.js IIFE stack) — disable HMR client injection
  // that can throw "Cannot use import statement outside a module" in this MPA setup.
  if (command === "serve") {
    const runtimeConfig = JSON.stringify({
      VITE_DATA_SOURCE: env.VITE_DATA_SOURCE || "mock",
      VITE_ENABLE_SUPABASE: env.VITE_ENABLE_SUPABASE || "false",
      VITE_SUPABASE_URL: env.VITE_SUPABASE_URL || "",
      VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY || "",
      VITE_API_BASE_URL: env.VITE_API_BASE_URL || "",
      VITE_APP_ENV: env.VITE_APP_ENV || "development",
      VITE_ENABLE_REAL_AUTH: env.VITE_ENABLE_REAL_AUTH || "false",
      VITE_ENABLE_STORAGE: env.VITE_ENABLE_STORAGE || "false",
      VITE_ENABLE_RLS: env.VITE_ENABLE_RLS || "false",
      VITE_ENABLE_PUBLIC_CELL_REPORT: env.VITE_ENABLE_PUBLIC_CELL_REPORT || "false",
    }).replace(/</g, "\\u003c");
    const runtimeScript = `window.__CE_ENV__=Object.assign(window.__CE_ENV__||{},${runtimeConfig});`;

    return {
      root: ".",
      appType: "mpa",
      server: {
        host: "0.0.0.0",
        port: 5173,
        strictPort: true,
        hmr: false,
        // Caddy proxies /api/* with the public Host header.
        allowedHosts: ["portal.embaixadadecristo.org"],
      },
      preview: {
        host: "0.0.0.0",
        port: 5173,
        strictPort: true,
      },
      // Static classic-script dashboard: strip Vite client to avoid ESM noise in MPA.
      plugins: [
        {
          name: "ce-strip-vite-client",
          transformIndexHtml: {
            order: "post",
            enforce: "post",
            handler(html: string) {
              const cleaned = html.replace(/<script[^>]*@vite\/client[^>]*>\s*<\/script>\s*/gi, "");
              let withDevelopmentEntry = cleaned.replace(
                /<script\b[^>]*\bsrc=["']\/?js\/supabase-bundle\.js[^"']*["'][^>]*><\/script>/i,
                '<script type="module" src="/src/index.ts"></script>',
              );
              // Keep the two pilot bridges behind the module entry so their
              // initial diagnostics cannot momentarily report a false fallback.
              withDevelopmentEntry = withDevelopmentEntry.replace(
                /<script\b[^>]*\bsrc=["'](\/?js\/(?:churches|members)-data-bridge\.js[^"']*)["'][^>]*><\/script>/gi,
                '<script type="module" src="$1"></script>',
              );
              return withDevelopmentEntry.replace(
                "</head>",
                '<script src="/@ce-runtime-env.js"></script></head>',
              );
            },
          },
          configureServer(server) {
            import("./server/cell-report-reminders.mjs")
              .then((m) => m.startCellReminderScheduler?.())
              .catch(() => {});
            server.middlewares.use((req, res, next) => {
              const url = req.url || "";
              // Android live web-bundle updates (Capgo protocol, self-hosted):
              // POST from @capgo/capacitor-updater -> JSON from mobile/live.json,
              // gated by staged rollout (mobile/rollout.json + server/rollout.mjs):
              // devices outside the percent keep the stable bundle.
              // GET /api/mobile/version?d=<deviceId> serves the APK manifest
              // (mobile/version.json vs version-stable.json) with the same gate.
              if (
                url.split("?", 1)[0] === "/api/mobile/live-update" ||
                url.split("?", 1)[0] === "/api/mobile/version"
              ) {
                const isVersionRoute = url.split("?", 1)[0] === "/api/mobile/version";
                const sendJson = (obj: any) => {
                  res.statusCode = 200;
                  res.setHeader("Content-Type", "application/json; charset=utf-8");
                  res.setHeader("Cache-Control", "no-store");
                  res.setHeader("Access-Control-Allow-Origin", "*");
                  res.end(JSON.stringify(obj));
                };
                const readJson = (name: string) => {
                  try {
                    return JSON.parse(readFileSync(resolve(process.cwd(), "mobile", name), "utf8"));
                  } catch {
                    return null;
                  }
                };
                const chunks: Buffer[] = [];
                req.on("data", (chunk: any) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))));
                req.on("end", async () => {
                  try {
                    const rollout = await import("./server/rollout.mjs");
                    const [rawPath, rawQuery = ""] = url.split("?");
                    const params = new URLSearchParams(rawQuery);
                    let body: any = {};
                    try {
                      const text = Buffer.concat(chunks).toString("utf8");
                      body = text ? JSON.parse(text) : {};
                    } catch {
                      body = {};
                    }
                    const rolloutCfg = readJson("rollout.json");
                    if (isVersionRoute) {
                      const deviceId = params.get("d") || body?.device_id || body?.deviceId || "";
                      const payload = rollout.selectApkManifest({
                        target: readJson("version.json"),
                        stable: readJson("version-stable.json"),
                        rollout: rolloutCfg,
                        deviceId,
                        early: params.get("early") === "1" || body?.early === true || body?.early === "1",
                      });
                      if (payload) sendJson(payload);
                      else sendJson({ message: "No version available" });
                      return;
                    }
                    const deviceId = body?.device_id || body?.deviceId || params.get("d") || "";
                    const payload = rollout.selectBundleManifest({
                      target: readJson("live.json"),
                      stable: readJson("live-stable.json"),
                      rollout: rolloutCfg,
                      deviceId,
                    });
                    if (payload && payload.version && payload.url) sendJson(payload);
                    else sendJson({ message: "No new version available" });
                  } catch {
                    sendJson({ message: "No new version available" });
                  }
                });
                return;
              }
              if (url.split("?", 1)[0] === "/@ce-runtime-env.js") {
                res.statusCode = 200;
                res.setHeader("Content-Type", "application/javascript; charset=utf-8");
                res.setHeader("Cache-Control", "no-store");
                res.end(runtimeScript);
                return;
              }

              if (url.startsWith("/api/email")) {
                const subPath = url.split("?", 1)[0].replace(/^\/api\/email/, "");
                const method = req.method || "GET";

                const parseBody = () => new Promise<any>((resolve) => {
                  let data = "";
                  req.on("data", (chunk: any) => { data += chunk; });
                  req.on("end", () => {
                    try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
                  });
                });

                (async () => {
                  try {
                    const emailService = await import("./server/email-service.mjs");
                    res.setHeader("Content-Type", "application/json; charset=utf-8");

                    if ((subPath === "/status" || subPath === "") && method === "GET") {
                      const cfg = emailService.getSmtpConfig();
                      const history = emailService.getDispatchHistory();
                      res.statusCode = 200;
                      res.end(JSON.stringify({
                        ok: true,
                        config: {
                          host: cfg.host,
                          port: cfg.port,
                          secure: cfg.secure,
                          user: cfg.user,
                          fromName: cfg.fromName,
                          fromEmail: cfg.fromEmail,
                          isConfigured: cfg.isConfigured,
                        },
                        history,
                      }));
                      return;
                    }

                    if (subPath === "/verify" && method === "POST") {
                      const result = await emailService.verifySmtpConnection();
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    if (subPath === "/send" && method === "POST") {
                      const body = await parseBody();
                      const result = await emailService.dispatchEmailNotification(body);
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    if (subPath === "/test" && method === "POST") {
                      const body = await parseBody();
                      const result = await emailService.dispatchEmailNotification({
                        type: "test_email",
                        to: body.to,
                        name: body.name || "Administrador",
                      });
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    if (subPath === "/config" && method === "POST") {
                      const body = await parseBody();
                      const updated = emailService.saveSmtpConfig(body);
                      res.statusCode = 200;
                      res.end(JSON.stringify({ ok: true, config: updated }));
                      return;
                    }

                    res.statusCode = 404;
                    res.end(JSON.stringify({ ok: false, error: "Endpoint not found" }));
                  } catch (e: any) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({ ok: false, error: e?.message || "Internal server error" }));
                  }
                })();
                return;
              }

              if (url.startsWith("/api/whatsapp")) {
                const subPath = url.split("?", 1)[0].replace(/^\/api\/whatsapp/, "");
                const method = req.method || "GET";

                const parseBody = () => new Promise<any>((resolve) => {
                  let data = "";
                  req.on("data", (chunk: any) => { data += chunk; });
                  req.on("end", () => {
                    try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
                  });
                });

                (async () => {
                  try {
                    const waGateway = await import("./server/whatsapp-gateway.mjs");
                    res.setHeader("Content-Type", "application/json; charset=utf-8");

                    if ((subPath === "/status" || subPath === "") && method === "GET") {
                      res.statusCode = 200;
                      res.end(JSON.stringify(waGateway.getGatewayStatus()));
                      return;
                    }

                    if (subPath === "/history" && method === "GET") {
                      res.statusCode = 200;
                      res.end(JSON.stringify({
                        ok: true,
                        history: waGateway.getWhatsAppDispatchHistory ? waGateway.getWhatsAppDispatchHistory() : [],
                      }));
                      return;
                    }

                    if (subPath === "/connect" && method === "POST") {
                      const body = await parseBody();
                      const status = await waGateway.startGateway({ forceNew: Boolean(body.forceNew) });
                      res.statusCode = 200;
                      res.end(JSON.stringify(status));
                      return;
                    }

                    if (subPath === "/pairing-code" && method === "POST") {
                      const body = await parseBody();
                      const result = await waGateway.requestGatewayPairingCode(body.phone);
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    if (subPath === "/logout" && method === "POST") {
                      const status = await waGateway.logoutGateway();
                      res.statusCode = 200;
                      res.end(JSON.stringify(status));
                      return;
                    }

                    if (subPath === "/send" && method === "POST") {
                      const body = await parseBody();
                      const targetPhone = body.to || body.phone || "";
                      const messageText = body.message || body.text || "";
                      const result = await waGateway.sendGatewayMessage(targetPhone, messageText, body);
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    res.statusCode = 404;
                    res.end(JSON.stringify({ ok: false, error: "WhatsApp endpoint not found" }));
                  } catch (e: any) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({ ok: false, error: e?.message || "Internal server error" }));
                  }
                })();
                return;
              }

              if (url.startsWith("/api/cell-reminders")) {
                const [rawPath, rawQuery = ""] = url.split("?");
                const subPath = rawPath.replace(/^\/api\/cell-reminders/, "");
                const method = req.method || "GET";
                const params = new URLSearchParams(rawQuery);

                const parseBody = () => new Promise<any>((resolve) => {
                  let data = "";
                  req.on("data", (chunk: any) => { data += chunk; });
                  req.on("end", () => {
                    try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
                  });
                });

                (async () => {
                  try {
                    const reminders = await import("./server/cell-report-reminders.mjs");
                    res.setHeader("Content-Type", "application/json; charset=utf-8");

                    if ((subPath === "/status" || subPath === "") && method === "GET") {
                      const churchId = params.get("church_id") || "";
                      const data = await reminders.evaluateCellReportReminders({ churchId });
                      res.statusCode = 200;
                      res.end(JSON.stringify(data));
                      return;
                    }

                    if (subPath === "/config" && method === "POST") {
                      const body = await parseBody();
                      const result = reminders.updateReminderConfig(body);
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    if (subPath === "/run" && method === "POST") {
                      const body = await parseBody();
                      const result = await reminders.runCellReportReminderCheck({
                        dryRun: Boolean(body.dryRun),
                        churchId: body.churchId || "",
                      });
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    if (subPath === "/send-cell" && method === "POST") {
                      const body = await parseBody();
                      const result = await reminders.sendManualCellReminder({
                        cellId: body.cellId,
                        includeFollowupDirector: body.includeFollowupDirector !== false,
                        dryRun: Boolean(body.dryRun),
                      });
                      res.statusCode = 200;
                      res.end(JSON.stringify(result));
                      return;
                    }

                    res.statusCode = 404;
                    res.end(JSON.stringify({ ok: false, error: "Cell reminder endpoint not found" }));
                  } catch (e: any) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({ ok: false, error: e?.message || "Internal server error" }));
                  }
                })();
                return;
              }

              if (url === "/" || url.startsWith("/index.html") || url === "/index.html?") {
                const end = res.end.bind(res);
                res.end = function (chunk?: unknown, ...rest: unknown[]) {
                  if (typeof chunk === "string" && chunk.includes("@vite/client")) {
                    chunk = chunk.replace(/<script[^>]*@vite\/client[^>]*>\s*<\/script>\s*/gi, "");
                  } else if (Buffer.isBuffer(chunk)) {
                    let text = chunk.toString("utf8");
                    if (text.includes("@vite/client")) {
                      text = text.replace(/<script[^>]*@vite\/client[^>]*>\s*<\/script>\s*/gi, "");
                      chunk = Buffer.from(text, "utf8");
                    }
                  }
                  return end(chunk as never, ...(rest as never[]));
                } as typeof res.end;
              }
              next();
            });
          },
        },
      ],
      define: envDefines,
    };
  }

  // Library build used by npm run build / build:supabase
  return {
    publicDir: false,
    build: {
      lib: {
        entry: resolve(__dirname, "src/index.ts"),
        name: "CESupabase",
        formats: ["iife"],
        fileName: () => "supabase-bundle.js",
      },
      outDir: "js",
      emptyOutDir: false,
      rollupOptions: {
        output: {
          extend: true,
          // Prefer globalThis so CESupabase is available even if `this` is undefined.
          intro: "var global = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this);",
        },
      },
    },
    define: envDefines,
  };
});
