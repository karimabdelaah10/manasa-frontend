/* =========================================================
   Profiles.
   Teacher: who they are (from /auth/me), the current account and the
            last paid settlements (from /teacher/earnings).
   Student: (a guardian switches between the children) next halaqa +
            postponement request and its status, upcoming halaqas, batch,
            attendance and the teacher's notes (from the report).
   ========================================================= */
window.Manasa = window.Manasa || {};
window.Manasa.Pages = window.Manasa.Pages || {};

(function (M) {
  'use strict';

  var DAYS = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  var SLOTS = [['m', 'صباحًا'], ['n', 'ظهرًا'], ['a', 'عصرًا'], ['e', 'مساءً'], ['l', 'ليلًا']];

  var TEACHES = { kids: 'الأطفال', adults: 'الكبار' };
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  /* The API counts days like JS Date: Sunday = 0 … Saturday = 6. DAYS above starts with Saturday,
     so row i of DAYS is the API's day (i + 6) % 7. The data itself is never reordered. */
  function apiDay(i) { return (i + 6) % 7; }
  function slotsOf(av, day) { var v = av && av[day]; return Array.isArray(v) ? v : []; }
  function slotCount(av) { var n = 0; for (var d = 0; d < 7; d++) n += slotsOf(av, d).length; return n; }
  function has(v) { return v !== null && v !== undefined && v !== ''; }
  function years(F, n) { return n === 1 ? 'سنة خبرة' : n === 2 ? 'سنتان خبرة' : F.ar(n) + (n >= 3 && n <= 10 ? ' سنوات خبرة' : ' سنة خبرة'); }

  /* ---------------- teacher ---------------- */
  M.Pages.teacherProfile = function () {
    var F = M.fmt, T = M.T, S = T.state, esc = M.esc;
    var root = document.querySelector('[data-root]');
    T.shell('teacher-profile.html');
    root.innerHTML = M.ui.loading();

    return T.load().then(function () {
      T.shell('teacher-profile.html');
      var me = S.me, E = S.earnings, t = me.teacher || {}, cur = M.currency(E && E.currency);
      var students = S.councils.reduce(function (n, c) { return n + c.students_count; }, 0);
      var paid = E ? E.recent_paid_settlements.slice(0, 3) : [];
      var maxH = Math.max.apply(null, paid.map(function (p) { return p.hours; }).concat([1]));
      var MO = MONTHS;

      var av = has(t.availability) ? t.availability : null, total = av ? slotCount(av) : 0;
      var joined = null;
      if (has(me.joined_at)) { var jd = new Date(me.joined_at); if (!isNaN(jd)) joined = MO[jd.getMonth()] + ' ' + F.ar(jd.getFullYear()); }
      var riw = Array.isArray(t.riwayat) && t.riwayat.length ? t.riwayat : null;
      var teaches = Array.isArray(t.teaches) && t.teaches.length ? t.teaches.map(function (k) { return TEACHES[k] || k; }) : null;
      var badges = [];
      if (has(t.memorized_juz)) badges.push('حافظ ' + F.ar(t.memorized_juz) + ' جزءًا');
      if (t.has_ijazah === true) badges.push('إجازة');
      if (riw) badges.push('الرواية: ' + riw.join(' و'));
      if (has(t.years_experience)) badges.push(years(F, +t.years_experience));
      if (teaches) badges.push('يدرّس ' + teaches.join(' و'));
      var admin = t.responsible_admin && has(t.responsible_admin.name) ? t.responsible_admin.name : null;
      var kv = '<dt>رقم المعلّم</dt><dd>' + F.ar(me.id) + '</dd><dt>الهاتف</dt><dd dir="ltr" style="text-align:end">' + esc(me.phone) + '</dd>' +
        (has(me.email) ? '<dt>الإيميل</dt><dd dir="ltr" style="text-align:end">' + esc(me.email) + '</dd>' : '') +
        (me.country && has(me.country.name) ? '<dt>الدولة</dt><dd>' + esc(me.country.name) + '</dd>' : '') +
        (joined ? '<dt>تاريخ الانضمام</dt><dd>' + joined + '</dd>' : '');

      var avail = !total ? '' : '<div class="avail avail-view"><table><thead><tr><th></th>' + SLOTS.map(function (s) { return '<th scope="col">' + s[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
        DAYS.map(function (d, i) {
          return '<tr><th scope="row">' + d + '</th>' + SLOTS.map(function (s) {
            var on = slotsOf(av, apiDay(i)).indexOf(s[0]) !== -1;
            return '<td><label><input type="checkbox" disabled' + (on ? ' checked' : '') + ' aria-label="' + d + ' ' + s[1] + (on ? ' متاح' : '') + '"><span></span></label></td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';

      root.innerHTML =
        '<section class="p-hero" data-in>' +
          '<span class="av av--xl" data-c="1">' + esc(me.name.charAt(0)) + '</span>' +
          '<div class="who"><small style="color:var(--c-on-deep-muted)">' + (me.gender === 'female' ? 'معلّمة' : 'معلّم') + (joined ? ' · منذ ' + joined : '') + '</small><h1>أ. ' + esc(me.name) + '</h1>' +
            (badges.length ? '<div class="meta">' + badges.map(function (b) { return '<span class="badge">' + esc(b) + '</span>'; }).join('') + '</div>' : '') + '</div>' +
        '</section>' +
        '<section class="stat-grid">' +
          '<div class="stat" data-in><span class="ic"><svg><use href="#i-people"/></svg></span><small>الطلاب</small><b data-count="' + students + '">٠</b><span class="foot">في ' + F.ar(S.councils.length) + ' مجالس</span></div>' +
          '<div class="stat" data-in><span class="ic"><svg><use href="#i-clock"/></svg></span><small>ساعات الحساب الحالي</small><b data-count="' + (E ? E.current_hours : 0) + '" data-dec="1">٠<em>ساعة</em></b><span class="foot">بالساعة المجدولة</span></div>' +
          '<div class="stat stat--deep" data-in><span class="ic"><svg><use href="#i-wallet"/></svg></span><small>رصيد الحساب الحالي</small><b data-count="' + Math.round(E ? E.current_balance : 0) + '" data-money="1">٠<em>' + cur + '</em></b><span class="foot">الدفع بيتم مع الإدارة خارج المنصة</span></div>' +
          (admin ? '<div class="stat" data-in><span class="ic"><svg><use href="#i-award"/></svg></span><small>المشرف</small><b style="font-size:1.25rem">' + esc(admin) + '</b><span class="foot">يراجع تقارير الحلقات</span></div>' : '') +
        '</section>' +
        '<div class="two-col">' +
          '<div class="col">' +
            (has(t.bio) ? '<section class="panel" data-in><div class="section-label"><h2>نبذة</h2></div><p style="margin-top:10px;line-height:1.9">' + esc(t.bio) + '</p></section>' : '') +
            (total ? '<section class="panel" data-in><div class="section-label"><h2>المواعيد المتاحة</h2><small>' + F.ar(total) + ' فترات أسبوعيًا</small></div><div style="margin-top:12px">' + avail + '</div>' +
              '<p class="form-hint" style="margin-top:8px">لتغيير مواعيدك كلّم المشرف، عشان ماتتعارضش مع مجالسك الحالية.</p></section>' : '') +
          '</div>' +
          '<div class="col">' +
            '<section class="panel" data-in><div class="section-label"><h2>آخر الدفعات</h2><small>المدفوعة</small></div>' +
              '<div style="display:flex;flex-direction:column;gap:14px;margin-top:14px">' + (paid.length ? paid.map(function (p) {
                var d = new Date(p.paid_at);
                return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px"><span>' + MO[d.getMonth()] + ' ' + F.ar(d.getFullYear()) + '</span><b>' + F.num(p.hours, 1) + ' ساعة · ' + F.money(p.amount) + ' ' + M.currency(p.currency) + '</b></div>' +
                  '<div class="bar"><i data-grow style="width:' + (p.hours / maxH * 100) + '%"></i></div></div>';
              }).join('') : M.ui.empty('لسه مفيش دفعات مدفوعة.')) + '</div></section>' +
            '<section class="panel" data-in><div class="section-label"><h2>بيانات الحساب</h2></div>' +
              '<dl class="kv" style="margin-top:14px">' + kv + '</dl>' +
              '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><button type="button" class="btn btn--soft" data-edit><svg><use href="#i-edit"/></svg>تعديل البيانات</button>' +
              '<button type="button" class="btn btn--ghost" data-logout><svg><use href="#i-logout"/></svg>تسجيل الخروج</button></div></section>' +
          '</div>' +
        '</div>';

      root.querySelector('[data-edit]').addEventListener('click', function () { M.toast('تعديل البيانات بيتم عن طريق الإدارة دلوقتي.', 'i-info'); });
      if (!M.reduce()) gsap.from(root.querySelectorAll('[data-grow]'), { scaleX: 0, transformOrigin: 'right center', duration: 1.1, ease: 'power3.out', stagger: .12, delay: .4 });
    });
  };

  /* ---------------- student ---------------- */
  M.Pages.studentProfile = function () {
    var F = M.fmt, Api = M.Api, esc = M.esc, A = M.Alerts;
    var root = document.querySelector('[data-root]');
    var wanted = +new URLSearchParams(location.search).get('id');
    var cached = Api.me();

    function shell(me, sid, kids) {
      var guardian = (me.roles || []).indexOf('guardian') !== -1, s = (kids || []).filter(function (k) { return k.id === sid; })[0];
      var q = sid ? '?id=' + sid : '';
      M.App.shell({
        role: 'student',
        name: guardian ? me.name : (s ? s.name : me.name), initial: String(guardian ? me.name : (s ? s.name : me.name)).charAt(0), color: 2,
        sub: guardian ? 'وليّ أمر' + (kids && kids.length ? ' · ' + F.ar(kids.length) + ' أبناء' : '') : 'طالب' + (me.student_number ? ' · رقم ' + F.ar(me.student_number) : ''),
        current: 'student.html' + q, bell: '#alerts',
        nav: [['student.html' + q, 'i-user', 'صفحتي'], ['student.html' + q + '#next', 'i-calendar', 'الحلقة القادمة'], ['student.html' + q + '#notes', 'i-quote', 'ملاحظات المعلّم'], ['#alerts', 'i-bell', 'التنبيهات', A.unread], ['index.html', 'i-home', 'الموقع']],
        tabs: [['student.html' + q, 'i-user', 'صفحتي'], ['#next', 'i-calendar', 'القادمة'], ['#notes', 'i-quote', 'الملاحظات'], ['index.html', 'i-home', 'الموقع']]
      });
      A.bind(); A.paint();
    }
    if (cached) shell(cached, wanted, cached.children);
    root.innerHTML = M.ui.loading();

    return Promise.all([Api.loadMe(), A.load()]).then(function (r) {
      var me = r[0];
      if (Api.isTeacher(me)) { location.replace('teacher.html'); return new Promise(function () {}); }
      var roles = me.roles || [], kids = [];
      if (roles.indexOf('student') !== -1) kids.push(me);
      (me.children || []).forEach(function (k) { kids.push(k); });
      if (!kids.length) { shell(me, 0, kids); root.innerHTML = M.ui.empty('لسه مفيش طلاب مسجّلين على الحساب ده.'); return; }
      var s = kids.filter(function (k) { return k.id === wanted; })[0] || kids[0];
      shell(me, s.id, kids);
      return load(me, kids, s);
    });

    function load(me, kids, s) {
      var q = '?student_id=' + s.id;
      return Promise.all([
        Api.get('/student/councils'),
        Api.get('/student/halaqas' + q + '&upcoming=1'),
        Api.get('/student/reports' + q),
        Api.all('/student/postponement-requests', 2)
      ]).then(function (r) {
        var councils = (r[0].data || []).filter(function (c) { return (c.my_students || []).some(function (m) { return m.id === s.id; }); });
        draw(me, kids, s, councils, r[1].data || [], r[2].data || [], (r[3] || []).filter(function (x) { return x.student.id === s.id; }));
      });
    }

    function draw(me, kids, s, councils, upcoming, reports, requests) {
      var now = new Date(), guardian = (me.roles || []).indexOf('guardian') !== -1;
      document.title = s.name + ' — ' + document.title.split(' — ').pop();
      var next = upcoming.filter(function (h) { return h.status === 'scheduled' && new Date(h.scheduled_at) > now; })[0];
      var council = (next && councils.filter(function (c) { return c.id === next.council_id; })[0]) || councils[0];
      var b = council && council.current_batch, left = b ? b.remaining : null;
      var teacher = council ? council.teacher.name : '';

      /* attendance and "memorizing now" from the reports of this student */
      var seen = 0, present = 0, stop = null;
      reports.forEach(function (h) {
        if (h.status !== 'held') return;
        var a = (h.attendances || []).filter(function (x) { return x.student_id === s.id; })[0]; if (!a) return;
        seen++; if (a.status === 'present') present++;
        if (!stop && a.status === 'present' && a.new) stop = a.new.to;
      });
      var rate = seen ? Math.round(present / seen * 100) : null;
      var SUR = M.SURAHS;

      /* notes: one line per reported halaqa */
      var notes = reports.map(function (h) {
        var a = (h.attendances || []).filter(function (x) { return x.student_id === s.id; })[0];
        if (h.status === 'not_held') {
          return h.not_held_reason === 'student'
            ? { at: h.scheduled_at, kind: 'warn', tag: 'الحلقة ماتعملتش', text: 'بتتحسب من الدفعة.' }
            : { at: h.scheduled_at, kind: 'bad', tag: (h.not_held_reason === 'academy' ? 'مشكلة من الأكاديمية' : 'غاب المعلّم') + ' · بتتعوّض', text: 'ماتحسبتش من الدفعة، وهتتحدد حلقة بديلة.' };
        }
        if (!a) return null;
        if (a.status === 'present') return { at: h.scheduled_at, kind: 'ok', tag: 'حاضر', text: a.note || '' };
        if (a.status === 'excused') return { at: h.scheduled_at, kind: 'warn', tag: 'غياب بعذر', text: a.note || 'مش بيتخصم من الدفعة.' };
        return { at: h.scheduled_at, kind: 'bad', tag: 'غايب', text: a.note || 'بتتحسب من الدفعة.' };
      }).filter(Boolean);

      var fam = kids.length > 1 ? '<nav class="family-switch" aria-label="أفراد الأسرة" data-in>' + kids.map(function (f, i) {
        return '<a href="student.html?id=' + f.id + '"' + (f.id === s.id ? ' aria-current="true"' : '') + '><span class="av" data-c="' + (i + 2) + '">' + esc(f.name.charAt(0)) + '</span>' + esc(f.name.split(' ')[0]) + '</a>';
      }).join('') + '</nav>' : '';

      var pendingFor = next && requests.filter(function (x) { return x.halaqa_id === next.id && x.status === 'pending'; })[0];
      var STR = { pending: ['مستني الرد', 'badge--accent'], accepted: ['اتقبل', 'badge--ok'], rejected: ['اترفض', 'badge--bad'] };

      function reqHTML() {
        return requests.length ? '<div class="notes" style="margin-top:14px">' + requests.slice(0, 6).map(function (x) {
          var st = STR[x.status] || [x.status, ''];
          return '<div class="note"><small>حلقة ' + F.when(x.halaqa_at) + ' · <span class="badge ' + st[1] + '" style="height:22px">' + st[0] + '</span></small>' + esc(x.reason) + '</div>';
        }).join('') + '</div>' : '<p class="form-hint" style="margin-top:12px">لسه ماطلبتش تأجيل.</p>';
      }

      root.innerHTML = fam +
        '<section class="p-hero" data-in>' +
          '<span class="av av--xl" data-c="2">' + esc(s.name.charAt(0)) + '</span>' +
          '<div class="who"><small style="color:var(--c-on-deep-muted)">' + (s.student_number ? 'رقم الطالب ' + F.ar(s.student_number) : 'طالب') + '</small><h1>' + esc(s.name) + '</h1>' +
            '<div class="meta">' + councils.map(function (c) { return '<span class="badge">' + esc(c.name) + '</span>'; }).join('') + (teacher ? '<span class="badge">أ. ' + esc(teacher) + '</span>' : '') +
            (stop && SUR ? '<span class="badge">آخر وقفة: ' + SUR[stop.surah - 1] + ' آية ' + F.ar(stop.ayah) + '</span>' : '') + '</div></div>' +
          (b ? M.ring(b.done / b.sessions_count, F.ar(left), 'متبقية', 'ring--lg') : '') +
        '</section>' +

        '<section class="panel next-card" id="next" data-in style="scroll-margin-top:90px">' +
          (next ? '<div class="big"><small>الحلقة القادمة · ' + (council && council.type === 'group' ? 'مجلس جماعي' : 'حلقة فردية') + '</small><b>' + F.when(next.scheduled_at) + '</b><small>' + F.ar(next.duration_minutes) + ' دقيقة مع أ. ' + esc(teacher) + '</small></div>' +
            '<div class="countdown" aria-label="الوقت المتبقي" data-countdown></div>' +
            '<button type="button" class="btn btn--soft" data-postpone>' + (pendingFor ? '<svg><use href="#i-clock"/></svg>بانتظار ردّ المعلّم' : '<svg><use href="#i-calendar"/></svg>طلب تأجيل') + '</button>'
          : '<div class="big"><small>الحلقة القادمة</small><b>مفيش حلقة جاية متحدّدة</b><small>هتظهر هنا أول ما الإدارة تحدد الموعد.</small></div>') +
        '</section>' +

        '<div class="two-col">' +
          '<div class="col">' +
            '<section class="panel" data-in><div class="section-label"><h2>الحلقات الجاية</h2><small>' + F.ar(upcoming.length) + '</small></div>' +
              (upcoming.length ? '<div class="notes" style="margin-top:14px">' + upcoming.slice(0, 6).map(function (h) {
                return '<div class="note"><small>' + F.date(h.scheduled_at) + ' · ' + F.time(h.scheduled_at) + '</small>' + esc(h.council_name) + ' · ' + F.ar(h.duration_minutes) + ' دقيقة</div>';
              }).join('') + '</div>' : '<p class="form-hint" style="margin-top:12px">مفيش حلقات جاية.</p>') + '</section>' +
            '<section class="panel" id="notes" data-in style="scroll-margin-top:90px"><div class="section-label"><h2>ملاحظات المعلّم</h2><small>بعد كل حلقة</small></div>' +
              (notes.length ? '<div class="notes" style="margin-top:14px" data-in-scroll>' + notes.slice(0, 6).map(function (n) {
                return '<div class="note"><small>' + F.date(n.at) + ' · <span class="badge badge--' + n.kind + '" style="height:22px">' + n.tag + '</span></small>' + esc(n.text) + '</div>';
              }).join('') + '</div>' : '<p class="form-hint" style="margin-top:12px">لسه مفيش تقارير.</p>') + '</section>' +
          '</div>' +
          '<div class="col">' +
            '<section class="panel" data-in><div class="section-label"><h2>الدفعة الحالية</h2><small>' + (b ? F.ar(b.done) + ' من ' + F.ar(b.sessions_count) : '') + '</small></div>' +
              (b ? '<div style="display:flex;align-items:center;gap:16px;margin-top:12px">' + M.ring(b.done / b.sessions_count, F.ar(left), 'متبقية', left <= 2 ? 'ring--warn' : '') +
                '<p style="font-size:14px;line-height:1.8">' + (left <= 2 ? 'الدفعة قربت تخلص، والإدارة هتتواصل معاك لتجديدها.' : 'الحلقة بتتحسب من الدفعة عند الحضور أو الغياب من غير عذر.') + '</p></div>'
                : '<p class="form-hint" style="margin-top:12px">مفيش دفعة مؤكدة لسه.</p>') + '</section>' +
            '<section class="panel" data-in><div class="section-label"><h2>الحضور</h2><small>من التقارير</small></div>' +
              (rate !== null ? '<div style="display:flex;align-items:center;gap:16px;margin-top:12px">' + M.ring(rate / 100, F.ar(rate) + '٪', 'حضور', rate < 85 ? 'ring--warn' : '') +
                '<p style="font-size:14px;line-height:1.8">اطلب التأجيل قبل موعد الحلقة مع ذكر العذر. ' + (council && council.type === 'group' ? 'في المجلس الجماعي بيتسجّل غياب بعذر ومش بيتخصم.' : 'في الحلقة الفردية المعلّم بيحدد موعد بديل.') + '</p></div>'
                : '<p class="form-hint" style="margin-top:12px">هيظهر بعد أول تقرير.</p>') + '</section>' +
            '<section class="panel" id="requests" data-in><div class="section-label"><h2>طلبات التأجيل</h2><small>' + F.ar(requests.length) + '</small></div><div data-reqs>' + reqHTML() + '</div></section>' +
            (guardian ? '<section class="panel" data-in><div class="section-label"><h2>وليّ الأمر</h2></div><dl class="kv" style="margin-top:12px"><dt>الاسم</dt><dd>' + esc(me.name) + '</dd><dt>الهاتف</dt><dd dir="ltr" style="text-align:end">' + esc(me.phone) + '</dd></dl></section>' : '') +
          '</div>' +
        '</div>';

      /* countdown to the next halaqa */
      var cd = root.querySelector('[data-countdown]');
      if (cd) {
        var tick = function () {
          var ms = Math.max(0, new Date(next.scheduled_at) - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
          cd.innerHTML = [[d, 'يوم'], [h, 'ساعة'], [m, 'دقيقة']].reverse().map(function (x) { return '<div><b>' + F.ar(String(x[0]).padStart(2, '0')) + '</b><small>' + x[1] + '</small></div>'; }).join('');
        };
        tick(); setInterval(tick, 30000);
      }

      /* postponement request */
      var pbtn = root.querySelector('[data-postpone]');
      if (pbtn) pbtn.addEventListener('click', function () {
        if (pendingFor) { M.toast('طلبك اتبعت، مستني ردّ المعلّم.', 'i-clock'); return; }
        var sh = M.sheet({
          title: 'طلب تأجيل', sub: esc(council.name) + ' · ' + F.when(next.scheduled_at),
          body: '<div class="form-stack"><div class="field"><label for="pp-reason">العذر</label><div class="control control--area"><textarea id="pp-reason" rows="3" required minlength="3" maxlength="1000" data-msg="اكتب العذر" data-msg-short="وضّح العذر أكتر" placeholder="مثلًا: سفر، مرض، امتحان…"></textarea></div></div>' +
            '<p class="notice notice--error" data-err hidden><svg><use href="#i-alert"/></svg><span></span></p>' +
            '<p class="notice"><svg><use href="#i-info"/></svg><span>' + (council.type === 'group'
              ? 'في المجلس الجماعي: لو المعلّم قبل العذر الحلقة بتتسجّل غياب بعذر، ومش بتتخصم من الدفعة ومش بتتعوّض.'
              : 'في الحلقة الفردية: لو المعلّم قبل بيحدد موعد بديل. ولو ماردّش قبل الموعد الطلب بيروح للمشرف.') + '</span></p></div>',
          foot: '<button type="button" class="btn btn--accent" data-send><span class="lbl">ابعت الطلب</span><svg><use href="#i-send"/></svg><span class="spin" aria-hidden="true"></span></button>'
        });
        var send = sh.querySelector('[data-send]'), err = sh.querySelector('[data-err]'), field = sh.querySelector('#pp-reason').closest('.field');
        send.addEventListener('click', function () {
          if (!M.Forms.validate(sh)) return;
          err.hidden = true; send.classList.add('is-loading'); send.disabled = true;
          Api.post('/student/halaqas/' + next.id + '/postponement-requests', { reason: sh.querySelector('#pp-reason').value.trim(), student_id: s.id }).then(function (res) {
            M.closeSheet();
            requests.unshift(res.data); pendingFor = res.data;
            pbtn.innerHTML = '<svg><use href="#i-clock"/></svg>بانتظار ردّ المعلّم';
            root.querySelector('[data-reqs]').innerHTML = reqHTML();
            M.toast('اتبعت طلب التأجيل للمعلّم.');
          }, function (e) {
            send.classList.remove('is-loading'); send.disabled = false;
            if (e.errors && e.errors.reason) { M.Forms.setError(field, e.errors.reason[0]); return; }
            err.querySelector('span').textContent = (Object.keys(e.errors || {}).map(function (k) { return e.errors[k][0]; })[0]) || M.ui.msg(e); err.hidden = false;
          });
        });
      });

      /* the rings are drawn by app.js once this page has rendered */
      if (location.hash && location.hash !== '#alerts') setTimeout(function () { var el = document.querySelector(location.hash); el && el.scrollIntoView({ behavior: 'smooth' }); }, 500);
    }
  };
})(window.Manasa);
