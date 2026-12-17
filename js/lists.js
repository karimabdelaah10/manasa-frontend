/* =========================================================
   Shared option lists: countries and phone codes, from GET /countries.
   Fills every <select data-countries> (value = country id) and
   <select data-codes> (value = phone code). The API checks that the
   phone code belongs to the chosen country, so the two stay linked.
   ========================================================= */
window.Manasa = window.Manasa || {};

(function (M) {
  'use strict';

  var list = [], loading = null;

  function load() {
    if (list.length) return Promise.resolve(list);
    if (!loading) {
      loading = M.Api.get('/countries').then(function (r) { list = r.data || []; loading = null; return list; }, function (e) { loading = null; throw e; });
    }
    return loading;
  }

  function fillOne(root) {
    (root || document).querySelectorAll('select[data-codes]').forEach(function (sel) {
      if (sel.options.length && !sel.dataset.fallback) return;
      delete sel.dataset.fallback;
      var seen = {};
      sel.innerHTML = list.filter(function (c) { if (seen[c.phone_code]) return false; seen[c.phone_code] = 1; return true; })
        .map(function (c, i) { return '<option value="' + c.phone_code + '"' + (i === 0 ? ' selected' : '') + '>' + c.phone_code + ' ' + M.esc(c.name_ar) + '</option>'; }).join('');
      if (sel._pending) sel.value = sel._pending;          /* a saved draft (wizard.js) */
    });
    (root || document).querySelectorAll('select[data-countries]').forEach(function (sel) {
      if (sel.options.length > 1) return;
      sel.innerHTML = '<option value="" disabled selected>اختر الدولة</option>' +
        list.map(function (c) { return '<option value="' + c.id + '" data-code="' + c.phone_code + '">' + M.esc(c.name_ar) + '</option>'; }).join('');
      if (sel._pending) sel.value = sel._pending;
    });
  }

  /* fill the selects; if the server is down, say so under the country field and try again when it is touched */
  function fill(root) {
    var sels = (root || document).querySelectorAll('select[data-countries]');
    var codes = (root || document).querySelectorAll('select[data-codes]');
    return load().then(function () { fillOne(root); sels.forEach(function (s) { M.Forms && M.Forms.clearError(s.closest('.field') || s); }); }, function (e) {
      /* server down: a single +20 مصر so the page still works */
      codes.forEach(function (s) {
        if (!s.options.length) { s.innerHTML = '<option value="+20" selected>+20 مصر</option>'; s.dataset.fallback = '1'; }
      });
      function onTouch(s) {
        var retry = function () { s.removeEventListener('focus', retry); s.removeEventListener('mousedown', retry); fill(root); };
        s.addEventListener('focus', retry); s.addEventListener('mousedown', retry);
      }
      sels.forEach(function (s) {
        var field = s.closest('.field') || s;
        M.Forms && M.Forms.setError(field, 'مش قادرين نحمّل قايمة الدول: ' + M.ui.msg(e) + ' اضغط هنا وجرّب تاني.');
        onTouch(s);
      });
      if (!sels.length) codes.forEach(onTouch);   /* login: no country field, retry when the code is touched */
    });
  }

  /* picking a country sets its phone code, and picking a code picks its country */
  function link(form) {
    var code = form.querySelector('select[data-codes]'), country = form.querySelector('select[data-countries]');
    if (!code || !country) return;
    country.addEventListener('change', function () {
      var o = country.selectedOptions[0];
      if (o && o.dataset.code) code.value = o.dataset.code;
    });
    code.addEventListener('change', function () {
      var hit = Array.prototype.filter.call(country.options, function (o) { return o.dataset.code === code.value; })[0];
      if (hit && (!country.value || country.selectedOptions[0].dataset.code !== code.value)) { country.value = hit.value; country.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  }

  M.Lists = { fill: fill, link: link, load: load, all: function () { return list; } };
  document.addEventListener('DOMContentLoaded', function () { fill(document); });
})(window.Manasa);
