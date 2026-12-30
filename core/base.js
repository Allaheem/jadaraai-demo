// JadarAI core, part 1: the operation registry and everything an operation needs
// (permission check, input check, transaction, notifications, audit trail).
// The same files run inside the server (Node) and inside the browser demo, so there is one copy of every rule.
(function (g) {
'use strict';
const C = g.JCORE = g.JCORE || {};

// ---------- text, errors, dates ----------
const T = C.T = (en, ar) => ({ en, ar: ar ?? en });
class Stop extends Error { constructor(en, ar, code) { super(en); this.en = en; this.ar = ar ?? en; this.code = code || 422; } }
C.Stop = Stop;
const stop = C.stop = (en, ar, code) => { throw new Stop(en, ar, code); };

C.clock = () => new Date();
const two = (n) => String(n).padStart(2, '0');
const ymd = C.ymd = (off = 0, from) => { const d = new Date(from || C.clock()); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
// The database keeps UTC times ("2026-12-30 09:15:00"); screens show local time.
C.stamp = (d) => (d || C.clock()).toISOString().slice(0, 19).replace('T', ' ');
C.local = (s) => { if (!s) return ''; const t = String(s); if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(t)) return t.slice(0, 16); const d = new Date(t.replace(' ', 'T') + 'Z'); return ymd(0, d) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
C.DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
C.addDays = (date, n) => ymd(n, new Date(date + 'T12:00:00'));
const DAY_AR = { Sun: 'الأحد', Mon: 'الاثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس', Fri: 'الجمعة', Sat: 'السبت' };
C.daysAr = (days) => days.split(',').map((d) => DAY_AR[d] || d).join(' و');
C.weekday = (date) => C.DAYS[new Date(date + 'T12:00:00').getDay()];

// Counted nouns: "one student / 3 students", and Arabic's own forms for one, two, three to ten and more.
const NOUN = {
  student: ['students', 'طالب واحد', 'طالبين', 'طلاب', 'طالب'], request: ['requests', 'طلب واحد', 'طلبين', 'طلبات', 'طلب'], section: ['sections', 'شعبة وحدة', 'شعبتين', 'شعب', 'شعبة'], mark: ['marks', 'علامة وحدة', 'علامتين', 'علامات', 'علامة'], course: ['courses', 'مادة وحدة', 'مادتين', 'مواد', 'مادة'],
  lecture: ['lectures', 'محاضرة وحدة', 'محاضرتين', 'محاضرات', 'محاضرة'], installment: ['installments', 'قسط واحد', 'قسطين', 'أقساط', 'قسط'], question: ['questions', 'سؤال واحد', 'سؤالين', 'أسئلة', 'سؤال'], person: ['people', 'شخص واحد', 'شخصين', 'أشخاص', 'شخص'], absence: ['absences', 'غياب واحد', 'غيابين', 'غيابات', 'غياب'], day: ['days', 'يوم واحد', 'يومين', 'أيام', 'يوم'],
  clearance: ['clearances', 'براءة ذمة وحدة', 'براءتين ذمة', 'براءات ذمة', 'براءة ذمة'], sheet: ['grade sheets', 'كشف علامات واحد', 'كشفين علامات', 'كشوف علامات', 'كشف علامات'], hour: ['hours', 'ساعة وحدة', 'ساعتين', 'ساعات', 'ساعة'], application: ['applications', 'طلب التحاق واحد', 'طلبين التحاق', 'طلبات التحاق', 'طلب التحاق'], excuse: ['excuses', 'عذر واحد', 'عذرين', 'أعذار', 'عذر'], makeup: ['make-up exams', 'امتحان تعويضي واحد', 'امتحانين تعويضيين', 'امتحانات تعويضية', 'امتحان تعويضي'],
  leave: ['leave requests', 'طلب إجازة واحد', 'طلبين إجازة', 'طلبات إجازة', 'طلب إجازة'], submission: ['submissions', 'تسليم واحد', 'تسليمين', 'تسليمات', 'تسليم'], account: ['accounts', 'حساب واحد', 'حسابين', 'حسابات', 'حساب'], exam: ['exams', 'امتحان واحد', 'امتحانين', 'امتحانات', 'امتحان'], plan: ['plans', 'خطة وحدة', 'خطتين', 'خطط', 'خطة'], correction: ['grade corrections', 'طلب تعديل علامة واحد', 'طلبين تعديل علامة', 'طلبات تعديل علامة', 'طلب تعديل علامة'], minute: ['minutes', 'دقيقة وحدة', 'دقيقتين', 'دقائق', 'دقيقة'], file: ['files', 'ملف واحد', 'ملفين', 'ملفات', 'ملف'], result: ['results', 'نتيجة وحدة', 'نتيجتين', 'نتائج', 'نتيجة'], semester: ['semesters', 'فصل واحد', 'فصلين', 'فصول', 'فصل'], button: ['buttons', 'زر واحد', 'زرين', 'أزرار', 'زر'], person2: ['people', 'واحد', 'اثنين', '', ''],
};
const ONE = { person: 'person', person2: 'person', sheet: 'grade sheet', leave: 'leave request', makeup: 'make-up exam', correction: 'grade correction' };
C.nEn = (n, k) => `${n} ${n === 1 ? ONE[k] || k : NOUN[k][0]}`;
C.nAr = (n, k) => { const f = NOUN[k], r = n % 100; return n === 1 ? f[1] : n === 2 ? f[2] : r >= 3 && r <= 10 ? `${n} ${f[3]}` : `${n} ${f[4]}`; };

// ---------- SHA-256 (small, synchronous, works everywhere) ----------
const K = []; { let n = 2; while (K.length < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) K.push((Math.pow(n, 1 / 3) * 4294967296) | 0); n++; } }
const H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const bytesOf = (s) => (typeof s === 'string' ? new TextEncoder().encode(s) : s);
function shaBytes(input) {
  const m = bytesOf(input), l = m.length, n = ((l + 8) >> 6) + 1, b = new Uint8Array(n * 64); b.set(m); b[l] = 0x80;
  const dv = new DataView(b.buffer); dv.setUint32(n * 64 - 8, Math.floor(l / 536870912)); dv.setUint32(n * 64 - 4, (l << 3) >>> 0);
  const h = H0.map((x) => x | 0), w = new Int32Array(64), rot = (x, r) => (x >>> r) | (x << (32 - r));
  for (let o = 0; o < b.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7] + (rot(c, 17) ^ rot(c, 19) ^ (c >>> 10))) | 0; }
    let [a, q, c, d, e, f, j, k] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & j)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & q) ^ (a & c) ^ (q & c))) | 0;
      k = j; j = f; f = e; e = (d + t1) | 0; d = c; c = q; q = a; a = (t1 + t2) | 0;
    }
    [a, q, c, d, e, f, j, k].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  const out = new Uint8Array(32); h.forEach((v, i) => new DataView(out.buffer).setInt32(i * 4, v)); return out;
}
const hex = (u) => Array.from(u, (x) => x.toString(16).padStart(2, '0')).join('');
C.sha256 = (s) => hex(shaBytes(s));
C.hmac = (key, msg) => {
  let k = bytesOf(key); if (k.length > 64) k = shaBytes(k);
  const a = new Uint8Array(64).fill(0x36), b = new Uint8Array(64).fill(0x5c); k.forEach((x, i) => { a[i] ^= x; b[i] ^= x; });
  const m = bytesOf(msg), i1 = new Uint8Array(64 + m.length); i1.set(a); i1.set(m, 64);
  const o1 = new Uint8Array(96); o1.set(b); o1.set(shaBytes(i1), 64); return hex(shaBytes(o1));
};
C.random = (n = 16) => { const u = new Uint8Array(n); g.crypto.getRandomValues(u); return u; };
C.randomHex = (n = 16) => hex(C.random(n));
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, so codes can be read aloud
C.code = (prefix, n = 6) => prefix + Array.from(C.random(n), (b) => ALPHA[b % 32]).join('');
C.b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return g.btoa(s); };
C.unb64 = (s) => { const bin = g.atob(String(s).replace(/^data:[^,]*,/, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
// Passwords. The server replaces hashPassword with scrypt; the browser demo uses a salted, repeated HMAC.
C.hashPassword = (pw) => { const salt = C.randomHex(8); return 'hmac:' + salt + ':' + stretch(pw, salt); };
const stretch = (pw, salt) => { let v = salt; for (let i = 0; i < 300; i++) v = C.hmac(pw, v); return v; };
C.verifyPassword = (pw, stored) => { const [k, a, b] = String(stored).split(':'); return k === 'plain' ? pw === String(stored).slice(6) : k === 'hmac' ? stretch(pw, a) === b : false; };
C.json = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

// ---------- the registry ----------
// Every button that changes something calls one of these. The description beside each operation is also the source
// of the system map (who may press it, what it needs, what it changes, who is told, where the result shows).
C.OPS = new Map();
C.op = (name, meta, fn) => { if (C.OPS.has(name)) throw new Error('Operation defined twice: ' + name); C.OPS.set(name, { name, in: {}, tells: [], shows: [], ...meta, fn }); };

// who: 'student' | 'faculty' | 'admin' (any administration role) | 'admin:registrar' …
C.can = (user, op) => { const o = typeof op === 'string' ? C.OPS.get(op) : op; if (!o || !user) return false; return o.who.some((w) => w === user.role || (user.role === 'admin' && w === 'admin:' + user.adminRole)); };

// Input rules: '!' required · id, text, long, int, num, date, time, bool, list, map, file · a|b|c fixed choices · int:1..40 range
const LIMIT = { id: 80, text: 200, long: 8000 };
C.checkInput = (op, input) => {
  const out = {}; const src = input && typeof input === 'object' ? input : {};
  for (const [k, rule0] of Object.entries(op.in)) {
    const need = rule0.includes('!'); const rule = rule0.replace('!', ''); let v = src[k];
    if (typeof v === 'string') v = v.trim();
    const empty = v == null || v === '' || (Array.isArray(v) && !v.length);
    const name = C.FIELD[k] || T(k);
    if (empty) { if (need) stop('Fill in: ' + name.en, 'عبّي الحقل: ' + name.ar); if (v !== undefined) out[k] = rule === 'long' || rule === 'text' ? '' : null; continue; }
    const [type, range] = rule.split(':');
    if (type.includes('|')) { if (!type.split('|').includes(String(v))) stop(`Not a valid choice for ${name.en}: ${v}`, `اختيار غير صحيح في ${name.ar}: ${v}`); out[k] = String(v); continue; }
    if (type === 'int' || type === 'num') {
      const n = Number(v); if (!Number.isFinite(n) || (type === 'int' && !Number.isInteger(n))) stop(`${name.en} must be a number`, `${name.ar} لازم يكون رقم`);
      if (range) { const [a, b] = range.split('..').map(Number); if (n < a || n > b) stop(`${name.en} must be between ${a} and ${b}`, `${name.ar} لازم يكون بين ${a} و ${b}`); }
      out[k] = n; continue;
    }
    if (type === 'date') { if (!/^\d{4}-\d\d-\d\d$/.test(v) || ymd(0, new Date(v + 'T12:00:00')) !== v) stop(`${name.en} is not a valid date`, `${name.ar}: التاريخ غير صحيح`); out[k] = v; continue; }
    if (type === 'time') { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) stop(`${name.en} is not a valid time`, `${name.ar}: الوقت غير صحيح`); out[k] = v; continue; }
    if (type === 'bool') { out[k] = v === true || v === 1 || v === '1' || v === 'true' || v === 'on'; continue; }
    if (type === 'list') { out[k] = Array.isArray(v) ? v : String(v).split(',').map((s) => s.trim()).filter(Boolean); continue; }
    if (type === 'map') { if (typeof v !== 'object') stop('Wrong data in ' + name.en, 'بيانات غير صحيحة في ' + name.ar); out[k] = v; continue; }
    if (type === 'file') { if (typeof v !== 'object' || !v.name) stop('Choose the file again', 'اختار الملف مرة ثانية'); out[k] = v; continue; }
    const s = String(v); if (s.length > (LIMIT[type] || 200)) stop(`${name.en} is too long`, `${name.ar}: النص طويل زيادة`); out[k] = s;
  }
  return out;
};

// ---------- running an operation ----------
C.context = (db, user, via) => {
  const x = {
    db, user, via: via || 'screen', all: db.all, get: db.get, run: db.run, told: { admin: 0, faculty: 0, student: 0 }, toldKeys: new Set(),
    now: C.stamp(), today: ymd(0),
    set: (k, d) => db.get('SELECT value FROM settings WHERE key=?', k)?.value ?? d,
    put: (k, v) => db.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, String(v)),
    // recipient: 'S:<student>', 'F:<instructor>', 'A' (all administration) or 'A:<role>'
    tell(to, en, ar, page) {
      db.run('INSERT INTO notifications (recipient,text,text_ar,page,created_at) VALUES (?,?,?,?,?)', to, en, ar ?? null, page ?? null, x.now);
      x.told[to[0] === 'A' ? 'admin' : to[0] === 'F' ? 'faculty' : 'student']++; x.toldKeys.add(to);
    },
    log(en, ar, more) { x.logged = true; const m = more || {}; db.run('INSERT INTO audit_log (at,user_id,actor,via,action,action_ar,op,entity,before,after) VALUES (?,?,?,?,?,?,?,?,?,?)', x.now, user.id ?? null, user.name, x.via, en, ar ?? null, x.op || null, m.entity ?? null, m.before == null ? null : typeof m.before === 'string' ? m.before : JSON.stringify(m.before), m.after == null ? null : typeof m.after === 'string' ? m.after : JSON.stringify(m.after)); },
    nextId(table, prefix, col = 'id') { const n = db.all(`SELECT ${col} v FROM ${table} WHERE ${col} LIKE ?`, prefix + '%').reduce((a, r) => Math.max(a, parseInt(String(r.v).slice(prefix.length), 10) || 0), 0); return prefix + (n + 1); },
  };
  return x;
};
let depth = 0;
C.tx = (db, fn) => {
  const sp = 'jsp' + depth; db.run(depth ? 'SAVEPOINT ' + sp : 'BEGIN IMMEDIATE'); depth++;
  try { const r = fn(); depth--; db.run(depth ? 'RELEASE ' + sp : 'COMMIT'); return r; } catch (e) { depth--; if (depth) { db.run('ROLLBACK TO ' + sp); db.run('RELEASE ' + sp); } else db.run('ROLLBACK'); throw e; }
};
C.perform = (db, user, name, input, via) => {
  const o = C.OPS.get(name); if (!o) stop('Unknown operation: ' + name, 'عملية غير معروفة: ' + name, 404);
  if (!C.can(user, o)) stop('This action belongs to: ' + C.whoText(o).en, 'هاي العملية من صلاحية: ' + C.whoText(o).ar, 403);
  const i = C.checkInput(o, input);
  return C.tx(db, () => {
    const x = C.context(db, user, via); x.op = name;
    let r = o.fn(x, i) || {}; if (r.en) r = { msg: r };
    if (!x.logged && !o.quiet) x.log(o.t[0], o.t[1]);
    C.sealAudit(db);
    return { ok: true, op: name, msg: r.msg || T('Done', 'تمّ'), data: r.data, next: r.next || o.next || null, told: x.told, toldKeys: [...x.toldKeys] };
  });
};
// Try an operation without keeping it: used to show the person a problem before they confirm.
C.dryRun = (db, user, name, input) => { const back = {}; try { C.tx(db, () => { back.r = C.perform(db, user, name, input, 'check'); throw back; }); } catch (e) { if (e !== back) throw e; } return back.r; };

// ---------- roles ----------
C.ROLES = {
  president: T('University president', 'رئيس الجامعة'), registrar: T('Registrar', 'القبول والتسجيل'), dean: T('Dean', 'العميد'), head: T('Department head', 'رئيس القسم'),
  finance: T('Finance', 'الشؤون المالية'), exams: T('Examinations unit', 'وحدة الامتحانات'), affairs: T('Student affairs', 'شؤون الطلبة'), sysadmin: T('System administrator', 'مدير النظام'),
};
C.whoText = (o) => { const l = o.who.map((w) => (w === 'guest' ? T('Applicant, without an account', 'مقدّم الطلب، بدون حساب') : w === 'student' ? T('Student', 'الطالب') : w === 'faculty' ? T('Instructor', 'المدرّس') : w === 'admin' ? T('Administration', 'الإدارة') : C.ROLES[w.slice(6)] || T(w))); return T(l.map((a) => a.en).join(', '), l.map((a) => a.ar).join('، ')); };

// ---------- audit chain ----------
// Every audit row carries a hash of itself and of the row before it, so a row that is edited or removed later is detected.
const rowText = (r) => [r.id, r.at, r.user_id ?? '', r.actor, r.via, r.action, r.details ?? '', r.op ?? '', r.entity ?? '', r.before ?? '', r.after ?? ''].join('\u241f');
C.sealAudit = (db) => {
  const open = db.all('SELECT * FROM audit_log WHERE hash IS NULL ORDER BY id'); if (!open.length) return;
  let prev = db.get('SELECT hash FROM audit_log WHERE hash IS NOT NULL ORDER BY id DESC LIMIT 1')?.hash || '';
  for (const r of open) { prev = C.sha256(prev + rowText(r)); db.run('UPDATE audit_log SET hash=? WHERE id=?', prev, r.id); }
  const n = db.get('SELECT COUNT(*) n FROM audit_log').n;
  db.run("INSERT INTO settings(key,value) VALUES('audit_head',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", n + '|' + prev);
};
C.checkAudit = (db) => {
  let prev = '', n = 0;
  for (const r of db.all('SELECT * FROM audit_log ORDER BY id')) { n++; if (r.hash !== C.sha256(prev + rowText(r))) return { ok: false, rows: n, at: r.id }; prev = r.hash; }
  const [cnt, head] = String(db.get("SELECT value FROM settings WHERE key='audit_head'")?.value || '0|').split('|');
  return Number(cnt) === n && head === prev ? { ok: true, rows: n } : { ok: false, rows: n, at: null };
};

// ---------- names of the input fields, for error messages and the system map ----------
// Requests that end with a signed document.
C.DOC_TYPES = ['Enrolment certificate', 'Transcript (official)', 'Good conduct letter'];
C.FIELD = {
  name_ar: T('Name in Arabic', 'الاسم بالعربي'), title_ar: T('Title in Arabic', 'العنوان بالعربي'), level: T('Level', 'المستوى'), pre: T('Prerequisite', 'متطلب سابق'), required: T('Compulsory', 'إجباري'), method: T('Method', 'طريقة الدفع'), expires: T('Hide after', 'يختفي بعد'), pinned: T('Keep on top', 'مثبّت'),
  max_ch: T('Most credit hours in a semester', 'أعلى ساعات بالفصل'), max_ch_probation: T('Most hours on probation', 'أعلى ساعات لطالب الإنذار'), load_max: T('Teaching hours for an instructor', 'نصاب المدرّس من الساعات'), sla_days: T('Days to answer a request', 'أيام الرد على الطلب'), grade_deadline: T('Last day to submit grades', 'آخر يوم لتسليم العلامات'), ai_exam: T('Assistant during exams', 'المساعد وقت الامتحانات'),
  outcomes: T('Outcomes', 'المخرجات'), topics: T('Topics', 'المواضيع'), book: T('Book', 'الكتاب'), ai: T('Assistant help', 'مساعدة المساعد'), late: T('Late submission', 'التسليم المتأخر'), types: T('File types', 'أنواع الملفات'), rubric: T('Rubric', 'معايير التصحيح'), mode: T('How', 'الطريقة'), shared: T('Show it to the student', 'يشوفها الطالب'), repeat: T('Repeat a passed course', 'إعادة مادة ناجح فيها'),
  clarity: T('Clarity', 'الوضوح'), fairness: T('Fairness', 'العدل'), support: T('Support', 'الدعم'), overall: T('Overall', 'بشكل عام'), address: T('Address', 'العنوان'), emergency: T('Emergency contact', 'رقم للطوارئ'),
  name: T('Name', 'الاسم'), title: T('Title', 'العنوان'), body: T('Message', 'النص'), reason: T('Reason', 'السبب'), note: T('Note', 'ملاحظة'), amount: T('Amount', 'المبلغ'), date: T('Date', 'التاريخ'), time: T('Time', 'الوقت'),
  section: T('Section', 'الشعبة'), student: T('Student', 'الطالب'), course: T('Course', 'المادة'), faculty: T('Instructor', 'المدرّس'), due: T('Deadline', 'الموعد النهائي'), marks: T('Marks', 'العلامات'), file: T('File', 'الملف'), type: T('Type', 'النوع'),
  details: T('Details', 'التفاصيل'), days: T('Days', 'الأيام'), room: T('Room', 'القاعة'), cap: T('Capacity', 'السعة'), status: T('Status', 'الحالة'), id: T('Record', 'السجل'), code: T('Code', 'الرمز'), from: T('From', 'من'), to: T('To', 'إلى'), text: T('Text', 'النص'),
  phone: T('Phone', 'الهاتف'), email: T('Email', 'البريد'), program: T('Program', 'التخصص'), day: T('Day', 'اليوم'), score: T('Mark', 'العلامة'), rating: T('Rating', 'التقييم'), hall: T('Hall', 'القاعة'), topic: T('Topic', 'الموضوع'), current: T('Current password', 'كلمة المرور الحالية'), password: T('New password', 'كلمة المرور الجديدة'),
  assignment: T('Assignment', 'الواجب'), quiz: T('Quiz', 'الاختبار'), week: T('Week', 'الأسبوع'), minutes: T('Minutes', 'الدقائق'), opens: T('Opens', 'يفتح'), closes: T('Closes', 'يغلق'), percent: T('Percent', 'النسبة'), national: T('National number', 'الرقم الوطني'), average: T('Tawjihi average', 'معدل التوجيهي'),
  role: T('Role', 'الدور'), username: T('Username', 'اسم المستخدم'), slot: T('Time slot', 'الفترة'), resource: T('Service', 'الخدمة'), decision: T('Decision', 'القرار'), office: T('Office', 'الجهة'), reply: T('Reply', 'الرد'), count: T('Installments', 'عدد الأقساط'), start: T('Start time', 'وقت البداية'), subject: T('Subject', 'الموضوع'), grade: T('Grade', 'التقدير'), university: T('University', 'الجامعة'),
  invigilator: T('Invigilator', 'المراقب'), audience: T('Audience', 'الجمهور'), options: T('Choices', 'الخيارات'), answer: T('Correct answer', 'الجواب الصحيح'), kind: T('Kind', 'النوع'), value: T('Value', 'القيمة'), marksMap: T('Marks', 'العلامات'), records: T('Records', 'السجلات'), first: T('First exam', 'الأول'), second: T('Second exam', 'الثاني'), cw: T('Coursework', 'أعمال الفصل'), final: T('Final exam', 'النهائي'),
  key: T('Setting', 'الإعداد'), open: T('Open or closed', 'مفتوح أو مغلق'), ch: T('Credit hours', 'الساعات المعتمدة'), unit: T('Office', 'الجهة'), sections: T('Sections', 'الشعب'), answers: T('Answers', 'الإجابات'), target: T('New major', 'التخصص الجديد'), branch: T('Tawjihi branch', 'فرع التوجيهي'),
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
