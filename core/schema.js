// JadarAI core, part 2: the tables the operations need on top of the assistant engine's tables.
// migrate() can run on every start: it only adds what is missing.
(function (g) {
'use strict';
const C = g.JCORE;

const TABLES = `
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, portal TEXT NOT NULL, created_at TEXT NOT NULL, seen_at TEXT NOT NULL, agent TEXT, revoked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS blobs (id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, sha TEXT NOT NULL, data BLOB NOT NULL, text TEXT, owner TEXT NOT NULL, scope TEXT NOT NULL DEFAULT 'mine', ref TEXT, origin TEXT NOT NULL DEFAULT 'upload', created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_blobs_owner ON blobs(owner, scope);
CREATE TABLE IF NOT EXISTS notif_reads (notification_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (notification_id, user_id));

CREATE TABLE IF NOT EXISTS withdrawals (student_id TEXT NOT NULL, section_id TEXT NOT NULL, course TEXT NOT NULL, term TEXT NOT NULL, reason TEXT, at TEXT NOT NULL, PRIMARY KEY (student_id, section_id));
CREATE TABLE IF NOT EXISTS waitlist (student_id TEXT NOT NULL, section_id TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (student_id, section_id));
CREATE TABLE IF NOT EXISTS cart (student_id TEXT NOT NULL, section_id TEXT NOT NULL, PRIMARY KEY (student_id, section_id));
CREATE TABLE IF NOT EXISTS reg_plans (id TEXT PRIMARY KEY, student_id TEXT NOT NULL, sections TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Pending adviser', note TEXT, at TEXT NOT NULL, decided_at TEXT);

CREATE TABLE IF NOT EXISTS materials (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL, week INTEGER NOT NULL DEFAULT 1, body TEXT, file_id TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS material_views (material_id TEXT NOT NULL, student_id TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (material_id, student_id));
CREATE TABLE IF NOT EXISTS makeups (id TEXT PRIMARY KEY, student_id TEXT NOT NULL, section_id TEXT NOT NULL, exam TEXT NOT NULL, reason TEXT NOT NULL, file_id TEXT, status TEXT NOT NULL, date TEXT, time TEXT, hall TEXT, note TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS checkins (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, date TEXT NOT NULL, secret TEXT NOT NULL, opened_at TEXT NOT NULL, closed_at TEXT);
CREATE TABLE IF NOT EXISTS checkin_marks (checkin_id TEXT NOT NULL, student_id TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (checkin_id, student_id));

CREATE TABLE IF NOT EXISTS quizzes (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, title TEXT NOT NULL, minutes INTEGER NOT NULL, opens TEXT NOT NULL, closes TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'Draft', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS questions (id TEXT PRIMARY KEY, faculty_id TEXT NOT NULL, course TEXT NOT NULL, quiz_id TEXT, kind TEXT NOT NULL, text TEXT NOT NULL, options TEXT, answer TEXT NOT NULL, marks REAL NOT NULL DEFAULT 1, source TEXT);
CREATE INDEX IF NOT EXISTS ix_questions_quiz ON questions(quiz_id);
CREATE TABLE IF NOT EXISTS quiz_attempts (id TEXT PRIMARY KEY, quiz_id TEXT NOT NULL, student_id TEXT NOT NULL, started_at TEXT NOT NULL, ends_at TEXT NOT NULL, submitted_at TEXT, answers TEXT, score REAL, max REAL, detail TEXT);

CREATE TABLE IF NOT EXISTS grade_steps (id INTEGER PRIMARY KEY AUTOINCREMENT, section_id TEXT NOT NULL, step TEXT NOT NULL, actor TEXT NOT NULL, note TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS grade_changes (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, student_id TEXT NOT NULL, component TEXT NOT NULL, old REAL, new REAL NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Pending', note TEXT, at TEXT NOT NULL, decided_at TEXT);
CREATE TABLE IF NOT EXISTS evals (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, clarity INTEGER NOT NULL, fairness INTEGER NOT NULL, support INTEGER NOT NULL, overall INTEGER NOT NULL, comment TEXT);
CREATE TABLE IF NOT EXISTS eval_done (student_id TEXT NOT NULL, section_id TEXT NOT NULL, PRIMARY KEY (student_id, section_id));

CREATE TABLE IF NOT EXISTS leaves (id TEXT PRIMARY KEY, faculty_id TEXT NOT NULL, type TEXT NOT NULL, from_date TEXT NOT NULL, to_date TEXT NOT NULL, reason TEXT, status TEXT NOT NULL DEFAULT 'Pending', note TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, from_key TEXT NOT NULL, to_key TEXT NOT NULL, body TEXT NOT NULL, at TEXT NOT NULL, read_at TEXT);
CREATE TABLE IF NOT EXISTS forum_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, section_id TEXT NOT NULL, author_key TEXT NOT NULL, parent_id INTEGER, body TEXT NOT NULL, answer INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS advising_notes (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id TEXT NOT NULL, faculty_id TEXT NOT NULL, body TEXT NOT NULL, shared INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS request_events (id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT NOT NULL, at TEXT NOT NULL, actor TEXT NOT NULL, status TEXT NOT NULL, note TEXT);
CREATE TABLE IF NOT EXISTS applications (ref TEXT PRIMARY KEY, name TEXT NOT NULL, name_ar TEXT, national_id TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, program TEXT NOT NULL, branch TEXT NOT NULL, average REAL NOT NULL, file_id TEXT, status TEXT NOT NULL DEFAULT 'Submitted', note TEXT, student_id TEXT, at TEXT NOT NULL, decided_at TEXT);
CREATE TABLE IF NOT EXISTS transfers (id TEXT PRIMARY KEY, student_id TEXT NOT NULL, course TEXT NOT NULL, university TEXT NOT NULL, grade TEXT NOT NULL, actor TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS clearances (student_id TEXT NOT NULL, unit TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Pending', actor TEXT, note TEXT, at TEXT NOT NULL, PRIMARY KEY (student_id, unit));
CREATE TABLE IF NOT EXISTS graduates (student_id TEXT PRIMARY KEY, term TEXT NOT NULL, gpa REAL NOT NULL, honours TEXT, approved_by TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS installments (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id TEXT NOT NULL, due TEXT NOT NULL, amount REAL NOT NULL, paid_at TEXT);
CREATE TABLE IF NOT EXISTS exam_seats (exam_id TEXT NOT NULL, student_id TEXT NOT NULL, seat TEXT NOT NULL, PRIMARY KEY (exam_id, student_id));
CREATE TABLE IF NOT EXISTS calendar (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, to_date TEXT, title TEXT NOT NULL, title_ar TEXT, kind TEXT NOT NULL DEFAULT 'Academic');
CREATE TABLE IF NOT EXISTS resources (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_ar TEXT, kind TEXT NOT NULL, capacity INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, student_id TEXT NOT NULL, resource_id TEXT NOT NULL, date TEXT NOT NULL, slot TEXT NOT NULL, at TEXT NOT NULL, UNIQUE (resource_id, date, slot, student_id));
CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, title TEXT NOT NULL, title_ar TEXT, body TEXT NOT NULL, body_ar TEXT, date TEXT NOT NULL, time TEXT NOT NULL, place TEXT NOT NULL, capacity INTEGER NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS event_people (event_id TEXT NOT NULL, student_id TEXT NOT NULL, here INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL, PRIMARY KEY (event_id, student_id));
CREATE TABLE IF NOT EXISTS course_reports (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, faculty_id TEXT NOT NULL, body TEXT NOT NULL, note TEXT NOT NULL, at TEXT NOT NULL, reply TEXT, by_name TEXT, answered_at TEXT);
CREATE TABLE IF NOT EXISTS section_asks (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, faculty_id TEXT NOT NULL, days TEXT NOT NULL, start TEXT NOT NULL, room TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Pending', note TEXT, at TEXT NOT NULL);
`;

const COLUMNS = {
  users: { last_login: 'TEXT', must_change: 'INTEGER NOT NULL DEFAULT 0', lang: 'TEXT', totp: 'TEXT', totp_on: 'INTEGER NOT NULL DEFAULT 0' },
  notifications: { text_ar: 'TEXT', page: 'TEXT' },
  audit_log: { action_ar: 'TEXT', op: 'TEXT', entity: 'TEXT', before: 'TEXT', after: 'TEXT', hash: 'TEXT' },
  students: { emergency: 'TEXT', address: 'TEXT', national_id: 'TEXT' },
  faculty: { phone: 'TEXT', bio: 'TEXT' },
  sections: { status: "TEXT NOT NULL DEFAULT 'Open'", syllabus: 'TEXT' },
  assignments: { types: "TEXT NOT NULL DEFAULT 'pdf,docx,txt,jpg,png,zip'", rubric: 'TEXT', file_id: 'TEXT', created_at: 'TEXT' },
  submissions: { text: 'TEXT', file_id: 'TEXT', attempt: 'INTEGER NOT NULL DEFAULT 1', late: 'INTEGER NOT NULL DEFAULT 0', rubric: 'TEXT' },
  excuses: { file_id: 'TEXT', note: 'TEXT' },
  requests: { due: 'TEXT', reply: 'TEXT', file_id: 'TEXT', target: 'TEXT', rating: 'INTEGER' },
  documents: { status: "TEXT NOT NULL DEFAULT 'Valid'", snapshot: 'TEXT', sign: 'TEXT' },
  announcements: { expires: 'TEXT', pinned: 'INTEGER NOT NULL DEFAULT 0' },
  section_announcements: { expires: 'TEXT', pinned: 'INTEGER NOT NULL DEFAULT 0' }, // the engine joins both announcement tables, so they keep the same columns
  payments: { method: 'TEXT' },
  pending_actions: { via: 'TEXT' },
};

// Two starting tables carry a CHECK that is narrower than the real roles and attendance states, so they are rebuilt once.
function widen(db) {
  const sqlOf = (t) => db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", t)?.sql || '';
  const rebuild = (t, sql) => {
    db.exec('PRAGMA foreign_keys = OFF');
    C.tx(db, () => { db.run(sql.replace(new RegExp('CREATE TABLE "?' + t + '"?'), `CREATE TABLE ${t}_new`)); db.run(`INSERT INTO ${t}_new SELECT * FROM ${t}`); db.run(`DROP TABLE ${t}`); db.run(`ALTER TABLE ${t}_new RENAME TO ${t}`); });
    db.exec('PRAGMA foreign_keys = ON');
  };
  const u = sqlOf('users'); if (/admin_role IN/.test(u)) rebuild('users', u.replace(/CHECK \(admin_role IS NULL OR admin_role IN \([^)]*\)\)/, ''));
  const a = sqlOf('attendance'); if (!/'E'/.test(a)) rebuild('attendance', a.replace("('P','A','L')", "('P','A','L','E')"));
}

C.migrate = (db) => {
  widen(db);
  db.exec(TABLES);
  for (const [t, cols] of Object.entries(COLUMNS)) {
    const have = new Set(db.all(`PRAGMA table_info(${t})`).map((r) => r.name));
    for (const [c, type] of Object.entries(cols)) if (!have.has(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${type}`);
  }
  if (!db.get("SELECT 1 FROM settings WHERE key='core_seed'")) C.tx(db, () => { C.seedCore(db); db.run("INSERT INTO settings(key,value) VALUES('core_seed','1')"); C.sealAudit(db); });
  if (C.seedMore && !db.get("SELECT 1 FROM settings WHERE key='more_seed'")) C.tx(db, () => { C.seedMore(db); db.run("INSERT INTO settings(key,value) VALUES('more_seed','1')"); });
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
