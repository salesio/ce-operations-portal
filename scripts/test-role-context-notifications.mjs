import { renderNotificationTemplate, dispatchEmailNotification, SUPPRESSED_EMAIL_RECIPIENTS } from '../server/email-service.mjs';

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
}

async function runTests() {
  console.log("=== Test Suite: Role-Aware Contextualized Notifications & Suppression ===");

  // 1. Verify Email Suppression
  assert(SUPPRESSED_EMAIL_RECIPIENTS.has("eduardapaula.jm@gmail.com"), "Sister Eduarda is in email suppression set");
  assert(SUPPRESSED_EMAIL_RECIPIENTS.has("pastor.kene@embaixadadecristo.org"), "Pastor Kene is in email suppression set");
  assert(!SUPPRESSED_EMAIL_RECIPIENTS.has("salesiomachava@gmail.com"), "Super Admin is NOT suppressed from receiving admin emails");

  const eduardaAttempt = await dispatchEmailNotification({
    to: "eduardapaula.jm@gmail.com",
    name: "Eduarda Paula Manganhela",
    type: "account_associated"
  });
  assert(eduardaAttempt.ok && eduardaAttempt.suppressed, "Email to Sister Eduarda is suppressed (WhatsApp only)");

  const keneAttempt = await dispatchEmailNotification({
    to: "pastor.kene@embaixadadecristo.org",
    name: "Pastor Kene Ume",
    type: "account_associated"
  });
  assert(keneAttempt.ok && keneAttempt.suppressed, "Email to Pastor Kene is suppressed (WhatsApp only)");

  // 2. Verify Role-Tailored Email for Cell Leader
  const leaderEmail = renderNotificationTemplate({
    type: "account_associated",
    userName: "Irmã Maria Santos",
    userEmail: "maria.santos@gmail.com",
    userRole: "Líder de Célula",
    churchName: "E.C. Maputo Central - Sede",
    cellName: "Fruto da Fé",
    cellGroupName: "Pais de Fé",
    supervisorName: "Leopold Nyongbet Kusi",
    password: "TempPassword123!",
    performedBy: "Leopold Nyongbet Kusi"
  });
  assert(leaderEmail.subject.includes("Bem-vindo(a) à Liderança da Célula Fruto da Fé"), "Leader email subject is role-specific");
  assert(leaderEmail.html.includes("Líder da Célula Fruto da Fé"), "Leader email body addresses them as cell leader");
  assert(leaderEmail.html.includes("TempPassword123!"), "Leader email includes password credentials");
  assert(leaderEmail.html.includes("Leopold Nyongbet Kusi"), "Leader email mentions supervisor to contact");
  assert(leaderEmail.html.includes("Como Líder de Célula, tem agora acesso ao Portal do Líder"), "Leader email explains cell leader portal responsibilities");

  // 3. Verify Role-Tailored Email for Cell Assistant
  const assistantEmail = renderNotificationTemplate({
    type: "account_associated",
    userName: "Irmão João Silva",
    userEmail: "joao.silva@gmail.com",
    userRole: "Assistente de Célula",
    churchName: "E.C. Maputo Central - Sede",
    cellName: "Fruto da Fé",
    cellGroupName: "Pais de Fé",
    cellLeaderName: "Irmã Maria Santos",
    supervisorName: "Leopold Nyongbet Kusi",
    password: "AssistantPass456!",
    performedBy: "Leopold Nyongbet Kusi"
  });
  assert(assistantEmail.subject.includes("Nomeação como Assistente da Célula Fruto da Fé"), "Assistant email subject is role-specific");
  assert(assistantEmail.html.includes("Assistente da Célula Fruto da Fé"), "Assistant email body specifies assistant role");
  assert(assistantEmail.html.includes("Irmã Maria Santos"), "Assistant email mentions cell leader to contact");
  assert(assistantEmail.html.includes("AssistantPass456!"), "Assistant email includes password credentials");
  assert(assistantEmail.html.includes("apoiar activamente o seu Líder"), "Assistant email clarifies assistant responsibilities");

  // 4. Verify Administrative Notification Email for Super Admin
  const adminEmail = renderNotificationTemplate({
    type: "admin_event_notification",
    userName: "Salésio Machava",
    userEmail: "salesiomachava@gmail.com",
    churchName: "E.C. Maputo Central - Sede",
    cellName: "Fruto da Fé",
    cellGroupName: "Pais de Fé",
    actionSummary: "Nova Célula Criada no Grupo e Líder Designado",
    performedBy: "Leopold Nyongbet Kusi",
    performedByRole: "Líder de Grupo",
    targetPersonName: "Irmã Maria Santos",
    targetRole: "Líder de Célula",
    targetPhone: "+258 84 123 4567",
    targetEmail: "maria.santos@gmail.com"
  });
  assert(adminEmail.subject.includes("Notificação Admin"), "Admin email subject has admin tag");
  assert(adminEmail.html.includes("Leopold Nyongbet Kusi (Líder de Grupo)"), "Admin email clearly indicates who performed the action");
  assert(adminEmail.html.includes("Irmã Maria Santos (Líder de Célula)"), "Admin email clearly indicates appointed person");
  assert(adminEmail.html.includes("+258 84 123 4567"), "Admin email includes phone of appointed person");
  assert(adminEmail.html.includes("Pais de Fé"), "Admin email includes cell group");
  assert(adminEmail.html.includes("Fruto da Fé"), "Admin email includes cell name");
  assert(!adminEmail.html.includes("A sua conta foi associada"), "Admin email does NOT say super admin's account was associated");

  console.log("\n🎉 ALL TESTS PASSED SUCCESSFULLY!");
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
