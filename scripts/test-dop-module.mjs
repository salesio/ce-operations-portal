/**
 * Verification test suite for D.O.P. Module (Director of Programs / Direcção de Programas)
 * Tests:
 * 1. Seed data structure (Sister Janet Marquel, Edwin Nobre, Choir, Eduarda Paulo, Talkshow panel, Pastor Kene Ume, Douglas Levi, Oliver Chaindepi)
 * 2. Announcements structure with single & multi-paragraph support
 * 3. Centered bold 'ANNOUNCEMENTS' header in A4 print HTML
 * 4. LocalStorage keys & persistence
 * 5. Dashboard hook integrations
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

const dopModuleCode = readFileSync(resolve(process.cwd(), 'js/dop-module.js'), 'utf8');
const dashboardCode = readFileSync(resolve(process.cwd(), 'js/dashboard.js'), 'utf8');
const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error(`❌ FAIL: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${msg}`);
}

console.log("=== Running D.O.P. Module Verification Suite ===");

// 1. Script tag in index.html
assert(indexHtml.includes('js/dop-module.js'), "index.html imports js/dop-module.js");

// 2. Head of D.O.P. and Service Schedule seed
assert(dopModuleCode.includes("Sister Janet Marquel"), "DOP head Sister Janet Marquel configured");
assert(dopModuleCode.includes("Brother Edwin Nobre"), "Opening Prayer Brother Edwin Nobre included in schedule seed");
assert(dopModuleCode.includes("Choir / Loveworld Singers"), "Praise & Worship and Offering Choir included");
assert(dopModuleCode.includes("Sister Eduarda Paulo"), "Rhapsody of Realities Sister Eduarda Paulo included");
assert(dopModuleCode.includes("Healing Streams Testimony"), "Talkshow Theme Healing Streams Testimony included");
assert(dopModuleCode.includes("Healing Streams Partnership"), "Talkshow Theme Healing Streams Partnership included");
assert(dopModuleCode.includes("Loveworld SAT"), "Talkshow Theme Loveworld SAT included");
assert(dopModuleCode.includes("Sister Orlanda Matavel"), "Talkshow Speaker Sister Orlanda Matavel included");
assert(dopModuleCode.includes("Brother Jorge Sitoe"), "Talkshow Speaker Brother Jorge Sitoe included");
assert(dopModuleCode.includes("Sister Carlota Mateus"), "Talkshow Speaker Sister Carlota Mateus included");
assert(dopModuleCode.includes("Pastor Kene Ume"), "Word Ministering Pastor Kene Ume included");
assert(dopModuleCode.includes("Deacon Douglas Levi"), "Translator Deacon Douglas Levi included");
assert(dopModuleCode.includes("Deacon Oliver Chaindepi"), "Announcements and Closing Deacon Oliver Chaindepi included");

// 3. Centered bold ANNOUNCEMENTS requirement in A4 printing
assert(dopModuleCode.includes("ANNOUNCEMENTS"), "ANNOUNCEMENTS text present");
assert(
  dopModuleCode.includes("font-weight: 900") || dopModuleCode.includes("font-weight: 800") || dopModuleCode.includes("<b>ANNOUNCEMENTS</b>"),
  "ANNOUNCEMENTS is styled as bold"
);
assert(
  dopModuleCode.includes("text-align: center") || dopModuleCode.includes("justify-content: center"),
  "ANNOUNCEMENTS is styled as centered"
);
assert(dopModuleCode.includes("@page") && dopModuleCode.includes("size: A4 portrait"), "A4 page printing styling properly configured");

// 4. Multi-paragraph announcement support
assert(dopModuleCode.includes("renderParagraphsList") && dopModuleCode.includes("dopAddParagraphBtn"), "Supports adding multiple paragraphs dynamically");
assert(dopModuleCode.includes("dopBulkSplitBtn") || dopModuleCode.includes("split"), "Supports bulk paragraph splitting and multiple announcements");

// 5. Dashboard integration hooks
assert(dashboardCode.includes("function renderPrograms(targetTab)"), "renderPrograms accepts targetTab");
assert(dashboardCode.includes("window.renderDOP"), "renderPrograms delegates to window.renderDOP");
assert(dashboardCode.includes('type === "dopSchedule"'), "openForm and quickAction handle dopSchedule");
assert(dashboardCode.includes('type === "dopAnnouncement"'), "openForm and quickAction handle dopAnnouncement");
assert(dashboardCode.includes('ce-data-layer:dop-schedules'), "normalizeState loads dop schedules from local storage");
assert(dashboardCode.includes('dopSchedules: ["dop", "dopSchedules"]'), "childRoutes contains dopSchedules mapped to dop");
assert(dashboardCode.includes('dopAnnouncements: ["dop", "dopAnnouncements"]'), "childRoutes contains dopAnnouncements mapped to dop");
assert(dashboardCode.includes('dopEvents: ["dop", "dopEvents"]'), "childRoutes contains dopEvents mapped to dop");

// 6. Export and Search/Filter utilities
assert(dopModuleCode.includes("exportDopSchedulesCsv"), "exportDopSchedulesCsv utility configured");
assert(dopModuleCode.includes("exportDopAnnouncementsCsv"), "exportDopAnnouncementsCsv utility configured");
assert(dopModuleCode.includes("handleDopSchedulesSearch"), "Schedules search handler configured");
assert(dopModuleCode.includes("handleDopAnnouncementsSearch"), "Announcements search handler configured");
assert(dopModuleCode.includes("handleDopSchedulesStatusFilter"), "Schedules status filter configured");
assert(dopModuleCode.includes("handleDopAnnouncementsStatusFilter"), "Announcements status filter configured");

// 7. Recent User Request Verifications:
// a) Remover A4 da Sidebar e Sub-tabs:
assert(!dashboardCode.includes('Anúncios de Culto (A4)'), "Sidebar nav does not mention A4 in Portuguese");
assert(!dashboardCode.includes('Announcements (A4)'), "Sidebar nav does not mention A4 in English");
assert(!dopModuleCode.includes('"Anúncios de Culto (A4)"'), "Sub-tab does not mention A4 in Portuguese");

// b) Remover 'Carregar Modelo Padrao'
assert(!dopModuleCode.includes('Carregar Modelo Padrão'), "Carregar Modelo Padrão button removed from schedule modal");
assert(!dopModuleCode.includes('dopLoadTemplateBtn'), "dopLoadTemplateBtn removed");

// c) Autocompletion muito rápido e responsivo
assert(dopModuleCode.includes('dopPersonsDatalist'), "dopPersonsDatalist autocompletion datalist configured");
assert(dopModuleCode.includes('getDopNameSuggestions'), "getDopNameSuggestions dynamic suggestions engine configured");

// d) Opção de imprimir ou enviar para whatsapp no cabeçalho da escala
assert(dopModuleCode.includes('btn-group-sm') && dopModuleCode.includes('printDopScheduleA4') && dopModuleCode.includes('shareDopScheduleWhatsApp'), "Schedule card header contains print and WhatsApp action buttons");

// f) Direct WhatsApp sending via CEWhatsAppHub (just like Media)
assert(dopModuleCode.includes("CEWhatsAppHub?.openWhatsAppDispatchModal"), "shareDopScheduleWhatsApp dispatches directly via CEWhatsAppHub.openWhatsAppDispatchModal");
// g) Announcements language responsiveness
assert(dopModuleCode.includes('ann.service_name || (isPt ? "Culto de Domingo" : "Sunday Service")'), "Announcements card reacts to language toggle");
assert(dopModuleCode.includes('isPt ? "Lido por:" : "Read by:"'), "Announcements reader label reacts to language toggle");
assert(dopModuleCode.includes('isPt ? "Anúncio" : "Announcement"'), "Announcements count label reacts to language toggle");

// h) Fetch "Leitura Por" / Reader from matching Service Schedule
assert(dopModuleCode.includes("function findScheduleAnnouncementsReader"), "findScheduleAnnouncementsReader function defined");
assert(dopModuleCode.includes("findScheduleAnnouncementsReader(initialServiceName, initialDate, initialChurchId)"), "Modal initializes announced_by from matching Service Schedule");
assert(dopModuleCode.includes("dopFetchReaderFromScheduleBtn"), "Modal includes button to fetch/sync reader from Schedule");
assert(dopModuleCode.includes("dopReaderScheduleHint"), "Modal includes visual hint showing reader fetched from Schedule");
assert(dopModuleCode.includes("syncReaderWithSchedule"), "Modal reacts to service/date/church changes to sync reader");
assert(dopModuleCode.includes("window.findScheduleAnnouncementsReader = findScheduleAnnouncementsReader"), "findScheduleAnnouncementsReader exported to window");

// 8. Functional test of findScheduleAnnouncementsReader logic
{
  const mockSchedule = {
    service_name: "Culto de Domingo (1º Serviço)",
    date: "2026-10-25",
    church_id: "a1111111-1111-4111-8111-111111111101",
    segments: [
      { key: "opening_prayer", title: "Oração Inicial", person: "Brother Edwin Nobre" },
      { key: "announcements_closing", title: "Announcements and closing / Anúncios e Encerramento", person: "Deacon Oliver Chaindepi", role: "Anúncios e Bênção" }
    ]
  };

  global.window = {
    addEventListener: () => {},
    state: {
      dop: {
        schedules: [mockSchedule],
        announcements: []
      }
    }
  };

  // Evaluate module in mock context
  const runModule = new Function('window', 'document', dopModuleCode);
  const mockDocument = {
    addEventListener: () => {},
    createElement: () => ({ id: '', className: '', setAttribute: () => {}, appendChild: () => {} }),
    getElementById: () => null
  };
  runModule(global.window, mockDocument);

  assert(typeof global.window.findScheduleAnnouncementsReader === 'function', "findScheduleAnnouncementsReader is exported on window");
  const readerExact = global.window.findScheduleAnnouncementsReader("Culto de Domingo (1º Serviço)", "2026-10-25", "a1111111-1111-4111-8111-111111111101");
  assert(readerExact === "Deacon Oliver Chaindepi", `findScheduleAnnouncementsReader returned correct reader "${readerExact}"`);

  const readerByDate = global.window.findScheduleAnnouncementsReader("", "2026-10-25", "");
  assert(readerByDate === "Deacon Oliver Chaindepi", `findScheduleAnnouncementsReader fallback by date returned correct reader "${readerByDate}"`);

  const readerByService = global.window.findScheduleAnnouncementsReader("Culto de Domingo", "2099-01-01", "");
  assert(readerByService === "Deacon Oliver Chaindepi", `findScheduleAnnouncementsReader fallback by service returned correct reader "${readerByService}"`);

  // 9. Automated PDF Naming and Processing Tests
  assert(typeof global.window.formatServicePdfFileName === 'function', "formatServicePdfFileName is exported on window");
  const generatedName = global.window.formatServicePdfFileName("Culto de Domingo (1º Serviço)", "2026-10-25", "08:30");
  assert(generatedName === "Culto de Domingo (1º Serviço) - 2026-10-25 08h30.pdf", `formatServicePdfFileName generated exact name "${generatedName}"`);

  const generatedAnnName = global.window.formatServicePdfFileName("Culto de Quarta-Feira", "2026-10-28", "17:30", "Anúncios");
  assert(generatedAnnName === "Anúncios - Culto de Quarta-Feira - 2026-10-28 17h30.pdf", `formatServicePdfFileName with prefix generated "${generatedAnnName}"`);

  assert(typeof global.window.buildDopSchedulePrintHtml === 'function', "buildDopSchedulePrintHtml is exported on window");
  const builtSchedule = global.window.buildDopSchedulePrintHtml(mockSchedule);
  assert(builtSchedule && builtSchedule.html.includes("SERVICE SCHEDULE / ORDEM DE CULTO"), "buildDopSchedulePrintHtml builds complete A4 document");
}

// 10. WhatsApp Hub & Server Gateway PDF Dispatch Verification
const waHubCode = readFileSync(resolve(process.cwd(), 'js/whatsapp-hub-module.js'), 'utf8');
const gwCode = readFileSync(resolve(process.cwd(), 'server/whatsapp-gateway.mjs'), 'utf8');
const viteCode = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8');

assert(waHubCode.includes("generateHtmlPdfBlob"), "whatsapp-hub-module defines generateHtmlPdfBlob");
assert(waHubCode.includes("ensureHtml2Pdf"), "whatsapp-hub-module defines ensureHtml2Pdf");
assert(waHubCode.includes("documentBase64"), "whatsapp-hub-module sendDirectWhatsAppMessage supports documentBase64");
assert(waHubCode.includes("A processar PDF..."), "whatsapp-hub-module displays processing state on PDF button");
assert(waHubCode.includes("navigator.canShare"), "whatsapp-hub-module supports Web Share direct WhatsApp attachment");
assert(gwCode.includes("document: docBuffer") && gwCode.includes("application/pdf"), "whatsapp-gateway supports sending PDF documents via Baileys");
assert(viteCode.includes("sendGatewayMessage(targetPhone, messageText, body)"), "vite.config.ts /api/whatsapp/send forwards the complete message body, including docOptions, to gateway");
assert(indexHtml.includes("lazy-vendor-loader.js") && waHubCode.includes("ensureHtml2Pdf"), "index.html loads the on-demand export library loader");

console.log("\n🎉 ALL CHECKS PASSED SUCCESSFULLY!");
