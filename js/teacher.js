/* =========================================================
   Teacher dashboard: greeting, the current account (hours and
   balance), today's halaqas, postponement requests, all councils.
   Everything comes from the API (see teacher-common.js).
   ========================================================= */
window.Manasa = window.Manasa || {};
window.Manasa.Pages = window.Manasa.Pages || {};

(function (M) {
  'use strict';

  M.Pages.teacherHome = function () {
    var F = M.fmt, T = M.T, S = T.state, esc = M.esc;
    var root = document.querySelector('[data-root]');
    T.shell('teacher.html');
    root.innerHTML = M.ui.loading();

    return T.load().then(function () {
      T.shell('teacher.html');
      /* the last two weeks and everything ahead: today's halaqas and the reports waiting for approval */
      var from = new Date(Date.now() - 14 * 864e5).toISOString();
      return Promise.all(S.councils.map(function (c) { return T.halaqas(c.id, from); })).then(function (lists) {
        var all = [];
        S.councils.forEach(function (c, i) { lists[i].forEach(function (h) { all.push({ c: c, h: h }); }); });
        draw(all);
      });
    });

    function draw(all) {
      var me = S.me, E = S.earnings, now = new Date(), todayKey = now.toDateString();

      var todays = all.filter(function (x) { return new Date(x.h.scheduled_at).toDateString() === todayKey && x.h.status !== 'cancelled' && x.h.status !== 'postponed'; })
        .sort(function (a, b) { return new Date(a.h.scheduled_at) - new Date(b.h.scheduled_at); });
      var nextIdx = todays.findIndex(function (t) { return new Date(t.h.scheduled_at) > now; });
      var pending = all.filter(function (x) { return x.h.reported && !x.h.approved; }).length;
      var nextOf = function (c) {
        var l = all.filter(function (x) { return x.c.id === c.id && x.h.status === 'scheduled' && new Date(x.h.scheduled_at) > now; })
          .sort(function (a, b) { return new Date(a.h.scheduled_at) - new Date(b.h.scheduled_at); })[0];
        return l ? l.h.scheduled_at : null;
      };
      var cur = M.currency(E && E.currency);

      function slot(t, i) {
        var at = new Date(t.h.scheduled_at), past = at < now, mins = Math.round((at - now) / 6e4), done = t.h.reported;
        var right = t.h.can_report
          ? (done ? '<span class="badge badge--ok"><svg><use href="#i-check"/></svg>اتسجّلت</span>'
                  : '<button type="button" class="btn btn--accent" data-record="' + t.h.id + '" style="min-height:42px;border-radius:14px;padding:0 16px;font-size:14px"><svg><use href="#i-edit"/></svg>سجّل الحلقة</button>')
          : past ? (done ? '<span class="badge badge--ok"><svg><use href="#i-check"/></svg>اتسجّلت</span>' : '') + '<span class="badge badge--warn">' + T.whyShort(t.h) + '</span>'
          : '<span class="badge badge--accent"><svg><use href="#i-clock"/></svg>' + (mins < 60 ? 'بعد ' + F.ar(mins) + ' دقيقة' : 'بعد ' + F.ar(Math.round(mins / 60)) + ' ساعة') + '</span>';
        return '<div class="slot' + (i === nextIdx ? ' is-next' : '') + (past && done ? ' is-past' : '') + '" data-slot="' + t.h.id + '">' +
          '<time>' + F.time(at) + '<small>' + F.ar(t.h.duration_minutes) + ' دقيقة</small></time>' +
          '<a class="who" href="council.html?id=' + t.c.id + '"><b>' + esc(t.c.name) + '</b><small>' + (T.isGroup(t.c) ? F.ar(t.c.students_count) + ' طلاب · مجلس جماعي' : esc((t.c.students[0] || {}).name || '') + ' · فردية') + '</small></a>' +
          right + '</div>';
      }

      function councilCard(c, idx) {
        var b = c.current_batch, left = b ? b.remaining : null, warn = b && left <= 2;
        var reqs = S.requests.filter(function (r) { return r.council_id === c.id; }).length;
        var pend = all.filter(function (x) { return x.c.id === c.id && x.h.reported && !x.h.approved; }).length;
        var nx = nextOf(c);
        var days = (c.weekly_slots || []).length;
        return '<article class="council-card" data-c="' + ((idx % 6) + 1) + '" data-council="' + c.id + '">' +
          '<a class="stretch" href="council.html?id=' + c.id + '" aria-label="' + esc(c.name) + '"></a>' +
          '<div class="cc-head"><div><h3>' + esc(c.name) + '</h3><div class="badges">' +
            '<span class="badge badge--deep">' + (T.isGroup(c) ? 'مجلس جماعي' : 'حلقة فردية') + '</span>' + (c.status !== 'active' ? '<span class="badge badge--warn">' + (c.status === 'paused' ? 'موقوف مؤقتًا' : 'منتهي') + '</span>' : '') + '</div></div>' +
            (b ? M.ring(b.done / b.sessions_count, F.ar(left), 'متبقية', warn ? 'ring--warn' : '') : '') + '</div>' +
          '<div class="cc-next"><svg><use href="#i-calendar"/></svg><span>القادمة: <b>' + (nx ? F.when(nx) : 'لسه مفيش موعد') + '</b></span></div>' +
          '<div class="cc-foot"><div class="av-stack">' + c.students.slice(0, 5).map(function (s, i) { return T.avatar(s.name, i); }).join('') + '</div>' +
            '<span>' + F.ar(days) + ' مرات أسبوعيًا</span></div>' +
          ((warn || reqs || pend) ? '<div class="alerts">' +
            (warn ? '<span class="badge badge--warn"><svg><use href="#i-alert"/></svg>' + (left === 0 ? 'الدفعة خلصت' : left === 1 ? 'حلقة واحدة باقية في الدفعة' : 'حلقتان باقيتان في الدفعة') + '</span>' : '') +
            (reqs ? '<span class="badge badge--accent"><svg><use href="#i-calendar"/></svg>' + F.ar(reqs) + ' طلب تأجيل</span>' : '') +
            (pend ? '<span class="badge"><svg><use href="#i-clock"/></svg>' + F.ar(pend) + ' بانتظار الاعتماد</span>' : '') + '</div>' : '') +
        '</article>';
      }

      var hour = now.getHours(), students = S.councils.reduce(function (n, c) { return n + c.students_count; }, 0);
      var due = E ? E.due_settlements.reduce(function (n, s) { return n + s.amount; }, 0) : 0;
      var lastPaid = E && E.recent_paid_settlements[0];
      root.innerHTML =
        '<header class="page-head" data-in><div><p>' + F.date(now) + '</p>' +
          '<h1>' + (hour < 12 ? 'صباح الخير' : 'مساء الخير') + '، أ. ' + esc(T.first(me.name)) + '</h1></div></header>' +

        '<section class="stat-grid" aria-label="الحساب الحالي">' +
          '<div class="stat" data-in><span class="ic"><svg><use href="#i-clock"/></svg></span><small>ساعات الحساب الحالي</small><b data-count="' + (E ? E.current_hours : 0) + '" data-dec="1">٠<em>ساعة</em></b><span class="foot">' + (E ? 'بالساعة المجدولة' : 'مش قادرين نحمّل الحساب') + '</span></div>' +
          '<div class="stat stat--deep" data-in><span class="ic"><svg><use href="#i-wallet"/></svg></span><small>رصيد الحساب الحالي</small><b data-count="' + Math.round(E ? E.current_balance : 0) + '" data-money="1">٠<em>' + cur + '</em></b>' +
            '<span class="foot">' + (due ? 'مستحق للدفع ' + F.money(due) + ' ' + cur : 'مفيش مستحقات معلّقة') + (lastPaid ? ' · آخر دفعة ' + F.money(lastPaid.amount) + ' ' + cur : '') + '</span></div>' +
          '<div class="stat" data-in><span class="ic"><svg><use href="#i-calendar"/></svg></span><small>حلقات اليوم</small><b data-count="' + todays.length + '">٠</b><span class="foot">' + (nextIdx > -1 ? 'القادمة ' + F.time(todays[nextIdx].h.scheduled_at) : 'خلصت حلقات اليوم') + '</span></div>' +
          '<div class="stat" data-in><span class="ic"><svg><use href="#i-file"/></svg></span><small>تقارير بانتظار الاعتماد</small><b data-count="' + pending + '">٠</b><span class="foot">بتتعتمد تلقائيًا بعد ٤٨ ساعة</span></div>' +
        '</section>' +

        '<div class="two-col">' +
          '<section class="panel" data-in aria-labelledby="today-h"><div class="section-label"><h2 id="today-h">حلقات اليوم</h2><small>' + F.date(now) + '</small></div>' +
            '<div class="today" data-today>' + (todays.length ? todays.map(slot).join('') : M.ui.empty('مفيش حلقات النهارده.')) + '</div></section>' +
          '<section class="panel" id="requests" data-in aria-labelledby="req-h"><div class="section-label"><h2 id="req-h">طلبات التأجيل</h2><small>ردّ قبل موعد الحلقة</small></div>' +
            '<div data-requests style="margin-top:14px">' + T.requestsHTML() + '</div></section>' +
        '</div>' +

        '<section id="councils" aria-labelledby="cc-h" style="display:flex;flex-direction:column;gap:16px;scroll-margin-top:90px">' +
          '<div class="section-label"><h2 id="cc-h">مجالسي</h2><small>' + F.ar(S.councils.length) + ' مجالس · ' + F.ar(students) + ' طالبًا</small></div>' +
          (S.councils.length ? '<div class="council-grid" data-in-scroll>' + S.councils.map(councilCard).join('') + '</div>' : M.ui.empty('لسه مفيش مجالس متسجّلة عليك.')) +
        '</section>';

      T.bindRequests(root.querySelector('[data-requests]'), function () {
        root.querySelectorAll('.council-card').forEach(function (card) {
          var c = T.council(+card.dataset.council), i = S.councils.indexOf(c);
          card.outerHTML = councilCard(c, i);
        });
        M.fillRings(root);
      });
      root.querySelector('[data-today]').addEventListener('click', function (e) {
        var b = e.target.closest('[data-record]'); if (!b) return;
        T.recordSheet(+b.dataset.record, function (h) {
          var t = todays.filter(function (x) { return x.h.id === h.id; })[0];
          if (t) { t.h = h; var el = root.querySelector('[data-slot="' + h.id + '"]'); var tmp = document.createElement('div'); tmp.innerHTML = slot(t, todays.indexOf(t)); el.replaceWith(tmp.firstChild); }
        });
      });
      /* tab bar: jump to a section smoothly */
      if (location.hash && location.hash !== '#alerts') setTimeout(function () { var el = document.querySelector(location.hash); el && el.scrollIntoView({ behavior: 'smooth' }); }, 500);
    }
  };
})(window.Manasa);
