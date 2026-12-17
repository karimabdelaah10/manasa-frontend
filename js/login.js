/* =========================================================
   Login: student/guardian or teacher, by phone + password.
   POST /auth/login { role, phone, student_number?, password }.
   A family phone: student number left empty = the guardian,
   with the number = that child.
   After signing in the role from /auth/me decides the page.
   ========================================================= */
window.Manasa = window.Manasa || {};
window.Manasa.Pages = window.Manasa.Pages || {};

(function (M) {
  'use strict';

  function reduce() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.gsap; }

  function reveal(box, show) {
    if (show === !box.hidden) return;
    if (reduce()) { box.hidden = !show; return; }
    if (show) {
      box.hidden = false;
      gsap.fromTo(box, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: .45, ease: 'power3.out', clearProps: 'height' });
    } else {
      gsap.to(box, { height: 0, opacity: 0, duration: .3, ease: 'power2.in', onComplete: function () { box.hidden = true; box.style.height = ''; box.style.opacity = ''; } });
    }
  }

  M.Pages.login = function () {
    var form = document.querySelector('[data-login]');
    if (!form) return;
    var F = M.Forms;
    var phone = form.querySelector('[name="phone"]');
    var shared = form.querySelector('[data-shared]'), sharedInput = form.querySelector('[name="shared_account"]');
    var err = form.querySelector('[data-login-error]'), ok = form.querySelector('[data-login-ok]');
    var btn = form.querySelector('[data-login-submit]');

    function role() { return form.querySelector('[name="role"]:checked').value; }
    function showError(msg) {
      err.querySelector('span').textContent = msg;
      reveal(err, true);
      err.classList.remove('shake'); void err.offsetWidth; err.classList.add('shake');
      M.haptic && M.haptic([12, 40, 12]);
    }

    form.querySelector('[data-forgot]').addEventListener('click', function () {
      var box = form.querySelector('[data-forgot-box]'); reveal(box, box.hidden);
    });

    /* the student number is optional and only for students: a family phone shares one number,
       the guardian leaves it empty, a child types the number he was given */
    var sharedNote = shared.querySelector('.notice span'), sharedLabel = shared.querySelector('label');
    sharedNote.innerHTML = 'لو الرقم ده مشترك بين أكتر من طالب (عيلة)، اكتب <b>رقم الطالب</b> عشان تدخل بحسابه. وولي الأمر يسيبه <b>فاضي</b> ويدخل على صفحة أبناءه.';
    sharedLabel.textContent = 'رقم الطالب (اختياري)';
    sharedInput.required = false;
    function sync() { reveal(shared, role() === 'student'); }
    shared.hidden = role() !== 'student';
    form.querySelectorAll('[name="role"]').forEach(function (r) {
      r.addEventListener('change', function () { sync(); if (role() !== 'student') sharedInput.value = ''; reveal(err, false); });
    });
    phone.addEventListener('input', function () { reveal(err, false); });

    /* a message left by another page (session over, account suspended…) */
    var flash = M.Api.takeFlash();
    if (flash) setTimeout(function () { showError(flash); }, 400);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      reveal(err, false);
      if (!F.validate(form)) return;

      var r = role();
      var number = F.toLatin(sharedInput.value.trim());
      var body = { role: r, phone: F.toLatin(phone.value).replace(/\D/g, ''), password: form.querySelector('[name="password"]').value };
      var code = form.querySelector('[name="code"]');
      if (code && code.value) body.country_code = code.value;
      if (r === 'student' && number) body.student_number = number;

      btn.classList.add('is-loading'); btn.disabled = true;
      M.Api.login(body).then(function () { return M.Api.loadMe(); }).then(function (me) {
        var teacher = M.Api.isTeacher(me);
        /* the loader's logo from now on (the API has no age: the adult look for everyone) */
        var look = 'adults';
        document.documentElement.dataset.loader = look;
        try { sessionStorage.setItem('manasa:look', look); } catch (x) {}
        var guardian = (me.roles || []).indexOf('guardian') !== -1;
        ok.querySelector('span').textContent = 'أهلًا ' + me.name + '، جارٍ فتح ' + (teacher ? 'لوحة المعلّم…' : guardian ? 'صفحة أبنائك…' : 'صفحتك…');
        reveal(ok, true);
        btn.classList.remove('is-loading');
        btn.querySelector('.lbl').textContent = 'تم الدخول';
        M.haptic && M.haptic([10, 50, 20]);
        if (!reduce()) gsap.fromTo(btn, { scale: .96 }, { scale: 1, duration: .5, ease: 'back.out(3)' });
        var dest = teacher ? 'teacher.html' : 'student.html' + (guardian ? '' : '?id=' + me.id);
        setTimeout(function () { M.leave ? M.leave(dest) : (window.location.href = dest); }, 900);
      }, function (e2) {
        btn.classList.remove('is-loading'); btn.disabled = false;
        var errs = e2.errors || {};
        var first = Object.keys(errs).map(function (k) { return errs[k][0]; })[0];
        showError(first || M.ui.msg(e2));
      });
    });
  };
})(window.Manasa);
