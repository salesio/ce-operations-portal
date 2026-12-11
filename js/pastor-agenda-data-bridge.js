/**
 * Pastor's Agenda / Gabinete Pastoral data bridge.
 * Keys: ce-data-layer:pastor-agenda-items | -participants | -exceptions | -history
 *
 * Rules:
 * - Every new item is submitted for the Pastor's approval.
 * - The agenda manager may postpone / cancel / move sooner after approval.
 * - Recurring series are one row; per-occurrence changes are exceptions.
 * - Soft links to Members / Cells / Churches / Programs only.
 */
(function () {
  "use strict";

  var KEYS = {
    items: "ce-data-layer:pastor-agenda-items",
    participants: "ce-data-layer:pastor-agenda-participants",
    exceptions: "ce-data-layer:pastor-agenda-exceptions",
    history: "ce-data-layer:pastor-agenda-history",
    followups: "ce-data-layer:pastor-agenda-followups",
    followupEntries: "ce-data-layer:pastor-agenda-followup-entries",
    notificationQueue: "ce-data-layer:pastor-agenda-notification-queue",
  };
  var memory = { items: null, participants: null, exceptions: null, history: null, followups: null, followupEntries: null, notificationQueue: null };

  var STATUS = {
    PENDING: "Pending",
    APPROVED: "Approved",
    RESCHEDULE_PROPOSED: "Reschedule Proposed",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
    COMPLETED: "Completed",
  };

  function resolveDataSource() {
    try {
      var runtime = window.__CE_ENV__ && window.__CE_ENV__.VITE_DATA_SOURCE;
      var fromBundle =
        window.CESupabase && typeof window.CESupabase.getDataSource === "function"
          ? window.CESupabase.getDataSource()
          : window.CEDataLayer && typeof window.CEDataLayer.getDataSource === "function"
            ? window.CEDataLayer.getDataSource()
            : "";
      var value = String(runtime || fromBundle || "supabase").trim().toLowerCase();
      if (value === "local" || value === "api" || value === "supabase" || value === "mock") return value;
    } catch (_) {}
    return "supabase";
  }

  function resolveApi() {
    var fn = function (name) {
      return function (obj) {
        return obj && typeof obj[name] === "function";
      };
    };
    var probes = [fn("listPastorAgendaItems"), fn("createPastorAgendaItem"), fn("approvePastorAgendaItem")];
    var candidates = [
      { obj: window.CESupabase, via: "CESupabase" },
      { obj: window.CEDataLayer && window.CEDataLayer.pastorAgenda, via: "CEDataLayer.pastorAgenda" },
      { obj: window.CEPastorAgenda, via: "CEPastorAgenda" },
    ];
    for (var i = 0; i < candidates.length; i++) {
      var candidate = candidates[i];
      if (!candidate.obj) continue;
      if (typeof candidate.obj.dualWriteRecord === "function") continue;
      for (var j = 0; j < probes.length; j++) {
        if (probes[j](candidate.obj)) return { api: candidate.obj, via: candidate.via };
      }
    }
    return { api: null, via: "none" };
  }

  function load(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function save(key, rows) {
    try {
      localStorage.setItem(key, JSON.stringify(rows));
    } catch (e) {
      console.warn("[CE Pastor Agenda] persist failed", key, e);
    }
  }

  function store(kind) {
    var source = resolveDataSource();
    if (source === "local") return { rows: load(KEYS[kind]), persist: true };
    if (!memory[kind]) memory[kind] = [];
    return { rows: memory[kind], persist: false };
  }

  function ok(data) {
    return { ok: true, data: data };
  }
  function fail(error, code) {
    return { ok: false, error: error || "Erro", code: code || "FALLBACK_ERROR" };
  }
  function nowIso() {
    return new Date().toISOString();
  }
  function toMs(value) {
    var ms = value ? new Date(value).getTime() : NaN;
    return isFinite(ms) ? ms : NaN;
  }
  function sk(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function pure() {
    function list(kind) {
      return ok(store(kind).rows.slice());
    }
    function create(kind, prefix, payload) {
      var s = store(kind);
      var row = Object.assign({}, payload, {
        id: (payload && payload.id) || prefix + Date.now(),
        created_at: (payload && payload.created_at) || nowIso(),
        updated_at: nowIso(),
      });
      s.rows.unshift(row);
      if (s.persist) save(KEYS[kind], s.rows);
      return ok(row);
    }
    function update(kind, id, payload) {
      var s = store(kind);
      var i = s.rows.findIndex(function (r) {
        return String(r.id) === String(id);
      });
      if (i < 0) return fail("Não encontrado", "NOT_FOUND");
      s.rows[i] = Object.assign({}, s.rows[i], payload, { id: s.rows[i].id, updated_at: nowIso() });
      if (s.persist) save(KEYS[kind], s.rows);
      return ok(s.rows[i]);
    }
    function remove(kind, id) {
      var s = store(kind);
      var i = s.rows.findIndex(function (r) {
        return String(r.id) === String(id);
      });
      if (i < 0) return fail("Não encontrado", "NOT_FOUND");
      s.rows.splice(i, 1);
      if (s.persist) save(KEYS[kind], s.rows);
      return ok(true);
    }
    function findItem(id) {
      return store("items").rows.find(function (r) {
        return String(r.id) === String(id);
      });
    }
    function history(entry) {
      return create("history", "pah-", Object.assign({ action: "updated" }, entry || {}));
    }
    function change(id, patch, action, note, actor) {
      var before = findItem(id);
      if (!before) return fail("Compromisso não encontrado", "NOT_FOUND");
      var result = update("items", id, Object.assign({}, patch, { updated_at: nowIso() }));
      if (!result.ok) return result;
      history({
        agenda_item_id: id,
        action: action,
        from_status: before.status,
        to_status: result.data.status,
        from_start_at: before.start_at,
        to_start_at: result.data.start_at,
        from_end_at: before.end_at,
        to_end_at: result.data.end_at,
        note: note || "",
        actor_user_id: (actor && (actor.decided_by || actor.last_changed_by)) || null,
        actor_name: (actor && (actor.decided_by_name || actor.last_changed_by_name)) || "",
      });
      return result;
    }
    function inRange(item, from, to) {
      var start = toMs(item.start_at);
      var end = toMs(item.end_at) || start;
      return isFinite(start) && start <= to && end >= from;
    }

    return {
      listPastorAgendaItems: function () {
        return list("items");
      },
      getPastorAgendaItemById: function (id) {
        var row = findItem(id);
        return row ? ok(row) : ok(null);
      },
      createPastorAgendaItem: function (p) {
        return create("items", "pa-", Object.assign({ status: STATUS.PENDING, all_day: false }, p || {}));
      },
      updatePastorAgendaItem: function (id, p) {
        return update("items", id, p || {});
      },
      deletePastorAgendaItem: function (id) {
        return remove("items", id);
      },
      getPastorAgendaItemsByStatus: function (status) {
        return ok(store("items").rows.filter(function (r) {
          return sk(r.status) === sk(status);
        }));
      },
      getPastorAgendaItemsPendingApproval: function () {
        return pure().getPastorAgendaItemsByStatus(STATUS.PENDING);
      },
      getPastorAgendaItemsByChurch: function (churchId) {
        return ok(store("items").rows.filter(function (r) {
          return String(r.church_id || "") === String(churchId);
        }));
      },
      getPastorAgendaItemsByMember: function (memberId) {
        return ok(store("items").rows.filter(function (r) {
          return String(r.member_id || "") === String(memberId);
        }));
      },
      getPastorAgendaItemsByCell: function (cellId) {
        return ok(store("items").rows.filter(function (r) {
          return String(r.cell_id || "") === String(cellId);
        }));
      },
      getPastorAgendaItemsByCellGroup: function (cellGroupId) {
        return ok(store("items").rows.filter(function (r) {
          return String(r.cell_group_id || "") === String(cellGroupId);
        }));
      },
      getPastorAgendaItemsByDateRange: function (startIso, endIso) {
        var from = toMs(startIso);
        var to = toMs(endIso);
        return ok(store("items").rows.filter(function (r) {
          return inRange(r, from, to);
        }));
      },
      getTodayPastorAgendaItems: function () {
        var now = new Date();
        var start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).toISOString();
        var end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString();
        return pure().getPastorAgendaItemsByDateRange(start, end);
      },
      getUpcomingPastorAgendaItems: function (fromIso, days) {
        var from = fromIso || nowIso();
        var to = new Date(new Date(from).getTime() + (days || 30) * 86400000).toISOString();
        var fromMs = toMs(from);
        var toMsValue = toMs(to);
        return ok(
          store("items").rows
            .filter(function (r) {
              return inRange(r, fromMs, toMsValue) && r.status !== STATUS.CANCELLED && r.status !== STATUS.REJECTED;
            })
            .sort(function (a, b) {
              return String(a.start_at || "").localeCompare(String(b.start_at || ""));
            }),
        );
      },
      approvePastorAgendaItem: function (id, p) {
        p = p || {};
        var item = findItem(id) || {};
        var start = p.start_at || item.proposed_start_at || item.start_at;
        var end = p.end_at || item.proposed_end_at || item.end_at || start;
        return change(
          id,
          {
            status: STATUS.APPROVED,
            start_at: start,
            end_at: end,
            decided_by: p.decided_by || null,
            decided_by_name: p.decided_by_name || "",
            decided_at: nowIso(),
            decision_note: p.decision_note || "",
            proposed_start_at: null,
            proposed_end_at: null,
          },
          "approved",
          p.decision_note || "",
          p,
        );
      },
      proposePastorAgendaReschedule: function (id, startAt, endAt, note, p) {
        if (!startAt) return fail("Nova data/hora é obrigatória", "VALIDATION");
        p = p || {};
        return change(
          id,
          {
            status: STATUS.RESCHEDULE_PROPOSED,
            proposed_start_at: startAt,
            proposed_end_at: endAt || startAt,
            proposed_by: p.proposed_by || null,
            proposed_by_name: p.proposed_by_name || "",
            proposed_at: nowIso(),
            decision_note: note || "",
            decided_by: p.proposed_by || null,
            decided_by_name: p.proposed_by_name || "",
            decided_at: nowIso(),
          },
          "reschedule_proposed",
          note || "",
          p,
        );
      },
      rejectPastorAgendaItem: function (id, note, p) {
        if (!String(note || "").trim()) return fail("Motivo da rejeição é obrigatório", "VALIDATION");
        p = p || {};
        return change(
          id,
          {
            status: STATUS.REJECTED,
            decision_note: note,
            decided_by: p.decided_by || null,
            decided_by_name: p.decided_by_name || "",
            decided_at: nowIso(),
          },
          "rejected",
          note,
          p,
        );
      },
      acceptPastorAgendaProposal: function (id, p) {
        p = p || {};
        var item = findItem(id) || {};
        if (!item.proposed_start_at) return fail("Não existe proposta de reagendamento", "VALIDATION");
        return change(
          id,
          {
            status: STATUS.APPROVED,
            start_at: item.proposed_start_at,
            end_at: item.proposed_end_at || item.proposed_start_at,
            proposed_start_at: null,
            proposed_end_at: null,
            decided_at: nowIso(),
            last_changed_by: p.last_changed_by || null,
            last_changed_by_name: p.last_changed_by_name || "",
            last_change_reason: p.last_change_reason || "Proposta aceite",
          },
          "reschedule_accepted",
          p.last_change_reason || "Proposta aceite",
          p,
        );
      },
      postponePastorAgendaItem: function (id, startAt, endAt, reason, p) {
        return move(id, startAt, endAt, reason, "postponed", p);
      },
      movePastorAgendaItemSooner: function (id, startAt, endAt, reason, p) {
        return move(id, startAt, endAt, reason, "moved_sooner", p);
      },
      cancelPastorAgendaItem: function (id, reason, p) {
        p = p || {};
        return change(
          id,
          {
            status: STATUS.CANCELLED,
            last_changed_by: p.last_changed_by || null,
            last_changed_by_name: p.last_changed_by_name || "",
            last_change_reason: reason || "",
          },
          "cancelled",
          reason || "",
          p,
        );
      },
      completePastorAgendaItem: function (id, p) {
        p = p || {};
        return change(id, { status: STATUS.COMPLETED }, "completed", p.last_change_reason || "", p);
      },
      listPastorAgendaParticipants: function (itemId) {
        var rows = store("participants").rows;
        if (itemId) {
          rows = rows.filter(function (r) {
            return String(r.agenda_item_id || "") === String(itemId);
          });
        }
        return ok(rows.slice());
      },
      createPastorAgendaParticipant: function (p) {
        return create("participants", "pap-", Object.assign({ headcount: 1 }, p || {}));
      },
      updatePastorAgendaParticipant: function (id, p) {
        return update("participants", id, p || {});
      },
      deletePastorAgendaParticipant: function (id) {
        return remove("participants", id);
      },
      listPastorAgendaExceptions: function (seriesId) {
        var rows = store("exceptions").rows;
        if (seriesId) {
          rows = rows.filter(function (r) {
            return String(r.series_id || "") === String(seriesId);
          });
        }
        return ok(rows.slice());
      },
      createPastorAgendaException: function (p) {
        return create("exceptions", "pae-", Object.assign({ action: "cancelled" }, p || {}));
      },
      deletePastorAgendaException: function (id) {
        return remove("exceptions", id);
      },
      listPastorAgendaHistory: function (itemId) {
        var rows = store("history").rows;
        if (itemId) {
          rows = rows.filter(function (r) {
            return String(r.agenda_item_id || "") === String(itemId);
          });
        }
        return ok(
          rows.slice().sort(function (a, b) {
            return String(b.created_at || "").localeCompare(String(a.created_at || ""));
          }),
        );
      },
      createPastorAgendaHistory: function (p) {
        return create("history", "pah-", Object.assign({ action: "updated" }, p || {}));
      },
      listPastorAgendaFollowUps: function () {
        return list("followups");
      },
      getPastorAgendaFollowUpById: function (id) {
        var row = store("followups").rows.find(function (r) { return String(r.id) === String(id); });
        return row ? ok(row) : ok(null);
      },
      createPastorAgendaFollowUp: function (p) {
        return create("followups", "paf-", Object.assign({ status: "Pending", progress_score: 0 }, p || {}));
      },
      updatePastorAgendaFollowUp: function (id, p) {
        return update("followups", id, p || {});
      },
      deletePastorAgendaFollowUp: function (id) {
        return remove("followups", id);
      },
      getPastorAgendaFollowUpsByAgendaItem: function (itemId) {
        return ok(store("followups").rows.filter(function (r) { return String(r.agenda_item_id || "") === String(itemId); }));
      },
      getPastorAgendaFollowUpsByStatus: function (status) {
        return ok(store("followups").rows.filter(function (r) { return sk(r.status) === sk(status); }));
      },
      getPastorAgendaFollowUpsByChurch: function (churchId) {
        return ok(store("followups").rows.filter(function (r) { return String(r.church_id || "") === String(churchId); }));
      },
      getOverduePastorAgendaFollowUps: function (fromIso) {
        var now = toMs(fromIso || nowIso());
        return ok(store("followups").rows.filter(function (r) {
          var due = toMs(r.next_check_at);
          return isFinite(due) && due < now && ["Overcome", "Closed", "NoChange"].indexOf(String(r.status || "")) < 0;
        }));
      },
      getPastorAgendaFollowUpsNeedingAttention: function () {
        var now = Date.now();
        return ok(store("followups").rows.filter(function (r) {
          if (["Pending", "Contacted", "InProgress", "NeedsEscalation"].indexOf(String(r.status || "")) < 0) return false;
          var due = toMs(r.next_check_at);
          return !isFinite(due) || due <= now + 7 * 86400000;
        }));
      },
      createPastorAgendaFollowUpFromItem: function (itemId, p) {
        p = p || {};
        var existing = store("followups").rows.find(function (r) { return String(r.agenda_item_id || "") === String(itemId); });
        if (existing) return ok(existing);
        var item = store("items").rows.find(function (r) { return String(r.id) === String(itemId); });
        if (!item) return fail("Compromisso não encontrado", "NOT_FOUND");
        var checkpoints = (p.metadata && p.metadata.checkpoints) || [7, 30, 90];
        var due = new Date(item.start_at || nowIso());
        due.setDate(due.getDate() + Number(checkpoints[0] || 7));
        return create("followups", "paf-", Object.assign({
          agenda_item_id: item.id,
          church_id: item.church_id || null,
          member_id: item.member_id || null,
          person_name: item.member_name || item.contact_name || item.title || "",
          phone: item.contact_phone || "",
          motive_category: p.motive_category || "other",
          expected_outcome: p.expected_outcome || "",
          checkpoint_date: due.toISOString().slice(0, 10),
          next_check_at: due.toISOString(),
          status: "Pending",
          progress_score: 0,
          assigned_to_user_id: p.assigned_to_user_id || null,
          assigned_to_name: p.assigned_to_name || "",
          notes: p.notes || "",
          metadata: Object.assign({ checkpoints: checkpoints, checkpoint_index: 0 }, p.metadata || {}),
          created_by: p.created_by || null,
          created_by_name: p.created_by_name || "",
        }, p));
      },
      addPastorAgendaFollowUpEntry: function (followupId, p) {
        p = p || {};
        var parent = store("followups").rows.find(function (r) { return String(r.id) === String(followupId); });
        if (!parent) return fail("Acompanhamento não encontrado", "NOT_FOUND");
        var entry = create("followupEntries", "pafe-", Object.assign({ followup_id: followupId, entry_date: nowIso(), channel: "in_person", status_from: parent.status, status_to: p.status_to || parent.status }, p));
        var checkpoints = (parent.metadata && parent.metadata.checkpoints) || [7, 30, 90];
        var index = Math.min(Number((parent.metadata && parent.metadata.checkpoint_index) || 0) + 1, checkpoints.length - 1);
        var next = new Date();
        next.setDate(next.getDate() + Number(checkpoints[index] || 30));
        update("followups", followupId, {
          status: p.status_to || parent.status,
          progress_score: p.score != null ? p.score : parent.progress_score,
          last_contact_at: nowIso(),
          next_check_at: next.toISOString(),
          checkpoint_date: next.toISOString().slice(0, 10),
          metadata: Object.assign({}, parent.metadata || {}, { checkpoints: checkpoints, checkpoint_index: index }),
        });
        return entry;
      },
      resolvePastorAgendaFollowUp: function (id, summary, score, actor) {
        actor = actor || {};
        return update("followups", id, { status: "Overcome", outcome_summary: summary, progress_score: score == null ? 100 : score, closed_at: nowIso(), updated_by: actor.updated_by || null, updated_by_name: actor.updated_by_name || "" });
      },
      escalatePastorAgendaFollowUp: function (id, note, actor) {
        actor = actor || {};
        return update("followups", id, { status: "NeedsEscalation", notes: note, updated_by: actor.updated_by || null, updated_by_name: actor.updated_by_name || "" });
      },
      closePastorAgendaFollowUp: function (id, note, actor) {
        actor = actor || {};
        return update("followups", id, { status: "Closed", outcome_summary: note || "", closed_at: nowIso(), updated_by: actor.updated_by || null, updated_by_name: actor.updated_by_name || "" });
      },
      reopenPastorAgendaFollowUp: function (id, actor) {
        actor = actor || {};
        return update("followups", id, { status: "InProgress", closed_at: null, updated_by: actor.updated_by || null, updated_by_name: actor.updated_by_name || "" });
      },
      listPastorAgendaFollowUpEntries: function (followupId) {
        var rows = store("followupEntries").rows;
        if (followupId) rows = rows.filter(function (r) { return String(r.followup_id || "") === String(followupId); });
        return ok(rows.slice().sort(function (a, b) { return String(b.entry_date || "").localeCompare(String(a.entry_date || "")); }));
      },
      getPastorAgendaFollowUpStats: function () {
        var rows = store("followups").rows;
        var by = function (s) { return rows.filter(function (r) { return r.status === s; }).length; };
        var terminal = by("Overcome") + by("Closed") + by("NoChange");
        return ok({
          total: rows.length, pending: by("Pending"), inProgress: by("InProgress") + by("Contacted"),
          overcome: by("Overcome"), noChange: by("NoChange"), escalated: by("NeedsEscalation"), closed: by("Closed"),
          overdue: 0, resolutionRate: terminal ? Math.round((by("Overcome") / terminal) * 100) : 0, byMotive: {},
        });
      },
      listPastorAgendaNotificationQueue: function () {
        return list("notificationQueue");
      },
      enqueuePastorAgendaNotification: function (p) {
        return create("notificationQueue", "pan-", Object.assign({ channel: "whatsapp", status: "queued", attempts: 0 }, p || {}));
      },
      markPastorAgendaNotificationSent: function (id, providerMessageId) {
        return update("notificationQueue", id, { status: "sent", provider_message_id: providerMessageId || "", sent_at: nowIso() });
      },
      markPastorAgendaNotificationFailed: function (id, error) {
        return update("notificationQueue", id, { status: "failed", error: error || "" });
      },
      expandPastorAgendaOccurrences: function (items, exceptions, rangeStart, rangeEnd) {
        return expand(items || [], exceptions || [], rangeStart, rangeEnd);
      },
      detectPastorAgendaConflicts: function (candidate, items, exceptions) {
        var start = toMs(candidate && candidate.start_at);
        var end = toMs(candidate && candidate.end_at) || start;
        if (!isFinite(start) || !isFinite(end)) return [];
        var occurrences = expand(items || [], exceptions || [], new Date(start - 86400000).toISOString(), new Date(end + 86400000).toISOString());
        var seen = {};
        var conflicts = [];
        occurrences.forEach(function (o) {
          if (String(o.item.id) === String((candidate && candidate.id) || "")) return;
          if (o.item.status === STATUS.CANCELLED || o.item.status === STATUS.REJECTED) return;
          var s = toMs(o.occurrence_start_at);
          var e = toMs(o.occurrence_end_at) || s;
          if (s < end && e > start && !seen[o.item.id]) {
            seen[o.item.id] = true;
            conflicts.push(Object.assign({}, o.item, { start_at: o.occurrence_start_at, end_at: o.occurrence_end_at }));
          }
        });
        return conflicts;
      },
      getPastorAgendaOverviewStats: function () {
        var items = store("items").rows;
        var byStatus = {};
        items.forEach(function (i) {
          var k = i.status || STATUS.PENDING;
          byStatus[k] = (byStatus[k] || 0) + 1;
        });
        return ok({
          total: items.length,
          pending: byStatus[STATUS.PENDING] || 0,
          approved: byStatus[STATUS.APPROVED] || 0,
          rescheduleProposed: byStatus[STATUS.RESCHEDULE_PROPOSED] || 0,
          rejected: byStatus[STATUS.REJECTED] || 0,
          cancelled: byStatus[STATUS.CANCELLED] || 0,
          completed: byStatus[STATUS.COMPLETED] || 0,
          byStatus: byStatus,
        });
      },
      ensurePastorAgendaSeeded: function () {
        var supabase = window.CESupabase || {};
        var map = {
          items: supabase.PASTOR_AGENDA_ITEMS_SEED,
          participants: supabase.PASTOR_AGENDA_PARTICIPANTS_SEED,
          exceptions: supabase.PASTOR_AGENDA_EXCEPTIONS_SEED,
          history: supabase.PASTOR_AGENDA_HISTORY_SEED,
          followups: supabase.PASTOR_AGENDA_FOLLOWUPS_SEED,
          followupEntries: supabase.PASTOR_AGENDA_FOLLOWUP_ENTRIES_SEED,
        };
        Object.keys(KEYS).forEach(function (kind) {
          var s = store(kind);
          if (!s.rows.length && Array.isArray(map[kind])) {
            s.rows.push.apply(s.rows, map[kind].map(function (r) { return Object.assign({}, r); }));
            if (s.persist) save(KEYS[kind], s.rows);
          }
        });
        return ok(true);
      },
      getPastorAgendaDataSourceInfo: function () {
        return {
          source: resolveDataSource(),
          provider: resolveDataSource() === "local" ? "local-bridge" : "live-provider",
          ready: true,
          description: "Pastor Agenda data bridge",
          domain: "pastorAgenda",
        };
      },
      getInfo: function () {
        return pure().getPastorAgendaDataSourceInfo();
      },
    };

    function move(id, startAt, endAt, reason, action, p) {
      if (!startAt) return fail("Nova data/hora é obrigatória", "VALIDATION");
      p = p || {};
      return change(
        id,
        {
          start_at: startAt,
          end_at: endAt || startAt,
          last_changed_by: p.last_changed_by || null,
          last_changed_by_name: p.last_changed_by_name || "",
          last_change_reason: reason || "",
        },
        action,
        reason || "",
        p,
      );
    }
  }

  // Compact recurrence expansion for local fallback (DAILY / WEEKLY + BYDAY).
  var WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  function parseRule(rule) {
    var map = {};
    String(rule || "")
      .split(";")
      .forEach(function (part) {
        var pair = part.split("=");
        if (pair.length === 2) map[pair[0].trim().toUpperCase()] = pair[1].trim().toUpperCase();
      });
    return { freq: map.FREQ || "", byDay: map.BYDAY ? map.BYDAY.split(",") : [] };
  }
  function expand(items, exceptions, rangeStart, rangeEnd) {
    var from = toMs(rangeStart);
    var to = toMs(rangeEnd);
    if (!isFinite(from) || !isFinite(to)) return [];
    var out = [];
    items.forEach(function (item) {
      var start = toMs(item.start_at);
      if (!isFinite(start)) return;
      if (item.status === STATUS.CANCELLED || item.status === STATUS.REJECTED) return;
      var end = toMs(item.end_at);
      var duration = isFinite(end) ? Math.max(0, end - start) : 0;
      var rule = parseRule(item.recurrence_rule);
      var seriesId = String(item.series_id || item.id);
      var seriesExceptions = exceptions.filter(function (x) {
        return String(x.series_id || "") === seriesId;
      });
      function push(occMs) {
        if (occMs > to || occMs + duration < from) return;
        var match = null;
        seriesExceptions.forEach(function (x) {
          if (toMs(x.occurrence_start_at) === occMs) match = x;
        });
        if (match) {
          if (sk(match.action) === "cancelled") return;
          var moved = toMs(match.new_start_at);
          if (isFinite(moved)) {
            out.push({ item: item, occurrence_start_at: new Date(moved).toISOString(), occurrence_end_at: new Date(moved + duration).toISOString(), is_exception: true, exception_action: match.action || null });
            return;
          }
        }
        out.push({ item: item, occurrence_start_at: new Date(occMs).toISOString(), occurrence_end_at: new Date(occMs + duration).toISOString(), is_exception: false });
      }
      if (!rule.freq) {
        push(start);
        return;
      }
      var until = item.recurrence_until ? new Date(item.recurrence_until + "T23:59:59").getTime() : Infinity;
      var template = new Date(start);
      var cursor = new Date(start);
      cursor.setHours(0, 0, 0, 0);
      if (rule.freq === "WEEKLY") cursor.setDate(cursor.getDate() - 7);
      for (var day = new Date(cursor); day.getTime() <= to && day.getTime() <= until; day.setDate(day.getDate() + 1)) {
        var matches = rule.freq === "DAILY" || (rule.byDay.length ? rule.byDay.indexOf(WEEKDAYS[day.getDay()]) >= 0 : day.getDay() === template.getDay());
        if (!matches) continue;
        var occ = new Date(day);
        occ.setHours(template.getHours(), template.getMinutes(), template.getSeconds(), 0);
        if (occ.getTime() >= start) push(occ.getTime());
      }
    });
    return out.sort(function (a, b) {
      return a.occurrence_start_at.localeCompare(b.occurrence_start_at);
    });
  }

  function wrap(value) {
    return Promise.resolve(value);
  }

  function call(method, args) {
    var resolved = resolveApi();
    if (resolved.api && typeof resolved.api[method] === "function") {
      try {
        var result = resolved.api[method].apply(resolved.api, args || []);
        if (result && typeof result.then === "function") {
          return result.catch(function (error) {
            return fail(error && error.message ? error.message : "Live data request failed", "LIVE_DATA_UNAVAILABLE");
          });
        }
        return wrap(result);
      } catch (e) {
        return wrap(fail(e && e.message ? e.message : "Live data request failed", "LIVE_DATA_UNAVAILABLE"));
      }
    }
    if (resolveDataSource() !== "local") {
      return wrap(fail("Live Pastor Agenda provider is unavailable", "LIVE_DATA_UNAVAILABLE"));
    }
    var fallback = pure();
    if (typeof fallback[method] === "function") {
      try {
        return wrap(fallback[method].apply(fallback, args || []));
      } catch (e2) {
        return wrap(fail(e2 && e2.message ? e2.message : "fallback error"));
      }
    }
    return wrap(fail("Method not available: " + method, "NOT_IMPLEMENTED"));
  }

  var methods = [
    "listPastorAgendaItems",
    "getPastorAgendaItemById",
    "createPastorAgendaItem",
    "updatePastorAgendaItem",
    "deletePastorAgendaItem",
    "getPastorAgendaItemsByChurch",
    "getPastorAgendaItemsByStatus",
    "getPastorAgendaItemsByDateRange",
    "getPastorAgendaItemsByMember",
    "getPastorAgendaItemsByCell",
    "getPastorAgendaItemsByCellGroup",
    "getPastorAgendaItemsPendingApproval",
    "getTodayPastorAgendaItems",
    "getUpcomingPastorAgendaItems",
    "approvePastorAgendaItem",
    "proposePastorAgendaReschedule",
    "rejectPastorAgendaItem",
    "acceptPastorAgendaProposal",
    "postponePastorAgendaItem",
    "movePastorAgendaItemSooner",
    "cancelPastorAgendaItem",
    "completePastorAgendaItem",
    "listPastorAgendaParticipants",
    "createPastorAgendaParticipant",
    "updatePastorAgendaParticipant",
    "deletePastorAgendaParticipant",
    "listPastorAgendaExceptions",
    "createPastorAgendaException",
    "deletePastorAgendaException",
    "listPastorAgendaHistory",
    "createPastorAgendaHistory",
    "listPastorAgendaFollowUps",
    "getPastorAgendaFollowUpById",
    "createPastorAgendaFollowUp",
    "updatePastorAgendaFollowUp",
    "deletePastorAgendaFollowUp",
    "getPastorAgendaFollowUpsByAgendaItem",
    "getPastorAgendaFollowUpsByStatus",
    "getPastorAgendaFollowUpsByChurch",
    "getOverduePastorAgendaFollowUps",
    "getPastorAgendaFollowUpsNeedingAttention",
    "createPastorAgendaFollowUpFromItem",
    "addPastorAgendaFollowUpEntry",
    "resolvePastorAgendaFollowUp",
    "escalatePastorAgendaFollowUp",
    "closePastorAgendaFollowUp",
    "reopenPastorAgendaFollowUp",
    "listPastorAgendaFollowUpEntries",
    "getPastorAgendaFollowUpStats",
    "listPastorAgendaNotificationQueue",
    "enqueuePastorAgendaNotification",
    "markPastorAgendaNotificationSent",
    "markPastorAgendaNotificationFailed",
    "expandPastorAgendaOccurrences",
    "detectPastorAgendaConflicts",
    "getPastorAgendaOverviewStats",
    "ensurePastorAgendaSeeded",
    "getPastorAgendaDataSourceInfo",
    "getInfo",
  ];

  var dataApi = {
    STATUS: STATUS,
    dualWriteRecord: function (kind, mode, record) {
      if (!record) return Promise.resolve({ ok: true, skipped: true });
      if (kind === "pastorAgenda" || kind === "agenda" || kind === "pastorAgendaItem") {
        if (mode === "create") return call("createPastorAgendaItem", [record]);
        if (mode === "update") return call("updatePastorAgendaItem", [record.id, record]);
        if (mode === "delete") return call("deletePastorAgendaItem", [record.id]);
      }
      return Promise.resolve({ ok: true, skipped: true });
    },
  };
  methods.forEach(function (m) {
    dataApi[m] = function () {
      return call(m, Array.prototype.slice.call(arguments));
    };
  });

  window.CEPastorAgenda = Object.assign({}, window.CEPastorAgenda || {}, dataApi);
  window.CEDataLayer = window.CEDataLayer || {};
  if (!window.CEDataLayer.pastorAgenda) window.CEDataLayer.pastorAgenda = dataApi;
  if (!window.CEDataLayer.pastorAgendaItems) window.CEDataLayer.pastorAgendaItems = dataApi;

  try {
    console.info("[CE Pastor Agenda] bridge ready", dataApi.getInfo());
  } catch (_) {}
})();
