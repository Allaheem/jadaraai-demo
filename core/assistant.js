// JadarAI core, part 12: the assistant.
// It understands with the engine's trained model, answers from the same database, and every order it prepares is an
// operation from C.OPS: the same checks, the same notifications and the same audit row as the button on the page.
(function (g) {
'use strict';
const C = g.JCORE, T = C.T, R = C.rules;
const J = C.json;

// Engine tool -> [operation, input]
const low = (v) => String(v || '').toLowerCase();
const TOOL = {
  set_student_status: (a) => ['student.status', { student: a.sid, status: a.status, reason: a.reason }],
  open_section: (a) => ['section.open', { course: a.course, faculty: a.fid, days: Array.isArray(a.days) ? a.days.join(',') : a.days, start: a.start, room: a.room, cap: a.cap }],
  assign_instructor: (a) => ['section.assign', { section: a.id, faculty: a.fid }],
  adjust_fees: (a) => ['finance.charge', { student: a.sid, kind: a.kind === 'charge' || (a.kind == null && a.amt > 0) ? 'charge' : 'deduction', amount: Math.abs(a.amt), reason: a.reason || 'Adjustment' }],
  record_payment: (a) => ['finance.pay', { student: a.sid, amount: a.amt, method: 'Cash desk' }],
  set_scholarship: (a) => ['finance.scholarship', { student: a.sid, percent: a.p, name: a.name }],
  set_financial_hold: (a) => ['finance.hold', { student: a.sid, open: !!a.on }],
  set_registration_window: (a) => ['window.set', { key: a.key, open: !!a.open }],
  publish_announcement: (a) => ['announce.publish', { audience: a.aud || 'All', title: a.title, body: a.body }],
  issue_document: (a) => ['doc.issue', { student: a.sid, type: a.type }],
  update_request: (a) => ['request.update', { id: a.id, status: a.status, reply: a.note }],
  approve_grades: (a) => (a.next === 'Returned' ? ['grades.return', { section: a.id, note: a.note }] : ['grades.approve', { section: a.id, note: a.note }]),
  register_student_override: (a) => ['register.override', { student: a.sid, section: a.sec, reason: a.reason }],
  create_assignment: (a) => ['assign.create', { section: a.sec, title: a.title, details: a.desc || a.title, marks: a.marks, due: a.due, ai: a.ai }],
  change_deadline: (a) => ['assign.deadline', { assignment: a.id, due: a.due }],
  remind_non_submitters: (a) => ['assign.remind', { assignment: a.id }],
  announce_to_section: (a) => ['announce.section', { section: a.sec, title: a.title, body: a.body }],
  enter_mark: (a) => ['marks.save', { section: a.sec, marks: { [a.sid + '|' + a.k]: a.v } }],
  grade_submission: (a) => ['submission.grade', { id: a.id, score: a.v, text: a.fb }],
  decide_excuse: (a) => ['excuse.decide', { id: a.id, decision: /^(accept|approve)/.test(low(a.v)) || a.v === true ? 'Accepted' : 'Rejected' }],
  record_attendance: (a) => ['attendance.save', { section: a.sec, date: a.date, records: { ...a.rec } }],
  add_office_hour: (a) => ['office.add', { day: a.day, time: a.time, mode: a.mode }],
  submit_final_grades: (a) => ['grades.submit', { section: a.id }],
  register_course: (a, x) => ['register.add', { section: a.sec, repeat: true }],
  drop_course: (a) => ['register.drop', { section: a.sec }],
  submit_excuse: (a) => ['excuse.send', { section: a.sec, date: a.date, reason: a.reason }],
  submit_request: (a) => ['request.send', { type: a.type, details: a.details || a.type }],
  book_office_hour: (a) => ['office.book', { id: a.id, topic: a.topic || 'Question' }],
  pay_fees: (a) => ['fees.pay', { amount: a.amt }],
  update_contact: (a, x, u) => ['profile.save', { phone: a.phone, email: x.get('SELECT email FROM students WHERE id=?', u.personId).email }],
};
// Everyday names people use for things the catalogue names differently.
const ALIAS = [[/(اللي|الي|يلي) (بخطر|بالخطر|في خطر|عندهم خطر)/g, 'المعرضين للخطر'], [/المدمجة|المدمجه/g, 'المضمنة'], [/العصبية(?= |$)|العصبيه/g, 'العصبونية']];
const READ_ROLES = { finance_overview: ['finance', 'registrar', 'president'], audit_log: ['sysadmin', 'registrar', 'president'] };
C.TOOL_OPS = TOOL;
// The answer is in the language of the question. One or two English words, such as a term or a course number, keep the language of the screen.
C.langOf = (text, screen) => (/[\u0620-\u064a]/.test(text || '') ? 'ar' : (String(text || '').match(/[a-z]{2,}/gi) || []).length > 2 ? 'en' : screen === 'en' ? 'en' : 'ar');

const say = (o, lang) => (lang === 'en' ? o.en : o.ar ?? o.en);
const touch = (a, b) => a === b || (a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a)));

// "Where is…" and "how do I…" are answered from the system map.
// People ask with everyday verbs ("كيف بصدر", "وين بقدّم"); the buttons are named with nouns. Both are turned into one idea first.
const IDEAS = [['send', /^(ب|ا|ن|ي)?(قدم|قد|بعت|رسل)$|^(ارسال|تقديم|send|submit|hand)$/], ['give', /^(ب|ا|ن|ي)?سلم$|^تسليم$/], ['issue', /^(ب|ا|ن|ي)?(صدر|طلع|طالع)$|^(اصدار|issue|print)$/], ['register', /^(ب|ا|ن|ي)?سجل$|^(تسجيل|register|enrol)/], ['pay', /^(ب|ا|ن|ي)?دفع$|^(دفعه|pay|payment)$/], ['book', /^(ب|ا|ن|ي)?حجز$|^book$/], ['publish', /^(ب|ا|ن|ي)?(نشر|نزل)$|^publish$/], ['change', /^(ب|ا|ن|ي)?(غير|عدل)$|^(تغيير|تعديل|change|edit)$/], ['open', /^(ب|ا|ن|ي)?فتح$|^open$/], ['approve', /^(ب|ا|ن|ي)?(عتمد|وافق)$|^(اعتماد|موافق|موافقه|approve)$/], ['mark', /^(ب|ا|ن|ي)?(صحح|رصد)$|^(تصحيح|grade)$/], ['add', /^(ب|ا|ن|ي)?ضيف$|^(اضافه|اضاف|add)$/], ['remove', /^(ب|ا|ن|ي)?(حذف|لغي|شيل)$|^(الغاء|cancel|delete|remov)$/], ['course', /^(ماده|مواد|مساق|course)$/], ['plan', /^(خطه|خطت|خطتي|plan)$/], ['lecture', /^(محاضره|محاضر|lecture)$/], ['report', /^(تقرير|تقارير|report)$/], ['make', /^(ب|ا|ن|ي)?(عمل|نشئ)(ل?ي)?$|^(انشاء|creat|create|make)$/]];
const VERBS = new Set(['send', 'give', 'issue', 'register', 'pay', 'book', 'publish', 'change', 'open', 'approve', 'mark', 'add', 'remove', 'make']);
const idea = (w) => (IDEAS.find(([, r]) => r.test(w)) || [w])[0];
// Things people call by another name than the button that handles them.
const ALSO = { 'doc.issue': 'كشف علامات اثبات طالب حسن سيره وثيقه شهاده transcript certificate letter document', 'request.send': 'كشف علامات رسمي اثبات طالب حسن سيره تاجيل فصل شكوى اقتراح اعتراض transcript certificate complaint postpone objection', 'content.publish': 'محاضره سلايدات ملف lecture slides', 'register.override': 'استثناء exception', 'fees.pay': 'رسوم قسط fees', 'register.add': 'ماده course شعبه', 'submission.grade': 'واجب واجبات homework assignment', 'schedule.build': 'timetable schedule', 'plan.path': 'خطه تخرج graduation', 'event.join': 'نشاط انشطه فعاليه activity event', 'event.add': 'نشاط فعاليه activity event', 'section.ask': 'غير قاعه وقت محاضره change room time', 'account.password': 'كلمه المرور السر password' };
C.guide = (user, text) => {
  const words = C.text.words(text).map(C.text.norm);
  if (!words.some((w) => ['كيف', 'وين', 'شلون', 'where', 'how', 'فين', 'الطريقه', 'خطوات'].includes(w))) return null;
  const skip = new Set(['كيف', 'وين', 'و', 'where', 'how', 'بدي', 'بقدر', 'اقدر', 'فين', 'صفح', 'شلون', 'خطو', 'طريقه']), q = [...new Set(C.text.terms(text).filter((w) => !skip.has(w)).map(idea))]; if (!q.length || (q.length === 1 && !VERBS.has(q[0]))) return null;
  const list = [...[...C.OPS.values()].filter((o) => C.can(user, o)), ...[...C.READS.values()].filter((o) => C.can(user, o))], ideas = (t) => [...new Set(C.text.terms(t || '').map(idea))]; let best = null;
  list.forEach((o) => o.t.forEach((title) => { const t = ideas(title), extra = ideas(ALSO[o.name]); if (!t.length) return; const all = [...t, ...extra], thing = q.filter((v) => !VERBS.has(v)); if (thing.length && !thing.some((v) => all.some((w) => touch(v, w)))) return; const inTitle = t.filter((w) => q.some((v) => touch(v, w))).length / t.length, named = q.filter((v) => all.some((w) => touch(v, w))).length / q.length, s = named * 0.65 + Math.max(inTitle, extra.length && q.some((v) => extra.some((w) => touch(v, w))) ? 0.55 : 0) * 0.35; if (!best || s > best.s) best = { s, o }; }));
  return best && best.s >= 0.62 ? best.o : null;
};
const guideText = (user, o, lang) => {
  const at = o.at.find((r) => r.startsWith(user.role + '/')) || o.at[0], en = lang === 'en', need = Object.entries(o.in).filter(([k, r]) => k !== 'id' && r.includes('!')).map(([k]) => say(C.FIELD[k] || T(k), lang)), i = en ? 0 : 1;
  const l = [en ? `**${o.t[0]}** is on: ${C.pageTitle(at).en}.` : `**${o.t[1]}** موجود بـ: ${C.pageTitle(at).ar}.`];
  if (need.length) l.push((en ? 'It needs: ' : 'بده: ') + need.join(en ? ', ' : '، ') + '.');
  if (o.does) l.push(o.does[i] + '.');
  if (o.gives) l.push((en ? 'You get: ' : 'بترجعلك: ') + o.gives[i] + '.');
  if (o.tells?.length) l.push((en ? 'Notified: ' : 'بوصل إشعار لـ: ') + o.tells.map((t) => say(C.PORTALS[t], lang)).join(en ? ', ' : '، ') + '.');
  return { text: l.join('\n'), page: at.split('/')[1] };
};

// Rows of a confirmation card built from an operation's own input.
C.cardRows = (x, op, input, lang) => Object.entries(input).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => {
  let t = v; if (k === 'days' && lang !== 'en') t = C.daysAr(v); else if (k === 'id' && op.name?.startsWith('event.')) { const e = x.get('SELECT * FROM events WHERE id=?', v); t = e ? (lang === 'en' ? e.title : e.title_ar || e.title) : v; } else if (k === 'quiz') t = x.get('SELECT title FROM quizzes WHERE id=?', v)?.title || v; else if (k === 'program') { const p = x.get('SELECT * FROM programs WHERE code=?', v); t = lang === 'en' ? p?.name : p?.name_ar; } else if (k === 'assignment') t = R.asg(x, v).title; else if (k === 'section') { const s = R.sec(x, v); t = `${lang === 'en' ? s.name : s.name_ar || s.name} (${s.short})`; } else if (k === 'sections') t = v.map((id) => R.sec(x, id).short).join(', '); else if (k === 'file') t = v.name || x.get('SELECT name FROM blobs WHERE id=?', v.id)?.name || v.id; else if (k === 'marks') t = `${Object.keys(v).length}`; else if (typeof v === 'object') t = JSON.stringify(v);
  return [say(k === 'id' && op.name?.startsWith('event.') ? T('Activity', 'النشاط') : C.FIELD[k] || T(k), lang), String(t).slice(0, 160)];
});

C.Assistant = class {
  constructor({ db, engine }) {
    this.db = db; this.engine = engine; this.queue = Promise.resolve(); this.links = new Map(); this.prepared = []; this.asked = new Map(); const me = this;
    if (engine) Object.keys(TOOL).forEach((name) => {
      const t = engine.getTool(name); if (!t) return; const first = t.prepare;
      t.prepare = function (ctx, input) {
        const r = first.call(t, ctx, input); if (!r || r.error) return r; const x = C.context(me.db, me.user, 'assistant');
        try { const [op, inp] = TOOL[name](r.args, x, me.user); const clean = J(JSON.stringify(inp), {}); C.dryRun(me.db, me.user, op, clean); me.prepared.push({ op, input: clean }); return r; } catch (e) { if (e instanceof C.Stop) return { error: say(e, ctx.lang) }; throw e; }
      };
      // The engine shows a tool to the administration roles that may run the operation behind it.
      const ops = name === 'approve_grades' ? ['grades.approve'] : [{ set_student_status: 'student.status', open_section: 'section.open', assign_instructor: 'section.assign', adjust_fees: 'finance.charge', record_payment: 'finance.pay', set_scholarship: 'finance.scholarship', set_financial_hold: 'finance.hold', set_registration_window: 'window.set', publish_announcement: 'announce.publish', issue_document: 'doc.issue', update_request: 'request.update', register_student_override: 'register.override' }[name]];
      const who = ops[0] && C.OPS.get(ops[0]).who; if (who && t.roles.includes('admin')) t.adminRoles = who.includes('admin') ? undefined : who.filter((w) => w.startsWith('admin:')).map((w) => w.slice(6));
    });
    if (engine) Object.entries(READ_ROLES).forEach(([n, r]) => { const t = engine.getTool(n); if (t) t.adminRoles = r; });
  }
  // The engine keeps one signed-in person at a time, so questions wait for each other.
  alone(fn) { const p = this.queue.then(fn, fn); this.queue = p.catch(() => {}); return p; }

  list(user) { return this.db.all('SELECT id,title,updated_at at FROM conversations WHERE user_id=? ORDER BY updated_at DESC, rowid DESC LIMIT 30', user.id).map((c) => ({ ...c, at: C.local(c.at) })); }
  own(user, id) { return this.db.get('SELECT * FROM conversations WHERE id=? AND user_id=?', id, user.id) || C.stop('Conversation not found', 'المحادثة غير موجودة', 404); }
  card(id) { const a = this.db.get('SELECT * FROM pending_actions WHERE id=?', id), s = J(a.summary_json, {}); return { id: a.id, label: s.label, rows: s.rows, op: s.op, status: a.status, result: a.result, page: s.page || null }; }
  view(m) { return m.kind === 'action' ? { kind: 'action', card: this.card(m.action_id) } : { kind: m.kind, text: m.text, files: J(m.files_json, []), links: m.kind === 'links' ? J(m.text, []) : undefined }; }
  open(user, id) { this.own(user, id); return this.db.all('SELECT * FROM ui_messages WHERE conversation_id=? ORDER BY id', id).map((m) => this.view(m)); }
  remove(user, id) { this.own(user, id); C.tx(this.db, () => { this.db.run('UPDATE pending_actions SET conversation_id=NULL WHERE conversation_id=?', id); this.db.run('DELETE FROM ui_messages WHERE conversation_id=?', id); this.db.run('DELETE FROM conversations WHERE id=?', id); }); this.links.delete(id); return { ok: true }; }

  prepare(user, conv, op, input, lang, rows) {
    C.dryRun(this.db, user, op, input); const o = C.OPS.get(op), x = C.context(this.db, user, 'assistant');
    const s = { label: lang === 'en' ? o.t[0] : o.t[1], rows: rows || C.cardRows(x, o, input, lang), op, input, page: (o.shows.concat(o.at).find((r) => r.startsWith(user.role + '/')) || '').split('/')[1] || null };
    return this.db.run('INSERT INTO pending_actions (user_id,conversation_id,tool,input_json,summary_json,via) VALUES (?,?,?,?,?,?)', user.id, conv, 'core:' + op, JSON.stringify(input), JSON.stringify(s), 'assistant').id;
  }

  ask(user, { text, lang, conversation, files }) { return this.alone(() => this.answer(user, String(text || '').trim().slice(0, 4000), C.langOf(text, lang), conversation, Array.isArray(files) ? files.slice(0, 5) : [])); }
  async answer(user, text, lang, conv, files) {
    const db = this.db, en = lang === 'en', x = C.context(db, user, 'assistant'); this.user = user;
    if (!text && !files.length) C.stop('Write something first', 'اكتب إشي أول');
    const att = files.map((id) => C.fileFor(x, String(id)));
    if (conv) this.own(user, conv); else { conv = 'c' + C.randomHex(8); db.run('INSERT INTO conversations (id,user_id,title,created_at,updated_at) VALUES (?,?,?,?,?)', conv, user.id, (text || '📎 ' + att[0].name).slice(0, 80), x.now, x.now); }
    const out = [], add = (kind, t, more = {}) => { const id = db.run('INSERT INTO ui_messages (conversation_id,kind,text,action_id,files_json,created_at) VALUES (?,?,?,?,?,?)', conv, kind, t, more.action || null, more.files ? JSON.stringify(more.files) : null, x.now).id; out.push(this.view(db.get('SELECT * FROM ui_messages WHERE id=?', id))); };
    const ref = (b) => ({ id: b.id, name: b.name, size: b.size, mime: b.mime });
    add('user', text, { files: att.map(ref) });
    const done = () => { db.run('UPDATE conversations SET updated_at=? WHERE id=?', x.now, conv); return { conversation: conv, items: out }; };

    const special = att.length ? this.withFiles(user, text, lang, att) : this.wants(user, text, lang) || this.study(user, text, lang) || this.direct(user, text, lang, conv);
    if (special) {
      // The operation is checked first: when it is refused, only the reason is said.
      let card = null, no = null; if (special.op) try { card = this.prepare(user, conv, special.op, special.input, lang); } catch (e) { if (!(e instanceof C.Stop)) throw e; no = say(e, lang); }
      add('assistant', no || special.text); if (card) add('action', null, { action: card }); if (special.page) add('links', JSON.stringify([special.page])); return done(); }
    const how = C.guide(user, text); if (how) { const a = guideText(user, how, lang); add('assistant', a.text); add('links', JSON.stringify([a.page])); return done(); }
    if (!this.engine) { add('assistant', en ? 'The language model is not loaded.' : 'نموذج اللغة مش محمّل.'); return done(); }

    this.prepared = []; await this.engine.signInAs(user.role, user.personId, user.role);
    const r = await this.engine.handle('POST', '/chat', { message: C.writtenDate(ALIAS.reduce((t, [a, b]) => t.replace(a, b), text), x.today), lang, conversation_id: this.links.get(conv) }, user.role);
    if (r.status !== 200) { add('assistant', en ? 'I could not answer that. Try other words.' : 'ما قدرت أجاوب. جرّب كلمات ثانية.'); return done(); }
    this.links.set(conv, r.body.conversation_id); add('assistant', en ? r.body.reply : C.daysInArabic(r.body.reply));
    (r.body.actions || []).forEach((a, i) => { const p = this.prepared[i]; if (!p) return; const o = C.OPS.get(p.op); const s = { label: a.label, rows: en ? a.rows : a.rows.map(([k, v]) => [k, C.TYPE_AR[v] || C.daysInArabic(v)]), op: p.op, input: p.input, page: (o.shows.concat(o.at).find((q) => q.startsWith(user.role + '/')) || '').split('/')[1] || null }; db.run("UPDATE pending_actions SET summary_json=?, conversation_id=?, via='assistant' WHERE id=?", JSON.stringify(s), conv, a.id); add('action', null, { action: a.id }); });
    const made = []; for (const f of r.body.files || []) { const t = await this.engine.fileText(f.id); if (t == null) continue; const id = C.putFile(x, { name: f.name, bytes: new TextEncoder().encode(t), text: t, origin: 'assistant' }, 'mine'); made.push(ref(db.get('SELECT id,name,size,mime FROM blobs WHERE id=?', id))); }
    if (made.length) add('files', null, { files: made });
    return done();
  }

  // "I need a transcript": the student's own request, ready to confirm.
  wants(user, text, lang) {
    if (user.role !== 'student' || !/(بدي|اريد|أريد|محتاج|بحتاج|اطلب|أطلب|i want|i need|i would like|request)/i.test(text)) return null;
    const t = C.text.norm(text), type = /حسن سير|conduct/.test(t) ? 'Good conduct letter' : /اثبات (طالب|قيد)|enrol\w* (certificate|letter)/.test(t) ? 'Enrolment certificate' : /كشف (ال)?علامات|transcript/.test(t) ? 'Transcript (official)' : null; if (!type) return null;
    return { text: lang === 'en' ? 'I prepared the request. Check the card, then confirm.' : 'جهزتلك الطلب. راجع البطاقة وبعدين أكّد.', op: 'request.send', input: { type, details: text } };
  }

  // Files in the chat: hand in homework, publish a lecture, import marks, or study from the file.
  withFiles(user, text, lang, att) {
    const en = lang === 'en', x = C.context(this.db, user, 'assistant'), t = C.text.norm(text), f = att[0], has = (...w) => w.some((k) => t.includes(C.text.norm(k))), body = f.text || '';
    if (user.role === 'student' && has('سلم', 'سلّم', 'تسليم', 'submit', 'hand in', 'واجب', 'homework')) {
      const l = x.all('SELECT a.*, c.name cn, c.name_ar car, s.course FROM assignments a JOIN sections s ON s.id=a.section_id JOIN courses c ON c.code=s.course JOIN enrollments e ON e.section_id=s.id WHERE e.student_id=? AND a.due>=? AND NOT EXISTS (SELECT 1 FROM submissions u WHERE u.assignment_id=a.id AND u.student_id=? AND u.score IS NOT NULL) ORDER BY a.due', user.personId, x.today, user.personId);
      const m = pickBy(l, text, (a) => [a.title, a.cn, a.car, a.course].join(' ')); if (!l.length) return { text: en ? 'No assignment is open now.' : 'ما في واجب مفتوح هلأ.' }; if (!m) return { text: (en ? 'Which assignment? ' : 'أي واجب؟ ') + l.map((a) => (en ? a.cn : a.car)).join(en ? ', ' : '، '), page: 'assign' };
      return { text: en ? `Ready to submit **${f.name}** for ${m.title}. Confirm to send it.` : `جاهز لتسليم **${f.name}** لـ ${m.title}. أكّد عشان ينبعت.`, op: 'assign.submit', input: { assignment: m.id, file: { id: f.id, name: f.name } } };
    }
    if (user.role === 'faculty') {
      const secs = x.all("SELECT s.*, c.name cn, c.name_ar car FROM sections s JOIN courses c ON c.code=s.course WHERE s.faculty_id=? AND s.status<>'Cancelled'", user.personId), sec = pickBy(secs, text, (s) => [s.course + '-' + s.no, s.course, s.cn, s.car].join(' '));
      if (/\.csv$/i.test(f.name) && has('علام', 'marks', 'grades')) { if (!sec) return { text: (en ? 'Which section? ' : 'أي شعبة؟ ') + secs.map((s) => s.course + '-' + s.no).join(', ') }; const r = C.marksFromCsv(body, R.inSection(x, sec.id)); if (!Object.keys(r.marks).length) return { text: (en ? 'No mark could be read. ' : 'ما قدرت أقرأ ولا علامة. ') + r.bad.map((b) => say(b, lang)).join(' ') }; return { text: (en ? `${Object.keys(r.marks).length} marks read from **${f.name}** for ${sec.course}-${sec.no}.` : `قرأت ${Object.keys(r.marks).length} علامات من **${f.name}** للشعبة ${sec.course}-${sec.no}.`) + (r.bad.length ? '\n' + r.bad.slice(0, 5).map((b) => '- ' + say(b, lang)).join('\n') : ''), op: 'marks.save', input: { section: sec.id, marks: r.marks } }; }
      if (has('انشر', 'نشر', 'publish', 'محاضره', 'lecture', 'ماده')) { if (!sec) return { text: (en ? 'For which section? ' : 'لأي شعبة؟ ') + secs.map((s) => s.course + '-' + s.no).join(', ') }; const wk = Number((text.match(/(?:week|أسبوع|اسبوع)\s*(\d{1,2})/i) || [])[1]) || Math.min(16, 1 + (x.get('SELECT MAX(week) w FROM materials WHERE section_id=?', sec.id).w || 0)); return { text: en ? `Ready to publish **${f.name}** to ${sec.course}-${sec.no}.` : `جاهز لنشر **${f.name}** للشعبة ${sec.course}-${sec.no}.`, op: 'content.publish', input: { sections: [sec.id], title: f.name.replace(/\.\w+$/, ''), type: 'Lecture notes', week: wk, file: { id: f.id, name: f.name } } }; }
    }
    if (user.role === 'student' && C.examNow(x, user.personId)) return { text: say(EXAM, lang) };
    if (C.text.sentences(body).length < 2) return { text: en ? `I saved **${f.name}**, but it has no text I can read. You can attach it to a submission or a request.` : `حفظت **${f.name}**، بس ما فيه نص بقدر أقرأه. بتقدر ترفقه مع تسليم أو طلب.`, page: 'files' };
    return { text: studyText(text, body, f.name, lang) };
  }
  // An answer to "Which section?" is short, so it is read together with the request that led to the question.
  direct(user, text, lang, conv) {
    const run = (t) => { try { return C.direct(this.db, user, t, lang); } catch (e) { if (!(e instanceof C.Stop)) throw e; return { text: say(e, lang) }; } }, before = this.asked.get(conv); this.asked.delete(conv);
    let r = run(text); if (!r && before && text.length < 90) { r = run(before + ' ' + text); if (r?.ask) r = null; } if (r?.ask) this.asked.set(conv, text); return r;
  }
  // Study requests about one of the student's own courses.
  study(user, text, lang) {
    if (user.role !== 'student' || !/(لخص|ملخص|تلخيص|summar|بطاقات|flash ?card|اختبرني|امتحنّ?ي|quiz me|practice question|اسئله تدريب|أسئلة تدريب|مصطلحات|key terms)/i.test(text)) return null;
    const x = C.context(this.db, user, 'assistant'), l = x.all("SELECT m.*, c.name cn, c.name_ar car, s.course FROM materials m JOIN sections s ON s.id=m.section_id JOIN courses c ON c.code=s.course JOIN enrollments e ON e.section_id=s.id WHERE e.student_id=? AND m.body IS NOT NULL AND m.type<>'Course outline' ORDER BY m.week DESC, m.rowid DESC", user.personId);
    if (!l.length) return null; const m = pickBy(l, text, (q) => [q.title, q.cn, q.car, q.course].join(' ')) || (new Set(l.map((q) => q.section_id)).size === 1 ? l[0] : null);
    if (!m) return { text: (lang === 'en' ? 'Which course? ' : 'أي مادة؟ ') + [...new Set(l.map((q) => (lang === 'en' ? q.cn : q.car)))].join(lang === 'en' ? ', ' : '، '), page: 'courses' };
    if (C.examNow(x, user.personId)?.course === m.course) return { text: say(EXAM, lang) };
    return { text: studyText(text, m.body, m.title, lang), page: 'courses' };
  }

  confirm(user, id, yes, lang) {
    const db = this.db, a = db.get('SELECT * FROM pending_actions WHERE id=? AND user_id=?', Number(id), user.id) || C.stop('Action not found', 'العملية غير موجودة', 404);
    if (a.status !== 'pending') return { card: this.card(a.id) };
    if (!yes) { db.run("UPDATE pending_actions SET status='cancelled', decided_at=? WHERE id=?", C.stamp(), a.id); return { card: this.card(a.id) }; }
    const s = J(a.summary_json, {}); let r = null;
    try { r = C.perform(db, user, s.op, s.input, 'assistant'); db.run("UPDATE pending_actions SET status='done', result=?, decided_at=? WHERE id=?", say(r.msg, lang), C.stamp(), a.id); } catch (e) { if (!(e instanceof C.Stop)) throw e; db.run("UPDATE pending_actions SET status='failed', result=?, decided_at=? WHERE id=?", say(e, lang), C.stamp(), a.id); }
    return { card: this.card(a.id), result: r };
  }
};
const EXAM = C.EXAM_TEXT = { en: 'Your exam is running now, so I cannot help with studying. I can help again when it ends. Good luck!', ar: 'امتحانك شغّال هلأ، فما بقدر أساعدك بالدراسة. برجع أساعدك لما يخلص. بالتوفيق!' };
C.pickBy = pickBy; C.say = say;
function pickBy(l, text, label) { const q = C.text.terms(ALIAS.reduce((t, [a, b]) => t.replace(a, b), text)); let best = null, two = false; l.forEach((o) => { const t = new Set(C.text.terms(label(o))); const digits = String(label(o)).match(/\d{6}(-\d+)?/g) || []; const s = q.filter((w) => [...t].some((v) => touch(v, w))).length + digits.filter((d) => text.includes(d)).length * 3; if (!s) return; if (!best || s > best.s) { best = { s, o }; two = false; } else if (s === best.s && (o.section_id || o.id) !== (best.o.section_id || best.o.id)) two = true; }); return best && !two ? best.o : l.length === 1 ? l[0] : null; }
function studyText(ask, body, name, lang) {
  const en = lang === 'en', t = C.text;
  if (/(بطاقات|flash ?card)/i.test(ask)) return (en ? `Cards from **${name}**:\n` : `بطاقات من **${name}**:\n`) + t.cards(body, 8).map((c) => `- **${c.q}**\n  ${c.a}`).join('\n');
  if (/(مصطلحات|key terms|keyword)/i.test(ask)) return (en ? `Key terms in **${name}**:\n` : `أهم المصطلحات في **${name}**:\n`) + t.keywords(body, 12).map((k) => `- ${k.word} (${k.n})`).join('\n');
  if (/(سؤال|اسئله|أسئلة|اختبرني|امتحن|quiz|question|test)/i.test(ask)) return (en ? `Practice questions from **${name}**:\n` : `أسئلة تدريبية من **${name}**:\n`) + t.questions(body, 5, String(+C.clock())).map((q, i) => `${i + 1}. ${q.text}\n   ${q.options.map((o, k) => String.fromCharCode(65 + k) + ') ' + (o === 'True' && !en ? 'صح' : o === 'False' && !en ? 'خطأ' : o)).join('  ')}\n   ${en ? 'Answer' : 'الجواب'}: ${q.answer === 'True' && !en ? 'صح' : q.answer === 'False' && !en ? 'خطأ' : q.answer}`).join('\n');
  const hits = /[؟?]/.test(ask) && !/(لخص|summar)/i.test(ask) ? t.answer(body, ask, 3) : []; if (hits.length) return (en ? `From **${name}**:\n` : `من **${name}**:\n`) + hits.map((h) => '- ' + h.text).join('\n');
  return (en ? `Summary of **${name}**:\n` : `ملخص **${name}**:\n`) + t.summary(body, 5).map((s) => '- ' + s.text).join('\n');
}

// Marks file: a header row with ID and any of first, second, cw, final. Nothing is saved here; wrong rows are listed.
C.marksFromCsv = (text, students) => {
  const ids = new Set(students.map((s) => s.id)), rows = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim()).map((l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (/[,;\t]/.test(ch)) { o.push(c); c = ''; } else c += ch; } o.push(c); return o.map((s) => s.trim()); });
  const bad = [], marks = {}; if (!rows.length) return { marks, bad: [T('The file is empty', 'الملف فاضي')] };
  const NAME = { first: ['first', 'first exam', 'الأول', 'الاول'], second: ['second', 'second exam', 'الثاني'], cw: ['cw', 'coursework', 'أعمال الفصل', 'اعمال الفصل'], final: ['final', 'final exam', 'النهائي'] };
  const head = rows[0].map((h) => h.toLowerCase().replace(/\s*\(?\/?\d*\)?$/, '').trim()), idc = head.findIndex((h) => ['id', 'student id', 'university id', 'الرقم الجامعي', 'رقم الطالب', 'الرقم'].includes(h)), cols = Object.entries(NAME).map(([k, l]) => [k, head.findIndex((h) => l.includes(h))]).filter(([, i]) => i >= 0);
  if (idc < 0 || !cols.length) return { marks, bad: [T('The first row needs a column "ID" and at least one of: first, second, cw, final', 'أول سطر لازم فيه عمود ID وواحد على الأقل من: first, second, cw, final')] };
  rows.slice(1).forEach((r, n) => { const id = r[idc]; if (!ids.has(id)) { bad.push(T(`Row ${n + 2}: ${id || 'no ID'} is not in this section`, `سطر ${n + 2}: ${id || 'بدون رقم'} مش بهاي الشعبة`)); return; } cols.forEach(([k, i]) => { const v = r[i]; if (v == null || v === '') return; const m = Number(v); if (!Number.isFinite(m) || m < 0 || m > C.WEIGHT[k]) { bad.push(T(`Row ${n + 2}: ${C.FIELD[k].en} "${v}" is not between 0 and ${C.WEIGHT[k]}`, `سطر ${n + 2}: ${C.FIELD[k].ar} "${v}" مش بين 0 و ${C.WEIGHT[k]}`)); return; } marks[id + '|' + k] = m; }); });
  return { marks, bad };
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
