import type {
  Cell,
  CellGroup,
  CellLeader,
  CellReportSubmission,
  Church,
  EntityCollectionName,
  EntityId,
  FinanceDisbursement,
  FinanceRecord,
  FirstTimer,
  PublicGivingSubmission,
  FollowUp,
  FoundationClassGroup,
  FoundationFinalExam,
  FoundationLessonSession,
  FoundationStudent,
  FoundationTeacher,
  FoundationTestSubmission,
  InventoryItem,
  InventoryMaintenanceRecord,
  InventoryMovement,
  MediaAward,
  MediaChannel,
  MediaPerformanceReview,
  MediaRole,
  MediaSchedule,
  MediaService,
  MediaTechnician,
  CounselingAppointment,
  CounselingCase,
  CounselingFeedback,
  CounselingReferral,
  CounselingRequest,
  Counselor,
  BabyDedication,
  Baptism,
  Marriage,
  SacramentAppointment,
  SacramentCertificate,
  SacramentDocument,
  FevoActivity,
  FevoEvangelismRecord,
  FevoFollowUpRecord,
  FevoMissingReport,
  FevoPrayerRecord,
  FevoReport,
  FevoTeam,
  FevoVisitationRecord,
  FevoWeeklyConfig,
  PrisonFollowUp,
  PrisonFoundationStudent,
  PrisonLocation,
  PrisonMaterialsRequest,
  PrisonParticipant,
  PrisonReport,
  PrisonRepresentative,
  PrisonService,
  PrisonWeeklyAgenda,
  MaterialDistribution,
  MaterialFund,
  MaterialReport,
  MaterialRequest,
  MaterialSale,
  MaterialStock,
  MaterialStockMovement,
  MinistryMaterial,
  Program,
  PastorAgendaException,
  PastorAgendaFollowUp,
  PastorAgendaFollowUpEntry,
  PastorAgendaHistoryEntry,
  PastorAgendaItem,
  PastorAgendaNotificationQueueEntry,
  PastorAgendaParticipant,
  ProgramBudget,
  ProgramChecklist,
  ProgramParticipant,
  ProgramRegistration,
  ProgramReport,
  ProgramResource,
  ProgramSession,
  ProgramTeam,
  Member,
  MemberRegistrationCandidate,
  Notification,
  NotificationSetting,
  NotificationTemplate,
  SystemSetting,
  GlobalCategory,
  StatusDefinition,
  LanguageSetting,
  UiPreference,
  Requisition,
  RequisitionTimelineEvent,
  ServiceChecklist,
  StaffAttendance,
  StaffDepartment,
  StaffDocument,
  StaffMember,
  StaffPerformanceReview,
  StaffRole,
  StaffSalary,
  AccessPermission,
  AccessRole,
  AuditLog,
  PermissionTemplate,
  User,
  VenueSpace,
} from "../types/entities";
import type {
  DataProvider,
  DataResult,
  EntityRepository,
  ListOptions,
} from "../types/repository";
import { createMemoryRepository } from "./memoryRepo";

const STORAGE_PREFIX = "ce-data-layer:";

/** Collection → storage key (first_timers uses hyphen per pilot plan). */
function storageKeyFor(key: EntityCollectionName): string {
  if (key === "first_timers") return `${STORAGE_PREFIX}first-timers`;
  if (key === "follow_ups") return `${STORAGE_PREFIX}follow-ups`;
  if (key === "foundation_students") return `${STORAGE_PREFIX}foundation-students`;
  if (key === "foundation_teachers") return `${STORAGE_PREFIX}foundation-teachers`;
  if (key === "foundation_class_groups") return `${STORAGE_PREFIX}foundation-classes`;
  if (key === "cell_groups") return `${STORAGE_PREFIX}cell-groups`;
  if (key === "cells") return `${STORAGE_PREFIX}cells`;
  if (key === "cell_leaders") return `${STORAGE_PREFIX}cell-leaders`;
  if (key === "cell_report_submissions") return `${STORAGE_PREFIX}cell-reports`;
  if (key === "finance_records") return `${STORAGE_PREFIX}finance-records`;
  if (key === "public_giving_submissions") return `${STORAGE_PREFIX}public-giving-submissions`;
  if (key === "finance_disbursements") return `${STORAGE_PREFIX}finance-disbursements`;
  if (key === "requisitions") return `${STORAGE_PREFIX}requisitions`;
  if (key === "requisition_timeline") return `${STORAGE_PREFIX}requisition-timeline`;
  if (key === "inventory_items") return `${STORAGE_PREFIX}inventory-items`;
  if (key === "inventory_movements") return `${STORAGE_PREFIX}inventory-movements`;
  if (key === "inventory_maintenance") return `${STORAGE_PREFIX}inventory-maintenance`;
  if (key === "venue_spaces") return `${STORAGE_PREFIX}venue-spaces`;
  if (key === "service_checklists") return `${STORAGE_PREFIX}service-checklists`;
  if (key === "staff") return `${STORAGE_PREFIX}staff`;
  if (key === "staff_departments") return `${STORAGE_PREFIX}staff-departments`;
  if (key === "staff_roles") return `${STORAGE_PREFIX}staff-roles`;
  if (key === "staff_salaries") return `${STORAGE_PREFIX}staff-salaries`;
  if (key === "staff_performance") return `${STORAGE_PREFIX}staff-performance`;
  if (key === "staff_documents") return `${STORAGE_PREFIX}staff-documents`;
  if (key === "staff_attendance") return `${STORAGE_PREFIX}staff-attendance`;
  if (key === "roles") return `${STORAGE_PREFIX}roles`;
  if (key === "permissions") return `${STORAGE_PREFIX}permissions`;
  if (key === "permission_templates") return `${STORAGE_PREFIX}permission-templates`;
  if (key === "audit_logs") return `${STORAGE_PREFIX}audit-logs`;
  if (key === "media_technicians") return `${STORAGE_PREFIX}media-team`;
  if (key === "media_schedules") return `${STORAGE_PREFIX}media-schedules`;
  if (key === "media_roles") return `${STORAGE_PREFIX}media-roles`;
  if (key === "media_services") return `${STORAGE_PREFIX}media-services`;
  if (key === "media_channels") return `${STORAGE_PREFIX}media-channels`;
  if (key === "media_performance") return `${STORAGE_PREFIX}media-performance`;
  if (key === "media_awards") return `${STORAGE_PREFIX}media-awards`;
  if (key === "counseling_requests") return `${STORAGE_PREFIX}counseling-requests`;
  if (key === "counseling_cases") return `${STORAGE_PREFIX}counseling-cases`;
  if (key === "counseling_appointments") return `${STORAGE_PREFIX}counseling-appointments`;
  if (key === "counselors") return `${STORAGE_PREFIX}counselors`;
  if (key === "counseling_feedback") return `${STORAGE_PREFIX}counseling-feedback`;
  if (key === "counseling_referrals") return `${STORAGE_PREFIX}counseling-referrals`;
  if (key === "baptisms") return `${STORAGE_PREFIX}baptisms`;
  if (key === "marriages") return `${STORAGE_PREFIX}marriages`;
  if (key === "baby_dedications") return `${STORAGE_PREFIX}baby-dedications`;
  if (key === "sacrament_certificates") return `${STORAGE_PREFIX}sacrament-certificates`;
  if (key === "sacrament_documents") return `${STORAGE_PREFIX}sacrament-documents`;
  if (key === "sacrament_appointments") return `${STORAGE_PREFIX}sacrament-appointments`;
  if (key === "fevo_weekly_configs") return `${STORAGE_PREFIX}fevo-weekly-configs`;
  if (key === "fevo_teams") return `${STORAGE_PREFIX}fevo-teams`;
  if (key === "fevo_activities") return `${STORAGE_PREFIX}fevo-activities`;
  if (key === "fevo_reports") return `${STORAGE_PREFIX}fevo-reports`;
  if (key === "fevo_missing_reports") return `${STORAGE_PREFIX}fevo-missing-reports`;
  if (key === "fevo_follow_up_records") return `${STORAGE_PREFIX}fevo-follow-up-records`;
  if (key === "fevo_evangelism_records") return `${STORAGE_PREFIX}fevo-evangelism-records`;
  if (key === "fevo_visitation_records") return `${STORAGE_PREFIX}fevo-visitation-records`;
  if (key === "fevo_prayer_records") return `${STORAGE_PREFIX}fevo-prayer-records`;
  if (key === "prison_locations") return `${STORAGE_PREFIX}prison-locations`;
  if (key === "prison_representatives") return `${STORAGE_PREFIX}prison-representatives`;
  if (key === "prison_services") return `${STORAGE_PREFIX}prison-services`;
  if (key === "prison_participants") return `${STORAGE_PREFIX}prison-participants`;
  if (key === "prison_foundation_students") return `${STORAGE_PREFIX}prison-foundation-students`;
  if (key === "prison_weekly_agendas") return `${STORAGE_PREFIX}prison-weekly-agendas`;
  if (key === "prison_follow_ups") return `${STORAGE_PREFIX}prison-follow-ups`;
  if (key === "prison_reports") return `${STORAGE_PREFIX}prison-reports`;
  if (key === "prison_materials_requests") return `${STORAGE_PREFIX}prison-materials-requests`;
  if (key === "ministry_materials_catalog") return `${STORAGE_PREFIX}ministry-materials-catalog`;
  if (key === "ministry_materials_stock") return `${STORAGE_PREFIX}ministry-materials-stock`;
  if (key === "ministry_materials_stock_movements")
    return `${STORAGE_PREFIX}ministry-materials-stock-movements`;
  if (key === "ministry_materials_sales") return `${STORAGE_PREFIX}ministry-materials-sales`;
  if (key === "ministry_materials_distributions")
    return `${STORAGE_PREFIX}ministry-materials-distributions`;
  if (key === "ministry_materials_requests") return `${STORAGE_PREFIX}ministry-materials-requests`;
  if (key === "ministry_materials_funds") return `${STORAGE_PREFIX}ministry-materials-funds`;
  if (key === "ministry_materials_reports") return `${STORAGE_PREFIX}ministry-materials-reports`;
  if (key === "programs") return `${STORAGE_PREFIX}programs`;
  if (key === "program_sessions") return `${STORAGE_PREFIX}program-sessions`;
  if (key === "program_teams") return `${STORAGE_PREFIX}program-teams`;
  if (key === "program_participants") return `${STORAGE_PREFIX}program-participants`;
  if (key === "program_registrations") return `${STORAGE_PREFIX}program-registrations`;
  if (key === "program_resources") return `${STORAGE_PREFIX}program-resources`;
  if (key === "program_budgets") return `${STORAGE_PREFIX}program-budgets`;
  if (key === "program_checklists") return `${STORAGE_PREFIX}program-checklists`;
  if (key === "program_reports") return `${STORAGE_PREFIX}program-reports`;
  if (key === "pastor_agenda_items") return `${STORAGE_PREFIX}pastor-agenda-items`;
  if (key === "pastor_agenda_participants") return `${STORAGE_PREFIX}pastor-agenda-participants`;
  if (key === "pastor_agenda_exceptions") return `${STORAGE_PREFIX}pastor-agenda-exceptions`;
  if (key === "pastor_agenda_history") return `${STORAGE_PREFIX}pastor-agenda-history`;
  if (key === "pastor_agenda_followups") return `${STORAGE_PREFIX}pastor-agenda-followups`;
  if (key === "pastor_agenda_followup_entries") return `${STORAGE_PREFIX}pastor-agenda-followup-entries`;
  if (key === "pastor_agenda_notification_queue") return `${STORAGE_PREFIX}pastor-agenda-notification-queue`;
  if (key === "notifications") return `${STORAGE_PREFIX}notifications`;
  if (key === "notification_templates") return `${STORAGE_PREFIX}notification-templates`;
  if (key === "system_settings") return `${STORAGE_PREFIX}system-settings`;
  if (key === "global_categories") return `${STORAGE_PREFIX}global-categories`;
  if (key === "status_definitions") return `${STORAGE_PREFIX}status-definitions`;
  if (key === "language_settings") return `${STORAGE_PREFIX}language-settings`;
  if (key === "notification_settings") return `${STORAGE_PREFIX}notification-settings`;
  if (key === "ui_preferences") return `${STORAGE_PREFIX}ui-preferences`;
  return STORAGE_PREFIX + key;
}

type WithId = { id: EntityId };

function loadCollection<T extends WithId>(key: EntityCollectionName): T[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKeyFor(key));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function saveCollection<T extends WithId>(key: EntityCollectionName, rows: T[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(storageKeyFor(key), JSON.stringify(rows));
  } catch (error) {
    console.warn(`[CE Data] Failed to persist ${key} to localStorage`, error);
  }
}

/**
 * localStorage-backed repositories under the `ce-data-layer:` prefix.
 * Intentionally separate from the main dashboard STORAGE_KEY blob so
 * gradual module migration does not corrupt existing UI state.
 */
function createPersistedRepository<T extends WithId>(
  key: EntityCollectionName,
): EntityRepository<T> {
  const seed = loadCollection<T>(key);
  const memory = createMemoryRepository<T>(seed);

  const persist = () => saveCollection(key, memory.__rows);

  return {
    async list(options?: ListOptions) {
      return memory.list(options);
    },
    async getById(id: EntityId) {
      return memory.getById(id);
    },
    async create(input: Partial<T>): Promise<DataResult<T>> {
      const result = await memory.create!(input);
      if (result.ok) persist();
      return result;
    },
    async update(id: EntityId, input: Partial<T>): Promise<DataResult<T>> {
      const result = await memory.update!(id, input);
      if (result.ok) persist();
      return result;
    },
    async remove(id: EntityId): Promise<DataResult<boolean>> {
      const result = await memory.remove!(id);
      if (result.ok) persist();
      return result;
    },
  };
}

export function createLocalStorageProvider(): DataProvider {
  const users = createPersistedRepository<User>("users");
  const churches = createPersistedRepository<Church>("churches");
  const members = createPersistedRepository<Member>("members");
  const memberRegistrationCandidates = createPersistedRepository<MemberRegistrationCandidate>("member_registration_candidates");
  const firstTimers = createPersistedRepository<FirstTimer>("first_timers");
  const followUps = createPersistedRepository<FollowUp>("follow_ups");
  const foundationStudents = createPersistedRepository<FoundationStudent>("foundation_students");
  const foundationTeachers = createPersistedRepository<FoundationTeacher>("foundation_teachers");
  const foundationClassGroups = createPersistedRepository<FoundationClassGroup>(
    "foundation_class_groups",
  );
  const foundationLessonSessions = createPersistedRepository<FoundationLessonSession>(
    "foundation_lesson_sessions",
  );
  const foundationTestSubmissions = createPersistedRepository<FoundationTestSubmission>(
    "foundation_test_submissions",
  );
  const foundationFinalExams = createPersistedRepository<FoundationFinalExam>(
    "foundation_final_exams",
  );
  const financeRecords = createPersistedRepository<FinanceRecord>("finance_records");
  const publicGivingSubmissions = createPersistedRepository<PublicGivingSubmission>(
    "public_giving_submissions",
  );
  const financeDisbursements = createPersistedRepository<FinanceDisbursement>(
    "finance_disbursements",
  );
  const requisitions = createPersistedRepository<Requisition>("requisitions");
  const requisitionTimeline = createPersistedRepository<RequisitionTimelineEvent>(
    "requisition_timeline",
  );
  const notifications = createPersistedRepository<Notification>("notifications");
  const notificationTemplates =
    createPersistedRepository<NotificationTemplate>("notification_templates");
  const systemSettings = createPersistedRepository<SystemSetting>("system_settings");
  const globalCategories = createPersistedRepository<GlobalCategory>("global_categories");
  const statusDefinitions = createPersistedRepository<StatusDefinition>("status_definitions");
  const languageSettings = createPersistedRepository<LanguageSetting>("language_settings");
  const notificationSettings =
    createPersistedRepository<NotificationSetting>("notification_settings");
  const uiPreferences = createPersistedRepository<UiPreference>("ui_preferences");
  const cellGroups = createPersistedRepository<CellGroup>("cell_groups");
  const cells = createPersistedRepository<Cell>("cells");
  const cellLeaders = createPersistedRepository<CellLeader>("cell_leaders");
  const cellReportSubmissions = createPersistedRepository<CellReportSubmission>(
    "cell_report_submissions",
  );
  const mediaTechnicians = createPersistedRepository<MediaTechnician>("media_technicians");
  const mediaSchedules = createPersistedRepository<MediaSchedule>("media_schedules");
  const mediaRoles = createPersistedRepository<MediaRole>("media_roles");
  const mediaServices = createPersistedRepository<MediaService>("media_services");
  const mediaChannels = createPersistedRepository<MediaChannel>("media_channels");
  const mediaPerformance = createPersistedRepository<MediaPerformanceReview>("media_performance");
  const mediaAwards = createPersistedRepository<MediaAward>("media_awards");
  const counselingRequests = createPersistedRepository<CounselingRequest>("counseling_requests");
  const counselingCases = createPersistedRepository<CounselingCase>("counseling_cases");
  const counselingAppointments =
    createPersistedRepository<CounselingAppointment>("counseling_appointments");
  const counselors = createPersistedRepository<Counselor>("counselors");
  const counselingFeedback = createPersistedRepository<CounselingFeedback>("counseling_feedback");
  const counselingReferrals =
    createPersistedRepository<CounselingReferral>("counseling_referrals");
  const baptisms = createPersistedRepository<Baptism>("baptisms");
  const marriages = createPersistedRepository<Marriage>("marriages");
  const babyDedications = createPersistedRepository<BabyDedication>("baby_dedications");
  const sacramentCertificates =
    createPersistedRepository<SacramentCertificate>("sacrament_certificates");
  const sacramentDocuments = createPersistedRepository<SacramentDocument>("sacrament_documents");
  const sacramentAppointments =
    createPersistedRepository<SacramentAppointment>("sacrament_appointments");
  const fevoWeeklyConfigs = createPersistedRepository<FevoWeeklyConfig>("fevo_weekly_configs");
  const fevoTeams = createPersistedRepository<FevoTeam>("fevo_teams");
  const fevoActivities = createPersistedRepository<FevoActivity>("fevo_activities");
  const fevoReports = createPersistedRepository<FevoReport>("fevo_reports");
  const fevoMissingReports = createPersistedRepository<FevoMissingReport>("fevo_missing_reports");
  const fevoFollowUpRecords =
    createPersistedRepository<FevoFollowUpRecord>("fevo_follow_up_records");
  const fevoEvangelismRecords =
    createPersistedRepository<FevoEvangelismRecord>("fevo_evangelism_records");
  const fevoVisitationRecords =
    createPersistedRepository<FevoVisitationRecord>("fevo_visitation_records");
  const fevoPrayerRecords = createPersistedRepository<FevoPrayerRecord>("fevo_prayer_records");
  const prisonLocations = createPersistedRepository<PrisonLocation>("prison_locations");
  const prisonRepresentatives =
    createPersistedRepository<PrisonRepresentative>("prison_representatives");
  const prisonServices = createPersistedRepository<PrisonService>("prison_services");
  const prisonParticipants = createPersistedRepository<PrisonParticipant>("prison_participants");
  const prisonFoundationStudents =
    createPersistedRepository<PrisonFoundationStudent>("prison_foundation_students");
  const prisonWeeklyAgendas =
    createPersistedRepository<PrisonWeeklyAgenda>("prison_weekly_agendas");
  const prisonFollowUps = createPersistedRepository<PrisonFollowUp>("prison_follow_ups");
  const prisonReports = createPersistedRepository<PrisonReport>("prison_reports");
  const prisonMaterialsRequests =
    createPersistedRepository<PrisonMaterialsRequest>("prison_materials_requests");
  const ministryMaterialsCatalog =
    createPersistedRepository<MinistryMaterial>("ministry_materials_catalog");
  const ministryMaterialsStock =
    createPersistedRepository<MaterialStock>("ministry_materials_stock");
  const ministryMaterialsStockMovements =
    createPersistedRepository<MaterialStockMovement>("ministry_materials_stock_movements");
  const ministryMaterialsSales =
    createPersistedRepository<MaterialSale>("ministry_materials_sales");
  const ministryMaterialsDistributions =
    createPersistedRepository<MaterialDistribution>("ministry_materials_distributions");
  const ministryMaterialsRequests =
    createPersistedRepository<MaterialRequest>("ministry_materials_requests");
  const ministryMaterialsFunds =
    createPersistedRepository<MaterialFund>("ministry_materials_funds");
  const ministryMaterialsReports =
    createPersistedRepository<MaterialReport>("ministry_materials_reports");
  const programs = createPersistedRepository<Program>("programs");
  const pastorAgendaItems = createPersistedRepository<PastorAgendaItem>("pastor_agenda_items");
  const pastorAgendaParticipants =
    createPersistedRepository<PastorAgendaParticipant>("pastor_agenda_participants");
  const pastorAgendaExceptions =
    createPersistedRepository<PastorAgendaException>("pastor_agenda_exceptions");
  const pastorAgendaHistory =
    createPersistedRepository<PastorAgendaHistoryEntry>("pastor_agenda_history");
  const pastorAgendaFollowUps =
    createPersistedRepository<PastorAgendaFollowUp>("pastor_agenda_followups");
  const pastorAgendaFollowUpEntries =
    createPersistedRepository<PastorAgendaFollowUpEntry>("pastor_agenda_followup_entries");
  const pastorAgendaNotificationQueue =
    createPersistedRepository<PastorAgendaNotificationQueueEntry>("pastor_agenda_notification_queue");
  const programSessions = createPersistedRepository<ProgramSession>("program_sessions");
  const programTeams = createPersistedRepository<ProgramTeam>("program_teams");
  const programParticipants =
    createPersistedRepository<ProgramParticipant>("program_participants");
  const programRegistrations =
    createPersistedRepository<ProgramRegistration>("program_registrations");
  const programResources = createPersistedRepository<ProgramResource>("program_resources");
  const programBudgets = createPersistedRepository<ProgramBudget>("program_budgets");
  const programChecklists = createPersistedRepository<ProgramChecklist>("program_checklists");
  const programReports = createPersistedRepository<ProgramReport>("program_reports");
  const inventoryItems = createPersistedRepository<InventoryItem>("inventory_items");
  const inventoryMovements = createPersistedRepository<InventoryMovement>("inventory_movements");
  const inventoryMaintenance =
    createPersistedRepository<InventoryMaintenanceRecord>("inventory_maintenance");
  const venueSpaces = createPersistedRepository<VenueSpace>("venue_spaces");
  const serviceChecklists = createPersistedRepository<ServiceChecklist>("service_checklists");
  const staff = createPersistedRepository<StaffMember>("staff");
  const staffDepartments = createPersistedRepository<StaffDepartment>("staff_departments");
  const staffRoles = createPersistedRepository<StaffRole>("staff_roles");
  const staffSalaries = createPersistedRepository<StaffSalary>("staff_salaries");
  const staffPerformance = createPersistedRepository<StaffPerformanceReview>("staff_performance");
  const staffDocuments = createPersistedRepository<StaffDocument>("staff_documents");
  const staffAttendance = createPersistedRepository<StaffAttendance>("staff_attendance");
  const roles = createPersistedRepository<AccessRole>("roles");
  const permissions = createPersistedRepository<AccessPermission>("permissions");
  const permissionTemplates = createPersistedRepository<PermissionTemplate>("permission_templates");
  const auditLogs = createPersistedRepository<AuditLog>("audit_logs");

  const map: Record<EntityCollectionName, EntityRepository<unknown>> = {
    users: users as EntityRepository<unknown>,
    churches: churches as EntityRepository<unknown>,
    members: members as EntityRepository<unknown>,
    member_registration_candidates: memberRegistrationCandidates as EntityRepository<unknown>,
    first_timers: firstTimers as EntityRepository<unknown>,
    follow_ups: followUps as EntityRepository<unknown>,
    foundation_students: foundationStudents as EntityRepository<unknown>,
    foundation_teachers: foundationTeachers as EntityRepository<unknown>,
    foundation_class_groups: foundationClassGroups as EntityRepository<unknown>,
    foundation_lesson_sessions: foundationLessonSessions as EntityRepository<unknown>,
    foundation_test_submissions: foundationTestSubmissions as EntityRepository<unknown>,
    foundation_final_exams: foundationFinalExams as EntityRepository<unknown>,
    finance_records: financeRecords as EntityRepository<unknown>,
    public_giving_submissions: publicGivingSubmissions as EntityRepository<unknown>,
    finance_disbursements: financeDisbursements as EntityRepository<unknown>,
    requisitions: requisitions as EntityRepository<unknown>,
    requisition_timeline: requisitionTimeline as EntityRepository<unknown>,
    notifications: notifications as EntityRepository<unknown>,
    notification_templates: notificationTemplates as EntityRepository<unknown>,
    system_settings: systemSettings as EntityRepository<unknown>,
    global_categories: globalCategories as EntityRepository<unknown>,
    status_definitions: statusDefinitions as EntityRepository<unknown>,
    language_settings: languageSettings as EntityRepository<unknown>,
    notification_settings: notificationSettings as EntityRepository<unknown>,
    ui_preferences: uiPreferences as EntityRepository<unknown>,
    cell_groups: cellGroups as EntityRepository<unknown>,
    cells: cells as EntityRepository<unknown>,
    cell_leaders: cellLeaders as EntityRepository<unknown>,
    cell_report_submissions: cellReportSubmissions as EntityRepository<unknown>,
    media_technicians: mediaTechnicians as EntityRepository<unknown>,
    media_schedules: mediaSchedules as EntityRepository<unknown>,
    media_roles: mediaRoles as EntityRepository<unknown>,
    media_services: mediaServices as EntityRepository<unknown>,
    media_channels: mediaChannels as EntityRepository<unknown>,
    media_performance: mediaPerformance as EntityRepository<unknown>,
    media_awards: mediaAwards as EntityRepository<unknown>,
    counseling_requests: counselingRequests as EntityRepository<unknown>,
    counseling_cases: counselingCases as EntityRepository<unknown>,
    counseling_appointments: counselingAppointments as EntityRepository<unknown>,
    counselors: counselors as EntityRepository<unknown>,
    counseling_feedback: counselingFeedback as EntityRepository<unknown>,
    counseling_referrals: counselingReferrals as EntityRepository<unknown>,
    baptisms: baptisms as EntityRepository<unknown>,
    marriages: marriages as EntityRepository<unknown>,
    baby_dedications: babyDedications as EntityRepository<unknown>,
    sacrament_certificates: sacramentCertificates as EntityRepository<unknown>,
    sacrament_documents: sacramentDocuments as EntityRepository<unknown>,
    sacrament_appointments: sacramentAppointments as EntityRepository<unknown>,
    fevo_weekly_configs: fevoWeeklyConfigs as EntityRepository<unknown>,
    fevo_teams: fevoTeams as EntityRepository<unknown>,
    fevo_activities: fevoActivities as EntityRepository<unknown>,
    fevo_reports: fevoReports as EntityRepository<unknown>,
    fevo_missing_reports: fevoMissingReports as EntityRepository<unknown>,
    fevo_follow_up_records: fevoFollowUpRecords as EntityRepository<unknown>,
    fevo_evangelism_records: fevoEvangelismRecords as EntityRepository<unknown>,
    fevo_visitation_records: fevoVisitationRecords as EntityRepository<unknown>,
    fevo_prayer_records: fevoPrayerRecords as EntityRepository<unknown>,
    prison_locations: prisonLocations as EntityRepository<unknown>,
    prison_representatives: prisonRepresentatives as EntityRepository<unknown>,
    prison_services: prisonServices as EntityRepository<unknown>,
    prison_participants: prisonParticipants as EntityRepository<unknown>,
    prison_foundation_students: prisonFoundationStudents as EntityRepository<unknown>,
    prison_weekly_agendas: prisonWeeklyAgendas as EntityRepository<unknown>,
    prison_follow_ups: prisonFollowUps as EntityRepository<unknown>,
    prison_reports: prisonReports as EntityRepository<unknown>,
    prison_materials_requests: prisonMaterialsRequests as EntityRepository<unknown>,
    ministry_materials_catalog: ministryMaterialsCatalog as EntityRepository<unknown>,
    ministry_materials_stock: ministryMaterialsStock as EntityRepository<unknown>,
    ministry_materials_stock_movements: ministryMaterialsStockMovements as EntityRepository<unknown>,
    ministry_materials_sales: ministryMaterialsSales as EntityRepository<unknown>,
    ministry_materials_distributions: ministryMaterialsDistributions as EntityRepository<unknown>,
    ministry_materials_requests: ministryMaterialsRequests as EntityRepository<unknown>,
    ministry_materials_funds: ministryMaterialsFunds as EntityRepository<unknown>,
    ministry_materials_reports: ministryMaterialsReports as EntityRepository<unknown>,
    programs: programs as EntityRepository<unknown>,
    program_sessions: programSessions as EntityRepository<unknown>,
    program_teams: programTeams as EntityRepository<unknown>,
    program_participants: programParticipants as EntityRepository<unknown>,
    program_registrations: programRegistrations as EntityRepository<unknown>,
    program_resources: programResources as EntityRepository<unknown>,
    program_budgets: programBudgets as EntityRepository<unknown>,
    program_checklists: programChecklists as EntityRepository<unknown>,
    program_reports: programReports as EntityRepository<unknown>,
    pastor_agenda_items: pastorAgendaItems as EntityRepository<unknown>,
    pastor_agenda_participants: pastorAgendaParticipants as EntityRepository<unknown>,
    pastor_agenda_exceptions: pastorAgendaExceptions as EntityRepository<unknown>,
    pastor_agenda_history: pastorAgendaHistory as EntityRepository<unknown>,
    pastor_agenda_followups: pastorAgendaFollowUps as EntityRepository<unknown>,
    pastor_agenda_followup_entries: pastorAgendaFollowUpEntries as EntityRepository<unknown>,
    pastor_agenda_notification_queue: pastorAgendaNotificationQueue as EntityRepository<unknown>,
    inventory_items: inventoryItems as EntityRepository<unknown>,
    inventory_movements: inventoryMovements as EntityRepository<unknown>,
    inventory_maintenance: inventoryMaintenance as EntityRepository<unknown>,
    venue_spaces: venueSpaces as EntityRepository<unknown>,
    service_checklists: serviceChecklists as EntityRepository<unknown>,
    staff: staff as EntityRepository<unknown>,
    staff_departments: staffDepartments as EntityRepository<unknown>,
    staff_roles: staffRoles as EntityRepository<unknown>,
    staff_salaries: staffSalaries as EntityRepository<unknown>,
    staff_performance: staffPerformance as EntityRepository<unknown>,
    staff_documents: staffDocuments as EntityRepository<unknown>,
    staff_attendance: staffAttendance as EntityRepository<unknown>,
    roles: roles as EntityRepository<unknown>,
    permissions: permissions as EntityRepository<unknown>,
    permission_templates: permissionTemplates as EntityRepository<unknown>,
    audit_logs: auditLogs as EntityRepository<unknown>,
  };

  return {
    name: "local",
    description:
      "localStorage provider (ce-data-layer:* keys). Separate from dashboard.js UI state.",
    isReady: () => typeof localStorage !== "undefined",
    users,
    churches,
    members,
    memberRegistrationCandidates,
    firstTimers,
    followUps,
    foundationStudents,
    foundationTeachers,
    foundationClassGroups,
    foundationLessonSessions,
    foundationTestSubmissions,
    foundationFinalExams,
    financeRecords,
    publicGivingSubmissions,
    financeDisbursements,
    requisitions,
    requisitionTimeline,
    notifications,
    notificationTemplates,
    systemSettings,
    globalCategories,
    statusDefinitions,
    languageSettings,
    notificationSettings,
    uiPreferences,
    cellGroups,
    cells,
    cellLeaders,
    cellReportSubmissions,
    mediaTechnicians,
    mediaSchedules,
    mediaRoles,
    mediaServices,
    mediaChannels,
    mediaPerformance,
    mediaAwards,
    counselingRequests,
    counselingCases,
    counselingAppointments,
    counselors,
    counselingFeedback,
    counselingReferrals,
    baptisms,
    marriages,
    babyDedications,
    sacramentCertificates,
    sacramentDocuments,
    sacramentAppointments,
    fevoWeeklyConfigs,
    fevoTeams,
    fevoActivities,
    fevoReports,
    fevoMissingReports,
    fevoFollowUpRecords,
    fevoEvangelismRecords,
    fevoVisitationRecords,
    fevoPrayerRecords,
    prisonLocations,
    prisonRepresentatives,
    prisonServices,
    prisonParticipants,
    prisonFoundationStudents,
    prisonWeeklyAgendas,
    prisonFollowUps,
    prisonReports,
    prisonMaterialsRequests,
    ministryMaterialsCatalog,
    ministryMaterialsStock,
    ministryMaterialsStockMovements,
    ministryMaterialsSales,
    ministryMaterialsDistributions,
    ministryMaterialsRequests,
    ministryMaterialsFunds,
    ministryMaterialsReports,
    programs,
    programSessions,
    programTeams,
    programParticipants,
    programRegistrations,
    programResources,
    programBudgets,
    programChecklists,
    programReports,
    pastorAgendaItems,
    pastorAgendaParticipants,
    pastorAgendaExceptions,
    pastorAgendaHistory,
    pastorAgendaFollowUps,
    pastorAgendaFollowUpEntries,
    pastorAgendaNotificationQueue,
    inventoryItems,
    inventoryMovements,
    inventoryMaintenance,
    venueSpaces,
    serviceChecklists,
    staff,
    staffDepartments,
    staffRoles,
    staffSalaries,
    staffPerformance,
    staffDocuments,
    staffAttendance,
    roles,
    permissions,
    permissionTemplates,
    auditLogs,
    collection(name) {
      return map[name];
    },
  };
}
