/*
 * Engine: question bank access, local storage, grading, test building and analytics.
 * No DOM code lives here so it can be reused (e.g. by an AI question generator).
 */
(function () {
  const DATA = window.CBSE_DATA;
  if (!DATA) { document.body.innerHTML = "<p style='padding:2rem'>Question data missing. Run <code>node tools/build-data.js</code> to create data/bundle.js.</p>"; return; }
  const SYL = DATA.syllabus;

  /* ---------------- Bank ---------------- */
  const subjects = SYL.subjects;
  const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]));
  const chapterById = {};
  for (const s of subjects) for (const c of s.chapters) chapterById[c.id] = { ...c, subject: s.id };
  const qById = {};
  const qByChapter = {};
  function addQuestion(q) { qById[q.id] = q; (qByChapter[q.chapter] ||= []).push(q); }
  DATA.questions.forEach(addQuestion);

  const OBJECTIVE = ["mcq", "ar", "tf", "fib", "num", "match", "case"];
  const WRITTEN = ["vsa", "sa", "la", "map"];
  const TYPE_NAMES = { mcq: "MCQ", ar: "Assertion–Reason", tf: "True / False", fib: "Fill in the blank", num: "Numerical", match: "Match the following", case: "Case-based", vsa: "Very short answer", sa: "Short answer", la: "Long answer", map: "Map work" };
  const AR_OPTIONS = [
    "Both A and R are true, and R is the correct explanation of A.",
    "Both A and R are true, but R is not the correct explanation of A.",
    "A is true, but R is false.",
    "A is false, but R is true."
  ];
  const TYPE_MARKS = { mcq: 1, ar: 1, fib: 1, tf: 1, match: 2, vsa: 1, sa: 3, la: 5, map: 3, num: 2, case: 4 };

  /** Expand a compact authored/generated question (same rules as tools/build-data.js). */
  function expandRaw(raw, subject, chapter, id) {
    const q = { id, subject, chapter, topic: raw.tp || "General", type: raw.t, marks: raw.m || TYPE_MARKS[raw.t] || 1,
      difficulty: { e: "easy", m: "medium", h: "hard" }[raw.d] || "medium", question: raw.q || "", answer: raw.a, explanation: raw.x || "", generated: true };
    if (raw.o) q.options = raw.o;
    if (raw.t === "ar") { q.assertion = raw.as; q.reason = raw.rs; q.options = AR_OPTIONS; }
    if (raw.pairs) q.pairs = raw.pairs;
    if (raw.k) q.keywords = raw.k;
    if (raw.p) q.passage = raw.p;
    if (raw.sub) q.subQuestions = raw.sub.map((s, j) => ({ ...expandRaw(s, subject, chapter, `${id}.${j + 1}`), marks: 1 }));
    return q;
  }
  function generateFor(chapterId, n = 1) {
    if (!window.QGen || !window.QGen.GENERATORS[chapterId]) return [];
    const ch = chapterById[chapterId];
    return window.QGen.generate(chapterId, n, (Math.random() * 1e9) | 0).map((raw) => {
      const q = expandRaw(raw, ch.subject, chapterId, `${chapterId}-rt${U.uid()}`);
      addQuestion(q); return q;
    });
  }

  /* ---------------- Storage ---------------- */
  const PREFIX = String(SYL.class) === "8" ? "cbse8-prep-v1" : `cbse${SYL.class}-prep-v1`; // Class 8 keeps its original key
  const KEY = window.CBSE_USER ? PREFIX + ":" + window.CBSE_USER : PREFIX;
  const defaults = () => ({
    settings: { name: "", theme: "auto", languages: { hindi: true, sanskrit: true }, dailyGoal: 20, parentPin: "" },
    attempts: [], tests: [], mistakes: {}, done: {}, exams: [], planDone: {}, badges: [], genQs: {}
  });
  let S;
  try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { S = defaults(); }
  S.settings = Object.assign(defaults().settings, S.settings);
  // Restore runtime-generated questions referenced by history.
  for (const q of Object.values(S.genQs || {})) if (!qById[q.id]) addQuestion(q);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn("Save failed", e); } };

  /* ---------------- Grading ---------------- */
  const norm = (s) => String(s ?? "").toLowerCase().normalize("NFC").replace(/[\s.,!?;:'"“”‘’()।\-–—_]/g, "").replace(/²/g, "2").replace(/³/g, "3");
  /** Returns {score, max, correct(bool|null = needs self check), parts?} */
  function grade(q, resp, marks = q.marks) {
    const max = marks;
    if (WRITTEN.includes(q.type)) return { score: resp && typeof resp.self === "number" ? Math.min(resp.self, max) : 0, max, correct: resp && typeof resp.self === "number" ? resp.self >= max * 0.6 : null, needsSelf: !(resp && typeof resp.self === "number") };
    if (resp === undefined || resp === null || resp === "") return { score: 0, max, correct: false, blank: true };
    switch (q.type) {
      case "mcq": case "ar": { const ok = Number(resp) === q.answer; return { score: ok ? max : 0, max, correct: ok }; }
      case "tf": { const ok = resp === q.answer; return { score: ok ? max : 0, max, correct: ok }; }
      case "fib": { const ok = String(q.answer).split("|").some((a) => norm(a) === norm(resp)); return { score: ok ? max : 0, max, correct: ok }; }
      case "num": {
        const v = parseFloat(String(resp).replace(/[,₹\s]/g, "")); const a = Number(q.answer);
        const ok = !isNaN(v) && Math.abs(v - a) <= Math.max(0.01, Math.abs(a) * 0.005);
        return { score: ok ? max : 0, max, correct: ok };
      }
      case "match": {
        const n = q.pairs.length; let right = 0;
        for (let i = 0; i < n; i++) if (Number(resp[i]) === i) right++;
        const sc = Math.round((right / n) * max * 2) / 2; return { score: sc, max, correct: right === n, partial: `${right}/${n}` };
      }
      case "case": {
        const subs = q.subQuestions; let right = 0;
        const parts = subs.map((s, j) => { const g = grade(s, resp ? resp[j] : undefined, 1); if (g.correct) right++; return g; });
        const sc = Math.round((right / subs.length) * max * 2) / 2; return { score: sc, max, correct: right === subs.length, parts, partial: `${right}/${subs.length}` };
      }
    }
    return { score: 0, max, correct: false };
  }
  function correctAnswerText(q) {
    switch (q.type) {
      case "mcq": case "ar": return q.options[q.answer];
      case "tf": return q.answer ? "True" : "False";
      case "fib": return String(q.answer).split("|")[0];
      case "num": return String(q.answer);
      case "match": return q.pairs.map(([l, r]) => `${l} → ${r}`).join("; ");
      default: return q.answer;
    }
  }

  /* ---------------- Recording ---------------- */
  function record(q, g, mode) {
    if (g.needsSelf) return;
    if (q.generated && !S.genQs[q.id]) S.genQs[q.id] = q;
    S.attempts.push({ qid: q.id, s: q.subject, ch: q.chapter, tp: q.topic, t: q.type, sc: g.score, mx: g.max, ts: Date.now(), m: mode });
    if (g.score < g.max) S.mistakes[q.id] = { ts: Date.now(), n: (S.mistakes[q.id]?.n || 0) + 1 };
    else if (S.mistakes[q.id] && (mode === "mistakes" || mode === "practice")) delete S.mistakes[q.id];
    save();
  }

  /* ---------------- Selection & test building ---------------- */
  const enabledSubjects = () => subjects.filter((s) => !s.language || S.settings.languages[s.id] !== false);
  const chapterQs = (chId) => qByChapter[chId] || [];
  function pickBalanced(pool, n) {
    // Spread across types & difficulties.
    const byType = {}; for (const q of U.shuffle(pool)) (byType[q.type] ||= []).push(q);
    const out = []; const keys = U.shuffle(Object.keys(byType));
    while (out.length < n && keys.some((k) => byType[k].length)) for (const k of keys) { if (byType[k].length && out.length < n) out.push(byType[k].shift()); }
    return out;
  }
  function buildChapterTest(chId, n) {
    const pool = chapterQs(chId); const qs = pickBalanced(pool, Math.min(n, pool.length));
    const items = qs.map((q) => ({ qid: q.id, marks: q.marks }));
    const total = items.reduce((a, b) => a + b.marks, 0);
    return { kind: "chapter", title: `Chapter test — ${chapterById[chId].title}`, subject: chapterById[chId].subject, chapters: [chId], durationSec: Math.max(10, Math.round(total * 1.5)) * 60, sections: [{ name: "All questions", items }] };
  }
  function buildPattern(patternKey, subjectId, chapterIds) {
    const pat = SYL.examPatterns[patternKey];
    const pool = chapterIds.flatMap(chapterQs); const used = new Set();
    const sections = pat.sections.map((sec) => {
      const cand = U.shuffle(pool.filter((q) => sec.types.includes(q.type) && !used.has(q.id)));
      cand.sort((a, b) => Math.abs(a.marks - sec.marks) - Math.abs(b.marks - sec.marks));
      // Spread across chapters: round-robin by chapter among best-fit candidates.
      const byCh = {}; for (const q of cand) (byCh[q.chapter] ||= []).push(q);
      const items = []; const chs = U.shuffle(Object.keys(byCh));
      while (items.length < sec.count && chs.some((c) => byCh[c].length)) for (const c of chs) if (byCh[c].length && items.length < sec.count) { const q = byCh[c].shift(); used.add(q.id); items.push({ qid: q.id, marks: sec.marks }); }
      return { name: sec.name, info: sec.info, items };
    }).filter((s) => s.items.length);
    const total = sections.reduce((a, s) => a + s.items.reduce((x, i) => x + i.marks, 0), 0);
    const dur = total >= pat.totalMarks ? pat.durationMin : Math.max(15, Math.round((pat.durationMin * total) / pat.totalMarks));
    return { kind: patternKey, title: `${pat.title} — ${subjectById[subjectId].name}`, subject: subjectId, chapters: chapterIds, durationSec: dur * 60, sections };
  }
  function buildCustom({ subject, chapters, types, difficulties, count, durationMin }) {
    const pool = chapters.flatMap(chapterQs).filter((q) => (!types.length || types.includes(q.type)) && (!difficulties.length || difficulties.includes(q.difficulty)));
    const qs = pickBalanced(pool, Math.min(count, pool.length));
    return { kind: "custom", title: `Custom test — ${subjectById[subject].name}`, subject, chapters, durationSec: durationMin * 60, sections: [{ name: "All questions", items: qs.map((q) => ({ qid: q.id, marks: q.marks })) }] };
  }

  /* ---------------- Analytics ---------------- */
  function summarize(attempts) {
    const agg = (keyFn) => { const m = {}; for (const a of attempts) { const k = keyFn(a); if (k == null) continue; const o = (m[k] ||= { sc: 0, mx: 0, n: 0 }); o.sc += a.sc; o.mx += a.mx; o.n++; } return m; };
    return { bySubject: agg((a) => a.s), byChapter: agg((a) => a.ch), byType: agg((a) => a.t), byTopic: agg((a) => `${a.ch}::${a.tp}`) };
  }
  function weakTopics(attempts, limit = 8) {
    const { byTopic } = summarize(attempts);
    return Object.entries(byTopic).filter(([, o]) => o.n >= 2 && o.sc / o.mx < 0.6)
      .map(([k, o]) => { const [ch, tp] = k.split("::"); return { ch, tp, acc: U.pct(o.sc, o.mx), n: o.n }; })
      .sort((a, b) => a.acc - b.acc).slice(0, limit);
  }
  function chapterProgress(chId) {
    const total = chapterQs(chId).length; const seen = new Set(S.attempts.filter((a) => a.ch === chId).map((a) => a.qid));
    const done = !!S.done[chId] || (total > 0 && seen.size / total >= 0.6);
    return { total, seen: seen.size, done };
  }
  function subjectStats(sid) {
    const chs = subjectById[sid].chapters; const done = chs.filter((c) => chapterProgress(c.id).done).length;
    const at = S.attempts.filter((a) => a.s === sid); const sc = at.reduce((x, a) => x + a.sc, 0), mx = at.reduce((x, a) => x + a.mx, 0);
    return { completion: U.pct(done, chs.length), done, total: chs.length, avg: mx ? U.pct(sc, mx) : null, attempts: at.length };
  }
  function dayCounts() { const m = {}; for (const a of S.attempts) { const k = U.dayKey(new Date(a.ts)); m[k] = (m[k] || 0) + 1; } return m; }
  function streak() {
    const days = dayCounts(); let d = new Date(); let n = 0;
    if (!days[U.dayKey(d)]) d = U.addDays(d, -1);
    while (days[U.dayKey(d)]) { n++; d = U.addDays(d, -1); }
    let best = 0, run = 0; const keys = Object.keys(days).sort();
    for (let i = 0; i < keys.length; i++) { run = i && (U.parseDay(keys[i]) - U.parseDay(keys[i - 1])) / 864e5 === 1 ? run + 1 : 1; best = Math.max(best, run); }
    return { current: n, best, today: days[U.dayKey()] || 0 };
  }

  const BADGES = [
    { id: "first", icon: "🌱", name: "First Step", desc: "Answer your first question", test: (c) => c.total >= 1 },
    { id: "ten", icon: "🔟", name: "Ten Today", desc: "Answer 10 questions in one day", test: (c) => c.maxDay >= 10 },
    { id: "goal", icon: "🎯", name: "Goal Getter", desc: "Reach your daily goal", test: (c) => c.maxDay >= S.settings.dailyGoal },
    { id: "s3", icon: "🔥", name: "On Fire", desc: "3-day streak", test: (c) => c.best >= 3 },
    { id: "s7", icon: "🏅", name: "Week Warrior", desc: "7-day streak", test: (c) => c.best >= 7 },
    { id: "c100", icon: "💯", name: "Century", desc: "Answer 100 questions", test: (c) => c.total >= 100 },
    { id: "c500", icon: "🚀", name: "Rocket", desc: "Answer 500 questions", test: (c) => c.total >= 500 },
    { id: "perfect", icon: "⭐", name: "Perfect Paper", desc: "Score 100% in a test of 10+ questions", test: (c) => c.perfect },
    { id: "mock", icon: "📝", name: "Mock Master", desc: "Finish a full 80-mark mock exam", test: (c) => c.mock },
    { id: "all", icon: "🧭", name: "Explorer", desc: "Practise every subject", test: (c) => c.allSubjects },
    { id: "fixer", icon: "🛠️", name: "Mistake Fixer", desc: "Fix 10 mistakes from the notebook", test: (c) => c.fixed >= 10 }
  ];
  function badgeStatus() {
    const days = dayCounts(); const st = streak();
    const subs = new Set(S.attempts.map((a) => a.s));
    const c = { total: S.attempts.length, maxDay: Math.max(0, ...Object.values(days)), best: st.best,
      perfect: S.tests.some((t) => t.count >= 10 && t.score === t.max), mock: S.tests.some((t) => t.kind === "mock"),
      allSubjects: enabledSubjects().every((s) => subs.has(s.id)), fixed: S.attempts.filter((a) => a.m === "mistakes" && a.sc === a.mx).length };
    return BADGES.map((b) => ({ ...b, earned: b.test(c) }));
  }
  function checkNewBadges() {
    const earned = badgeStatus().filter((b) => b.earned);
    const fresh = earned.filter((b) => !S.badges.includes(b.id));
    if (fresh.length) { S.badges.push(...fresh.map((b) => b.id)); save(); }
    return fresh;
  }

  /* ---------------- Planner ---------------- */
  function buildPlan() {
    const today = U.parseDay(U.dayKey());
    const days = {};
    for (const ex of S.exams) {
      const exDay = U.parseDay(ex.date); const span = Math.round((exDay - today) / 864e5);
      if (span < 1) continue;
      const chs = ex.chapters.length ? ex.chapters : subjectById[ex.subject].chapters.map((c) => c.id);
      const studyDays = Math.max(1, span - 1); // keep the day before the exam for a mock + revision
      chs.forEach((chId, i) => {
        const d = U.dayKey(U.addDays(today, Math.floor((i * studyDays) / chs.length)));
        (days[d] ||= []).push({ id: `${ex.id}:${chId}`, kind: "chapter", ch: chId, subject: ex.subject });
      });
      if (span >= 2) (days[U.dayKey(U.addDays(exDay, -1))] ||= []).push({ id: `${ex.id}:mock`, kind: "mock", subject: ex.subject, chapters: chs });
      (days[ex.date] ||= []).push({ id: `${ex.id}:exam`, kind: "exam", subject: ex.subject });
    }
    return Object.keys(days).sort().map((d) => ({ day: d, tasks: days[d] }));
  }

  window.E = { KEY, DATA, SYL, subjects, subjectById, chapterById, qById, chapterQs, OBJECTIVE, WRITTEN, TYPE_NAMES, get S() { return S; }, save,
    grade, correctAnswerText, record, enabledSubjects, buildChapterTest, buildPattern, buildCustom, summarize, weakTopics,
    chapterProgress, subjectStats, dayCounts, streak, badgeStatus, checkNewBadges, buildPlan, generateFor, reset: () => { S = defaults(); save(); } };
})();
