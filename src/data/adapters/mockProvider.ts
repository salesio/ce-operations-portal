import type {
  Cell,
  CellGroup,
  CellLeader,
  CellReportSubmission,
  Church,
  EntityCollectionName,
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
  User,
  VenueSpace,
} from "../types/entities";
import type { DataProvider, EntityRepository } from "../types/repository";
import { createMemoryRepository } from "./memoryRepo";
import { CHURCHES_SEED } from "../seeds/churchesSeed";
import { MEMBERS_SEED } from "../seeds/membersSeed";
import { FIRST_TIMERS_SEED } from "../seeds/firstTimersSeed";
import { FOLLOW_UPS_SEED } from "../seeds/followUpsSeed";
import { FOUNDATION_STUDENTS_SEED } from "../seeds/foundationStudentsSeed";
import { FOUNDATION_TEACHERS_SEED } from "../seeds/foundationTeachersSeed";
import { FOUNDATION_CLASSES_SEED } from "../seeds/foundationClassesSeed";
import { CELL_GROUPS_SEED } from "../seeds/cellGroupsSeed";
import { CELLS_SEED } from "../seeds/cellsSeed";
import { CELL_LEADERS_SEED } from "../seeds/cellLeadersSeed";
import { CELL_REPORTS_SEED } from "../seeds/cellReportsSeed";
import { FINANCE_RECORDS_SEED } from "../seeds/financeRecordsSeed";
import { PUBLIC_GIVING_SUBMISSIONS_SEED } from "../seeds/publicGivingSubmissionsSeed";
import { FINANCE_DISBURSEMENTS_SEED } from "../seeds/financeDisbursementsSeed";
import { REQUISITIONS_SEED, REQUISITION_TIMELINE_SEED } from "../seeds/requisitionsSeed";
import { INVENTORY_ITEMS_SEED } from "../seeds/inventoryItemsSeed";
import { INVENTORY_MOVEMENTS_SEED } from "../seeds/inventoryMovementsSeed";
import { INVENTORY_MAINTENANCE_SEED } from "../seeds/inventoryMaintenanceSeed";
import { VENUE_SPACES_SEED } from "../seeds/venueSpacesSeed";
import { SERVICE_CHECKLISTS_SEED } from "../seeds/serviceChecklistsSeed";
import { STAFF_SEED } from "../seeds/staffSeed";
import { STAFF_DEPARTMENTS_SEED } from "../seeds/staffDepartmentsSeed";
import { STAFF_ROLES_SEED } from "../seeds/staffRolesSeed";
import { STAFF_SALARIES_SEED } from "../seeds/staffSalariesSeed";
import { STAFF_PERFORMANCE_SEED } from "../seeds/staffPerformanceSeed";
import { STAFF_DOCUMENTS_SEED } from "../seeds/staffDocumentsSeed";
import { STAFF_ATTENDANCE_SEED } from "../seeds/staffAttendanceSeed";
import { USERS_SEED } from "../seeds/usersSeed";
import { ROLES_SEED } from "../seeds/rolesSeed";
import { PERMISSIONS_SEED } from "../seeds/permissionsSeed";
import { PERMISSION_TEMPLATES_SEED } from "../seeds/permissionTemplatesSeed";
import { AUDIT_LOGS_SEED } from "../seeds/auditLogsSeed";
import { MEDIA_TEAM_SEED } from "../seeds/mediaTeamSeed";
import { MEDIA_ROLES_SEED } from "../seeds/mediaRolesSeed";
import { MEDIA_SERVICES_SEED } from "../seeds/mediaServicesSeed";
import { MEDIA_SCHEDULES_SEED } from "../seeds/mediaSchedulesSeed";
import { MEDIA_CHANNELS_SEED } from "../seeds/mediaChannelsSeed";
import { MEDIA_PERFORMANCE_SEED } from "../seeds/mediaPerformanceSeed";
import { MEDIA_AWARDS_SEED } from "../seeds/mediaAwardsSeed";
import { COUNSELING_REQUESTS_SEED } from "../seeds/counselingRequestsSeed";
import { COUNSELING_CASES_SEED } from "../seeds/counselingCasesSeed";
import { COUNSELING_APPOINTMENTS_SEED } from "../seeds/counselingAppointmentsSeed";
import { COUNSELORS_SEED } from "../seeds/counselorsSeed";
import { COUNSELING_FEEDBACK_SEED } from "../seeds/counselingFeedbackSeed";
import { COUNSELING_REFERRALS_SEED } from "../seeds/counselingReferralsSeed";
import { BAPTISMS_SEED } from "../seeds/baptismsSeed";
import { MARRIAGES_SEED } from "../seeds/marriagesSeed";
import { BABY_DEDICATIONS_SEED } from "../seeds/babyDedicationsSeed";
import { SACRAMENT_CERTIFICATES_SEED } from "../seeds/sacramentCertificatesSeed";
import { SACRAMENT_DOCUMENTS_SEED } from "../seeds/sacramentDocumentsSeed";
import { SACRAMENT_APPOINTMENTS_SEED } from "../seeds/sacramentAppointmentsSeed";
import { FEVO_WEEKLY_CONFIGS_SEED } from "../seeds/fevoWeeklyConfigsSeed";
import { FEVO_TEAMS_SEED } from "../seeds/fevoTeamsSeed";
import { FEVO_ACTIVITIES_SEED } from "../seeds/fevoActivitiesSeed";
import { FEVO_REPORTS_SEED } from "../seeds/fevoReportsSeed";
import { FEVO_MISSING_REPORTS_SEED } from "../seeds/fevoMissingReportsSeed";
import { FEVO_FOLLOW_UP_RECORDS_SEED } from "../seeds/fevoFollowUpRecordsSeed";
import { FEVO_EVANGELISM_RECORDS_SEED } from "../seeds/fevoEvangelismRecordsSeed";
import { FEVO_VISITATION_RECORDS_SEED } from "../seeds/fevoVisitationRecordsSeed";
import { FEVO_PRAYER_RECORDS_SEED } from "../seeds/fevoPrayerRecordsSeed";
import { PRISON_LOCATIONS_SEED } from "../seeds/prisonLocationsSeed";
import { PRISON_REPRESENTATIVES_SEED } from "../seeds/prisonRepresentativesSeed";
import { PRISON_SERVICES_SEED } from "../seeds/prisonServicesSeed";
import { PRISON_PARTICIPANTS_SEED } from "../seeds/prisonParticipantsSeed";
import { PRISON_FOUNDATION_STUDENTS_SEED } from "../seeds/prisonFoundationStudentsSeed";
import { PRISON_WEEKLY_AGENDAS_SEED } from "../seeds/prisonWeeklyAgendasSeed";
import { PRISON_FOLLOW_UPS_SEED } from "../seeds/prisonFollowUpsSeed";
import { PRISON_REPORTS_SEED } from "../seeds/prisonReportsSeed";
import { PRISON_MATERIALS_REQUESTS_SEED } from "../seeds/prisonMaterialsRequestsSeed";
import { MINISTRY_MATERIALS_CATALOG_SEED } from "../seeds/ministryMaterialsCatalogSeed";
import { MINISTRY_MATERIALS_STOCK_SEED } from "../seeds/ministryMaterialsStockSeed";
import { MINISTRY_MATERIALS_SALES_SEED } from "../seeds/ministryMaterialsSalesSeed";
import { MINISTRY_MATERIALS_DISTRIBUTIONS_SEED } from "../seeds/ministryMaterialsDistributionsSeed";
import { MINISTRY_MATERIALS_REQUESTS_SEED } from "../seeds/ministryMaterialsRequestsSeed";
import { MINISTRY_MATERIALS_FUNDS_SEED } from "../seeds/ministryMaterialsFundsSeed";
import { MINISTRY_MATERIALS_REPORTS_SEED } from "../seeds/ministryMaterialsReportsSeed";
import { PROGRAMS_SEED } from "../seeds/programsSeed";
import { PROGRAM_SESSIONS_SEED } from "../seeds/programSessionsSeed";
import { PROGRAM_TEAMS_SEED } from "../seeds/programTeamsSeed";
import { PROGRAM_PARTICIPANTS_SEED } from "../seeds/programParticipantsSeed";
import { PROGRAM_REGISTRATIONS_SEED } from "../seeds/programRegistrationsSeed";
import { PROGRAM_RESOURCES_SEED } from "../seeds/programResourcesSeed";
import { PROGRAM_BUDGETS_SEED } from "../seeds/programBudgetsSeed";
import { PROGRAM_CHECKLISTS_SEED } from "../seeds/programChecklistsSeed";
import { PROGRAM_REPORTS_SEED } from "../seeds/programReportsSeed";
import { PASTOR_AGENDA_ITEMS_SEED } from "../seeds/pastorAgendaItemsSeed";
import { PASTOR_AGENDA_PARTICIPANTS_SEED } from "../seeds/pastorAgendaParticipantsSeed";
import { PASTOR_AGENDA_EXCEPTIONS_SEED } from "../seeds/pastorAgendaExceptionsSeed";
import { PASTOR_AGENDA_HISTORY_SEED } from "../seeds/pastorAgendaHistorySeed";
import { PASTOR_AGENDA_FOLLOWUPS_SEED, PASTOR_AGENDA_FOLLOWUP_ENTRIES_SEED } from "../seeds/pastorAgendaFollowUpsSeed";
import { SYSTEM_SETTINGS_SEED } from "../seeds/systemSettingsSeed";
import { GLOBAL_CATEGORIES_SEED } from "../seeds/globalCategoriesSeed";
import { STATUS_DEFINITIONS_SEED } from "../seeds/statusDefinitionsSeed";
import { LANGUAGE_SETTINGS_SEED } from "../seeds/languageSettingsSeed";
import { NOTIFICATION_SETTINGS_SEED } from "../seeds/notificationSettingsSeed";
import { UI_PREFERENCES_SEED } from "../seeds/uiPreferencesSeed";
import { NOTIFICATIONS_SEED } from "../seeds/notificationsSeed";
import { NOTIFICATION_TEMPLATES_SEED } from "../seeds/notificationTemplatesSeed";
import type { AccessPermission, AccessRole, AuditLog, PermissionTemplate } from "../types/entities";

/**
 * In-memory mock provider with tiny sample seed.
 * Safe for demos / unit experiments. Does not touch dashboard.js state.
 */
export function createMockProvider(): DataProvider {
  const users = createMemoryRepository<User>(USERS_SEED.map((r) => ({ ...r })));
  const churches = createMemoryRepository<Church>(CHURCHES_SEED.map((c) => ({ ...c })));
  const members = createMemoryRepository<Member>(MEMBERS_SEED.map((m) => ({ ...m })));
  const memberRegistrationCandidates = createMemoryRepository<MemberRegistrationCandidate>([]);
  const firstTimers = createMemoryRepository<FirstTimer>(
    FIRST_TIMERS_SEED.map((f) => ({ ...f })),
  );
  const followUps = createMemoryRepository<FollowUp>(
    FOLLOW_UPS_SEED.map((f) => ({ ...f })),
  );
  const foundationStudents = createMemoryRepository<FoundationStudent>(
    FOUNDATION_STUDENTS_SEED.map((s) => ({ ...s })),
  );
  const foundationTeachers = createMemoryRepository<FoundationTeacher>(
    FOUNDATION_TEACHERS_SEED.map((t) => ({ ...t })),
  );
  const foundationClassGroups = createMemoryRepository<FoundationClassGroup>(
    FOUNDATION_CLASSES_SEED.map((c) => ({ ...c })),
  );
  const foundationLessonSessions = createMemoryRepository<FoundationLessonSession>([]);
  const foundationTestSubmissions = createMemoryRepository<FoundationTestSubmission>([]);
  const foundationFinalExams = createMemoryRepository<FoundationFinalExam>([]);
  const financeRecords = createMemoryRepository<FinanceRecord>(
    FINANCE_RECORDS_SEED.map((r) => ({ ...r })),
  );
  const publicGivingSubmissions = createMemoryRepository<PublicGivingSubmission>(
    PUBLIC_GIVING_SUBMISSIONS_SEED.map((s) => ({ ...s })),
  );
  const financeDisbursements = createMemoryRepository<FinanceDisbursement>(
    FINANCE_DISBURSEMENTS_SEED.map((d) => ({ ...d })),
  );
  const requisitions = createMemoryRepository<Requisition>(
    REQUISITIONS_SEED.map((r) => ({ ...r })),
  );
  const requisitionTimeline = createMemoryRepository<RequisitionTimelineEvent>(
    REQUISITION_TIMELINE_SEED.map((e) => ({ ...e })),
  );
  const notifications = createMemoryRepository<Notification>(
    NOTIFICATIONS_SEED.map((r) => ({ ...r })),
  );
  const notificationTemplates = createMemoryRepository<NotificationTemplate>(
    NOTIFICATION_TEMPLATES_SEED.map((r) => ({ ...r })),
  );
  const systemSettings = createMemoryRepository<SystemSetting>(
    SYSTEM_SETTINGS_SEED.map((r) => ({ ...r })),
  );
  const globalCategories = createMemoryRepository<GlobalCategory>(
    GLOBAL_CATEGORIES_SEED.map((r) => ({ ...r })),
  );
  const statusDefinitions = createMemoryRepository<StatusDefinition>(
    STATUS_DEFINITIONS_SEED.map((r) => ({ ...r })),
  );
  const languageSettings = createMemoryRepository<LanguageSetting>(
    LANGUAGE_SETTINGS_SEED.map((r) => ({ ...r })),
  );
  const notificationSettings = createMemoryRepository<NotificationSetting>(
    NOTIFICATION_SETTINGS_SEED.map((r) => ({ ...r })),
  );
  const uiPreferences = createMemoryRepository<UiPreference>(
    UI_PREFERENCES_SEED.map((r) => ({ ...r })),
  );
  const cellGroups = createMemoryRepository<CellGroup>(CELL_GROUPS_SEED.map((g) => ({ ...g })));
  const cells = createMemoryRepository<Cell>(CELLS_SEED.map((c) => ({ ...c })));
  const cellLeaders = createMemoryRepository<CellLeader>(
    CELL_LEADERS_SEED.map((l) => ({ ...l })),
  );
  const cellReportSubmissions = createMemoryRepository<CellReportSubmission>(
    CELL_REPORTS_SEED.map((r) => ({ ...r })),
  );
  const mediaTechnicians = createMemoryRepository<MediaTechnician>(
    MEDIA_TEAM_SEED.map((r) => ({ ...r })),
  );
  const mediaSchedules = createMemoryRepository<MediaSchedule>(
    MEDIA_SCHEDULES_SEED.map((r) => ({ ...r })),
  );
  const mediaRoles = createMemoryRepository<MediaRole>(MEDIA_ROLES_SEED.map((r) => ({ ...r })));
  const mediaServices = createMemoryRepository<MediaService>(
    MEDIA_SERVICES_SEED.map((r) => ({ ...r })),
  );
  const mediaChannels = createMemoryRepository<MediaChannel>(
    MEDIA_CHANNELS_SEED.map((r) => ({ ...r })),
  );
  const mediaPerformance = createMemoryRepository<MediaPerformanceReview>(
    MEDIA_PERFORMANCE_SEED.map((r) => ({ ...r })),
  );
  const mediaAwards = createMemoryRepository<MediaAward>(MEDIA_AWARDS_SEED.map((r) => ({ ...r })));
  const counselingRequests = createMemoryRepository<CounselingRequest>(
    COUNSELING_REQUESTS_SEED.map((r) => ({ ...r })),
  );
  const counselingCases = createMemoryRepository<CounselingCase>(
    COUNSELING_CASES_SEED.map((r) => ({ ...r })),
  );
  const counselingAppointments = createMemoryRepository<CounselingAppointment>(
    COUNSELING_APPOINTMENTS_SEED.map((r) => ({ ...r })),
  );
  const counselors = createMemoryRepository<Counselor>(COUNSELORS_SEED.map((r) => ({ ...r })));
  const counselingFeedback = createMemoryRepository<CounselingFeedback>(
    COUNSELING_FEEDBACK_SEED.map((r) => ({ ...r })),
  );
  const counselingReferrals = createMemoryRepository<CounselingReferral>(
    COUNSELING_REFERRALS_SEED.map((r) => ({ ...r })),
  );
  const baptisms = createMemoryRepository<Baptism>(BAPTISMS_SEED.map((r) => ({ ...r })));
  const marriages = createMemoryRepository<Marriage>(MARRIAGES_SEED.map((r) => ({ ...r })));
  const babyDedications = createMemoryRepository<BabyDedication>(
    BABY_DEDICATIONS_SEED.map((r) => ({ ...r })),
  );
  const sacramentCertificates = createMemoryRepository<SacramentCertificate>(
    SACRAMENT_CERTIFICATES_SEED.map((r) => ({ ...r })),
  );
  const sacramentDocuments = createMemoryRepository<SacramentDocument>(
    SACRAMENT_DOCUMENTS_SEED.map((r) => ({ ...r })),
  );
  const sacramentAppointments = createMemoryRepository<SacramentAppointment>(
    SACRAMENT_APPOINTMENTS_SEED.map((r) => ({ ...r })),
  );
  const fevoWeeklyConfigs = createMemoryRepository<FevoWeeklyConfig>(
    FEVO_WEEKLY_CONFIGS_SEED.map((r) => ({ ...r })),
  );
  const fevoTeams = createMemoryRepository<FevoTeam>(FEVO_TEAMS_SEED.map((r) => ({ ...r })));
  const fevoActivities = createMemoryRepository<FevoActivity>(
    FEVO_ACTIVITIES_SEED.map((r) => ({ ...r })),
  );
  const fevoReports = createMemoryRepository<FevoReport>(FEVO_REPORTS_SEED.map((r) => ({ ...r })));
  const fevoMissingReports = createMemoryRepository<FevoMissingReport>(
    FEVO_MISSING_REPORTS_SEED.map((r) => ({ ...r })),
  );
  const fevoFollowUpRecords = createMemoryRepository<FevoFollowUpRecord>(
    FEVO_FOLLOW_UP_RECORDS_SEED.map((r) => ({ ...r })),
  );
  const fevoEvangelismRecords = createMemoryRepository<FevoEvangelismRecord>(
    FEVO_EVANGELISM_RECORDS_SEED.map((r) => ({ ...r })),
  );
  const fevoVisitationRecords = createMemoryRepository<FevoVisitationRecord>(
    FEVO_VISITATION_RECORDS_SEED.map((r) => ({ ...r })),
  );
  const fevoPrayerRecords = createMemoryRepository<FevoPrayerRecord>(
    FEVO_PRAYER_RECORDS_SEED.map((r) => ({ ...r })),
  );
  const prisonLocations = createMemoryRepository<PrisonLocation>(
    PRISON_LOCATIONS_SEED.map((r) => ({ ...r })),
  );
  const prisonRepresentatives = createMemoryRepository<PrisonRepresentative>(
    PRISON_REPRESENTATIVES_SEED.map((r) => ({ ...r })),
  );
  const prisonServices = createMemoryRepository<PrisonService>(
    PRISON_SERVICES_SEED.map((r) => ({ ...r })),
  );
  const prisonParticipants = createMemoryRepository<PrisonParticipant>(
    PRISON_PARTICIPANTS_SEED.map((r) => ({ ...r })),
  );
  const prisonFoundationStudents = createMemoryRepository<PrisonFoundationStudent>(
    PRISON_FOUNDATION_STUDENTS_SEED.map((r) => ({ ...r })),
  );
  const prisonWeeklyAgendas = createMemoryRepository<PrisonWeeklyAgenda>(
    PRISON_WEEKLY_AGENDAS_SEED.map((r) => ({ ...r })),
  );
  const prisonFollowUps = createMemoryRepository<PrisonFollowUp>(
    PRISON_FOLLOW_UPS_SEED.map((r) => ({ ...r })),
  );
  const prisonReports = createMemoryRepository<PrisonReport>(
    PRISON_REPORTS_SEED.map((r) => ({ ...r })),
  );
  const prisonMaterialsRequests = createMemoryRepository<PrisonMaterialsRequest>(
    PRISON_MATERIALS_REQUESTS_SEED.map((r) => ({ ...r })),
  );
  const ministryMaterialsCatalog = createMemoryRepository<MinistryMaterial>(
    MINISTRY_MATERIALS_CATALOG_SEED.map((r) => ({ ...r })),
  );
  const ministryMaterialsStock = createMemoryRepository<MaterialStock>(
    MINISTRY_MATERIALS_STOCK_SEED.map((r) => ({ ...r })),
  );
  const ministryMaterialsStockMovements = createMemoryRepository<MaterialStockMovement>([]);
  const ministryMaterialsSales = createMemoryRepository<MaterialSale>(
    MINISTRY_MATERIALS_SALES_SEED.map((r) => ({ ...r })),
  );
  const ministryMaterialsDistributions = createMemoryRepository<MaterialDistribution>(
    MINISTRY_MATERIALS_DISTRIBUTIONS_SEED.map((r) => ({ ...r })),
  );
  const ministryMaterialsRequests = createMemoryRepository<MaterialRequest>(
    MINISTRY_MATERIALS_REQUESTS_SEED.map((r) => ({ ...r })),
  );
  const ministryMaterialsFunds = createMemoryRepository<MaterialFund>(
    MINISTRY_MATERIALS_FUNDS_SEED.map((r) => ({ ...r })),
  );
  const ministryMaterialsReports = createMemoryRepository<MaterialReport>(
    MINISTRY_MATERIALS_REPORTS_SEED.map((r) => ({ ...r })),
  );
  const programs = createMemoryRepository<Program>(PROGRAMS_SEED.map((r) => ({ ...r })));
  const pastorAgendaItems = createMemoryRepository<PastorAgendaItem>(
    PASTOR_AGENDA_ITEMS_SEED.map((r) => ({ ...r })),
  );
  const pastorAgendaParticipants = createMemoryRepository<PastorAgendaParticipant>(
    PASTOR_AGENDA_PARTICIPANTS_SEED.map((r) => ({ ...r })),
  );
  const pastorAgendaExceptions = createMemoryRepository<PastorAgendaException>(
    PASTOR_AGENDA_EXCEPTIONS_SEED.map((r) => ({ ...r })),
  );
  const pastorAgendaHistory = createMemoryRepository<PastorAgendaHistoryEntry>(
    PASTOR_AGENDA_HISTORY_SEED.map((r) => ({ ...r })),
  );
  const pastorAgendaFollowUps = createMemoryRepository<PastorAgendaFollowUp>(
    PASTOR_AGENDA_FOLLOWUPS_SEED.map((r) => ({ ...r })),
  );
  const pastorAgendaFollowUpEntries = createMemoryRepository<PastorAgendaFollowUpEntry>(
    PASTOR_AGENDA_FOLLOWUP_ENTRIES_SEED.map((r) => ({ ...r })),
  );
  const pastorAgendaNotificationQueue = createMemoryRepository<PastorAgendaNotificationQueueEntry>([]);
  const programSessions = createMemoryRepository<ProgramSession>(
    PROGRAM_SESSIONS_SEED.map((r) => ({ ...r })),
  );
  const programTeams = createMemoryRepository<ProgramTeam>(
    PROGRAM_TEAMS_SEED.map((r) => ({ ...r })),
  );
  const programParticipants = createMemoryRepository<ProgramParticipant>(
    PROGRAM_PARTICIPANTS_SEED.map((r) => ({ ...r })),
  );
  const programRegistrations = createMemoryRepository<ProgramRegistration>(
    PROGRAM_REGISTRATIONS_SEED.map((r) => ({ ...r })),
  );
  const programResources = createMemoryRepository<ProgramResource>(
    PROGRAM_RESOURCES_SEED.map((r) => ({ ...r })),
  );
  const programBudgets = createMemoryRepository<ProgramBudget>(
    PROGRAM_BUDGETS_SEED.map((r) => ({ ...r })),
  );
  const programChecklists = createMemoryRepository<ProgramChecklist>(
    PROGRAM_CHECKLISTS_SEED.map((r) => ({ ...r })),
  );
  const programReports = createMemoryRepository<ProgramReport>(
    PROGRAM_REPORTS_SEED.map((r) => ({ ...r })),
  );
  const inventoryItems = createMemoryRepository<InventoryItem>(
    INVENTORY_ITEMS_SEED.map((r) => ({ ...r })),
  );
  const inventoryMovements = createMemoryRepository<InventoryMovement>(
    INVENTORY_MOVEMENTS_SEED.map((r) => ({ ...r })),
  );
  const inventoryMaintenance = createMemoryRepository<InventoryMaintenanceRecord>(
    INVENTORY_MAINTENANCE_SEED.map((r) => ({ ...r })),
  );
  const venueSpaces = createMemoryRepository<VenueSpace>(
    VENUE_SPACES_SEED.map((r) => ({ ...r })),
  );
  const serviceChecklists = createMemoryRepository<ServiceChecklist>(
    SERVICE_CHECKLISTS_SEED.map((r) => ({ ...r })),
  );
  const staff = createMemoryRepository<StaffMember>(STAFF_SEED.map((r) => ({ ...r })));
  const staffDepartments = createMemoryRepository<StaffDepartment>(
    STAFF_DEPARTMENTS_SEED.map((r) => ({ ...r })),
  );
  const staffRoles = createMemoryRepository<StaffRole>(STAFF_ROLES_SEED.map((r) => ({ ...r })));
  const staffSalaries = createMemoryRepository<StaffSalary>(
    STAFF_SALARIES_SEED.map((r) => ({ ...r })),
  );
  const staffPerformance = createMemoryRepository<StaffPerformanceReview>(
    STAFF_PERFORMANCE_SEED.map((r) => ({ ...r })),
  );
  const staffDocuments = createMemoryRepository<StaffDocument>(
    STAFF_DOCUMENTS_SEED.map((r) => ({ ...r })),
  );
  const staffAttendance = createMemoryRepository<StaffAttendance>(
    STAFF_ATTENDANCE_SEED.map((r) => ({ ...r })),
  );
  const roles = createMemoryRepository<AccessRole>(ROLES_SEED.map((r) => ({ ...r })));
  const permissions = createMemoryRepository<AccessPermission>(
    PERMISSIONS_SEED.map((r) => ({ ...r })),
  );
  const permissionTemplates = createMemoryRepository<PermissionTemplate>(
    PERMISSION_TEMPLATES_SEED.map((r) => ({ ...r })),
  );
  const auditLogs = createMemoryRepository<AuditLog>(AUDIT_LOGS_SEED.map((r) => ({ ...r })));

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
    name: "mock",
    description: "In-memory mock data (isolated from dashboard localStorage UI state).",
    isReady: () => true,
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
