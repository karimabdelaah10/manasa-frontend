/* =========================================================
   API client + shared helpers (formatting, loading/error boxes).

   Base URL:
   - the page runs on localhost / 127.0.0.1 → http://localhost:8085/api/v1
   - otherwise window.RATEL_API (set it before this file loads)
   - else: no server → "السيرفر مش متاح" (no production URL is invented)

   Token: access token in localStorage (try/catch). A 401 calls
   /auth/refresh once with the stored token (the API accepts an expired
   one) and retries the call; if refresh fails, sign out → login.html.
   A 403 (suspended / pending) shows the API's message and signs out.
   ========================================================= */
window.Ratel = window.Ratel || {};

(function (M) {
  'use strict';

  var TOKEN = 'ratel:token', ME = 'ratel:me', FLASH = 'ratel:flash';
  var DOWN = 'السيرفر مش متاح دلوقتي. جرّب كمان شوية.';

  /* ---------- storage (never throws) ---------- */
  function get(k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } }
  function set(k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} }
  function del(k, s) { try { (s ? sessionStorage : localStorage).removeItem(k); } catch (e) {} }

  /* the live API (change this one line when the domain is ready) */
  var LIVE_API = 'https://179-198-215-56.sslip.io/api/v1';

  function base() {
    var h = location.hostname;
    if (window.RATEL_API) return String(window.RATEL_API).replace(/\/+$/, '');
    if (h === 'localhost' || h === '127.0.0.1') return 'http://localhost:8085/api/v1';
    return LIVE_API;
  }

  function ApiError(status, body, extra) {
    var e = new Error((body && body.message) || DOWN);
    e.status = status; e.body = body || {}; e.errors = (body && body.errors) || {}; e.code = body && body.code;
    if (extra) for (var k in extra) e[k] = extra[k];
    return e;
  }

  /* ---------- session ---------- */
  function clear() { del(TOKEN); del('ratel:exp'); del(ME, true); del('ratel:look', true); }
  function keep(r) {                       /* a token answer: save the token */
    set(TOKEN, r.access_token);
    if (r.user) set(ME, JSON.stringify(r.user), true);
  }
  function flash(msg) { set(FLASH, msg, true); }
  function takeFlash() { var m = get(FLASH, true); del(FLASH, true); return m; }
  function toLogin(msg) {
    if (msg) flash(msg);
    clear();
    if (!/login\.html$/.test(location.pathname)) location.href = 'login.html';
  }

  var refreshing = null;
  function refresh() {
    if (!refreshing) {
      refreshing = send('POST', '/auth/refresh', null, { auth: true, noRetry: true }).then(function (r) {
        if (!r || !r.access_token) throw ApiError(401, {});
        keep(r);
        return r.access_token;
      }).then(function (t) { refreshing = null; return t; }, function (e) { refreshing = null; throw e; });
    }
    return refreshing;
  }

  /* ---------- request ---------- */
  function send(method, path, body, o) {
    o = o || {};
    var b = base();
    if (!b) return Promise.reject(ApiError(0, { message: DOWN }, { offline: true }));
    var headers = { 'Accept': 'application/json' }, init = { method: method, headers: headers };
    if (o.auth !== false && get(TOKEN)) headers['Authorization'] = 'Bearer ' + get(TOKEN);
    if (body instanceof FormData) init.body = body;
    else if (body) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
    return fetch(b + path, init).then(function (res) {
      return res.text().then(function (t) {
        var json = null; try { json = t ? JSON.parse(t) : null; } catch (e) {}
        if (res.ok) return json;
        throw ApiError(res.status, json || {});
      });
    }, function () { throw ApiError(0, { message: DOWN }, { offline: true }); });
  }

  /* On a 401: refresh once with the stored token, retry the call once. If the refresh fails → login.
     A refresh that never reached the server (offline) keeps the session: the call just fails as offline. */
  function request(method, path, body, o) {
    o = o || {};
    var used = get(TOKEN);
    return send(method, path, body, o).catch(function (e) {
      if (o.auth === false) throw e;                         /* login: errors go to the form */
      if (e.status === 401 && !o.noRetry && used) {
        var now = get(TOKEN);
        /* another call already renewed the token while this one was in flight: just retry with it */
        var renewed = now && now !== used ? Promise.resolve() : refresh();
        return renewed.then(function () { return send(method, path, body, o); }, function (re) {
          if (re && (re.offline || re.status === 0)) throw re;
          toLogin(re && re.status === 403 ? re.message : 'خلصت الجلسة، سجّل دخولك تاني.');
          throw re;
        }).catch(function (e2) {
          if (e2 && e2.status === 401) toLogin('خلصت الجلسة، سجّل دخولك تاني.');
          throw e2;
        });
      }
      if (e.status === 401) { toLogin('سجّل دخولك الأول.'); throw e; }
      if (e.status === 403 && (e.code === 'suspended' || e.code === 'pending_review')) {
        send('POST', '/auth/logout', null, { noRetry: true }).catch(function () {});
        toLogin(e.message);
        throw e;
      }
      throw e;
    });
  }

  /* every page of a paginated list (a few at most) */
  function all(path, maxPages) {
    var out = [], sep = path.indexOf('?') === -1 ? '?' : '&';
    function page(n) {
      return request('GET', path + sep + 'page=' + n).then(function (r) {
        out = out.concat(r.data || []);
        var last = (r.meta && r.meta.last_page) || 1;
        return n < last && n < (maxPages || 4) ? page(n + 1) : out;
      });
    }
    return page(1);
  }

  var Api = {
    base: base,
    token: function () { return get(TOKEN); },
    me: function () { try { return JSON.parse(get(ME, true) || 'null'); } catch (e) { return null; } },
    get: function (p) { return request('GET', p); },
    post: function (p, b) { return request('POST', p, b || null); },
    all: all,
    takeFlash: takeFlash,
    toLogin: toLogin,

    /* the account saved at login, or fetched from /auth/me (also refreshes it) */
    loadMe: function () {
      if (!get(TOKEN)) { toLogin(); return Promise.reject(ApiError(401, {})); }
      return request('GET', '/auth/me').then(function (r) { set(ME, JSON.stringify(r.data), true); return r.data; });
    },

    login: function (data) {
      return request('POST', '/auth/login', data, { auth: false }).then(function (r) {
        keep(r);
        return r.user;
      });
    },
    /* own password (the whole family for a guardian/child); the answer carries a fresh token */
    changePassword: function (data) {
      return request('POST', '/auth/password', data).then(function (r) { if (r && r.access_token) keep(r); return r; });
    },
    logout: function () {
      var done = function () { clear(); };
      if (!get(TOKEN)) return Promise.resolve(done());
      return send('POST', '/auth/logout', null, { noRetry: true }).then(done, done);
    },
    /* where each role lands */
    home: function (u) { return u && (u.roles || []).indexOf('teacher') !== -1 ? 'teacher.html' : 'student.html'; },
    isTeacher: function (u) { return !!u && (u.roles || []).indexOf('teacher') !== -1; }
  };
  M.Api = Api;

  /* ---------- Arabic numbers and times (the browser's own time zone) ---------- */
  var AR = '٠١٢٣٤٥٦٧٨٩';
  var WD = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MO = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function ar(n) { return String(n).replace(/\d/g, function (d) { return AR[d]; }); }
  function D(x) { return x instanceof Date ? x : new Date(x); }       /* «…Z» ISO strings become local Dates */
  function time(x) { var d = D(x), h = d.getHours(), m = d.getMinutes(); return ar((h % 12) || 12) + ':' + ar(String(m).padStart(2, '0')) + (h < 12 ? ' ص' : ' م'); }
  function dayName(x) {
    var d = D(x), t = new Date(); t.setHours(0, 0, 0, 0);
    var diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - t) / 864e5);
    return diff === 0 ? 'اليوم' : diff === 1 ? 'غدًا' : diff === -1 ? 'أمس' : WD[d.getDay()];
  }
  function date(x) { var d = D(x); return dayName(d) + ' ' + ar(d.getDate()) + ' ' + MO[d.getMonth()]; }
  function when(x) { return dayName(x) + ' — ' + time(x); }
  function money(n) { return ar(Math.round(n).toLocaleString('en-US')).replace(/,/g, '٬'); }
  function num(n, dec) { var s = dec ? Number(n).toFixed(dec) : String(Math.round(n)); return ar(s).replace('.', '٫'); }
  function since(x) {
    var h = Math.round((Date.now() - D(x)) / 36e5);
    return h < 1 ? 'الآن' : h < 24 ? 'منذ ' + ar(h) + (h <= 10 ? ' ساعات' : ' ساعة') : 'منذ ' + ar(Math.round(h / 24)) + ' يوم';
  }
  function slotTime(hhmm) { var p = String(hhmm).split(':'); return time(new Date(2026, 0, 4, +p[0], +p[1])); }
  var CUR = { EGP: 'ج.م', SAR: 'ر.س', AED: 'د.إ', KWD: 'د.ك', QAR: 'ر.ق', USD: '$' };
  M.currency = function (code) { return CUR[code] || code || ''; };
  M.fmt = { ar: ar, time: time, date: date, when: when, day: dayName, money: money, num: num, since: since, slotTime: slotTime, WD: WD };

  /* the 114 surahs in order (the report asks «من سورة … إلى سورة …») */
  M.SURAHS = ['الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام', 'الأعراف', 'الأنفال', 'التوبة', 'يونس', 'هود', 'يوسف', 'الرعد', 'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف', 'مريم', 'طه',
    'الأنبياء', 'الحج', 'المؤمنون', 'النور', 'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم', 'لقمان', 'السجدة', 'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر', 'غافر',
    'فصلت', 'الشورى', 'الزخرف', 'الدخان', 'الجاثية', 'الأحقاف', 'محمد', 'الفتح', 'الحجرات', 'ق', 'الذاريات', 'الطور', 'النجم', 'القمر', 'الرحمن', 'الواقعة', 'الحديد', 'المجادلة', 'الحشر', 'الممتحنة',
    'الصف', 'الجمعة', 'المنافقون', 'التغابن', 'الطلاق', 'التحريم', 'الملك', 'القلم', 'الحاقة', 'المعارج', 'نوح', 'الجن', 'المزمل', 'المدثر', 'القيامة', 'الإنسان', 'المرسلات', 'النبأ', 'النازعات', 'عبس',
    'التكوير', 'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق', 'الأعلى', 'الغاشية', 'الفجر', 'البلد', 'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق', 'القدر', 'البينة', 'الزلزلة', 'العاديات',
    'القارعة', 'التكاثر', 'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون', 'النصر', 'المسد', 'الإخلاص', 'الفلق', 'الناس'];

  /* ---------- loading / error boxes (same look as the existing .empty) ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  M.esc = M.esc || esc;
  M.ui = {
    loading: function (msg) { return '<div class="empty"><svg><use href="#i-clock"/></svg>' + esc(msg || 'جارٍ التحميل…') + '</div>'; },
    empty: function (msg) { return '<div class="empty"><svg><use href="#i-check-circle"/></svg>' + esc(msg) + '</div>'; },
    /* an error with a retry button: bind it with M.ui.onRetry(box, fn) */
    error: function (msg) {
      return '<div class="empty"><svg><use href="#i-alert"/></svg>' + esc(msg || 'حصلت مشكلة. جرّب تاني.') +
        '<button type="button" class="btn btn--soft" data-retry style="margin-top:12px">حاول تاني</button></div>';
    },
    onRetry: function (box, fn) {
      box.addEventListener('click', function (e) { if (e.target.closest('[data-retry]')) fn(); });
    },
    msg: function (e) {
      if (!e) return 'حصلت مشكلة. جرّب تاني.';
      if (e.offline || e.status === 0) return DOWN;
      if (e.status === 429) return 'محاولات كتير، استنى شوية وجرّب تاني.';
      if (e.status >= 500) return 'في مشكلة عندنا، جرّب كمان شوية.';
      return e.message || 'حصلت مشكلة. جرّب تاني.';
    }
  };
})(window.Ratel);
