import type { EntityId } from "../../types/entities";
import type { DataResult } from "../../types/repository";
import type { SupabaseRow } from "./supabaseTypes";
import { createRow, dateRangeRows, deleteRow, getRowById, isValidUuid, listRows, updateRow, upsertRow } from "./supabaseRepositoryBase";

export type CellMinistryRecord = Record<string, unknown> & { id?: EntityId };
type Table = keyof typeof TABLES;
const TABLES = {
  cellGroups: "cell_groups",
  cells: "cells",
  churchReports: "church_reports",
  alecRegistrations: "alec_registrations",
  alecScores: "alec_scores",
  cellReports: "cell_reports",
  cellEvaluations: "cell_evaluations",
  cellActionPlans: "cell_action_plans",
  cellLeaders: "cell_leaders",
  cellValidations: "cell_validations",
} as const;

const COLUMNS: Record<Table, string[]> = {
  cellGroups: ["id", "church_id", "name", "group_name", "total_cells", "total_members", "leader_name", "leader_phone", "leader_email", "leader_id", "assistant_name", "assistant_phone", "assistant_email", "assistant_id", "followup_director_name", "followup_director_phone", "followup_director_email", "followup_director_id", "supervisor", "status", "needs_review", "notes", "metadata", "created_at", "updated_at"],
  cells: ["id", "cell_group_id", "cell_group_name", "church_id", "name", "cell_name", "raw_name", "member_count", "leader_name", "leader_title", "leader_phone", "meeting_day", "meeting_time", "meeting_type", "meeting_location", "status", "needs_review", "notes", "metadata", "created_at", "updated_at"],
  churchReports: ["id", "church_id", "church_name", "semana", "data_do_culto", "culto", "att", "ft", "nc", "rs", "total_ft_reached", "total_cells_reported", "oferta", "titulo_do_relatorio", "origem", "comentarios", "submetido_por", "submetido_por_id", "estado", "metadata", "created_at", "updated_at"],
  alecRegistrations: ["id", "church_id", "church_name", "member_id", "nome_completo", "contacto", "celula", "nome_do_lider_de_celula", "fez_escola_de_fundacao", "e_lider", "motivo_de_fazer_alec", "estado", "observacoes", "metadata", "created_at", "updated_at"],
  alecScores: ["id", "church_id", "church_name", "registration_id", "member_id", "nome_completo", "contacto", "celula", "fase_1_aula_1", "fase_1_aula_2", "fase_1_aula_3", "fase_1_aula_4", "fase_2_aula_1", "fase_2_aula_2", "fase_2_aula_3", "terminou", "faixa_certificado_pago", "certificado_emitido", "estado", "metadata", "created_at", "updated_at"],
  cellReports: ["id", "church_id", "church_name", "cell_group_id", "cell_id", "celula", "semana", "meeting_date", "titulo_do_lider", "nome_do_lider", "leader_phone", "att", "ft", "nc", "oferta", "rs", "cell_health_status", "observacoes", "submetido_por", "submetido_por_id", "avaliado_por", "validado_por", "estado", "metadata", "created_at", "updated_at"],
  cellEvaluations: ["id", "church_id", "report_id", "cell_id", "cell_name", "avaliador", "data_da_avaliacao", "classificacao", "pontos_fortes", "pontos_a_melhorar", "acao_recomendada", "precisa_followup", "estado", "metadata", "created_at", "updated_at"],
  cellActionPlans: ["id", "church_id", "cell_id", "cell_name", "leader_id", "leader_name", "action", "owner", "due_date", "status", "notes", "metadata", "created_at", "updated_at"],
  cellLeaders: ["id", "church_id", "church_name", "cell_group_id", "cell_id", "celula", "cell_name", "nome_completo", "full_name", "contacto", "phone", "titulo", "treatment", "e_lider_actual", "veio_do_alec", "alec_concluido", "faixa_certificado_pago", "estado", "status", "supervisor", "observacoes", "metadata", "created_at", "updated_at"],
  cellValidations: ["id", "church_id", "church_name", "report_id", "validado_por", "data_validacao", "decisao", "comentario_final", "estado_final", "metadata", "created_at", "updated_at"],
};

const ok = <T>(data: T): DataResult<T> => ({ ok: true, data });
const fail = <T>(error: string, code = "CELL_MINISTRY_ERROR"): DataResult<T> => ({ ok: false, error, code });

function cast<T>(r: { ok: boolean; data?: unknown; error?: string; code?: string }): DataResult<T> {
  if (r.ok) return ok(r.data as T);
  if (r.code === "SUPABASE_TABLE_MISSING") return fail("Tabelas de Células / Relatórios de Igreja / ALEC ainda não foram criadas ou migration não aplicada.", r.code);
  if (r.code === "SUPABASE_RLS_DENIED") return fail("Sem permissão para aceder aos dados de células.", r.code);
  return fail(r.error || "Cell Ministry Supabase error", r.code);
}

function aliases(t: Table, x: CellMinistryRecord) {
  const r = { ...x };
  if (t === "cellGroups") {
    Object.assign(r, {
      name: r.name || r.group_name,
      group_name: r.group_name || r.name,
      leader_name: r.leader_name,
      leader_phone: r.leader_phone,
      leader_email: r.leader_email,
      assistant_name: r.assistant_name,
      assistant_phone: r.assistant_phone,
      assistant_email: r.assistant_email,
      followup_director_name: r.followup_director_name,
      followup_director_phone: r.followup_director_phone,
      followup_director_email: r.followup_director_email,
      supervisor: r.supervisor,
      notes: r.notes,
      status: r.status,
      needs_review: r.needs_review,
    });
  }
  if (t === "cells") {
    Object.assign(r, {
      name: r.name || r.cell_name,
      cell_name: r.cell_name || r.name,
      group_id: r.cell_group_id || r.group_id,
      cell_group_id: r.cell_group_id || r.group_id,
      group_name: r.cell_group_name || r.group_name,
      cell_group_name: r.cell_group_name || r.group_name,
      leader_name: r.leader_name || r.lider,
      lider: r.leader_name || r.lider,
      leader_title: r.leader_title,
      leader_phone: r.leader_phone,
      meeting_day: r.meeting_day,
      meeting_time: r.meeting_time,
      meeting_type: r.meeting_type,
      meeting_location: r.meeting_location || r.area,
      area: r.meeting_location || r.area,
      status: r.status,
      notes: r.notes || r.observacoes,
      needs_review: r.needs_review,
    });
  }
  if (t === "churchReports") {
    const meta = (x.metadata && typeof x.metadata === "object" ? x.metadata : {}) as Record<string, unknown>;
    Object.assign(r, {
      igreja: r.church_id,
      data_inicio: r.data_do_culto,
      data: r.data_do_culto,
      serviceDate: r.data_do_culto,
      status: r.estado,
      submitted_by: r.submetido_por,
      comments: r.comentarios,
      att: r.att ?? meta.att ?? 0,
      oferta: r.oferta ?? meta.oferta ?? 0,
      total_cells_reported: r.total_cells_reported ?? meta.total_cells_reported ?? 1,
    });
  }
  if (t === "alecRegistrations") {
    Object.assign(r, {
      igreja: r.church_id,
      fullName: r.nome_completo,
      contact: r.contacto,
      cell: r.celula,
      cellLeaderName: r.nome_do_lider_de_celula,
      didFoundation: r.fez_escola_de_fundacao,
      isLeader: r.e_lider,
      reason: r.motivo_de_fazer_alec,
      status: r.estado,
      observations: r.observacoes,
    });
  }
  if (t === "alecScores") {
    Object.assign(r, {
      igreja: r.church_id,
      fullName: r.nome_completo,
      contact: r.contacto,
      cell: r.celula,
      status: r.estado,
    });
  }
  if (t === "cellReports") {
    Object.assign(r, {
      igreja: r.church_id,
      report_week: r.semana,
      cell_name: r.celula,
      leader_name: r.nome_do_lider,
      attendance_count: r.att,
      first_timers_count: r.ft,
      new_converts_count: r.nc,
      offering_amount: r.oferta,
      souls_won_count: r.rs,
      status: r.estado,
    });
  }
  if (t === "cellEvaluations") {
    Object.assign(r, {
      igreja: r.church_id,
      status: r.estado,
      evaluation_date: r.data_da_avaliacao,
      classification: r.classificacao,
      needs_followup: r.precisa_followup,
      recommended_action: r.acao_recomendada,
      evaluator: r.avaliador,
    });
  }
  if (t === "cellActionPlans") {
    Object.assign(r, {
      igreja: r.church_id,
      estado: r.status,
      responsible_person: r.owner,
      target_date: r.due_date,
    });
  }
  if (t === "cellLeaders") {
    Object.assign(r, {
      igreja: r.church_id,
      fullName: r.nome_completo,
      contact: r.contacto,
      phone: r.contacto || r.phone,
      cell: r.celula || r.cell_name,
      status: r.estado || r.status,
      treatment: r.titulo || r.treatment,
    });
  }
  if (t === "cellValidations") {
    Object.assign(r, {
      igreja: r.church_id,
      validated_by: r.validado_por,
      date: r.data_validacao,
      decision: r.decisao,
      final_comment: r.comentario_final,
      final_status: r.estado_final,
    });
  }
  return r;
}

const CANONICAL_CHURCH_MAP: Record<string, string> = {
  "church-hq": "a1111111-1111-4111-8111-111111111101",
  "church-1": "a1111111-1111-4111-8111-111111111101",
  "church-matola": "a1111111-1111-4111-8111-111111111102",
  "church-2": "a1111111-1111-4111-8111-111111111102",
  "church-beira": "a1111111-1111-4111-8111-111111111103",
  "church-3": "a1111111-1111-4111-8111-111111111103",
  "church-nampula": "a1111111-1111-4111-8111-111111111104",
  "church-4": "a1111111-1111-4111-8111-111111111104",
  "church-chimoio": "a1111111-1111-4111-8111-111111111105",
  "church-5": "a1111111-1111-4111-8111-111111111105",
  "church-nacala": "a1111111-1111-4111-8111-111111111106",
  "church-6": "a1111111-1111-4111-8111-111111111106",
  "church-quelimane": "a1111111-1111-4111-8111-111111111107",
  "church-7": "a1111111-1111-4111-8111-111111111107",
  "church-tete": "a1111111-1111-4111-8111-111111111108",
  "church-8": "a1111111-1111-4111-8111-111111111108",
};

function normalizeChurchId(raw: unknown): string | null {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (isValidUuid(s)) return s;
  return CANONICAL_CHURCH_MAP[s] || null;
}

function payload(t: Table, x: CellMinistryRecord): SupabaseRow {
  const row: SupabaseRow = {};
  const cols = COLUMNS[t];
  const churchId = normalizeChurchId(x.church_id || x.igreja);

  for (const c of cols) {
    if (c === "church_id" && churchId) {
      row[c] = churchId;
      continue;
    }
    if (c === "id") {
      if (x.id && isValidUuid(String(x.id))) {
        row.id = String(x.id);
      }
      continue;
    }
    if (c in x && x[c] !== undefined) {
      row[c] = x[c] as SupabaseRow[string];
    }
  }

  // Auto-fill aliases into known columns
  if (t === "cellGroups") {
    if (x.name && !row.group_name) row.group_name = String(x.name);
    if (x.group_name && !row.name) row.name = String(x.group_name);
    if (x.leader_name && !row.leader_name) row.leader_name = String(x.leader_name);
    if (x.leader_phone && !row.leader_phone) row.leader_phone = String(x.leader_phone);
    if (x.leader_email && !row.leader_email) row.leader_email = String(x.leader_email);
    if (x.assistant_name && !row.assistant_name) row.assistant_name = String(x.assistant_name);
    if (x.assistant_phone && !row.assistant_phone) row.assistant_phone = String(x.assistant_phone);
    if (x.assistant_email && !row.assistant_email) row.assistant_email = String(x.assistant_email);
    if (x.followup_director_name && !row.followup_director_name) row.followup_director_name = String(x.followup_director_name);
    if (x.followup_director_phone && !row.followup_director_phone) row.followup_director_phone = String(x.followup_director_phone);
    if (x.followup_director_email && !row.followup_director_email) row.followup_director_email = String(x.followup_director_email);
    if (x.supervisor && !row.supervisor) row.supervisor = String(x.supervisor);
    if (row.leader_id && !isValidUuid(String(row.leader_id))) delete row.leader_id;
    if (row.assistant_id && !isValidUuid(String(row.assistant_id))) delete row.assistant_id;
    if (row.followup_director_id && !isValidUuid(String(row.followup_director_id))) delete row.followup_director_id;
    if (x.status && !row.status) row.status = String(x.status);
    if (x.notes && !row.notes) row.notes = String(x.notes);
    if (x.needs_review !== undefined && row.needs_review === undefined) row.needs_review = Boolean(x.needs_review);
  } else if (t === "cells") {
    if (x.name && !row.cell_name) row.cell_name = String(x.name);
    if (x.cell_name && !row.name) row.name = String(x.cell_name);
    const gId = x.cell_group_id || x.group_id || x.group_cell_id;
    if (gId && isValidUuid(String(gId))) row.cell_group_id = String(gId);
    else delete row.cell_group_id;
    if (x.cell_group_name && !row.cell_group_name) row.cell_group_name = String(x.cell_group_name);
    if (x.group_name && !row.cell_group_name) row.cell_group_name = String(x.group_name);
    if (x.leader_name && !row.leader_name) row.leader_name = String(x.leader_name);
    if (x.lider && !row.leader_name) row.leader_name = String(x.lider);
    if (x.leader_title && !row.leader_title) row.leader_title = String(x.leader_title);
    if (x.leader_phone && !row.leader_phone) row.leader_phone = String(x.leader_phone);
    if (x.meeting_day && !row.meeting_day) row.meeting_day = String(x.meeting_day);
    if (x.meeting_time && !row.meeting_time) row.meeting_time = String(x.meeting_time);
    if (x.meeting_type && !row.meeting_type) row.meeting_type = String(x.meeting_type);
    if (x.meeting_location && !row.meeting_location) row.meeting_location = String(x.meeting_location);
    if (x.area && !row.meeting_location) row.meeting_location = String(x.area);
    if (x.status && !row.status) row.status = String(x.status);
    if (x.notes && !row.notes) row.notes = String(x.notes);
    if (x.needs_review !== undefined && row.needs_review === undefined) row.needs_review = Boolean(x.needs_review);
  } else if (t === "churchReports") {
    if (x.igreja && !row.church_id) row.church_id = churchId;
    if (x.data_inicio && !row.data_do_culto) row.data_do_culto = String(x.data_inicio);
    if (x.status && !row.estado) row.estado = String(x.status);
    if (x.submitted_by && !row.submetido_por) row.submetido_por = String(x.submitted_by);
    if (x.comments && !row.comentarios) row.comentarios = String(x.comments);
    if (x.att !== undefined) row.att = Number(x.att || 0);
    if (x.ft !== undefined) row.ft = Number(x.ft || 0);
    if (x.nc !== undefined) row.nc = Number(x.nc || 0);
    if (x.rs !== undefined) row.rs = Number(x.rs || 0);
    if (x.total_ft_reached !== undefined) row.total_ft_reached = Number(x.total_ft_reached || 0);
    if (x.total_cells_reported !== undefined) row.total_cells_reported = Number(x.total_cells_reported || 1);
    if (x.oferta !== undefined) row.oferta = Number(x.oferta || 0);
    if (x.titulo_do_relatorio && !row.titulo_do_relatorio) row.titulo_do_relatorio = String(x.titulo_do_relatorio);
    if (x.origem && !row.origem) row.origem = String(x.origem);
    
    // Safely package additional metrics into metadata for Postgres JSONB storage
    const meta = (typeof x.metadata === "object" && x.metadata ? { ...x.metadata } : {}) as Record<string, unknown>;
    if (x.att !== undefined) meta.att = Number(x.att || 0);
    if (x.oferta !== undefined) meta.oferta = Number(x.oferta || 0);
    if (x.total_cells_reported !== undefined) meta.total_cells_reported = Number(x.total_cells_reported || 1);
    if (x.titulo_do_relatorio) meta.titulo_do_relatorio = String(x.titulo_do_relatorio);
    if (x.origem) meta.origem = String(x.origem);
    if (x.total_cells_reported !== undefined) meta.total_cells_reported = Number(x.total_cells_reported || 0);
    if (x.titulo_do_relatorio) meta.titulo_do_relatorio = String(x.titulo_do_relatorio);
    if (x.origem) meta.origem = String(x.origem);
    row.metadata = meta;
  } else if (t === "alecRegistrations") {
    if (x.fullName && !row.nome_completo) row.nome_completo = String(x.fullName);
    if (x.contact && !row.contacto) row.contacto = String(x.contact);
    if (x.cell && !row.celula) row.celula = String(x.cell);
    if (x.cellLeaderName && !row.nome_do_lider_de_celula) row.nome_do_lider_de_celula = String(x.cellLeaderName);
    if (x.status && !row.estado) row.estado = String(x.status);
    if (x.observations && !row.observacoes) row.observacoes = String(x.observations);
    if (x.fez_escola_de_fundacao !== undefined) row.fez_escola_de_fundacao = Boolean(x.fez_escola_de_fundacao);
    if (x.e_lider !== undefined) row.e_lider = Boolean(x.e_lider);
  } else if (t === "alecScores") {
    if (x.fullName && !row.nome_completo) row.nome_completo = String(x.fullName);
    if (x.contact && !row.contacto) row.contacto = String(x.contact);
    if (x.cell && !row.celula) row.celula = String(x.cell);
    if (x.status && !row.estado) row.estado = String(x.status);
    if (x.registration_id && isValidUuid(String(x.registration_id))) row.registration_id = String(x.registration_id);
    const numKeys = ["fase_1_aula_1", "fase_1_aula_2", "fase_1_aula_3", "fase_1_aula_4", "fase_2_aula_1", "fase_2_aula_2", "fase_2_aula_3"];
    for (const k of numKeys) {
      if (x[k] !== undefined && x[k] !== null && x[k] !== "") {
        const n = Number(x[k]);
        row[k] = isNaN(n) ? null : n;
      } else {
        row[k] = null;
      }
    }
    if (x.terminou !== undefined) row.terminou = Boolean(x.terminou);
    if (x.faixa_certificado_pago !== undefined) row.faixa_certificado_pago = Boolean(x.faixa_certificado_pago);
    if (x.certificado_emitido !== undefined) row.certificado_emitido = Boolean(x.certificado_emitido);
  } else if (t === "cellReports") {
    if (x.report_week && !row.semana) row.semana = String(x.report_week);
    if (x.cell_name && !row.celula) row.celula = String(x.cell_name);
    if (x.leader_name && !row.nome_do_lider) row.nome_do_lider = String(x.leader_name);
    if (x.attendance_count !== undefined && !row.att) row.att = Number(x.attendance_count);
    if (x.first_timers_count !== undefined && !row.ft) row.ft = Number(x.first_timers_count);
    if (x.new_converts_count !== undefined && !row.nc) row.nc = Number(x.new_converts_count);
    if (x.offering_amount !== undefined && !row.oferta) row.oferta = Number(x.offering_amount);
    if (x.souls_won_count !== undefined && !row.rs) row.rs = Number(x.souls_won_count);
    if (x.status && !row.estado) row.estado = String(x.status);
  } else if (t === "cellEvaluations") {
    if (x.report_id && !row.report_id) row.report_id = String(x.report_id);
    if (x.cell_name && !row.cell_name) row.cell_name = String(x.cell_name);
    if (x.avaliador && !row.avaliador) row.avaliador = String(x.avaliador);
    if (x.evaluator && !row.avaliador) row.avaliador = String(x.evaluator);
    if (x.data_da_avaliacao && !row.data_da_avaliacao) row.data_da_avaliacao = String(x.data_da_avaliacao);
    if (x.evaluation_date && !row.data_da_avaliacao) row.data_da_avaliacao = String(x.evaluation_date);
    if (x.classificacao && !row.classificacao) row.classificacao = String(x.classificacao);
    if (x.classification && !row.classificacao) row.classificacao = String(x.classification);
    if (x.pontos_fortes && !row.pontos_fortes) row.pontos_fortes = String(x.pontos_fortes);
    if (x.pontos_a_melhorar && !row.pontos_a_melhorar) row.pontos_a_melhorar = String(x.pontos_a_melhorar);
    if (x.acao_recomendada && !row.acao_recomendada) row.acao_recomendada = String(x.acao_recomendada);
    if (x.recommended_action && !row.acao_recomendada) row.acao_recomendada = String(x.recommended_action);
    if (x.precisa_followup !== undefined) row.precisa_followup = Boolean(x.precisa_followup);
    if (x.needs_followup !== undefined && row.precisa_followup === undefined) row.precisa_followup = Boolean(x.needs_followup);
    if (x.estado && !row.estado) row.estado = String(x.estado);
    if (x.status && !row.estado) row.estado = String(x.status);
    if (x.cell_id && isValidUuid(String(x.cell_id))) row.cell_id = String(x.cell_id);
  } else if (t === "cellActionPlans") {
    if (x.cell_name && !row.cell_name) row.cell_name = String(x.cell_name);
    if (x.leader_name && !row.leader_name) row.leader_name = String(x.leader_name);
    if (x.action && !row.action) row.action = String(x.action);
    if (x.owner && !row.owner) row.owner = String(x.owner);
    if (x.responsible_person && !row.owner) row.owner = String(x.responsible_person);
    if (x.due_date && !row.due_date) row.due_date = String(x.due_date);
    if (x.target_date && !row.due_date) row.due_date = String(x.target_date);
    if (x.status && !row.status) row.status = String(x.status);
    if (x.estado && !row.status) row.status = String(x.estado);
    if (x.notes && !row.notes) row.notes = String(x.notes);
    if (x.cell_id && isValidUuid(String(x.cell_id))) row.cell_id = String(x.cell_id);
    if (x.leader_id && isValidUuid(String(x.leader_id))) row.leader_id = String(x.leader_id);
  }

  if (row.id && !isValidUuid(String(row.id))) delete row.id;
  return row;
}

async function list(t: Table, filters: Record<string, string | number | boolean | null | Array<string | number>> = {}, orderBy = "created_at") {
  const filterParams: Record<string, string | number | boolean | null | Array<string | number>> = {};
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null && v !== "") filterParams[k] = v;
  }
  if (t === "cellReports" || t === "churchReports") {
    // Supabase/PostgREST caps an un-ranged response (commonly at 1,000 rows).
    // Page report tables newest-first so recent Wednesday/Sunday submissions
    // always arrive on the first page, and preserve earlier pages if a later
    // page fails.
    const pageSize = 1000;
    const rows: SupabaseRow[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const page = await listRows(TABLES[t], {
        filters: Object.keys(filterParams).length ? filterParams : undefined,
        orderBy,
        ascending: false,
        limit: pageSize,
        offset,
      });
      if (!page.ok) {
        if (rows.length > 0) break;
        return cast<CellMinistryRecord[]>(page);
      }
      const batch = page.data || [];
      rows.push(...batch);
      if (batch.length < pageSize) break;
    }
    return ok(rows.map((row) => aliases(t, row)));
  }
  const r = await listRows(TABLES[t], {
    filters: Object.keys(filterParams).length ? filterParams : undefined,
    orderBy,
    ascending: true,
  });
  return r.ok ? ok((r.data || []).map((x) => aliases(t, x))) : cast<CellMinistryRecord[]>(r);
}

async function get(t: Table, id: EntityId) {
  const r = await getRowById(TABLES[t], String(id));
  return r.ok ? ok(r.data ? aliases(t, r.data) : null) : cast<CellMinistryRecord | null>(r);
}

async function create(t: Table, x: CellMinistryRecord) {
  const p = payload(t, x);
  const r = p.id ? await upsertRow(TABLES[t], p) : await createRow(TABLES[t], p);
  return r.ok ? ok(aliases(t, r.data)) : cast<CellMinistryRecord>(r);
}

async function update(t: Table, id: EntityId, x: CellMinistryRecord) {
  const isUuid = isValidUuid(String(id));
  const p = payload(t, x);
  if (isUuid) {
    p.id = String(id);
  }
  const r = await upsertRow(TABLES[t], p);
  return r.ok ? ok(aliases(t, r.data)) : cast<CellMinistryRecord>(r);
}

async function upsert(t: Table, x: CellMinistryRecord) {
  const p = payload(t, x);
  const r = await upsertRow(TABLES[t], p);
  return r.ok ? ok(aliases(t, r.data)) : cast<CellMinistryRecord>(r);
}

const remove = async (t: Table, id: EntityId) => cast<boolean>(await deleteRow(TABLES[t], String(id)));

// Cell Groups
export const listCellGroups = (filters: Record<string, string | number | boolean | null> = {}) => list("cellGroups", filters, "name");
export const getCellGroupById = (id: EntityId) => get("cellGroups", id);
export const createCellGroup = (p: CellMinistryRecord) => create("cellGroups", p);
export const updateCellGroup = (id: EntityId, p: CellMinistryRecord) => update("cellGroups", id, p);
export const upsertCellGroup = (p: CellMinistryRecord) => upsert("cellGroups", p);
export const deleteCellGroup = (id: EntityId) => remove("cellGroups", id);

// Cells
export const listCells = (filters: Record<string, string | number | boolean | null> = {}) => list("cells", filters, "name");
export const getCellById = (id: EntityId) => get("cells", id);
export const createCell = (p: CellMinistryRecord) => create("cells", p);
export const updateCell = (id: EntityId, p: CellMinistryRecord) => update("cells", id, p);
export const upsertCell = (p: CellMinistryRecord) => upsert("cells", p);
export const deleteCell = (id: EntityId) => remove("cells", id);

// Church Reports
export const listChurchReports = (filters: Record<string, string | number | boolean | null> = {}) => list("churchReports", filters, "created_at");
export const getChurchReportById = (id: EntityId) => get("churchReports", id);
export const createChurchReport = (p: CellMinistryRecord) => create("churchReports", p);
export const updateChurchReport = (id: EntityId, p: CellMinistryRecord) => update("churchReports", id, p);
export const upsertChurchReport = (p: CellMinistryRecord) => upsert("churchReports", p);
export const deleteChurchReport = (id: EntityId) => remove("churchReports", id);
export const getChurchReportsByChurch = (churchId: EntityId) => list("churchReports", { church_id: String(churchId) });

// ALEC Registrations
export const listAlecRegistrations = (filters: Record<string, string | number | boolean | null> = {}) => list("alecRegistrations", filters, "created_at");
export const getAlecRegistrationById = (id: EntityId) => get("alecRegistrations", id);
export const createAlecRegistration = (p: CellMinistryRecord) => create("alecRegistrations", p);
export const updateAlecRegistration = (id: EntityId, p: CellMinistryRecord) => update("alecRegistrations", id, p);
export const upsertAlecRegistration = (p: CellMinistryRecord) => upsert("alecRegistrations", p);
export const deleteAlecRegistration = (id: EntityId) => remove("alecRegistrations", id);
export const getAlecRegistrationsByChurch = (churchId: EntityId) => list("alecRegistrations", { church_id: String(churchId) });

// ALEC Scores
export const listAlecScores = (filters: Record<string, string | number | boolean | null> = {}) => list("alecScores", filters, "created_at");
export const getAlecScoreById = (id: EntityId) => get("alecScores", id);
export const createAlecScore = (p: CellMinistryRecord) => create("alecScores", p);
export const updateAlecScore = (id: EntityId, p: CellMinistryRecord) => update("alecScores", id, p);
export const upsertAlecScore = (p: CellMinistryRecord) => upsert("alecScores", p);
export const deleteAlecScore = (id: EntityId) => remove("alecScores", id);
export const getAlecScoresByChurch = (churchId: EntityId) => list("alecScores", { church_id: String(churchId) });

// Cell Reports
export const listCellReports = (filters: Record<string, string | number | boolean | null | Array<string | number>> = {}) => list("cellReports", filters, "created_at");
export const getCellReportById = (id: EntityId) => get("cellReports", id);
export const createCellReport = (p: CellMinistryRecord) => create("cellReports", p);
export const updateCellReport = (id: EntityId, p: CellMinistryRecord) => update("cellReports", id, p);
export const upsertCellReport = (p: CellMinistryRecord) => upsert("cellReports", p);
export const deleteCellReport = (id: EntityId) => remove("cellReports", id);
export const getCellReportsByChurch = (churchId: EntityId) => list("cellReports", { church_id: String(churchId) });

// Cell Evaluations
export const listCellEvaluations = (filters: Record<string, string | number | boolean | null> = {}) => list("cellEvaluations", filters, "data_da_avaliacao");
export const getCellEvaluationById = (id: EntityId) => get("cellEvaluations", id);
export const createCellEvaluation = (p: CellMinistryRecord) => create("cellEvaluations", p);
export const updateCellEvaluation = (id: EntityId, p: CellMinistryRecord) => update("cellEvaluations", id, p);
export const upsertCellEvaluation = (p: CellMinistryRecord) => upsert("cellEvaluations", p);
export const deleteCellEvaluation = (id: EntityId) => remove("cellEvaluations", id);
export const getCellEvaluationsByChurch = (churchId: EntityId) => list("cellEvaluations", { church_id: String(churchId) });

// Cell Action Plans
export const listCellActionPlans = (filters: Record<string, string | number | boolean | null> = {}) => list("cellActionPlans", filters, "due_date");
export const getCellActionPlanById = (id: EntityId) => get("cellActionPlans", id);
export const createCellActionPlan = (p: CellMinistryRecord) => create("cellActionPlans", p);
export const updateCellActionPlan = (id: EntityId, p: CellMinistryRecord) => update("cellActionPlans", id, p);
export const upsertCellActionPlan = (p: CellMinistryRecord) => upsert("cellActionPlans", p);
export const deleteCellActionPlan = (id: EntityId) => remove("cellActionPlans", id);
export const getCellActionPlansByChurch = (churchId: EntityId) => list("cellActionPlans", { church_id: String(churchId) });

// Cell Leaders
export const listCellLeaders = (filters: Record<string, string | number | boolean | null> = {}) => list("cellLeaders", filters, "nome_completo");
export const getCellLeaderById = (id: EntityId) => get("cellLeaders", id);
export const createCellLeader = (p: CellMinistryRecord) => create("cellLeaders", p);
export const updateCellLeader = (id: EntityId, p: CellMinistryRecord) => update("cellLeaders", id, p);
export const upsertCellLeader = (p: CellMinistryRecord) => upsert("cellLeaders", p);
export const deleteCellLeader = (id: EntityId) => remove("cellLeaders", id);
export const getCellLeadersByChurch = (churchId: EntityId) => list("cellLeaders", { church_id: String(churchId) });

// Cell Validations
export const listCellValidations = (filters: Record<string, string | number | boolean | null> = {}) => list("cellValidations", filters, "data_validacao");
export const getCellValidationById = (id: EntityId) => get("cellValidations", id);
export const createCellValidation = (p: CellMinistryRecord) => create("cellValidations", p);
export const updateCellValidation = (id: EntityId, p: CellMinistryRecord) => update("cellValidations", id, p);
export const upsertCellValidation = (p: CellMinistryRecord) => upsert("cellValidations", p);
export const deleteCellValidation = (id: EntityId) => remove("cellValidations", id);
export const getCellValidationsByChurch = (churchId: EntityId) => list("cellValidations", { church_id: String(churchId) });


