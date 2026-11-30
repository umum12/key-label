'use strict';
/* Splash screen → Loading screen → Beranda.
   app.js melaporkan tahap persiapan lewat window.KLGBoot (set / ready);
   tampilan tetap halus dengan durasi minimum, dan selalu selesai walau ada yang gagal. */
(function () {
  var boot = document.getElementById('boot');
  if (!boot) return;

  var body = document.body;
  var meta = document.querySelector('meta[name="theme-color"]');
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }

  var SPLASH_MS = reduce ? 500 : 1500;     // lama splash screen
  var LOAD_MIN_MS = reduce ? 500 : 1400;   // lama minimum layar loading
  var LOAD_MAX_MS = 7000;                  // batas maksimum (jaga-jaga)

  var STATUS = [
    [0, 'Menyiapkan Aplikasi...'],
    [30, 'Memuat font...'],
    [60, 'Memuat pengaturan...'],
    [90, 'Hampir selesai...'],
    [100, 'Siap digunakan']
  ];

  var elStatus = document.getElementById('bootStatus');
  var elBar = document.getElementById('bootBar');
  var elBarWrap = document.getElementById('bootBarWrap');
  var elPct = document.getElementById('bootPct');
  var elLoad = document.getElementById('bootLoad');

  var target = 0, isReady = false, shown = 0, tLoad = 0, finished = false, lastStatus = -1;

  function setTheme(c) { if (meta) meta.setAttribute('content', c); }
  setTheme('#1d4ed8');

  window.KLGBoot = {
    set: function (p) { if (p > target) target = Math.min(p, 95); },
    ready: function () { isReady = true; target = 100; }
  };

  function paint() {
    var v = Math.max(0, Math.min(100, shown));
    elBar.style.transform = 'scaleX(' + (v / 100) + ')';
    elPct.textContent = Math.round(v) + '%';
    elBarWrap.setAttribute('aria-valuenow', String(Math.round(v)));
    var idx = 0;
    for (var i = 0; i < STATUS.length; i++) { if (v >= STATUS[i][0]) idx = i; }
    if (idx !== lastStatus) {
      lastStatus = idx;
      elStatus.textContent = STATUS[idx][1];
      elStatus.classList.remove('swap');
      void elStatus.offsetWidth;
      elStatus.classList.add('swap');
    }
  }

  function finish() {
    if (finished) return;
    finished = true;
    shown = 100; paint();
    setTimeout(function () {
      setTheme('#ffffff');
      body.classList.remove('booting');
      body.classList.add('app-in');
      boot.classList.add('boot-out');
      setTimeout(function () {
        if (boot.parentNode) boot.parentNode.removeChild(boot);
        body.classList.remove('app-in');
      }, 1300);
    }, reduce ? 80 : 380);
  }

  function loop(now) {
    if (finished) return;
    if (!tLoad) tLoad = now;
    var el = now - tLoad;
    var timeCap = Math.min(1, el / LOAD_MIN_MS) * 100;
    var limit = Math.min(isReady ? 100 : target, timeCap);
    if (el > LOAD_MAX_MS) limit = 100;
    if (shown < limit) shown += Math.max(0.35, (limit - shown) * 0.1);
    if (shown > limit) shown = limit;
    paint();
    if (shown >= 99.5 && (isReady || el > LOAD_MAX_MS) && el >= LOAD_MIN_MS) { finish(); return; }
    requestAnimationFrame(loop);
  }

  // splash → loading
  setTimeout(function () {
    boot.classList.add('phase-load');
    elLoad.setAttribute('aria-hidden', 'false');
    paint();
    requestAnimationFrame(loop);
  }, SPLASH_MS);

  // jaring pengaman bila aplikasi tidak pernah siap
  setTimeout(finish, SPLASH_MS + LOAD_MAX_MS + 1500);
})();
