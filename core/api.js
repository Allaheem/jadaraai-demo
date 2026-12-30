// JadarAI core, part 13: one door to the system. The server answers HTTP with it; the browser demo calls it directly.
(function (g) {
'use strict';
const C = g.JCORE, stop = C.stop;
const DAYS_IDLE = 7;

C.App = class {
  constructor({ db, engine, demo }) { this.db = db; this.demo = !!demo; this.assistant = new C.Assistant({ db, engine }); this.fails = new Map(); this.listeners = new Set(); }

  // ---------- sign in ----------
  signIn({ portal, username, password, code }, agent) {
    const name = String(username || '').trim().toLowerCase(), key = portal + ':' + name, now = +C.clock(), f = this.fails.get(key) || { n: 0, until: 0 };
    if (now < f.until) stop(`Too many attempts. Try again in ${Math.ceil((f.until - now) / 1000)} seconds`, `محاولات كثيرة. جرّب بعد ${Math.ceil((f.until - now) / 1000)} ثانية`, 429);
    const u = this.db.get('SELECT * FROM users WHERE username=?', name);
    if (!u || !C.verifyPassword(String(password || ''), u.password_hash)) { f.n++; if (f.n >= 5) { f.until = now + 30000 * 2 ** Math.min(5, f.n - 5); } if (this.fails.size > 5000) this.fails.clear(); this.fails.set(key, f); stop('Wrong username or password', 'اسم المستخدم أو كلمة المرور غلط', 401); }
    if (!u.active) stop('This account is stopped. Contact the system administrator', 'الحساب موقوف. تواصل مع مدير النظام', 403);
    if (u.role !== portal) stop(`This account belongs to the platform: ${C.PORTALS[u.role].en}`, `هاد الحساب تابع لمنصة: ${C.PORTALS[u.role].ar}`, 403);
    if (u.totp_on && !C.totpOk(u.totp, code)) { if (code) { f.n++; if (f.n >= 5) f.until = now + 30000 * 2 ** Math.min(5, f.n - 5); this.fails.set(key, f); } const e = new C.Stop(code ? 'The code is not right' : 'Write the code from your authenticator app', code ? 'الكود غلط' : 'اكتب الكود من تطبيق المصادقة', 401); e.need = 'code'; throw e; }
    this.fails.delete(key); const token = C.randomHex(32), at = C.stamp();
    C.tx(this.db, () => { this.db.run('INSERT INTO sessions (id,user_id,portal,created_at,seen_at,agent) VALUES (?,?,?,?,?,?)', C.sha256(token), u.id, portal, at, at, String(agent || '').slice(0, 80)); this.db.run('UPDATE users SET last_login=? WHERE id=?', at, u.id); const p = C.person(this.db, u); C.context(this.db, p, 'login').log('Signed in', 'تسجيل دخول', { entity: 'user:' + u.id }); C.sealAudit(this.db); });
    return token;
  }
  who(token, portal) {
    if (!token) return null; const id = C.sha256(String(token)), s = this.db.get('SELECT * FROM sessions WHERE id=? AND portal=? AND revoked=0', id, portal); if (!s) return null;
    const now = C.stamp(); if (s.seen_at < C.stamp(new Date(+C.clock() - DAYS_IDLE * 864e5))) { this.db.run('UPDATE sessions SET revoked=1 WHERE id=?', id); return null; }
    const u = this.db.get('SELECT * FROM users WHERE id=? AND active=1', s.user_id); if (!u) return null;
    if (s.seen_at.slice(0, 16) !== now.slice(0, 16)) this.db.run('UPDATE sessions SET seen_at=? WHERE id=?', now, id);
    return { ...C.person(this.db, u), session: id };
  }

  emit(e) { this.listeners.forEach((f) => { try { f(e); } catch { /* a closed connection */ } }); }
  changed(user, r) { if (r) this.emit({ by: user?.session || null, op: r.op, keys: r.toldKeys }); }

  // path: 'login', 'state', 'op/<name>', … → { status, body } or { status, file } or { status, body, token }
  async handle({ path, body = {}, token, portal, agent }) {
    try { return await this.route(String(path), body && typeof body === 'object' ? body : {}, token, portal, agent); } catch (e) {
      if (e instanceof C.Stop) return { status: e.code, body: { error: { en: e.en, ar: e.ar, ...(e.need ? { need: e.need } : {}) } } };
      if (typeof console !== 'undefined') console.error(path, e); return { status: 500, body: { error: { en: 'Something went wrong on our side. Nothing was changed.', ar: 'صار خطأ عندنا. ما تغيّر إشي.' } } };
    }
  }
  async route(path, body, token, portal, agent) {
    const [a, b, c] = path.split('/').map(decodeURIComponent), ok = (o, more) => ({ status: 200, body: o, ...more });
    if (!C.PAGES[portal] || portal === 'public') portal = null;
    if (a === 'login') { if (!portal) stop('Choose a platform', 'اختار المنصة'); const t = this.signIn({ ...body, portal }, agent); return ok({ ok: true }, { token: t }); }
    const user = portal ? this.who(token, portal) : null;
    if (a === 'logout') { if (user) this.db.run('UPDATE sessions SET revoked=1 WHERE id=?', user.session); return ok({ ok: true }, { token: '' }); }
    if (a === 'read') { const r = C.READS.get(b); if (!user && !(r && r.who.includes('guest'))) stop('Sign in first', 'سجّل دخولك أول', 401); return ok(C.look(this.db, user, b, body)); }
    if (a === 'op' && !user && C.OPS.get(b)?.who.includes('guest')) { const r = C.perform(this.db, { id: null, name: 'Applicant', role: 'guest' }, b, body); this.changed(null, r); return ok(strip(r)); }
    if (!user) stop('Sign in first', 'سجّل دخولك أول', 401);
    if (a === 'state') { const s = C.state(this.db, user); s.demo = this.demo; s.todo = C.insights(s); s.chats = this.assistant.list(user); return ok(s); }
    if (a === 'op') { const r = C.perform(this.db, user, b, body); this.changed(user, r); return ok(strip(r)); }
    if (a === 'file') { const f = C.fileFor(C.context(this.db, user, 'read'), b); return { status: 200, file: { name: f.name, mime: f.mime, bytes: f.data } }; }
    if (a === 'chat') {
      if (b === 'ask') return ok(await this.assistant.ask(user, body));
      if (b === 'open') return ok({ items: this.assistant.open(user, c) });
      if (b === 'remove') return ok(this.assistant.remove(user, c));
      if (b === 'confirm' || b === 'cancel') { const r = this.assistant.confirm(user, c, b === 'confirm', body.lang === 'en' ? 'en' : 'ar'); this.changed(user, r.result); return ok({ card: r.card, result: r.result ? strip(r.result) : null }); }
    }
    return stop('Not found', 'غير موجود', 404);
  }
};
const strip = ({ toldKeys, ...r }) => r; // who exactly was told stays on the server; the screen gets the counts
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
