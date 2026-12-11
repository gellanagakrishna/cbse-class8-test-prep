#!/usr/bin/env node
/*
 * Validates data/syllabus.json + data/questions/*.json, expands the compact
 * authoring format into full question records, adds seeded generator variants,
 * and writes data/bundle.js (window.CBSE_DATA) so the app works from file://.
 * Builds every class: data/ (Class 8 -> data/bundle.js) and data/c3/ (Class 3 -> data/bundle-c3.js).
 * Usage: node tools/build-data.js
 */
const fs = require("fs");
const path = require("path");
const { generate } = require("../js/generators.js");

const ROOT = path.join(__dirname, "..");
const CLASSES = [{ dir: "data", out: "data/bundle.js" }, { dir: "data/c3", out: "data/bundle-c3.js" }];
const TYPE_MARKS = { mcq: 1, ar: 1, fib: 1, tf: 1, match: 2, vsa: 1, sa: 3, la: 5, map: 3, num: 2, case: 4 };
const DIFF = { e: "easy", m: "medium", h: "hard" };
const AR_OPTIONS = [
  "Both A and R are true, and R is the correct explanation of A.",
  "Both A and R are true, but R is not the correct explanation of A.",
  "A is true, but R is false.",
  "A is false, but R is true."
];
const GEN_SEED = 20261209;
// Banks authored with the correct option first: shuffle options (and their translations) the same way on every build.
const SHUFFLE_SUBJECTS = new Set(["marathi"]);
function shuffleOptions(q) {
  if (q.type !== "mcq" || !Array.isArray(q.options) || typeof q.answer !== "number") return;
  let h = 2166136261; for (const ch of q.id + q.question) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0), h / 4294967296);
  const idx = q.options.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  q.options = idx.map((i) => q.options[i]); q.answer = idx.indexOf(q.answer);
  for (const t of Object.values(q.tr || {})) if (Array.isArray(t.o) && t.o.length === idx.length) t.o = idx.map((i) => t.o[i]);
}

function buildClass(DIR, OUT) {
const syllabus = JSON.parse(fs.readFileSync(path.join(ROOT, DIR, "syllabus.json"), "utf8"));
const MIN_PER_CHAPTER = syllabus.minPerChapter || 15;
const chapters = new Map();
for (const s of syllabus.subjects) for (const c of s.chapters) chapters.set(c.id, { subject: s.id, ch: c });

function expand(raw, subject, chapterId, i) {
  const q = {
    id: `${chapterId}-${raw.gen ? "g" : "q"}${String(i + 1).padStart(2, "0")}`,
    subject, chapter: chapterId,
    topic: raw.tp || "General",
    type: raw.t,
    marks: raw.m || TYPE_MARKS[raw.t] || 1,
    difficulty: DIFF[raw.d] || raw.d || "medium",
    question: raw.q || "",
    answer: raw.a,
    explanation: raw.x || ""
  };
  if (raw.o) q.options = raw.o;
  if (raw.t === "ar") { q.assertion = raw.as; q.reason = raw.rs; q.options = AR_OPTIONS; q.question = q.question || "Choose the correct option."; }
  if (raw.pairs) q.pairs = raw.pairs;
  if (raw.k) q.keywords = raw.k;
  if (raw.p) q.passage = raw.p;
  if (raw.sub) q.subQuestions = raw.sub.map((s, j) => ({ ...expand(s, subject, chapterId, j), id: `${q.id}.${j + 1}`, marks: 1 }));
  if (raw.gen) q.generated = true;
  return q;
}

const problems = [], questions = [], counts = {};
// Optional translations: data/translations/<subject>.<lang>.json, keyed by chapter, parallel to the question list.
const trDir = path.join(ROOT, `${DIR}/translations`), translations = {};
if (fs.existsSync(trDir)) for (const f of fs.readdirSync(trDir).filter((f) => f.endsWith(".json"))) {
  const [subj, lang] = f.replace(/\.json$/, "").split(".");
  (translations[subj] ||= {})[lang] = JSON.parse(fs.readFileSync(path.join(trDir, f), "utf8"));
}
const qdir = path.join(ROOT, `${DIR}/questions`);
for (const file of fs.readdirSync(qdir).filter((f) => f.endsWith(".json"))) {
  const bank = JSON.parse(fs.readFileSync(path.join(qdir, file), "utf8"));
  for (const [chId, list] of Object.entries(bank.questions)) {
    if (!chapters.has(chId)) { problems.push(`${file}: unknown chapter ${chId}`); continue; }
    const topics = chapters.get(chId).ch.topics || [];
    const all = [...list];
    if (all.length < MIN_PER_CHAPTER) all.push(...generate(chId, MIN_PER_CHAPTER + 5 - all.length, GEN_SEED));
    all.forEach((raw, i) => {
      if (!TYPE_MARKS[raw.t]) problems.push(`${chId}#${i + 1}: unknown type ${raw.t}`);
      if (raw.tp && !topics.includes(raw.tp)) problems.push(`${chId}#${i + 1}: topic "${raw.tp}" not in syllabus`);
      if (["mcq", "ar"].includes(raw.t) && typeof raw.a !== "number") problems.push(`${chId}#${i + 1}: answer must be an option index`);
      const q = expand(raw, bank.subject, chId, i);
      const tr = {};
      for (const [lang, byCh] of Object.entries(translations[bank.subject] || {})) if (byCh[chId] && byCh[chId][i] && !raw.gen) tr[lang] = byCh[chId][i];
      if (Object.keys(tr).length) q.tr = tr;
      if (SHUFFLE_SUBJECTS.has(bank.subject)) shuffleOptions(q);
      questions.push(q);
    });
    counts[chId] = all.length;
  }
}
for (const [id, { ch }] of chapters) {
  const n = counts[id] || 0;
  if (n < MIN_PER_CHAPTER && !ch.questionsPending) problems.push(`${id} (${ch.title}): only ${n} questions`);
}

fs.writeFileSync(path.join(ROOT, OUT),
  "/* Generated by tools/build-data.js — edit the JSON files, not this. */\nwindow.CBSE_DATA = " +
  JSON.stringify({ syllabus, questions, builtAt: new Date().toISOString() }) + ";\n");
console.log(`${OUT}: bundled ${questions.length} questions across ${Object.keys(counts).length} chapters.`);
if (problems.length) { console.log(`\n${problems.length} warning(s):`); problems.forEach((p) => console.log("  - " + p)); }
}
for (const c of CLASSES) if (fs.existsSync(path.join(ROOT, c.dir, "syllabus.json"))) buildClass(c.dir, c.out);
