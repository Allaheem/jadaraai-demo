// JadarAI core, part 4: reading text without any outside service.
// Summaries, key terms, flashcards, practice questions, answers from a lecture, similarity between submissions and
// evidence for a mark. Every result is taken from the text itself, so it can always be traced back to a sentence.
(function (g) {
'use strict';
const C = g.JCORE, X = C.text = {};
const STOP = new Set(('the a an and or of to in on at for from by with as is are was were be been being it its this that these those there their they them he she we you your our i not no if then than so such can could may might will would shall should do does did done have has had more most less least very also only just into over under between each every any all some one two three when where which who whom whose what how why because while about after before during through other same own up down out off again further once here both few own s t don now used use uses using called ' +
 'من في على الى إلى عن مع هذا هذه ذلك تلك التي الذي الذين هو هي هم ان أن إن كان كانت يكون تكون لا ما لم لن قد كل بعض او أو ثم حيث كما بين عند عندما لكن اذا إذا أي اي بعد قبل غير هناك هنا ذات تم يتم وهو وهي وفي ومن').split(/\s+/));
const norm = X.norm = (w) => w.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة$/, 'ه').replace(/ى$/, 'ي');
// A whole phrase, letter shapes evened out, for search boxes.
X.flat = (t) => String(t || '').split(/\s+/).map(norm).join(' ').trim();
X.has = (hay, q) => { const h = X.flat(hay); return X.flat(q).split(' ').every((w) => h.includes(w)); };
const stem = (w) => { w = norm(w); if (/[\u0600-\u06FF]/.test(w)) return w.replace(/^(وال|بال|كال|فال|لل|ال)/, '').replace(/(ات|ون|ين|ها|هم|ية|يه)$/, '') || w; return w.length > 4 ? w.replace(/(ations?|ing|ies|ed|es|s)$/, '') : w; };
const words = X.words = (t) => String(t || '').match(/[\p{L}\p{N}][\p{L}\p{N}\-+*']*/gu) || [];
const terms = X.terms = (t) => words(t).filter((w) => w.length > 2 && !STOP.has(norm(w)) && !/^\d+$/.test(w)).map(stem);
X.sentences = (t) => String(t || '').replace(/\r/g, '').split(/\n+/).flatMap((l) => l.replace(/([.!?؟])\s+(?=[^a-z])/g, '$1\u0001').split('\u0001')).map((s) => s.trim()).filter((s) => words(s).length > 3);

X.keywords = (t, n = 10) => {
  const f = new Map(), shown = new Map();
  words(t).forEach((w) => { if (w.length < 3 || STOP.has(norm(w)) || /^\d+$/.test(w)) return; const k = stem(w); f.set(k, (f.get(k) || 0) + 1); if (!shown.has(k) || w.length < shown.get(k).length) shown.set(k, w); });
  return [...f].sort((a, b) => b[1] * Math.log(2 + b[0].length) - a[1] * Math.log(2 + a[0].length)).slice(0, n).map(([k, c]) => ({ key: k, word: shown.get(k), n: c }));
};
// A mind map: the main terms of the text, each with the terms that share the most sentences with it and one sentence as proof.
X.mindmap = (t) => {
  const all = X.keywords(t, 40), top = all.slice(0, 6), rest = all.slice(6), s = X.sentences(t).map((text) => ({ text, set: new Set(terms(text)) })), used = new Set();
  return top.map((k) => { const mine = s.filter((q) => q.set.has(k.key)), near = rest.filter((r) => !used.has(r.key)).map((r) => ({ r, n: mine.filter((q) => q.set.has(r.key)).length })).filter((q) => q.n).sort((a, b) => b.n - a.n || b.r.n - a.r.n).slice(0, 3); near.forEach((q) => used.add(q.r.key)); return { word: k.word, n: k.n, near: near.map((q) => q.r.word), from: mine[0]?.text || '' }; });
};
// Sentences ranked by how much they share with the rest of the text (a small TextRank), returned in reading order.
X.summary = (t, n = 5) => {
  const s = X.sentences(t); if (s.length <= n) return s.map((text, i) => ({ text, at: i + 1 }));
  const v = s.map((q) => new Set(terms(q))); const link = (a, b) => { let c = 0; a.forEach((w) => { if (b.has(w)) c++; }); return c ? c / (Math.log(a.size + 1) + Math.log(b.size + 1) || 1) : 0; };
  const w = v.map((a, i) => v.map((b, j) => (i === j ? 0 : link(a, b)))); const sum = w.map((r) => r.reduce((a, b) => a + b, 0)); let p = s.map(() => 1);
  for (let k = 0; k < 20; k++) p = p.map((_, i) => 0.15 + 0.85 * w.reduce((a, r, j) => a + (sum[j] ? (r[i] / sum[j]) * p[j] : 0), 0));
  return p.map((score, i) => ({ i, score: score * (i === 0 ? 1.15 : 1) })).sort((a, b) => b.score - a.score).slice(0, n).sort((a, b) => a.i - b.i).map(({ i }) => ({ text: s[i], at: i + 1 }));
};
const DEF = /^(?:(?:the|a|an)\s+)?([\p{L}\p{N}][\p{L}\p{N}\s\-()*+/]{1,48}?)\s+(is|are|means|measures|converts|stores|describes|removes|combines|هو|هي|يعني|تعني)\s+(.{12,})$/iu;
X.cards = (t, n = 8) => {
  const out = [];
  for (const s of X.sentences(t)) { const m = s.match(DEF); if (m && words(m[1]).length <= 6 && !STOP.has(norm(m[1])) && !/^(this|it|there|هذا|هذه)\b/i.test(m[1])) out.push({ q: /[\u0600-\u06FF]/.test(m[1]) ? `ما المقصود بـ ${m[1]}؟` : `What ${/^are$/i.test(m[2]) ? 'are' : 'is'} ${m[1].charAt(0).toLowerCase() === m[1].charAt(0) || /^[A-Z][A-Z]/.test(m[1]) ? m[1] : m[1].charAt(0).toLowerCase() + m[1].slice(1)}?`, a: s }); if (out.length >= n) break; }
  if (out.length < 3) X.keywords(t, n).forEach((k) => { const s = X.sentences(t).find((q) => q.includes(k.word)); if (s && !out.some((o) => o.a === s)) out.push({ q: /[\u0600-\u06FF]/.test(k.word) ? `شو علاقة "${k.word}" بالموضوع؟` : `What does the lecture say about "${k.word}"?`, a: s }); });
  return out.slice(0, n);
};
const seeded = (seed) => { let a = 0; for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
X.seeded = seeded;
X.shuffle = (l, seed) => { const r = seeded(seed), a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Practice questions: a sentence with one key term hidden, or a statement that is true / changed into a false one.
X.questions = (t, n = 6, seed = 'q') => {
  const keys = X.keywords(t, 24).filter((k) => k.word.length > 3), used = new Set(), out = [];
  const rank = new Map(X.summary(t, 40).map((s, i) => [s.text, i]));
  const sents = X.sentences(t).filter((s) => words(s).length >= 7 && words(s).length <= 34).sort((a, b) => (rank.get(a) ?? 99) - (rank.get(b) ?? 99));
  const rx = (w) => new RegExp('(^|[^\\p{L}\\p{N}])(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![\\p{L}\\p{N}])', 'iu');
  for (const s of sents) {
    if (out.length >= n) break;
    const k = keys.find((q) => !used.has(q.key) && rx(q.word).test(s)); if (!k) continue;
    const wrong = X.shuffle(keys.filter((q) => q.key !== k.key && !rx(q.word).test(s)), seed + s).slice(0, 3).map((q) => q.word.toLowerCase()); if (wrong.length < 3) continue;
    used.add(k.key); const ar = /[\u0600-\u06FF]/.test(s);
    if (out.length % 3 === 2) { const yes = seeded(seed + s)() > 0.5; out.push({ kind: 'tf', text: yes ? s : s.replace(rx(k.word), (m, p) => p + wrong[0]), options: ['True', 'False'], answer: yes ? 'True' : 'False', from: s }); }
    else out.push({ kind: 'mcq', text: (ar ? 'أكمل: ' : 'Complete: ') + s.replace(rx(k.word), (m, p) => p + '_____'), options: X.shuffle([k.word.toLowerCase(), ...wrong], seed + k.key), answer: k.word.toLowerCase(), from: s });
  }
  return out;
};
// The sentences of a text that answer a question best.
X.answer = (t, q, n = 3) => { const want = new Set(terms(q)); if (!want.size) return []; return X.sentences(t).map((s, i) => { const have = new Set(terms(s)); let c = 0; want.forEach((w) => { if (have.has(w)) c++; }); return { text: s, at: i + 1, score: c / want.size }; }).filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.at - b.at).slice(0, n); };

// Similarity of two submissions: shared runs of four words, without the words of the assignment itself.
const runs = (t) => { const w = words(t).map(norm), m = new Map(); for (let i = 0; i + 4 <= w.length; i++) m.set(w.slice(i, i + 4).join(' '), i); return { w, m }; };
X.similarity = (a, b, ignore) => {
  const A = runs(a), B = runs(b), skip = runs(ignore || '').m; const mine = [...A.m.keys()].filter((k) => !skip.has(k)), other = new Set([...B.m.keys()].filter((k) => !skip.has(k)));
  if (!mine.length || !other.size) return { percent: 0, parts: [] };
  const hit = mine.filter((k) => other.has(k)); const at = hit.map((k) => A.m.get(k)).sort((p, q) => p - q), parts = []; let s = null, e = null;
  at.forEach((i) => { if (s == null) { s = i; e = i + 4; } else if (i <= e) e = i + 4; else { parts.push(A.w.slice(s, e).join(' ')); s = i; e = i + 4; } }); if (s != null) parts.push(A.w.slice(s, e).join(' '));
  return { percent: Math.round((hit.length / Math.min(mine.length, other.size)) * 100), parts: parts.sort((p, q) => q.length - p.length).slice(0, 3) };
};
// A suggested mark: for each rubric line, how many of its key terms the submission covers. Evidence, not a decision.
const DULL = new Set(['homework', 'assignment', 'question', 'explain', 'attached', 'attach', 'solve', 'your', 'show', 'define', 'compare', 'answer', 'own', 'words', 'then', 'one', 'definition', 'give', 'write', 'describe', 'using', 'correct', 'right', 'clear', 'تعريف', 'اشرح', 'شرح', 'وضح', 'اعط', 'صحيح', 'جواب', 'سؤال'].map(stem));
X.suggest = (a, text, rubric) => {
  const have = new Set(terms(text)); if (have.size < 8) return null;
  const about = X.keywords((a.title || '') + '. ' + (a.description || ''), 20).filter((k) => !DULL.has(k.key)).slice(0, 8);
  const lines = (rubric && rubric.length ? rubric : [{ name: 'Answers the question', ar: 'بجاوب المطلوب', marks: a.marks }]).map((r) => {
    let keys = [...new Set([...terms(r.keys || ''), ...(r.keys ? [] : terms(r.name)), ...(r.keys ? [] : about.map((k) => k.key))])]; keys = keys.filter((k) => !DULL.has(k)); if (!keys.length) keys = about.map((k) => k.key);
    const found = keys.filter((k) => have.has(k)), cover = keys.length ? found.length / keys.length : 0;
    return { name: r.name, ar: r.ar, marks: r.marks, points: Math.round(r.marks * Math.min(1, 0.3 + 0.75 * cover) * 2) / 2, found, missing: keys.filter((k) => !have.has(k)) };
  });
  return { score: Math.min(a.marks, lines.reduce((s, l) => s + l.points, 0)), words: words(text).length, lines };
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
