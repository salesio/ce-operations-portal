/**
 * Verification test suite for D.O.P. multi-church isolation & permissions:
 * - Local church D.O.P. user (CE Choupal) only reads & writes CE Choupal data.
 * - Local church D.O.P. user CANNOT view CE Maputo Central schedules or announcements.
 * - Local church D.O.P. user has church filter locked to their assigned church.
 * - Maputo Central D.O.P. user by default falls on her local church data (Maputo Central).
 * - Maputo Central D.O.P. user retains privileges to read other churches' data (can switch filter).
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

const dopModuleCode = readFileSync(resolve(process.cwd(), 'js/dop-module.js'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error(`❌ FAIL: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${msg}`);
}

console.log("=== Running D.O.P. Church Isolation & Permissions Suite ===");

const MAPUTO_CENTRAL_ID = "a1111111-1111-4111-8111-111111111101";
const CHOUPAL_ID = "a1111111-1111-4111-8111-111111111106";
const MATOLA_ID = "a1111111-1111-4111-8111-111111111102";

const mockChurches = [
  { id: MAPUTO_CENTRAL_ID, name: "CE Maputo Central" },
  { id: CHOUPAL_ID, name: "CE Choupal" },
  { id: MATOLA_ID, name: "CE Matola 1" }
];

const mockSchedules = [
  {
    id: "sch-central-1",
    service_name: "Culto de Domingo - Central",
    date: "2026-10-25",
    church_id: MAPUTO_CENTRAL_ID,
    church_name: "CE Maputo Central",
    status: "Publicada"
  },
  {
    id: "sch-choupal-1",
    service_name: "Culto de Domingo - Choupal",
    date: "2026-10-25",
    church_id: CHOUPAL_ID,
    church_name: "CE Choupal",
    status: "Publicada"
  }
];

const mockAnnouncements = [
  {
    id: "ann-central-1",
    service_name: "Culto de Domingo - Central",
    date: "2026-10-25",
    church_id: MAPUTO_CENTRAL_ID,
    church_name: "CE Maputo Central",
    paragraphs: ["Anúncio Central 1"],
    status: "Publicado"
  },
  {
    id: "ann-choupal-1",
    service_name: "Culto de Domingo - Choupal",
    date: "2026-10-25",
    church_id: CHOUPAL_ID,
    church_name: "CE Choupal",
    paragraphs: ["Anúncio Choupal 1"],
    status: "Publicado"
  }
];

// Helper to instantiate DOM & Window
function setupMockEnv(currentUser) {
  let renderedHtml = "";
  const mockDoc = {
    addEventListener: () => {},
    createElement: (tag) => ({
      tagName: tag,
      id: '',
      className: '',
      innerHTML: '',
      value: '',
      setAttribute: () => {},
      appendChild: () => {},
      classList: { add: () => {}, remove: () => {}, toggle: () => {} }
    }),
    getElementById: () => null,
    querySelectorAll: () => []
  };

  const mockWin = {
    currentUser,
    activeUser: currentUser,
    state: {
      currentUser,
      churches: mockChurches,
      dop: {
        schedules: JSON.parse(JSON.stringify(mockSchedules)),
        announcements: JSON.parse(JSON.stringify(mockAnnouncements))
      }
    },
    programsPageState: {},
    setPageContent: (html) => {
      renderedHtml = html;
    },
    addEventListener: () => {},
    location: { hash: '' }
  };

  const runModule = new Function('window', 'document', dopModuleCode);
  runModule(mockWin, mockDoc);

  return {
    window: mockWin,
    getRenderedHtml: () => renderedHtml
  };
}

// ----------------------------------------------------------------------------
// TEST 1: Choupal D.O.P. user isolation
// ----------------------------------------------------------------------------
console.log("\n--- Test 1: Choupal D.O.P. User ---");
const choupalUser = {
  id: "user-dop-choupal",
  name: "Sister Sara (DOP Choupal)",
  role: "D.O.P.",
  church_id: CHOUPAL_ID,
  church_name: "CE Choupal"
};

const envChoupal = setupMockEnv(choupalUser);
const winChoupal = envChoupal.window;

assert(winChoupal.canUserViewOtherDopChurches(choupalUser) === false, "Choupal user cannot view other churches (canUserViewOtherDopChurches === false)");
assert(winChoupal.getEffectiveUserChurchId(choupalUser) === CHOUPAL_ID, "Effective church ID is Choupal ID");
assert(winChoupal.getDefaultDopChurchFilter(choupalUser) === CHOUPAL_ID, "Default church filter is Choupal ID");

// Render schedules
winChoupal.renderDOP("schedules");
let choupalHtml = envChoupal.getRenderedHtml();

assert(!choupalHtml.includes("Culto de Domingo - Central"), "Choupal user does NOT see Maputo Central schedule");
assert(choupalHtml.includes("Culto de Domingo - Choupal"), "Choupal user DOES see Choupal schedule");
assert(choupalHtml.includes("disabled"), "Church select in toolbar is disabled/locked for Choupal user");
assert(winChoupal.programsPageState.schedulesChurch === CHOUPAL_ID, "schedulesChurch is strictly locked to Choupal");

// Try to tamper with church filter to Maputo Central
winChoupal.handleDopSchedulesChurchFilter(MAPUTO_CENTRAL_ID);
assert(winChoupal.programsPageState.schedulesChurch === CHOUPAL_ID, "Tampering with church filter is ignored for local church user");

// Render announcements
winChoupal.renderDOP("announcements");
let choupalAnnHtml = envChoupal.getRenderedHtml();

assert(!choupalAnnHtml.includes("Anúncio Central 1"), "Choupal user does NOT see Maputo Central announcement");
assert(choupalAnnHtml.includes("Anúncio Choupal 1"), "Choupal user DOES see Choupal announcement");

// Try to delete central schedule
const alertMessages = [];
global.alert = (msg) => alertMessages.push(msg);
global.confirm = () => true;

winChoupal.deleteDopSchedule("sch-central-1");
assert(winChoupal.state.dop.schedules.some(s => s.id === "sch-central-1"), "Choupal user cannot delete Maputo Central schedule");
assert(alertMessages.length > 0, "Alert displayed preventing unauthorized deletion");

// ----------------------------------------------------------------------------
// TEST 2: Maputo Central D.O.P. user defaults & multi-church privileges
// ----------------------------------------------------------------------------
console.log("\n--- Test 2: Maputo Central D.O.P. User ---");
const centralUser = {
  id: "user-dop-central",
  name: "Sister Janet Marquel",
  role: "D.O.P.",
  church_id: MAPUTO_CENTRAL_ID,
  church_name: "CE Maputo Central"
};

const envCentral = setupMockEnv(centralUser);
const winCentral = envCentral.window;

assert(winCentral.canUserViewOtherDopChurches(centralUser) === true, "Central user has privileges to view other churches (canUserViewOtherDopChurches === true)");
assert(winCentral.getEffectiveUserChurchId(centralUser) === MAPUTO_CENTRAL_ID, "Effective church ID is Maputo Central ID");
assert(winCentral.getDefaultDopChurchFilter(centralUser) === MAPUTO_CENTRAL_ID, "Default church filter defaults to Maputo Central ID (falls on her local church data by default)");

// Render schedules
winCentral.renderDOP("schedules");
let centralHtml = envCentral.getRenderedHtml();

assert(winCentral.programsPageState.schedulesChurch === MAPUTO_CENTRAL_ID, "By default, Maputo Central user falls on her local church filter");
assert(centralHtml.includes("Culto de Domingo - Central"), "Central user sees Maputo Central schedule by default");
assert(!centralHtml.includes("Culto de Domingo - Choupal"), "By default with Central filter, Choupal schedule is not shown until selected");

// Central user switches filter to 'all' to read all churches' data
winCentral.handleDopSchedulesChurchFilter("all");
let allHtml = envCentral.getRenderedHtml();

assert(allHtml.includes("Culto de Domingo - Central"), "Central user sees Central schedule when filter is 'all'");
assert(allHtml.includes("Culto de Domingo - Choupal"), "Central user sees Choupal schedule when filter is 'all' (can read other churches data)");

// Central user switches filter to Choupal specifically
winCentral.handleDopSchedulesChurchFilter(CHOUPAL_ID);
let choupalFilteredHtml = envCentral.getRenderedHtml();

assert(!choupalFilteredHtml.includes("Culto de Domingo - Central"), "Central schedule filtered out when Choupal is selected");
assert(choupalFilteredHtml.includes("Culto de Domingo - Choupal"), "Choupal schedule visible when Central user selects Choupal");

// Render announcements for Central user
winCentral.renderDOP("announcements");
let centralAnnHtml = envCentral.getRenderedHtml();
assert(winCentral.programsPageState.announcementsChurch === MAPUTO_CENTRAL_ID, "Announcements default to Maputo Central");
assert(centralAnnHtml.includes("Anúncio Central 1"), "Central announcement visible by default");

// Switch announcements to 'all'
winCentral.handleDopAnnouncementsChurchFilter("all");
let allAnnHtml = envCentral.getRenderedHtml();
assert(allAnnHtml.includes("Anúncio Central 1") && allAnnHtml.includes("Anúncio Choupal 1"), "Central user can read announcements from all churches");

console.log("\n🎉 ALL D.O.P. CHURCH ISOLATION TESTS PASSED!");
