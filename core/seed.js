// JadarAI core, part 5: starting data for the tables this system adds.
// All people are fictional. The lecture notes are short original texts, so the study tools have something real to read.
(function (g) {
'use strict';
const C = g.JCORE, ymd = C.ymd;

const NOTES = {
  '507402': [['Lecture 9: Training a neural network', 9, `An artificial neuron computes a weighted sum of its inputs and passes the result through an activation function. A neural network is a set of layers of neurons where the output of one layer is the input of the next.
The ReLU function returns zero for negative inputs and returns the input itself for positive inputs. The sigmoid function maps any number to a value between zero and one, so it fits a yes or no output.
A loss function measures how far the prediction is from the correct answer. Gradient descent changes every weight by a small step in the direction that reduces the loss. The learning rate is the size of that step: a large rate can diverge and a small rate learns slowly.
Backpropagation is the algorithm that computes the gradient of the loss with respect to every weight by applying the chain rule from the last layer back to the first.
An epoch is one full pass over the training data. A mini-batch is a small group of examples used for one update, which makes training faster and less noisy than one example at a time.
Overfitting is the case where a network memorises the training data and performs badly on new data. Dropout is a method that switches off random neurons during training to reduce overfitting. Early stopping ends training when the validation loss starts to rise.
Example: with input 2, weight 3 and bias 1 the neuron gives 7, and ReLU keeps it as 7. With weight -3 the sum is -5 and ReLU returns 0.`],
    ['Lecture 10: Convolutional networks', 10, `A convolutional layer slides a small filter over the image and computes one number at each position. The result is a feature map that shows where the pattern of the filter appears.
Weight sharing means that the same filter is used at every position, so a convolutional layer needs far fewer weights than a dense layer. Padding adds zeros around the image to keep the output the same size. Stride is the number of pixels the filter moves each time.
For an input of width W, a filter of width F, padding P and stride S, the output width is (W - F + 2P) / S + 1. Example: a 32 pixel input with a 5 pixel filter, padding 2 and stride 1 gives an output of 32.
Max pooling keeps the largest value in each small window. Pooling reduces the size of the feature map and makes the network less sensitive to small shifts of the object.
Early layers detect edges and colours, while deeper layers detect parts and whole objects. Transfer learning reuses a network trained on a large dataset and trains only the last layers on the new task, which helps when the new dataset is small.`]],
  '507310': [['Lecture 9: Interrupts and timers', 9, `An embedded system is a computer built inside a device to do a fixed job, usually with limited memory and power. A microcontroller combines a processor, memory and input and output pins on one chip.
Polling checks a device again and again in a loop, so the processor wastes time when nothing happens. An interrupt is a signal that stops the main program and runs a short function called an interrupt service routine. The interrupt service routine should be short, because other interrupts may wait until it ends.
A timer is a counter driven by the clock of the microcontroller. A prescaler divides the clock so that the timer counts more slowly and can measure longer times. Example: a 16 MHz clock with a prescaler of 64 gives 250000 counts each second, so 250 counts take one millisecond.
A variable shared between the main program and an interrupt service routine must be declared volatile, so the compiler reads it from memory each time.
Pulse width modulation changes the part of each period in which the signal is high. The duty cycle is that part as a percentage, and it controls the brightness of a lamp or the speed of a motor.
A watchdog timer resets the system when the program stops responding.`],
    ['Lecture 10: Serial communication', 10, `Serial communication sends data one bit after another on a small number of wires. UART is an asynchronous protocol with one wire for each direction and no shared clock, so both sides must use the same baud rate.
The baud rate is the number of signal changes each second. SPI is a synchronous protocol with a clock line, separate data lines for each direction and one select line for every device. SPI is fast but needs more wires.
I2C is a synchronous protocol that uses only two wires, a data line and a clock line, and gives every device an address. I2C is slower than SPI but connects many sensors with two wires.
Pull-up resistors keep the I2C lines high when no device pulls them low. An acknowledgement bit tells the sender that the receiver got the byte.
Choose UART for a link between two boards, SPI for a fast display or memory card and I2C for several slow sensors.`]],
  '508407': [['Lecture 9: Range sensors and noise', 9, `A sensor converts a physical quantity into a signal that the robot can read. A proprioceptive sensor measures the robot itself, such as wheel encoders and gyroscopes. An exteroceptive sensor measures the world around the robot, such as cameras and laser scanners.
An ultrasonic sensor measures distance from the time a sound takes to return. The distance is the speed of sound multiplied by the time and divided by two. Example: an echo after 10 milliseconds at 343 metres per second means a distance of about 1.7 metres.
A lidar measures distance with laser light and turns to scan the area, which gives a precise map of points. A depth camera gives the distance of every pixel but it works badly in strong sunlight.
Accuracy describes how close the average reading is to the true value. Precision describes how close repeated readings are to each other. Bias is a constant error that calibration can remove, while noise is a random error that filtering can reduce.
A moving average filter replaces each reading with the mean of the last readings. A median filter removes sudden wrong readings better than a moving average.`],
    ['Lecture 10: Sensor fusion', 10, `Sensor fusion combines several sensors to get a better estimate than any single sensor. Wheel encoders are smooth but drift with time, while GPS is noisy but does not drift, so the two complete each other.
The Kalman filter is an algorithm that keeps an estimate and its uncertainty and updates both with every new measurement. The prediction step uses the motion model to move the estimate forward and increases the uncertainty. The update step corrects the estimate with the measurement and reduces the uncertainty.
The Kalman gain decides how much to trust the measurement: a high gain follows the sensor and a low gain follows the prediction. If the sensor is noisy, the gain becomes small.
An occupancy grid divides the map into cells and stores the probability that each cell is occupied. Localisation is the problem of finding the position of the robot on a known map. SLAM builds the map and finds the position at the same time.`]],
  '508352': [['Lecture 9: Heuristic search', 9, `A search problem has a start state, a set of actions, a goal test and a path cost. Breadth-first search expands the shallowest node first and finds the path with the fewest steps. Uniform-cost search expands the node with the lowest path cost.
A heuristic is an estimate of the cost from a node to the goal. The A* algorithm expands the node with the lowest f(n) = g(n) + h(n), where g is the cost so far and h is the heuristic.
An admissible heuristic never overestimates the real cost, and with it A* returns an optimal path. Manhattan distance is admissible on a grid with four moves. Euclidean distance is admissible on any grid because a straight line is the shortest path.
If the heuristic is zero for every node, A* becomes uniform-cost search. A better heuristic expands fewer nodes but must stay admissible.
Example: for a node with g = 6 and h = 4 the value of f is 10, so a node with f = 9 is expanded first.`]],
  '508472': [['Lecture 9: Filtering an image', 9, `A digital image is a grid of pixels, and each pixel stores one number in a grey image or three numbers in a colour image. A histogram counts how many pixels have each grey level. Histogram equalisation spreads the grey levels to improve the contrast.
A spatial filter replaces each pixel with a value computed from its neighbours. A mean filter blurs the image and reduces small noise. A median filter removes salt and pepper noise while keeping edges sharper than the mean filter.
An edge is a place where the brightness changes quickly. The Sobel operator computes the gradient in two directions and marks strong edges. The Canny detector smooths the image, finds the gradient, thins the edges and keeps only connected strong edges.
Thresholding turns a grey image into a black and white image. The Otsu method chooses the threshold that separates the two groups of pixels best.`]],
};
const RUBRIC = JSON.stringify([{ name: 'Correct definitions', ar: 'تعريفات صحيحة', marks: 4, keys: '' }, { name: 'Steps and explanation', ar: 'الخطوات والشرح', marks: 4, keys: '' }, { name: 'Example', ar: 'مثال', marks: 2, keys: 'example value result' }]);
C.NOTES = NOTES;

C.seedCore = (db) => {
  const run = db.run, all = db.all, get = db.get, at = (off, h = 9) => { const d = new Date(C.clock()); d.setDate(d.getDate() + off); d.setHours(h, 20, 0, 0); return C.stamp(d); };
  const set = (k, v) => run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, String(v));
  // ---- administration accounts for the offices the documentation names ----
  [['A4', 'Prof. Huda Tarawneh', 'أ.د. هدى طراونة', 'University President', 'president', 'president'], ['A5', 'Rami Sweiss', 'رامي سويس', 'Finance Manager', 'finance', 'finance'], ['A6', 'Eng. Noor Batayneh', 'م. نور بطاينة', 'Examinations Unit', 'exams', 'exams'], ['A7', 'Majd Khasawneh', 'مجد خصاونة', 'Student Affairs', 'affairs', 'affairs'], ['A8', 'Eng. Tala Zoubi', 'م. تالا زعبي', 'System Administrator', 'sysadmin', 'sysadmin']].forEach(([id, n, ar, title, u, role]) => {
    run('INSERT OR IGNORE INTO admins VALUES (?,?,?,?)', id, n, ar, title);
    run("INSERT OR IGNORE INTO users (username,password_hash,role,admin_role,person_id) VALUES (?,?,'admin',?,?)", u, 'plain:Jadara@2026', role, id);
  });
  [['max_ch_probation', 12], ['eval_open', 1], ['ai_exam', 'Off during exams'], ['sla_days', 3], ['doc_secret', C.randomHex(24)], ['load_max', 15]].forEach(([k, v]) => set(k, v));
  // Seeded passwords stay "plain:" until the server replaces them with scrypt hashes on its first start.

  // ---- course materials: a course outline for every section, and lecture notes where we have them ----
  const secs = all('SELECT s.*, c.name, c.name_ar, c.ch, f.name fname, f.office, f.email FROM sections s JOIN courses c ON c.code=s.course LEFT JOIN faculty f ON f.id=s.faculty_id ORDER BY CAST(substr(s.id,2) AS INTEGER)');
  let m = 0;
  secs.forEach((s) => {
    const pre = all('SELECT pre FROM prerequisites WHERE course=?', s.course).map((p) => p.pre).join(', ') || 'none';
    run('INSERT INTO materials VALUES (?,?,?,?,?,?,NULL,?)', 'M' + ++m, s.id, 'Course outline: ' + s.name, 'Course outline', 1, `${s.course}-${s.no} ${s.name} is a course of ${s.ch} credit hours taught by ${s.fname || 'the department'}.\nLectures are on ${s.days.replace(/,/g, ' and ')} from ${s.start} to ${s.end} in ${s.room}.\nThe prerequisites are: ${pre}.\nThe mark is divided into the first exam (20), the second exam (20), coursework (20) and the final exam (40).\nA student may miss at most 15% of the lectures. After that the student is barred from the final exam.\nQuestions are welcome in office ${s.office || '—'} or by email at ${s.email || '—'}.`, at(-70));
    (NOTES[s.course] || []).forEach(([title, week, body]) => run('INSERT INTO materials VALUES (?,?,?,?,?,?,NULL,?)', 'M' + ++m, s.id, title, 'Lecture notes', week, body, at(-(16 - week) * 2)));
  });
  run('UPDATE assignments SET rubric=? WHERE rubric IS NULL AND marks=10', RUBRIC);
  const ask = { '507402': 'Explain in your own words how backpropagation and gradient descent train a neural network. Define the loss, the gradient and the learning rate, then show one update step with a numerical example.', '507310': 'Compare polling and interrupts for reading a button. Define an interrupt service routine, explain why a shared variable must be volatile, then compute the timer value for a 10 millisecond period with an example.', '508407': 'Explain the difference between accuracy, precision, bias and noise. Describe two filters that reduce noise, then compute the distance measured by an ultrasonic sensor for an echo of 6 milliseconds.', '508352': 'Explain when A* returns an optimal path. Define an admissible heuristic, compare Manhattan and Euclidean distance, then trace A* on a small grid as an example.' };
  Object.entries(ask).forEach(([c, d]) => run("UPDATE assignments SET description=? WHERE title LIKE 'Homework 2%' AND section_id IN (SELECT id FROM sections WHERE course=?)", d, c));
  // Readable text for a few submissions, so grading support and the similarity check have real input.
  const h1 = (c) => get("SELECT a.id FROM assignments a JOIN sections s ON s.id=a.section_id WHERE s.course=? AND a.title LIKE 'Homework 1%'", c)?.id;
  const sample = ['A neural network has layers of neurons. Each neuron computes a weighted sum and an activation function. The loss measures the error between the prediction and the correct answer. Backpropagation computes the gradient of the loss for each weight and gradient descent updates the weight. Example: the weight is 0.5, the gradient is 0.2 and the learning rate is 0.1, so the new value is 0.48.',
    'Training means changing the weights. First we compute the output, then the loss measures the error between the prediction and the correct answer. Backpropagation computes the gradient of the loss for each weight and gradient descent updates the weight. I used a learning rate of 0.01.',
    'The activation function adds non linearity to the network so it can learn curves. ReLU is simple and fast. The sigmoid is used in the output layer for two classes. I tested both on a small example and the result with ReLU was better.'];
  const hid = h1('507402'); if (hid) all('SELECT id FROM submissions WHERE assignment_id=? ORDER BY id LIMIT 3', hid).forEach((u, i) => run('UPDATE submissions SET text=? WHERE id=?', sample[i], u.id));

  // ---- quizzes: one open, one finished ----
  const secOf = (c) => get('SELECT * FROM sections WHERE course=? ORDER BY no LIMIT 1', c);
  const quiz = (course, title, opens, closes, status, n) => {
    const s = secOf(course); if (!s) return null; const id = 'Q' + (get('SELECT COUNT(*) n FROM quizzes').n + 1);
    run('INSERT INTO quizzes VALUES (?,?,?,?,?,?,1,?,?)', id, s.id, title, 10, opens, closes, status, at(-4));
    const body = NOTES[course].map((x) => x[2]).join('\n');
    C.text.questions(body, n, id).forEach((q, i) => run('INSERT INTO questions VALUES (?,?,?,?,?,?,?,?,1,?)', id + '-' + (i + 1), s.faculty_id, course, id, q.kind, q.text, JSON.stringify(q.options), q.answer, q.from));
    return { id, s };
  };
  quiz('507310', 'Quiz 2: Interrupts and serial links', ymd(-1), ymd(9), 'Published', 5);
  quiz('508407', 'Quiz 2: Sensors and fusion', ymd(-1), ymd(8), 'Published', 5);
  const old = quiz('507402', 'Quiz 1: Training', ymd(-12), ymd(-6), 'Published', 5);
  if (old) all('SELECT student_id sid FROM enrollments WHERE section_id=? ORDER BY 1', old.s.id).forEach((r, k) => {
    const qs = all('SELECT * FROM questions WHERE quiz_id=? ORDER BY id', old.id), rnd = C.text.seeded(r.sid); const ans = {}, detail = []; let sc = 0;
    qs.forEach((q, i) => { const right = rnd() < (i === 3 ? 0.35 : 0.75); ans[q.id] = right ? q.answer : JSON.parse(q.options).find((o) => o !== q.answer); sc += right ? 1 : 0; detail.push([q.id, right ? 1 : 0]); });
    run('INSERT INTO quiz_attempts VALUES (?,?,?,?,?,?,?,?,?,?)', 'QA' + (k + 1), old.id, r.sid, at(-8), at(-8, 10), at(-8), JSON.stringify(ans), sc, qs.length, JSON.stringify(detail));
  });

  // ---- make-up exams, leaves, evaluations, plans ----
  const enr = all('SELECT e.student_id sid, e.section_id sec FROM enrollments e ORDER BY e.section_id, e.student_id'), pick = (n) => enr[Math.floor(enr.length * n)];
  const omar = all("SELECT e.student_id sid, e.section_id sec FROM enrollments e JOIN sections s ON s.id=e.section_id WHERE s.faculty_id='F1' AND e.student_id NOT IN ('202310001','202310002') ORDER BY 2,1");
  [[pick(0.1), 'Second exam', 'Hospitalised on the exam day', 'Recommended by instructor'], [omar[1] || pick(0.45), 'Second exam', 'Death in the family', 'Pending instructor'], [pick(0.8), 'Second exam', 'Medical report', 'Approved']].forEach(([p, exam, reason, st], i) => run('INSERT INTO makeups VALUES (?,?,?,?,?,NULL,?,?,?,?,NULL,?)', 'K' + (i + 1), p.sid, p.sec, exam, reason, st, st === 'Approved' ? ymd(6) : null, st === 'Approved' ? '12:00' : null, st === 'Approved' ? 'Hall C' : null, at(-3 + i)));
  run('INSERT INTO leaves VALUES (?,?,?,?,?,?,?,NULL,?)', 'L1', 'F2', 'Conference leave', ymd(14), ymd(16), 'A paper accepted at a robotics conference', 'Pending', at(-2));
  run('INSERT INTO leaves VALUES (?,?,?,?,?,?,?,NULL,?)', 'L2', 'F5', 'Sick leave', ymd(-6), ymd(-5), 'Medical report', 'Approved', at(-7));
  const COMMENTS = ['Clear explanations.', 'Great examples in class.', 'The labs helped a lot.', 'More practice questions would help.', 'Well organised course.', null];
  let e = 0; secs.forEach((s, i) => { all('SELECT student_id sid FROM enrollments WHERE section_id=? ORDER BY 1', s.id).forEach((r, k) => { if ((i + k) % 3 || ['202310001', '202310002'].includes(r.sid)) return; const v = (d) => 3 + ((i + k + d) % 3); run('INSERT INTO evals VALUES (?,?,?,?,?,?,?)', 'V' + C.randomHex(6), s.id, v(0), v(1), v(2), v(1), COMMENTS[(e++) % COMMENTS.length]); run('INSERT INTO eval_done VALUES (?,?)', r.sid, s.id); }); });

  // ---- admission, library, calendar, conversations ----
  [['Ahmad Zaid Salman', 'أحمد زيد سلمان', '2006123401', '0791112233', 'Robotics & AI', 'RAI', 'Scientific', 86.4, 'Submitted'], ['Rawan Adel Mustafa', 'روان عادل مصطفى', '2007654321', '0785556677', 'CS', 'CS', 'Information technology', 78.9, 'Submitted'], ['Khaled Omar Fawzi', 'خالد عمر فوزي', '2006998877', '0772223344', 'CYS', 'CYS', 'Literary', 61.2, 'Needs information']].forEach(([n, ar, nid, ph, , p, b, avg, st], i) => run('INSERT INTO applications VALUES (?,?,?,?,?,?,?,?,?,NULL,?,?,NULL,?,NULL)', C.code('APP-'), n, ar, nid, ph, 'applicant' + (i + 1) + '@mail.example', p, b, avg, st, st === 'Needs information' ? 'Please upload the certified Tawjihi result.' : null, at(-5 + i)));
  [['LIB-1', 'Library study room 1', 'غرفة دراسة 1 بالمكتبة', 'Study room', 1], ['LIB-2', 'Library study room 2', 'غرفة دراسة 2 بالمكتبة', 'Study room', 1], ['LAB-PC', 'Open computer lab', 'مختبر الحاسوب المفتوح', 'Computer lab', 12], ['CNS', 'Student counselling', 'الإرشاد النفسي والاجتماعي', 'Counselling', 1], ['CAR', 'Career office', 'مكتب التوظيف والتدريب', 'Career advice', 1]].forEach((r) => run('INSERT INTO resources VALUES (?,?,?,?,?)', ...r));
  [[-75, null, 'First day of lectures', 'أول يوم محاضرات', 'Academic'], [-60, null, 'End of add and drop', 'آخر يوم سحب وإضافة', 'Registration'], [-8, 0, 'Second exams', 'الامتحانات الثانية', 'Exams'], [6, null, 'Last day to withdraw from a course', 'آخر يوم للانسحاب من المواد', 'Registration'], [10, null, 'Last day of lectures', 'آخر يوم محاضرات', 'Academic'], [12, 24, 'Final exams', 'الامتحانات النهائية', 'Exams'], [20, null, 'Deadline for submitting final grades', 'آخر موعد لتسليم العلامات النهائية', 'Academic'], [40, null, 'Second semester begins', 'بداية الفصل الثاني', 'Academic']].forEach(([a, b, t, ar, k]) => run('INSERT INTO calendar (date,to_date,title,title_ar,kind) VALUES (?,?,?,?,?)', ymd(a), b == null ? null : ymd(b), t, ar, k));
  const nn = secOf('507402')?.id;
  if (nn) { const p = run('INSERT INTO forum_posts (section_id,author_key,parent_id,body,at) VALUES (?,?,NULL,?,?)', nn, 'S:202310002', 'How do we choose the learning rate? My loss goes up after a few steps.', at(-3)).id; run('INSERT INTO forum_posts (section_id,author_key,parent_id,body,answer,at) VALUES (?,?,?,?,1,?)', nn, 'F:F1', p, 'A rising loss usually means that the rate is too large. Divide it by ten and compare the two curves.', at(-2)); }
  run('INSERT INTO messages (from_key,to_key,body,at) VALUES (?,?,?,?)', 'F:F1', 'S:202310001', 'Good work on Homework 1, Lina. Add one more example next time.', at(-4));
  run('INSERT INTO advising_notes (student_id,faculty_id,body,shared,at) VALUES (?,?,?,1,?)', '202310001', 'F1', 'We agreed on 15 hours next semester, with the graduation project after Operating Systems.', at(-20));
  // The seeded requests get their first event and a due date; the seeded document gets a signed copy of its data.
  all('SELECT * FROM requests').forEach((r) => { run('UPDATE requests SET due=? WHERE id=?', C.addDays(String(r.created_at).slice(0, 10), 3), r.id); run("INSERT INTO request_events (request_id,at,actor,status,note) VALUES (?,?,?,'Submitted',NULL)", r.id, r.created_at, 'student'); if (r.status !== 'Submitted') run('INSERT INTO request_events (request_id,at,actor,status,note) VALUES (?,?,?,?,NULL)', r.id, r.updated_at, r.office, r.status); });
  const x = C.context(db, { id: null, name: 'System', role: 'admin' }, 'seed'); all('SELECT * FROM documents').forEach((d) => { const snap = C.docSnapshot(x, d.student_id, d.type, d.issued_at); run('UPDATE documents SET snapshot=?, sign=? WHERE code=?', snap, C.docSign(x, d.code, snap), d.code); });
  // The seeded excuse points at a real lecture day on which the student was marked absent.
  const ex = get('SELECT * FROM excuses LIMIT 1'), day = ex && get("SELECT date FROM attendance WHERE student_id=? AND section_id=? ORDER BY status='A' DESC, date DESC LIMIT 1", ex.student_id, ex.section_id)?.date;
  if (day) { run('UPDATE excuses SET date=? WHERE id=?', day, ex.id); run("UPDATE attendance SET status='A' WHERE student_id=? AND section_id=? AND date=?", ex.student_id, ex.section_id, day); }
  run("UPDATE notifications SET page='excuses', text_ar='عذر غياب جديد من يوسف حداد.' WHERE recipient='F:F1'"); run("UPDATE notifications SET page='timetable', text_ar='نزل جدول الامتحانات النهائية.' WHERE recipient='S:202310001'"); run("UPDATE notifications SET page='grades', text_ar='علامات شعبة بتستنى الاعتماد.' WHERE recipient='A'");
  run('UPDATE assignments SET created_at=? WHERE created_at IS NULL', at(-14));
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
