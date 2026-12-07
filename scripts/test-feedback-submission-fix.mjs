import fs from 'node:fs';
import vm from 'node:vm';

console.log('=== VERIFYING FEEDBACK SUBMISSION FIX ===');

// 1. Simulate browser environment
const bridgeSrc = fs.readFileSync('js/feedback-data-bridge.js', 'utf8');

// Mock PostgrestFilterBuilder that strictly implements .then but NOT .catch
function createMockPostgrestBuilder(name) {
  return {
    then(onFulfilled, onRejected) {
      return Promise.resolve({ data: [{ id: 'mock-1' }], error: null }).then(onFulfilled, onRejected);
    }
    // Note: catch is purposefully undefined, exactly like real PostgrestFilterBuilder!
  };
}

const mockSupabase = {
  from(table) {
    return {
      insert(rows) {
        return createMockPostgrestBuilder(table);
      },
      update(patch) {
        return {
          eq(col, val) {
            return createMockPostgrestBuilder(table);
          }
        };
      },
      delete() {
        return {
          eq(col, val) {
            return createMockPostgrestBuilder(table);
          }
        };
      },
      select(cols) {
        return createMockPostgrestBuilder(table);
      }
    };
  }
};

let localStorageStore = {};
let dispatchedEvents = [];
let createdNotifications = [];

const sandbox = {
  window: {},
  console,
  localStorage: {
    getItem(k) { return localStorageStore[k] || null; },
    setItem(k, v) { localStorageStore[k] = String(v); },
    removeItem(k) { delete localStorageStore[k]; }
  },
  CustomEvent: class CustomEvent {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  },
  dispatchEvent(evt) {
    dispatchedEvents.push(evt);
  },
  activeUser: {
    id: 'u-gilberto-baule-001',
    name: 'Irmão Gilberto Baúle',
    role: 'Cell Leader',
    church_id: 'church-maputo-hq',
    church: 'Maputo HQ'
  },
  createNotification(notif) {
    createdNotifications.push(notif);
  },
  supabaseClient: mockSupabase
};
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(bridgeSrc, sandbox);

const CEFeedback = sandbox.window.CEFeedback;
if (!CEFeedback || typeof CEFeedback.createFeedback !== 'function') {
  console.error('FAIL: CEFeedback not loaded properly');
  process.exit(1);
}
console.log('PASS: CEFeedback loaded successfully');

// 2. Submit exact payload from user screenshot
try {
  const result = CEFeedback.createFeedback({
    user_department: 'Ministério de Células',
    feedback_type: 'issue',
    category_module: 'general',
    priority: 'medium',
    title: 'Acesso negado ao clicar no Logo',
    description: 'Notei que ao clicar no logotipo no menu, ao inves de voltar ao ecra principal, diz acesso restrito;',
    phone: ''
  }, sandbox.activeUser);

  if (!result || !result.ticket_number) {
    console.error('FAIL: createFeedback did not return a valid record');
    process.exit(1);
  }
  console.log('PASS: createFeedback executed without throwing! Ticket:', result.ticket_number);

  // 3. Verify user privacy & scoping for author
  const list = CEFeedback.getFeedbackList({}, sandbox.activeUser);
  const found = list.find(i => i.ticket_number === result.ticket_number);
  if (!found) {
    console.error('FAIL: Cell Leader cannot view their own submitted feedback');
    process.exit(1);
  }
  console.log('PASS: Cell Leader can view their submitted feedback');

  // 4. Verify other regular cell leader cannot see it
  const otherUser = {
    id: 'u-other-cell-leader',
    name: 'Irmão Outro',
    role: 'Cell Leader',
    church_id: 'church-maputo-hq'
  };
  const otherList = CEFeedback.getFeedbackList({}, otherUser);
  if (otherList.find(i => i.ticket_number === result.ticket_number)) {
    console.error('FAIL: Privacy leak: other cell leader saw private feedback');
    process.exit(1);
  }
  console.log('PASS: Privacy preserved: other cell leaders cannot see private feedback');

  // 5. Verify Super Admin can view it
  const superAdmin = {
    id: 'u-admin-001',
    name: 'Super Admin',
    role: 'Super Admin'
  };
  const adminList = CEFeedback.getFeedbackList({}, superAdmin);
  if (!adminList.find(i => i.ticket_number === result.ticket_number)) {
    console.error('FAIL: Super Admin cannot view submitted feedback');
    process.exit(1);
  }
  console.log('PASS: Super Admin has full visibility over submitted feedback');

  // 6. Verify notification dispatched to Super Admin
  if (createdNotifications.length === 0) {
    console.error('FAIL: No in-app notification created for Super Admin');
    process.exit(1);
  }
  console.log('PASS: Super Admin notification dispatched successfully:', createdNotifications[0].title);

} catch (err) {
  console.error('FAIL: Exception during feedback submission test:', err);
  process.exit(1);
}

console.log('\n=== ALL FEEDBACK FIX CHECKS PASSED 100%! ===');
