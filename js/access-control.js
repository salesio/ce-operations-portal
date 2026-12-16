/**
 * CE Mozambique — role-based access control (frontend-first).
 * Prepares permission model for future Supabase/PostgreSQL profiles + user_roles.
 */
(function () {
  "use strict";

  const SHOW_LOCKED_MODULES = false;

  const SENSITIVE_MODULES = new Set([
    "finance", "staffHr", "requisitions", "accessControl", "usersRoles", "auditLogs"
  ]);

  const ROUTE_MODULE_MAP = {
    dashboard: "dashboard",
    cellPortal: "cell",
    churches: "churches",
    members: "members",
    firstTimers: "firstTimers",
    followUp: "followUp",
    reports: "reports",
    counseling: "counseling",
    foundation: "foundation",
    finance: "finance",
    fevo: "fevo",
    venueInventory: "venueInventory",
    sacraments: "sacraments",
    cellPrison: "prisonMinistry",
    cellMaterials: "ministryMaterials",
    programs: "programs",
    pastorAgenda: "pastorAgenda",
    pastorAgendaApprovals: "pastorAgenda",
    pastorAgendaHistory: "pastorAgenda",
    partnership: "partnership",
    media: "media",
    requisitions: "requisitions",
    requisitionsLeavesRoute: "requisitions",
    requisitionsNewRoute: "requisitions",
    requisitionsReceivedRoute: "requisitions",
    requisitionsReviewRoute: "requisitions",
    requisitionsPastoralRoute: "requisitions",
    requisitionsApprovedRoute: "requisitions",
    requisitionsRejectedRoute: "requisitions",
    requisitionsReleasedRoute: "requisitions",
    requisitionsReportsRoute: "requisitions",
    requisitionsHistoryRoute: "requisitions",
    requisitionsNew: "requisitions",
    requisitionsReceived: "requisitions",
    requisitionsReview: "requisitions",
    requisitionsPastoral: "requisitions",
    requisitionsApproved: "requisitions",
    requisitionsRejected: "requisitions",
    requisitionsReleased: "requisitions",
    requisitionsReports: "requisitions",
    requisitionsHistory: "requisitions",
    staffHr: "staffHr",
    attendance: "attendance",
    users: "usersRoles",
    access: "accessControl",
    settings: "settings",
    audit: "auditLogs",
    cellMinistry: "cellMinistry",
    cellReports: "cellReports",
    alec: "alec",
    alecStudentPortal: "alecStudent"
  };

  const CELL_ROUTE_MODULES = {
    cellAlecOverview: "alec",
    cellAlecRegistration: "alec",
    cellAlecScores: "alec",
    cellChurchReports: "churchReports",
    cellMinistryOverview: "cellMinistry",
    cellReceivedReports: "cellMinistry",
    cellEvaluationRoute: "cellMinistry",
    cellPerformance: "cellMinistry",
    cellLeadersAttention: "cellMinistry",
    cellActionPlan: "cellMinistry",
    cellWeeklyReport: "cellReports",
    cellReportsAnalytics: "cellReports",
    cellGroups: "cellReports",
    cellCellsList: "cellReports",
    cellMembers: "cellReports",
    cellLeadersRoute: "cellReports",
    cellFinalValidation: "cellReports",
    cellConsolidation: "cellReports"
  };

  const FEVO_ROUTE_MODULES = {
    fevoConfigRoute: "fevo",
    fevoFollowUpRoute: "fevo",
    fevoEvangelismRoute: "fevo",
    fevoVisitationRoute: "fevo",
    fevoPrayerRoute: "fevo",
    fevoNoReportsRoute: "fevo",
    fevoWeeklyReportsRoute: "fevo",
    fevoAnalysisRoute: "fevo"
  };

  const VENUE_ROUTE_MODULES = {
    venueInventoryGeneral: "venueInventory",
    venueInventoryAcquisitions: "venueInventory",
    venueInventoryStaff: "venueInventory",
    venueInventoryMaintenance: "venueInventory",
    venueInventoryMovements: "venueInventory",
    venueInventorySpaces: "venueInventory",
    venueInventoryChecklist: "venueInventory",
    venueInventoryReports: "venueInventory"
  };

  const MEDIA_ROUTE_MODULES = {
    mediaTeamRoute: "media",
    mediaRolesRoute: "media",
    mediaSchedulesRoute: "media",
    mediaServicesRoute: "media",
    mediaChannelsRoute: "media",
    mediaPerformanceRoute: "media",
    mediaReportsRoute: "media"
  };

  const STAFF_HR_ROUTE_MODULES = {
    staffHrOverviewRoute: "staffHr",
    staffHrStaffRoute: "staffHr",
    staffHrBirthdaysRoute: "staffHr",
    staffHrDepartmentsRoute: "staffHr",
    staffHrRolesRoute: "staffHr",
    staffHrSalariesRoute: "staffHr",
    staffHrPerformanceRoute: "staffHr",
    staffHrAttendanceRoute: "staffHr",
    staffHrEquipmentRoute: "staffHr",
    staffHrDocumentsRoute: "staffHr",
    staffHrReportsRoute: "staffHr"
  };

  const ALL_MODULES = [
    "dashboard", "churches", "members", "firstTimers", "followUp", "reports", "counseling",
    "foundation", "finance", "notifications", "fevo", "venueInventory", "sacraments", "prisonMinistry",
    "ministryMaterials", "programs", "partnership", "media", "cell", "cellMinistry", "cellReports", "alec", "requisitions",
    "staffHr", "attendance", "usersRoles", "accessControl", "settings", "auditLogs", "pastorAgenda"
  ];

  const FULL_ACCESS = {
    can_view: true, can_create: true, can_edit: true, can_delete: true,
    can_approve: true, can_verify: true, can_release_resources: true, can_export: true, scope: "all"
  };

  const VIEW_ONLY = {
    can_view: true, can_create: false, can_edit: false, can_delete: false,
    can_approve: false, can_verify: false, can_release_resources: false, can_export: false, scope: "church"
  };

  const NO_ACCESS = {
    can_view: false, can_create: false, can_edit: false, can_delete: false,
    can_approve: false, can_verify: false, can_release_resources: false, can_export: false, scope: "own"
  };

  const ROLE_TEMPLATES = {
    "Super Admin": { modules: Object.fromEntries(ALL_MODULES.map((m) => [m, { ...FULL_ACCESS }])) },
    "Main Pastor": { modules: Object.fromEntries(ALL_MODULES.map((m) => [m, { ...FULL_ACCESS }])) },
    "National Admin": {
      modules: Object.fromEntries(ALL_MODULES.map((m) => [m, m === "pastorAgenda"
        ? { ...NO_ACCESS, scope: "own" }
        : m === "usersRoles" || m === "accessControl"
        ? { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" }
        : { ...FULL_ACCESS, can_delete: m === "auditLogs" ? false : FULL_ACCESS.can_delete }
      ]))
    },
    "Church Admin": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church" },
        churches: { ...VIEW_ONLY, can_edit: true },
        members: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "church" },
        firstTimers: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "church" },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        reports: { ...VIEW_ONLY, can_export: true },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "church" },
        finance: { can_view: false, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        venueInventory: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        sacraments: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        cellMinistry: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "church" },
        cellReports: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "church" },
        alec: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        requisitions: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        staffHr: { can_view: false, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        attendance: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        programs: { ...VIEW_ONLY, can_create: true, can_edit: true },
        partnership: { ...VIEW_ONLY },
        media: { ...VIEW_ONLY, can_create: true, can_edit: true, can_delete: true },
        prisonMinistry: { ...VIEW_ONLY },
        ministryMaterials: { ...VIEW_ONLY },
        notifications: { ...VIEW_ONLY, scope: "church" },
        usersRoles: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        accessControl: { can_view: false, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        settings: { ...VIEW_ONLY },
        auditLogs: { can_view: false, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" }
      }
    },
    "Church Pastor": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church" },
        churches: { ...VIEW_ONLY, can_edit: true },
        members: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        firstTimers: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        reports: { ...VIEW_ONLY, can_export: true },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        finance: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        venueInventory: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        sacraments: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        cellMinistry: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "church" },
        cellReports: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "church" },
        alec: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        requisitions: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        staffHr: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        attendance: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        programs: { ...VIEW_ONLY, can_create: true, can_edit: true },
        partnership: { ...VIEW_ONLY },
        media: { ...VIEW_ONLY, can_create: true, can_edit: true, can_delete: true },
        prisonMinistry: { ...VIEW_ONLY },
        ministryMaterials: { ...VIEW_ONLY },
        notifications: { ...VIEW_ONLY, scope: "church" },
        usersRoles: { can_view: false, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        accessControl: { can_view: false, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        settings: { ...VIEW_ONLY },
        auditLogs: { can_view: false, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" }
      }
    },
    "Department Head": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church" },
        members: { ...VIEW_ONLY, scope: "church" },
        firstTimers: { ...VIEW_ONLY, scope: "church" },
        followUp: { ...VIEW_ONLY, scope: "church" },
        reports: { ...VIEW_ONLY, scope: "church", can_export: true },
        requisitions: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        staffHr: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        venueInventory: { can_view: true, can_create: true, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        cellMinistry: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        cellReports: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        alec: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        attendance: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" },
        programs: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        prisonMinistry: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        ministryMaterials: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        media: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        sacraments: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        finance: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" }
      }
    },
    "Counseling Head": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "all", can_assign_counselor: true, can_schedule_counseling: true, can_write_counseling_feedback: true, can_view_sensitive_counseling_notes: true, can_refer_to_pastor: true, can_create_follow_up_from_counseling: true },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" },
        firstTimers: { ...VIEW_ONLY, scope: "all" },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true },
        notifications: { ...VIEW_ONLY, scope: "all" }
      }
    },
    "Counselor": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "own" },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own", can_write_counseling_feedback: true },
        followUp: { ...VIEW_ONLY, scope: "own" },
        notifications: { ...VIEW_ONLY, scope: "own" }
      }
    },
    "Follow-Up Coordinator": {
      modules: {
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" },
        firstTimers: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" }
      }
    },
    "Reitor": {
      modules: {
        firstTimers: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "all" },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" },
        foundation: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "all" },
        sacraments: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "all" },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "all", can_view_sensitive_counseling_notes: true },
        notifications: { ...VIEW_ONLY, scope: "all" }
      }
    },
    "Finance Head": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        finance: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_release_resources: true, can_export: true, scope: "all" },
        partnership: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true },
        requisitions: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: true, can_release_resources: true, can_export: true, scope: "all" },
        auditLogs: { ...VIEW_ONLY, scope: "all" }
      }
    },
    "Finance Officer": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church" },
        finance: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: true, can_release_resources: false, can_export: true, scope: "church" },
        partnership: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        reports: { ...VIEW_ONLY, scope: "church", can_export: true }
      }
    },
    "Partnership Coordinator": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        partnership: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" },
        finance: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true }
      }
    },
    "HR Manager": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        staffHr: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "all", can_view_salary: true },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true }
      }
    },
    "Requisition Officer": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true },
        requisitions: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all", can_review: true, can_forward: true },
        venueInventory: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "all" }
      }
    },
    "Media Director": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        media: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "all", can_view_media: true, can_create_media_schedule: true, can_edit_media_schedule: true, can_manage_media_team: true, can_evaluate_media_team: true, can_view_media_reports: true, can_manage_media_awards: true, can_export_media_reports: true },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true },
        venueInventory: { ...VIEW_ONLY, scope: "all" },
        programs: { ...VIEW_ONLY, scope: "all" }
      }
    },
    "Media Supervisor": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        media: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: false, can_verify: true, can_export: true, scope: "all", can_view_media: true, can_create_media_schedule: true, can_edit_media_schedule: true, can_manage_media_team: true, can_evaluate_media_team: true, can_view_media_reports: true, can_manage_media_awards: false, can_export_media_reports: true },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true },
        venueInventory: { ...VIEW_ONLY, scope: "all" }
      }
    },
    "Media Team Member": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "own" },
        media: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own", can_view_media: true, can_create_media_schedule: false, can_edit_media_schedule: false, can_manage_media_team: false, can_evaluate_media_team: false, can_view_media_reports: false, can_manage_media_awards: false, can_export_media_reports: false },
        notifications: { ...VIEW_ONLY, scope: "own" }
      }
    },
    "Venue Manager": {
      modules: {
        venueInventory: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: false, can_verify: false, can_export: true, scope: "all", can_register_inventory: true },
        requisitions: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "all" },
        cell: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell" }
      }
    },
    "Foundation Teacher": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    "Foundation Rector": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "all" },
        notifications: { ...VIEW_ONLY, scope: "all" },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true }
      }
    },
    "Foundation Coordinator": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "all" },
        notifications: { ...VIEW_ONLY, scope: "all" },
        reports: { ...VIEW_ONLY, scope: "all", can_export: true }
      }
    },
    "Foundation Assistant": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church" },
        foundation: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    "Cell Ministry Head": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "all", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts", "cell_portal.export_summary"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "all" },
        cellMinistry: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "all" },
        cellReports: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "all" },
        alec: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: false, can_export: true, scope: "all" },
        members: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "all" },
        requisitions: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "department" },
        staffHr: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "department" }
      }
    },
    "Cell Group Leader": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "cell_group", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts", "cell_portal.export_summary"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        cellReports: { ...NO_ACCESS, scope: "cell_group", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        members: { ...NO_ACCESS, can_view: false, scope: "cell_group" },
        notifications: { ...VIEW_ONLY, scope: "cell_group" }
      }
    },
    "Cell Group Assistant": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "cell_group", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts", "cell_portal.export_summary"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        cellReports: { ...NO_ACCESS, scope: "cell_group", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        members: { ...NO_ACCESS, can_view: false, scope: "cell_group" },
        notifications: { ...VIEW_ONLY, scope: "cell_group" }
      }
    },
    "Cell Group Follow-up Director": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "cell_group", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts", "cell_portal.export_summary"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        cellReports: { ...NO_ACCESS, scope: "cell_group" },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        members: { ...NO_ACCESS, can_view: false, scope: "cell_group" },
        notifications: { ...VIEW_ONLY, scope: "cell_group" }
      }
    },
    "Cell Leader": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "own", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        cellReports: { ...NO_ACCESS, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        members: { ...NO_ACCESS, can_view: false, scope: "own" },
        notifications: { ...VIEW_ONLY, scope: "own" }
      }
    },
    "Cell Assistant": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "own", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        cellReports: { ...NO_ACCESS, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        members: { ...NO_ACCESS, can_view: false, scope: "own" },
        notifications: { ...VIEW_ONLY, scope: "own" }
      }
    },
    "Assistant Cell Leader": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "own", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        cellReports: { ...NO_ACCESS, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        members: { ...NO_ACCESS, can_view: false, scope: "own" },
        notifications: { ...VIEW_ONLY, scope: "own" }
      }
    },
    "Cell Follow-up Head": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "own", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.submit_report", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts"] },
        cell: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        cellReports: { ...NO_ACCESS, scope: "own", cell_report_permissions: ["cell_reports.view_own", "cell_reports.create_own", "cell_reports.edit_own_until_validated"] },
        fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "cell_group" },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "own" },
        firstTimers: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own" },
        members: { ...NO_ACCESS, can_view: false, scope: "own" },
        notifications: { ...VIEW_ONLY, scope: "own" }
      }
    },
    "Cell Ministry Reviewer": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church", cell_portal_permissions: ["cell_portal.view", "cell_portal.view_members", "cell_portal.view_member_profile", "cell_portal.view_finance_summary", "cell_portal.view_partnership_summary", "cell_portal.view_soul_winning", "cell_portal.view_programs", "cell_portal.view_charts", "cell_portal.export_summary"] },
        cell: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "church", cell_report_permissions: ["cell_reports.view_church", "cell_reports.review", "cell_reports.validate", "cell_reports.reject", "cell_reports.export"] },
        cellReports: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "church", cell_report_permissions: ["cell_reports.view_church", "cell_reports.review", "cell_reports.validate", "cell_reports.reject", "cell_reports.export"] },
        cellMinistry: { can_view: true, can_create: false, can_edit: true, can_delete: false, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    alec_manager: {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false },
        cell: {
          can_view: true,
          can_create: true,
          can_edit: true,
          can_delete: true,
          can_approve: false,
          can_verify: false,
          can_export: false,
          scope: "church",
          cell_portal_permissions: ["cell_portal.view"],
          alec_permissions: [
            "alec.overview.view",
            "alec.registration.view",
            "alec.registration.create",
            "alec.registration.edit",
            "alec.scores.view",
            "alec.scores.create",
            "alec.scores.edit",
            "alec.churchReports.view",
            "alec.churchReports.create",
            "alec.churchReports.edit",
            "alec.churchReports.delete"
          ]
        },
        alec: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    pastoral_care_rector: {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false },
        firstTimers: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        sacraments: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church", can_assign_counselor: true, can_schedule_counseling: true, can_write_counseling_feedback: true, can_view_sensitive_counseling_notes: true, can_refer_to_pastor: true, can_create_follow_up_from_counseling: true },
        reports: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    "Pastoral Care Rector": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false },
        firstTimers: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        sacraments: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church", can_assign_counselor: true, can_schedule_counseling: true, can_write_counseling_feedback: true, can_view_sensitive_counseling_notes: true, can_refer_to_pastor: true, can_create_follow_up_from_counseling: true },
        reports: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    "Reitor de Cuidados Pastorais": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false },
        firstTimers: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        followUp: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        foundation: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        sacraments: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church" },
        counseling: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "church", can_assign_counselor: true, can_schedule_counseling: true, can_write_counseling_feedback: true, can_view_sensitive_counseling_notes: true, can_refer_to_pastor: true, can_create_follow_up_from_counseling: true },
        reports: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    "ALEC Coordinator": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false },
        cell: {
          can_view: true,
          can_create: true,
          can_edit: true,
          can_delete: true,
          can_approve: false,
          can_verify: false,
          can_export: false,
          scope: "church",
          cell_portal_permissions: ["cell_portal.view"],
          alec_permissions: [
            "alec.overview.view",
            "alec.registration.view",
            "alec.registration.create",
            "alec.registration.edit",
            "alec.scores.view",
            "alec.scores.create",
            "alec.scores.edit",
            "alec.churchReports.view",
            "alec.churchReports.create",
            "alec.churchReports.edit",
            "alec.churchReports.delete"
          ]
        },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    "F.E.V.O Coordinator": {
      modules: { dashboard: { ...VIEW_ONLY }, fevo: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: true, can_verify: false, can_export: true, scope: "all" } }
    },
    "Staff Member": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "own" },
        requisitions: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own" },
        staffHr: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own" },
        venueInventory: { can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false, can_verify: false, can_export: false, scope: "own" }
      }
    },
    "Attendance & Time Manager": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "own" },
        attendance: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: true, can_verify: true, can_export: true, scope: "all" },
        staffHr: { ...NO_ACCESS, can_view: false, scope: "own" },
        reports: { ...NO_ACCESS, can_view: false, scope: "own" },
        usersRoles: { ...NO_ACCESS, can_view: false, scope: "own" },
        notifications: { ...VIEW_ONLY, scope: "own" }
      }
    },
    "Attendance Officer": {
      modules: {
        dashboard: { ...NO_ACCESS, can_view: false, scope: "church" },
        attendance: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false, can_verify: true, can_export: true, scope: "church" },
        staffHr: { ...NO_ACCESS, can_view: false, scope: "church" },
        reports: { ...NO_ACCESS, can_view: false, scope: "church" },
        usersRoles: { ...NO_ACCESS, can_view: false, scope: "own" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    },
    "Global Auditor": {
      modules: Object.fromEntries(
        ALL_MODULES.map((m) => [
          m,
          m === "pastorAgenda" ? { ...NO_ACCESS, scope: "own" } : {
            can_view: true,
            can_create: false,
            can_edit: false,
            can_delete: false,
            can_approve: false,
            can_verify: false,
            can_release_resources: false,
            can_export: true,
            scope: "all"
          }
        ])
      )
    },
    Viewer: {
      modules: Object.fromEntries(
        ALL_MODULES.map((m) => [
          m,
          m === "pastorAgenda" ? { ...NO_ACCESS, scope: "own" } : {
            can_view: true,
            can_create: false,
            can_edit: false,
            can_delete: false,
            can_approve: false,
            can_verify: false,
            can_release_resources: false,
            can_export: true,
            scope: "all"
          }
        ])
      )
    },
    "Agenda Manager": {
      modules: {
        dashboard: { ...VIEW_ONLY, scope: "church" },
        pastorAgenda: { can_view: true, can_create: true, can_edit: true, can_delete: true, can_approve: false, can_verify: false, can_export: true, scope: "church" },
        notifications: { ...VIEW_ONLY, scope: "church" }
      }
    }
  };

  const LEGACY_PERMISSION_MAP = {
    counseling: "counseling",
    firstTimers: "firstTimers",
    followUp: "followUp",
    foundation: "foundation",
    foundation_teacher: "foundation",
    foundation_assistant: "foundation",
    foundation_rector: "foundation",
    foundation_coordinator: "foundation",
    finance: "finance",
    financeHead: "finance",
    financeOfficer: "finance",
    financeViewer: "finance",
    financeVerify: "finance",
    fevo: "fevo",
    fevoConfig: "fevo",
    fevoReports: "fevo",
    fevoAnalytics: "fevo",
    venueInventory: "venueInventory",
    venueInventoryRequests: "venueInventory",
    inventory: "venueInventory",
    venues: "venueInventory",
    maintenance: "venueInventory",
    checklists: "venueInventory",
    assignedEquipment: "venueInventory",
    cell: "cell",
    cell_ministry: "cellMinistry",
    cellMinistry: "cellMinistry",
    cell_reports: "cellReports",
    cellReports: "cellReports",
    cellEvaluation: "cellMinistry",
    churchReports: "alec",
    alecRegistration: "alec",
    alecScores: "alec",
    alec: "alec",
    alec_manager: "alec",
    finalValidation: "cellReports",
    reports: "reports",
    prisonMinistry: "prisonMinistry",
    ministryMaterials: "ministryMaterials",
    partnership: "partnership",
    partnerships: "partnership",
    media: "media",
    mediaTeam: "media",
    requisitions: "requisitions",
    requisitionsLeavesRoute: "requisitions",
    requisitionsNewRoute: "requisitions",
    requisitionsReceivedRoute: "requisitions",
    requisitionsReviewRoute: "requisitions",
    requisitionsPastoralRoute: "requisitions",
    requisitionsApprovedRoute: "requisitions",
    requisitionsRejectedRoute: "requisitions",
    requisitionsReleasedRoute: "requisitions",
    requisitionsReportsRoute: "requisitions",
    requisitionsHistoryRoute: "requisitions",
    requisitionsNew: "requisitions",
    requisitionsReceived: "requisitions",
    requisitionsReview: "requisitions",
    requisitionsPastoral: "requisitions",
    requisitionsApproved: "requisitions",
    requisitionsRejected: "requisitions",
    requisitionsReleased: "requisitions",
    requisitionsReports: "requisitions",
    requisitionsHistory: "requisitions",
    staffHr: "staffHr",
    attendance: "attendance",
    users: "usersRoles",
    access: "accessControl",
    pastoralCare: "pastoralCare",
    pastoral_care: "pastoralCare",
    pastorAgenda: "pastorAgenda",
    agenda: "pastorAgenda",
    firstTimers: "firstTimers",
    first_timers: "firstTimers",
    followUp: "followUp",
    follow_up: "followUp",
    foundation: "foundation",
    foundation_teacher: "foundation",
    foundation_assistant: "foundation",
    foundation_rector: "foundation",
    foundation_coordinator: "foundation",
    counseling: "counseling",
    sacraments: "sacraments"
  };

  function routeToModule(route) {
    if (!route) return "dashboard";
    // Pastor Valdemiro's national workspaces (dual-role separation).
    if (route === "nationalFoundation") return "foundation";
    if (route === "nationalPastoralCare") return "firstTimers";
    if (ROUTE_MODULE_MAP[route]) return ROUTE_MODULE_MAP[route];
    if (CELL_ROUTE_MODULES[route]) return CELL_ROUTE_MODULES[route];
    if (FEVO_ROUTE_MODULES[route]) return FEVO_ROUTE_MODULES[route];
    if (VENUE_ROUTE_MODULES[route]) return VENUE_ROUTE_MODULES[route];
    if (MEDIA_ROUTE_MODULES[route]) return MEDIA_ROUTE_MODULES[route];
    if (STAFF_HR_ROUTE_MODULES[route]) return STAFF_HR_ROUTE_MODULES[route];
    if (route.startsWith("venueInventory")) return "venueInventory";
    if (route.startsWith("fevo")) return "fevo";
    if (route.startsWith("media")) return "media";
    if (route.startsWith("staffHr")) return "staffHr";
    if (route.startsWith("foundation")) return "foundation";
    if (route.startsWith("sacraments")) return "sacraments";
    if (route.startsWith("counseling")) return "counseling";
    if (route.startsWith("cell")) return "cell";
    if (route.startsWith("finance")) return "finance";
    if (route.startsWith("reports")) return "reports";
    if (route.startsWith("partnership")) return "partnership";
    if (route.startsWith("pastorAgenda")) return "pastorAgenda";
    // Pastor Valdemiro's national workspaces (dual-role separation):
    // Foundation School is a department module; Pastoral Care entrance
    // is gated by the firstTimers pastoral-care funnel module.
    if (route === "nationalFoundation" || route === "nationalPastoralCare") return route === "nationalFoundation" ? "foundation" : "firstTimers";
    return route;
  }

  function emptyAccess() {
    return { module: "", ...NO_ACCESS, can_view_salary: false, can_review: false, can_forward: false, can_register_inventory: false };
  }

  function mergeAccess(base, override) {
    if (!override) return { ...base };
    return { ...base, ...override, module: base.module };
  }

  function legacyGrant(user, module) {
    const grants = user?.department_permissions || [];
    if (grants.includes("*")) return { ...FULL_ACCESS };

    const rawRole = user?.role || user?.role_name || user?.metadata?.role_name || user?.metadata?.role || "";
    const norm = normalizeRoleKey(rawRole);
    const isSingleCellRole = ["Cell Leader", "Cell Assistant", "Assistant Cell Leader", "Cell Follow-up Head"].includes(norm) ||
      Boolean(user?.cell_id && !["Cell Group Leader", "Cell Group Assistant", "Cell Group Follow-up Director", "Super Admin", "Main Pastor", "National Admin", "Church Admin", "Cell Ministry Head"].includes(norm));

    if (isSingleCellRole && module === "cell") {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: false,
        can_approve: false,
        can_verify: false,
        can_export: false,
        scope: "cell"
      };
    }

    if (["Cell Group Leader", "Cell Group Assistant", "Cell Group Follow-up Director"].includes(norm) && module === "cell") {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
        can_approve: true,
        can_verify: true,
        can_export: true,
        scope: "cell_group"
      };
    }

    if (module === "cellMinistry" && (grants.includes("cellMinistry") || grants.includes("cell_ministry"))) {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
        can_approve: true,
        can_verify: true,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : (user.assigned_department ? "department" : "church")
      };
    }
    if (module === "cellReports" && (grants.includes("cellReports") || grants.includes("cell_reports"))) {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
        can_approve: true,
        can_verify: true,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : (user.assigned_department ? "department" : "church")
      };
    }
    if (module === "cell" && (grants.includes("cell") || grants.includes("cellPortal") || grants.includes("cell_portal"))) {
      const isGroupScope = ["Cell Group Leader", "Cell Group Assistant", "Cell Group Follow-up Director"].includes(norm) || grants.includes("cellMinistry") || grants.includes("cellReports");
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: isGroupScope,
        can_approve: isGroupScope,
        can_verify: isGroupScope,
        can_export: isGroupScope,
        scope: user.can_view_all_churches ? "all" : (isGroupScope ? "cell_group" : "cell")
      };
    }
    if (module === "churchReports" && (grants.includes("churchReports") || grants.includes("cellChurchReports") || grants.includes("church_reports"))) {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: false,
        can_approve: true,
        can_verify: true,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : "church"
      };
    }
    if (module === "pastorsDirectory" && (grants.includes("pastorsDirectory") || grants.includes("members"))) {
      return {
        can_view: true,
        can_create: false,
        can_edit: false,
        can_delete: false,
        can_approve: false,
        can_verify: false,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : "church"
      };
    }
    if (module === "aiReports" && (grants.includes("aiReports") || grants.includes("reports"))) {
      return {
        can_view: true,
        can_create: true,
        can_edit: false,
        can_delete: false,
        can_approve: false,
        can_verify: false,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : "church"
      };
    }
    if (module === "alec" && (grants.includes("alec") || grants.includes("alecRegistration") || grants.includes("alecScores") || grants.includes("alec_manager"))) {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
        can_approve: true,
        can_verify: false,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : (user.assigned_department ? "department" : "church")
      };
    }
    if (module === "cell" && grants.includes("cell")) {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
        can_approve: true,
        can_verify: true,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : (user.assigned_department ? "department" : "church")
      };
    }
    if (["firstTimers", "followUp", "foundation", "sacraments", "counseling"].includes(module) && (grants.includes("pastoralCare") || grants.includes("pastoral_care"))) {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
        can_approve: true,
        can_verify: true,
        can_export: true,
        scope: user.can_view_all_churches ? "all" : (user.assigned_department ? "department" : "church"),
        ...(module === "counseling" ? {
          can_assign_counselor: true,
          can_schedule_counseling: true,
          can_write_counseling_feedback: true,
          can_view_sensitive_counseling_notes: true,
          can_refer_to_pastor: true,
          can_create_follow_up_from_counseling: true
        } : {})
      };
    }
    if (grants.includes(module)) {
      return {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
        can_approve: grants.includes("*") || module === "fevo" || module === "cellMinistry" || module === "cellReports" || module === "alec",
        can_verify: grants.includes("financeVerify") || grants.includes("financeHead") || module === "cellReports",
        can_export: true,
        scope: user.can_view_all_churches ? "all" : user.assigned_department ? "department" : "church"
      };
    }
    const keys = Object.entries(LEGACY_PERMISSION_MAP)
      .filter(([, mod]) => mod === module)
      .map(([key]) => key);
    if (keys.some((key) => grants.includes(key))) {
      return {
        can_view: true,
        can_create: grants.includes("*") || (module === "finance" && grants.includes("financeHead")) || module === "cellMinistry" || module === "cellReports" || module === "alec",
        can_edit: grants.includes("*") || grants.some((g) => keys.includes(g)),
        can_delete: grants.includes("*") || module === "cellMinistry" || module === "cellReports" || module === "alec",
        can_approve: grants.includes("*") || grants.includes("financeHead") || grants.includes("financeVerify") || module === "fevo" || module === "cellMinistry" || module === "cellReports" || module === "alec",
        can_verify: grants.includes("financeVerify") || grants.includes("financeHead") || module === "cellReports",
        can_export: true,
        scope: user.can_view_all_churches ? "all" : user.assigned_department ? "department" : "church"
      };
    }
    return null;
  }

  const EXPLICIT_DENIED_MODULES = {
    alec_manager: new Set(["dashboard", "finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "fevo", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media", "reports", "members", "firstTimers", "followUp"]),
    "ALEC Coordinator": new Set(["dashboard", "finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "fevo", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media", "reports", "members", "firstTimers", "followUp"]),
    pastoral_care_rector: new Set(["dashboard", "churches", "members", "fevo", "cell", "cellMinistry", "cellReports", "alec", "finance", "publicGiving", "requisitions", "venueInventory", "staffHr", "usersRoles", "accessControl", "auditLogs", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Pastoral Care Rector": new Set(["dashboard", "churches", "members", "fevo", "cell", "cellMinistry", "cellReports", "alec", "finance", "publicGiving", "requisitions", "venueInventory", "staffHr", "usersRoles", "accessControl", "auditLogs", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Reitor de Cuidados Pastorais": new Set(["dashboard", "churches", "members", "fevo", "cell", "cellMinistry", "cellReports", "alec", "finance", "publicGiving", "requisitions", "venueInventory", "staffHr", "usersRoles", "accessControl", "auditLogs", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Cell Leader": new Set(["finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Cell Assistant": new Set(["finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Assistant Cell Leader": new Set(["finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Cell Follow-up Head": new Set(["finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Cell Group Leader": new Set(["finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Cell Group Assistant": new Set(["finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Cell Group Follow-up Director": new Set(["finance", "staffHr", "requisitions", "usersRoles", "accessControl", "auditLogs", "churches", "counseling", "foundation", "venueInventory", "sacraments", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    "Finance Head": new Set(["staffHr", "usersRoles", "accessControl"]),
    "Finance Officer": new Set(["staffHr", "usersRoles", "accessControl", "auditLogs"]),
    "HR Manager": new Set(["finance", "requisitions", "usersRoles", "accessControl", "auditLogs"]),
    "Requisition Officer": new Set(["finance", "staffHr", "usersRoles", "accessControl", "auditLogs"]),
    "Staff Member": new Set(["finance", "reports", "usersRoles", "accessControl", "auditLogs"]),
    "Venue Manager": new Set(["dashboard", "reports", "churches", "members", "firstTimers", "followUp", "foundation", "sacraments", "counseling", "fevo", "finance", "publicGiving", "staffHr", "usersRoles", "accessControl", "auditLogs", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"]),
    venue_manager: new Set(["dashboard", "reports", "churches", "members", "firstTimers", "followUp", "foundation", "sacraments", "counseling", "fevo", "finance", "publicGiving", "staffHr", "usersRoles", "accessControl", "auditLogs", "prisonMinistry", "ministryMaterials", "programs", "partnership", "media"])
  };

  function normalizeRoleKey(role) {
    const r = String(role || "").toLowerCase().trim();
    // Dual-role long titles ("Pastor da Igreja Local & Reitor Nacional…",
    // "Local Church Pastor & National Rector…") must stay Church Pastor —
    // matching on "reitor" here would demote the account out of the
    // pastor shell (see Valdemiro dual-role handling in dashboard.js).
    if (r.includes("church pastor") || r.includes("pastor da igreja")) return "Church Pastor";
    if (r === "global_auditor" || r === "global auditor" || r === "auditor" || r === "auditor geral" || r === "auditor_geral" || r === "viewer" || r === "visualizador" || r === "observador") {
      return "Global Auditor";
    }
    if (r === "venue_manager" || r === "venue manager" || r === "gestor de património & instalações" || r === "gestor de patrimonio e instalacoes" || r === "gestor de patrimonio") {
      return "Venue Manager";
    }
    if (r === "pastoral_care_rector" || r === "pastoral care rector" || r === "reitor de cuidados pastorais" || r === "reitor" || r === "rector" || r === "pastoral_care" || r === "pastoral care" || r === "cuidados pastorais") {
      return "pastoral_care_rector";
    }
    if (r === "alec_manager" || r === "alec manager" || r === "alec coordinator" || r === "alec_coordinator") {
      return "alec_manager";
    }
    if (r === "super_admin" || r === "super admin") return "Super Admin";
    if (r === "main_pastor" || r === "main pastor") return "Main Pastor";
    if (r === "cell_leader" || r === "cell leader" || r === "líder de célula" || r === "lider de celula" || r === "lider da celula" || r === "líder da célula") return "Cell Leader";
    if (r === "cell_assistant" || r === "cell assistant" || r === "assistant cell leader" || r === "assistant_cell_leader" || r === "assistente de célula" || r === "assistente de celula") return "Cell Assistant";
    if (r === "cell_ministry_head" || r === "cell ministry head" || r === "head of cell reports and cell ministry" || r === "chefe do ministério de células" || r === "chefe do ministerio de celulas" || r === "chefe de células" || r === "chefe de celulas" || r === "responsável de células" || r === "responsavel de celulas" || r === "coordenador de células" || r === "coordenador de celulas") return "Cell Ministry Head";
    if (r === "cell_ministry_reviewer" || r === "cell ministry reviewer" || r === "revisor de células" || r === "revisor de celulas") return "Cell Ministry Reviewer";
    if (r === "cell_follow_up_head" || r === "cell follow-up head" || r === "cell followup head" || r === "responsável de follow-up da célula" || r === "responsavel de follow-up da celula" || r === "responsável de follow-up" || r === "responsavel de follow-up") return "Cell Follow-up Head";
    if (r === "cell_group_leader" || r === "cell group leader" || r === "líder de grupo de células" || r === "lider de grupo de celulas" || r === "lider de grupo" || r === "líder de grupo" || r === "cell group coordinator" || r === "coordenador de grupo de células") return "Cell Group Leader";
    if (r === "cell_group_assistant" || r === "cell group assistant" || r === "assistente de grupo de células" || r === "assistente de grupo" || r === "assistente do grupo" || r === "assistente de celulas de grupo") return "Cell Group Assistant";
    if (r === "cell_group_followup_director" || r === "cell group followup director" || r === "cell_group_follow_up_director" || r === "cell group follow-up director" || r === "director(a) de seguimento do grupo" || r === "diretor(a) de seguimento do grupo" || r === "director de seguimento do grupo" || r === "directora de seguimento do grupo" || r === "director(a) de acompanhamento do grupo" || r === "diretor(a) de acompanhamento do grupo" || r === "director de acompanhamento do grupo" || r === "directora de acompanhamento do grupo" || r === "responsável de seguimento do grupo" || r === "responsavel de seguimento do grupo") return "Cell Group Follow-up Director";
    if (r === "counseling_head" || r === "counseling head" || r === "head de aconselhamento") return "Counseling Head";
    if (r === "counselor" || r === "conselheiro") return "Counselor";
    if (r === "follow_up_coordinator" || r === "follow-up coordinator" || r === "coordenador de acompanhamento") return "Follow-Up Coordinator";
    if (r === "attendance & time manager" || r === "attendance_time_manager" || r === "attendance manager" || r === "gestor de assiduidade & ponto" || r === "gestor de assiduidade e ponto" || r === "gestor de assiduidade") return "Attendance & Time Manager";
    if (r === "attendance officer" || r === "attendance_officer" || r === "oficial de assiduidade & ponto" || r === "oficial de assiduidade e ponto" || r === "oficial de assiduidade") return "Attendance Officer";
    if (
      r === "f.e.v.o coordinator" ||
      r === "fevo coordinator" ||
      r === "fevo_coordinator" ||
      r === "f.e.v.o_coordinator" ||
      r === "f.e.v.o head" ||
      r === "fevo head" ||
      r === "head of fevo" ||
      r === "head of f.e.v.o" ||
      r === "coordenador f.e.v.o" ||
      r === "coordenadora f.e.v.o" ||
      r === "coordenador fevo" ||
      r === "coordenadora fevo" ||
      r === "chefe f.e.v.o" ||
      r === "chefe de fevo"
    ) return "F.E.V.O Coordinator";
    return role;
  }
  const normalizeRole = normalizeRoleKey;

  function isExplicitlyDenied(user, module) {
    if (!user || !module) return false;
    const grants = user.department_permissions || [];
    const roleId = String(user.role_id || "").toLowerCase();
    const normRole = normalizeRoleKey(user.role || user.role_name || user.metadata?.role_name || user.metadata?.role || "");
    const isFollowupDirector = roleId === "fe947228-39a1-4d1a-a483-750070fb3c26" || normRole === "Cell Group Follow-up Director";
    if (isFollowupDirector && ["staffLeaves", "pastoralCare", "firstTimers", "followUp", "foundation", "sacraments", "counseling"].includes(module)) {
      return true;
    }
    // This group assignment is intentionally limited to follow-up work. Old broad
    // grants must not restore access to cell reporting or cell-ministry reports.
    if (isFollowupDirector && (module === "cellReports" || module === "cellMinistry")) {
      return true;
    }
    if (grants.includes("*")) return false;
    if (grants.includes(module)) return false;
    if (LEGACY_PERMISSION_MAP[module] && grants.includes(LEGACY_PERMISSION_MAP[module])) return false;
    for (const g of grants) {
      if (LEGACY_PERMISSION_MAP[g] === module || ROUTE_MODULE_MAP[g] === module) return false;
    }
    if (module === "cellMinistry" && (grants.includes("cellMinistry") || grants.includes("cell_ministry"))) return false;
    if (module === "cellReports" && (grants.includes("cellReports") || grants.includes("cell_reports"))) return false;
    if (module === "alec" && (grants.includes("alec") || grants.includes("alecRegistration") || grants.includes("alecScores") || grants.includes("alec_manager") || grants.includes("cell"))) return false;
    if (module === "cell" && grants.includes("cell")) return false;
    if (module === "fevo" && (grants.includes("fevo") || grants.includes("fevoConfig") || grants.includes("fevoReports") || grants.includes("fevoAnalytics"))) return false;
    if (module === "foundation" && (grants.includes("foundation_teacher") || grants.includes("foundation_assistant") || grants.includes("foundation"))) return false;
    if (module === "followUp" && (grants.includes("followUp") || grants.includes("follow_up"))) return false;
    if (module === "reports" && (grants.includes("reports") || grants.includes("reports_viewer"))) return false;
    if (module === "firstTimers" && (grants.includes("firstTimers") || grants.includes("first_timers"))) return false;
    if (module === "programs" && grants.includes("programs")) return false;
    if (module === "prisonMinistry" && (grants.includes("prisonMinistry") || grants.includes("cellPrison"))) return false;
    if (module === "ministryMaterials" && (grants.includes("ministryMaterials") || grants.includes("cellMaterials"))) return false;
    if (module === "media" && (grants.includes("media") || grants.includes("mediaTeam"))) return false;
    if (module === "counseling" && grants.includes("counseling")) return false;
    if (module === "sacraments" && grants.includes("sacraments")) return false;
    if (module === "venueInventory" && (grants.includes("venueInventory") || grants.includes("inventory") || grants.includes("venues"))) return false;
    if (module === "finance" && (grants.includes("finance") || grants.includes("financeHead") || grants.includes("financeOfficer"))) return false;
    if (module === "staffHr" && grants.includes("staffHr")) return false;
    if (module === "requisitions" && grants.includes("requisitions")) return false;
    const rawRole = user.role || user.role_name || "";
    const norm = normalizeRoleKey(rawRole);
    return Boolean(EXPLICIT_DENIED_MODULES[norm]?.has(module) || EXPLICIT_DENIED_MODULES[rawRole]?.has(module));
  }

  function resolveModuleAccess(user, module) {
    if (!user || !module) return emptyAccess();
    const base = { module, ...NO_ACCESS };

    if (isExplicitlyDenied(user, module)) {
      return base;
    }

    const rNorm = String(user.role || user.role_name || "").trim().toLowerCase();
    const userEmail = String(user.email || "").trim().toLowerCase();
    if ((user.department_permissions || []).includes("*") || user.role === "Super Admin" || rNorm === "super_admin" || rNorm === "super admin") {
      return { module, ...FULL_ACCESS, can_view_salary: true, can_review: true, can_forward: true, can_register_inventory: true };
    }
    if (rNorm === "main pastor" || rNorm === "group pastor") {
      // Main/Group Pastor: honour the explicit module list set in Users &
      // Roles (department_permissions). Not listed = hidden. Accounts with
      // no explicit list (legacy/seed) keep the previous full access.
      const grants = Array.isArray(user.department_permissions) ? user.department_permissions.filter(Boolean) : [];
      if (grants.length && !grants.includes("*")) {
        if (module === "dashboard" || module === "feedback" || module === "notifications" || grants.includes(module)) {
          return { module, ...FULL_ACCESS, can_view_salary: true, can_review: true, can_forward: true, can_register_inventory: true };
        }
        return base;
      }
      return { module, ...FULL_ACCESS, can_view_salary: true, can_review: true, can_forward: true, can_register_inventory: true };
    }
    const userNameLower = String(user.name || user.full_name || "").trim().toLowerCase();
    const isClarissaHq = userEmail === "requisitions@embaixadadecristo.org" || userEmail === "clarissa@embaixadadecristo.org" || userEmail === "requisicoes@embaixadadecristo.org" || userEmail === "pastora.clarissa@embaixadadecristo.org" || userNameLower.includes("clarissa") || userNameLower.includes("clarrissa");
    if (isClarissaHq && (module === "requisitions" || module === "venueInventory")) {
      return { module, ...FULL_ACCESS, can_delete: false, can_review: true, can_forward: true, can_release_resources: true, can_register_inventory: true, scope: "department_church" };
    }

    if (module === "notifications") {
      return { module, ...VIEW_ONLY, scope: user.can_view_all_churches ? "all" : user.assigned_department ? "department" : "church" };
    }

    if (module === "attendance") {
      // Explicit module lists win: attendance requires an 'attendance' grant.
      const attGrants = Array.isArray(user.department_permissions) ? user.department_permissions.filter(Boolean) : [];
      if (attGrants.length && !attGrants.includes("*") && !attGrants.includes("attendance")) return base;
      return { module, ...FULL_ACCESS, can_view: true, can_create: true, can_edit: true, can_delete: true, can_export: true, scope: "all" };
    }

    const rawRole = user.role || user.role_name || user.metadata?.role_name || user.metadata?.role || "";
    const roleKey = normalizeRoleKey(rawRole);
    const roleTemplate = ROLE_TEMPLATES[roleKey] || ROLE_TEMPLATES[rawRole];
    const explicitDeptPerms = Array.isArray(user.department_permissions) ? user.department_permissions.filter(Boolean) : [];
    const hasStrictExplicitPerms = explicitDeptPerms.length > 0 && !explicitDeptPerms.includes("*");
    const isGlobalOrPastorRole = ["Super Admin", "Main Pastor", "National Admin", "Church Admin", "Church Pastor"].includes(roleKey);
    const isUniversalModule = ["dashboard", "feedback", "portalPosts", "notifications", "staffLeaves"].includes(module);
    const legacy = legacyGrant(user, module);
    const explicit = Array.isArray(user.permissions) ? user.permissions.find((p) => p.module === module) : null;

    let access = base;
    if (roleTemplate?.modules?.[module]) {
      // Enforce Users & Roles module lists: when a user has an explicit
      // department_permissions list, the role template must not grant
      // modules outside it (universal modules and per-user explicit
      // permission entries excepted). No list = template applies as before.
      if (!hasStrictExplicitPerms || isUniversalModule || legacy || explicit) {
        access = mergeAccess(base, roleTemplate.modules[module]);
      }
    }

    if (explicit) {
      if (explicit.override) {
        return {
          ...mergeAccess(base, explicit),
          module,
          scope: user.can_view_all_churches ? "all" : (explicit.scope || "church")
        };
      }
      access = mergeAccess(access, explicit);
    }

    if (legacy) {
      access = {
        module,
        can_view: Boolean(access.can_view || legacy.can_view),
        can_create: Boolean(access.can_create || legacy.can_create),
        can_edit: Boolean(access.can_edit || legacy.can_edit),
        can_delete: Boolean(access.can_delete || legacy.can_delete),
        can_approve: Boolean(access.can_approve || legacy.can_approve),
        can_verify: Boolean(access.can_verify || legacy.can_verify),
        can_release_resources: Boolean(access.can_release_resources || legacy.can_release_resources),
        can_export: Boolean(access.can_export || legacy.can_export),
        scope: (user?.can_view_all_churches === false || user?.scope === "church")
          ? "church"
          : ((access.scope === "all" || legacy.scope === "all" || user.can_view_all_churches) ? "all" : (legacy.scope || access.scope || "church"))
      };
    }

    if (user?.can_view_all_churches) {
      access.scope = "all";
    } else if (user?.can_view_all_churches === false || user?.scope === "church") {
      if (access.scope === "all" || access.scope === "national") {
        access.scope = "church";
      }
    }

    if (access.can_view || access.can_create || access.can_edit) {
      access.module = module;
      return access;
    }

    return base;
  }

  function canViewRoute(user, route) {
    if (["cellReceivedReports", "cellWeeklyReport"].includes(route) && isCellReportSubmitterRole(user)) return false;
    const module = routeToModule(route);
    return resolveModuleAccess(user, module).can_view;
  }

  function isCellReportSubmitterRole(user) {
    if (!user) return false;
    const role = normalizeRoleKey(user.role || user.role_name || user.metadata?.role_name || user.metadata?.role || "");
    return ["Cell Leader", "Cell Assistant", "Cell Follow-up Head", "Cell Group Leader", "Cell Group Assistant", "Cell Group Follow-up Director"].includes(role) ||
      String(user.role_id || "").toLowerCase() === "fe947228-39a1-4d1a-a483-750070fb3c26";
  }

  function canViewModule(user, module) {
    return Boolean(resolveModuleAccess(user, module).can_view);
  }

  function canAccessTab(user, module, tab) {
    const access = resolveModuleAccess(user, module);
    if (!access.can_view) return false;
    if (!tab) return true;
    const financeSensitiveTabs = new Set(["partners", "exports"]);
    const financeVerificationTabs = new Set(["verification", "approvedRequisitions"]);
    const staffSensitiveTabs = new Set(["salaries", "performance", "documents"]);
    const requisitionApprovalTabs = new Set(["review", "pastoral", "approved"]);
    const requisitionFinanceTabs = new Set(["released"]);
    const requisitionReportTabs = new Set(["reports", "history"]);
    const foundationTeacherTabs = new Set(["overview", "enrolments", "classes", "students", "lessons", "onlineTests", "soulWinning", "finalExam", "teachers", "graduation", "reports"]);
    const foundationAssistantTabs = new Set(["overview", "enrolments", "classes", "students", "lessons", "onlineTests", "soulWinning", "finalExam", "teachers", "graduation", "reports"]);
    if (module === "finance" && financeSensitiveTabs.has(tab)) return Boolean(access.can_export || access.can_verify || access.can_approve);
    if (module === "finance" && financeVerificationTabs.has(tab)) return Boolean(access.can_verify || access.can_approve || access.can_release_resources);
    if (module === "staffHr" && staffSensitiveTabs.has(tab)) return Boolean(access.can_view_salary || access.can_edit || access.can_approve);
    if (module === "requisitions" && requisitionApprovalTabs.has(tab)) return Boolean(access.can_approve || access.can_verify || access.can_review || access.can_forward);
    if (module === "requisitions" && requisitionFinanceTabs.has(tab)) return Boolean(access.can_release_resources || access.can_verify);
    if (module === "requisitions" && requisitionReportTabs.has(tab)) return Boolean(access.can_export || access.can_approve || access.can_verify);
    if (module === "requisitions" && tab === "leaves") {
      if (window.CEStaffLeaves && typeof window.CEStaffLeaves.isStaffUser === "function") {
        return window.CEStaffLeaves.isStaffUser(user) || window.CEStaffLeaves.canDecideLeave(user);
      }
      return ["Super Admin", "Main Pastor", "HR Manager", "Department Head", "Staff Member"].includes(user?.role || "");
    }
    const isPastoralRector = user?.role === "pastoral_care_rector" || user?.role === "Pastoral Care Rector" || user?.role === "Reitor de Cuidados Pastorais" || String(user?.role || "").toLowerCase().includes("reitor") || String(user?.role || "").toLowerCase().includes("rector") || (user?.department_permissions || []).includes("pastoralCare") || (user?.department_permissions || []).includes("pastoral_care");
    if (module === "foundation" && (isPastoralRector || user?.role === "Foundation Teacher" || (user?.department_permissions || []).includes("foundation_teacher") || (user?.department_permissions || []).includes("foundation"))) return foundationTeacherTabs.has(tab);
    if (module === "foundation" && (user?.role === "Foundation Assistant" || (user?.department_permissions || []).includes("foundation_assistant"))) return foundationAssistantTabs.has(tab);
    return true;
  }

  function isReadOnlyUser(user) {
    if (!user) return false;
    const r = String(user.role || user.role_name || "").toLowerCase().trim();
    return Boolean(
      user.is_read_only ||
      user.read_only ||
      user.metadata?.is_read_only ||
      r === "viewer" ||
      r === "visualizador" ||
      r === "auditor" ||
      r === "auditor geral" ||
      r === "auditor_geral" ||
      r === "global auditor" ||
      r === "global_auditor" ||
      r === "observador" ||
      r === "observador geral"
    );
  }

  function canPerformAction(user, module, action) {
    if (isReadOnlyUser(user)) {
      if (action === "view" || action === "viewSubmission" || action === "viewProfile" || action === "export") return true;
      return false;
    }
    const access = resolveModuleAccess(user, module);
    const map = {
      view: "can_view",
      viewSubmission: "can_view",
      add: "can_create",
      create: "can_create",
      edit: "can_edit",
      delete: "can_delete",
      deletePublicSubmission: "can_delete",
      approve: "can_approve",
      reject: "can_approve",
      verify: "can_verify",
      rejectGroup: "can_verify",
      verifyGroup: "can_verify",
      releaseResources: "can_release_resources",
      partialPayment: "can_release_resources",
      markPaid: "can_release_resources",
      export: "can_export",
      status: "can_edit",
      moveChurch: "can_edit",
      followup: "can_edit",
      updateReport: "can_edit",
      enrollFoundation: "can_edit",
      convertToMember: "can_create"
    };
    if (action === "sendToInventory") return Boolean(access.can_approve || access.can_verify || access.can_edit);
    if (action === "markClass" || action === "score") return Boolean(access.can_edit || access.can_approve);
    if (module === "media" && action === "delete") {
      if (access.can_delete || access.can_edit || access.can_create || access.can_manage_media_team) return true;
      const r = String(user?.role || "").toLowerCase();
      if (r.includes("admin") || r.includes("media") || r.includes("pastor") || r.includes("head") || r.includes("director") || r.includes("supervisor")) return true;
    }
    if (module === "finance" && (action === "delete" || action === "deletePublicSubmission")) {
      if (access.can_delete || access.can_edit || access.can_create || access.can_verify) return true;
      const r = String(user?.role || "").toLowerCase();
      if (r.includes("admin") || r.includes("finance") || r.includes("pastor") || r.includes("head") || r.includes("super")) return true;
    }
    const key = map[action] || "can_view";
    return Boolean(access[key]);
  }

  function getUserScope(user, module = "dashboard") {
    if ((user?.department_permissions || []).includes("*")) return "all";
    const access = resolveModuleAccess(user, module);
    if (access.scope) return access.scope;
    if (user?.can_view_all_churches) return "national";
    if (user?.assigned_department || user?.department_ids?.length) return "department";
    return "church";
  }

  const CANONICAL_CHURCH_MAP = {
    "church-hq": "a1111111-1111-4111-8111-111111111101",
    "church-matola": "a1111111-1111-4111-8111-111111111102",
    "church-khongolote": "a1111111-1111-4111-8111-111111111103",
    "church-beira": "a1111111-1111-4111-8111-111111111104",
    "church-nampula": "a1111111-1111-4111-8111-111111111105",
    "church-choupal": "a1111111-1111-4111-8111-111111111106",
    "church-virtual": "a1111111-1111-4111-8111-111111111107",
    "a1111111-1111-4111-8111-111111111101": "a1111111-1111-4111-8111-111111111101",
    "a1111111-1111-4111-8111-111111111102": "a1111111-1111-4111-8111-111111111102",
    "a1111111-1111-4111-8111-111111111103": "a1111111-1111-4111-8111-111111111103",
    "a1111111-1111-4111-8111-111111111104": "a1111111-1111-4111-8111-111111111104",
    "a1111111-1111-4111-8111-111111111105": "a1111111-1111-4111-8111-111111111105",
    "a1111111-1111-4111-8111-111111111106": "a1111111-1111-4111-8111-111111111106",
    "a1111111-1111-4111-8111-111111111107": "a1111111-1111-4111-8111-111111111107"
  };

  function recordMatchesScope(record, user, module = "dashboard") {
    const scope = getUserScope(user, module);
    if (!record || !user) return false;
    const rawUserRole = user.role || user.role_name || user.metadata?.role_name || user.metadata?.role || "";
    const normalizedRole = normalizeRoleKey(rawUserRole);
    const userEmail = String(user.email || "").toLowerCase();
    const isEduarda = userEmail === "eduardapaula.jm@gmail.com" || userEmail.includes("eduarda") || String(user.name || user.full_name || "").toLowerCase().includes("eduarda");
    const isCellMinistryHead = normalizedRole === "Cell Ministry Head" || isEduarda || (user.department_permissions || []).includes("cellMinistryHead");
    const isFevoHead = normalizedRole === "F.E.V.O Coordinator" || userEmail === "fevo@embaixadadecristo.org" || user.id === "2679bb79-f73b-4bbc-99e2-5f0e88942846";
    const isNationalAlecHead = (normalizedRole === "alec_manager" || userEmail === "alec@embaixadadecristo.org" || user.id === "bd91b99f-362f-4eb1-8e5c-c4b125065c8b") && (user.can_view_all_churches === true || user.scope === "all" || userEmail === "alec@embaixadadecristo.org");
    // Pastor Valdemiro Machava: national Foundation School Director + Head
    // of Pastoral Care, but his local-church work (members, cells,
    // finance, church profile) stays scoped to E.C. Maxaquene. The
    // national modules are unscoped here only — everything else falls
    // through to his church scope below.
    const isValdemiroNational = (userEmail === "p.care@embaixadadecristo.org" || userEmail === "valdemiro.machava@embaixadadecristo.org" || userEmail === "pastoralcare@embaixadadecristo.org" || user.id === "38ee3dab-c172-4d78-97a9-aa76c554ce63" || user.dual_role === true) &&
      ["pastoralCare", "firstTimers", "followUp", "foundation", "sacraments", "counseling", "reports"].includes(module);

    if (isValdemiroNational) return true;
    if (["all", "national"].includes(scope) || user.can_view_all_churches || isNationalAlecHead || user.role === "Super Admin" || (user.department_permissions || []).includes("*") || (isCellMinistryHead && user.can_view_all_churches !== false && user.scope !== "church" && ["cell", "cellMinistry", "cellReports", "cellGroups", "cellCellsList", "reports", "members"].includes(module)) || (isFevoHead && user.can_view_all_churches !== false && user.scope !== "church" && ["fevo", "reports"].includes(module))) return true;

    if (module === "foundation") {
      const userChurch = user.church_id || user.churchId;
      const canonUserChurch = CANONICAL_CHURCH_MAP[userChurch] || userChurch;
      const recordChurch = record.church_id || record.igreja_id || record.recipient_church_id || record.igreja || record.church;
      if (!recordChurch) return true;
      const canonRecordChurch = CANONICAL_CHURCH_MAP[recordChurch] || recordChurch;
      return recordChurch === userChurch || canonRecordChurch === canonUserChurch;
    }

    const isCellLeader = !isCellMinistryHead && !isNationalAlecHead && (["Cell Leader", "Cell Assistant", "Assistant Cell Leader", "Cell Follow-up Head"].includes(normalizedRole) ||
      Boolean(user.cell_id && !["Cell Group Leader", "Cell Group Assistant", "Cell Group Follow-up Director", "Super Admin", "Main Pastor", "National Admin", "Church Admin", "Cell Ministry Head", "ALEC Manager", "alec_manager"].includes(normalizedRole)));
    const isCellGroupLeader = !isCellLeader && ["Cell Group Leader", "Cell Group Assistant", "Cell Group Follow-up Director"].includes(normalizedRole);
    const hasCellDeptGrant = isCellMinistryHead || (!isCellLeader && !isCellGroupLeader && (user.department_permissions || []).some((p) => ["cellMinistry", "cell_ministry", "cellMinistryHead", "cellReports", "alec", "*"].includes(p)));
    if (isCellLeader && (module === "members" || module === "cell" || module === "cellReports" || scope === "cell" || scope === "own")) {
      const authorizedCells = new Set([
        ...(user.assigned_cells || []),
        user.cell_id,
        user.cellId
      ].filter(Boolean).map((v) => String(v).trim().toLowerCase()));
      const userCellName = String(user.cell_name || user.metadata?.cell_name || "").trim().toLowerCase();
      if (userCellName) authorizedCells.add(userCellName);
      if (!authorizedCells.size) return false;
      const recordCellId = String(record.cell_id || record.cellId || record.celula_id || record.id || "").trim().toLowerCase();
      const recordCellName = String(record.cell_name || record.celula || record.name || record.nome || "").trim().toLowerCase();
      return (recordCellId && authorizedCells.has(recordCellId)) || (recordCellName && authorizedCells.has(recordCellName));
    }
    if (!hasCellDeptGrant && (scope === "cell" || (isCellLeader && (module === "members" || module === "cell")))) {
      const authorizedCells = new Set([
        ...(user.assigned_cells || []),
        user.cell_id,
        user.cellId
      ].filter(Boolean).map((v) => String(v).trim().toLowerCase()));
      const recordCellId = String(record.cell_id || record.cellId || record.celula_id || "").trim().toLowerCase();
      const recordCellName = String(record.cell_name || record.celula || record.name || record.nome || "").trim().toLowerCase();
      if (!authorizedCells.size) return false;
      return (recordCellId && authorizedCells.has(recordCellId)) || (recordCellName && authorizedCells.has(recordCellName));
    }
    if (!hasCellDeptGrant && (scope === "cell_group" || ((isCellGroupLeader || isCellLeader) && module === "fevo") || (isCellGroupLeader && (module === "members" || module === "cell")))) {
      const isFevoWeeklyConfig = module === "fevo" && record && !record.group_id && !record.cell_group_id && !record.group_name && !record.cell_group_name && !record.activity_type && (record.team_a_activity !== undefined || record.semana_inicio !== undefined);
      if (!isFevoWeeklyConfig) {
        const authorizedGroups = new Set([
          ...(user.assigned_cell_groups || []),
          ...(user.metadata?.assigned_cell_groups || []),
          user.cell_group_id,
          user.cellGroupId,
          user.metadata?.cell_group_id
        ].filter(Boolean).map((v) => String(v).trim().toLowerCase()));
        const userGroupName = String(user.cell_group_name || user.group_name || user.metadata?.cell_group_name || "").trim().toLowerCase();
        if (userGroupName) authorizedGroups.add(userGroupName);
        if (!authorizedGroups.size && user.cell_id && typeof window !== "undefined" && Array.isArray(window.state?.cells)) {
          const uc = window.state.cells.find((c) => c && String(c.id) === String(user.cell_id));
          if (uc?.cell_group_id || uc?.group_id) authorizedGroups.add(String(uc.cell_group_id || uc.group_id).trim().toLowerCase());
          if (uc?.cell_group_name || uc?.group_name) authorizedGroups.add(String(uc.cell_group_name || uc.group_name).trim().toLowerCase());
        }
        if (authorizedGroups.has("6848362c-cc01-4faa-b162-d4a347f47950") || authorizedGroups.has("diamantes")) {
          authorizedGroups.add("6848362c-cc01-4faa-b162-d4a347f47950");
          authorizedGroups.add("d1a00000-0000-4000-8000-000000000001");
          authorizedGroups.add("diamantes");
          authorizedGroups.add("diamantes main");
        }
        if (authorizedGroups.has("ca09a22f-c4c0-48e7-b6d5-7240db57cfed") || authorizedGroups.has("121ae827-dc37-480c-8737-4733de33b7b9") || authorizedGroups.has("royal sisters") || authorizedGroups.has("royal sister")) {
          authorizedGroups.add("ca09a22f-c4c0-48e7-b6d5-7240db57cfed");
          authorizedGroups.add("121ae827-dc37-480c-8737-4733de33b7b9");
          authorizedGroups.add("royal sisters");
          authorizedGroups.add("royal sister");
        }
        const recordGroupId = String(record.cell_group_id || record.cellGroupId || record.group_id || record.grupo_id || "").trim().toLowerCase();
        const recordGroupName = String(record.cell_group_name || record.group_name || "").trim().toLowerCase();
        if (!authorizedGroups.size) return false;
        return (recordGroupId && authorizedGroups.has(recordGroupId)) || (recordGroupName && authorizedGroups.has(recordGroupName));
      }
    }
    if (scope === "own") {
      const staffName = user.assigned_staff_name || user.name;
      return record.user_id === user.id ||
        record.requested_by_user_id === user.id ||
        record.created_by_user_id === user.id ||
        record.created_by === user.name ||
        record.requested_by_name === user.name ||
        record.assigned_to === user.name ||
        record.full_name === staffName ||
        record.nome_completo === staffName;
    }
    if (scope === "department") {
      const deptIds = new Set(user.department_ids || []);
      const deptNames = new Set([...(user.department_names || []), user.assigned_department].filter(Boolean).map((v) => String(v).toLowerCase()));
      const recordDeptId = record.department_id || record.recipient_department_id || record.departamento_id;
      const recordDeptName = String(record.department_name || record.departamento || record.department || record.departamento_responsavel || "").toLowerCase();
      if ((recordDeptId && deptIds.has(recordDeptId)) || (recordDeptName && deptNames.has(recordDeptName))) return true;
      if (recordDeptId || recordDeptName) return false;
      // Fall through to church scoping if the record has no specific departmental tag
    }
    const userChurch = user.church_id || user.churchId;
    const canonUserChurch = CANONICAL_CHURCH_MAP[userChurch] || userChurch;
    let recordChurch = record.church_id || record.igreja_id || record.recipient_church_id || record.igreja || record.church;
    if (!recordChurch && typeof window !== "undefined" && window.state) {
      const gid = record.cell_group_id || record.cellGroupId || record.grupo_id;
      const cid = record.cell_id || record.cellId || record.celula_id;
      if (gid && Array.isArray(window.state.cellGroups)) {
        const g = window.state.cellGroups.find((item) => item && String(item.id) === String(gid));
        if (g?.church_id || g?.igreja_id) recordChurch = g.church_id || g.igreja_id;
      }
      if (!recordChurch && cid && Array.isArray(window.state.cells)) {
        const c = window.state.cells.find((item) => item && String(item.id) === String(cid));
        if (c?.church_id || c?.igreja_id) recordChurch = c.church_id || c.igreja_id;
      }
    }
    if (!recordChurch) {
      if ((user.can_view_all_churches === false || scope === "church") && ["cell", "cellMinistry", "cellReports", "members", "alec"].includes(module)) {
        return false;
      }
      return true;
    }
    const canonRecordChurch = CANONICAL_CHURCH_MAP[recordChurch] || recordChurch;
    return recordChurch === userChurch || canonRecordChurch === canonUserChurch;
  }

  function filterDataByScope(data, user, module = "dashboard") {
    if (!Array.isArray(data)) return [];
    return data.filter((record) => recordMatchesScope(record, user, module));
  }

  function isSensitiveModule(module) {
    return SENSITIVE_MODULES.has(module);
  }

  function getNavItemState(user, route) {
    if (route === "feedback" || route === "portalPosts") {
      return {
        route,
        module: route,
        visible: true,
        locked: false,
        access: { can_view: true, can_create: true, can_edit: true, can_delete: false, can_approve: false },
        sensitive: false
      };
    }
    if (["cellReceivedReports", "cellWeeklyReport"].includes(route) && isCellReportSubmitterRole(user)) {
      return { route, module: routeToModule(route), visible: false, locked: true, access: emptyAccess(), sensitive: false };
    }
    const module = routeToModule(route);
    const access = resolveModuleAccess(user, module);
    const sensitive = isSensitiveModule(module);
    const explicitlyDenied = isExplicitlyDenied(user, module);

    if (access.can_view && !explicitlyDenied) {
      return { route, module, visible: true, locked: false, access, sensitive };
    }

    return { route, module, visible: false, locked: true, access, sensitive };
  }

  function getVisibleSidebarItems(user, routes = []) {
    return routes
      .map((route) => getNavItemState(user, Array.isArray(route) ? route[0] : route))
      .filter((item) => item.visible && !item.locked);
  }

  function getVisibleTabs(user, module, tabs = []) {
    return tabs.map((tab) => {
      const key = Array.isArray(tab) ? tab[0] : tab;
      const allowed = canAccessTab(user, module, key);
      const sensitive = isSensitiveModule(module);
      return {
        key,
        tab,
        visible: Boolean(allowed),
        locked: !allowed
      };
    }).filter((tab) => tab.visible);
  }

  function canViewSalary(user) {
    if ((user?.department_permissions || []).includes("*")) return true;
    const access = resolveModuleAccess(user, "staffHr");
    if (access.can_view_salary) return true;
    return ["Super Admin", "Main Pastor", "HR Manager"].includes(user?.role);
  }

  function canViewStaffBirthday(user) {
    if ((user?.department_permissions || []).includes("*")) return true;
    return ["Super Admin", "Main Pastor", "HR Manager", "Department Head", "Church Pastor"].includes(user?.role);
  }

  function canViewSensitiveStaffData(user) {
    return canViewSalary(user);
  }

  function getCurrentScope(user = (typeof activeUser !== "undefined" ? activeUser : null)) {
    if (!user) return null;
    return {
      role: user.role || user.role_name || "",
      church: user.church_id || user.churchId || "",
      department: user.department_id || user.department_name || user.assigned_department || "",
      cellGroups: user.assigned_cell_groups || (user.cell_group_id ? [user.cell_group_id] : []),
      cells: user.assigned_cells || (user.cell_id ? [user.cell_id] : []),
      permissions: user.permissions || [],
    };
  }

  window.CEAccessControl = {
    SHOW_LOCKED_MODULES,
    SENSITIVE_MODULES,
    ROUTE_MODULE_MAP,
    ALL_MODULES,
    ROLE_TEMPLATES,
    routeToModule,
    resolveModuleAccess,
    canViewModule,
    canAccessTab,
    canPerformAction,
    isReadOnlyUser,
    getUserScope,
    getCurrentScope,
    filterDataByScope,
    recordMatchesScope,
    canViewRoute,
    getNavItemState,
    getVisibleSidebarItems,
    getVisibleTabs,
    canViewSalary,
    canViewStaffBirthday,
    canViewSensitiveStaffData,
    isSensitiveModule,
    normalizeRoleKey,
    normalizeRole
  };

  window.CEAccess = Object.assign(window.CEAccess || {}, {
    getCurrentScope: () => getCurrentScope()
  });
})();
