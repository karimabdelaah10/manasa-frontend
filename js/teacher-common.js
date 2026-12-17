/* =========================================================
   Teacher pieces shared by the dashboard and the council page.
   Real data from the API (see api.js):
   - M.T.load(): councils, pending postponement requests, alerts, earnings
   - teacher shell (sidebar / tabs) and the alerts sheet (the bell)
   - postponement requests: accept (individual → pick a new date,
     group → excused absence, not deducted) or reject
   - "record a halaqa" sheet: held / not held (+ reason), attendance,
     rating, what was recited and a note for every student
   ========================================================= */
window.Manasa = window.Manasa || {};

(function (M) {
  'use strict';

  var F = M.fmt, Api = M.Api, esc = function (s) { return M.esc(s); };

  /* the data of this visit (filled by M.T.load) */
  var S = { me: null, councils: [], requests: [], earnings: null };

  var SURAHS = M.SURAHS;      /* the 114 names, in api.js */
  var REASONS = [['teacher', 'المعلّم'], ['academy', 'الأكاديمية'], ['student', 'الطالب']];
  var RATINGS = [['excellent', 'ممتاز'], ['very_good', 'جيد جدًا'], ['good', 'جيد'], ['repeat', 'يعيد']];

  function first(name) { return String(name || '').split(' ')[0]; }
  function avatar(name, i) { return '<span class="av" data-c="' + (((i || 0) % 6) + 1) + '">' + esc(String(name || '؟').charAt(0)) + '</span>'; }
  function council(id) { return S.councils.filter(function (c) { return c.id === id; })[0]; }
  function isGroup(c) { return c && c.type === 'group'; }
  function sinceReq(r) { return F.since(r.created_at); }

  /* ---------- load ---------- */
  function load() {
    return Promise.all([
      Api.loadMe(),
      Api.get('/teacher/councils'),
      Api.get('/teacher/postponement-requests?status=pending'),
      M.Alerts.load(),
      Api.get('/teacher/earnings').then(function (r) { return r.data; }).catch(function () { return null; })
    ]).then(function (r) {
      if (!Api.isTeacher(r[0])) { location.replace(Api.home(r[0])); return new Promise(function () {}); }
      S.me = r[0]; S.councils = r[1].data || []; S.requests = r[2].data || []; S.earnings = r[4];
      return S;
    });
  }

  /* a council's halaqas (oldest first). from: ISO string to skip old ones */
  function halaqas(councilId, from) {
    return Api.all('/teacher/councils/' + councilId + '/halaqas' + (from ? '?from=' + encodeURIComponent(from) : ''), 4);
  }

  /* ---------- shell ---------- */
  function shell(current) {
    var me = S.me || Api.me() || { name: '' }, n = S.requests.length;
    M.App.shell({
      role: 'teacher', name: 'أ. ' + me.name, initial: String(me.name || '؟').charAt(0), color: 1,
      sub: 'معلّم' + (S.me ? ' · ' + F.ar(S.councils.length) + ' مجالس' : ''),
      current: current, bell: '#alerts',
      nav: [['teacher.html', 'i-grid', 'لوحتي'], ['teacher.html#councils', 'i-people', 'مجالسي'], ['teacher.html#requests', 'i-calendar', 'طلبات التأجيل', n],
            ['#alerts', 'i-bell', 'التنبيهات', M.Alerts.unread], ['teacher-profile.html', 'i-user', 'صفحتي'], ['index.html', 'i-home', 'الموقع']],
      tabs: [['teacher.html', 'i-grid', 'لوحتي'], ['teacher.html#councils', 'i-people', 'مجالسي'], ['teacher.html#requests', 'i-calendar', 'الطلبات'], ['teacher-profile.html', 'i-user', 'صفحتي']]
    });
    M.Alerts.bind(); M.Alerts.paint();
  }

  /* ---------- postponement requests ---------- */
  function requestCard(r, i) {
    var c = council(r.council_id), group = r.council_type === 'group';
    return '<article class="req" data-req="' + r.id + '">' +
      '<div class="req-head">' + avatar(r.student.name, i) + '<div><b>' + esc(r.student.name) + '</b><small>' + esc(c ? c.name : '') + ' · ' + (group ? 'مجلس جماعي' : 'حلقة فردية') + ' · ' + sinceReq(r) + '</small></div></div>' +
      '<div class="cc-next"><svg><use href="#i-calendar"/></svg><span>تأجيل حلقة <b>' + F.when(r.halaqa_at) + '</b></span></div>' +
      '<p>«' + esc(r.reason) + '»</p>' +
      '<div class="req-actions">' +
        '<button type="button" class="btn btn--ok" data-accept><svg><use href="#i-check"/></svg>' + (group ? 'قبول (غياب بعذر)' : 'قبول وتحديد موعد') + '</button>' +
        '<button type="button" class="btn btn--ghost" data-reject>رفض</button>' +
      '</div>' +
      '<small class="muted">' + (group
        ? 'في المجلس الجماعي: الغياب بعذر لا يُخصم من الدفعة ولا يُعوَّض.'
        : 'عند القبول تحدّد موعدًا بديلًا. لو ماردّيتش قبل موعد الحلقة الطلب بيروح للمشرف.') + '</small>' +
    '</article>';
  }
  function requestsHTML(councilId) {
    var list = S.requests.filter(function (r) { return !councilId || r.council_id === councilId; });
    if (!list.length) return M.ui.empty('مفيش طلبات تأجيل دلوقتي.');
    return list.map(requestCard).join('');
  }
  function removeReq(card, msg, onChange) {
    var id = +card.dataset.req;
    S.requests = S.requests.filter(function (r) { return r.id !== id; });
    var done = function () {
      var box = card.parentElement; card.remove();
      if (box && !box.querySelector('.req')) box.innerHTML = M.ui.empty('مفيش طلبات تأجيل دلوقتي.');
      onChange && onChange();
    };
    if (M.reduce()) done(); else gsap.to(card, { height: 0, opacity: 0, x: -40, marginTop: 0, paddingTop: 0, paddingBottom: 0, duration: .45, ease: 'power3.in', onComplete: done });
    M.toast(msg);
    document.querySelectorAll('.app-nav a[href="teacher.html#requests"] .count').forEach(function (b) { var n = S.requests.length; n ? (b.textContent = F.ar(n)) : b.remove(); });
  }
  function bindRequests(box, onChange) {
    box.addEventListener('click', function (e) {
      var card = e.target.closest('[data-req]'); if (!card) return;
      var r = S.requests.filter(function (x) { return x.id === +card.dataset.req; })[0]; if (!r) return;
      var group = r.council_type === 'group';
      var fail = function (err, btn) { if (btn) btn.disabled = false; M.toast(M.ui.msg(err), 'i-alert'); };

      if (e.target.closest('[data-reject]')) {
        var b = e.target.closest('[data-reject]');
        if (!b.classList.contains('is-confirm')) {         /* first tap asks, second tap rejects */
          b.classList.add('is-confirm'); b.textContent = 'اضغط مرة تانية للرفض'; M.haptic([8, 30, 8]);
          setTimeout(function () { if (b.isConnected) { b.classList.remove('is-confirm'); b.textContent = 'رفض'; } }, 3000);
          return;
        }
        b.disabled = true;
        Api.post('/teacher/postponement-requests/' + r.id + '/reject').then(function () {
          removeReq(card, 'اترفض الطلب، والحلقة في معادها.', onChange);
        }, function (err) { fail(err, b); });
        return;
      }
      var ab = e.target.closest('[data-accept]');
      if (!ab) return;
      if (group) {
        ab.disabled = true;
        Api.post('/teacher/postponement-requests/' + r.id + '/accept').then(function () {
          removeReq(card, 'اتقبل العذر: غياب بعذر مش بيتخصم من الدفعة.', onChange);
        }, function (err) { fail(err, ab); });
        return;
      }
      /* individual: pick the make-up date */
      var at = new Date(r.halaqa_at);
      var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      var sug = new Date(at.getTime() + 2 * 864e5);
      var sh = M.sheet({
        title: 'موعد بديل', sub: esc(r.student.name) + ' · بدل ' + F.when(at),
        body: '<div class="form-stack">' +
          '<div class="form-row"><div class="field"><label for="mk-day">اليوم</label><div class="control"><svg><use href="#i-calendar"/></svg><input id="mk-day" type="date" required min="' + iso(new Date()) + '" value="' + iso(sug) + '" data-msg="اختار اليوم"></div></div>' +
          '<div class="field"><label for="mk-time">الساعة</label><div class="control"><svg><use href="#i-clock"/></svg><input id="mk-time" type="time" required value="' + String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0') + '" data-msg="اختار الساعة"></div></div></div>' +
          '<p class="notice notice--error" data-err hidden><svg><use href="#i-alert"/></svg><span></span></p>' +
          '<p class="notice"><svg><use href="#i-info"/></svg><span>هيوصل ولي الأمر إشعار بالموعد الجديد، والحلقة بتتحسب من الدفعة عادي.</span></p></div>',
        foot: '<button type="button" class="btn btn--accent" data-ok><span class="lbl">تأكيد الموعد</span><svg><use href="#i-check"/></svg><span class="spin" aria-hidden="true"></span></button>'
      });
      var okBtn = sh.querySelector('[data-ok]'), errBox = sh.querySelector('[data-err]');
      okBtn.addEventListener('click', function () {
        if (!M.Forms.validate(sh)) return;
        var when = new Date(sh.querySelector('#mk-day').value + 'T' + sh.querySelector('#mk-time').value);
        errBox.hidden = true; okBtn.classList.add('is-loading'); okBtn.disabled = true;
        Api.post('/teacher/postponement-requests/' + r.id + '/accept', { new_scheduled_at: when.toISOString() }).then(function () {
          M.closeSheet();
          removeReq(card, 'تم القبول، والموعد البديل ' + F.when(when) + '.', onChange);
        }, function (err) {
          okBtn.classList.remove('is-loading'); okBtn.disabled = false;
          errBox.querySelector('span').textContent = firstError(err); errBox.hidden = false;
        });
      });
    });
  }

  /* the API's Arabic messages, first one wins */
  function allErrors(err) {
    var out = [];
    Object.keys(err.errors || {}).forEach(function (k) { [].concat(err.errors[k]).forEach(function (m) { if (out.indexOf(m) === -1) out.push(m); }); });
    return out;
  }
  function firstError(err) { return allErrors(err)[0] || M.ui.msg(err); }

  /* ---------- record a halaqa ---------- */
  function surahSelect(name, label, val) {
    return '<div class="control control--select"><select name="' + name + '" aria-label="' + label + '"><option value="">السورة</option>' +
      SURAHS.map(function (s, i) { return '<option value="' + (i + 1) + '"' + (+val === i + 1 ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>';
  }
  function ayahInput(name, label, val) {
    return '<div class="control"><input name="' + name + '" inputmode="numeric" pattern="[0-9]{1,3}" placeholder="الآية" aria-label="' + label + '" value="' + (val || '') + '" data-msg-pattern="رقم الآية أرقام بس"></div>';
  }
  function rangeBlock(p, title, cur, stop) {
    var from = (cur && cur.from) || stop || {}, to = (cur && cur.to) || {};
    return '<div class="field"><span class="form-q">' + title + '</span>' +
      '<div class="form-row">' + surahSelect(p + '_fs', title + ' — من سورة', from.surah) + ayahInput(p + '_fa', title + ' — من آية', from.ayah) + '</div>' +
      '<div class="form-row" style="margin-top:8px">' + surahSelect(p + '_ts', title + ' — إلى سورة', to.surah) + ayahInput(p + '_ta', title + ' — إلى آية', to.ayah) + '</div></div>';
  }
  function pills(name, opts, checked, label) {
    return '<div class="pills" role="radiogroup" aria-label="' + label + '">' + opts.map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (checked === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>';
    }).join('') + '</div>';
  }

  function studentRows(h, group) {
    var att = {}; (h.attendances || []).forEach(function (a) { att[a.student_id] = a; });
    return h.students.map(function (s, i) {
      var a = att[s.id] || {}, st = a.status || '', stops = s.last_stop || {};
      var statuses = [['present', 'حاضر'], ['absent', 'غايب']].concat(group ? [['excused', 'بعذر']] : []);
      return '<div class="att-row' + (st && st !== 'present' ? ' is-off' : '') + '" data-sid="' + s.id + '">' +
        '<div class="att-top">' + avatar(s.name, i) + '<b>' + esc(s.name) + '</b></div>' +
        '<div class="field" data-required-group data-msg="اختار الحضور">' + pills('a_' + s.id, statuses, st, 'حضور ' + first(s.name)) + '</div>' +
        '<div data-more' + (st === 'present' || !st ? '' : ' hidden') + ' class="form-stack">' +
          rangeBlock('n_' + s.id, 'حفظ جديد', a.new, stops.new) +
          rangeBlock('r_' + s.id, 'مراجعة', a.review, stops.review) +
          '<div class="field"><span class="form-q">التقييم</span>' + pills('q_' + s.id, RATINGS, a.rating || '', 'تقييم ' + first(s.name)) + '</div>' +
        '</div>' +
        '<div class="field att-note"><div class="control control--area"><textarea name="t_' + s.id + '" rows="2" maxlength="1000" placeholder="ملاحظة لـ' + esc(first(s.name)) + ': حفظ إيه، ويراجع إيه">' + esc(a.note || '') + '</textarea></div></div>' +
      '</div>';
    }).join('');
  }

  /* what a locked / approved / future halaqa shows: the report, read-only */
  var ST = { present: 'حاضر', absent: 'غايب', excused: 'بعذر' };
  function rangeText(r) { return r ? SURAHS[r.from.surah - 1] + ' ' + F.ar(r.from.ayah) + ' ← ' + SURAHS[r.to.surah - 1] + ' ' + F.ar(r.to.ayah) : ''; }
  /* why a halaqa has no report button (read from the API's locked / approved flags) */
  function whyNoReport(h) {
    return h.locked ? 'الحلقة دي مقفولة.' : h.approved ? 'التقرير ده اتعتمد ومينفعش يتعدل.' : new Date(h.scheduled_at) > new Date() ? 'الحلقة لسه ماجاش معادها.' : 'الحلقة دي مينفعش يتكتب ليها تقرير دلوقتي.';
  }
  function whyShort(h) { return h.locked ? 'مقفولة' : h.approved ? 'معتمدة' : new Date(h.scheduled_at) > new Date() ? 'لسه ماجاش معادها' : 'مفيش تقرير'; }
  function readOnlyHTML(h) {
    var why = whyNoReport(h);
    var rows = (h.attendances || []).map(function (a) {
      var bits = [ST[a.status] || a.status];
      if (a.new) bits.push('جديد: ' + rangeText(a.new));
      if (a.review) bits.push('مراجعة: ' + rangeText(a.review));
      if (a.rating) bits.push('التقييم: ' + (RATINGS.filter(function (x) { return x[0] === a.rating; })[0] || [0, a.rating])[1]);
      if (a.note) bits.push('«' + a.note + '»');
      return '<div class="note"><small>' + esc(a.student_name || '') + '</small>' + bits.map(esc).join(' · ') + '</div>';
    }).join('');
    var head = h.status === 'not_held' ? '<p class="notice"><svg><use href="#i-info"/></svg><span>الحلقة ماتعملتش — السبب: ' + esc((REASONS.filter(function (x) { return x[0] === h.not_held_reason; })[0] || [0, ''])[1]) + '.</span></p>' : '';
    return '<div class="form-stack"><p class="notice"><svg><use href="#i-info"/></svg><span>' + why + '</span></p>' + head + (rows ? '<div class="notes">' + rows + '</div>' : '') + '</div>';
  }

  function recordSheet(halaqaId, onSaved) {
    var sh = M.sheet({
      title: 'تسجيل الحلقة', sub: '',
      body: '<div data-body>' + M.ui.loading() + '</div>',
      foot: '<button type="button" class="btn btn--accent" data-save disabled><span class="lbl">حفظ التقرير</span><svg><use href="#i-send"/></svg><span class="spin" aria-hidden="true"></span></button>'
    });
    var body = sh.querySelector('[data-body]'), save = sh.querySelector('[data-save]');

    function draw(h) {
      var c = council(h.council_id), group = isGroup(c);
      sh.querySelector('.sheet-head small') || sh.querySelector('.sheet-head h2').insertAdjacentHTML('beforeend', '<small></small>');
      sh.querySelector('.sheet-head small').textContent = h.council_name + ' · ' + F.when(h.scheduled_at);
      if (!h.can_report) { body.innerHTML = readOnlyHTML(h); save.hidden = true; return; }
      var held = h.status === 'not_held' ? 'no' : 'yes';
      body.innerHTML = '<div class="form-stack">' +
        '<div><span class="form-q">هل الحلقة اتعملت؟</span><div class="field">' + pills('held', [['yes', 'اتعملت'], ['no', 'ماتعملتش']], held, 'اتعملت ولا لأ') + '</div></div>' +
        '<div data-reason' + (held === 'no' ? '' : ' hidden') + '><div class="field" data-required-group data-msg="اختار سبب إن الحلقة ماتعملتش"><span class="form-q">السبب</span>' +
          pills('reason', REASONS, h.not_held_reason || '', 'السبب') + '</div>' +
          '<p class="notice" style="margin-top:10px"><svg><use href="#i-info"/></svg><span>لو السبب المعلّم أو الأكاديمية الحلقة بتتعوّض، ولو الطالب مش بتتعوّض.</span></p></div>' +
        '<div data-att' + (held === 'yes' ? '' : ' hidden') + '>' + studentRows(h, group) + '</div>' +
        '<p class="notice notice--error" data-err hidden><svg><use href="#i-alert"/></svg><span></span></p>' +
        '<p class="form-hint">بعد الإرسال يراجعها المشرف، وبتتعتمد تلقائيًا بعد ٤٨ ساعة. تقدر تعدّلها لحد ما تتعتمد.</p></div>';
      M.Forms.enhance(body);
      save.disabled = false;
      var att = body.querySelector('[data-att]'), reason = body.querySelector('[data-reason]'), err = body.querySelector('[data-err]');
      body.addEventListener('change', function (e) {
        if (e.target.name === 'held') { var off = e.target.value === 'no'; att.hidden = off; reason.hidden = !off; }
        var row = e.target.closest('.att-row');
        if (row && e.target.type === 'radio' && /^a_/.test(e.target.name)) {
          var on = e.target.value === 'present';
          row.classList.toggle('is-off', !on); row.querySelector('[data-more]').hidden = !on;
          M.haptic(5);
        }
      });
      save.onclick = function () {
        err.hidden = true;
        var isHeld = body.querySelector('[name="held"]:checked').value === 'yes', payload;
        if (isHeld) {
          if (!M.Forms.validate(att)) return;
          var bad = '';
          payload = { held: true, students: [] };
          h.students.forEach(function (s) {
            var q = function (n) { return body.querySelector('[name="' + n + '"]'); };
            var status = body.querySelector('[name="a_' + s.id + '"]:checked').value;
            var row = { student_id: s.id, status: status, note: q('t_' + s.id).value.trim() || null };
            if (status === 'present') {
              ['n', 'r'].forEach(function (k) {
                var v = ['fs', 'fa', 'ts', 'ta'].map(function (f) { return M.Forms.toLatin(q(k + '_' + s.id + '_' + f).value.trim()); });
                var given = v.filter(Boolean).length;
                if (given !== 0 && given !== 4) bad = 'اكتب البداية والنهاية (السورة والآية) كاملة، أو سيبهم فاضيين — ' + s.name + '.';
                if (given === 4) {
                  var key = k === 'n' ? 'new' : 'review';
                  row[key + '_from_surah'] = +v[0]; row[key + '_from_ayah'] = +v[1]; row[key + '_to_surah'] = +v[2]; row[key + '_to_ayah'] = +v[3];
                }
              });
              var rt = body.querySelector('[name="q_' + s.id + '"]:checked'); row.rating = rt ? rt.value : null;
            }
            payload.students.push(row);
          });
          if (bad) { err.querySelector('span').textContent = bad; err.hidden = false; return; }
        } else {
          if (!M.Forms.validate(reason)) return;
          payload = { held: false, not_held_reason: body.querySelector('[name="reason"]:checked').value };
        }
        save.classList.add('is-loading'); save.disabled = true;
        Api.post('/teacher/halaqas/' + halaqaId + '/report', payload).then(function (r) {
          M.closeSheet();
          M.toast(isHeld ? 'اتحفظ التقرير، وبيتعتمد تلقائيًا بعد ٤٨ ساعة.' : 'اتسجّل إن الحلقة ماتعملتش.');
          onSaved && onSaved(r.data);
        }, function (e2) {
          save.classList.remove('is-loading'); save.disabled = false;
          err.querySelector('span').textContent = allErrors(e2).join(' ') || M.ui.msg(e2); err.hidden = false;
        });
      };
    }

    function fetch1() {
      body.innerHTML = M.ui.loading();
      Api.get('/teacher/halaqas/' + halaqaId).then(function (r) { draw(r.data); }, function (e) {
        body.innerHTML = M.ui.error(M.ui.msg(e)); save.hidden = true;
      });
    }
    M.ui.onRetry(body, function () { save.hidden = false; fetch1(); });
    fetch1();
    return sh;
  }

  /* ---------- history rows ---------- */
  function statusBadge(h) {
    var past = new Date(h.scheduled_at) <= new Date();
    if (h.status === 'held') return ['اتعملت', 'badge--ok'];
    if (h.status === 'not_held') return [h.not_held_reason === 'student' ? 'الطالب غاب' : h.not_held_reason === 'academy' ? 'مشكلة من الأكاديمية · بتتعوّض' : 'غبت · بتتعوّض', h.not_held_reason === 'student' ? 'badge--warn' : 'badge--bad'];
    if (h.status === 'postponed') return ['اتأجلت', 'badge--warn'];
    if (h.status === 'cancelled') return ['ملغية', 'badge--bad'];
    return past ? ['مستنية التقرير', 'badge--warn'] : ['مجدولة', 'badge--accent'];
  }
  function historyRow(h) {
    var st = statusBadge(h);
    var rep = h.locked && !h.approved ? '<span class="badge"><svg><use href="#i-alert"/></svg>مقفولة</span>' : h.reported && !h.approved ? '<span class="badge badge--accent"><svg><use href="#i-clock"/></svg>بانتظار الاعتماد</span>' : h.approved ? '<span class="badge"><svg><use href="#i-check"/></svg>معتمد</span>' : '';
    var marks = h.status === 'held' ? '<div class="marks">' + (h.attendances || []).map(function (a) {
      var cls = a.status === 'absent' ? 'is-absent' : a.status === 'excused' ? 'is-excused' : '';
      return '<span class="mark ' + cls + '" title="' + esc(a.note || '') + '"><i>' + (a.status === 'present' ? '✓' : a.status === 'absent' ? '✕' : '!') + '</i>' + esc(first(a.student_name)) + '</span>';
    }).join('') + '</div>' : '';
    return '<div class="hist-row" data-halaqa="' + h.id + '"><div><b>' + F.date(h.scheduled_at) + '</b><small>' + F.time(h.scheduled_at) + ' · ' + F.ar(h.duration_minutes) + ' دقيقة</small></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><span class="badge ' + st[1] + '">' + st[0] + '</span>' + rep + '</div>' + marks + '</div>';
  }

  M.T = { state: S, load: load, halaqas: halaqas, shell: shell, council: council, isGroup: isGroup, requestsHTML: requestsHTML, bindRequests: bindRequests,
          recordSheet: recordSheet, historyRow: historyRow, avatar: avatar, first: first, SURAHS: SURAHS, whyShort: whyShort };
})(window.Manasa);
