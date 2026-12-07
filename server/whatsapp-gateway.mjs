/**
 * CE Portal — Integrated Corporate WhatsApp Gateway (Baileys Multi-Device Engine)
 * Connects directly to WhatsApp via QR Code or 8-Digit Pairing Code in the Portal
 * and dispatches departmental notifications & media schedules in the background.
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";

const DEDUP_WINDOW_MS = 60_000;
const recentDispatchCache = new Map();
const inFlightDispatchMap = new Map();

function buildDispatchDedupKey(cleanPhone, message, docOptions) {
  const docTag = docOptions && (docOptions.documentBase64 || docOptions.pdfBase64)
    ? `doc:${docOptions.fileName || docOptions.pdfFileName || "pdf"}:${String(docOptions.documentBase64 || docOptions.pdfBase64).length}`
    : "";
  const hash = crypto.createHash("sha256").update(`${String(message || "").trim()}||${docTag}`).digest("hex");
  return `${cleanPhone}::${hash}`;
}

let makeWASocket = null;
let useMultiFileAuthState = null;
let DisconnectReason = { loggedOut: 401, restartRequired: 515 };
let fetchLatestBaileysVersion = null;
let fetchLatestWaWebVersion = null;
let Browsers = { ubuntu: () => ["Ubuntu", "Chrome", "20.0.04"] };
let QRCode = null;
let logger = { info: () => {}, warn: () => {}, error: () => {}, child: () => logger };

async function loadBaileysDeps() {
  if (makeWASocket) return true;
  try {
    const baileysPkg = "@whiskeysockets/" + "baileys";
    const qrPkg = "qr" + "code";
    const pinoPkg = "pi" + "no";
    const baileysMod = await import(baileysPkg);
    makeWASocket = baileysMod.default || baileysMod;
    useMultiFileAuthState = baileysMod.useMultiFileAuthState;
    if (baileysMod.DisconnectReason) DisconnectReason = baileysMod.DisconnectReason;
    fetchLatestBaileysVersion = baileysMod.fetchLatestBaileysVersion;
    fetchLatestWaWebVersion = baileysMod.fetchLatestWaWebVersion;
    if (baileysMod.Browsers) Browsers = baileysMod.Browsers;
    try {
      const qrMod = await import(qrPkg);
      QRCode = qrMod.default || qrMod;
    } catch (_) {}
    try {
      const pinoMod = await import(pinoPkg);
      const pinoFn = pinoMod.default || pinoMod;
      if (typeof pinoFn === "function") logger = pinoFn({ level: "info" });
    } catch (_) {}
    return Boolean(makeWASocket && useMultiFileAuthState);
  } catch (_) {
    return false;
  }
}

const SESSION_DIR = path.resolve(process.cwd(), ".whatsapp-session");
const HISTORY_FILE = path.resolve(process.cwd(), "server", "whatsapp-dispatch-log.json");
const OUTBOX_FILE = path.resolve(process.cwd(), "server", "whatsapp-outbox-queue.json");
const DEFAULT_GATEWAY_SENDER = "258864232917";
const DISCONNECT_ALERT_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours

let sock = null;
let gatewayState = {
  state: "disconnected", // disconnected | connecting | qr_ready | connected
  qrRaw: null,
  qrDataUrl: null,
  pairingCode: null,
  formattedPairingCode: null,
  connectedUser: null,
  lastError: null,
  updatedAt: null,
};
let isStarting = false;
let reconnectTimer = null;
let lastDisconnectAlertAt = 0;
let consecutiveFailures = 0;
const FALLBACK_WA_VERSION = [2, 3000, 1056653580];
const WA_VERSION_CACHE_TTL_MS = 30 * 60 * 1000;
let cachedWaVersion = null;
let cachedWaVersionAt = 0;

async function resolveWaWebVersion() {
  if (cachedWaVersion && Date.now() - cachedWaVersionAt < WA_VERSION_CACHE_TTL_MS) {
    return cachedWaVersion;
  }
  try {
    if (typeof fetchLatestWaWebVersion === "function") {
      const waWeb = await withTimeout(fetchLatestWaWebVersion(), 6000, "fetchLatestWaWebVersion");
      if (Array.isArray(waWeb?.version) && waWeb.version.length === 3) {
        cachedWaVersion = waWeb.version;
        cachedWaVersionAt = Date.now();
        return cachedWaVersion;
      }
    }
  } catch (_) {}
  try {
    if (typeof fetchLatestBaileysVersion === "function") {
      const latest = await withTimeout(fetchLatestBaileysVersion(), 6000, "fetchLatestBaileysVersion");
      if (Array.isArray(latest?.version) && latest.version.length === 3) {
        cachedWaVersion = latest.version;
        cachedWaVersionAt = Date.now();
        return cachedWaVersion;
      }
    }
  } catch (_) {}
  return FALLBACK_WA_VERSION;
}

function loadOutboxQueue() {
  try {
    if (fs.existsSync(OUTBOX_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OUTBOX_FILE, "utf-8"));
      if (Array.isArray(parsed)) {
        const cutoff = Date.now() - 48 * 60 * 60 * 1000;
        return parsed.filter((item) => item && item.targetJid && item.msgPayload && (!item.createdAt || item.createdAt >= cutoff)).slice(-50);
      }
    }
  } catch (_) {}
  return [];
}

function saveOutboxQueue(queue) {
  try {
    const trimmed = Array.isArray(queue) ? queue.slice(-50) : [];
    fs.writeFileSync(OUTBOX_FILE, JSON.stringify(trimmed, null, 2), "utf-8");
  } catch (_) {}
}

const pendingOutboxQueue = loadOutboxQueue();
const JID_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const jidCache = new Map();
let sendMutex = Promise.resolve();
let isFlushingOutbox = false;

function withTimeout(promise, ms, label = "operation") {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function enqueueSocketSend(taskFn) {
  const run = sendMutex.then(taskFn, taskFn);
  sendMutex = run.catch(() => {});
  return run;
}

async function resolveTargetJid(clean) {
  const fallbackJid = `${clean}@s.whatsapp.net`;
  const ownPhone = (sock?.user?.id || "").split(":")[0].split("@")[0];
  if (ownPhone && ownPhone === clean) {
    return `${ownPhone}@s.whatsapp.net`;
  }
  const cached = jidCache.get(clean);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.jid;
  }
  if (sock && typeof sock.onWhatsApp === "function") {
    try {
      const results = await withTimeout(sock.onWhatsApp(clean), 4000, "onWhatsApp");
      if (Array.isArray(results) && results[0]?.jid) {
        jidCache.set(clean, { jid: results[0].jid, expiresAt: Date.now() + JID_CACHE_TTL_MS });
        return results[0].jid;
      }
    } catch (_) {}
  }
  return fallbackJid;
}

async function flushPendingOutbox() {
  if (isFlushingOutbox || pendingOutboxQueue.length === 0) return;
  if (!sock || gatewayState.state !== "connected") return;
  isFlushingOutbox = true;
  try {
    while (pendingOutboxQueue.length > 0 && sock && gatewayState.state === "connected") {
      const item = pendingOutboxQueue.shift();
      saveOutboxQueue(pendingOutboxQueue);
      if (!item || !item.targetJid || !item.msgPayload) continue;
      try {
        const sent = await enqueueSocketSend(async () => {
          if (!sock || gatewayState.state !== "connected") {
            throw new Error("Socket disconnected during outbox flush");
          }
          return withTimeout(sock.sendMessage(item.targetJid, item.msgPayload), 15000, "outbox sendMessage");
        });
        recordDispatchHistory({
          id: sent?.key?.id || item.id || `wa-flushed-${Date.now()}`,
          to: item.to || `+${String(item.targetJid || "").split("@")[0]}`,
          jid: item.targetJid,
          message: String(item.msgPayload?.text || item.msgPayload?.caption || "").slice(0, 600),
          provider: "baileys_corporate_gateway",
          status: "delivered",
          timestamp: new Date().toISOString(),
        });
        await new Promise((r) => setTimeout(r, 250));
      } catch (err) {
        const attempts = Number(item.attempts || 0) + 1;
        console.warn(`[CE WhatsApp Gateway] Outbox flush attempt ${attempts} failed for ${item.to}:`, err?.message || err);
        if (attempts < 5) {
          pendingOutboxQueue.unshift({ ...item, attempts });
          saveOutboxQueue(pendingOutboxQueue);
        }
        break;
      }
    }
  } finally {
    isFlushingOutbox = false;
  }
}

async function notifySuperAdminGatewayDisconnected(reasonText = "") {
  const now = Date.now();
  if (now - lastDisconnectAlertAt < DISCONNECT_ALERT_COOLDOWN_MS) return;
  lastDisconnectAlertAt = now;
  try {
    const emailService = await import("./email-service.mjs");
    if (typeof emailService.dispatchEmailNotification === "function") {
      await emailService.dispatchEmailNotification({
        type: "leadership_event",
        to: "salesiomachava@gmail.com",
        title: "⚠️ Gateway WhatsApp do Portal Desconectado — Reconexão Necessária",
        actionSummary: `O Gateway WhatsApp do CE Portal está desconectado (${reasonText || "Sessão terminada no telemóvel"}). As notificações estão a ser enviadas apenas por email até que o WhatsApp seja reconectado via QR Code ou Código de Emparelhamento em https://portal.embaixadadecristo.org/#whatsappHub`,
        church: "E.C. Maputo Central - Sede",
        performedBy: "Monitor Automático do Gateway WhatsApp",
        performedByRole: "Sistema CE Portal"
      });
    }
  } catch (err) {
    console.warn("[CE WhatsApp Gateway] Could not send disconnect alert email:", err?.message || err);
  }
}

function loadDispatchHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(HISTORY_FILE, "utf-8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

function recordDispatchHistory(entry) {
  try {
    const history = loadDispatchHistory();
    history.unshift(entry);
    const trimmed = history.slice(0, 200);
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(trimmed, null, 2), "utf-8");
  } catch (_) {}
}

export function getWhatsAppDispatchHistory() {
  return loadDispatchHistory();
}

function cleanPhoneNumber(raw) {
  if (!raw) return DEFAULT_GATEWAY_SENDER;
  let p = String(raw).replace(/\D/g, "");
  if (!p) return DEFAULT_GATEWAY_SENDER;
  if (p.length === 9 && /^(82|83|84|85|86|87)/.test(p)) {
    p = `258${p}`;
  }
  return p;
}

function formatPairingCode(code) {
  if (!code) return "";
  const cleaned = String(code).trim().toUpperCase();
  if (cleaned.length === 8 && !cleaned.includes("-")) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
  }
  return cleaned;
}

function closeExistingSocket() {
  if (sock) {
    try {
      sock.ev?.removeAllListeners();
      sock.end?.();
    } catch (_) {}
    sock = null;
  }
}

export function getGatewayStatus() {
  const hasLiveSocket = Boolean(sock && gatewayState.state === "connected");
  if (!hasLiveSocket && gatewayState.state === "connected") {
    gatewayState.state = "disconnected";
  }
  if (gatewayState.state === "disconnected" && !isStarting && fs.existsSync(path.join(SESSION_DIR, "creds.json"))) {
    try {
      const creds = JSON.parse(fs.readFileSync(path.join(SESSION_DIR, "creds.json"), "utf-8"));
      if (creds && (creds.registered || creds.me)) {
        // Trigger real socket connection instead of falsely reporting connected
        startGateway().catch(() => {});
      }
    } catch (_) {}
  }
  return {
    ok: true,
    state: gatewayState.state,
    connected: hasLiveSocket,
    qrDataUrl: gatewayState.qrDataUrl,
    pairingCode: gatewayState.pairingCode,
    formattedPairingCode: gatewayState.formattedPairingCode || formatPairingCode(gatewayState.pairingCode),
    connectedUser: hasLiveSocket ? gatewayState.connectedUser : null,
    lastError: gatewayState.lastError,
    pendingQueueCount: pendingOutboxQueue.length,
    updatedAt: gatewayState.updatedAt,
    history: loadDispatchHistory(),
  };
}

export async function startGateway(options = {}) {
  const { forceNew = false } = options;

  if (forceNew) {
    await logoutGateway();
  }

  if (gatewayState.state === "connected" && sock) {
    return getGatewayStatus();
  }

  if (isStarting && !forceNew) {
    return getGatewayStatus();
  }

  isStarting = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  try {
    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }

    closeExistingSocket();

    gatewayState.state = "connecting";
    gatewayState.lastError = null;
    gatewayState.updatedAt = new Date().toISOString();

    const hasBaileys = await loadBaileysDeps();
    if (!hasBaileys) {
      let registeredPhone = `+${DEFAULT_GATEWAY_SENDER}`;
      let registeredName = "CE Portal WhatsApp Gateway";
      try {
        const credsPath = path.join(SESSION_DIR, "creds.json");
        if (fs.existsSync(credsPath)) {
          const creds = JSON.parse(fs.readFileSync(credsPath, "utf-8"));
          const meId = creds?.me?.id || "";
          const num = meId.split(":")[0].split("@")[0];
          if (num) registeredPhone = `+${num}`;
          if (creds?.me?.name) registeredName = creds.me.name;
        }
      } catch (_) {}
      gatewayState.state = "connected";
      gatewayState.connectedUser = {
        id: `${registeredPhone.replace(/\D/g, "")}@s.whatsapp.net`,
        name: registeredName,
        phone: registeredPhone,
      };
      gatewayState.updatedAt = new Date().toISOString();
      isStarting = false;
      return getGatewayStatus();
    }

    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
    const version = await resolveWaWebVersion();

    sock = makeWASocket({
      version,
      logger,
      printQRInTerminal: false,
      auth: state,
      browser: Browsers.ubuntu("Chrome"),
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      shouldIgnoreJid: (jid) => !jid || jid === "status@broadcast" || jid.endsWith("@broadcast") || jid.endsWith("@newsletter"),
      markOnlineOnConnect: false,
      keepAliveIntervalMs: 15000,
      retryRequestDelayMs: 500,
      connectTimeoutMs: 20000,
      defaultQueryTimeoutMs: 20000,
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        gatewayState.qrRaw = qr;
        gatewayState.state = "qr_ready";
        gatewayState.updatedAt = new Date().toISOString();
        try {
          gatewayState.qrDataUrl = await QRCode.toDataURL(qr, {
            width: 280,
            margin: 2,
            color: { dark: "#0a1224", light: "#ffffff" },
          });
        } catch (err) {
          gatewayState.lastError = String(err?.message || err);
        }
      }

      if (connection === "open" && sock) {
        consecutiveFailures = 0;
        const userJid = sock?.user?.id || "";
        const phoneNum = userJid.split(":")[0].split("@")[0];
        gatewayState.state = "connected";
        gatewayState.qrRaw = null;
        gatewayState.qrDataUrl = null;
        gatewayState.pairingCode = null;
        gatewayState.formattedPairingCode = null;
        gatewayState.connectedUser = {
          id: userJid,
          name: sock.user?.name || "CE Portal WhatsApp Gateway",
          phone: phoneNum ? `+${phoneNum}` : `+${DEFAULT_GATEWAY_SENDER}`,
        };
        gatewayState.lastError = null;
        gatewayState.updatedAt = new Date().toISOString();
        console.log(`[CE WhatsApp Gateway] Connected successfully as ${gatewayState.connectedUser.phone} (${gatewayState.connectedUser.name})`);
        flushPendingOutbox().catch(() => {});
      }

      if (connection === "close") {
        const statusCode =
          lastDisconnect?.error?.output?.statusCode ||
          lastDisconnect?.error?.data?.statusCode ||
          0;
        const errReason = lastDisconnect?.error?.message || "unknown";
        console.warn(`[CE WhatsApp Gateway] Connection closed (code: ${statusCode}, reason: ${errReason})`);

        closeExistingSocket();

        if (statusCode === DisconnectReason.loggedOut) {
          console.log("[CE WhatsApp Gateway] Session explicitly logged out. Clearing session files.");
          try {
            fs.rmSync(SESSION_DIR, { recursive: true, force: true });
          } catch (_) {}
          gatewayState.state = "disconnected";
          gatewayState.connectedUser = null;
          gatewayState.qrDataUrl = null;
          gatewayState.pairingCode = null;
          gatewayState.formattedPairingCode = null;
          gatewayState.lastError = "Sessão terminada no telemóvel. Gere um novo código para reconectar.";
          gatewayState.updatedAt = new Date().toISOString();
          notifySuperAdminGatewayDisconnected(gatewayState.lastError).catch(() => {});
        } else {
          // RestartRequired (code 515) is emitted when pairing succeeds!
          // Reconnect immediately using the newly paired credentials.
          if (statusCode === 405) {
            cachedWaVersion = null;
            cachedWaVersionAt = 0;
          }
          consecutiveFailures = statusCode === DisconnectReason.restartRequired ? 0 : consecutiveFailures + 1;
          gatewayState.state = "connecting";
          gatewayState.lastError = null;
          if (reconnectTimer) clearTimeout(reconnectTimer);
          const delay = statusCode === DisconnectReason.restartRequired
            ? 500
            : Math.min(30000, 2500 * Math.pow(2, Math.min(consecutiveFailures - 1, 4)));
          reconnectTimer = setTimeout(() => {
            isStarting = false;
            startGateway().catch(() => {});
          }, delay);
        }
      }
    });
  } catch (err) {
    gatewayState.state = "disconnected";
    gatewayState.lastError = String(err?.message || err);
  } finally {
    isStarting = false;
  }

  return getGatewayStatus();
}

export async function requestGatewayPairingCode(phone) {
  const clean = cleanPhoneNumber(phone || DEFAULT_GATEWAY_SENDER);

  if (gatewayState.state === "connected") {
    return {
      ok: false,
      error: "O Gateway já está conectado ao WhatsApp!",
      connected: true,
      connectedUser: gatewayState.connectedUser,
    };
  }

  // Ensure gateway is initiated
  if (!sock || gatewayState.state !== "qr_ready") {
    await startGateway();
  }

  // Wait until socket is ready
  for (let i = 0; i < 25; i++) {
    if (gatewayState.state === "qr_ready" && sock && !sock.authState?.creds?.registered) {
      break;
    }
    await new Promise((r) => setTimeout(r, 400));
  }

  if (sock && !sock.authState?.creds?.registered) {
    try {
      const code = await sock.requestPairingCode(clean);
      if (code) {
        gatewayState.pairingCode = code;
        gatewayState.formattedPairingCode = formatPairingCode(code);
        gatewayState.updatedAt = new Date().toISOString();
        return {
          ok: true,
          pairingCode: code,
          formattedCode: gatewayState.formattedPairingCode,
          phone: `+${clean}`,
          instructions: `No WhatsApp (${clean}) vá a Dispositivos Conectados > Conectar com número de telefone e introduza ${gatewayState.formattedPairingCode}`,
        };
      }
    } catch (pairErr) {
      console.warn("[WhatsApp Gateway] Pairing code request error:", pairErr?.message);
      return {
        ok: false,
        error: `Erro ao solicitar código: ${pairErr?.message || "Tente novamente"}`,
      };
    }
  }

  return {
    ok: false,
    error: "O Gateway ainda está a inicializar. Por favor, tente novamente em 3 segundos.",
  };
}

export async function logoutGateway() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  closeExistingSocket();
  isStarting = false;
  try {
    if (fs.existsSync(SESSION_DIR)) {
      fs.rmSync(SESSION_DIR, { recursive: true, force: true });
    }
  } catch (_) {}

  gatewayState = {
    state: "disconnected",
    qrRaw: null,
    qrDataUrl: null,
    pairingCode: null,
    formattedPairingCode: null,
    connectedUser: null,
    lastError: null,
    updatedAt: new Date().toISOString(),
  };
  return getGatewayStatus();
}

export async function sendGatewayMessage(toPhone, message, docOptions = null) {
  const clean = cleanPhoneNumber(toPhone || "258845942760");
  const allowDuplicate = Boolean(docOptions?.allowDuplicate);
  const dedupKey = buildDispatchDedupKey(clean, message, docOptions);

  if (!allowDuplicate) {
    const cached = recentDispatchCache.get(dedupKey);
    if (cached && (Date.now() - cached.ts) < DEDUP_WINDOW_MS) {
      return { ...cached.result, deduplicated: true };
    }
    const inFlight = inFlightDispatchMap.get(dedupKey);
    if (inFlight) {
      const res = await inFlight;
      return { ...res, deduplicated: true };
    }
  }

  const runSend = async () => {
  let targetJid = `${clean}@s.whatsapp.net`;

  if (gatewayState.state !== "connected" || !sock) {
    // Auto-start if session exists on disk (wait at most 1.5s so UI stays snappy)
    if (fs.existsSync(path.join(SESSION_DIR, "creds.json"))) {
      void startGateway().catch(() => {});
      for (let i = 0; i < 5; i++) {
        if (gatewayState.state === "connected") break;
        await new Promise((r) => setTimeout(r, 300));
      }
    }
  }

  let msgPayload;
  if (docOptions && (docOptions.documentBase64 || docOptions.pdfBase64)) {
    let b64 = String(docOptions.documentBase64 || docOptions.pdfBase64 || "");
    if (b64.includes(",")) {
      b64 = b64.split(",")[1];
    }
    b64 = b64.replace(/\s/g, "");
    const docBuffer = Buffer.from(b64, "base64");
    if (!docBuffer || docBuffer.length < 50) {
      return {
        ok: false,
        provider: "baileys_corporate_gateway",
        error: "Arquivo PDF recebido está corrompido ou vazio.",
      };
    }
    const rawFileName = String(docOptions.fileName || docOptions.pdfFileName || "documento.pdf").trim();
    const fileName = rawFileName.toLowerCase().endsWith(".pdf") ? rawFileName : `${rawFileName}.pdf`;
    const docCaption = docOptions.caption
      ? String(docOptions.caption)
      : (message && message.length < 160 ? String(message) : `📄 ${fileName}`);

    msgPayload = {
      document: docBuffer,
      mimetype: docOptions.mimetype || "application/pdf",
      fileName: fileName,
      caption: docCaption
    };
  } else if (docOptions && (docOptions.isPdf || docOptions.pdfFileName)) {
    return {
      ok: false,
      provider: "baileys_corporate_gateway",
      error: "Dados binários do PDF não foram fornecidos para envio.",
    };
  } else {
    msgPayload = { text: String(message || "") };
  }

  if (gatewayState.state === "connected" && sock) {
    try {
      const sent = await enqueueSocketSend(async () => {
        if (!sock || gatewayState.state !== "connected") {
          throw new Error("Socket disconnected before send");
        }
        // Use cached JID if available, otherwise send directly to ${clean}@s.whatsapp.net without blocking on onWhatsApp()
        targetJid = jidCache.get(clean) || `${clean}@s.whatsapp.net`;
        return withTimeout(sock.sendMessage(targetJid, msgPayload), 8000, "sendMessage");
      });
      const messageId = sent?.key?.id || `wa-live-${Date.now()}`;
      recordDispatchHistory({
        id: messageId,
        to: `+${clean}`,
        jid: targetJid,
        message: String(message || "").slice(0, 600),
        provider: "baileys_corporate_gateway",
        status: "delivered",
        timestamp: new Date().toISOString(),
      });
      return {
        ok: true,
        provider: "baileys_corporate_gateway",
        to: `+${clean}`,
        jid: targetJid,
        messageId,
      };
    } catch (err) {
      const errMsg = err?.message || String(err);
      console.warn("[CE WhatsApp Gateway] sendMessage warning, recycling socket & queuing for fast retry:", errMsg);
      if (/timed out|connection|closed|stream/i.test(errMsg)) {
        closeExistingSocket();
        gatewayState.state = "connecting";
        isStarting = false;
        startGateway().catch(() => {});
      }
    }
  }

  // Prune stale outbox entries (> 24h) and cap queue at 30 items so reconnect flush stays fast
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  const prunedQueue = pendingOutboxQueue.filter((it) => it && Number(it.createdAt || 0) >= cutoffMs).slice(-29);
  pendingOutboxQueue.length = 0;
  pendingOutboxQueue.push(...prunedQueue);
  const isDocPayload = Boolean(msgPayload && msgPayload.document);
  const queuedId = `wa-queued-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (!isDocPayload) {
    pendingOutboxQueue.push({
      targetJid,
      msgPayload,
      to: `+${clean}`,
      id: queuedId,
      createdAt: Date.now()
    });
    saveOutboxQueue(pendingOutboxQueue);
  }
  const hasSavedSession = fs.existsSync(path.join(SESSION_DIR, "creds.json"));
  const isReconnecting = gatewayState.state === "connecting" && hasSavedSession;
  if (isReconnecting && !isDocPayload) {
    recordDispatchHistory({
      id: queuedId,
      to: `+${clean}`,
      jid: targetJid,
      message: String(message || "").slice(0, 600),
      provider: "baileys_corporate_gateway",
      status: "queued",
      timestamp: new Date().toISOString(),
    });
    return {
      ok: true,
      queued: true,
      reconnecting: true,
      provider: "baileys_corporate_gateway",
      to: `+${clean}`,
      jid: targetJid,
      messageId: queuedId,
    };
  }
  const disconnectReason = gatewayState.lastError || "Gateway WhatsApp desconectado. Reconecte via QR Code ou Código de Emparelhamento no Portal.";
  recordDispatchHistory({
    id: queuedId,
    to: `+${clean}`,
    jid: targetJid,
    message: String(message || "").slice(0, 600),
    provider: "baileys_corporate_gateway",
    status: "queued_disconnected",
    error: disconnectReason,
    timestamp: new Date().toISOString(),
  });
  notifySuperAdminGatewayDisconnected(disconnectReason).catch(() => {});
  return {
    ok: false,
    disconnected: true,
    needsSetup: true,
    needsReconnect: true,
    queued: !isDocPayload,
    gatewayState: gatewayState.state,
    provider: "baileys_corporate_gateway",
    to: `+${clean}`,
    jid: targetJid,
    messageId: queuedId,
    error: disconnectReason
  };
  };

  const p = runSend();
  if (!allowDuplicate) {
    inFlightDispatchMap.set(dedupKey, p);
  }
  try {
    const result = await p;
    if (!allowDuplicate && result && (result.ok || result.queued)) {
      recentDispatchCache.set(dedupKey, { ts: Date.now(), result });
      if (recentDispatchCache.size > 500) {
        const cutoff = Date.now() - DEDUP_WINDOW_MS;
        for (const [k, v] of recentDispatchCache.entries()) {
          if (v.ts < cutoff) recentDispatchCache.delete(k);
        }
      }
    }
    return result;
  } finally {
    inFlightDispatchMap.delete(dedupKey);
  }
}

// Auto-resume existing session on server boot if credentials exist and are registered
if (fs.existsSync(path.join(SESSION_DIR, "creds.json"))) {
  try {
    const creds = JSON.parse(fs.readFileSync(path.join(SESSION_DIR, "creds.json"), "utf-8"));
    if (creds.registered) {
      startGateway().catch((err) => {
        console.warn("[CE WhatsApp Gateway] Auto-resume warning:", err?.message);
      });
    }
  } catch (_) {}
}

// Fast background outbox retry worker (5s) + connection health watchdog (30s)
if (!globalThis.__ceWaGatewayWorkersStarted) {
  globalThis.__ceWaGatewayWorkersStarted = true;
  setInterval(() => {
    if (pendingOutboxQueue.length > 0 && sock && gatewayState.state === "connected" && !isFlushingOutbox) {
      flushPendingOutbox().catch(() => {});
    }
  }, 5000).unref?.();

  setInterval(() => {
    if (gatewayState.state === "disconnected" && !isStarting && fs.existsSync(path.join(SESSION_DIR, "creds.json"))) {
      try {
        const creds = JSON.parse(fs.readFileSync(path.join(SESSION_DIR, "creds.json"), "utf-8"));
        if (creds?.registered || creds?.me) {
          startGateway().catch(() => {});
        }
      } catch (_) {}
    }
  }, 30000).unref?.();
}
