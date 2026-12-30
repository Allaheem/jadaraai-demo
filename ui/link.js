// JadarAI screens, part 2: how the screens reach the system.
// With a server: HTTP. On the demo link there is no server, so the same core runs in the page on a database kept in this browser.
(function () {
'use strict';
const UI = window.UI, C = window.JCORE;
const bytes64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(f); });
UI.readFile = async (f) => { if (f.size > C.MAX_FILE) throw { en: 'The file is larger than 10 MB', ar: 'الملف أكبر من 10 ميغا' }; return { name: f.name, data: await bytes64(f) }; };
const fail = (r) => { const e = r.body && r.body.error ? r.body.error : { en: 'No connection to the system', ar: 'ما في اتصال بالنظام' }; throw Object.assign(new Error(e.en), e, { status: r.status }); };

// ---------- server ----------
const server = () => {
  let stream = null;
  const call = async (portal, path, body) => { let res; try { res = await fetch('api/' + path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-JadarAI': '1', ...(portal ? { 'X-Portal': portal } : {}) }, body: JSON.stringify(body || {}) }); } catch { fail({ status: 0 }); } const r = { status: res.status, body: await res.json().catch(() => null) }; if (!res.ok) fail(r); return r.body; };
  return {
    server: true, call, signed: async () => (await (await fetch('api/hello', { credentials: 'same-origin' })).json()).portals,
    file: (portal, id, name, down) => { const u = `api/file/${encodeURIComponent(id)}?portal=${portal}${down ? '&download=1' : ''}`; if (down) UI.save(u, name); else window.open(u, '_blank', 'noopener'); },
    listen: (portal, fn, out) => { if (stream) stream.close(); if (!portal) { stream = null; return; } stream = new EventSource(`api/events?portal=${portal}`); stream.onmessage = (e) => fn(JSON.parse(e.data)); stream.addEventListener('out', out); },
  };
};

// ---------- this browser ----------
const build = document.documentElement.dataset.build, stamp = (src) => (build ? `${src}?v=${build}` : src); // set by tools/demo.js
const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = stamp(src); s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.appendChild(s); });
const VERSION = 'v3';
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('jadarai', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = async (mode, fn) => { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(q && q.result); }; t.onerror = () => { d.close(); no(t.error); }; }); };
const local = async () => {
  await script('engine/sql-wasm.js'); await script('engine/engine.js'); try { localStorage.removeItem('jai_demo_log_v1'); } catch { /* storage is off */ }
  const make = window.initSqlJs; let SQL = null, inner = null, seen = 0; const cache = new Map(), clean = (p) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? +v : v)), bad = () => cache.clear();
  const saved = await kv('readonly', (s) => s.get(VERSION)).catch(() => null);
  // The engine and the screens share one connection; another tab's changes replace what is inside it.
  class Shared { constructor() { inner = saved ? new SQL.Database(saved.bytes) : new SQL.Database(); seen = saved ? saved.n : 0; } exec(...a) { bad(); return inner.exec(...a); } prepare(s) { return inner.prepare(s); } getRowsModified() { return inner.getRowsModified(); } close() {} }
  window.initSqlJs = async (o) => { SQL = await make(o); return { Database: Shared }; };
  await window.JadarEngine.init(stamp('engine/sql-wasm.wasm'));
  const st = (sql) => { let q = cache.get(sql); if (!q) { q = inner.prepare(sql); cache.set(sql, q); } return q; };
  const db = {
    all: (sql, ...p) => { const q = st(sql), o = []; q.bind(clean(p)); while (q.step()) o.push(q.getAsObject()); q.reset(); return o; }, get: (sql, ...p) => { const q = st(sql); q.bind(clean(p)); const r = q.step() ? q.getAsObject() : undefined; q.reset(); return r; },
    run: (sql, ...p) => { const q = st(sql); q.run(clean(p)); return { changes: inner.getRowsModified(), id: inner.exec('SELECT last_insert_rowid()')[0].values[0][0] }; }, exec: (sql) => { bad(); inner.exec(sql); },
  };
  const E = window.JadarEngine, engine = { handle: E.handle, signInAs: E.signInAs, getTool: E.getTool, fileText: async (id) => { try { return await (await fetch(E.fileUrl(id))).text(); } catch { return null; } } };
  C.migrate(db); const app = new C.App({ db, engine, demo: true }), air = 'BroadcastChannel' in window ? new BroadcastChannel('jadarai') : null;
  const save = async () => { bad(); const bytes = inner.export(), n = seen + 1; await kv('readwrite', (s) => { s.put({ n, bytes }, VERSION); s.put(n, VERSION + 'n'); }); seen = n; };
  const fresh = async () => { const n = await kv('readonly', (s) => s.get(VERSION + 'n')).catch(() => null); if (n && n !== seen) { const d = await kv('readonly', (s) => s.get(VERSION)); bad(); const old = inner; inner = new SQL.Database(d.bytes); seen = d.n; old.close(); } };
  const lock = (fn) => (navigator.locks ? navigator.locks.request('jadarai-db', fn) : fn());
  if (!saved) await lock(save).catch(() => {});
  const tok = (p, v) => { const k = 'jadarai_' + p; try { if (v === undefined) return localStorage.getItem(k); if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { mem[k] = v; } return mem[k]; }, mem = {};
  const run = (portal, path, body) => lock(async () => { await fresh(); const r = await app.handle({ path, body, portal, token: portal ? tok(portal) : null, agent: UI.L('This browser', 'هاد المتصفح') }); if (r.token !== undefined) tok(portal, r.token); if (/^(op|login|logout|chat)/.test(path)) await save().catch(() => UI.toast({ en: 'This browser does not allow saving, so changes stay until you close the page', ar: 'المتصفح ما بسمح بالحفظ، فالتغييرات بتضل لحد ما تسكّر الصفحة' })); return r; });
  let hear = null; app.listeners.add((e) => { if (air) air.postMessage(e); }); if (air) air.onmessage = (m) => { if (hear) hear({ mine: false, told: m.data.keys.some((k) => hear.box.includes(k)) }); };
  return {
    server: false, demo: true, call: async (portal, path, body) => { const r = await run(portal, path, body); if (r.status !== 200) fail(r); return r.body; },
    signed: async () => ['admin', 'faculty', 'student'].filter((p) => app.who(tok(p), p)),
    file: async (portal, id, name, down) => { const r = await run(portal, 'file/' + encodeURIComponent(id)); if (!r.file) fail(r); const u = URL.createObjectURL(new Blob([r.file.bytes], { type: r.file.mime })); if (down || !/^(image\/(png|jpe?g|gif|webp)|application\/pdf|text\/|audio\/|video\/)/.test(r.file.mime)) UI.save(u, r.file.name); else window.open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 60000); },
    listen: (portal, fn) => { hear = portal ? fn : null; if (hear) hear.box = UI.S ? C.inbox(UI.S.user) : []; },
    reset: async () => { await kv('readwrite', (s) => { s.delete(VERSION); s.delete(VERSION + 'n'); }); ['admin', 'faculty', 'student'].forEach((p) => tok(p, '')); location.reload(); },
  };
};
UI.connect = async () => { if (!build) try { const r = await fetch('api/hello', { credentials: 'same-origin' }); const h = r.ok ? await r.json() : {}; if (h.server) { UI.link = server(); UI.link.sample = h.sample; return UI.link; } } catch { /* no server here */ } return (UI.link = await local()); };
UI.save = (url, name) => { const a = document.createElement('a'); a.href = url; a.download = name || ''; document.body.appendChild(a); a.click(); a.remove(); };
UI.saveText = (name, text, mime) => { const u = URL.createObjectURL(new Blob([text], { type: mime || 'text/csv;charset=utf-8' })); UI.save(u, name); setTimeout(() => URL.revokeObjectURL(u), 20000); };
})();
