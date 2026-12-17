/* =========================================================
   Alerts (the bell): open alerts from /alerts, "mark as read"
   with /alerts/{id}/read. The list opens in a sheet (a bottom
   sheet on phones). Used by the teacher and the student pages.
   ========================================================= */
window.Manasa = window.Manasa || {};

(function (M) {
  'use strict';

  var A = { list: [], unread: 0 };

  function html() {
    if (!A.list.length) return M.ui.empty('مفيش تنبيهات جديدة.');
    return '<div class="notes">' + A.list.map(function (a) {
      return '<div class="note" data-alert="' + a.id + '"><small>' + M.fmt.since(a.created_at) + '</small>' + M.esc(a.subject) +
        '<div style="margin-top:8px"><button type="button" class="btn btn--soft" data-read style="min-height:38px;padding:0 14px;font-size:13px"><svg><use href="#i-check"/></svg>تمام، شفته</button></div></div>';
    }).join('') + '</div>';
  }

  /* the badge on the menu item and the dot on the bell follow the unread count */
  function paint() {
    document.querySelectorAll('.app-nav a[href="#alerts"] .count').forEach(function (c) { A.unread ? (c.textContent = M.fmt.ar(A.unread)) : c.remove(); });
    if (!A.unread) document.querySelectorAll('.app-top a[href="#alerts"] .dot').forEach(function (d) { d.remove(); });
  }

  A.load = function () {
    return M.Api.get('/alerts').then(function (r) { A.list = r.data || []; A.unread = r.unread || 0; }, function () { A.list = []; A.unread = 0; });
  };
  A.paint = paint;

  A.sheet = function () {
    var sh = M.sheet({ title: 'التنبيهات', sub: A.unread ? M.fmt.ar(A.unread) + ' جديد' : '', body: '<div data-box>' + html() + '</div>' });
    var box = sh.querySelector('[data-box]');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-read]'); if (!b) return;
      var id = +b.closest('[data-alert]').dataset.alert;
      b.disabled = true;
      M.Api.post('/alerts/' + id + '/read').then(function () {
        A.list = A.list.filter(function (a) { return a.id !== id; });
        A.unread = Math.max(0, A.unread - 1);
        box.innerHTML = html(); paint();
      }, function (err) { b.disabled = false; M.toast(M.ui.msg(err), 'i-alert'); });
    });
  };

  /* any link to #alerts opens the sheet */
  A.bind = function () {
    if (A._bound) return; A._bound = true;
    document.addEventListener('click', function (e) {
      if (!e.target.closest('a[href="#alerts"]')) return;
      e.preventDefault(); A.sheet();
    });
  };

  M.Alerts = A;
})(window.Manasa);
