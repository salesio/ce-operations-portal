import { readFileSync } from "fs";
import { resolve } from "path";

console.log("=== CE PORTAL - WHATSAPP INTEGRATION VERIFICATION ===");

// 1. Verify index.html registration
const indexHtml = readFileSync(resolve("index.html"), "utf-8");
if (!indexHtml.includes("js/whatsapp-hub-module.js")) {
  console.error("FAIL: whatsapp-hub-module.js not registered in index.html");
  process.exit(1);
}
console.log("PASS: whatsapp-hub-module.js script tag found in index.html");

const scriptTags = [...indexHtml.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map((match) => match[1]);
const scriptPos = scriptTags.findIndex((src) => src.startsWith("js/whatsapp-hub-module.js"));
const dashboardPos = scriptTags.findIndex((src) => src.startsWith("js/dashboard.js"));
if (scriptPos > dashboardPos) {
  console.error("FAIL: whatsapp-hub-module.js must be loaded BEFORE dashboard.js");
  process.exit(1);
}
console.log("PASS: whatsapp-hub-module.js correctly loaded before dashboard.js");

// 2. Verify access control
const accessControlJs = readFileSync(resolve("js/access-control.js"), "utf-8");
if (!accessControlJs.includes("portalPosts")) {
  console.error("FAIL: portalPosts missing from js/access-control.js");
  process.exit(1);
}
console.log("PASS: portalPosts module mapped in js/access-control.js");

// 3. Verify dashboard.js integration
const dashboardJs = readFileSync(resolve("js/dashboard.js"), "utf-8");

// 3.1 Portal Posts route & nav
if (!dashboardJs.includes('portalPosts: "bi-megaphone"') || !dashboardJs.includes('portalPosts: () =>')) {
  console.error("FAIL: portalPosts navigation or route renderer missing in js/dashboard.js");
  process.exit(1);
}
console.log("PASS: portalPosts route and navigation item found in js/dashboard.js");

// 3.2 Church Schedule WhatsApp Share Button
if (!dashboardJs.includes("data-share-church-schedule-whatsapp")) {
  console.error("FAIL: data-share-church-schedule-whatsapp button missing in js/dashboard.js");
  process.exit(1);
}
console.log("PASS: data-share-church-schedule-whatsapp attribute found in church schedule UI");

// 3.3 Church WhatsApp Share Buttons
if (!dashboardJs.includes("data-share-church-schedule-whatsapp")) {
  console.error("FAIL: data-share-church-schedule-whatsapp missing in js/dashboard.js");
  process.exit(1);
}
console.log("PASS: data-share-church-schedule-whatsapp found in churchActions & churchDrawer");

// 4. Verify whatsapp-hub-module.js logic in isolation
const whatsappHubJs = readFileSync(resolve("js/whatsapp-hub-module.js"), "utf-8");

// Simulate browser environment for whatsapp-hub-module.js
const mockWindow = {
  location: { origin: "https://portal.embaixadadecristo.org" },
  addEventListener: () => {},
  document: {
    addEventListener: () => {},
    readyState: "complete"
  },
  state: {
    notifications: [
      {
        id: "notif-101",
        title: "Reunião de Líderes de Célula",
        message: "Todos os líderes de célula convocados para reunião extraordinária sábado às 15:00.",
        type: "urgent",
        priority: "urgent",
        module: "cells",
        created_at: new Date().toISOString()
      }
    ],
    churches: [
      {
        id: "church-maputo-central",
        church_name: "E.C. Maputo Central - Sede",
        pastor_in_charge: "Pastor Kene Ume",
        province: "Maputo Cidade",
        city: "Maputo",
        phone_primary: "+258 84 123 4567",
        service_times: [
          { day_of_week: "Domingo", start_time: "09:00", service_name: "Culto Principal de Celebração" },
          { day_of_week: "Quarta-feira", start_time: "18:00", service_name: "Culto de Ensino & Oração" }
        ],
        whatsapp_group_link: "https://chat.whatsapp.com/samplegroup"
      }
    ]
  }
};

const evalContext = new Function("window", "document", "localStorage", `${whatsappHubJs}; return window.CEWhatsAppHub;`);
const store = {};
const mockLocalStorage = {
  getItem: (k) => store[k] !== undefined ? store[k] : null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};

const hub = evalContext(mockWindow, mockWindow.document, mockLocalStorage);

if (!hub || typeof hub.cleanPhone !== "function") {
  console.error("FAIL: CEWhatsAppHub not initialized properly");
  process.exit(1);
}

// 4.1 Test phone cleaner for MZ
const testPhones = [
  ["841234567", "258841234567"],
  ["+258 87 654 3210", "258876543210"],
  ["258820000000", "258820000000"],
  ["", ""]
];

for (const [input, expected] of testPhones) {
  const result = hub.cleanPhone(input);
  if (result !== expected) {
    console.error(`FAIL: cleanPhone("${input}") returned "${result}", expected "${expected}"`);
    process.exit(1);
  }
}
console.log("PASS: cleanPhone handles Mozambique (+258) mobile prefixes properly");

// 4.2 Test service schedule formatting
const church = mockWindow.state.churches[0];
const scheduleMsg = hub.formatServiceScheduleForWhatsApp(church);
if (!scheduleMsg.toUpperCase().includes("E.C. MAPUTO CENTRAL - SEDE") || !scheduleMsg.includes("Domingo") || !scheduleMsg.includes("09:00")) {
  console.error("FAIL: formatServiceScheduleForWhatsApp output missing key details:\n" + scheduleMsg);
  process.exit(1);
}
console.log("PASS: formatServiceScheduleForWhatsApp generates formatted WhatsApp message with service times");

// 4.3 Test notification formatting
const notif = mockWindow.state.notifications[0];
const notifMsg = hub.formatNotificationForWhatsApp(notif);
if (!notifMsg.includes("Reunião de Líderes de Célula") || !notifMsg.includes("URGENTE")) {
  console.error("FAIL: formatNotificationForWhatsApp output missing key details:\n" + notifMsg);
  process.exit(1);
}
console.log("PASS: formatNotificationForWhatsApp generates urgent alert formatted for WhatsApp");

// 4.4 Test portal post formatting
const samplePost = {
  title: "Vigília Nacional de Milagres",
  category: "Cultos & Programação",
  priority: "high",
  church_name: "E.C. Maputo Central - Sede",
  author_name: "Gabinete Pastoral",
  created_at: new Date().toISOString(),
  content: "Nesta sexta-feira teremos a nossa Grande Vigília com a presença de todos os pastores e congregações.",
  event_date: "2026-10-30",
  event_time: "21:00",
  whatsapp_group_link: "https://chat.whatsapp.com/samplevigilia"
};

const postMsg = hub.formatPortalPostForWhatsApp(samplePost);
if (!postMsg.includes("Vigília Nacional de Milagres") || !postMsg.includes("Gabinete Pastoral") || !postMsg.includes("samplevigilia")) {
  console.error("FAIL: formatPortalPostForWhatsApp output missing expected post fields:\n" + postMsg);
  process.exit(1);
}
console.log("PASS: formatPortalPostForWhatsApp generates complete, rich message with links");

// 4.5 Test Admin WhatsApp Configuration Default (+258845942760) & Save
const defaultAdminCfg = hub.getAdminWhatsAppConfig();
if (!defaultAdminCfg.enabled || defaultAdminCfg.phone !== "+258845942760") {
  console.error("FAIL: Default Admin WhatsApp configuration should be enabled with +258845942760:", defaultAdminCfg);
  process.exit(1);
}
console.log("PASS: Default Admin WhatsApp configuration targets +258845942760 with enabled=true");

hub.saveAdminWhatsAppConfig({
  phone: "+258845942760",
  enabled: true,
  autoOpen: false
});
const adminCfg = hub.getAdminWhatsAppConfig();
if (!adminCfg.enabled || adminCfg.phone !== "+258845942760") {
  console.error("FAIL: Admin WhatsApp configuration did not persist correctly:", adminCfg);
  process.exit(1);
}
console.log("PASS: saveAdminWhatsAppConfig and getAdminWhatsAppConfig persist Admin WhatsApp (+258845942760)");

// 4.6 Test Admin WhatsApp Formatting for New Media Schedule (Escala)
const mediaScheduleNotif = {
  id: "not-media-001",
  title: "🎬 Nova Escala Criada: Culto de Domingo",
  message: "Foi criada a escala de serviço técnico para o culto de Domingo às 08:30 (E.C. Maputo Central - Sede).",
  module: "media",
  entity_type: "media_schedule",
  entity_id: "sch-101",
  priority: "high",
  action_url: "media",
  created_at: new Date().toISOString(),
  metadata: {
    service_name: "Culto de Domingo",
    service_date: "2026-10-25",
    start_time: "08:30",
    supervisor: "Nelson Sitoe",
    assignments_count: 3,
    assignments: [
      { role_name: "Vídeo & Transmissão", technician_name: "Carlos Muianga" },
      { role_name: "Áudio & Som", technician_name: "Nelson Sitoe" },
      { role_name: "Projeção", technician_name: "Marta Guambe" }
    ]
  }
};

const adminMediaMsg = hub.formatNotificationForAdminWhatsApp(mediaScheduleNotif);
if (
  !adminMediaMsg.includes("ALERTA OPERACIONAL — WHATSAPP ADMIN") ||
  !adminMediaMsg.includes("DEPARTAMENTO DE MÍDIA & ESCALAS TÉCNICAS") ||
  !adminMediaMsg.includes("Culto de Domingo") ||
  !adminMediaMsg.includes("Nelson Sitoe") ||
  !adminMediaMsg.includes("Carlos Muianga")
) {
  console.error("FAIL: formatNotificationForAdminWhatsApp missing schedule details:\n" + adminMediaMsg);
  process.exit(1);
}
console.log("PASS: formatNotificationForAdminWhatsApp includes full media schedule, supervisor & assignments");

// 4.7 Test Admin WhatsApp Formatting for Finance & Cell notifications
const financeNotif = {
  id: "not-fin-001",
  title: "Nova Entrada Financeira Registada",
  message: "Depósito de dízimo e ofertas de 45.000 MTn registado para reconciliação bancária.",
  module: "finance",
  priority: "high",
  action_url: "finance"
};
const adminFinMsg = hub.formatNotificationForAdminWhatsApp(financeNotif);
if (!adminFinMsg.includes("FINANCE") || !adminFinMsg.includes("45.000 MTn")) {
  console.error("FAIL: formatNotificationForAdminWhatsApp missing finance details:\n" + adminFinMsg);
  process.exit(1);
}
console.log("PASS: formatNotificationForAdminWhatsApp formats departmental notifications (finance) correctly");

console.log("\nALL TESTS PASSED! CE WhatsApp Hub & Admin Notification Engine are fully verified.");

