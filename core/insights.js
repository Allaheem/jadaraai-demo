// JadarAI core, part 11: what needs attention, computed by rules from a person's own state. Each item opens the page that solves it.
(function (g) {
'use strict';
const C = g.JCORE;
const it = (level, en, ar, page, sel) => ({ level, en, ar, page, sel: sel || null });
const n = (o) => o.name_ar || o.name;
const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
C.insights = (s) => {
  const o = [], t = s.today;
  if (s.user.mustChange) o.push(it('bad', 'Change your temporary password', 'غيّر كلمة المرور المؤقتة', 'account'));
  if (s.role === 'student') {
    if (s.me.hold) o.push(it('bad', 'A financial hold blocks registration and documents', 'في حجز مالي بيمنع التسجيل والوثائق', 'finance'));
    s.sections.filter((q) => q.checkin && !q.checked).forEach((q) => o.push(it('bad', `Check-in is open now: ${q.name}`, `تسجيل الحضور مفتوح هلأ: ${n(q)}`, 'attendance')));
    s.sections.forEach((q) => { if (q.absences > q.limit) o.push(it('bad', `${q.name}: over the absence limit (${q.absences}/${q.limit})`, `${n(q)}: تجاوزت حد الغياب (${q.absences}/${q.limit})`, 'attendance')); else if (q.absences >= q.limit - 1) o.push(it('warn', `${q.name}: ${q.absences} of ${C.nEn(q.limit, 'absence')} used`, `${n(q)}: استخدمت ${q.absences} من ${C.nAr(q.limit, 'absence')}`, 'attendance')); });
    s.requests.filter((r) => r.status === 'Needs information').forEach((r) => o.push(it('bad', `Request ${r.id} needs information from you`, `الطلب ${r.id} بحاجة معلومات منك`, 'services')));
    s.assignments.filter((a) => !a.sub && a.due >= t).forEach((a) => { const d = days(t, a.due); o.push(it(d <= 3 ? 'bad' : 'warn', `${a.title}: ${d === 0 ? 'due today' : `due in ${C.nEn(d, 'day')}`}`, `${a.title}: ${d === 0 ? 'آخر يوم اليوم' : `ضايل ${C.nAr(d, 'day')}`}`, 'assign', { assign: a.id })); });
    s.quizzes.filter((q) => q.open && !q.attempt?.done).forEach((q) => o.push(it('warn', `Quiz open until ${q.closes}: ${q.title}`, `اختبار مفتوح لحد ${q.closes}: ${q.title}`, 'quizzes')));
    if (s.regPlan?.status === 'Returned') o.push(it('warn', 'Your adviser returned your registration plan', 'مرشدك رجّع خطة تسجيلك', 'register'));
    if (s.account.balance > 0) o.push(it('warn', `Balance: ${s.account.balance} JD`, `رصيد مستحق: ${s.account.balance} دينار`, 'finance'));
    if (s.settings.eval_open === '1') { const l = s.sections.filter((q) => !q.evaluated).length; if (l) o.push(it('info', `To evaluate without your name: ${C.nEn(l, 'course')}`, `للتقييم بدون اسمك: ${C.nAr(l, 'course')}`, 'eval')); }
    if (!s.sections.length && s.settings.reg_open === '1') o.push(it('warn', 'You have not registered any course yet', 'لسا ما سجّلت أي مادة', 'register'));
    if (s.me.audit.need - s.me.audit.done - s.me.audit.now <= 0) o.push(it('info', 'Your registered hours complete the plan', 'ساعاتك المسجّلة بتكمّل الخطة', 'plan'));
  } else if (s.role === 'faculty') {
    const un = s.assignments.flatMap((a) => a.subs.filter((u) => u.score == null).map(() => a)); const by = new Map(); un.forEach((a) => by.set(a, (by.get(a) || 0) + 1));
    [...by].forEach(([a, c]) => o.push(it('warn', `To mark in ${a.title}: ${C.nEn(c, 'submission')}`, `للتصحيح في ${a.title}: ${C.nAr(c, 'submission')}`, 'grading', { assign: a.id })));
    s.sections.filter((q) => q.grade === 'Returned').forEach((q) => o.push(it('bad', `Final grades of ${q.short} were returned`, `علامات ${q.short} رجعت إلك`, 'gradebook', { sec: q.id })));
    const wr = s.assignments.filter((a) => a.subs.some((u) => u.score != null && !u.released)); wr.forEach((a) => o.push(it('info', `Marks not released yet: ${a.title}`, `علامات لسا ما ظهرت للطلاب: ${a.title}`, 'grading', { assign: a.id })));
    const p = s.regPlans.filter((r) => r.status === 'Pending adviser').length; if (p) o.push(it('bad', `Registration waiting for your approval: ${C.nEn(p, 'plan')}`, `تسجيل بانتظار موافقتك: ${C.nAr(p, 'plan')}`, 'advising'));
    const e = s.excuses.filter((r) => r.status === 'Pending').length; if (e) o.push(it('warn', `Absence waiting for your decision: ${C.nEn(e, 'excuse')}`, `غياب بانتظار قرارك: ${C.nAr(e, 'excuse')}`, 'excuses'));
    const m = s.makeups.filter((r) => r.status === 'Pending instructor').length; if (m) o.push(it('warn', `Make-up exams waiting for your word: ${C.nEn(m, 'request')}`, `تعويضي بانتظار رأيك: ${C.nAr(m, 'request')}`, 'excuses'));
    s.sections.forEach((q) => { const l = q.students.filter((u) => u.absences >= q.limit); if (l.length) o.push(it('info', `${q.short}, at the absence limit: ${C.nEn(l.length, 'student')}`, `${q.short}، عند حد الغياب: ${C.nAr(l.length, 'student')}`, 'analytics', { sec: q.id })); });
    const q = s.forum.filter((f) => !f.parent && !f.faculty && !s.forum.some((r) => r.parent === f.id && r.faculty)).length; if (q) o.push(it('info', `Forum, without your answer: ${C.nEn(q, 'question')}`, `بالمنتدى بدون جوابك: ${C.nAr(q, 'question')}`, 'sections'));
  } else {
    const r = s.user.adminRole, mine = s.sections.filter((q) => C.STEP_ROLE[q.grade] === r).length; if (mine) o.push(it('bad', `Waiting for your approval: ${C.nEn(mine, 'sheet')}`, `بانتظار اعتمادك: ${C.nAr(mine, 'sheet')}`, 'grades'));
    const late = s.requests.filter((q) => q.late && (q.mine || r === 'registrar')).length; if (late) o.push(it('bad', `Past the due date: ${C.nEn(late, 'request')}`, `بعد انتهاء المهلة: ${C.nAr(late, 'request')}`, 'requests'));
    const nw = s.requests.filter((q) => q.status === 'Submitted' && (q.mine || r === 'registrar')).length; if (nw) o.push(it('warn', `New: ${C.nEn(nw, 'request')}`, `جديد: ${C.nAr(nw, 'request')}`, 'requests'));
    if (r === 'registrar') { const a = s.applications.filter((q) => q.status === 'Submitted').length; if (a) o.push(it('warn', `${C.nEn(a, 'application')}`, `${C.nAr(a, 'application')}`, 'students')); }
    if (['exams', 'registrar'].includes(r)) { const m = s.makeups.filter((q) => q.status === 'Recommended by instructor').length; if (m) o.push(it('warn', `To schedule: ${C.nEn(m, 'makeup')}`, `بحاجة موعد: ${C.nAr(m, 'makeup')}`, 'exams')); }
    if (['dean', 'registrar'].includes(r)) { const c = s.changes.filter((q) => q.status === 'Pending').length; if (c) o.push(it('warn', `To decide: ${C.nEn(c, 'correction')}`, `بانتظار القرار: ${C.nAr(c, 'correction')}`, 'grades')); }
    if (['head', 'dean'].includes(r)) { const l = s.leaves.filter((q) => q.status === 'Pending').length; if (l) o.push(it('warn', `To decide: ${C.nEn(l, 'leave')}`, `بانتظار القرار: ${C.nAr(l, 'leave')}`, 'staff')); }
    const full = s.sections.filter((q) => q.waiting > 0); if (full.length && ['registrar', 'head'].includes(r)) o.push(it('warn', `Full with a waiting list: ${C.nEn(full.length, 'section')}`, `ممتلئ وعليه انتظار: ${C.nAr(full.length, 'section')}`, 'registration'));
    if (r === 'finance') { const h = s.students.filter((q) => q.balance > 0); o.push(it('info', `${C.nEn(h.length, 'student')} owe ${Math.round(h.reduce((a, q) => a + q.balance, 0))} JD`, `${C.nAr(h.length, 'student')} عليهم ${Math.round(h.reduce((a, q) => a + q.balance, 0))} دينار`, 'finance')); if (s.late.length) o.push(it('warn', `Late: ${C.nEn(s.late.length, 'installment')}`, `متأخر: ${C.nAr(s.late.length, 'installment')}`, 'finance')); }
    const g2 = s.graduation.filter((q) => q.clearances.some((c) => c.status === 'Pending' && (C.UNIT_ROLE[c.unit] || []).includes(r))).length; if (g2) o.push(it('warn', `Waiting for your office: ${C.nEn(g2, 'clearance')}`, `بانتظار جهتك: ${C.nAr(g2, 'clearance')}`, 'graduation'));
    const low = s.students.filter((q) => q.gpa != null && q.gpa < 2 && q.status === 'Regular' && q.hours >= 12).length; if (low && ['registrar', 'dean'].includes(r)) o.push(it('info', `GPA under 2.00 without probation: ${C.nEn(low, 'student')}`, `معدل تحت 2.00 بدون إنذار: ${C.nAr(low, 'student')}`, 'students'));
    if (r === 'sysadmin') { const d = s.users.filter((q) => !q.active).length; o.push(it('info', `${C.nEn(s.users.length, 'account')}, ${d} stopped`, `${s.users.length} حساب، ${d} موقوف`, 'security')); }
  }
  const rank = { bad: 0, warn: 1, info: 2 }; return o.sort((a, b) => rank[a.level] - rank[b.level]);
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
