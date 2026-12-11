/**
 * CE Portal - Pastor's Agenda / Gabinete Pastoral UI.
 * Standalone module: reads/writes through window.CEPastorAgenda (data bridge).
 * Every new item goes to the Pastor for approval; after approval the agenda
 * manager may postpone, cancel or move it sooner.
 */
(function () {
  "use strict";

  var STATUS = {
    PENDING: "Pending",
    APPROVED: "Approved",
    RESCHEDULE_PROPOSED: "Reschedule Proposed",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
    COMPLETED: "Completed",
  };

  var TYPE_LABELS = {
    member_meeting: { pt: "Encontro com membro", en: "Member meeting", icon: "bi-person" },
    member_visit: { pt: "Visita a membro", en: "Member visit", icon: "bi-house-heart" },
    cell_visit: { pt: "Visita a célula", en: "Cell visit", icon: "bi-diagram-3" },
    church_visit: { pt: "Visita a igreja", en: "Church visit", icon: "bi-building" },
    group_meeting: { pt: "Grupo completo", en: "Whole group", icon: "bi-people" },
    conference: { pt: "Conferência", en: "Conference", icon: "bi-mic" },
    masterclass: { pt: "MasterClass", en: "MasterClass", icon: "bi-mortarboard" },
    preaching: { pt: "Pregação", en: "Preaching", icon: "bi-book" },
    prayer: { pt: "Oração / Atalaias", en: "Prayer / Watchman", icon: "bi-hourglass-split" },
    counseling: { pt: "Aconselhamento", en: "Counseling", icon: "bi-chat-heart" },
    service: { pt: "Culto", en: "Service", icon: "bi-bank" },
    trip: { pt: "Viagem", en: "Trip", icon: "bi-airplane" },
    other: { pt: "Outro", en: "Other", icon: "bi-calendar-event" },
  };

  var state = {
    view: "agenda",
    range: "upcoming",
    month: new Date().getMonth(),
    year: new Date().getFullYear(),
    mode: "list",
    items: [],
    exceptions: [],
    participants: [],
    history: [],
    followups: [],
    followupEntries: [],
    occurrences: [],
    stats: null,
    loading: false,
    error: "",
  };
  var openDrawerItemId = null;

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  function getLang() {
    if (typeof window.getLang === "function") return window.getLang();
    if (typeof window.lang === "string") return window.lang;
    try {
      var stored = localStorage.getItem("ce-dashboard-lang") || localStorage.getItem("ce_lang") || localStorage.getItem("ce_language");
      if (stored) return stored;
    } catch (_) {}
    return "pt";
  }
  function isPt() {
    return getLang() === "pt";
  }
  function t(pt, en) {
    return isPt() ? pt : en;
  }
  function escapeHtml(value) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(value);
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function escapeAttr(value) {
    return escapeHtml(value);
  }
  function activeUser() {
    if (window.activeUser) return window.activeUser;
    if (window.currentUser) return window.currentUser;
    if (window.state && window.state.activeUser) return window.state.activeUser;
    try {
      return JSON.parse(localStorage.getItem("ce-auth-user") || "null") || {};
    } catch (_) {
      return {};
    }
  }
  function userId() {
    var user = activeUser();
    return user.id || user.user_id || user.auth_user_id || null;
  }
  function userName() {
    var user = activeUser();
    return user.full_name || user.name || user.fullName || user.email || "";
  }
  function userChurchId() {
    var user = activeUser();
    return user.church_id || user.churchId || null;
  }
  function can(action) {
    try {
      var ac = window.CEAccessControl;
      if (ac && typeof ac.canPerformAction === "function") {
        return !!ac.canPerformAction(activeUser(), "pastorAgenda", action);
      }
    } catch (_) {}
    var role = String(
      (activeUser() && (activeUser().role || activeUser().role_name || activeUser().roleName)) || "",
    ).toLowerCase();
    if (/super admin|main pastor|group pastor|pastor do grupo|agenda/.test(role)) return true;
    return action === "view";
  }
  function typeInfo(type) {
    return TYPE_LABELS[type] || TYPE_LABELS.other;
  }
  function typeLabel(type) {
    var info = typeInfo(type);
    return isPt() ? info.pt : info.en;
  }
  function statusLabel(status) {
    var map = {
      Pending: t("Pendente", "Pending"),
      Approved: t("Aprovado", "Approved"),
      "Reschedule Proposed": t("Reagendamento proposto", "Reschedule proposed"),
      Rejected: t("Rejeitado", "Rejected"),
      Cancelled: t("Cancelado", "Cancelled"),
      Completed: t("Concluído", "Completed"),
    };
    return map[status] || status || t("Pendente", "Pending");
  }
  function statusClass(status) {
    if (status === STATUS.APPROVED) return "badge-approved";
    if (status === STATUS.REJECTED) return "badge-rejected";
    if (status === STATUS.CANCELLED) return "badge-cancelled";
    if (status === STATUS.COMPLETED) return "badge-completed";
    if (status === STATUS.RESCHEDULE_PROPOSED) return "badge-proposed";
    return "badge-pending";
  }
  function fmtDate(value) {
    var d = value ? new Date(value) : null;
    if (!d || isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(isPt() ? "pt-PT" : "en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);
  }
  function fmtDay(value) {
    var d = value ? new Date(value) : null;
    if (!d || isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(isPt() ? "pt-PT" : "en-GB", {
      weekday: "long",
      day: "2-digit",
      month: "long",
    }).format(d);
  }
  function fmtTime(value) {
    var d = value ? new Date(value) : null;
    if (!d || isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat(isPt() ? "pt-PT" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  }
  function formatCountdown(ms) {
    var total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    var days = Math.floor(total / 86400);
    var hours = Math.floor((total % 86400) / 3600);
    var minutes = Math.floor((total % 3600) / 60);
    var seconds = total % 60;
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return (days ? days + "d " : "") + pad(hours) + ":" + pad(minutes) + ":" + pad(seconds);
  }
  function tickPastorAgendaCountdowns() {
    var nodes = document.querySelectorAll("[data-pa-countdown]");
    var now = Date.now();
    Array.prototype.forEach.call(nodes, function (el) {
      var start = new Date(el.getAttribute("data-start")).getTime();
      var end = new Date(el.getAttribute("data-end")).getTime();
      if (!isFinite(start)) {
        el.textContent = "";
        return;
      }
      if (now < start) {
        el.className = "pa-countdown";
        el.textContent = (isPt() ? "Em " : "In ") + formatCountdown(start - now);
      } else if (!isFinite(end) || now <= end) {
        el.className = "pa-countdown is-live";
        el.textContent = t("Em curso", "Live") + " · " + formatCountdown((isFinite(end) ? end : start) - now);
      } else {
        el.className = "pa-countdown is-past";
        el.textContent = t("Terminado", "Ended");
      }
    });
  }
  function dayKey(value) {
    var d = new Date(value);
    if (isNaN(d.getTime())) return "";
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function dateInputValue(value) {
    var d = value ? new Date(value) : null;
    if (!d || isNaN(d.getTime())) return "";
    return dayKey(d);
  }
  function timeInputValue(value) {
    var d = value ? new Date(value) : null;
    if (!d || isNaN(d.getTime())) return "";
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function combineDateTime(dateValue, timeValue) {
    if (!dateValue) return "";
    return dateValue + "T" + (timeValue || "00:00") + ":00";
  }
  function nowIso() {
    return new Date().toISOString();
  }
  function api() {
    return (
      window.CEPastorAgenda ||
      (window.CEDataLayer && window.CEDataLayer.pastorAgenda) ||
      null
    );
  }
  async function call(method) {
    var bridge = api();
    if (!bridge || typeof bridge[method] !== "function") {
      return { ok: false, error: t("Camada de dados da agenda indisponível.", "Agenda data layer unavailable.") };
    }
    try {
      return await bridge[method].apply(bridge, Array.prototype.slice.call(arguments, 1));
    } catch (error) {
      return { ok: false, error: error && error.message ? error.message : String(error) };
    }
  }
  function rows(result) {
    return result && result.ok && Array.isArray(result.data) ? result.data : [];
  }
  function asArray(result) {
    if (Array.isArray(result)) return result;
    if (result && result.ok && Array.isArray(result.data)) return result.data;
    return [];
  }
  function notify(eventType, payload) {
    try {
      if (window.CENotifications && typeof window.CENotifications.notify === "function") {
        window.CENotifications.notify(eventType, payload || {});
      } else if (typeof window.createSystemNotification === "function") {
        window.createSystemNotification(eventType, payload || {});
      }
    } catch (_) {}
  }
  function toast(message, kind) {
    if (typeof window.showToast === "function") {
      try {
        window.showToast(message, kind || "success");
        return;
      } catch (_) {}
    }
    var el = document.createElement("div");
    el.className = "pa-toast " + (kind || "success");
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 3500);
  }

  // -------------------------------------------------------------------------
  // Data
  // -------------------------------------------------------------------------

  async function loadData() {
    state.loading = true;
    state.error = "";
    var results = await Promise.all([
      call("listPastorAgendaItems"),
      call("listPastorAgendaExceptions"),
      call("listPastorAgendaParticipants"),
      call("listPastorAgendaHistory"),
      call("getPastorAgendaOverviewStats"),
      call("listPastorAgendaFollowUps"),
      call("listPastorAgendaFollowUpEntries"),
    ]);
    state.items = rows(results[0]);
    state.exceptions = rows(results[1]);
    state.participants = rows(results[2]);
    state.history = rows(results[3]);
    state.stats = results[4] && results[4].ok ? results[4].data : null;
    state.followups = rows(results[5]);
    state.followupEntries = rows(results[6]);
    if (!results[0].ok) state.error = results[0].error || t("Falha ao carregar a agenda.", "Failed to load the agenda.");
    var range = rangeBounds();
    var expanded = await call("expandPastorAgendaOccurrences", state.items, state.exceptions, range.start, range.end);
    state.occurrences = asArray(expanded);
    state.loading = false;
  }

  function rangeBounds() {
    var start = new Date();
    start.setHours(0, 0, 0, 0);
    var end = new Date(start);
    if (state.range === "today") end.setDate(end.getDate() + 1);
    else if (state.range === "week") end.setDate(end.getDate() + 7);
    else if (state.range === "month") end.setMonth(end.getMonth() + 1);
    else if (state.range === "past") {
      end = start;
      start = new Date(2000, 0, 1);
    } else if (state.range === "all") {
      start = new Date(2000, 0, 1);
      end = new Date(2100, 0, 1);
    } else end.setDate(end.getDate() + 30);
    return { start: start.toISOString(), end: end.toISOString() };
  }

  function itemById(id) {
    return state.items.find(function (item) {
      return String(item.id) === String(id);
    });
  }

  function occurrenceRows() {
    if (state.range === "past") {
      return state.items
        .filter(function (item) {
          return new Date(item.start_at || 0).getTime() < Date.now() ||
            [STATUS.COMPLETED, STATUS.CANCELLED, STATUS.REJECTED].indexOf(item.status) >= 0;
        })
        .map(function (item) {
          return { item: item, occurrence_start_at: item.start_at, occurrence_end_at: item.end_at, is_exception: false };
        })
        .sort(function (a, b) {
          return String(b.occurrence_start_at || "").localeCompare(String(a.occurrence_start_at || ""));
        });
    }
    return state.occurrences.slice();
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  function setContent(html) {
    if (typeof window.setPageContent === "function") {
      window.setPageContent(html);
      return;
    }
    var container = document.getElementById("pageContent") || document.getElementById("appContent");
    if (container) container.innerHTML = html;
  }

  function kpi(label, value, icon, tone) {
    return (
      '<div class="pa-kpi ' + (tone || "") + '">' +
        '<div class="pa-kpi-icon"><i class="bi ' + icon + '"></i></div>' +
        '<div><div class="pa-kpi-value">' + escapeHtml(value) + '</div><div class="pa-kpi-label">' + escapeHtml(label) + "</div></div>" +
      "</div>"
    );
  }

  function tabs() {
    var entries = [
      ["agenda", "bi-calendar3", t("Agenda", "Agenda")],
      ["approvals", "bi-check2-square", t("Aprovações", "Approvals")],
      ["followups", "bi-arrow-repeat", t("Acompanhamentos", "Follow-ups")],
      ["reports", "bi-bar-chart-line", t("Relatórios", "Reports")],
      ["history", "bi-clock-history", t("Histórico", "History")],
    ];
    return (
      '<div class="pa-tabs">' +
      entries
        .map(function (entry) {
          return (
            '<button type="button" class="pa-tab ' + (state.view === entry[0] ? "active" : "") + '" onclick="window.renderPastorAgenda(\'' + entry[0] + '\')">' +
            '<i class="bi ' + entry[1] + ' me-1"></i>' + entry[2] +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function rangeChips() {
    var entries = [
      ["today", t("Hoje", "Today")],
      ["week", t("7 dias", "7 days")],
      ["upcoming", t("30 dias", "30 days")],
      ["month", t("Este mês", "This month")],
      ["past", t("Passado", "Past")],
      ["all", t("Tudo", "All")],
    ];
    return (
      '<div class="pa-chips">' +
      entries
        .map(function (entry) {
          return (
            '<button type="button" class="pa-chip ' + (state.range === entry[0] ? "active" : "") + '" onclick="window.setPastorAgendaRange(\'' + entry[0] + '\')">' +
            entry[1] +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function statusBadge(status) {
    return '<span class="pa-badge ' + statusClass(status) + '">' + escapeHtml(statusLabel(status)) + "</span>";
  }

  function actionButton(label, icon, onclick, tone) {
    return (
      '<button type="button" class="pa-action ' + (tone || "") + '" onclick="' + escapeAttr(onclick) + '">' +
      '<i class="bi ' + icon + ' me-1"></i>' + escapeHtml(label) +
      "</button>"
    );
  }

  function itemCard(item, occurrence) {
    var start = occurrence ? occurrence.occurrence_start_at : item.start_at;
    var end = occurrence ? occurrence.occurrence_end_at : item.end_at;
    var info = typeInfo(item.item_type);
    var audience = item.cell_name || item.cell_group_name || item.member_name || item.target_church_name || "";
    if (item.audience_kind === "visitor") {
      audience = t("Visitante", "Visitor") + (item.member_name ? ": " + item.member_name : "");
    }
    var actions = [];
    actions.push(actionButton(t("Detalhes", "Details"), "bi-eye", "window.openPastorAgendaItem('" + item.id + "')", "ghost"));
    if (state.view === "approvals") {
      if (can("approve")) {
        actions.push(actionButton(t("Aprovar", "Approve"), "bi-check-lg", "window.pastorAgendaApprove('" + item.id + "')", "primary"));
        actions.push(actionButton(t("Propor", "Propose"), "bi-arrow-repeat", "window.pastorAgendaPropose('" + item.id + "')", "ghost"));
        actions.push(actionButton(t("Rejeitar", "Reject"), "bi-x-lg", "window.pastorAgendaReject('" + item.id + "')", "danger"));
      }
    } else if (state.view === "agenda" && item.status === STATUS.RESCHEDULE_PROPOSED) {
      if (can("edit")) {
        actions.push(actionButton(t("Aceitar proposta", "Accept proposal"), "bi-check2", "window.pastorAgendaAcceptProposal('" + item.id + "')", "primary"));
      }
    } else if (state.view === "agenda" && [STATUS.PENDING, STATUS.APPROVED].indexOf(item.status) >= 0 && can("edit")) {
      actions.push(actionButton(t("Adiar", "Postpone"), "bi-arrow-right", "window.pastorAgendaMove('" + item.id + "','postpone')", "ghost"));
      actions.push(actionButton(t("Antecipar", "Sooner"), "bi-arrow-left", "window.pastorAgendaMove('" + item.id + "','sooner')", "ghost"));
      actions.push(actionButton(t("Cancelar", "Cancel"), "bi-x-circle", "window.pastorAgendaCancel('" + item.id + "')", "danger"));
    }
    return (
      '<article class="pa-card">' +
        '<div class="pa-card-time">' +
          '<span class="pa-card-hour">' + escapeHtml(item.all_day ? t("Dia inteiro", "All day") : fmtTime(start)) + "</span>" +
          (item.all_day ? "" : '<span class="pa-card-end">' + escapeHtml(fmtTime(end)) + "</span>") +
          '<span class="pa-countdown" data-pa-countdown data-start="' + escapeAttr(start || "") + '" data-end="' + escapeAttr(end || start || "") + '"></span>' +
        "</div>" +
        '<div class="pa-card-body">' +
          '<div class="pa-card-title"><i class="bi ' + info.icon + ' me-1"></i>' + escapeHtml(item.title || typeLabel(item.item_type)) + (occurrence && occurrence.is_exception ? ' <span class="pa-flag">' + t("exceção", "exception") + "</span>" : "") + "</div>" +
          '<div class="pa-card-meta">' + statusBadge(item.status) +
            (audience ? '<span class="pa-meta"><i class="bi bi-people me-1"></i>' + escapeHtml(audience) + "</span>" : "") +
            (item.location ? '<span class="pa-meta"><i class="bi bi-geo-alt me-1"></i>' + escapeHtml(item.location) + "</span>" : "") +
            (item.recurrence_rule ? '<span class="pa-meta"><i class="bi bi-arrow-repeat me-1"></i>' + t("recorrente", "recurring") + "</span>" : "") +
          "</div>" +
          (item.decision_note ? '<div class="pa-note"><i class="bi bi-chat-left-text me-1"></i>' + escapeHtml(item.decision_note) + "</div>" : "") +
          '<div class="pa-card-actions">' + actions.join("") + "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function groupedList(occurrences) {
    if (!occurrences.length) {
      return (
        '<div class="pa-empty"><i class="bi bi-calendar2-x"></i><p>' +
        t("Nenhum compromisso neste período.", "No agenda items in this period.") +
        "</p></div>"
      );
    }
    var groups = {};
    occurrences.forEach(function (occurrence) {
      var key = dayKey(occurrence.occurrence_start_at);
      groups[key] = groups[key] || [];
      groups[key].push(occurrence);
    });
    return Object.keys(groups)
      .sort()
      .map(function (key) {
        return (
          '<section class="pa-day"><h3 class="pa-day-title">' + escapeHtml(fmtDay(groups[key][0].occurrence_start_at)) + "</h3>" +
          '<div class="pa-day-grid">' +
          groups[key].map(function (occurrence) {
            return itemCard(occurrence.item, occurrence);
          }).join("") +
          "</div></section>"
        );
      })
      .join("");
  }

  function monthGrid() {
    var first = new Date(state.year, state.month, 1);
    var last = new Date(state.year, state.month + 1, 0);
    var start = new Date(first);
    start.setDate(start.getDate() - first.getDay());
    var end = new Date(last);
    end.setDate(end.getDate() + (6 - last.getDay()));
    var byDay = {};
    state.occurrences.forEach(function (occurrence) {
      var key = dayKey(occurrence.occurrence_start_at);
      byDay[key] = byDay[key] || [];
      byDay[key].push(occurrence);
    });
    var cells = [];
    var cursor = new Date(start);
    while (cursor <= end) {
      var key = dayKey(cursor.toISOString());
      var entries = byDay[key] || [];
      var isCurrentMonth = cursor.getMonth() === state.month;
      cells.push(
        '<div class="pa-month-day ' + (isCurrentMonth ? "" : "muted") + '">' +
          '<span class="pa-month-number">' + cursor.getDate() + "</span>" +
          entries
            .slice(0, 3)
            .map(function (occurrence) {
              return (
                '<button type="button" class="pa-month-event" onclick="window.openPastorAgendaItem(\'' + occurrence.item.id + '\')" title="' + escapeAttr(occurrence.item.title || "") + '">' +
                escapeHtml(fmtTime(occurrence.occurrence_start_at) + " " + (occurrence.item.title || "")) +
                "</button>"
              );
            })
            .join("") +
          (entries.length > 3 ? '<span class="pa-month-more">+' + (entries.length - 3) + "</span>" : "") +
        "</div>"
      );
      cursor.setDate(cursor.getDate() + 1);
    }
    var monthName = new Intl.DateTimeFormat(isPt() ? "pt-PT" : "en-GB", { month: "long", year: "numeric" }).format(first);
    return (
      '<div class="pa-month">' +
        '<div class="pa-month-head">' +
          '<button type="button" class="pa-action ghost" onclick="window.shiftPastorAgendaMonth(-1)"><i class="bi bi-chevron-left"></i></button>' +
          '<strong>' + escapeHtml(monthName) + "</strong>" +
          '<button type="button" class="pa-action ghost" onclick="window.shiftPastorAgendaMonth(1)"><i class="bi bi-chevron-right"></i></button>' +
          '<button type="button" class="pa-action ghost ms-auto" onclick="window.setPastorAgendaMode(\'list\')">' + t("Lista", "List") + "</button>" +
        "</div>" +
        '<div class="pa-month-weekdays">' +
          ["D", "S", "T", "Q", "Q", "S", "S"].map(function (d) { return "<span>" + d + "</span>"; }).join("") +
        "</div>" +
        '<div class="pa-month-grid">' + cells.join("") + "</div>" +
      "</div>"
    );
  }

  async function renderPastorAgenda(view) {
    if (view) state.view = view;
    await loadData();
    var body = "";
    if (state.view === "approvals") {
      var pending = state.items.filter(function (item) {
        return item.status === STATUS.PENDING || item.status === STATUS.RESCHEDULE_PROPOSED;
      });
      body = groupedList(
        pending.map(function (item) {
          return { item: item, occurrence_start_at: item.start_at, occurrence_end_at: item.end_at, is_exception: false };
        }),
      );
    } else if (state.view === "history") {
      var decided = state.items
        .filter(function (item) {
          return item.status !== STATUS.PENDING;
        })
        .sort(function (a, b) {
          return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
        });
      body = decided.length
        ? decided.map(function (item) { return itemCard(item, null); }).join("")
        : '<div class="pa-empty"><i class="bi bi-clock-history"></i><p>' + t("Ainda sem decisões registadas.", "No decisions recorded yet.") + "</p></div>";
    } else if (state.view === "followups") {
      body = renderFollowUpsView();
    } else if (state.view === "reports") {
      body = renderAgendaReports();
    } else if (state.mode === "month") {
      body = monthGrid();
    } else {
      body = groupedList(occurrenceRows());
    }

    var stats = state.stats || {};
    setContent(
      '<div class="pa-module">' +
        '<header class="pa-header">' +
          '<div><h1 class="pa-title"><i class="bi bi-calendar2-week me-2"></i>' + t("Gabinete Pastoral", "Pastoral Office") + "</h1>" +
          '<p class="pa-subtitle">' + t("Agenda do Pastor do Grupo", "Group Pastor's agenda") + "</p></div>" +
          '<div class="pa-header-actions">' +
            (state.view === "agenda" && state.mode === "list" ? '<button type="button" class="pa-action ghost" onclick="window.setPastorAgendaMode(\'month\')"><i class="bi bi-calendar3 me-1"></i>' + t("Mês", "Month") + "</button>" : "") +
            (can("create") ? '<button type="button" class="pa-action primary" onclick="window.openPastorAgendaForm()"><i class="bi bi-plus-lg me-1"></i>' + t("Novo compromisso", "New item") + "</button>" : "") +
          "</div>" +
        "</header>" +
        tabs() +
        (state.view === "agenda" ? rangeChips() : "") +
        '<div class="pa-kpis">' +
          kpi(t("Pendentes", "Pending"), stats.pending || 0, "bi-hourglass-split", "warn") +
          kpi(t("Aprovados", "Approved"), stats.approved || 0, "bi-check2-circle", "good") +
          kpi(t("Propostas", "Proposals"), stats.rescheduleProposed || 0, "bi-arrow-repeat", "info") +
          kpi(t("Próximos 7 dias", "Next 7 days"), stats.next7Days || 0, "bi-calendar-week", "") +
        "</div>" +
        (state.error ? '<div class="pa-error"><i class="bi bi-exclamation-triangle me-1"></i>' + escapeHtml(state.error) + "</div>" : "") +
        (state.loading ? '<div class="pa-loading">' + t("A carregar…", "Loading…") + "</div>" : body) +
      "</div>",
    );

    // Keep an open detail drawer in sync after any decision or change.
    if (openDrawerItemId) {
      var stillOpenId = openDrawerItemId;
      var existingDrawer = document.querySelector(".pa-drawer-backdrop");
      if (existingDrawer) existingDrawer.remove();
      openDrawerItemId = null;
      if (itemById(stillOpenId)) openPastorAgendaItem(stillOpenId);
    }
    tickPastorAgendaCountdowns();
  }

  // -------------------------------------------------------------------------
  // Detail drawer
  // -------------------------------------------------------------------------

  async function openPastorAgendaItem(id) {
    var item = itemById(id);
    if (!item) return;
    openDrawerItemId = id;
    var participants = state.participants.filter(function (p) {
      return String(p.agenda_item_id || "") === String(id);
    });
    var history = state.history.filter(function (h) {
      return String(h.agenda_item_id || "") === String(id);
    });
    var canApprove = can("approve");
    var canEdit = can("edit");
    var actions = [];
    if (canApprove && (item.status === STATUS.PENDING || item.status === STATUS.RESCHEDULE_PROPOSED)) {
      actions.push(actionButton(t("Aprovar", "Approve"), "bi-check-lg", "window.pastorAgendaApprove('" + id + "')", "primary"));
      actions.push(actionButton(t("Propor outro horário", "Propose another time"), "bi-arrow-repeat", "window.pastorAgendaPropose('" + id + "')", "ghost"));
      actions.push(actionButton(t("Rejeitar", "Reject"), "bi-x-lg", "window.pastorAgendaReject('" + id + "')", "danger"));
    }
    if (item.status === STATUS.RESCHEDULE_PROPOSED && canEdit) {
      actions.push(actionButton(t("Aceitar proposta", "Accept proposal"), "bi-check2", "window.pastorAgendaAcceptProposal('" + id + "')", "primary"));
    }
    if (canEdit && [STATUS.PENDING, STATUS.APPROVED].indexOf(item.status) >= 0) {
      actions.push(actionButton(t("Adiar", "Postpone"), "bi-arrow-right", "window.pastorAgendaMove('" + id + "','postpone')", "ghost"));
      actions.push(actionButton(t("Antecipar", "Move sooner"), "bi-arrow-left", "window.pastorAgendaMove('" + id + "','sooner')", "ghost"));
      actions.push(actionButton(t("Editar", "Edit"), "bi-pencil", "window.openPastorAgendaForm('" + id + "')", "ghost"));
      actions.push(actionButton(t("Cancelar", "Cancel"), "bi-x-circle", "window.pastorAgendaCancel('" + id + "')", "danger"));
    }
    if (canEdit && item.status === STATUS.APPROVED) {
      actions.push(actionButton(t("Concluir", "Complete"), "bi-check-all", "window.pastorAgendaComplete('" + id + "')", "primary"));
    }
    var rowsHtml = [
      [t("Tipo", "Type"), typeLabel(item.item_type)],
      [t("Início", "Start"), fmtDate(item.start_at) + " " + fmtTime(item.start_at)],
      [t("Fim", "End"), fmtDate(item.end_at) + " " + fmtTime(item.end_at)],
      [t("Local", "Location"), item.location || "—"],
      [t("Público", "Audience"), item.member_name || item.cell_name || item.cell_group_name || item.target_church_name || item.audience_kind || "—"],
      [t("Visitante de", "Visitor from"), (item.metadata && (item.metadata.visitor_from_label || item.metadata.visitor_from)) || "—"],
      [t("Recorrência", "Recurrence"), item.recurrence_rule || "—"],
      [t("Pedido por", "Requested by"), item.requested_by_name || "—"],
      [t("Decidido por", "Decided by"), item.decided_by_name || "—"],
      [t("Proposta", "Proposal"), item.proposed_start_at ? fmtDate(item.proposed_start_at) + " " + fmtTime(item.proposed_start_at) : "—"],
      [t("Nota de decisão", "Decision note"), item.decision_note || "—"],
      [t("Descrição", "Description"), item.description || "—"],
      [t("Notas", "Notes"), item.notes || "—"],
    ];
    var drawer =
      '<div class="pa-drawer-backdrop" onclick="window.closePastorAgendaDrawer(event)">' +
        '<aside class="pa-drawer" onclick="event.stopPropagation()">' +
          '<div class="pa-drawer-head">' +
            '<div><div class="pa-drawer-kicker">' + escapeHtml(typeLabel(item.item_type)) + "</div>" +
            '<h2 class="pa-drawer-title">' + escapeHtml(item.title || "") + "</h2></div>" +
            '<button type="button" class="pa-close" onclick="window.closePastorAgendaDrawer()"><i class="bi bi-x-lg"></i></button>' +
          "</div>" +
          '<div class="pa-drawer-status">' + statusBadge(item.status) + "</div>" +
          '<dl class="pa-detail-list">' +
            rowsHtml.map(function (row) {
              return "<div><dt>" + escapeHtml(row[0]) + "</dt><dd>" + escapeHtml(row[1]) + "</dd></div>";
            }).join("") +
          "</dl>" +
          (participants.length
            ? '<h3 class="pa-section-title">' + t("Participantes", "Participants") + "</h3><ul class=\"pa-list\">" +
              participants.map(function (p) {
                return "<li><i class=\"bi bi-person me-2\"></i>" + escapeHtml(p.name || "—") + (p.headcount > 1 ? " × " + escapeHtml(p.headcount) : "") + (p.participant_role ? ' <span class="pa-muted">(' + escapeHtml(p.participant_role) + ")</span>" : "") + "</li>";
              }).join("") + "</ul>"
            : "") +
          (history.length
            ? '<h3 class="pa-section-title">' + t("Histórico", "History") + "</h3><ul class=\"pa-timeline\">" +
              history.map(function (h) {
                return "<li><span class=\"pa-timeline-dot\"></span><div><strong>" + escapeHtml(h.action || "") + "</strong> <span class=\"pa-muted\">" + escapeHtml(fmtDate(h.created_at) + " " + fmtTime(h.created_at)) + "</span>" + (h.note ? "<div>" + escapeHtml(h.note) + "</div>" : "") + "</div></li>";
              }).join("") + "</ul>"
            : "") +
          '<div class="pa-drawer-actions">' + actions.join("") + "</div>" +
        "</aside>" +
      "</div>";
    document.body.insertAdjacentHTML("beforeend", drawer);
  }

  function closePastorAgendaDrawer(event) {
    if (event && event.target !== event.currentTarget) return;
    var el = document.querySelector(".pa-drawer-backdrop");
    if (el) el.remove();
    openDrawerItemId = null;
  }

  // -------------------------------------------------------------------------
  // Form
  // -------------------------------------------------------------------------

  function selectOptions(list, valueKey, labelKey, placeholder) {
    return (
      '<option value="">' + escapeHtml(placeholder || "") + "</option>" +
      (list || [])
        .slice(0, 800)
        .map(function (row) {
          return '<option value="' + escapeAttr(row[valueKey]) + '">' + escapeHtml(row[labelKey] || row[valueKey]) + "</option>";
        })
        .join("")
    );
  }

  // -------------------------------------------------------------------------
  // Audience helpers: member search + cascading Church → Group → Cell
  // -------------------------------------------------------------------------

  function norm(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }
  function memberRows() {
    return (window.state && window.state.members) || [];
  }
  function groupRows() {
    return (window.state && window.state.cellGroups) || [];
  }
  function cellRows() {
    return (window.state && window.state.cells) || [];
  }
  function memberLabel(m) {
    var full = m.full_name || m.fullName || m.nome_completo;
    if (full) return full;
    var parts = [m.nome || m.name, m.apelido || m.last_name].filter(Boolean);
    if (parts.length) return parts.join(" ");
    return m.email || m.id || "";
  }
  function groupLabel(g) {
    return g.name || g.group_name || g.id || "";
  }
  function cellLabel(c) {
    return c.name || c.cell_name || c.id || "";
  }
  function maskEmail(value) {
    var email = String(value || "");
    var at = email.indexOf("@");
    if (at < 0) return email;
    var local = email.slice(0, at);
    var domain = email.slice(at + 1);
    var domainParts = domain.split(".");
    var maskedLocal = local.slice(0, Math.min(3, local.length)) + "*****";
    var maskedDomain = (domainParts[0] || "").slice(0, 2) + "*****" + (domainParts.length > 1 ? "." + domainParts.slice(1).join(".") : "");
    return maskedLocal + "@" + maskedDomain;
  }
  function maskPhone(value) {
    var digits = String(value || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.length <= 5) return "*****";
    return "+" + digits.slice(0, 3) + "*****" + digits.slice(-2);
  }
  function maskContact(m) {
    var parts = [];
    if (m.email) parts.push(maskEmail(m.email));
    var phone = m.phone || m.telefone || m.whatsapp;
    if (phone) parts.push(maskPhone(phone));
    return parts.join(" · ");
  }
  function setSelectValue(id, value) {
    var select = document.getElementById(id);
    if (!select || !value) return false;
    for (var i = 0; i < select.options.length; i++) {
      if (String(select.options[i].value) === String(value)) {
        select.value = String(value);
        return true;
      }
    }
    return false;
  }
  function rebuildGroupOptions(selectedId) {
    var select = document.getElementById("pa-group");
    if (!select) return;
    var churchId = (document.getElementById("pa-church") || {}).value || "";
    var rows = groupRows().filter(function (g) {
      return !churchId || String(g.church_id || "") === String(churchId);
    });
    select.innerHTML =
      '<option value="">' + t("—", "—") + "</option>" +
      rows
        .slice(0, 400)
        .map(function (g) {
          return '<option value="' + escapeAttr(g.id) + '">' + escapeHtml(groupLabel(g)) + "</option>";
        })
        .join("");
    if (selectedId) setSelectValue("pa-group", selectedId);
  }
  function rebuildCellOptions(selectedId) {
    var select = document.getElementById("pa-cell");
    if (!select) return;
    var groupId = (document.getElementById("pa-group") || {}).value || "";
    var rows = cellRows().filter(function (c) {
      return !groupId || String(c.cell_group_id || c.group_id || "") === String(groupId);
    });
    select.innerHTML =
      '<option value="">' + t("—", "—") + "</option>" +
      rows
        .slice(0, 500)
        .map(function (c) {
          return '<option value="' + escapeAttr(c.id) + '">' + escapeHtml(cellLabel(c)) + "</option>";
        })
        .join("");
    if (selectedId) setSelectValue("pa-cell", selectedId);
  }
  function pastorAgendaChurchChanged() {
    rebuildGroupOptions("");
    rebuildCellOptions("");
  }
  function pastorAgendaGroupChanged() {
    rebuildCellOptions("");
  }
  function pastorAgendaOriginChanged() {
    var isVisitor = ((document.getElementById("pa-origin") || {}).value || "member") === "visitor";
    var visitorFields = document.getElementById("pa-visitor-fields");
    var memberBlock = document.getElementById("pa-member-block");
    var groupField = document.getElementById("pa-group-field");
    var cellField = document.getElementById("pa-cell-field");
    if (visitorFields) visitorFields.hidden = !isVisitor;
    if (memberBlock) memberBlock.hidden = isVisitor;
    if (groupField) groupField.hidden = isVisitor;
    if (cellField) cellField.hidden = isVisitor;
  }
  var remoteMemberCache = {};
  var memberSearchTimer = null;

  function allMemberRows() {
    var byId = {};
    memberRows()
      .concat(Object.keys(remoteMemberCache).map(function (key) { return remoteMemberCache[key]; }))
      .forEach(function (m) {
        if (m && m.id) byId[String(m.id)] = m;
      });
    return Object.keys(byId).map(function (key) { return byId[key]; });
  }

  function memberMatches(query) {
    var q = norm(query);
    return allMemberRows()
      .filter(function (m) {
        var haystack = [memberLabel(m), m.email, m.phone, m.telefone, m.whatsapp].map(norm).join(" ");
        return haystack.indexOf(q) >= 0;
      })
      .slice(0, 8);
  }

  function dismissMemberResults() {
    var results = document.getElementById("pa-member-results");
    if (!results) return;
    results.hidden = true;
    results.innerHTML = "";
  }

  function renderMemberMatches(query, searching) {
    var results = document.getElementById("pa-member-results");
    if (!results) return;
    var q = norm(query);
    if (q.length < 2) {
      dismissMemberResults();
      return;
    }
    var matches = memberMatches(query);
    var head =
      '<div class="pa-member-results-head"><span>' +
      (matches.length ? t(matches.length + " resultado(s)", matches.length + " result(s)") : "") +
      '</span><button type="button" class="pa-member-close" aria-label="' + escapeAttr(t("Fechar sugestões", "Dismiss suggestions")) + '" onclick="window.pastorAgendaDismissMemberResults()"><i class="bi bi-x-lg"></i></button></div>';
    results.hidden = false;
    if (!matches.length) {
      results.innerHTML = head + '<div class="pa-member-empty">' + (searching
        ? t("A procurar na base de dados…", "Searching the database…")
        : t("Não encontrado. Selecione a igreja, grupo e célula manualmente.", "Not found. Select church, group and cell manually.")) + "</div>";
      return;
    }
    results.innerHTML = head + matches
      .map(function (m) {
        var contact = maskContact(m);
        return (
          '<button type="button" class="pa-member-option" onclick="window.pastorAgendaSelectMember(\'' + escapeAttr(m.id) + '\')">' +
            '<span class="pa-member-name">' + escapeHtml(memberLabel(m)) + "</span>" +
            (contact ? '<span class="pa-member-contact">' + escapeHtml(contact) + "</span>" : "") +
          "</button>"
        );
      })
      .join("");
    var exact = matches.find(function (m) { return norm(memberLabel(m)) === q; });
    var preferred = exact || (matches.length === 1 && q.length >= 4 ? matches[0] : null);
    // Autofill the fields below, but never rewrite what the user is typing.
    if (preferred) autofillMemberFields(preferred);
  }

  function pastorAgendaSearchMember(query) {
    var hidden = document.getElementById("pa-member");
    var hint = document.getElementById("pa-member-hint");
    if (hidden) hidden.value = "";
    if (hint) hint.textContent = "";
    renderMemberMatches(query, false);
    if (memberSearchTimer) clearTimeout(memberSearchTimer);
    var q = norm(query);
    if (q.length < 2) return;
    var bridge = window.CEMembers || (window.CEDataLayer && window.CEDataLayer.members);
    if (!bridge || typeof bridge.searchMembers !== "function") return;
    memberSearchTimer = setTimeout(async function () {
      var current = document.getElementById("pa-member-search");
      if (!current || norm(current.value) !== q) return;
      var result = null;
      try {
        result = await bridge.searchMembers(query);
      } catch (_) {
        result = null;
      }
      if (!result || !result.ok || !Array.isArray(result.data)) return;
      result.data.forEach(function (m) {
        if (m && m.id) remoteMemberCache[String(m.id)] = m;
      });
      var stillCurrent = document.getElementById("pa-member-search");
      if (stillCurrent && norm(stillCurrent.value) === q) renderMemberMatches(query, false);
    }, 300);
  }

  function autofillMemberFields(member) {
    var hidden = document.getElementById("pa-member");
    var hint = document.getElementById("pa-member-hint");
    if (hidden) hidden.value = member.id;
    setSelectValue("pa-church", member.church_id);
    rebuildGroupOptions(member.cell_group_id);
    rebuildCellOptions(member.cell_id);
    if (hint) {
      hint.textContent = t(
        "Membro encontrado: igreja, grupo e célula preenchidos automaticamente.",
        "Member found: church, group and cell filled automatically.",
      );
    }
  }

  function pastorAgendaSelectMember(id) {
    var member = allMemberRows().find(function (m) {
      return String(m.id) === String(id);
    });
    if (!member) return;
    var search = document.getElementById("pa-member-search");
    if (search) search.value = memberLabel(member);
    dismissMemberResults();
    autofillMemberFields(member);
  }

  function openPastorAgendaForm(id) {
    var item = id ? itemById(id) : null;
    var existingDays = String((item && item.recurrence_rule) || "")
      .match(/BYDAY=([^;]+)/);
    existingDays = existingDays ? existingDays[1].split(",") : [];
    var members = (window.state && window.state.members) || [];
    var cells = (window.state && window.state.cells) || [];
    var groups = (window.state && window.state.cellGroups) || [];
    var churches = (window.state && window.state.churches) || [];
    var programs = (window.state && window.state.programs) || [];
    var existing = document.getElementById("paFormModal");
    if (existing) existing.remove();
    var typeOptions = Object.keys(TYPE_LABELS)
      .map(function (key) {
        return '<option value="' + key + '"' + ((item && item.item_type) === key ? " selected" : "") + ">" + escapeHtml(typeLabel(key)) + "</option>";
      })
      .join("");
    var modal =
      '<div class="pa-modal-backdrop" id="paFormModal" onclick="window.closePastorAgendaForm(event)">' +
        '<div class="pa-modal" onclick="event.stopPropagation()">' +
          '<div class="pa-modal-head"><h2>' + (item ? t("Editar compromisso", "Edit item") : t("Novo compromisso", "New item")) + "</h2>" +
            '<button type="button" class="pa-close" onclick="window.closePastorAgendaForm()"><i class="bi bi-x-lg"></i></button></div>' +
          '<form id="paForm" onsubmit="window.submitPastorAgendaForm(event)">' +
            '<input type="hidden" id="pa-id" value="' + escapeAttr(item ? item.id : "") + '">' +
            '<div class="pa-form-grid">' +
              '<label class="pa-field pa-span-2"><span>' + t("Título", "Title") + ' *</span><input id="pa-title" required maxlength="160" value="' + escapeAttr(item ? item.title || "" : "") + '"></label>' +
              '<label class="pa-field"><span>' + t("Tipo", "Type") + "</span><select id=\"pa-type\">" + typeOptions + "</select></label>" +
              '<label class="pa-field pa-span-2"><span>' + t("Origem", "Origin") + '</span><select id="pa-origin" onchange="window.pastorAgendaOriginChanged()">' +
                [["member", t("Membro da Igreja", "Church member")], ["visitor", t("Visitante / Não é da Igreja", "Visitor / Not from the Church")]]
                  .map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; })
                  .join("") + "</select></label>" +
              '<div id="pa-visitor-fields" class="pa-span-2 pa-form-grid" hidden>' +
                '<label class="pa-field pa-span-2"><span>' + t("Nome do visitante", "Visitor name") + '</span><input id="pa-visitor-name" maxlength="160"></label>' +
                '<label class="pa-field pa-span-2"><span>' + t("Telefone de contacto", "Contact phone") + '</span><input id="pa-contact-phone" type="tel" maxlength="40" placeholder="+258..."></label>' +
                '<label class="pa-field pa-span-2"><span>' + t("Visitante de", "Visitor from") + '</span><select id="pa-visitor-from">' +
                  [["other_church", t("Outra igreja", "Another church")], ["street", t("Rua / Evangelismo", "Street / Evangelism")], ["invited", t("Convidado por membro", "Invited by a member")], ["online", t("Online", "Online")], ["other", t("Outro", "Other")]]
                    .map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; })
                    .join("") + "</select></label>" +
              "</div>" +
              '<div id="pa-member-block" class="pa-field pa-span-2"><span>' + t("Membro", "Member") + '</span>' +
                '<div class="pa-member-search">' +
                  '<input id="pa-member-search" autocomplete="off" placeholder="' + escapeAttr(t("Escreva o nome, e-mail ou telefone…", "Type name, email or phone…")) + '" oninput="window.pastorAgendaSearchMember(this.value)">' +
                  '<input type="hidden" id="pa-member">' +
                  '<div id="pa-member-results" class="pa-member-results" hidden></div>' +
                "</div>" +
                '<div id="pa-member-hint" class="pa-hint"></div>' +
              "</div>" +
              '<label class="pa-field"><span>' + t("Igreja", "Church") + '</span><select id="pa-church" onchange="window.pastorAgendaChurchChanged()"><option value="">' + t("—", "—") + "</option>" +
                churches.slice(0, 300).map(function (ch) {
                  var chId = ch.id;
                  var chName = ch.church_name || ch.name || chId;
                  return '<option value="' + escapeAttr(chId) + '"' + (item && String(item.church_id) === String(chId) ? " selected" : "") + ">" + escapeHtml(chName) + "</option>";
                }).join("") + "</select></label>" +
              '<label class="pa-field" id="pa-group-field"><span>' + t("Grupo de células", "Cell group") + '</span><select id="pa-group" onchange="window.pastorAgendaGroupChanged()"><option value="">' + t("—", "—") + "</option></select></label>" +
              '<label class="pa-field" id="pa-cell-field"><span>' + t("Célula", "Cell") + '</span><select id="pa-cell"><option value="">' + t("—", "—") + "</option></select></label>" +
              '<label class="pa-field"><span>' + t("Programa (opcional)", "Program (optional)") + '</span><select id="pa-program"><option value="">' + t("—", "—") + "</option>" +
                programs.slice(0, 300).map(function (p) {
                  var pId = p.id;
                  var pName = p.name || p.title || pId;
                  return '<option value="' + escapeAttr(pId) + '" data-label="' + escapeAttr(pName) + '"' + (item && String(item.program_id) === String(pId) ? " selected" : "") + ">" + escapeHtml(pName) + "</option>";
                }).join("") + "</select></label>" +
              '<label class="pa-field pa-span-2"><span>' + t("Local", "Location") + '</span><input id="pa-location" maxlength="200" value="' + escapeAttr(item ? item.location || "" : "") + '"></label>' +
              '<label class="pa-field"><span>' + t("Data", "Date") + ' *</span><input type="date" id="pa-date" required value="' + escapeAttr(dateInputValue(item ? item.start_at : nowIso())) + '"></label>' +
              '<label class="pa-field"><span>' + t("Hora início", "Start time") + '</span><input type="time" id="pa-time-start" value="' + escapeAttr(timeInputValue(item ? item.start_at : "")) + '"></label>' +
              '<label class="pa-field"><span>' + t("Hora fim", "End time") + '</span><input type="time" id="pa-time-end" value="' + escapeAttr(timeInputValue(item ? item.end_at : "")) + '"></label>' +
              '<label class="pa-field pa-check"><input type="checkbox" id="pa-all-day"' + (item && item.all_day ? " checked" : "") + "><span>" + t("Dia inteiro", "All day") + "</span></label>" +
              '<label class="pa-field"><span>' + t("Pessoas esperadas", "Expected people") + '</span><input type="number" min="0" id="pa-expected" value="' + escapeAttr(item ? item.expected_people || 0 : 0) + '"></label>' +
              '<label class="pa-field"><span>' + t("Repetir", "Repeat") + '</span><select id="pa-repeat">' +
                [["", t("Não repete", "Does not repeat")], ["weekly", t("Todas as semanas", "Every week")], ["daily", t("Todos os dias", "Every day")]]
                  .map(function (r) { return '<option value="' + r[0] + '"' + (item && /WEEKLY/i.test(item.recurrence_rule || "") && r[0] === "weekly" ? " selected" : "") + ">" + r[1] + "</option>"; })
                  .join("") + "</select></label>" +
              '<div class="pa-field"><span>' + t("Dias da semana", "Weekdays") + '</span><div class="pa-weekdays">' +
                [["MO", t("Seg", "Mon")], ["TU", t("Ter", "Tue")], ["WE", t("Qua", "Wed")], ["TH", t("Qui", "Thu")], ["FR", t("Sex", "Fri")], ["SA", t("Sáb", "Sat")], ["SU", t("Dom", "Sun")]]
                  .map(function (d) {
                    return '<label class="pa-weekday"><input type="checkbox" name="pa-weekday" value="' + d[0] + '"' + (existingDays.indexOf(d[0]) >= 0 ? " checked" : "") + "><span>" + d[1] + "</span></label>";
                  })
                  .join("") + "</div></div>" +
              '<label class="pa-field"><span>' + t("Repetir até", "Repeat until") + '</span><input type="date" id="pa-until" value="' + escapeAttr(item && item.recurrence_until ? item.recurrence_until : "") + '"></label>' +
              '<label class="pa-field pa-span-2"><span>' + t("Descrição", "Description") + '</span><textarea id="pa-description" rows="3" maxlength="1000">' + escapeHtml(item ? item.description || "" : "") + "</textarea></label>" +
              '<label class="pa-field pa-span-2"><span>' + t("Notas", "Notes") + '</span><textarea id="pa-notes" rows="2" maxlength="1000">' + escapeHtml(item ? item.notes || "" : "") + "</textarea></label>" +
            "</div>" +
            '<div id="pa-conflict" class="pa-conflict" hidden></div>' +
            '<div class="pa-modal-actions"><button type="button" class="pa-action ghost" onclick="window.closePastorAgendaForm()">' + t("Cancelar", "Cancel") + '</button>' +
            '<button type="submit" class="pa-action primary"><i class="bi bi-check-lg me-1"></i>' + t("Guardar e submeter", "Save and submit") + "</button></div>" +
          "</form>" +
        "</div>" +
      "</div>";
    document.body.insertAdjacentHTML("beforeend", modal);

    // Initialise origin + cascading selects from the edited item (if any).
    var originSelect = document.getElementById("pa-origin");
    if (originSelect) {
      originSelect.value = item && item.audience_kind === "visitor" ? "visitor" : "member";
    }
    pastorAgendaOriginChanged();
    rebuildGroupOptions(item ? item.cell_group_id : "");
    rebuildCellOptions(item ? item.cell_id : "");
    if (item) {
      var memberSearch = document.getElementById("pa-member-search");
      var memberHidden = document.getElementById("pa-member");
      if (memberSearch && item.member_name) memberSearch.value = item.member_name;
      if (memberHidden && item.member_id) memberHidden.value = item.member_id;
      var visitorName = document.getElementById("pa-visitor-name");
      var visitorFrom = document.getElementById("pa-visitor-from");
      if (visitorName && item.audience_kind === "visitor") visitorName.value = item.member_name || "";
      if (visitorFrom && item.metadata && item.metadata.visitor_from) visitorFrom.value = String(item.metadata.visitor_from);
      var contactPhone = document.getElementById("pa-contact-phone");
      if (contactPhone && item.contact_phone) contactPhone.value = item.contact_phone;
    }
  }

  function closePastorAgendaForm(event) {
    if (event && event.target !== event.currentTarget) return;
    var el = document.getElementById("paFormModal");
    if (el) el.remove();
  }

  function selectedLabel(selectId, value) {
    var select = document.getElementById(selectId);
    if (!select || !value) return "";
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value === value) return select.options[i].getAttribute("data-label") || select.options[i].textContent;
    }
    return "";
  }

  async function submitPastorAgendaForm(event) {
    if (event) event.preventDefault();
    var id = (document.getElementById("pa-id") || {}).value || "";
    var title = (document.getElementById("pa-title") || {}).value || "";
    if (!String(title).trim()) {
      toast(t("O título é obrigatório.", "Title is required."), "danger");
      return;
    }
    var date = (document.getElementById("pa-date") || {}).value || "";
    var startTime = (document.getElementById("pa-time-start") || {}).value || "";
    var endTime = (document.getElementById("pa-time-end") || {}).value || "";
    var allDay = !!(document.getElementById("pa-all-day") || {}).checked;
    var startAt = allDay ? date + "T00:00:00" : combineDateTime(date, startTime || "09:00");
    var endAt = allDay ? date + "T23:59:00" : combineDateTime(date, endTime || startTime || "10:00");
    var origin = (document.getElementById("pa-origin") || {}).value || "member";
    var isVisitor = origin === "visitor";
    var memberId = isVisitor ? "" : (document.getElementById("pa-member") || {}).value || "";
    var memberSearchText = (document.getElementById("pa-member-search") || {}).value || "";
    var visitorName = (document.getElementById("pa-visitor-name") || {}).value || "";
    var visitorFrom = (document.getElementById("pa-visitor-from") || {}).value || "";
    var cellId = isVisitor ? "" : (document.getElementById("pa-cell") || {}).value || "";
    var groupId = isVisitor ? "" : (document.getElementById("pa-group") || {}).value || "";
    var churchId = (document.getElementById("pa-church") || {}).value || userChurchId();
    var programId = (document.getElementById("pa-program") || {}).value || "";
    var repeat = (document.getElementById("pa-repeat") || {}).value || "";
    var weekdays = Array.prototype.slice
      .call(document.querySelectorAll('input[name="pa-weekday"]:checked'))
      .map(function (option) { return option.value; });
    var until = (document.getElementById("pa-until") || {}).value || "";
    var recurrence = "";
    if (repeat === "weekly") recurrence = "FREQ=WEEKLY" + (weekdays.length ? ";BYDAY=" + weekdays.join(",") : "");
    if (repeat === "daily") recurrence = "FREQ=DAILY";

    var payload = {
      id: id || undefined,
      church_id: churchId || null,
      church_name: selectedLabel("pa-church", churchId) || null,
      item_type: (document.getElementById("pa-type") || {}).value || "other",
      title: title,
      description: (document.getElementById("pa-description") || {}).value || "",
      location: (document.getElementById("pa-location") || {}).value || "",
      start_at: startAt,
      end_at: endAt,
      all_day: allDay,
      audience_kind: isVisitor ? "visitor" : memberId ? "member" : "other",
      member_id: memberId || null,
      member_name: isVisitor ? visitorName || null : memberSearchText || null,
      contact_name: isVisitor ? visitorName || null : memberSearchText || null,
      contact_phone: isVisitor
        ? (document.getElementById("pa-contact-phone") || {}).value || null
        : (function () {
            var record = memberId ? allMemberRows().find(function (m) { return String(m.id) === String(memberId); }) : null;
            return (record && (record.phone || record.telefone || record.whatsapp)) || null;
          })(),
      cell_id: cellId || null,
      cell_name: selectedLabel("pa-cell", cellId) || null,
      cell_group_id: groupId || null,
      cell_group_name: selectedLabel("pa-group", groupId) || null,
      program_id: programId || null,
      program_name: selectedLabel("pa-program", programId) || null,
      expected_people: Number((document.getElementById("pa-expected") || {}).value || 0),
      recurrence_rule: recurrence || null,
      recurrence_until: until || null,
      notes: (document.getElementById("pa-notes") || {}).value || "",
      metadata: Object.assign({}, (id ? (itemById(id) || {}).metadata : {}) || {}, {
        visitor_from: isVisitor ? visitorFrom || null : null,
        visitor_from_label: isVisitor ? selectedLabel("pa-visitor-from", visitorFrom) || null : null,
      }),
      requested_by: userId(),
      requested_by_name: userName(),
      created_by: userId(),
      created_by_name: userName(),
    };

    var conflicts = await call("detectPastorAgendaConflicts", payload, state.items, state.exceptions);
    var conflictRows = asArray(conflicts);
    if (conflictRows.length) {
      var box = document.getElementById("pa-conflict");
      if (box) {
        box.hidden = false;
        box.innerHTML = '<strong><i class="bi bi-exclamation-triangle me-1"></i>' + t("Conflito de horário com:", "Time conflict with:") + "</strong> " +
          conflictRows.map(function (c) { return escapeHtml((c.title || "") + " (" + fmtTime(c.start_at) + ")"); }).join(", ");
      }
      if (!window.confirm(t("Existe um conflito de horário. Guardar mesmo assim?", "There is a time conflict. Save anyway?"))) return;
    }

    var result;
    if (id) {
      result = await call("updatePastorAgendaItem", id, payload);
    } else {
      payload.status = STATUS.PENDING;
      result = await call("createPastorAgendaItem", payload);
    }
    if (!result.ok) {
      toast(result.error || t("Não foi possível guardar.", "Could not save."), "danger");
      return;
    }
    var saved = Object.assign({}, payload, result.data || {});
    if (!id) {
      var pastor = pastorUser();
      if (pastor) {
        void dispatchWhatsApp(
          { name: pastor.name || pastor.full_name, phone: userPhone(pastor), user_id: pastor.id },
          "agenda_created",
          t("🗓️ *Novo compromisso no Gabinete Pastoral*", "🗓️ *New appointment in the Pastoral Office*") + "\n\n" +
            agendaItemSummary(saved) + "\n\n" +
            "👤 " + t("Solicitado por: ", "Requested by: ") + (payload.requested_by_name || "") + "\n" +
            "🔗 portal.embaixadadecristo.org",
          saved,
        );
      }
    }
    notify("pastor_agenda_submitted", {
      title: payload.title,
      start_at: payload.start_at,
      requested_by_name: payload.requested_by_name,
      item_id: result.data && result.data.id,
    });
    closePastorAgendaForm();
    toast(id ? t("Compromisso atualizado.", "Item updated.") : t("Compromisso submetido ao Pastor.", "Item submitted to the Pastor."));
    await renderPastorAgenda(state.view);
  }

  // -------------------------------------------------------------------------
  // Decision / change dialogs
  // -------------------------------------------------------------------------

  function openSimpleDialog(options) {
    var existing = document.getElementById("paDialog");
    if (existing) existing.remove();
    var html =
      '<div class="pa-modal-backdrop" id="paDialog" onclick="if(event.target===this)this.remove()">' +
        '<div class="pa-modal pa-modal-sm" onclick="event.stopPropagation()">' +
          '<div class="pa-modal-head"><h2>' + escapeHtml(options.title) + "</h2>" +
            '<button type="button" class="pa-close" onclick="document.getElementById(\'paDialog\').remove()"><i class="bi bi-x-lg"></i></button></div>' +
          '<div class="pa-dialog-body">' +
            (options.message ? '<p class="pa-muted">' + escapeHtml(options.message) + "</p>" : "") +
            (options.withDate
              ? '<label class="pa-field"><span>' + t("Nova data", "New date") + '</span><input type="date" id="pa-dlg-date" value="' + escapeAttr(options.date || dateInputValue(nowIso())) + '"></label>' +
                '<label class="pa-field"><span>' + t("Hora início", "Start time") + '</span><input type="time" id="pa-dlg-start" value="' + escapeAttr(options.startTime || "09:00") + '"></label>' +
                '<label class="pa-field"><span>' + t("Hora fim", "End time") + '</span><input type="time" id="pa-dlg-end" value="' + escapeAttr(options.endTime || "10:00") + '"></label>'
              : "") +
            (options.withNote
              ? '<label class="pa-field pa-span-2"><span>' + escapeHtml(options.noteLabel || t("Nota", "Note")) + '</span><textarea id="pa-dlg-note" rows="3" maxlength="1000"></textarea></label>'
              : "") +
          "</div>" +
          '<div class="pa-modal-actions">' +
            '<button type="button" class="pa-action ghost" onclick="document.getElementById(\'paDialog\').remove()">' + t("Cancelar", "Cancel") + "</button>" +
            '<button type="button" class="pa-action ' + (options.tone || "primary") + '" id="pa-dlg-confirm">' + escapeHtml(options.confirmLabel || t("Confirmar", "Confirm")) + "</button>" +
          "</div>" +
        "</div>" +
      "</div>";
    document.body.insertAdjacentHTML("beforeend", html);
    document.getElementById("pa-dlg-confirm").onclick = options.onConfirm;
  }

  function dialogValues() {
    return {
      date: (document.getElementById("pa-dlg-date") || {}).value || "",
      start: (document.getElementById("pa-dlg-start") || {}).value || "",
      end: (document.getElementById("pa-dlg-end") || {}).value || "",
      note: (document.getElementById("pa-dlg-note") || {}).value || "",
    };
  }
  function dialogStart() {
    var v = dialogValues();
    return combineDateTime(v.date, v.start);
  }
  function dialogEnd() {
    var v = dialogValues();
    return combineDateTime(v.date, v.end || v.start);
  }
  function closeDialog() {
    var el = document.getElementById("paDialog");
    if (el) el.remove();
  }

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    var results = document.getElementById("pa-member-results");
    if (results && !results.hidden) {
      dismissMemberResults();
      return;
    }
    closePastorAgendaForm();
    closePastorAgendaDrawer();
    closeDialog();
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    var inside = target && target.closest ? target.closest(".pa-member-search") : null;
    if (!inside) dismissMemberResults();
  });

  function actorPayload() {
    return { decided_by: userId(), decided_by_name: userName(), last_changed_by: userId(), last_changed_by_name: userName() };
  }

  function pastorAgendaApprove(id) {
    var item = itemById(id) || {};
    openSimpleDialog({
      title: t("Aprovar compromisso", "Approve item"),
      message: item.title || "",
      withNote: true,
      noteLabel: t("Nota (opcional)", "Note (optional)"),
      confirmLabel: t("Aprovar", "Approve"),
      onConfirm: async function () {
        var values = dialogValues();
        var result = await call("approvePastorAgendaItem", id, Object.assign(actorPayload(), { decision_note: values.note }));
        closeDialog();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        notify("pastor_agenda_approved", { item_id: id, title: item.title });
        var approved = Object.assign({}, item, result.data || {});
        var requester = requesterUser(approved);
        if (requester) {
          void dispatchWhatsApp(
            { name: requester.name || requester.full_name, phone: userPhone(requester), user_id: requester.id },
            "agenda_approved",
            "✅ *" + t("Compromisso aprovado", "Appointment approved") + "*\n\n" +
              agendaItemSummary(approved) + "\n\n" +
              "📝 " + t("Nota do Pastor: ", "Pastor's note: ") + (values.note || "—"),
            approved,
          );
        }
        var person = involvedPerson(approved);
        if (person.phone) {
          void dispatchWhatsApp(
            { name: person.name, phone: person.phone },
            "agenda_confirmed",
            t("Olá ", "Hello ") + (person.name || "") + ",\n\n" +
              t("O seu encontro com o Pastor foi confirmado.", "Your meeting with the Pastor is confirmed.") + "\n\n" +
              agendaItemSummary(approved) + "\n\n" +
              t("Por favor chegue a horas. Deus abençoe!", "Please arrive on time. God bless!"),
            approved,
          );
        }
        toast(t("Compromisso aprovado.", "Item approved."));
        await renderPastorAgenda(state.view);
      },
    });
  }

  function pastorAgendaPropose(id) {
    var item = itemById(id) || {};
    openSimpleDialog({
      title: t("Propor outro horário", "Propose another time"),
      message: item.title || "",
      withDate: true,
      withNote: true,
      date: dateInputValue(item.proposed_start_at || item.start_at),
      startTime: timeInputValue(item.proposed_start_at || item.start_at),
      endTime: timeInputValue(item.proposed_end_at || item.end_at),
      noteLabel: t("Motivo / nota", "Reason / note"),
      confirmLabel: t("Enviar proposta", "Send proposal"),
      onConfirm: async function () {
        var values = dialogValues();
        if (!values.date) return toast(t("Escolha uma data.", "Choose a date."), "danger");
        var proposedStart = dialogStart();
        var proposedEnd = dialogEnd();
        var result = await call("proposePastorAgendaReschedule", id, proposedStart, proposedEnd, values.note, Object.assign(actorPayload(), { proposed_by: userId(), proposed_by_name: userName() }));
        closeDialog();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        notify("pastor_agenda_rescheduled", { item_id: id, title: item.title, proposed_start_at: proposedStart });
        var proposedItem = Object.assign({}, item, result.data || {});
        var proposeRequester = requesterUser(proposedItem);
        if (proposeRequester) {
          void dispatchWhatsApp(
            { name: proposeRequester.name || proposeRequester.full_name, phone: userPhone(proposeRequester), user_id: proposeRequester.id },
            "agenda_rescheduled",
            "🔁 *" + t("O Pastor propôs outro horário", "The Pastor proposed another time") + "*\n\n" +
              agendaItemSummary(proposedItem) + "\n\n" +
              "🕒 " + t("Novo horário: ", "New time: ") + fmtDate(proposedStart) + " " + fmtTime(proposedStart) + "\n" +
              "📝 " + (values.note || "—"),
            proposedItem,
          );
        }
        toast(t("Proposta enviada.", "Proposal sent."));
        await renderPastorAgenda(state.view);
      },
    });
  }

  function pastorAgendaReject(id) {
    var item = itemById(id) || {};
    openSimpleDialog({
      title: t("Rejeitar compromisso", "Reject item"),
      message: item.title || "",
      withNote: true,
      noteLabel: t("Motivo (obrigatório)", "Reason (required)"),
      tone: "danger",
      confirmLabel: t("Rejeitar", "Reject"),
      onConfirm: async function () {
        var values = dialogValues();
        if (!String(values.note || "").trim()) return toast(t("O motivo é obrigatório.", "Reason is required."), "danger");
        var result = await call("rejectPastorAgendaItem", id, values.note, actorPayload());
        closeDialog();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        notify("pastor_agenda_rejected", { item_id: id, title: item.title, note: values.note });
        var rejectedItem = Object.assign({}, item, result.data || {});
        var rejectRequester = requesterUser(rejectedItem);
        if (rejectRequester) {
          void dispatchWhatsApp(
            { name: rejectRequester.name || rejectRequester.full_name, phone: userPhone(rejectRequester), user_id: rejectRequester.id },
            "agenda_rejected",
            "❌ *" + t("Compromisso rejeitado", "Appointment rejected") + "*\n\n" +
              agendaItemSummary(rejectedItem) + "\n\n" +
              "📝 " + t("Motivo: ", "Reason: ") + (values.note || "—"),
            rejectedItem,
          );
        }
        toast(t("Compromisso rejeitado.", "Item rejected."));
        await renderPastorAgenda(state.view);
      },
    });
  }

  async function pastorAgendaAcceptProposal(id) {
    var item = itemById(id) || {};
    if (!window.confirm(t("Aceitar a proposta do Pastor?", "Accept the Pastor's proposal?"))) return;
    var result = await call("acceptPastorAgendaProposal", id, Object.assign(actorPayload(), { last_change_reason: t("Proposta aceite", "Proposal accepted") }));
    if (!result.ok) return toast(result.error || "Erro", "danger");
    notify("pastor_agenda_changed", { item_id: id, title: item.title });
    toast(t("Proposta aceite.", "Proposal accepted."));
    await renderPastorAgenda(state.view);
  }

  function pastorAgendaMove(id, direction) {
    var item = itemById(id) || {};
    openSimpleDialog({
      title: direction === "sooner" ? t("Antecipar compromisso", "Move item sooner") : t("Adiar compromisso", "Postpone item"),
      message: item.title || "",
      withDate: true,
      withNote: true,
      date: dateInputValue(item.start_at),
      startTime: timeInputValue(item.start_at),
      endTime: timeInputValue(item.end_at),
      noteLabel: t("Motivo", "Reason"),
      confirmLabel: t("Guardar", "Save"),
      onConfirm: async function () {
        var values = dialogValues();
        var method = direction === "sooner" ? "movePastorAgendaItemSooner" : "postponePastorAgendaItem";
        var result = await call(method, id, dialogStart(), dialogEnd(), values.note, actorPayload());
        closeDialog();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        notify("pastor_agenda_changed", { item_id: id, title: item.title, note: values.note });
        toast(t("Compromisso atualizado.", "Item updated."));
        await renderPastorAgenda(state.view);
      },
    });
  }

  function pastorAgendaCancel(id) {
    var item = itemById(id) || {};
    openSimpleDialog({
      title: t("Cancelar compromisso", "Cancel item"),
      message: item.title || "",
      withNote: true,
      noteLabel: t("Motivo (opcional)", "Reason (optional)"),
      tone: "danger",
      confirmLabel: t("Cancelar compromisso", "Cancel item"),
      onConfirm: async function () {
        var values = dialogValues();
        var result = await call("cancelPastorAgendaItem", id, values.note, actorPayload());
        closeDialog();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        notify("pastor_agenda_cancelled", { item_id: id, title: item.title, note: values.note });
        toast(t("Compromisso cancelado.", "Item cancelled."));
        await renderPastorAgenda(state.view);
      },
    });
  }

  async function pastorAgendaComplete(id) {
    var result = await call("completePastorAgendaItem", id, actorPayload());
    if (!result.ok) return toast(result.error || "Erro", "danger");
    var follow = await call("createPastorAgendaFollowUpFromItem", id, {
      assigned_to_user_id: userId(),
      assigned_to_name: userName(),
      created_by: userId(),
      created_by_name: userName(),
    });
    notify("pastor_agenda_completed", { item_id: id });
    toast(t("Compromisso concluído. Acompanhamento criado.", "Item completed. Follow-up created."));
    await renderPastorAgenda(state.view);
    if (follow && follow.ok && follow.data) openPastorAgendaFollowUp(follow.data.id);
  }

  // -------------------------------------------------------------------------
  // Filters / navigation
  // -------------------------------------------------------------------------

  async function setPastorAgendaRange(range) {
    state.range = range;
    if (range === "past") state.view = "agenda";
    await renderPastorAgenda(state.view);
  }
  async function setPastorAgendaMode(mode) {
    state.mode = mode;
    await renderPastorAgenda(state.view);
  }
  async function shiftPastorAgendaMonth(delta) {
    var date = new Date(state.year, state.month + delta, 1);
    state.month = date.getMonth();
    state.year = date.getFullYear();
    var range = rangeBounds();
    var expanded = await call("expandPastorAgendaOccurrences", state.items, state.exceptions, range.start, range.end);
    state.occurrences = asArray(expanded);
    await renderPastorAgenda("agenda");
  }

  // -------------------------------------------------------------------------
  // Today widget (shown first on the Pastor Portal)
  // -------------------------------------------------------------------------

  function statusPillClass(status) {
    if (status === STATUS.APPROVED) return "status-good";
    if (status === STATUS.REJECTED) return "status-danger";
    if (status === STATUS.RESCHEDULE_PROPOSED) return "status-blue";
    if (status === STATUS.COMPLETED) return "status-blue";
    if (status === STATUS.CANCELLED) return "";
    return "status-warn";
  }

  function todayBounds() {
    var start = new Date();
    start.setHours(0, 0, 0, 0);
    var end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start: start.toISOString(), end: end.toISOString() };
  }

  function pastorAgendaTodayWidget() {
    // Dashboard renders synchronously; hydrate the body right after insertion.
    setTimeout(function () { hydratePastorAgendaTodayWidget(0); }, 0);
    return (
      '<section id="paTodayWidget" class="panel glass-panel mb-3 p-3">' +
        '<div class="panel-head mb-2 flex-wrap gap-2">' +
          '<div>' +
            '<span class="eyebrow">' + t("Gabinete Pastoral", "Pastoral Cabinet") + "</span>" +
            '<h3 class="panel-title mb-0"><i class="bi bi-calendar2-week me-1"></i>' + t("Agenda de Hoje", "Today's Agenda") + "</h3>" +
          "</div>" +
          '<button type="button" class="btn btn-sm btn-ce-gold" onclick="window.setRoute(\'pastorAgenda\')">' +
            t("Ver mais", "View more") + ' <i class="bi bi-arrow-right ms-1"></i>' +
          "</button>" +
        "</div>" +
        '<div id="paTodayWidgetBody" class="small text-secondary">' + t("A carregar…", "Loading…") + "</div>" +
      "</section>"
    );
  }

  async function hydratePastorAgendaTodayWidget(attempt) {
    var host = document.getElementById("paTodayWidgetBody");
    if (!host) {
      if (attempt < 8) setTimeout(function () { hydratePastorAgendaTodayWidget(attempt + 1); }, 150);
      return;
    }
    var itemsRes = await call("listPastorAgendaItems");
    if (!itemsRes || !itemsRes.ok) {
      host.innerHTML = '<span class="text-secondary"><i class="bi bi-lock me-1"></i>' + t("Agenda indisponível para esta conta.", "Agenda unavailable for this account.") + "</span>";
      return;
    }
    var exceptionsRes = await call("listPastorAgendaExceptions");
    var items = rows(itemsRes);
    var exceptions = rows(exceptionsRes);
    var bounds = todayBounds();
    var occurrences = asArray(
      await call("expandPastorAgendaOccurrences", items, exceptions, bounds.start, bounds.end),
    );
    var label = "";
    if (!occurrences.length) {
      // Nothing today: show the next upcoming appointments instead of a bare zero.
      var weekEnd = new Date();
      weekEnd.setDate(weekEnd.getDate() + 7);
      occurrences = asArray(
        await call("expandPastorAgendaOccurrences", items, exceptions, new Date().toISOString(), weekEnd.toISOString()),
      ).slice(0, 3);
      label = t("Próximos compromissos", "Upcoming appointments");
    }
    occurrences = occurrences.sort(function (a, b) {
      return String(a.occurrence_start_at).localeCompare(String(b.occurrence_start_at));
    });

    var overdue = 0;
    var overdueRes = await call("getOverduePastorAgendaFollowUps");
    if (overdueRes && overdueRes.ok && Array.isArray(overdueRes.data)) overdue = overdueRes.data.length;

    var html = "";
    if (overdue) {
      html +=
        '<div class="alert alert-warning py-1 px-2 mb-2 d-flex justify-content-between align-items-center" style="font-size:.8rem">' +
          '<span><i class="bi bi-exclamation-triangle me-1"></i>' + overdue + " " + t("acompanhamento(s) em atraso", "overdue follow-up(s)") + "</span>" +
          '<button type="button" class="btn btn-sm btn-outline-warning py-0" onclick="window.setRoute(\'pastorAgenda\'); setTimeout(function(){ window.renderPastorAgenda(\'followups\'); }, 60);">' + t("Ver", "View") + "</button>" +
        "</div>";
    }
    if (!occurrences.length) {
      html += '<span class="text-secondary"><i class="bi bi-calendar-check me-1"></i>' + t("Sem compromissos agendados para hoje.", "No appointments scheduled for today.") + "</span>";
      host.innerHTML = html;
      return;
    }
    if (label) html += '<div class="pa-hint mb-1">' + label + "</div>";
    html += occurrences
      .map(function (occurrence) {
        var item = occurrence.item || {};
        var time = item.all_day ? t("Dia inteiro", "All day") : fmtTime(occurrence.occurrence_start_at);
        var meta = [typeLabel(item.item_type), item.location, item.member_name || item.cell_name || item.cell_group_name]
          .filter(Boolean)
          .join(" · ");
        return (
          '<div class="d-flex align-items-start gap-2 py-2 border-bottom border-secondary border-opacity-25">' +
            '<span class="badge bg-warning text-dark" style="min-width:78px">' + escapeHtml(time) + "</span>" +
            '<div class="flex-grow-1"><strong>' + escapeHtml(item.title || typeLabel(item.item_type)) + "</strong>" +
              (meta ? '<div class="small text-secondary">' + escapeHtml(meta) + "</div>" : "") +
            "</div>" +
            '<span class="status-pill ' + statusPillClass(item.status) + '">' + escapeHtml(statusLabel(item.status)) + "</span>" +
          "</div>"
        );
      })
      .join("");
    host.innerHTML = html;
  }

  // -------------------------------------------------------------------------
  // Follow-up of outcomes
  // -------------------------------------------------------------------------

  var FOLLOWUP_STATUS_LABELS = {
    Pending: { pt: "Pendente", en: "Pending" },
    Contacted: { pt: "Contactado", en: "Contacted" },
    InProgress: { pt: "Em progresso", en: "In progress" },
    Overcome: { pt: "Resolvido", en: "Overcome" },
    NoChange: { pt: "Sem alteração", en: "No change" },
    NeedsEscalation: { pt: "Precisa escalar", en: "Needs escalation" },
    Closed: { pt: "Fechado", en: "Closed" },
  };
  var MOTIVE_LABELS = {
    couple: { pt: "Casal", en: "Couple" },
    business: { pt: "Negócio", en: "Business" },
    health: { pt: "Saúde", en: "Health" },
    spiritual_growth: { pt: "Crescimento espiritual", en: "Spiritual growth" },
    cell_growth: { pt: "Crescimento da célula", en: "Cell growth" },
    leadership: { pt: "Liderança", en: "Leadership" },
    counseling: { pt: "Aconselhamento", en: "Counseling" },
    other: { pt: "Outro", en: "Other" },
  };
  var followUpFilter = "active";

  function followupStatusLabel(status) {
    var entry = FOLLOWUP_STATUS_LABELS[status] || FOLLOWUP_STATUS_LABELS.Pending;
    return isPt() ? entry.pt : entry.en;
  }
  function followupStatusClass(status) {
    if (status === "Overcome") return "badge-approved";
    if (status === "NeedsEscalation") return "badge-rejected";
    if (status === "InProgress" || status === "Contacted") return "badge-proposed";
    if (status === "Closed" || status === "NoChange") return "badge-cancelled";
    return "badge-pending";
  }
  function motiveLabel(motive) {
    var entry = MOTIVE_LABELS[motive] || MOTIVE_LABELS.other;
    return isPt() ? entry.pt : entry.en;
  }
  function isFollowUpTerminal(f) {
    return ["Overcome", "Closed", "NoChange"].indexOf(String(f.status || "")) >= 0;
  }
  function isFollowUpOverdue(f) {
    var due = f.next_check_at ? new Date(f.next_check_at).getTime() : NaN;
    return isFinite(due) && due < Date.now() && !isFollowUpTerminal(f);
  }
  function followupItem(f) {
    return itemById(f.agenda_item_id);
  }
  function setFollowUpFilter(filter) {
    followUpFilter = filter;
    renderPastorAgenda("followups");
  }
  function renderFollowUpsView() {
    var rowsAll = state.followups || [];
    var overdue = rowsAll.filter(isFollowUpOverdue);
    var active = rowsAll.filter(function (f) { return !isFollowUpTerminal(f); });
    var resolved = rowsAll.filter(function (f) { return f.status === "Overcome"; });
    var list = rowsAll;
    if (followUpFilter === "active") list = active;
    else if (followUpFilter === "overdue") list = overdue;
    else if (followUpFilter === "resolved") list = resolved;
    list = list.slice().sort(function (a, b) {
      return String(a.next_check_at || "").localeCompare(String(b.next_check_at || ""));
    });
    var chips = [
      ["active", t("Em curso", "Active"), active.length],
      ["overdue", t("Em atraso", "Overdue"), overdue.length],
      ["resolved", t("Resolvidos", "Resolved"), resolved.length],
      ["all", t("Todos", "All"), rowsAll.length],
    ];
    return (
      '<div class="pa-followup-summary">' +
        kpi(t("Acompanhamentos", "Follow-ups"), rowsAll.length, "bi-arrow-repeat", "info") +
        kpi(t("Em curso", "Active"), active.length, "bi-hourglass-split", "warn") +
        kpi(t("Em atraso", "Overdue"), overdue.length, "bi-exclamation-triangle", "warn") +
        kpi(t("Resolvidos", "Resolved"), resolved.length, "bi-check2-circle", "good") +
      "</div>" +
      '<div class="pa-chips">' +
        chips.map(function (chip) {
          return '<button type="button" class="pa-chip ' + (followUpFilter === chip[0] ? "active" : "") + '" onclick="window.setPastorAgendaFollowUpFilter(\'' + chip[0] + '\')">' + chip[1] + " (" + chip[2] + ")</button>";
        }).join("") +
      "</div>" +
      (list.length
        ? '<div class="pa-day-grid">' + list.map(followUpCard).join("") + "</div>"
        : '<div class="pa-empty"><i class="bi bi-arrow-repeat"></i><p>' + t("Sem acompanhamentos neste filtro.", "No follow-ups in this filter.") + "</p></div>")
    );
  }
  function followUpCard(f) {
    var item = followupItem(f) || {};
    var overdue = isFollowUpOverdue(f);
    var score = Math.max(0, Math.min(100, Number(f.progress_score || 0)));
    return (
      '<article class="pa-card pa-followup-card">' +
        '<div class="pa-card-time"><span class="pa-card-hour">' + escapeHtml(f.next_check_at ? fmtDate(f.next_check_at).split(" ").slice(0, 3).join(" ") : "—") + "</span>" +
          (f.next_check_at ? '<span class="pa-card-end">' + escapeHtml(fmtTime(f.next_check_at)) + "</span>" : "") +
          (overdue ? '<span class="pa-countdown" style="background:var(--pa-danger-soft);color:var(--pa-danger)">' + t("Em atraso", "Overdue") + "</span>" : "") +
        "</div>" +
        '<div class="pa-card-body">' +
          '<div class="pa-card-title"><i class="bi bi-person me-1"></i>' + escapeHtml(f.person_name || item.member_name || item.title || "—") + "</div>" +
          '<div class="pa-card-meta">' +
            '<span class="pa-badge ' + followupStatusClass(f.status) + '">' + escapeHtml(followupStatusLabel(f.status)) + "</span>" +
            '<span class="pa-meta"><i class="bi bi-tag me-1"></i>' + escapeHtml(motiveLabel(f.motive_category)) + "</span>" +
            (item.title ? '<span class="pa-meta"><i class="bi bi-calendar-event me-1"></i>' + escapeHtml(item.title) + "</span>" : "") +
          "</div>" +
          (f.expected_outcome ? '<div class="pa-note"><i class="bi bi-bullseye me-1"></i>' + escapeHtml(f.expected_outcome) + "</div>" : "") +
          '<div class="pa-progress" title="' + score + '%"><span style="width:' + score + '%"></span></div>' +
          '<div class="pa-card-actions">' +
            actionButton(t("Abrir", "Open"), "bi-eye", "window.openPastorAgendaFollowUp('" + f.id + "')", "primary") +
            actionButton(t("Registar contacto", "Log contact"), "bi-telephone", "window.pastorAgendaFollowUpEntry('" + f.id + "')", "ghost") +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }
  function openPastorAgendaFollowUp(id) {
    var f = (state.followups || []).find(function (row) { return String(row.id) === String(id); });
    if (!f) return;
    var item = followupItem(f) || {};
    var entries = (state.followupEntries || []).filter(function (e) { return String(e.followup_id) === String(id); });
    var actions = [];
    if (!isFollowUpTerminal(f)) {
      actions.push(actionButton(t("Registar contacto", "Log contact"), "bi-telephone", "window.pastorAgendaFollowUpEntry('" + id + "')", "primary"));
      actions.push(actionButton(t("Marcar resolvido", "Mark resolved"), "bi-check2-circle", "window.pastorAgendaResolveFollowUp('" + id + "')", "ghost"));
      actions.push(actionButton(t("Escalar", "Escalate"), "bi-exclamation-triangle", "window.pastorAgendaEscalateFollowUp('" + id + "')", "danger"));
      actions.push(actionButton(t("Fechar", "Close"), "bi-x-circle", "window.pastorAgendaCloseFollowUp('" + id + "')", "ghost"));
    } else {
      actions.push(actionButton(t("Reabrir", "Reopen"), "bi-arrow-counterclockwise", "window.pastorAgendaReopenFollowUp('" + id + "')", "ghost"));
    }
    var details = [
      [t("Pessoa", "Person"), f.person_name || "—"],
      [t("Telefone", "Phone"), f.phone || "—"],
      [t("Motivo", "Motive"), motiveLabel(f.motive_category)],
      [t("Resultado esperado", "Expected outcome"), f.expected_outcome || "—"],
      [t("Próxima verificação", "Next check"), f.next_check_at ? fmtDate(f.next_check_at) + " " + fmtTime(f.next_check_at) : "—"],
      [t("Responsável", "Owner"), f.assigned_to_name || "—"],
      [t("Último contacto", "Last contact"), f.last_contact_at ? fmtDate(f.last_contact_at) + " " + fmtTime(f.last_contact_at) : "—"],
      [t("Resultado", "Outcome"), f.outcome_summary || "—"],
      [t("Notas", "Notes"), f.notes || "—"],
      [t("Compromisso", "Agenda item"), item.title || "—"],
    ];
    var drawer =
      '<div class="pa-drawer-backdrop pa-followup-drawer-backdrop" onclick="window.closePastorAgendaFollowUp(event)">' +
        '<aside class="pa-drawer" onclick="event.stopPropagation()">' +
          '<div class="pa-drawer-head"><div>' +
            '<div class="pa-drawer-kicker">' + t("Acompanhamento", "Follow-up") + "</div>" +
            '<h2 class="pa-drawer-title">' + escapeHtml(f.person_name || "—") + "</h2></div>" +
            '<button type="button" class="pa-close" onclick="window.closePastorAgendaFollowUp()"><i class="bi bi-x-lg"></i></button></div>' +
          '<div class="pa-drawer-status"><span class="pa-badge ' + followupStatusClass(f.status) + '">' + escapeHtml(followupStatusLabel(f.status)) + "</span> " +
            '<span class="pa-muted small">' + t("Progresso", "Progress") + ": " + Number(f.progress_score || 0) + "%</span></div>" +
          '<dl class="pa-detail-list">' +
            details.map(function (row) { return "<div><dt>" + escapeHtml(row[0]) + "</dt><dd>" + escapeHtml(row[1]) + "</dd></div>"; }).join("") +
          "</dl>" +
          '<h3 class="pa-section-title">' + t("Contactos", "Contacts") + "</h3>" +
          (entries.length
            ? '<ul class="pa-timeline">' + entries.map(function (e) {
                return "<li><span class=\"pa-timeline-dot\"></span><div><strong>" + escapeHtml(e.channel || "") + "</strong> <span class=\"pa-muted\">" + escapeHtml(fmtDate(e.entry_date) + " " + fmtTime(e.entry_date)) + "</span>" +
                  (e.status_to ? " · " + escapeHtml(followupStatusLabel(e.status_to)) : "") +
                  (e.notes ? "<div>" + escapeHtml(e.notes) + "</div>" : "") + "</div></li>";
              }).join("") + "</ul>"
            : '<p class="pa-muted small">' + t("Sem contactos registados.", "No contacts logged.") + "</p>") +
          '<div class="pa-drawer-actions">' + actions.join("") + "</div>" +
        "</aside>" +
      "</div>";
    var existing = document.querySelector(".pa-followup-drawer-backdrop");
    if (existing) existing.remove();
    document.body.insertAdjacentHTML("beforeend", drawer);
  }
  function closePastorAgendaFollowUp(event) {
    if (event && event.target !== event.currentTarget) return;
    var el = document.querySelector(".pa-followup-drawer-backdrop");
    if (el) el.remove();
  }
  function followUpDialog(title, html, onConfirm, confirmLabel, tone) {
    var existing = document.getElementById("paFollowUpDialog");
    if (existing) existing.remove();
    document.body.insertAdjacentHTML("beforeend",
      '<div class="pa-modal-backdrop" id="paFollowUpDialog" onclick="if(event.target===this)this.remove()">' +
        '<div class="pa-modal pa-modal-sm" onclick="event.stopPropagation()">' +
          '<div class="pa-modal-head"><h2>' + escapeHtml(title) + '</h2><button type="button" class="pa-close" onclick="document.getElementById(\'paFollowUpDialog\').remove()"><i class="bi bi-x-lg"></i></button></div>' +
          '<div class="pa-dialog-body">' + html + "</div>" +
          '<div class="pa-modal-actions"><button type="button" class="pa-action ghost" onclick="document.getElementById(\'paFollowUpDialog\').remove()">' + t("Cancelar", "Cancel") + "</button>" +
          '<button type="button" class="pa-action ' + (tone || "primary") + '" id="pa-followup-confirm">' + escapeHtml(confirmLabel) + "</button></div>" +
        "</div></div>");
    document.getElementById("pa-followup-confirm").onclick = onConfirm;
  }
  function pastorAgendaFollowUpEntry(id) {
    var statusOptions = Object.keys(FOLLOWUP_STATUS_LABELS).map(function (key) {
      return '<option value="' + key + '">' + escapeHtml(followupStatusLabel(key)) + "</option>";
    }).join("");
    followUpDialog(
      t("Registar contacto", "Log contact"),
      '<label class="pa-field"><span>' + t("Canal", "Channel") + '</span><select id="paf-channel">' +
        [["call", t("Telefone", "Call")], ["whatsapp", "WhatsApp"], ["visit", t("Visita", "Visit")], ["in_person", t("Presencial", "In person")]]
          .map(function (c) { return '<option value="' + c[0] + '">' + c[1] + "</option>"; }).join("") + "</select></label>" +
      '<label class="pa-field"><span>' + t("Novo estado", "New status") + '</span><select id="paf-status">' + statusOptions + "</select></label>" +
      '<label class="pa-field"><span>' + t("Progresso (0-100)", "Progress (0-100)") + '</span><input type="number" id="paf-score" min="0" max="100" value="50"></label>' +
      '<label class="pa-field pa-span-2"><span>' + t("Notas", "Notes") + '</span><textarea id="paf-notes" rows="3" maxlength="1000"></textarea></label>',
      async function () {
        var result = await call("addPastorAgendaFollowUpEntry", id, {
          channel: (document.getElementById("paf-channel") || {}).value || "in_person",
          status_to: (document.getElementById("paf-status") || {}).value || "InProgress",
          score: Number((document.getElementById("paf-score") || {}).value || 0),
          notes: (document.getElementById("paf-notes") || {}).value || "",
          author_id: userId(),
          author_name: userName(),
        });
        document.getElementById("paFollowUpDialog")?.remove();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        toast(t("Contacto registado.", "Contact logged."));
        await renderPastorAgenda("followups");
        openPastorAgendaFollowUp(id);
      },
      t("Guardar", "Save"),
    );
  }
  function pastorAgendaResolveFollowUp(id) {
    followUpDialog(
      t("Marcar como resolvido", "Mark as resolved"),
      '<label class="pa-field pa-span-2"><span>' + t("Resultado", "Outcome") + '</span><textarea id="paf-outcome" rows="3" maxlength="1000"></textarea></label>' +
      '<label class="pa-field"><span>' + t("Progresso final", "Final progress") + '</span><input type="number" id="paf-final-score" min="0" max="100" value="100"></label>',
      async function () {
        var result = await call("resolvePastorAgendaFollowUp", id,
          (document.getElementById("paf-outcome") || {}).value || "",
          Number((document.getElementById("paf-final-score") || {}).value || 100),
          actorPayload());
        document.getElementById("paFollowUpDialog")?.remove();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        toast(t("Acompanhamento resolvido.", "Follow-up resolved."));
        await renderPastorAgenda("followups");
        openPastorAgendaFollowUp(id);
      },
      t("Marcar resolvido", "Mark resolved"),
    );
  }
  function pastorAgendaEscalateFollowUp(id) {
    followUpDialog(
      t("Escalar acompanhamento", "Escalate follow-up"),
      '<label class="pa-field pa-span-2"><span>' + t("Motivo", "Reason") + '</span><textarea id="paf-escalate-note" rows="3" maxlength="1000"></textarea></label>',
      async function () {
        var result = await call("escalatePastorAgendaFollowUp", id,
          (document.getElementById("paf-escalate-note") || {}).value || "", actorPayload());
        document.getElementById("paFollowUpDialog")?.remove();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        toast(t("Acompanhamento escalado.", "Follow-up escalated."));
        await renderPastorAgenda("followups");
        openPastorAgendaFollowUp(id);
      },
      t("Escalar", "Escalate"),
      "danger",
    );
  }
  function pastorAgendaCloseFollowUp(id) {
    followUpDialog(
      t("Fechar acompanhamento", "Close follow-up"),
      '<label class="pa-field pa-span-2"><span>' + t("Nota", "Note") + '</span><textarea id="paf-close-note" rows="3" maxlength="1000"></textarea></label>',
      async function () {
        var result = await call("closePastorAgendaFollowUp", id,
          (document.getElementById("paf-close-note") || {}).value || "", actorPayload());
        document.getElementById("paFollowUpDialog")?.remove();
        if (!result.ok) return toast(result.error || "Erro", "danger");
        toast(t("Acompanhamento fechado.", "Follow-up closed."));
        await renderPastorAgenda("followups");
        openPastorAgendaFollowUp(id);
      },
      t("Fechar", "Close"),
    );
  }
  async function pastorAgendaReopenFollowUp(id) {
    var result = await call("reopenPastorAgendaFollowUp", id, actorPayload());
    if (!result.ok) return toast(result.error || "Erro", "danger");
    toast(t("Acompanhamento reaberto.", "Follow-up reopened."));
    await renderPastorAgenda("followups");
    openPastorAgendaFollowUp(id);
  }

  // -------------------------------------------------------------------------
  // Reports
  // -------------------------------------------------------------------------

  var reportFilters = { range: "30", church: "", type: "", origin: "", status: "" };

  function setAgendaReportFilter(key, value) {
    reportFilters[key] = value;
    renderPastorAgenda("reports");
  }
  function agendaReportRange() {
    if (reportFilters.range === "all") return { from: -Infinity, to: Infinity };
    var days = Number(reportFilters.range || 30);
    return { from: Date.now() - days * 86400000, to: Date.now() + 86400000 };
  }
  function originLabel(kind) {
    var map = {
      member: { pt: "Membro da Igreja", en: "Church member" },
      visitor: { pt: "Visitante / Fora da Igreja", en: "Visitor / outside" },
      cell: { pt: "Célula", en: "Cell" },
      cell_group: { pt: "Grupo de Células", en: "Cell group" },
      church: { pt: "Igreja", en: "Church" },
      group: { pt: "Grupo / Equipa", en: "Group / team" },
      other: { pt: "Outro", en: "Other" },
    };
    var entry = map[kind] || map.other;
    return isPt() ? entry.pt : entry.en;
  }
  function agendaReportItems() {
    var range = agendaReportRange();
    return (state.items || []).filter(function (item) {
      var start = new Date(item.start_at || 0).getTime();
      if (!(start >= range.from && start <= range.to)) return false;
      if (reportFilters.church && String(item.church_id || "") !== String(reportFilters.church)) return false;
      if (reportFilters.type && String(item.item_type || "") !== String(reportFilters.type)) return false;
      if (reportFilters.origin && String(item.audience_kind || "") !== String(reportFilters.origin)) return false;
      if (reportFilters.status && String(item.status || "") !== String(reportFilters.status)) return false;
      return true;
    });
  }
  function countBy(list, keyFn) {
    var out = {};
    list.forEach(function (row) {
      var key = keyFn(row) || "—";
      out[key] = (out[key] || 0) + 1;
    });
    return out;
  }
  function reportTable(headers, rows) {
    return '<div class="table-responsive"><table class="table table-sm align-middle pa-report-table"><thead><tr>' +
      headers.map(function (h) { return "<th>" + escapeHtml(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      (rows.length
        ? rows.map(function (row) { return "<tr>" + row.map(function (cell) { return "<td>" + escapeHtml(cell) + "</td>"; }).join("") + "</tr>"; }).join("")
        : '<tr><td colspan="' + headers.length + '" class="pa-muted">' + t("Sem dados.", "No data.") + "</td></tr>") +
      "</tbody></table></div>";
  }
  function renderAgendaReports() {
    var items = agendaReportItems();
    var itemIds = {};
    items.forEach(function (i) { itemIds[String(i.id)] = true; });
    var followups = (state.followups || []).filter(function (f) { return itemIds[String(f.agenda_item_id)]; });
    var resolved = followups.filter(function (f) { return f.status === "Overcome"; });
    var byType = countBy(items, function (i) { return typeLabel(i.item_type); });
    var byOrigin = countBy(items, function (i) { return originLabel(i.audience_kind); });
    var byChurch = countBy(items, function (i) { return i.church_name || i.church_id || "—"; });
    var byStatus = countBy(items, function (i) { return statusLabel(i.status); });
    var byMotive = countBy(followups, function (f) { return motiveLabel(f.motive_category); });
    var churchOptions = ((window.state && window.state.churches) || []).slice(0, 300);
    var typeOptions = Object.keys(TYPE_LABELS);
    var originOptions = ["member", "visitor", "cell", "cell_group", "church", "group", "other"];
    var statusOptions = ["Pending", "Approved", "Reschedule Proposed", "Rejected", "Cancelled", "Completed"];
    var select = function (id, label, options, current) {
      return '<label class="pa-field"><span>' + escapeHtml(label) + '</span><select onchange="window.setAgendaReportFilter(\'' + id + '\', this.value)">' +
        '<option value="">' + t("Todos", "All") + "</option>" +
        options.map(function (option) {
          var value = option[0];
          var text = option[1];
          return '<option value="' + escapeAttr(value) + '"' + (String(current) === String(value) ? " selected" : "") + ">" + escapeHtml(text) + "</option>";
        }).join("") + "</select></label>";
    };
    return (
      '<div class="pa-report-filters">' +
        '<label class="pa-field"><span>' + t("Período", "Period") + '</span><select onchange="window.setAgendaReportFilter(\'range\', this.value)">' +
          [["30", t("Últimos 30 dias", "Last 30 days")], ["90", t("Últimos 90 dias", "Last 90 days")], ["365", t("Último ano", "Last year")], ["all", t("Tudo", "All")]]
            .map(function (o) { return '<option value="' + o[0] + '"' + (reportFilters.range === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") +
        "</select></label>" +
        select("church", t("Igreja", "Church"), churchOptions.map(function (c) { return [c.id, c.church_name || c.name || c.id]; }), reportFilters.church) +
        select("type", t("Tipo", "Type"), typeOptions.map(function (key) { return [key, typeLabel(key)]; }), reportFilters.type) +
        select("origin", t("Origem", "Origin"), originOptions.map(function (key) { return [key, originLabel(key)]; }), reportFilters.origin) +
        select("status", t("Estado", "Status"), statusOptions.map(function (key) { return [key, statusLabel(key)]; }), reportFilters.status) +
      "</div>" +
      '<div class="pa-header-actions mb-2">' +
        actionButton(t("Exportar CSV", "Export CSV"), "bi-download", "window.exportAgendaReport('csv')", "ghost") +
        actionButton(t("Exportar Excel", "Export Excel"), "bi-file-earmark-excel", "window.exportAgendaReport('xlsx')", "primary") +
      "</div>" +
      '<div class="pa-kpis">' +
        kpi(t("Compromissos", "Items"), items.length, "bi-calendar3", "") +
        kpi(t("Aprovados", "Approved"), items.filter(function (i) { return i.status === "Approved"; }).length, "bi-check2-circle", "good") +
        kpi(t("Concluídos", "Completed"), items.filter(function (i) { return i.status === "Completed"; }).length, "bi-check-all", "info") +
        kpi(t("Acompanhamentos", "Follow-ups"), followups.length, "bi-arrow-repeat", "warn") +
        kpi(t("Resolvidos", "Resolved"), resolved.length, "bi-trophy", "good") +
      "</div>" +
      '<div class="pa-report-grid">' +
        '<section class="pa-report-card"><h3 class="pa-section-title">' + t("Atividade por tipo", "Activity by type") + "</h3>" + reportTable([t("Tipo", "Type"), t("Total", "Total")], Object.keys(byType).map(function (key) { return [key, byType[key]]; })) + "</section>" +
        '<section class="pa-report-card"><h3 class="pa-section-title">' + t("Estado dos compromissos", "Item status") + "</h3>" + reportTable([t("Estado", "Status"), t("Total", "Total")], Object.keys(byStatus).map(function (key) { return [key, byStatus[key]]; })) + "</section>" +
        '<section class="pa-report-card"><h3 class="pa-section-title">' + t("Origem do público", "Audience origin") + "</h3>" + reportTable([t("Origem", "Origin"), t("Total", "Total")], Object.keys(byOrigin).map(function (key) { return [key, byOrigin[key]]; })) + "</section>" +
        '<section class="pa-report-card"><h3 class="pa-section-title">' + t("Por igreja", "By church") + "</h3>" + reportTable([t("Igreja", "Church"), t("Total", "Total")], Object.keys(byChurch).map(function (key) { return [key, byChurch[key]]; })) + "</section>" +
        '<section class="pa-report-card"><h3 class="pa-section-title">' + t("Resultados dos acompanhamentos", "Follow-up outcomes") + "</h3>" + reportTable([t("Motivo", "Motive"), t("Total", "Total")], Object.keys(byMotive).map(function (key) { return [key, byMotive[key]]; })) + "</section>" +
        '<section class="pa-report-card"><h3 class="pa-section-title">' + t("Acompanhamentos por estado", "Follow-ups by status") + "</h3>" + reportTable([t("Estado", "Status"), t("Total", "Total")], Object.keys(countBy(followups, function (f) { return followupStatusLabel(f.status); })).map(function (key) { return [key, countBy(followups, function (f) { return followupStatusLabel(f.status); })[key]]; })) + "</section>" +
      "</div>"
    );
  }
  function downloadTextFile(name, content, mime) {
    try {
      var blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
    } catch (e) {
      toast(t("Não foi possível gerar o ficheiro.", "Could not generate the file."), "danger");
    }
  }
  function agendaReportCsv() {
    var items = agendaReportItems();
    var itemIds = {};
    items.forEach(function (i) { itemIds[String(i.id)] = true; });
    var followups = (state.followups || []).filter(function (f) { return itemIds[String(f.agenda_item_id)]; });
    var csv = function (rows) {
      return rows.map(function (row) { return row.map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
    };
    return [
      "AGENDA, " + new Date().toISOString(),
      "",
      csv([["Data", "Hora", "Titulo", "Tipo", "Estado", "Origem", "Igreja", "Pessoa", "Local"]]),
      csv(items.map(function (i) { return [String(i.start_at || "").slice(0, 10), fmtTime(i.start_at), i.title || "", typeLabel(i.item_type), statusLabel(i.status), originLabel(i.audience_kind), i.church_name || i.church_id || "", i.member_name || "", i.location || ""]; })),
      "",
      csv([["Acompanhamento", "Pessoa", "Motivo", "Estado", "Progresso", "Proxima verificacao", "Resultado"]]),
      csv(followups.map(function (f) { return [f.id, f.person_name || "", motiveLabel(f.motive_category), followupStatusLabel(f.status), f.progress_score || 0, f.next_check_at || "", f.outcome_summary || ""]; })),
    ].join("\n");
  }
  async function exportAgendaReport(format) {
    var items = agendaReportItems();
    var itemIds = {};
    items.forEach(function (i) { itemIds[String(i.id)] = true; });
    var followups = (state.followups || []).filter(function (f) { return itemIds[String(f.agenda_item_id)]; });
    if (format === "xlsx") {
      var XLSXlib = window.CELazyVendor && window.CELazyVendor.ensureXlsx ? await window.CELazyVendor.ensureXlsx() : window.XLSX;
      if (!XLSXlib) {
        toast(t("Módulo Excel não disponível; a exportar CSV.", "Excel module unavailable; exporting CSV."), "warning");
        return exportAgendaReport("csv");
      }
      var wb = XLSXlib.utils.book_new();
      var agendaRows = items.map(function (i) {
        return { Data: String(i.start_at || "").slice(0, 10), Hora: fmtTime(i.start_at), Titulo: i.title || "", Tipo: typeLabel(i.item_type), Estado: statusLabel(i.status), Origem: originLabel(i.audience_kind), Igreja: i.church_name || i.church_id || "", Pessoa: i.member_name || "", Local: i.location || "" };
      });
      var followRows = followups.map(function (f) {
        return { Pessoa: f.person_name || "", Motivo: motiveLabel(f.motive_category), Estado: followupStatusLabel(f.status), Progresso: f.progress_score || 0, Proxima: f.next_check_at || "", Resultado: f.outcome_summary || "" };
      });
      XLSXlib.utils.book_append_sheet(wb, XLSXlib.utils.json_to_sheet(agendaRows), "Agenda");
      XLSXlib.utils.book_append_sheet(wb, XLSXlib.utils.json_to_sheet(followRows), "Acompanhamentos");
      XLSXlib.writeFile(wb, "relatorio-agenda-" + new Date().toISOString().slice(0, 10) + ".xlsx");
      return;
    }
    downloadTextFile("relatorio-agenda-" + new Date().toISOString().slice(0, 10) + ".csv", agendaReportCsv(), "text/csv;charset=utf-8");
  }

  // -------------------------------------------------------------------------
  // WhatsApp dispatch (audited in the notification queue)
  // -------------------------------------------------------------------------

  function normalizePhone(value) {
    var digits = String(value || "").replace(/[^\d]/g, "");
    if (!digits) return "";
    if (digits.length === 9 && digits[0] === "8") digits = "258" + digits;
    return digits;
  }
  function userPhone(user) {
    return normalizePhone(user && (user.phone || user.whatsapp || user.telefone || user.mobile));
  }
  function findUser(predicate) {
    return ((window.state && window.state.users) || []).find(predicate) || null;
  }
  function pastorUser() {
    return findUser(function (u) {
      return /main pastor|group pastor|pastor do grupo/i.test(String(u.role || u.role_name || "")) ||
        String(u.email || "").toLowerCase() === "pr@embaixadadecristo.org";
    });
  }
  function requesterUser(item) {
    return findUser(function (u) {
      return item && item.requested_by && String(u.id) === String(item.requested_by);
    }) || findUser(function (u) {
      return /laiza/i.test(String(u.name || u.full_name || "")) || /laiza/i.test(String(u.email || ""));
    });
  }
  function involvedPerson(item, extra) {
    if (extra && (extra.phone || extra.name)) return { name: extra.name || "", phone: normalizePhone(extra.phone) };
    var member = item && item.member_id
      ? ((window.state && window.state.members) || []).find(function (m) { return String(m.id) === String(item.member_id); })
      : null;
    var phone = member ? (member.phone || member.telefone || member.whatsapp) : "";
    return {
      name: (member && (member.nome || member.name || member.full_name)) || (item && item.member_name) || (item && item.contact_name) || "",
      phone: normalizePhone(phone || (item && item.contact_phone)),
    };
  }
  function agendaItemSummary(item) {
    var lines = [
      "📅 *" + (item.title || typeLabel(item.item_type)) + "*",
      "🗓️ " + fmtDate(item.start_at) + (item.all_day ? " · " + t("dia inteiro", "all day") : " · " + fmtTime(item.start_at) + " - " + fmtTime(item.end_at)),
      item.location ? "📍 " + item.location : "",
      item.member_name ? "👤 " + item.member_name : "",
      "📌 " + t("Estado: ", "Status: ") + statusLabel(item.status),
    ];
    return lines.filter(Boolean).join("\n");
  }
  async function dispatchWhatsApp(recipient, eventType, message, item) {
    var phone = normalizePhone(recipient && recipient.phone);
    if (!phone) return { skipped: "no_phone" };
    var queueRow = null;
    try {
      var queued = await call("enqueuePastorAgendaNotification", {
        agenda_item_id: item ? item.id : null,
        event_type: eventType,
        channel: "whatsapp",
        recipient_user_id: (recipient && recipient.user_id) || null,
        recipient_name: (recipient && recipient.name) || "",
        phone: phone,
        message: message,
        status: "queued",
      });
      if (queued && queued.ok) queueRow = queued.data;
    } catch (_) {}
    try {
      var response = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: phone, phone: phone, message: message, recipientName: (recipient && recipient.name) || "", category: eventType }),
      });
      var payload = await response.json().catch(function () { return {}; });
      if (queueRow) {
        if (payload && payload.ok) await call("markPastorAgendaNotificationSent", queueRow.id, payload.messageId || payload.id || "");
        else await call("markPastorAgendaNotificationFailed", queueRow.id, (payload && payload.error) || "WhatsApp send failed");
      }
      return payload;
    } catch (error) {
      if (queueRow) await call("markPastorAgendaNotificationFailed", queueRow.id, String(error && error.message || error));
      return { ok: false, error: String(error && error.message || error) };
    }
  }


  function injectStyles() {
    if (document.getElementById("paStyles")) return;
    var css =
      ".pa-module{--pa-gold:#c9a227;--pa-ink:#1f2430;--pa-muted:#6b7280;--pa-line:#e5e7eb;--pa-bg:#fbfaf7;display:flex;flex-direction:column;gap:18px;padding:4px 0 32px;color:var(--pa-ink)}" +
      ".pa-header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap}" +
      ".pa-title{font-size:1.6rem;font-weight:700;margin:0}" +
      ".pa-subtitle{margin:2px 0 0;color:var(--pa-muted)}" +
      ".pa-header-actions{display:flex;gap:8px;flex-wrap:wrap}" +
      ".pa-tabs{display:flex;gap:6px;border-bottom:1px solid var(--pa-line);padding-bottom:6px;flex-wrap:wrap}" +
      ".pa-tab{border:0;background:transparent;padding:8px 14px;border-radius:8px;font-weight:600;color:var(--pa-muted);cursor:pointer}" +
      ".pa-tab.active{background:#f3ecd2;color:#7a5d00}" +
      ".pa-chips{display:flex;gap:6px;flex-wrap:wrap}" +
      ".pa-chip{border:1px solid var(--pa-line);background:#fff;border-radius:999px;padding:5px 12px;font-size:.85rem;cursor:pointer;color:var(--pa-muted)}" +
      ".pa-chip.active{border-color:var(--pa-gold);background:#fbf4dc;color:#7a5d00;font-weight:600}" +
      ".pa-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}" +
      ".pa-kpi{background:#fff;border:1px solid var(--pa-line);border-radius:12px;padding:14px;display:flex;gap:10px;align-items:center}" +
      ".pa-kpi-icon{width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:#f3f4f6;font-size:1.1rem}" +
      ".pa-kpi.warn .pa-kpi-icon{background:#fff4d6;color:#9a6b00}.pa-kpi.good .pa-kpi-icon{background:#e3f6e9;color:#1d7a3d}.pa-kpi.info .pa-kpi-icon{background:#e6f0ff;color:#2456a8}" +
      ".pa-kpi-value{font-size:1.3rem;font-weight:700;line-height:1}" +
      ".pa-kpi-label{font-size:.78rem;color:var(--pa-muted)}" +
      ".pa-day{display:flex;flex-direction:column;gap:8px}" +
      ".pa-day-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:stretch}" +
      ".pa-day-grid .pa-card{height:100%}" +
      "@media(max-width:1199px){.pa-day-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
      "@media(max-width:767px){.pa-day-grid{grid-template-columns:1fr}}" +
      ".pa-day-title{font-size:.95rem;text-transform:capitalize;color:var(--pa-muted);font-weight:600;margin:10px 0 0}" +
      ".pa-card{background:#fff;border:1px solid var(--pa-line);border-left:4px solid var(--pa-gold);border-radius:12px;padding:12px 14px;display:flex;gap:14px}" +
      ".pa-card-time{min-width:74px;display:flex;flex-direction:column;font-weight:700}" +
      ".pa-card-hour{font-size:1.05rem}.pa-card-end{font-size:.78rem;color:var(--pa-text-muted);font-weight:500}" +
      ".pa-countdown{display:inline-block;margin-top:4px;font-size:.7rem;font-weight:700;color:var(--pa-accent-text);background:var(--pa-accent-soft);border-radius:999px;padding:1px 7px;white-space:nowrap}" +
      ".pa-countdown.is-live{color:#34a853;background:rgba(52,168,83,.16)}" +
      ".pa-countdown.is-past{color:var(--pa-text-muted);background:transparent}" +
      ".pa-card-body{flex:1;min-width:0}" +
      ".pa-card-title{font-weight:700;font-size:1rem;margin-bottom:4px}" +
      ".pa-card-meta{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:.82rem;color:var(--pa-muted)}" +
      ".pa-meta{display:inline-flex;align-items:center}" +
      ".pa-badge{display:inline-block;border-radius:999px;padding:2px 9px;font-size:.74rem;font-weight:700}" +
      ".badge-pending{background:#fff4d6;color:#9a6b00}.badge-approved{background:#e3f6e9;color:#1d7a3d}.badge-rejected{background:#fde4e4;color:#a11f1f}.badge-cancelled{background:#eceff3;color:#4b5563}.badge-completed{background:#e6f0ff;color:#2456a8}.badge-proposed{background:#f0e6ff;color:#5b2ea6}" +
      ".pa-note{font-size:.82rem;color:var(--pa-muted);margin-top:6px}" +
      ".pa-card-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}" +
      ".pa-action{border:1px solid var(--pa-line);background:#fff;border-radius:8px;padding:5px 10px;font-size:.8rem;font-weight:600;cursor:pointer;color:var(--pa-ink)}" +
      ".pa-action.primary{background:var(--pa-gold);border-color:var(--pa-gold);color:#fff}" +
      ".pa-action.danger{color:#a11f1f;border-color:#f3c2c2;background:#fff7f7}" +
      ".pa-action.ghost{background:#fff}" +
      ".pa-empty{border:1px dashed var(--pa-line);border-radius:12px;padding:36px;text-align:center;color:var(--pa-muted)}" +
      ".pa-empty i{font-size:2rem}" +
      ".pa-loading,.pa-error{padding:14px;border-radius:10px}.pa-error{background:#fde4e4;color:#a11f1f}.pa-loading{color:var(--pa-muted)}" +
      ".pa-flag{font-size:.7rem;background:#f0e6ff;color:#5b2ea6;border-radius:999px;padding:1px 7px;margin-left:4px}" +
      ".pa-drawer-backdrop,.pa-modal-backdrop{position:fixed;inset:0;background:rgba(15,20,30,.45);z-index:1350;display:flex;justify-content:flex-end}" +
      ".pa-drawer{width:min(520px,100%);height:100%;overflow:auto;background:#fff;color:#1f2430;padding:20px;box-shadow:-8px 0 30px rgba(0,0,0,.15)}" +
      ".pa-drawer-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}" +
      ".pa-drawer-kicker{font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;color:var(--pa-muted)}" +
      ".pa-drawer-title{font-size:1.3rem;font-weight:700;margin:2px 0 0}" +
      ".pa-close{border:0;background:transparent;font-size:1.1rem;cursor:pointer;color:var(--pa-muted)}" +
      ".pa-drawer-status{margin:10px 0}" +
      ".pa-detail-list{display:grid;grid-template-columns:1fr;gap:8px;margin:0}" +
      ".pa-detail-list div{display:grid;grid-template-columns:170px 1fr;gap:8px;border-bottom:1px dashed var(--pa-line);padding-bottom:6px}" +
      ".pa-detail-list dt{color:var(--pa-muted);font-weight:600;font-size:.82rem}.pa-detail-list dd{margin:0;font-size:.88rem;word-break:break-word}" +
      ".pa-section-title{font-size:.95rem;font-weight:700;margin:18px 0 8px}" +
      ".pa-list{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px;font-size:.88rem}" +
      ".pa-timeline{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px;font-size:.85rem}" +
      ".pa-timeline li{display:flex;gap:10px}" +
      ".pa-timeline-dot{width:9px;height:9px;border-radius:50%;background:var(--pa-gold);margin-top:6px;flex:none}" +
      ".pa-drawer-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:22px;padding-top:14px;border-top:1px solid var(--pa-line)}" +
      ".pa-modal-backdrop{align-items:center;justify-content:center;padding:16px}" +
      ".pa-modal{background:#fff;color:#1f2430;color-scheme:light;border-radius:14px;width:min(760px,100%);max-height:92vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.25)}" +
      ".pa-modal-sm{width:min(460px,100%)}" +
      ".pa-modal-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}" +
      ".pa-modal-head h2{font-size:1.15rem;font-weight:700;margin:0}" +
      ".pa-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}" +
      ".pa-field{display:flex;flex-direction:column;gap:4px;font-size:.85rem;font-weight:600;color:var(--pa-muted)}" +
      ".pa-field input,.pa-field select,.pa-field textarea{border:1px solid var(--pa-line);border-radius:8px;padding:8px 10px;font-weight:400;color:#1f2430 !important;background:#fff !important;color-scheme:light}" +
      ".pa-field input::placeholder,.pa-field textarea::placeholder{color:#9ca3af}" +
      ".pa-field select option{color:#1f2430;background:#fff}" +
      ".pa-field.pa-check{flex-direction:row;align-items:center;gap:8px}" +
      ".pa-span-2{grid-column:span 2}" +
      ".pa-dialog-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}" +
      ".pa-dialog-body .pa-field:only-child,.pa-dialog-body .pa-span-2{grid-column:span 2}" +
      ".pa-modal-actions{position:sticky;bottom:0;z-index:2;display:flex;justify-content:flex-end;gap:8px;margin-top:16px;padding:12px 0;background:#fff;border-top:1px solid var(--pa-line);box-shadow:0 -10px 14px rgba(255,255,255,.95)}" +
      ".pa-weekdays{display:flex;flex-wrap:wrap;gap:6px}" +
      ".pa-weekday{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--pa-line);border-radius:999px;padding:4px 10px;font-size:.8rem;font-weight:600;color:#374151;background:#fff;cursor:pointer}" +
      ".pa-weekday input{accent-color:#c9a227;margin:0}" +
      ".pa-conflict{background:#fff4d6;color:#8a5c00;border-radius:8px;padding:10px;margin-top:12px;font-size:.85rem}" +
      ".pa-muted{color:var(--pa-muted)}" +
      ".pa-month{background:#fff;border:1px solid var(--pa-line);border-radius:12px;padding:12px}" +
      ".pa-month-head{display:flex;align-items:center;gap:10px;margin-bottom:8px;text-transform:capitalize}" +
      ".pa-month-weekdays{display:grid;grid-template-columns:repeat(7,1fr);font-size:.75rem;color:var(--pa-muted);text-align:center;font-weight:700}" +
      ".pa-month-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}" +
      ".pa-month-day{min-height:86px;border:1px solid var(--pa-line);border-radius:6px;padding:4px;display:flex;flex-direction:column;gap:2px;overflow:hidden}" +
      ".pa-month-day.muted{opacity:.45}.pa-month-number{font-size:.75rem;font-weight:700;color:var(--pa-muted)}" +
      ".pa-month-event{border:0;background:#fbf4dc;color:#7a5d00;border-radius:4px;font-size:.68rem;text-align:left;padding:2px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}" +
      ".pa-month-more{font-size:.68rem;color:var(--pa-muted)}" +
      ".pa-toast{position:fixed;right:20px;bottom:20px;z-index:2000;background:#1f2430;color:#fff;padding:10px 16px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.2)}" +
      ".pa-toast.danger{background:#a11f1f}" +
      "@media(max-width:720px){.pa-form-grid,.pa-dialog-body{grid-template-columns:1fr}.pa-span-2{grid-column:span 1}.pa-card{flex-direction:column;gap:6px}.pa-card-time{flex-direction:row;gap:8px}.pa-detail-list div{grid-template-columns:1fr}}" +
      // Theme layer: the app switches data-theme on <html> (dark by default).
      // Dialogs are appended to <body>, outside .pa-module, so tokens live here.
      ":root{--pa-surface:#fff;--pa-surface-2:#f6f7f9;--pa-text:#202124;--pa-text-muted:#5f6368;--pa-border:#cbd5e1;--pa-hover:#f1f3f4;--pa-accent:#c9a227;--pa-accent-soft:#fdf6e3;--pa-accent-text:#7a5d00;--pa-accent-contrast:#101828;--pa-input:#fff;--pa-danger:#b3261e;--pa-danger-soft:#fce8e6;--pa-focus-ring:rgba(201,162,39,.18)}" +
      "html[data-theme='dark']{--pa-surface:#0f1b2d;--pa-surface-2:#14233a;--pa-text:#e2e8f0;--pa-text-muted:#94a3b8;--pa-border:rgba(255,255,255,.12);--pa-hover:#182a44;--pa-accent:#d4af37;--pa-accent-soft:rgba(212,175,55,.16);--pa-accent-text:#f0d98a;--pa-accent-contrast:#101828;--pa-input:rgba(255,255,255,.04);--pa-danger:#f2857d;--pa-danger-soft:rgba(179,38,30,.22);--pa-focus-ring:rgba(234,179,8,.18)}" +
      ".pa-module{color:var(--pa-text)}" +
      ".pa-title,.pa-card-title,.pa-drawer-title,.pa-modal-head h2,.pa-section-title,.pa-kpi-value{color:var(--pa-text)}" +
      ".pa-subtitle,.pa-day-title,.pa-muted,.pa-note,.pa-card-meta,.pa-kpi-label,.pa-month-more,.pa-month-number{color:var(--pa-text-muted)}" +
      ".pa-tabs{border-bottom-color:var(--pa-border)}" +
      ".pa-tab{color:var(--pa-text-muted)}" +
      ".pa-tab.active{background:var(--pa-accent-soft);color:var(--pa-accent-text)}" +
      ".pa-chip{background:var(--pa-surface);border-color:var(--pa-border);color:var(--pa-text-muted)}" +
      ".pa-chip.active{border-color:var(--pa-accent);background:var(--pa-accent-soft);color:var(--pa-accent-text)}" +
      ".pa-kpi{background:var(--pa-surface);border-color:var(--pa-border)}" +
      ".pa-kpi-icon{background:var(--pa-hover);color:var(--pa-text)}" +
      ".pa-kpi.warn .pa-kpi-icon{background:var(--pa-accent-soft);color:var(--pa-accent-text)}" +
      ".pa-kpi.good .pa-kpi-icon{background:rgba(29,122,61,.15);color:#34a853}" +
      ".pa-kpi.info .pa-kpi-icon{background:rgba(36,86,168,.15);color:#7aa7f0}" +
      ".pa-card{background:var(--pa-surface);border-color:var(--pa-border);border-left-color:var(--pa-accent)}" +
      ".pa-action{background:var(--pa-surface);border-color:var(--pa-border);color:var(--pa-text)}" +
      ".pa-action.primary{background:var(--pa-accent);border-color:var(--pa-accent);color:var(--pa-accent-contrast)}" +
      ".pa-action.danger{color:var(--pa-danger);border-color:var(--pa-danger);background:var(--pa-danger-soft)}" +
      ".pa-action.ghost{background:var(--pa-surface)}" +
      ".pa-empty{border-color:var(--pa-border);color:var(--pa-text-muted)}" +
      ".pa-loading{color:var(--pa-text-muted)}" +
      ".pa-error{background:var(--pa-danger-soft);color:var(--pa-danger)}" +
      ".pa-drawer,.pa-modal{background:var(--pa-surface);color:var(--pa-text)}" +
      ".pa-close{color:var(--pa-text-muted)}" +
      ".pa-detail-list div{border-bottom-color:var(--pa-border)}" +
      ".pa-detail-list dt{color:var(--pa-text-muted)}" +
      ".pa-detail-list dd{color:var(--pa-text)}" +
      ".pa-list,.pa-timeline{color:var(--pa-text)}" +
      ".pa-field{color:var(--pa-text-muted)}" +
      ".pa-field input,.pa-field select,.pa-field textarea{background:var(--pa-input) !important;color:var(--pa-text) !important;border:1px solid var(--pa-border) !important;border-radius:12px !important;padding:9px 12px !important;box-shadow:none;color-scheme:light}" +
      "html[data-theme='dark'] .pa-field input,html[data-theme='dark'] .pa-field select,html[data-theme='dark'] .pa-field textarea{color-scheme:dark}" +
      ".pa-field select option{background:#fff !important;color:#0f172a !important}" +
      "html[data-theme='dark'] .pa-field select option{background:#0b1322 !important;color:#f8fafc !important}" +
      ".pa-field select option:checked{background:var(--pa-accent-soft) !important;color:var(--pa-accent-text) !important}" +
      ".pa-field select optgroup{background:var(--pa-surface) !important;color:var(--pa-text-muted) !important;font-weight:700}" +
      ".pa-field input:focus,.pa-field select:focus,.pa-field textarea:focus{outline:0;border-color:var(--pa-accent) !important;box-shadow:0 0 0 3px var(--pa-focus-ring) !important}" +
      ".pa-field input::placeholder,.pa-field textarea::placeholder{color:var(--pa-text-muted)}" +
      ".pa-field select option{background:var(--pa-input);color:var(--pa-text)}" +
      ".pa-weekday{background:var(--pa-surface);border-color:var(--pa-border);color:var(--pa-text)}" +
      ".pa-modal-actions{background:var(--pa-surface);border-top-color:var(--pa-border);box-shadow:0 -10px 14px var(--pa-surface)}" +
      ".pa-month{background:var(--pa-surface);border-color:var(--pa-border)}" +
      ".pa-month-day{border-color:var(--pa-border)}" +
      ".pa-month-event{background:var(--pa-accent-soft);color:var(--pa-accent-text)}" +
      ".pa-conflict{background:var(--pa-accent-soft);color:var(--pa-accent-text)}" +
      ".pa-flag{background:rgba(91,46,166,.18);color:#b191f2}" +
      ".pa-modal-backdrop,.pa-drawer-backdrop{background:rgba(0,0,0,.5)}" +
      ".pa-member-search{position:relative}" +
      ".pa-member-search input{width:100%}" +
      ".pa-member-results{position:absolute;top:100%;left:0;right:0;z-index:20;margin-top:4px;background:var(--pa-surface);border:1px solid var(--pa-border);border-radius:10px;box-shadow:0 10px 24px rgba(0,0,0,.18);max-height:260px;overflow:auto}" +
      ".pa-member-results-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px 6px 12px;border-bottom:1px solid var(--pa-border);font-size:.72rem;color:var(--pa-text-muted);position:sticky;top:0;background:var(--pa-surface)}" +
      ".pa-member-close{border:0;background:transparent;color:var(--pa-text-muted);cursor:pointer;padding:2px 6px;border-radius:6px;line-height:1}" +
      ".pa-member-close:hover{background:var(--pa-hover);color:var(--pa-text)}" +
      ".pa-member-option{display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;border:0;background:transparent;padding:9px 12px;cursor:pointer;color:var(--pa-text)}" +
      ".pa-member-option:hover{background:var(--pa-hover)}" +
      ".pa-member-name{font-weight:600;font-size:.88rem}" +
      ".pa-member-contact{font-size:.75rem;color:var(--pa-text-muted)}" +
      ".pa-member-empty{padding:10px 12px;font-size:.8rem;color:var(--pa-text-muted)}" +
      ".pa-hint{font-size:.76rem;color:var(--pa-text-muted);min-height:1em}" +
      ".pa-followup-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}" +
      ".pa-followup-card .pa-progress{height:6px;border-radius:999px;background:var(--pa-hover);overflow:hidden;margin-top:8px}" +
      ".pa-progress span{display:block;height:100%;background:var(--pa-accent)}" +
      ".pa-report-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px}" +
      ".pa-report-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px}" +
      ".pa-report-card{background:var(--pa-surface);border:1px solid var(--pa-border);border-radius:12px;padding:12px}" +
      ".pa-report-table{margin:0;color:var(--pa-text)}" +
      ".pa-report-table th{color:var(--pa-text-muted);font-size:.76rem;text-transform:uppercase;letter-spacing:.04em;border-bottom-color:var(--pa-border)}" +
      ".pa-report-table td{border-bottom-color:var(--pa-border);font-size:.86rem}";
    var style = document.createElement("style");
    style.id = "paStyles";
    style.textContent = css;
    document.head.appendChild(style);
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  injectStyles();
  setInterval(tickPastorAgendaCountdowns, 1000);

  window.renderPastorAgenda = renderPastorAgenda;
  window.openPastorAgendaItem = openPastorAgendaItem;
  window.closePastorAgendaDrawer = closePastorAgendaDrawer;
  window.openPastorAgendaForm = openPastorAgendaForm;
  window.closePastorAgendaForm = closePastorAgendaForm;
  window.submitPastorAgendaForm = submitPastorAgendaForm;
  window.pastorAgendaApprove = pastorAgendaApprove;
  window.pastorAgendaPropose = pastorAgendaPropose;
  window.pastorAgendaReject = pastorAgendaReject;
  window.pastorAgendaAcceptProposal = pastorAgendaAcceptProposal;
  window.pastorAgendaMove = pastorAgendaMove;
  window.pastorAgendaCancel = pastorAgendaCancel;
  window.pastorAgendaComplete = pastorAgendaComplete;
  window.setPastorAgendaRange = setPastorAgendaRange;
  window.setPastorAgendaMode = setPastorAgendaMode;
  window.shiftPastorAgendaMonth = shiftPastorAgendaMonth;
  window.pastorAgendaOriginChanged = pastorAgendaOriginChanged;
  window.pastorAgendaSearchMember = pastorAgendaSearchMember;
  window.pastorAgendaSelectMember = pastorAgendaSelectMember;
  window.pastorAgendaDismissMemberResults = dismissMemberResults;
  window.pastorAgendaTodayWidget = pastorAgendaTodayWidget;
  window.pastorAgendaChurchChanged = pastorAgendaChurchChanged;
  window.pastorAgendaGroupChanged = pastorAgendaGroupChanged;
  window.setPastorAgendaFollowUpFilter = setFollowUpFilter;
  window.openPastorAgendaFollowUp = openPastorAgendaFollowUp;
  window.closePastorAgendaFollowUp = closePastorAgendaFollowUp;
  window.pastorAgendaFollowUpEntry = pastorAgendaFollowUpEntry;
  window.pastorAgendaResolveFollowUp = pastorAgendaResolveFollowUp;
  window.pastorAgendaEscalateFollowUp = pastorAgendaEscalateFollowUp;
  window.pastorAgendaCloseFollowUp = pastorAgendaCloseFollowUp;
  window.pastorAgendaReopenFollowUp = pastorAgendaReopenFollowUp;
  window.setAgendaReportFilter = setAgendaReportFilter;
  window.exportAgendaReport = exportAgendaReport;

  window.CEPastorAgendaUI = {
    render: renderPastorAgenda,
    getState: function () {
      return state;
    },
  };
})();
