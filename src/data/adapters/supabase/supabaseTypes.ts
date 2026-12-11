/**
 * Base types for Supabase adapter foundation (Phase 1).
 * Full generated DB types can replace these later (supabase gen types).
 */

export type SupabaseTableName =
  | "churches"
  | "users"
  | "roles"
  | "permissions"
  | "staff_members"
  | "staff_departments"
  | "staff_roles"
  | "staff_salaries"
  | "staff_performance_reviews"
  | "staff_documents"
  | "staff_attendance"
  | "members"
  | "first_timers"
  | "follow_ups"
  | "follow_up_timeline_events"
  | "finance_records"
  | "public_giving_submissions"
  | "finance_disbursements"
  | "requisitions"
  | "requisition_timeline_events"
  | "inventory_items"
  | "inventory_movements"
  | "inventory_maintenance_records"
  | "venue_spaces"
  | "service_checklists"
  | "foundation_school_enrollments"
  | "foundation_school_classes"
  | "foundation_school_students"
  | "foundation_school_teachers"
  | "foundation_school_lessons"
  | "foundation_school_lesson_progress"
  | "foundation_school_attendance"
  | "foundation_school_online_tests"
  | "foundation_school_test_results"
  | "foundation_school_soul_winning"
  | "foundation_school_final_exams"
  | "foundation_school_graduations"
  | "programs"
  | "program_sessions"
  | "program_teams"
  | "program_participants"
  | "program_registrations"
  | "program_resources"
  | "program_budgets"
  | "program_checklists"
  | "program_reports"
  | "media_roles"
  | "media_team_members"
  | "media_services"
  | "media_schedules"
  | "media_channels"
  | "media_performance_records"
  | "media_awards"
  | "counseling_requests"
  | "counseling_cases"
  | "counseling_appointments"
  | "counselors"
  | "counseling_feedback"
  | "counseling_referrals"
  | "baptisms"
  | "marriages"
  | "baby_dedications"
  | "sacrament_certificates"
  | "sacrament_documents"
  | "sacrament_appointments"
  | "fevo_weekly_configs"
  | "fevo_activities"
  | "fevo_reports"
  | "fevo_evangelism_records"
  | "fevo_visitation_records"
  | "fevo_prayer_records"
  | "fevo_missing_reports"
  | "prison_locations"
  | "prison_services"
  | "prison_foundation_classes"
  | "prison_foundation_students"
  | "prison_agenda_items"
  | "prison_reports"
  | "ministry_materials_catalog"
  | "ministry_materials_stock"
  | "ministry_materials_sales"
  | "ministry_materials_distributions"
  | "ministry_materials_requests"
  | "ministry_materials_funds"
  | "ministry_materials_reports"
  | "report_definitions"
  | "saved_report_views"
  | "report_snapshots"
  | "report_export_jobs"
  | "documents"
  | "notifications"
  | "notification_templates"
  | "notification_preferences"
  | "audit_logs"
  | "sensitive_access_events"
  | "system_events"
  | "data_source_health_checks"
  | "system_settings"
  | "pastor_agenda_items"
  | "pastor_agenda_participants"
  | "pastor_agenda_exceptions"
  | "pastor_agenda_history"
  | "pastor_agenda_followups"
  | "pastor_agenda_followup_entries"
  | "pastor_agenda_notification_queue";

export type SupabaseRow = Record<string, unknown> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
  metadata?: Record<string, unknown>;
};

export type SupabaseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

export type SupabaseProviderStatus =
  | "disabled"
  | "missing_env"
  | "ready"
  | "error";

export interface SupabaseConnectionInfo {
  status: SupabaseProviderStatus;
  enabled: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  urlHost?: string;
  /** Never expose key material */
  usingServiceRole: false;
  message: string;
}
