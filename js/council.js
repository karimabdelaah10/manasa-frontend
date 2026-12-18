/* =========================================================
   Council details (teacher): schedule + batch, then three tabs:
   students & progress — halaqa history — postponement requests.
   "سجّل الحلقة" opens the report sheet (attendance, what was recited).
   Data: /teacher/councils, /teacher/councils/{id}/halaqas.
   ========================================================= */
window.Manasa = window.Manasa || {};
window.Manasa.Pages = window.Manasa.Pages || {};

(function (M) {
  'use strict';

  var DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  M.Pages.council = function () {
    var F = M.fmt, T = M.T, S = T.state, esc = M.esc;
    var root = document.querySelector('[data-root]');
    T.shell('teacher.html#councils');
    root.innerHTML = M.ui.loading();
    var wanted = +new URLSearchParams(location.search).get('id');

    return T.load().then(function () {
      T.shell('teacher.html#councils');
      var c = T.council(wanted) || (wanted ? null : S.councils[0]);
      if (!c) { root.innerHTML = M.ui.error('المجلس ده مش موجود أو مش بتاعك.'); root.querySelector('[data-retry]').outerHTML = '<a class="btn btn--soft" href="teacher.html#councils" style="margin-top:12px">مجالسي</a>'; return; }
      return T.halaqas(c.id).then(function (hs) { draw(c, hs); });
    });

    function draw(c, halaqas) {
      document.title = c.name + ' — ' + document.title.split(' — ').pop();
      var now = new Date(), b = c.current_batch, left = b ? b.remaining : null;
      var isPast = function (h) { return new Date(h.scheduled_at) <= now; };
      var upcoming = halaqas.filter(function (h) { return h.status === 'scheduled' && !isPast(h); });
      var next = upcoming[0];
      var history = halaqas.filter(function (h) { return isPast(h) || h.status !== 'scheduled'; }).sort(function (a, b2) { return new Date(b2.scheduled_at) - new Date(a.scheduled_at); });
      /* the halaqa to record: the latest one that has passed and has no report */
      var due = history.filter(function (h) { return h.can_report && h.status === 'scheduled' && !h.reported; })[0];

      var sched = (c.weekly_slots || []).slice().sort(function (a, b2) { return a.day - b2.day || a.time.localeCompare(b2.time); })
        .map(function (s) { return DAYS[s.day] + ' ' + F.slotTime(s.time) + ' — ' + F.ar(s.duration) + ' دقيقة'; });

      /* per student: attendance rate and where he stopped, from the reported halaqas */
      function facts(sid) {
        var seen = 0, present = 0, stop = null, note = null;
        history.forEach(function (h) {
          if (h.status !== 'held') return;
          var a = (h.attendances || []).filter(function (x) { return x.student_id === sid; })[0]; if (!a) return;
          seen++; if (a.status === 'present') present++;
          if (!stop && a.status === 'present' && a.new) stop = a.new.to;
          if (!note && a.note) note = { text: a.note, at: h.scheduled_at };
        });
        return { rate: seen ? Math.round(present / seen * 100) : null, stop: stop, note: note };
      }
      function studentCard(s, i) {
        var f = facts(s.id);
        return '<article class="stu">' +
          '<div class="stu-head">' + T.avatar(s.name, i) + '<div><b>' + esc(s.name) + '</b><small>' + (f.stop ? 'آخر وقفة: ' + T.SURAHS[f.stop.surah - 1] + ' آية ' + F.ar(f.stop.ayah) : 'لسه مفيش تقرير') + '</small></div>' +
            (f.rate !== null ? M.ring(f.rate / 100, F.ar(f.rate) + '٪', 'حضور', f.rate < 85 ? 'ring--warn' : '') : '') + '</div>' +
          (f.note ? '<p class="stu-note"><svg><use href="#i-quote"/></svg><span><small class="muted">' + F.date(f.note.at) + '</small><br>' + esc(f.note.text) + '</span></p>' : '') +
        '</article>';
      }

      function historyHTML() {
        return '<div class="panel" style="display:flex;flex-direction:column;gap:14px">' +
          (b ? '<div class="section-label"><h2 style="font-size:1.2rem">الدفعة الحالية</h2><small>' + F.ar(b.done) + ' من ' + F.ar(b.sessions_count) + ' حلقة</small></div>' +
            '<div class="bar"><i data-bar style="width:' + (b.done / b.sessions_count * 100) + '%"></i></div>' +
            (left <= 2 ? '<p class="notice"><svg><use href="#i-alert"/></svg><span>' + (left === 0 ? 'الدفعة خلصت' : left === 1 ? 'باقية حلقة واحدة' : 'باقيتان حلقتان') + ' في الدفعة، وفات تنبيه للإدارة تقرّر الدفعة الجديدة مع ولي الأمر.</span></p>' : '<p class="form-hint">بيوصل للإدارة تنبيه لما تفضل حلقتان في الدفعة.</p>')
            : '<div class="section-label"><h2 style="font-size:1.2rem">الدفعة الحالية</h2></div><p class="form-hint">مفيش دفعة مؤكدة لسه.</p>') +
        '</div>' +
        '<div class="panel"><div class="hist" data-hist>' + (history.length ? history.map(T.historyRow).join('') : M.ui.empty('لسه مفيش حلقات.')) + '</div></div>';
      }

      var reqCount = S.requests.filter(function (r) { return r.council_id === c.id; }).length;
      root.innerHTML =
        '<a class="crumb" href="teacher.html#councils" data-in><svg><use href="#i-arrow"/></svg>مجالسي</a>' +
        '<section class="c-hero" data-in>' +
          '<div><h1>' + esc(c.name) + '</h1>' +
            '<div class="badges"><span class="badge">' + (T.isGroup(c) ? 'مجلس جماعي' : 'حلقة فردية') + '</span>' + (c.status !== 'active' ? '<span class="badge">' + (c.status === 'paused' ? 'موقوف مؤقتًا' : 'منتهي') + '</span>' : '') +
            '<span class="badge">' + F.ar(c.students_count) + (c.students_count === 1 ? ' طالب' : ' طلاب') + '</span></div>' +
            '<div class="sched">' + sched.map(function (t) { return '<span><svg><use href="#i-clock"/></svg>' + t + '</span>'; }).join('') + '</div></div>' +
          (b ? M.ring(b.done / b.sessions_count, F.ar(left), 'متبقية', left <= 2 ? 'ring--warn ring--lg' : 'ring--lg') : '') +
          '<div class="c-hero-actions">' +
            (due ? '<button type="button" class="btn btn--accent btn--lg" data-record="' + due.id + '"><svg><use href="#i-edit"/></svg>سجّل حلقة ' + F.when(due.scheduled_at) + '</button>' : '') +
            '<span class="btn btn--ghost-deep btn--lg" style="pointer-events:none"><svg><use href="#i-calendar"/></svg>' + (next ? 'القادمة ' + F.when(next.scheduled_at) : 'مفيش حلقة جاية متحدّدة') + '</span>' +
          '</div>' +
        '</section>' +
        '<div data-in><div class="tabs" role="tablist" style="--n:3" data-tabs-ui><span class="tabs-pill" aria-hidden="true"></span>' +
          '<button type="button" role="tab" aria-selected="true" data-tab="0">الطلاب</button>' +
          '<button type="button" role="tab" aria-selected="false" data-tab="1"><span class="t-long">سجل الحلقات</span><span class="t-short">السجل</span></button>' +
          '<button type="button" role="tab" aria-selected="false" data-tab="2"><span class="t-long">طلبات التأجيل</span><span class="t-short">التأجيل</span>' + (reqCount ? '<span class="count">' + F.ar(reqCount) + '</span>' : '') + '</button>' +
        '</div></div>' +
        '<section class="tab-panel" data-panel="0"><div class="stu-list">' + c.students.map(studentCard).join('') + '</div></section>' +
        '<section class="tab-panel" data-panel="1" hidden style="display:flex;flex-direction:column;gap:16px">' + historyHTML() + '</section>' +
        '<section class="tab-panel panel" data-panel="2" hidden><div data-requests>' + T.requestsHTML(c.id) + '</div></section>';

      /* tabs */
      var tabsUi = root.querySelector('[data-tabs-ui]'), cur = 0;
      function show(i) {
        if (i === cur) return;
        tabsUi.querySelectorAll('[data-tab]').forEach(function (bt) { bt.setAttribute('aria-selected', String(+bt.dataset.tab === i)); });
        tabsUi.style.setProperty('--i', i);
        var from = root.querySelector('[data-panel="' + cur + '"]'), to = root.querySelector('[data-panel="' + i + '"]');
        var dir = i > cur ? -1 : 1; cur = i;
        from.hidden = true; to.hidden = false;
        M.fillRings(to);
        if (!M.reduce()) gsap.fromTo(to.children.length > 1 ? to.children : (to.firstElementChild && to.firstElementChild.children.length ? to.firstElementChild.children : to), { x: 40 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: 'power3.out', stagger: .04, clearProps: 'transform,opacity' });
        M.haptic();
      }
      tabsUi.addEventListener('click', function (e) { var bt = e.target.closest('[data-tab]'); if (bt) show(+bt.dataset.tab); });
      /* swipe between tabs on phones */
      var x0 = null, y0 = null;
      root.addEventListener('touchstart', function (e) { if (!e.target.closest('.tab-panel')) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      root.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) show(Math.max(0, Math.min(2, cur + (dx > 0 ? 1 : -1))));   /* RTL: swipe right → next */
      });
      if (location.hash === '#requests') show(2);

      T.bindRequests(root.querySelector('[data-requests]'), function () {
        var n = S.requests.filter(function (r) { return r.council_id === c.id; }).length;
        var badge = tabsUi.querySelector('.count'); if (badge) { n ? (badge.textContent = F.ar(n)) : badge.remove(); }
      });

      /* a history row opens its report (editable until approved, read-only after) */
      function rowsReady() { root.querySelectorAll('.hist-row').forEach(function (r) { r.style.cursor = 'pointer'; r.tabIndex = 0; r.setAttribute('role', 'button'); }); }
      rowsReady();
      function saved(h) {
        halaqas = halaqas.map(function (x) { return x.id === h.id ? h : x; });
        history = halaqas.filter(function (x) { return isPast(x) || x.status !== 'scheduled'; }).sort(function (a, b2) { return new Date(b2.scheduled_at) - new Date(a.scheduled_at); });
        root.querySelector('[data-hist]').innerHTML = history.map(T.historyRow).join(''); rowsReady();
        var btn = root.querySelector('[data-record]');
        if (btn && +btn.dataset.record === h.id) btn.outerHTML = '<span class="btn btn--accent btn--lg" style="pointer-events:none"><svg><use href="#i-check"/></svg>اتسجّلت الحلقة</span>';
        show(1);
        if (!M.reduce()) gsap.from(root.querySelector('.hist-row'), { backgroundColor: 'rgba(201,162,74,.25)', duration: 1.6, ease: 'power2.out' });
      }
      function open(id) { T.recordSheet(id, saved); }
      root.addEventListener('click', function (e) {
        var rec = e.target.closest('[data-record]'); if (rec) return open(+rec.dataset.record);
        var row = e.target.closest('.hist-row'); if (row) open(+row.dataset.halaqa);
      });
      root.addEventListener('keydown', function (e) {
        var row = e.target.closest && e.target.closest('.hist-row');
        if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(+row.dataset.halaqa); }
      });
    }
  };
})(window.Manasa);
