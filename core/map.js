// JadarAI core, part 10: the system map.
// Pages, buttons that only show something, and the chains that connect the three platforms. Buttons that change data
// are not listed by hand: they come from the operations themselves (C.OPS), so the map cannot drift from the system.
(function (g) {
'use strict';
const C = g.JCORE, T = C.T;

// id: [group, icon, title, what the page is for, administration roles that see it (all when missing)]
const G = { a: T('Assistant', 'المساعد'), o: T('Overview', 'نظرة عامة'), ac: T('Academic affairs', 'الشؤون الأكاديمية'), f: T('Finance & services', 'المالية والخدمات'), ad: T('Administration', 'الإدارة'), t: T('Teaching', 'التدريس'), s: T('Students', 'الطلاب'), st: T('Study', 'الدراسة'), se: T('Services', 'الخدمات'), m: T('My account', 'حسابي') };
const own = {
  files: [G.m, 'file', T('My files', 'ملفاتي'), T('Files you uploaded or the assistant made', 'الملفات اللي رفعتها أو عملها المساعد')],
  notif: [G.m, 'bell', T('Notifications', 'الإشعارات'), T('Everything that happened to you, each one opens its page', 'كل اللي صار معك، وكل إشعار بفتح صفحته')],
  account: [G.m, 'lock', T('Password and devices', 'كلمة المرور والأجهزة'), T('Change your password and sign out other devices', 'غيّر كلمة المرور وطلّع الأجهزة الثانية')],
  map: [G.m, 'route', T('System map', 'خريطة النظام'), T('Every button: who presses it, what it changes, who is told and where it leads', 'كل زر: مين بضغطه، شو بغيّر، مين بوصله إشعار، ولوين بودّي')],
};
C.PAGES = {
  admin: {
    ai: [G.a, 'spark', T('Assistant', 'المساعد'), T('Ask or order in Arabic or English; nothing changes before you confirm', 'اسأل أو اطلب بالعربي أو الإنجليزي؛ وما بتغيّر إشي قبل تأكيدك')],
    dash: [G.o, 'home', T('Home', 'الرئيسية'), T('What needs you today and the university in numbers', 'شو بستنى قرارك اليوم والجامعة بالأرقام')],
    reports: [G.o, 'chart', T('Reports', 'التقارير'), T('Charts computed from live data, and files for Excel', 'رسوم محسوبة من البيانات الحية، وملفات لإكسل')],
    students: [G.ac, 'users', T('Students & admission', 'الطلاب والقبول'), T('Student records and admission applications', 'سجلات الطلاب وطلبات الالتحاق')],
    structure: [G.ac, 'book', T('Courses, plans & calendar', 'المواد والخطط والتقويم'), T('The catalogue, study plans and academic calendar', 'دليل المواد والخطط الدراسية والتقويم الجامعي')],
    timetable: [G.ac, 'cal', T('Sections & rooms', 'الشعب والقاعات'), T('Open, move, merge and cancel sections without clashes', 'فتح ونقل ودمج وإلغاء الشعب بدون تعارض')],
    registration: [G.ac, 'clip', T('Registration', 'التسجيل'), T('Registration windows, exceptions and waiting lists', 'فترات التسجيل والاستثناءات وقوائم الانتظار')],
    exams: [G.ac, 'pen', T('Exams', 'الامتحانات'), T('Exam timetable, seats and make-up exams', 'جدول الامتحانات والمقاعد والتعويضي')],
    grades: [G.ac, 'shield', T('Grade approval', 'اعتماد العلامات'), T('Department head, dean, then registrar', 'رئيس القسم، ثم العميد، ثم القبول والتسجيل')],
    graduation: [G.ac, 'cap', T('Graduation', 'التخرج'), T('Audit, clearances and graduates', 'تدقيق التخرج وبراءة الذمة والخريجين')],
    finance: [G.f, 'wallet', T('Finance', 'المالية'), T('Fees, payments, installments, scholarships and holds', 'الرسوم والدفعات والأقساط والمنح والحجوزات'), ['finance', 'registrar', 'president']],
    requests: [G.f, 'inbox', T('Requests', 'الطلبات'), T('Student requests with a due date for each', 'طلبات الطلاب ولكل طلب مهلة')],
    documents: [G.f, 'file', T('Documents', 'الوثائق'), T('Signed documents anyone can verify', 'وثائق موقّعة أي حدا بقدر يتحقق منها')],
    staff: [G.ad, 'brief', T('Instructors', 'الهيئة التدريسية'), T('Teaching load, evaluations and leave', 'العبء التدريسي والتقييمات والإجازات')],
    announce: [G.ad, 'mega', T('Announcements', 'الإعلانات'), T('Reach one group or everyone', 'وصّل لفئة أو للكل')],
    security: [G.ad, 'lock', T('Accounts & audit', 'الحسابات والسجل'), T('Accounts, roles, university rules and a tamper-evident log', 'الحسابات والأدوار وقواعد الجامعة وسجل بكشف أي تلاعب'), ['sysadmin', 'registrar', 'president']],
    ...own,
  },
  faculty: {
    ai: [G.a, 'spark', T('Assistant', 'المساعد'), T('Ask or order in Arabic or English; nothing changes before you confirm', 'اسأل أو اطلب بالعربي أو الإنجليزي؛ وما بتغيّر إشي قبل تأكيدك')],
    dash: [G.o, 'home', T('Home', 'الرئيسية'), T('Today, and what is waiting for you', 'اليوم وشو بستناك')],
    schedule: [G.o, 'cal', T('Timetable & duties', 'الجدول والمراقبات'), T('Lectures, exams, invigilation and the calendar', 'المحاضرات والامتحانات والمراقبة والتقويم')],
    sections: [G.t, 'layers', T('My sections', 'شعبي'), T('Class lists, syllabus and course forum', 'قوائم الطلاب وخطة المادة والمنتدى')],
    content: [G.t, 'upload', T('Course material', 'المواد التعليمية'), T('Publish lectures and see who opened them', 'انشر المحاضرات وشوف كم واحد فتحها')],
    assign: [G.t, 'task', T('Assignments', 'الواجبات'), T('Create assignments with a rubric', 'أنشئ واجبات مع معايير تصحيح')],
    grading: [G.t, 'check', T('Grading', 'التصحيح'), T('Read answers, check similarity, mark and release', 'اقرأ الأجوبة، افحص التشابه، صحّح وأظهر العلامات')],
    quizzes: [G.t, 'quiz', T('Quizzes', 'الاختبارات القصيرة'), T('Question bank, automatic marking and item analysis', 'بنك أسئلة وتصحيح تلقائي وتحليل للأسئلة')],
    gradebook: [G.t, 'table', T('Gradebook', 'سجل العلامات'), T('Marks, final submission and corrections', 'العلامات والتسليم النهائي والتعديلات')],
    attendance: [G.t, 'qr', T('Attendance', 'الحضور'), T('A live code that changes every 15 seconds, or by hand', 'رمز حي بتغيّر كل 15 ثانية، أو يدويًا')],
    excuses: [G.t, 'xfile', T('Excuses & make-ups', 'الأعذار والتعويضي'), T('Decide on excuses and recommend make-up exams', 'بتّ بالأعذار ووصّي بالامتحانات التعويضية')],
    advising: [G.s, 'compass', T('Advising', 'الإرشاد'), T('Your advisees, their plans and notes', 'طلابك بالإرشاد وخططهم وملاحظاتك')],
    office: [G.s, 'clock', T('Office hours', 'الساعات المكتبية'), T('Slots students can book', 'مواعيد بقدر الطالب يحجزها')],
    messages: [G.s, 'chat', T('Messages & announcements', 'الرسائل والإعلانات'), T('Write to one student or a whole section', 'راسل طالب أو أعلن لشعبة')],
    analytics: [G.s, 'chart', T('Analytics', 'التحليلات'), T('Marks, risk and anonymous evaluations', 'العلامات والطلاب المتعثرين والتقييمات')],
    frequests: [G.m, 'inbox', T('My leave requests', 'إجازاتي'), T('Ask for leave and follow the answer', 'اطلب إجازة وتابع الرد')],
    ...own,
  },
  student: {
    ai: [G.a, 'spark', T('Assistant', 'المساعد'), T('Ask or order in Arabic or English; nothing changes before you confirm', 'اسأل أو اطلب بالعربي أو الإنجليزي؛ وما بتغيّر إشي قبل تأكيدك')],
    dash: [G.o, 'home', T('Home', 'الرئيسية'), T('Today, and what needs you', 'اليوم وشو مطلوب منك')],
    profile: [G.o, 'id', T('Profile & digital ID', 'الملف والبطاقة'), T('Your record and contact details', 'سجلك وبيانات تواصلك')],
    register: [G.st, 'plus', T('Registration', 'التسجيل'), T('Register, drop, wait for a seat or plan with your adviser', 'سجّل، اسحب، استنى مقعد أو خطّط مع مرشدك')],
    timetable: [G.st, 'cal', T('Timetable & exams', 'الجدول والامتحانات'), T('Week, exams with seats, and the calendar', 'الأسبوع والامتحانات مع المقاعد والتقويم')],
    courses: [G.st, 'book', T('My courses', 'موادي'), T('Lectures, study tools, forum and syllabus', 'المحاضرات وأدوات الدراسة والمنتدى وخطة المادة')],
    assign: [G.st, 'task', T('Assignments', 'الواجبات'), T('Submit and get a receipt', 'سلّم وخد إيصال')],
    quizzes: [G.st, 'quiz', T('Quizzes', 'الاختبارات القصيرة'), T('Timed quizzes marked at once', 'اختبارات بوقت وبتتصحّح فورًا')],
    grades: [G.st, 'shield', T('Grades & GPA', 'العلامات والمعدل'), T('This semester, transcript and GPA calculator', 'هالفصل وكشف العلامات وحاسبة المعدل')],
    attendance: [G.st, 'qr', T('Attendance & excuses', 'الحضور والأعذار'), T('Check in, send excuses and ask for make-up exams', 'سجّل حضورك وقدّم أعذار واطلب تعويضي')],
    plan: [G.st, 'route', T('Study plan', 'الخطة الدراسية'), T('What is done, what is open and what is left to graduate', 'شو خلصت وشو مفتوح وشو ضايل للتخرج')],
    finance: [G.se, 'wallet', T('Finance', 'المالية'), T('Invoice, payments and installments', 'الفاتورة والدفعات والأقساط')],
    services: [G.se, 'inbox', T('Requests & documents', 'الطلبات والوثائق'), T('Ask the university and get signed documents', 'اطلب من الجامعة وخد وثائق موقّعة')],
    campus: [G.se, 'bank', T('Campus bookings', 'حجوزات الجامعة'), T('Study rooms, labs, counselling and careers', 'غرف دراسة ومختبرات وإرشاد وتوظيف')],
    office: [G.se, 'clock', T('Advising & office hours', 'الإرشاد والساعات المكتبية'), T('Your adviser, notes and bookings', 'مرشدك وملاحظاته وحجوزاتك')],
    messages: [G.se, 'chat', T('Messages', 'الرسائل'), T('Your instructors and adviser', 'مدرّسينك ومرشدك')],
    eval: [G.se, 'star', T('Course evaluation', 'تقييم المواد'), T('Anonymous: your name is stored apart from your answers', 'بدون اسم: إجاباتك بتتخزّن منفصلة عن اسمك')],
    ...own,
  },
  public: {
    home: [G.o, 'home', T('Sign in', 'تسجيل الدخول'), T('Choose a platform and sign in', 'اختار المنصة وادخل')],
    apply: [G.o, 'cap', T('Admission', 'القبول'), T('Apply to the university and follow your application', 'قدّم طلب التحاق وتابعه')],
    verify: [G.o, 'shield', T('Verify a document', 'التحقق من وثيقة'), T('Check that a document is genuine by its code or QR', 'تأكد إن الوثيقة أصلية من رمزها أو الـ QR')],
  },
};
C.PORTALS = { admin: T('Administration', 'الإدارة'), faculty: T('Faculty', 'الهيئة التدريسية'), student: T('Student', 'الطالب'), public: T('Visitors', 'الزوّار') };
C.pageOpen = (user, portal, id) => { const p = C.PAGES[portal]?.[id]; return !!p && (!p[4] || p[4].includes(user?.adminRole)); };

// Buttons that only show, move or download something on the person's own screen.
const view = (id, en, ar, at, gen, gar, to) => ({ name: id, t: [en, ar], at, gives: [gen, gar], to: to || null });
const EVERY = ['admin', 'faculty', 'student'];
C.VIEWS = [
  view('go', 'Open a page', 'فتح صفحة', ['*'], 'The page itself', 'الصفحة نفسها'),
  view('signin', 'Sign in', 'تسجيل الدخول', ['public/home'], 'Your own platform, or a clear reason why not', 'منصتك، أو سبب واضح ليش لأ', 'dash'),
  view('demo', 'Fill a demo account', 'تعبئة حساب تجريبي', ['public/home'], 'The username and password fields filled in', 'خانات الاسم وكلمة المرور معبّاة'),
  view('portal', 'Switch platform', 'تبديل المنصة', ['*'], 'The other platform; it asks you to sign in if you are not signed in there', 'المنصة الثانية؛ وبتطلب دخول إذا مش داخل عليها', 'dash'),
  view('logout', 'Sign out', 'تسجيل الخروج', ['*'], 'The sign-in page; the session ends on the server', 'صفحة الدخول؛ والجلسة بتنتهي على السيرفر', 'home'),
  view('lang', 'Change the language', 'تغيير اللغة', ['*'], 'The same page in the other language', 'نفس الصفحة باللغة الثانية'),
  view('mobile', 'Phone view', 'عرض الموبايل', ['*'], 'The same platform inside a phone frame', 'نفس المنصة بشكل موبايل'),
  view('menu', 'Open the full menu', 'فتح القائمة الكاملة', ['*'], 'Every page of the platform', 'كل صفحات المنصة'),
  view('search', 'Search', 'بحث', ['*'], 'Pages, buttons, students and courses', 'صفحات وأزرار وطلاب ومواد'),
  view('close', 'Close the window', 'إغلاق النافذة', ['*'], 'The page behind it', 'الصفحة اللي وراها'),
  view('tab', 'Change the tab', 'تغيير التبويب', ['*'], 'The other list of the same page', 'القائمة الثانية بنفس الصفحة'),
  view('pick', 'Choose an item', 'اختيار عنصر', ['*'], 'The details of what you chose', 'تفاصيل اللي اخترته'),
  view('filter', 'Filter a list', 'تصفية قائمة', ['*'], 'The matching rows', 'الأسطر المطابقة'),
  view('show', 'Open a form', 'فتح نموذج', ['*'], 'A form whose button is listed with the operations', 'نموذج زرّه مذكور مع العمليات'),
  view('openfile', 'Open a file', 'فتح ملف', ['*'], 'The exact file that was uploaded', 'نفس الملف اللي انرفع'),
  view('print', 'Print or save as PDF', 'طباعة أو حفظ PDF', ['student/services', 'student/timetable', 'student/grades', 'admin/documents', 'admin/graduation', 'admin/requests', 'faculty/gradebook', 'student/finance'], 'The print window with the document only', 'نافذة الطباعة وفيها الوثيقة بس'),
  view('csv', 'Download the table', 'تنزيل الجدول', ['faculty/sections', 'faculty/gradebook'], 'A CSV file that opens in Excel', 'ملف CSV بفتح على إكسل'),
  view('csvin', 'Read marks from a file', 'قراءة العلامات من ملف', ['faculty/gradebook'], 'Marks filled into the table, with wrong rows listed; nothing is saved yet', 'العلامات معبّاة بالجدول والأسطر الغلط مذكورة؛ وما انحفظ إشي لسا'),
  view('ics', 'Add to my calendar', 'إضافة لتقويمي', ['student/timetable', 'faculty/schedule'], 'A calendar file for Google, Apple or Outlook', 'ملف تقويم لجوجل أو أبل أو أوتلوك'),
  view('allpresent', 'Mark all present', 'الكل حاضر', ['faculty/attendance'], 'Every row set to present; saved only when you press Save', 'كل الأسطر حاضر؛ وما بنحفظ إلا بزر الحفظ'),
  view('usesuggest', 'Use the suggested mark', 'استخدام العلامة المقترحة', ['faculty/grading'], 'The mark and feedback fields filled; you still decide', 'خانات العلامة والملاحظة معبّاة؛ والقرار إلك'),
  view('calc', 'GPA calculator', 'حاسبة المعدل', ['student/grades'], 'The GPA after the grades you chose', 'المعدل بعد العلامات اللي اخترتها'),
  view('practice', 'Answer a practice question', 'جواب سؤال تدريبي', ['student/courses'], 'Right or wrong with the sentence from the lecture', 'صح أو غلط مع الجملة من المحاضرة'),
  view('flip', 'Turn a card', 'قلب بطاقة', ['student/courses'], 'The other side of the card', 'الوجه الثاني للبطاقة'),
  view('speak', 'Read aloud', 'قراءة بصوت عالي', ['student/courses', 'student/ai', 'faculty/ai', 'admin/ai'], 'The text spoken by your device', 'النص بصوت جهازك'),
  view('mic', 'Speak your request', 'احكي طلبك', EVERY.map((p) => p + '/ai'), 'Your words written in the box', 'كلامك مكتوب بالخانة'),
  view('ask', 'Ask the assistant', 'سؤال المساعد', EVERY.map((p) => p + '/ai'), 'An answer from your own data, or a card to confirm', 'جواب من بياناتك، أو بطاقة تأكيد'),
  view('confirm', 'Confirm what the assistant prepared', 'تأكيد اللي جهّزه المساعد', EVERY.map((p) => p + '/ai'), 'The same operation as the button on the page, with the same checks', 'نفس عملية الزر الموجود بالصفحة وبنفس الفحوصات'),
  view('cancel', 'Cancel what the assistant prepared', 'إلغاء اللي جهّزه المساعد', EVERY.map((p) => p + '/ai'), 'Nothing changes', 'ما بتغيّر إشي'),
  view('newchat', 'New conversation', 'محادثة جديدة', EVERY.map((p) => p + '/ai'), 'An empty conversation; old ones stay in the list', 'محادثة فاضية؛ والقديمة بتضل بالقائمة'),
  view('openchat', 'Open an earlier conversation', 'فتح محادثة سابقة', EVERY.map((p) => p + '/ai'), 'The whole conversation', 'المحادثة كاملة'),
  view('attach', 'Attach a file', 'إرفاق ملف', EVERY.map((p) => p + '/ai'), 'The file beside your next message', 'الملف مع رسالتك الجاية'),
  view('prefill', 'Fill the form from a row', 'تعبئة النموذج من سطر', ['*'], 'The form ready to edit', 'النموذج جاهز للتعديل'),
  view('scan', 'Scan the QR with the camera', 'مسح الـ QR بالكاميرا', ['student/attendance'], 'The code read and sent', 'الرمز انقرأ وانبعت'),
  view('photos', 'Turn photos into one PDF', 'صوّر الواجب لملف PDF', ['student/assign'], 'One PDF of your pages in order, attached to the submission', 'ملف PDF واحد لصفحاتك بالترتيب، مرفق مع التسليم'),
  view('photo', 'Arrange the pages', 'ترتيب الصفحات', ['student/assign'], 'The pages in the order and direction you chose', 'الصفحات بالترتيب والاتجاه اللي اخترته'),
  view('comfort', 'Reading comfort', 'راحة القراءة', ['admin/account', 'faculty/account', 'student/account'], 'Larger text, stronger contrast or no motion, kept on this device', 'خط أكبر أو تباين أوضح أو بدون حركة، وبتنحفظ على هالجهاز'),
  view('reset', 'Reset the demo data', 'إرجاع بيانات التجربة', ['public/home'], 'The starting data (the demo link only, on this browser)', 'بيانات البداية (برابط التجربة فقط وعلى هاد المتصفح)'),
  view('explain', 'Explain the buttons', 'شرح الأزرار', ['*'], 'While it is on, pressing a button shows what it is linked to instead of running it', 'لما يكون شغال، ضغط أي زر بفرجيك وين مربوط بدل ما ينفّذه'),
  view('mapfilter', 'Search the map', 'بحث بالخريطة', EVERY.map((p) => p + '/map'), 'The matching buttons', 'الأزرار المطابقة'),
];

// The chains that run through more than one platform. Each step is [operation, page where it is pressed].
const flow = (en, ar, steps) => ({ t: T(en, ar), steps });
C.FLOWS = [
  flow('Choosing next semester', 'اختيار مواد الفصل', [['cart.fill', 'student/register'], ['plan.send', 'student/register'], ['plan.decide', 'faculty/advising'], ['fees.pay', 'student/finance']]),
  flow('Moving a lecture', 'تغيير وقت أو قاعة محاضرة', [['section.ask', 'faculty/schedule'], ['section.answer', 'admin/timetable'], ['attendance.save', 'faculty/attendance']]),
  flow('The course report', 'تقرير المادة آخر الفصل', [['eval.send', 'student/eval'], ['course.report', 'faculty/analytics'], ['course.report.answer', 'admin/reports']]),
  flow('A student activity', 'نشاط طلابي', [['event.add', 'admin/announce'], ['event.join', 'student/campus'], ['event.here', 'admin/announce']]),
  flow('From an application to a first timetable', 'من طلب الالتحاق لأول جدول', [['admission.apply', 'public/apply'], ['admission.decide', 'admin/students'], ['cart.set', 'student/register'], ['plan.send', 'student/register'], ['plan.decide', 'faculty/advising'], ['fees.pay', 'student/finance']]),
  flow('A full section', 'شعبة ممتلئة', [['waitlist.join', 'student/register'], ['section.edit', 'admin/timetable'], ['register.drop', 'student/register'], ['section.open', 'admin/timetable']]),
  flow('An assignment', 'الواجب', [['content.publish', 'faculty/content'], ['assign.create', 'faculty/assign'], ['assign.submit', 'student/assign'], ['submission.grade', 'faculty/grading'], ['submission.release', 'faculty/grading']]),
  flow('A quiz', 'الاختبار القصير', [['quiz.create', 'faculty/quizzes'], ['quiz.generate', 'faculty/quizzes'], ['quiz.publish', 'faculty/quizzes'], ['quiz.start', 'student/quizzes'], ['quiz.submit', 'student/quizzes']]),
  flow('Final grades', 'العلامات النهائية', [['marks.save', 'faculty/gradebook'], ['grades.submit', 'faculty/gradebook'], ['grades.approve', 'admin/grades'], ['grades.approve', 'admin/grades'], ['grades.approve', 'admin/grades'], ['grades.change', 'faculty/gradebook'], ['grades.change.decide', 'admin/grades']]),
  flow('Attendance', 'الحضور', [['checkin.open', 'faculty/attendance'], ['checkin.mark', 'student/attendance'], ['checkin.close', 'faculty/attendance'], ['excuse.send', 'student/attendance'], ['excuse.decide', 'faculty/excuses']]),
  flow('A make-up exam', 'الامتحان التعويضي', [['makeup.ask', 'student/attendance'], ['makeup.recommend', 'faculty/excuses'], ['makeup.decide', 'admin/exams']]),
  flow('A request and its document', 'طلب ووثيقته', [['request.send', 'student/services'], ['request.update', 'admin/requests'], ['request.answer', 'student/services'], ['request.issue', 'admin/requests'], ['request.close', 'student/services']]),
  flow('Fees and holds', 'الرسوم والحجز', [['finance.hold', 'admin/finance'], ['fees.split', 'student/finance'], ['fees.pay', 'student/finance'], ['finance.pay', 'admin/finance']]),
  flow('Graduation', 'التخرج', [['grad.start', 'admin/graduation'], ['grad.clear', 'admin/graduation'], ['grad.approve', 'admin/graduation'], ['doc.revoke', 'admin/documents']]),
  flow('An instructor\'s leave', 'إجازة مدرّس', [['leave.request', 'faculty/frequests'], ['leave.decide', 'admin/staff']]),
];

// One flat list for the map page, the documentation and the tests.
// Not a line but a choice: any one of the later steps gives the waiting student a seat.
C.FLOWS.find((f) => f.t.en === 'A full section').or = T('Any one of the next three steps gives the waiting student a seat', 'أي وحدة من الخطوات الثلاث الجاية بتعطي الطالب المستنّي مقعد');
C.mapRows = () => {
  const rows = [];
  C.OPS.forEach((o) => rows.push({ kind: 'op', name: o.name, t: o.t, who: C.whoText(o), whoKeys: o.who, at: o.at || [], needs: Object.entries(o.in).filter(([, r]) => r.includes('!')).map(([k]) => C.FIELD[k] || T(k)), does: o.does ? T(...o.does) : null, gives: o.gives ? T(...o.gives) : null, tells: o.tells, shows: o.shows, confirm: !!o.confirm }));
  C.READS.forEach((o) => rows.push({ kind: 'read', name: o.name, t: o.t, who: o.who.includes('guest') ? T('Everyone', 'الكل') : C.whoText(o), whoKeys: o.who, at: o.at || [], needs: Object.entries(o.in).filter(([, r]) => r.includes('!')).map(([k]) => C.FIELD[k] || T(k)), does: null, gives: T(...o.gives), tells: [], shows: [] }));
  C.VIEWS.forEach((v) => rows.push({ kind: 'view', name: v.name, t: v.t, who: T('Everyone on that page', 'كل من بالصفحة'), whoKeys: [], at: v.at, needs: [], does: null, gives: T(...v.gives), tells: [], shows: [], to: v.to }));
  return rows;
};
C.pageTitle = (ref) => { if (ref === '*') return T('Every page', 'كل الصفحات'); const [p, id] = ref.split('/'); const q = C.PAGES[p]?.[id]; return q ? T(`${C.PORTALS[p].en} › ${q[2].en}`, `${C.PORTALS[p].ar} › ${q[2].ar}`) : T(ref); };
// Problems in the map itself: a page that does not exist, a flow step with an unknown button, a button without a description.
C.mapProblems = () => {
  const bad = [], ok = (ref) => ref === '*' || (([p, id]) => !!C.PAGES[p]?.[id])(ref.split('/'));
  C.mapRows().forEach((r) => { if (!r.at.length) bad.push(r.name + ': no page'); [...r.at, ...r.shows].forEach((ref) => { if (!ok(ref)) bad.push(`${r.name}: unknown page ${ref}`); }); if (!r.gives) bad.push(r.name + ': no result text'); if (r.kind === 'op' && !r.does) bad.push(r.name + ': no description'); if (r.kind === 'op') r.at.forEach((ref) => { const p = ref.split('/')[0], role = p === 'public' ? 'guest' : p; if (!r.whoKeys.some((w) => w.split(':')[0] === role)) bad.push(`${r.name}: ${ref} is not a page of the people who may press it`); }); });
  C.FLOWS.forEach((f) => f.steps.forEach(([o, at]) => { if (!C.OPS.has(o)) bad.push(`${f.t.en}: unknown ${o}`); else if (!C.OPS.get(o).at.includes(at)) bad.push(`${f.t.en}: ${o} is not on ${at}`); }));
  return bad;
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
