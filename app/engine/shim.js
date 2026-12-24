// Demo link: answers the app's /api calls in the browser, with the app's own engine and data (no server needed).
(function () {
  var here = document.currentScript.src.replace(/[^/]*$/, '');
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = here + src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  var ready = load('sql-wasm.js').then(function () { return load('engine.js'); }).then(function () { return window.JadarEngine.init(here + 'sql-wasm.wasm'); });
  var realFetch = window.fetch.bind(window);
  window.fetch = async function (u, o) {
    o = o || {};
    if (typeof u === 'string' && u.indexOf('/api') === 0) {
      await ready;
      var url = new URL(u, location.href), headers = o.headers || {};
      var r = await window.JadarEngine.handle(o.method || 'GET', url.pathname.slice(4), o.body ? JSON.parse(o.body) : undefined, headers['X-Portal'] || document.body.dataset.portal);
      return new Response(JSON.stringify(r.body === undefined ? {} : r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } });
    }
    return realFetch(u, o);
  };
  // Inside Claude, a message the programmed assistant does not understand can go to Claude.
  (async function () { try { var s = await (window.claude && window.claude.use && window.claude.use('sample')); if (s) window.__jaiSample = function (p) { return s(p, { modelTier: 'quick' }); }; } catch (e) {} })();
  // Demo note and data reset.
  function badge() {
    var side = document.querySelector('#side .brand'), old = document.getElementById('jai-demo');
    if (old && (!side || side.nextSibling === old)) return;
    if (old) old.remove();
    var ar = (localStorage.getItem('jai_lang') || 'ar') !== 'en';
    var b = document.createElement('button'); b.id = 'jai-demo'; b.type = 'button';
    b.textContent = ar ? 'نسخة عرض · إعادة البيانات' : 'Demo · reset data';
    b.title = ar ? 'بيانات تجريبية محفوظة على جهازك فقط. اضغط مرتين لإرجاعها لأولها.' : 'Demo data kept on this device only. Press twice to restore it.';
    b.onclick = function () {
      if (b.dataset.sure) { window.JadarEngine && window.JadarEngine.reset(); location.reload(); return; }
      b.dataset.sure = 1; b.textContent = ar ? 'متأكد؟ اضغط مرة ثانية' : 'Sure? Press again';
      setTimeout(function () { delete b.dataset.sure; b.textContent = ar ? 'نسخة عرض · إعادة البيانات' : 'Demo · reset data'; }, 4000);
    };
    if (side) { b.className = 'in-side'; side.after(b); } else document.body.appendChild(b);
  }
  new MutationObserver(badge).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', badge);
})();
