// JadarAI core, part 3: the university's rules (grades, GPA, fees, absences, clashes, registration, graduation).
// Pure reading: nothing here changes the database.
(function (g) {
'use strict';
const C = g.JCORE, T = C.T;

// Letter grades of Jadara University for bachelor students (since 2020/2021).
C.SCALE = [['A+', 95, 4.2], ['A', 90, 4], ['A-', 86, 3.75], ['B+', 81, 3.5], ['B', 76, 3.25], ['B-', 73, 3], ['C+', 69, 2.75], ['C', 65, 2.5], ['C-', 61, 2.25], ['D+', 57, 2], ['D', 53, 1.75], ['D-', 50, 1.5], ['F', 0, 0.5]];
C.POINTS = Object.fromEntries(C.SCALE.map(([l, , p]) => [l, p]));
C.letter = (t) => (t == null ? null : C.SCALE.find(([, min]) => Math.round(t) >= min)[0]);
C.WEIGHT = { first: 20, second: 20, cw: 20, final: 40 };
C.total = (m) => (m ? ['first', 'second', 'cw', 'final'].reduce((a, k) => a + (+m[k] || 0), 0) : 0);
const r2 = C.r2 = (n) => Math.round(n * 100) / 100;

const R = C.rules = {};
R.stu = (x, id) => x.get('SELECT * FROM students WHERE id=?', id) || C.stop('Student not found: ' + id, 'الطالب غير موجود: ' + id, 404);
R.fac = (x, id) => x.get('SELECT * FROM faculty WHERE id=?', id) || C.stop('Instructor not found: ' + id, 'المدرّس غير موجود: ' + id, 404);
R.crs = (x, code) => x.get('SELECT * FROM courses WHERE code=?', code) || C.stop('Course not found: ' + code, 'المادة غير موجودة: ' + code, 404);
R.sec = (x, id) => { const s = x.get('SELECT s.*, c.name, c.name_ar, c.ch FROM sections s JOIN courses c ON c.code=s.course WHERE s.id=?', id); if (!s) C.stop('Section not found: ' + id, 'الشعبة غير موجودة: ' + id, 404); s.dayList = s.days.split(','); s.short = s.course + '-' + s.no; return s; };
R.secName = (s) => T(`${s.name} (${s.short})`, `${s.name_ar || s.name} (${s.short})`);
R.inSection = (x, id) => x.all('SELECT st.* FROM enrollments e JOIN students st ON st.id=e.student_id WHERE e.section_id=? ORDER BY st.name', id);
R.secsOf = (x, sid) => x.all('SELECT s.*, c.name, c.name_ar, c.ch FROM enrollments e JOIN sections s ON s.id=e.section_id JOIN courses c ON c.code=s.course WHERE e.student_id=? ORDER BY s.course', sid).map((s) => ({ ...s, dayList: s.days.split(','), short: s.course + '-' + s.no }));
R.enrolled = (x, sid, sec) => !!x.get('SELECT 1 FROM enrollments WHERE student_id=? AND section_id=?', sid, sec);
// The instructor's own section, or an error.
R.mySec = (x, id) => { const s = R.sec(x, id); if (s.faculty_id !== x.user.personId) C.stop('This section is not assigned to you', 'هاي الشعبة مش مسندة إلك', 403); return s; };
// A section the signed-in student is registered in, or an error.
R.myCourse = (x, id) => { const s = R.sec(x, id); if (!R.enrolled(x, x.user.personId, id)) C.stop('You are not registered in this section', 'إنت مش مسجّل بهاي الشعبة', 403); return s; };
R.asg = (x, id) => x.get('SELECT * FROM assignments WHERE id=?', id) || C.stop('Assignment not found', 'الواجب غير موجود', 404);
R.program = (x, sid) => x.get('SELECT p.* FROM students s JOIN programs p ON p.code=s.program_code WHERE s.id=?', sid);

R.gpa = (x, sid) => { const l = x.all("SELECT c.grade, co.ch FROM completed c JOIN courses co ON co.code=c.course WHERE c.student_id=? AND co.in_gpa=1 AND c.grade NOT IN ('P','I')", sid); const h = l.reduce((a, r) => a + r.ch, 0); return h ? r2(l.reduce((a, r) => a + (C.POINTS[r.grade] ?? 0) * r.ch, 0) / h) : null; };
R.need = (x, sid) => R.program(x, sid)?.hours ?? Number(x.set('plan_req', 132));
R.left = (x, sid) => Math.max(0, R.need(x, sid) - (x.get('SELECT prior_ch h FROM students WHERE id=?', sid)?.h || 0));
R.fee = (x, sid) => R.program(x, sid)?.fee ?? Number(x.set('fee_per_ch', 60));
R.account = (x, sid) => {
  const c = x.get('SELECT COALESCE(SUM(CASE WHEN tuition=1 THEN amount ELSE 0 END),0) t, COALESCE(SUM(CASE WHEN tuition=0 THEN amount ELSE 0 END),0) o FROM charges WHERE student_id=?', sid);
  const sch = x.get('SELECT name, percent FROM scholarships WHERE student_id=?', sid); const paid = x.get('SELECT COALESCE(SUM(amount),0) p FROM payments WHERE student_id=?', sid).p;
  const discount = r2(c.t * (sch?.percent || 0) / 100);
  return { charges: r2(c.t + c.o), discount, paid: r2(paid), balance: r2(c.t + c.o - discount - paid), scholarship: sch || null };
};
R.balance = (x, sid) => R.account(x, sid).balance;
R.absences = (x, sid, sec) => x.get("SELECT COUNT(*) n FROM attendance WHERE student_id=? AND section_id=? AND status='A'", sid, sec).n;
R.absLimit = (s) => Math.max(2, Math.floor((s.dayList || s.days.split(',')).length * 16 * 0.15)); // 15% of the lectures

const min = C.minutes = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
C.addMin = (t, n) => { const v = min(t) + n; return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
const cross = C.cross = (a, b) => a.dayList.some((d) => b.dayList.includes(d)) && min(a.start) < min(b.end) && min(b.start) < min(a.end);
R.clash = (x, slot, ignore) => x.all("SELECT * FROM sections WHERE status<>'Cancelled'").map((s) => ({ ...s, dayList: s.days.split(',') })).find((s) => s.id !== ignore && cross(s, slot) && ((slot.room && s.room === slot.room) || (slot.faculty_id && s.faculty_id === slot.faculty_id))) || null;
// First free time and room for an instructor.
R.freeSlot = (x, fid, cap = 0) => {
  const rooms = x.all('SELECT id FROM rooms').map((r) => r.id);
  for (const days of [['Sun', 'Tue'], ['Mon', 'Wed']]) for (const start of ['08:30', '10:00', '11:30', '13:00', '14:30']) for (const room of rooms) { const s = { dayList: days, start, end: C.addMin(start, 90), room, faculty_id: fid }; if (!R.clash(x, s)) return s; }
  return null;
};

// What a student already has, read once so that many sections can be checked quickly.
R.profile = (x, sid) => {
  const st = R.stu(x, sid), prog = R.program(x, sid);
  const done = new Map(x.all('SELECT course, grade FROM completed WHERE student_id=?', sid).map((r) => [r.course, r.grade]));
  const plan = new Map(prog ? x.all('SELECT course, pre_hours h, category, required FROM plan_courses WHERE program=?', prog.code).map((r) => [r.course, r]) : []);
  const pre = {}; if (prog) x.all('SELECT course, pre FROM plan_prereqs WHERE program=?', prog.code).forEach((r) => (pre[r.course] = pre[r.course] || []).push(r.pre));
  const own = {}; x.all('SELECT course, pre FROM prerequisites').forEach((r) => (own[r.course] = own[r.course] || []).push(r.pre));
  const secs = R.secsOf(x, sid); const left = R.left(x, sid);
  const base = Number(x.set('max_ch', 18));
  const max = st.status === 'Academic probation' ? Number(x.set('max_ch_probation', 12)) : prog && left <= 21 ? Math.max(base, 21) : base;
  return { st, prog, done, plan, secs, max, ch: secs.reduce((a, s) => a + s.ch, 0), left, open: x.set('reg_open') === '1' || x.set('adddrop_open') === '1', needs: (c) => (plan.has(c) ? pre[c] || [] : own[c] || []), counts: new Map(x.all('SELECT section_id s, COUNT(*) n FROM enrollments GROUP BY 1').map((r) => [r.s, r.n])) };
};
// Why this student cannot take this section now, or null when they can. kind 'full' may join the waiting list.
R.regProblem = (x, p, s, o = {}) => {
  const no = (kind, en, ar) => ({ kind, en, ar });
  if (s.status === 'Cancelled') return no('closed', 'This section was cancelled', 'هاي الشعبة ملغاة');
  if (p.secs.some((q) => q.id === s.id)) return no('have', 'Already registered in this section', 'مسجّل مسبقًا في هاي الشعبة');
  if (p.secs.some((q) => q.course === s.course)) return no('have', 'Already registered in another section of this course', 'مسجّل في شعبة ثانية من نفس المادة');
  const c = p.secs.find((q) => cross(q, s)); if (c) return no('clash', `Time clash with ${c.course}-${c.no}`, `تعارض بالوقت مع ${c.course}-${c.no}`);
  if (o.override) return null;
  if (!p.open) return no('closed', 'Registration is closed', 'التسجيل مغلق حاليًا');
  if (p.st.hold) return no('hold', 'A financial hold blocks registration', 'في حجز مالي بيمنع التسجيل');
  if (['Suspended', 'Dismissed', 'Withdrawn', 'Graduated', 'Postponed'].includes(p.st.status)) return no('status', `Your status is "${p.st.status}"`, 'حالتك الأكاديمية ما بتسمح بالتسجيل');
  const d = p.done.get(s.course); if (d && d !== 'F' && !o.repeat) return no('done', 'Course already passed', 'المادة منجزة مسبقًا');
  const h = p.plan.get(s.course)?.h || 0; if (h && p.st.prior_ch < h) return no('hours', `Needs ${h} completed hours (you have ${p.st.prior_ch})`, `بدها ${h} ساعة منجزة (معك ${p.st.prior_ch})`);
  const miss = p.needs(s.course).filter((q) => !p.done.has(q)); if (miss.length) return no('pre', `Missing prerequisite: ${miss.join(', ')}`, `متطلب سابق ناقص: ${miss.join('، ')}`);
  const ch = s.ch ?? 3; if (p.ch + ch > p.max) return no('limit', `Over the ${p.max} credit-hour limit`, `بتتجاوز الحد الأعلى ${p.max} ساعة`);
  if ((p.counts.get(s.id) || 0) >= s.capacity) return no('full', 'Section is full', 'الشعبة ممتلئة');
  return null;
};

// ---------- graduation ----------
C.UNITS = { finance: T('Finance', 'الشؤون المالية'), library: T('Library', 'المكتبة'), registrar: T('Registrar', 'القبول والتسجيل'), affairs: T('Student affairs', 'شؤون الطلبة') };
C.honours = (gpa) => (gpa >= 3.9 ? T('Excellent', 'ممتاز') : gpa >= 3.25 ? T('Very good', 'جيد جدًا') : gpa >= 2.5 ? T('Good', 'جيد') : T('Satisfactory', 'مقبول'));
R.audit = (x, sid) => {
  const st = R.stu(x, sid), need = R.need(x, sid), gpa = R.gpa(x, sid) ?? 0, prog = R.program(x, sid);
  const now = R.secsOf(x, sid).filter((s) => s.grade_status !== 'Published').reduce((a, s) => a + s.ch, 0);
  const missing = prog ? x.all('SELECT pc.course, c.name, c.name_ar FROM plan_courses pc JOIN courses c ON c.code=pc.course WHERE pc.program=? AND pc.required=1 AND pc.category<>\'remedial\' AND pc.course NOT IN (SELECT course FROM completed WHERE student_id=? AND grade<>\'F\') ORDER BY pc.course', prog.code, sid) : [];
  const bal = R.balance(x, sid); const why = [];
  if (st.prior_ch < need) why.push(T(`${need - st.prior_ch} credit hours left`, `ضايل ${need - st.prior_ch} ساعة`));
  if (missing.length) why.push(T(`${missing.length} required courses left`, `ضايل ${missing.length} مواد إجبارية`));
  if (gpa < 2) why.push(T('GPA under 2.00', 'المعدل أقل من 2.00'));
  if (bal > 0) why.push(T(`Balance ${bal} JD`, `رصيد مستحق ${bal} دينار`));
  if (st.hold) why.push(T('Financial hold', 'حجز مالي'));
  return { done: st.prior_ch, need, now, gpa, balance: bal, missing, why, ready: !why.length };
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
