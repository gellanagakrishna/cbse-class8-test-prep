/* App shell: hash router and all screens. */
(function () {
  if (!window.E || !E.DATA) return;
  const { esc, fmt, pct, fmtTime, fmtDate, dayKey, parseDay, addDays, uid, toast, isDeva } = U;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const main = $("#main");
  const S = () => E.S;
  const SS = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return SS.m[k] ?? null; } }, set: (k, v) => { SS.m[k] = v; try { sessionStorage.setItem(k, v); } catch (e) {} }, del: (k) => { delete SS.m[k]; try { sessionStorage.removeItem(k); } catch (e) {} }, m: {} };
  /* In-app router state (works inside sandboxed frames where the URL hash may not be writable). */
  let CUR = location.hash.startsWith("#/") ? location.hash.slice(1) : "/";
  function nav(h) { h = h.replace(/^#/, ""); const from = CUR; CUR = h; try { history.pushState(null, "", "#" + h); } catch (e) {} if (from === "/test" && h !== "/test") clearInterval(timer); route(); }
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#/"]'); if (!a || e.ctrlKey || e.metaKey) return; e.preventDefault(); nav(a.getAttribute("href")); });
  window.addEventListener("popstate", () => { if (location.hash.startsWith("#/")) { CUR = location.hash.slice(1); route(); } });
  /* In-page confirm dialog (native confirm() is blocked in some embeds). */
  function ask(msg) {
    return new Promise((res) => {
      const d = document.createElement("div"); d.className = "modal";
      d.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true"><p>${esc(msg)}</p><div class="btnrow"><button class="btn" data-y>Yes</button><button class="btn alt" data-n>Cancel</button></div></div>`;
      document.body.appendChild(d); d.querySelector("[data-y]").focus();
      d.addEventListener("click", (e) => { if (e.target.closest("[data-y]")) { d.remove(); res(true); } else if (e.target.closest("[data-n]") || e.target === d) { d.remove(); res(false); } });
    });
  }
  const L = (s) => (isDeva(s) ? ' lang="hi"' : "");
  const subjName = (sid) => E.subjectById[sid].name;
  const chTitle = (id) => E.chapterById[id]?.title || id;

  /* ---------- theme ---------- */
  function applyTheme() {
    const t = S().settings.theme; const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }
  applyTheme(); matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

  /* ---------- small UI pieces ---------- */
  const bar = (v, color) => `<div class="bar"><div style="width:${Math.max(0, Math.min(100, v))}%;${color ? `background:${color}` : ""}"></div></div>`;
  const ring = (v, label) => { const r = 34, c = 2 * Math.PI * r; return `<svg class="ring" viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" class="ring-bg"/><circle cx="42" cy="42" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, v / 100))}"/><text x="42" y="47" text-anchor="middle">${label}</text></svg>`; };
  const accColor = (a) => (a == null ? "var(--muted)" : a >= 75 ? "var(--ok)" : a >= 50 ? "var(--warn)" : "var(--bad)");
  function page(title, inner, back) {
    main.innerHTML = `<div class="page"><div class="page-head">${back ? `<a class="back" href="${back}">←</a>` : ""}<h1${L(title)}>${esc(title)}</h1><a class="btn sm alt home-btn" href="#/" title="Go to the home dashboard">🏠 Home</a></div>${inner}</div>`;
    window.scrollTo(0, 0);
  }
  function subjectSelect(id, selected, includeAll) {
    return `<select id="${id}">${includeAll ? '<option value="">All subjects</option>' : ""}${E.enabledSubjects().map((s) => `<option value="${s.id}" ${s.id === selected ? "selected" : ""}>${s.icon} ${esc(s.name)}</option>`).join("")}</select>`;
  }
  function chapterChecklist(sid, name = "chs", checkedAll = false) {
    const s = E.subjectById[sid];
    return s.books.map((b) => {
      const chs = s.chapters.filter((c) => c.book === b.id); if (!chs.length) return "";
      return `<fieldset class="chlist"><legend${L(b.title)}>${esc(b.title)}</legend>${chs.map((c) => `<label${L(c.title)}><input type="checkbox" name="${name}" value="${c.id}" ${checkedAll ? "checked" : ""} ${E.chapterQs(c.id).length ? "" : "disabled"}> ${c.no}. ${esc(c.title)}${E.chapterQs(c.id).length ? "" : ' <span class="muted small">(no questions yet)</span>'}</label>`).join("")}</fieldset>`;
    }).join("");
  }
  function celebrate() { for (const b of E.checkNewBadges()) toast(`<b>${b.icon} Badge unlocked!</b><br>${esc(b.name)} — ${esc(b.desc)}`); }

  /* ================= HOME ================= */
  function home() {
    const st = E.streak(); const goal = S().settings.dailyGoal; const name = S().settings.name;
    const cards = E.enabledSubjects().map((s) => {
      const x = E.subjectStats(s.id);
      return `<a class="subj" href="#/subject/${s.id}" style="--c:${s.color}"><div class="subj-icon">${s.icon}</div><div class="subj-body"><div class="subj-name">${esc(s.name)} ${s.nameLocal ? `<span lang="hi" class="muted">${esc(s.nameLocal)}</span>` : ""}</div>
        <div class="small muted">Syllabus ${x.completion}% · ${x.done}/${x.total} chapters</div>${bar(x.completion, s.color)}
        <div class="small">Average score: <b style="color:${accColor(x.avg)}">${x.avg == null ? "—" : x.avg + "%"}</b></div></div></a>`;
    }).join("");
    const weak = E.weakTopics(S().attempts, 3);
    const nextExam = S().exams.filter((e) => e.date >= dayKey()).sort((a, b) => a.date.localeCompare(b.date))[0];
    const mistakes = Object.keys(S().mistakes).length;
    let run = T; if (!run) { try { run = JSON.parse(SS.get(TKEY)); } catch (e) { run = null; } }
    const runLeft = run ? run.durationSec - (Date.now() - run.start) / 1000 : 0;
    const resume = run ? `<div class="card resume"><div><b>⏸ Test in progress</b><div class="small muted"><span${L(run.title)}>${esc(run.title)}</span> · ${run.taken != null ? "written answers to check" : runLeft > 0 ? fmtTime(runLeft) + " left" : "time is up"}</div></div><a class="btn" href="${run.taken != null ? "#/selfcheck" : "#/test"}">Continue test</a></div>` : "";
    main.innerHTML = `<div class="page">${resume}
      <div class="hero"><div><h1>${name ? `Hi ${esc(name)}! 👋` : "Hi there! 👋"}</h1><p class="muted">Class ${esc(E.SYL.class)} · CBSE · NCERT ${esc(E.SYL.version)}</p>
      <div class="stats"><span class="stat">🔥 <b>${st.current}</b> day streak</span><span class="stat">🏆 best ${st.best}</span>${nextExam ? `<span class="stat">📅 ${esc(subjName(nextExam.subject))} exam in <b>${Math.round((parseDay(nextExam.date) - parseDay(dayKey())) / 864e5)}</b> days</span>` : ""}</div></div>
      <div class="goal">${ring(pct(st.today, goal), `${st.today}/${goal}`)}<div class="small muted">Daily goal</div></div></div>
      <div class="quick"><a class="btn" href="#/tests">📝 Take a test</a><a class="btn alt" href="#/mistakes">📒 Mistakes (${mistakes})</a><a class="btn alt" href="#/planner">🗓️ Planner</a><a class="btn alt" href="#/revise">🃏 Revise</a></div>
      ${weak.length ? `<div class="card"><h3>Work on these next</h3>${weak.map((w) => `<a class="weak" href="#/practice/${w.ch}?topic=${encodeURIComponent(w.tp)}"><span${L(w.tp)}>${esc(w.tp)} <span class="muted small"${L(chTitle(w.ch))}>· ${esc(chTitle(w.ch))}</span></span><b style="color:${accColor(w.acc)}">${w.acc}%</b></a>`).join("")}</div>` : ""}
      <h2>Subjects</h2><div class="grid">${cards}</div></div>`;
  }

  /* ================= SUBJECT ================= */
  function subject(sid) {
    const s = E.subjectById[sid]; if (!s) return notFound();
    const x = E.subjectStats(sid); const { byChapter } = E.summarize(S().attempts.filter((a) => a.s === sid));
    const books = s.books.map((b) => {
      const chs = s.chapters.filter((c) => c.book === b.id); if (!chs.length) return "";
      return `<h3${L(b.title)}>${esc(b.title)}</h3><div class="chapters">${chs.map((c) => {
        const p = E.chapterProgress(c.id); const a = byChapter[c.id]; const acc = a ? pct(a.sc, a.mx) : null; const nq = p.total;
        return `<div class="chap ${p.done ? "done" : ""}"><div class="chap-top"><div><div class="chap-title"${L(c.title)}>${c.no}. ${esc(c.title)}${c.verify ? ' <span class="chip warn" title="Check this title against the NCERT book">verify</span>' : ""}</div>
          <div class="small muted">${c.section ? `<span${L(c.section)}>${esc(c.section)}</span> · ` : ""}${nq ? `${p.seen}/${nq} questions tried` : "Questions coming soon"}${acc != null ? ` · accuracy <b style="color:${accColor(acc)}">${acc}%</b>` : ""}</div></div>
          <label class="donebox" title="Mark chapter as completed"><input type="checkbox" data-done="${c.id}" ${S().done[c.id] ? "checked" : ""}> ✓</label></div>
          ${nq ? bar(pct(p.seen, nq), s.color) : ""}
          <div class="chap-actions">${nq ? `<a class="btn sm" href="#/practice/${c.id}">Practice</a><button class="btn sm alt" data-ctest="${c.id}">Chapter test</button>` : ""}<a class="btn sm alt" href="#/revise/${c.id}">Revise</a></div></div>`;
      }).join("")}</div>`;
    }).join("");
    page(`${s.icon} ${s.name}`, `<div class="card row"><div>Syllabus completed <b>${x.completion}%</b> · Average score <b>${x.avg ?? "—"}${x.avg != null ? "%" : ""}</b></div><a class="btn sm" href="#/tests?subject=${sid}">Tests</a></div>${books}`, "#/");
    $$("[data-done]").forEach((cb) => cb.addEventListener("change", () => { cb.checked ? (S().done[cb.dataset.done] = true) : delete S().done[cb.dataset.done]; E.save(); subject(sid); }));
    $$("[data-ctest]").forEach((b) => b.addEventListener("click", () => startTest(E.buildChapterTest(b.dataset.ctest, 15))));
  }

  /* ================= PRACTICE ================= */
  let P = null;
  function practice(chId, params) {
    let pool, title, back, mode = "practice";
    if (chId === "mistakes") {
      const sid = params.get("subject");
      pool = Object.keys(S().mistakes).map((id) => E.qById[id]).filter((q) => q && (!sid || q.subject === sid));
      title = "Mistakes Notebook practice"; back = "#/mistakes"; mode = "mistakes";
    } else {
      const ch = E.chapterById[chId]; if (!ch) return notFound();
      pool = E.chapterQs(chId); title = ch.title; back = `#/subject/${ch.subject}`;
    }
    const topic = params.get("topic"); const diff = params.get("diff");
    const topics = chId === "mistakes" ? [] : [...new Set(E.chapterQs(chId).map((q) => q.topic))];
    let qs = pool.filter((q) => (!topic || q.topic === topic) && (!diff || q.difficulty === diff));
    // Unseen first, then the rest.
    const seen = new Set(S().attempts.map((a) => a.qid));
    qs = [...U.shuffle(qs.filter((q) => !seen.has(q.id))), ...U.shuffle(qs.filter((q) => seen.has(q.id)))];
    P = { chId, qs, i: 0, score: 0, max: 0, right: 0, done: 0, mode, title, back };
    const filters = chId === "mistakes" ? "" : `<div class="filters"><a class="chip ${!topic ? "on" : ""}" href="#/practice/${chId}">All topics</a>${topics.map((t) => `<a class="chip ${t === topic ? "on" : ""}" href="#/practice/${chId}?topic=${encodeURIComponent(t)}"${L(t)}>${esc(t)}</a>`).join("")}
      <span class="sep"></span>${["easy", "medium", "hard"].map((d) => `<a class="chip diff-${d} ${diff === d ? "on" : ""}" href="#/practice/${chId}?${topic ? `topic=${encodeURIComponent(topic)}&` : ""}${diff === d ? "" : "diff=" + d}">${d}</a>`).join("")}</div>`;
    page(title, `${filters}<div id="pstat" class="pstat"></div><div id="pq"></div><div id="pbtns" class="btnrow"></div>`, back);
    if (!qs.length) { $("#pq").innerHTML = `<div class="card empty">${chId === "mistakes" ? "🎉 No mistakes to practise. Great work!" : "No questions match. Try another topic or difficulty."}</div>`; return; }
    showPractice();
  }
  function showPractice() {
    const q = P.qs[P.i];
    $("#pstat").innerHTML = `<span>Question ${P.i + 1} of ${P.qs.length}</span><span>Score ${P.score}/${P.max} · ✔ ${P.right}/${P.done}</span>`;
    const view = new QView(q, { mode: "practice", onGraded: (g, resp) => { finishQ(q, g); renderBtns(true); } });
    $("#pq").innerHTML = ""; $("#pq").appendChild(view.el);
    const canGen = window.QGen && QGen.GENERATORS[q.chapter];
    function renderBtns(checked) {
      $("#pbtns").innerHTML = (checked ? `<button class="btn" id="pnext">${P.i + 1 < P.qs.length ? "Next →" : "Finish"}</button>` : `<button class="btn" id="pcheck">${view.written ? "Show model answer" : "Check answer"}</button><button class="btn alt" id="pskip">Skip</button>`)
        + (canGen ? `<button class="btn alt" id="pgen" title="A new question with fresh numbers">✨ More like this</button>` : "");
      $("#pcheck")?.addEventListener("click", () => { const g = view.check(); if (g) { finishQ(q, g); renderBtns(true); } else $("#pbtns").innerHTML = `<span class="muted small">Compare with the model answer and give yourself marks.</span>`; });
      $("#pskip")?.addEventListener("click", next); $("#pnext")?.addEventListener("click", next);
      $("#pgen")?.addEventListener("click", () => { const [nq] = E.generateFor(q.chapter, 1); if (nq) { P.qs.splice(P.i + 1, 0, nq); next(); } });
    }
    renderBtns(false); typeset();
  }
  function finishQ(q, g) {
    P.score += g.score; P.max += g.max; P.done++; if (g.correct) P.right++;
    E.record(q, g, P.mode); celebrate();
    $("#pstat").innerHTML = `<span>Question ${P.i + 1} of ${P.qs.length}</span><span>Score ${P.score}/${P.max} · ✔ ${P.right}/${P.done}</span>`;
  }
  function next() {
    P.i++;
    if (P.i < P.qs.length) return showPractice();
    $("#pq").innerHTML = `<div class="card center"><h2>Session complete 🎉</h2><p>You scored <b>${P.score}/${P.max}</b> (${pct(P.score, P.max)}%) and got ${P.right} of ${P.done} fully right.</p><p class="muted">Wrong answers were saved to your Mistakes Notebook.</p></div>`;
    $("#pbtns").innerHTML = `<a class="btn" href="${P.back}">Done</a><button class="btn alt" id="again">Practise again</button>`;
    $("#again").addEventListener("click", route);
  }

  /* ================= TESTS HUB ================= */
  function tests(params) {
    const sid = params.get("subject") || E.enabledSubjects()[0].id;
    page("Tests", `
      <div class="card">${subjectSelect("tsub", sid)}</div>
      <div class="grid tests">
        <div class="card"><h3>📘 Chapter test</h3><p class="muted small">10–20 questions from one chapter, timed (about 1.5 min per mark).</p>
          <select id="tch">${E.subjectById[sid].chapters.filter((c) => E.chapterQs(c.id).length).map((c) => `<option value="${c.id}"${L(c.title)}>${c.no}. ${esc(c.title)}</option>`).join("")}</select>
          <label class="inline">Questions <input type="number" id="tn" min="10" max="20" value="15"></label><button class="btn" id="go-ch">Start</button></div>
        <div class="card"><h3>📗 Periodic / Unit test</h3><p class="muted small">${E.SYL.examPatterns.periodic.totalMarks} marks · ${E.SYL.examPatterns.periodic.durationMin} min · ${esc(E.SYL.examPatterns.periodic.blurb || "CBSE-style sections A–E")} from the chapters you choose.</p><button class="btn" id="go-pt">Choose chapters</button></div>
        <div class="card"><h3>📕 Full mock exam</h3><p class="muted small">${E.SYL.examPatterns.mock.totalMarks} marks · ${E.SYL.examPatterns.mock.durationMin >= 60 && E.SYL.examPatterns.mock.durationMin % 60 === 0 ? E.SYL.examPatterns.mock.durationMin / 60 + (E.SYL.examPatterns.mock.durationMin === 60 ? " hour" : " hours") : E.SYL.examPatterns.mock.durationMin + " min"} · ${esc(E.SYL.examPatterns.mock.blurb || "Sections A–E (objective, 2-, 3-, 5-mark and case-based)")} across the whole syllabus.</p><button class="btn" id="go-mock">Start mock</button></div>
        <div class="card"><h3>🧪 Custom test</h3><p class="muted small">Pick chapters, question types, difficulty and duration.</p><button class="btn" id="go-cu">Build test</button></div>
      </div>
      <h2>Past tests</h2>${pastTests(sid)}`, "#/");
    $("#tsub").addEventListener("change", (e) => nav(`#/tests?subject=${e.target.value}`));
    $("#go-ch").addEventListener("click", () => startTest(E.buildChapterTest($("#tch").value, Math.max(10, Math.min(20, +$("#tn").value || 15)))));
    $("#go-mock").addEventListener("click", () => {
      const chs = E.subjectById[sid].chapters.filter((c) => E.chapterQs(c.id).length).map((c) => c.id);
      startTest(E.buildPattern("mock", sid, chs));
    });
    $("#go-pt").addEventListener("click", () => chooser(sid, "periodic"));
    $("#go-cu").addEventListener("click", () => chooser(sid, "custom"));
  }
  function pastTests(sid) {
    const ts = S().tests.filter((t) => !sid || t.subject === sid).slice().reverse();
    if (!ts.length) return `<p class="muted">No tests yet.</p>`;
    return `<div class="list">${ts.slice(0, 20).map((t) => { const p = pct(t.score, t.max); return `<a class="li" href="#/result/${t.id}"><span${L(t.title)}>${esc(t.title)}<br><span class="muted small">${new Date(t.ts).toLocaleString("en-IN")}</span></span><b style="color:${accColor(p)}">${t.score}/${t.max} · ${p}%</b></a>`; }).join("")}</div>`;
  }
  function chooser(sid, kind) {
    const types = Object.keys(E.TYPE_NAMES);
    page(kind === "periodic" ? "Periodic test — choose chapters" : "Custom test", `<div class="card">
      <p><button class="btn sm alt" id="all">Select all</button> <button class="btn sm alt" id="none">Clear</button></p>${chapterChecklist(sid)}
      ${kind === "custom" ? `<fieldset class="chlist"><legend>Question types</legend>${types.map((t) => `<label><input type="checkbox" name="ty" value="${t}" checked> ${E.TYPE_NAMES[t]}</label>`).join("")}</fieldset>
      <fieldset class="chlist"><legend>Difficulty</legend>${["easy", "medium", "hard"].map((d) => `<label><input type="checkbox" name="df" value="${d}" checked> ${d}</label>`).join("")}</fieldset>
      <label class="inline">Questions <input type="number" id="cn" min="5" max="60" value="20"></label><label class="inline">Duration (min) <input type="number" id="cd" min="5" max="180" value="30"></label>` : ""}
      <button class="btn" id="start">Start test</button></div>`, `#/tests?subject=${sid}`);
    $("#all").addEventListener("click", () => $$("input[name=chs]:not(:disabled)").forEach((c) => (c.checked = true)));
    $("#none").addEventListener("click", () => $$("input[name=chs]").forEach((c) => (c.checked = false)));
    $("#start").addEventListener("click", () => {
      const chs = $$("input[name=chs]:checked").map((c) => c.value);
      if (!chs.length) return toast("Choose at least one chapter.");
      if (kind === "periodic") return startTest(E.buildPattern("periodic", sid, chs));
      const t = E.buildCustom({ subject: sid, chapters: chs, types: $$("input[name=ty]:checked").map((c) => c.value), difficulties: $$("input[name=df]:checked").map((c) => c.value), count: +$("#cn").value || 20, durationMin: +$("#cd").value || 30 });
      if (!t.sections[0].items.length) return toast("No questions match those filters.");
      startTest(t);
    });
  }

  /* ================= TEST RUNNER ================= */
  let T = null, timer = null;
  const TKEY = "cbse8-running-test";
  function startTest(def) {
    const items = def.sections.flatMap((s, si) => s.items.map((it) => ({ ...it, sec: si })));
    if (!items.length) return toast("Not enough questions for this test yet.");
    T = { ...def, id: uid(), items, resp: {}, flags: {}, idx: 0, start: Date.now(), orders: {} };
    SS.set(TKEY, JSON.stringify(T)); nav("#/test");
  }
  function runTest() {
    if (!T) { try { T = JSON.parse(SS.get(TKEY)); } catch (e) { T = null; } }
    if (!T) return nav("#/tests");
    const total = T.items.reduce((a, b) => a + b.marks, 0);
    main.innerHTML = `<div class="page test"><div class="test-head"><div><b${L(T.title)}>${esc(T.title)}</b><div class="small muted">${T.items.length} questions · ${total} marks</div></div><div class="timer" id="timer"></div><div class="test-actions"><button class="btn sm alt" id="thome" title="Go to the home dashboard">🏠 Home</button><button class="btn sm" id="submit">Submit</button></div></div>
      <div class="palette" id="palette"></div><div id="secinfo" class="secinfo"></div><div id="tq"></div>
      <div class="btnrow"><button class="btn alt" id="prev">← Prev</button><button class="btn alt" id="flag">⚑ Mark for review</button><button class="btn" id="nxt">Next →</button></div></div>`;
    $("#thome").addEventListener("click", async () => { if (await ask("Leave the test and go to the home screen? Your answers are saved and you can continue from Home, but the timer keeps running.")) nav("#/"); });
    $("#prev").addEventListener("click", () => go(T.idx - 1)); $("#nxt").addEventListener("click", () => go(T.idx + 1));
    $("#flag").addEventListener("click", () => { T.flags[T.idx] = !T.flags[T.idx]; persist(); palette(); });
    $("#submit").addEventListener("click", () => { const un = T.items.filter((_, i) => !answered(i)).length; ask(un ? `${un} question(s) unanswered. Submit anyway?` : "Submit your test?").then((y) => y && submitTest()); });
    clearInterval(timer); timer = setInterval(tick, 1000); tick(); go(T.idx);
  }
  const answered = (i) => { const r = T.resp[i]; if (r == null || r === "") return false; if (Array.isArray(r)) return r.some((x) => x != null && x !== ""); if (typeof r === "object") return !!(r.text && r.text.trim()); return true; };
  const persist = () => SS.set(TKEY, JSON.stringify(T));
  function tick() {
    if (!T || !$("#timer")) return clearInterval(timer);
    const left = T.durationSec - (Date.now() - T.start) / 1000;
    $("#timer").textContent = "⏱ " + fmtTime(left); $("#timer").classList.toggle("low", left < 300);
    if (left <= 0) { clearInterval(timer); toast("Time's up! Submitting…"); submitTest(); }
  }
  function palette() {
    $("#palette").innerHTML = T.items.map((_, i) => `<button class="pal ${i === T.idx ? "cur" : ""} ${answered(i) ? "ans" : ""} ${T.flags[i] ? "flag" : ""}" data-i="${i}">${i + 1}</button>`).join("");
    $$("#palette .pal").forEach((b) => b.addEventListener("click", () => go(+b.dataset.i)));
  }
  function go(i) {
    if (i < 0 || i >= T.items.length) return;
    T.idx = i; persist(); const it = T.items[i]; const q = E.qById[it.qid]; const sec = T.sections[it.sec];
    $("#secinfo").innerHTML = T.sections.length > 1 ? `<b>${esc(sec.name)}</b> <span class="muted small">${esc(sec.info || "")}</span>` : "";
    const view = new QView(q, { mode: "test", marks: it.marks, resp: T.resp[i], order: T.orders[i], onChange: (r) => { T.resp[i] = r; persist(); palette(); } });
    T.orders[i] = view.order;
    $("#tq").innerHTML = ""; $("#tq").appendChild(view.el); palette(); typeset();
    $("#nxt").textContent = i + 1 < T.items.length ? "Next →" : "Review & submit"; $("#nxt").onclick = i + 1 < T.items.length ? null : () => $("#submit").click();
  }
  function submitTest() {
    clearInterval(timer); T.taken = Math.min(T.durationSec, (Date.now() - T.start) / 1000); persist();
    const written = T.items.map((it, i) => ({ it, i })).filter(({ it }) => E.WRITTEN.includes(E.qById[it.qid].type));
    if (!written.length) return finalizeTest();
    nav("#/selfcheck");
  }
  function selfcheck() {
    if (!T) { try { T = JSON.parse(SS.get(TKEY)); } catch (e) { T = null; } } if (!T) return nav("#/tests");
    const idxs = T.items.map((it, i) => i).filter((i) => E.WRITTEN.includes(E.qById[T.items[i].qid].type));
    page("Check your written answers", `<p class="muted">Compare each answer with the model answer and marking-scheme keywords, then award marks. A parent can help.</p><div id="sc"></div><div class="btnrow"><button class="btn" id="fin">See results</button></div>`);
    for (const i of idxs) {
      const it = T.items[i]; const resp = T.resp[i] || { text: "", kw: [] };
      const wrap = document.createElement("div"); wrap.className = "scwrap";
      wrap.innerHTML = `<div class="small muted">Q${i + 1}</div><div class="your"><b>Your answer:</b><div${L(resp.text)}>${resp.text ? esc(resp.text).replace(/\n/g, "<br>") : '<i class="muted">(left blank)</i>'}</div></div>`;
      const v = new QView(E.qById[it.qid], { mode: "self", marks: it.marks, resp, onGraded: (g, r) => { T.resp[i] = r; persist(); } });
      wrap.appendChild(v.el); $("#sc").appendChild(wrap);
    }
    typeset();
    $("#fin").addEventListener("click", async () => {
      const missing = idxs.filter((i) => typeof (T.resp[i] || {}).self !== "number");
      if (missing.length && !(await ask(`${missing.length} answer(s) not marked yet — they will count as 0. Continue?`))) return;
      finalizeTest();
    });
  }
  function finalizeTest() {
    let score = 0, max = 0;
    const items = T.items.map((it, i) => {
      const q = E.qById[it.qid]; let resp = T.resp[i];
      if (E.WRITTEN.includes(q.type)) resp = { ...(resp || { text: "", kw: [] }), self: typeof resp?.self === "number" ? resp.self : 0 };
      const g = E.grade(q, resp, it.marks); score += g.score; max += g.max;
      E.record(q, g, "test");
      return { qid: it.qid, marks: it.marks, resp, score: g.score, correct: g.correct, sec: it.sec, order: T.orders[i] };
    });
    const rec = { id: T.id, kind: T.kind, title: T.title, subject: T.subject, chapters: T.chapters, ts: Date.now(), durationSec: T.durationSec, taken: Math.round(T.taken || 0), score, max, count: items.length, sections: T.sections.map((s) => s.name), items };
    S().tests.push(rec); E.save(); SS.del(TKEY); T = null; celebrate();
    nav(`#/result/${rec.id}`);
  }

  /* ================= RESULT ================= */
  function result(id) {
    const t = S().tests.find((x) => x.id === id); if (!t) return notFound();
    const p = pct(t.score, t.max);
    const att = t.items.map((it) => { const q = E.qById[it.qid] || {}; return { s: q.subject, ch: q.chapter, tp: q.topic, t: q.type, sc: it.score, mx: it.marks }; });
    const sm = E.summarize(att);
    const table = (obj, label) => Object.entries(obj).map(([k, o]) => { const a = pct(o.sc, o.mx); return `<div class="brow"><span${L(label(k))}>${esc(label(k))}</span>${bar(a, accColor(a))}<b>${a}%</b></div>`; }).join("");
    const weak = Object.entries(sm.byTopic).filter(([, o]) => o.sc / o.mx < 0.6).map(([k]) => k.split("::"));
    const grade = p >= 91 ? "A1" : p >= 81 ? "A2" : p >= 71 ? "B1" : p >= 61 ? "B2" : p >= 51 ? "C1" : p >= 41 ? "C2" : p >= 33 ? "D" : "E";
    page("Test result", `<div class="card result"><div>${ring(p, p + "%")}</div><div><h2${L(t.title)}>${esc(t.title)}</h2>
      <p>Score <b>${t.score} / ${t.max}</b> · Grade <b>${grade}</b></p><p class="muted">Time taken ${fmtTime(t.taken)} of ${fmtTime(t.durationSec)} · ${t.count} questions · ${t.items.filter((i) => i.correct).length} fully correct</p></div></div>
      <div class="grid two"><div class="card"><h3>Accuracy by chapter</h3>${table(sm.byChapter, chTitle)}</div><div class="card"><h3>Accuracy by question type</h3>${table(sm.byType, (k) => E.TYPE_NAMES[k])}</div></div>
      <div class="card"><h3>Weak topics in this test</h3>${weak.length ? weak.map(([ch, tp]) => `<a class="weak" href="#/practice/${ch}?topic=${encodeURIComponent(tp)}"><span${L(tp)}>${esc(tp)} <span class="muted small"${L(chTitle(ch))}>· ${esc(chTitle(ch))}</span></span><span class="btn sm alt">Practise</span></a>`).join("") : '<p class="muted">None — well done! 🌟</p>'}</div>
      <h2>Review answers</h2><div id="review"></div><div class="btnrow"><a class="btn" href="#/tests?subject=${t.subject}">Back to tests</a><a class="btn alt" href="#/progress">Progress</a></div>`, "#/tests");
    const rv = $("#review");
    t.items.forEach((it, i) => {
      const q = E.qById[it.qid]; if (!q) return;
      const d = document.createElement("details"); d.className = "rv";
      d.innerHTML = `<summary><span>Q${i + 1}. <span${L(q.question)}>${fmt((q.question || q.assertion || "").slice(0, 90))}${(q.question || "").length > 90 ? "…" : ""}</span></span><b style="color:${it.correct ? "var(--ok)" : it.score > 0 ? "var(--warn)" : "var(--bad)"}">${it.score}/${it.marks}</b></summary>`;
      d.addEventListener("toggle", () => { if (d.open && !d.dataset.r) { d.dataset.r = 1; d.appendChild(new QView(q, { mode: "review", marks: it.marks, resp: it.resp, order: it.order }).el); typeset(); } }, { once: false });
      rv.appendChild(d);
    });
    typeset();
  }

  /* ================= PROGRESS ================= */
  function lineChart(points) {
    if (points.length < 2) return `<p class="muted">Take at least two tests to see your trend.</p>`;
    const W = 600, H = 200, pad = 28; const xs = (i) => pad + (i * (W - 2 * pad)) / (points.length - 1); const ys = (v) => H - pad - (v / 100) * (H - 2 * pad);
    const path = points.map((p, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(p.v).toFixed(1)}`).join(" ");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Test score trend">
      ${[0, 25, 50, 75, 100].map((g) => `<line x1="${pad}" x2="${W - pad}" y1="${ys(g)}" y2="${ys(g)}" class="grid"/><text x="4" y="${ys(g) + 4}" class="axis">${g}</text>`).join("")}
      <path d="${path}" class="line"/>${points.map((p, i) => `<circle cx="${xs(i)}" cy="${ys(p.v)}" r="4" class="dot"><title>${esc(p.label)}: ${p.v}%</title></circle>`).join("")}</svg>`;
  }
  function progress() {
    const at = S().attempts; const sm = E.summarize(at);
    const tests = S().tests.slice(-15).map((t) => ({ v: pct(t.score, t.max), label: t.title }));
    const rows = (obj, label) => Object.entries(obj).sort((a, b) => a[1].sc / a[1].mx - b[1].sc / b[1].mx).map(([k, o]) => { const a = pct(o.sc, o.mx); return `<div class="brow"><span${L(label(k))}>${esc(label(k))}</span>${bar(a, accColor(a))}<b>${a}%</b></div>`; }).join("") || '<p class="muted">No data yet.</p>';
    const weak = E.weakTopics(at, 12); const badges = E.badgeStatus();
    page("Progress", `<div class="card"><h3>Test score trend</h3>${lineChart(tests)}</div>
      <div class="grid two"><div class="card"><h3>By subject</h3>${rows(sm.bySubject, subjName)}</div><div class="card"><h3>By question type</h3>${rows(sm.byType, (k) => E.TYPE_NAMES[k])}</div></div>
      <div class="card"><h3>By chapter (weakest first)</h3>${rows(sm.byChapter, chTitle)}</div>
      <div class="card"><h3>Weak topics</h3>${weak.length ? weak.map((w) => `<a class="weak" href="#/practice/${w.ch}?topic=${encodeURIComponent(w.tp)}"><span${L(w.tp)}>${esc(w.tp)} <span class="muted small"${L(chTitle(w.ch))}>· ${esc(chTitle(w.ch))}</span></span><b style="color:${accColor(w.acc)}">${w.acc}%</b></a>`).join("") : '<p class="muted">Weak topics appear after you attempt a topic at least twice with under 60% accuracy.</p>'}</div>
      <div class="card"><h3>Badges</h3><div class="badges">${badges.map((b) => `<div class="badge ${b.earned ? "earned" : ""}" title="${esc(b.desc)}"><div class="bi">${b.icon}</div><div class="small"><b>${esc(b.name)}</b><br><span class="muted">${esc(b.desc)}</span></div></div>`).join("")}</div></div>
      <h2>All tests</h2>${pastTests()}`, "#/");
  }

  /* ================= REVISION ================= */
  function revise() {
    page("Revise", E.enabledSubjects().map((s) => `<div class="card"><h3>${s.icon} ${esc(s.name)}</h3><div class="revlist">${s.chapters.map((c) => `<a href="#/revise/${c.id}"${L(c.title)}>${c.no}. ${esc(c.title)}</a>`).join("")}</div></div>`).join("") + `<a class="btn" href="#/mistakes">📒 Mistakes Notebook</a>`, "#/");
  }
  function reviseChapter(chId) {
    const c = E.chapterById[chId]; if (!c) return notFound();
    const kps = (c.keyPoints || []).map((k) => k.split("::").map((x) => x.trim()));
    page(c.title, `<div class="card"><h3>Summary</h3><p${L(c.summary)}>${fmt(c.summary)}</p><p class="muted small">Topics: <span${L(c.topics.join())}>${c.topics.map(esc).join(" · ")}</span></p></div>
      ${kps.length ? `<div class="card"><h3>Key formulas, terms & definitions</h3><dl class="kp">${kps.map(([a, b]) => `<dt${L(a)}>${fmt(a)}</dt><dd${L(b)}>${fmt(b || "")}</dd>`).join("")}</dl></div>
      <div class="card"><h3>Flashcards</h3><div id="fc"></div></div>` : '<div class="card muted">Key points for this chapter haven\'t been added yet.</div>'}
      <div class="btnrow">${E.chapterQs(chId).length ? `<a class="btn" href="#/practice/${chId}">Practise this chapter</a>` : ""}<a class="btn alt" href="#/subject/${c.subject}">Back to subject</a></div>`, "#/revise");
    if (kps.length) flashcards(kps);
    typeset();
  }
  function flashcards(cards) {
    let i = 0, flipped = false; const deck = U.shuffle(cards);
    const draw = () => {
      const [f, b] = deck[i];
      $("#fc").innerHTML = `<div class="flash ${flipped ? "flipped" : ""}" id="card" tabindex="0"><div class="face front"${L(f)}>${fmt(f)}</div><div class="face back"${L(b)}>${fmt(b || "")}</div></div>
        <div class="btnrow center"><button class="btn alt" id="fp">←</button><span class="muted">${i + 1} / ${deck.length} · tap card to flip</span><button class="btn alt" id="fn">→</button></div>`;
      $("#card").addEventListener("click", () => { flipped = !flipped; $("#card").classList.toggle("flipped", flipped); });
      $("#fp").addEventListener("click", () => { i = (i - 1 + deck.length) % deck.length; flipped = false; draw(); });
      $("#fn").addEventListener("click", () => { i = (i + 1) % deck.length; flipped = false; draw(); });
      typeset();
    };
    draw();
  }
  function mistakes() {
    const ids = Object.entries(S().mistakes).sort((a, b) => b[1].ts - a[1].ts).map(([id, m]) => ({ q: E.qById[id], m })).filter((x) => x.q);
    const bySub = {}; for (const x of ids) (bySub[x.q.subject] ||= []).push(x);
    page("📒 Mistakes Notebook", ids.length ? `<p class="muted">Every question you got wrong is collected here. Answer it correctly in practice to remove it.</p>
      <div class="btnrow"><a class="btn" href="#/practice/mistakes">Practise all (${ids.length})</a></div>
      ${Object.entries(bySub).map(([sid, list]) => `<div class="card"><h3>${E.subjectById[sid].icon} ${esc(subjName(sid))} <a class="btn sm alt" href="#/practice/mistakes?subject=${sid}">Practise ${list.length}</a></h3>
        <div class="list">${list.map(({ q, m }) => `<div class="li"><span><span${L(q.question)}>${fmt((q.question || q.assertion || "").slice(0, 110))}</span><br><span class="muted small"${L(chTitle(q.chapter))}>${esc(chTitle(q.chapter))} · ${E.TYPE_NAMES[q.type]} · wrong ×${m.n}</span></span></div>`).join("")}</div></div>`).join("")}` : `<div class="card empty">🎉 Your Mistakes Notebook is empty.</div>`, "#/");
    typeset();
  }

  /* ================= PLANNER ================= */
  function planner() {
    const plan = E.buildPlan(); const today = dayKey();
    const taskHtml = (t) => {
      const done = !!S().planDone[t.id];
      const label = t.kind === "chapter" ? `Revise <a href="#/revise/${t.ch}"${L(chTitle(t.ch))}>${esc(chTitle(t.ch))}</a> + <a href="#/practice/${t.ch}">practice</a>` : t.kind === "mock" ? `Full revision + mock test <button class="btn sm alt" data-mock="${t.subject}|${t.chapters.join(",")}">Start mock</button>` : `<b>EXAM DAY</b> — all the best! 🍀`;
      return `<label class="task ${done ? "done" : ""}">${t.kind !== "exam" ? `<input type="checkbox" data-task="${t.id}" ${done ? "checked" : ""}>` : ""}<span class="chip" style="background:${E.subjectById[t.subject].color}22">${esc(subjName(t.subject))}</span> ${label}</label>`;
    };
    page("🗓️ Study planner", `<div class="card"><h3>Add an exam</h3><div class="form">${subjectSelect("psub")}<input type="date" id="pdate" min="${today}">
      <select id="ptype"><option>Periodic Test</option><option>Half-Yearly</option><option>Annual Exam</option><option>Unit Test</option></select></div>
      <details><summary>Choose syllabus chapters (default: all)</summary><div id="pchs"></div></details><button class="btn" id="padd">Add exam</button></div>
      ${S().exams.length ? `<div class="card"><h3>Your exams</h3>${S().exams.slice().sort((a, b) => a.date.localeCompare(b.date)).map((e) => `<div class="li"><span>${esc(e.type)} — <b>${esc(subjName(e.subject))}</b> on ${fmtDate(parseDay(e.date))} <span class="muted small">(${e.chapters.length || "all"} chapters)</span></span><button class="btn sm alt" data-del="${e.id}">Remove</button></div>`).join("")}</div>` : ""}
      <h2>Day-by-day revision schedule</h2>${plan.length ? plan.map((d) => `<div class="card day ${d.day === today ? "today" : ""} ${d.day < today ? "past" : ""}"><h3>${d.day === today ? "Today · " : ""}${fmtDate(parseDay(d.day))}</h3>${d.tasks.map(taskHtml).join("")}</div>`).join("") : '<p class="muted">Add an exam date above and the app will spread its chapters over the days before it, keeping the last day for a full mock test.</p>'}`, "#/");
    const fillChs = () => ($("#pchs").innerHTML = chapterChecklist($("#psub").value, "pch"));
    fillChs(); $("#psub").addEventListener("change", fillChs);
    $("#padd").addEventListener("click", () => {
      const date = $("#pdate").value; if (!date || date <= today) return toast("Pick a future exam date.");
      S().exams.push({ id: uid(), subject: $("#psub").value, date, type: $("#ptype").value, chapters: $$("input[name=pch]:checked").map((c) => c.value) }); E.save(); planner();
    });
    $$("[data-del]").forEach((b) => b.addEventListener("click", () => { S().exams = S().exams.filter((e) => e.id !== b.dataset.del); E.save(); planner(); }));
    $$("[data-task]").forEach((c) => c.addEventListener("change", () => { c.checked ? (S().planDone[c.dataset.task] = true) : delete S().planDone[c.dataset.task]; E.save(); c.closest(".task").classList.toggle("done", c.checked); }));
    $("[data-mock]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); const [sid, chs] = b.dataset.mock.split("|"); startTest(E.buildPattern("mock", sid, chs.split(",").filter((c) => E.chapterQs(c).length))); }));
  }

  /* ================= PARENT VIEW ================= */
  function parent() {
    const pin = S().settings.parentPin;
    if (pin && SS.get("cbse8-parent") !== "ok") {
      page("👪 Parent view", `<div class="card"><p>Enter the parent PIN.</p><input type="password" id="pin" inputmode="numeric"><button class="btn" id="pok">Open</button></div>`, "#/");
      $("#pok").addEventListener("click", () => { if ($("#pin").value === pin) { SS.set("cbse8-parent", "ok"); parent(); } else toast("Wrong PIN"); });
      return;
    }
    const now = Date.now(), wk = 7 * 864e5;
    const thisW = S().attempts.filter((a) => a.ts > now - wk), lastW = S().attempts.filter((a) => a.ts <= now - wk && a.ts > now - 2 * wk);
    const acc = (arr) => { const sc = arr.reduce((x, a) => x + a.sc, 0), mx = arr.reduce((x, a) => x + a.mx, 0); return mx ? pct(sc, mx) : null; };
    const days = new Set(thisW.map((a) => dayKey(new Date(a.ts)))).size;
    const testsW = S().tests.filter((t) => t.ts > now - wk);
    const smT = E.summarize(thisW).bySubject, smL = E.summarize(lastW).bySubject;
    const weak = E.weakTopics(S().attempts, 8); const st = E.streak();
    const subjRows = E.enabledSubjects().map((s) => { const a = smT[s.id] ? pct(smT[s.id].sc, smT[s.id].mx) : null, b = smL[s.id] ? pct(smL[s.id].sc, smL[s.id].mx) : null; const x = E.subjectStats(s.id);
      return `<tr><td>${s.icon} ${esc(s.name)}</td><td>${smT[s.id]?.n || 0}</td><td style="color:${accColor(a)}">${a ?? "—"}${a != null ? "%" : ""}</td><td>${b ?? "—"}${b != null ? "%" : ""}${a != null && b != null ? (a >= b ? " ▲" : " ▼") : ""}</td><td>${x.completion}%</td></tr>`; }).join("");
    const cls = String(E.SYL.class);
    const classCard = window.setClass ? `<div class="card row class-pick"><div><b>Class</b> <span class="muted small">— choose which class this account practises. Each class keeps its own progress.</span></div><select id="pclass">${[["8", "Class 8"], ["3", "Class 3"]].map(([v, n]) => `<option value="${v}" ${cls === v ? "selected" : ""}>${n}</option>`).join("")}</select></div>` : "";
    page("👪 Parent view — weekly summary", `${classCard}<p class="muted">${fmtDate(new Date(now - wk + 864e5))} – ${fmtDate(new Date())}${S().settings.name ? ` · ${esc(S().settings.name)}` : ""} · Class ${esc(cls)}</p>
      <div class="kpis"><div class="kpi"><b>${days}/7</b><span>days active</span></div><div class="kpi"><b>${thisW.length}</b><span>questions</span></div><div class="kpi"><b>${acc(thisW) ?? "—"}${acc(thisW) != null ? "%" : ""}</b><span>accuracy (last week ${acc(lastW) ?? "—"}${acc(lastW) != null ? "%" : ""})</span></div><div class="kpi"><b>${testsW.length}</b><span>tests taken</span></div><div class="kpi"><b>${st.current}</b><span>day streak</span></div><div class="kpi"><b>${Object.keys(S().mistakes).length}</b><span>open mistakes</span></div></div>
      <div class="card"><h3>Subjects</h3><table class="tbl"><tr><th>Subject</th><th>Questions</th><th>Accuracy</th><th>Previous week</th><th>Syllabus done</th></tr>${subjRows}</table></div>
      <div class="card"><h3>Tests this week</h3>${testsW.length ? testsW.map((t) => `<div class="li"><span${L(t.title)}>${esc(t.title)}<br><span class="muted small">${new Date(t.ts).toLocaleDateString("en-IN")} · ${fmtTime(t.taken)}</span></span><b>${t.score}/${t.max} (${pct(t.score, t.max)}%)</b></div>`).join("") : '<p class="muted">No tests this week.</p>'}</div>
      <div class="card"><h3>Weak areas to support</h3>${weak.length ? `<ul>${weak.map((w) => `<li${L(w.tp)}><b>${esc(w.tp)}</b> — ${esc(chTitle(w.ch))} (${esc(subjName(E.chapterById[w.ch].subject))}): ${w.acc}%</li>`).join("")}</ul>` : '<p class="muted">No weak topics identified yet.</p>'}</div>
      <div class="card"><h3>Upcoming exams</h3>${S().exams.filter((e) => e.date >= dayKey()).map((e) => `<div>${esc(e.type)} — ${esc(subjName(e.subject))}: ${fmtDate(parseDay(e.date))}</div>`).join("") || '<p class="muted">None added. Add them in the planner.</p>'}</div>
      <div class="btnrow"><button class="btn" onclick="window.print()">🖨️ Print / save as PDF</button></div>`, "#/");
    const pc = $("#pclass"); if (pc) pc.addEventListener("change", async () => { if (await ask(`Switch this account to Class ${pc.value}? The app will reload with the Class ${pc.value} subjects. Progress for each class is kept separately.`)) window.setClass(pc.value); else pc.value = cls; });
  }

  /* ================= SETTINGS ================= */
  function settings() {
    const st = S().settings;
    page("Settings", `<div class="card form-col">
      <label>Student's name <input id="sname" value="${esc(st.name)}"></label>
      <label>Theme <select id="stheme">${["auto", "light", "dark"].map((t) => `<option ${st.theme === t ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label>Daily goal (questions) <input type="number" id="sgoal" min="5" max="200" value="${st.dailyGoal}"></label>
      <fieldset class="chlist"><legend>Languages studied</legend>${E.subjects.filter((s) => s.language).map((s) => `<label><input type="checkbox" data-lang="${s.id}" ${st.languages[s.id] !== false ? "checked" : ""}> ${esc(s.name)} <span lang="hi">${esc(s.nameLocal || "")}</span>${s.optional ? ' <span class="muted small">(optional third language)</span>' : ""}</label>`).join("")}</fieldset>
      <label>Parent-view PIN (optional) <input id="spin" inputmode="numeric" value="${esc(st.parentPin)}"></label>
      <button class="btn" id="ssave">Save</button></div>
      <div class="card"><h3>Your data</h3><p class="muted small">Everything is stored only on this device (browser local storage). Export a backup to move to another device.</p>
      <div class="btnrow"><button class="btn alt" id="sexp">Export backup</button><label class="btn alt">Import backup<input type="file" id="simp" accept="application/json" hidden></label><button class="btn danger" id="sreset">Reset all progress</button></div>${window.lockApp ? `<div class="btnrow"><button class="btn alt" id="slock">🔒 Sign out${window.CBSE_USER ? " (" + esc(window.CBSE_USER) + ")" : ""}</button></div>` : ""}</div>
      <div class="card small muted">Question bank: ${E.DATA.questions.length} questions · built ${new Date(E.DATA.builtAt).toLocaleString("en-IN")} · syllabus ${esc(E.SYL.version)}. ${esc(E.SYL.note)}</div>`, "#/");
    $("#ssave").addEventListener("click", () => {
      Object.assign(st, { name: $("#sname").value.trim(), theme: $("#stheme").value, dailyGoal: Math.max(5, +$("#sgoal").value || 20), parentPin: $("#spin").value.trim() });
      $$("[data-lang]").forEach((c) => (st.languages[c.dataset.lang] = c.checked)); E.save(); applyTheme(); toast("Saved ✔");
    });
    $("#sexp").addEventListener("click", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S())], { type: "application/json" })); a.download = `cbse8-progress-${dayKey()}.json`; a.click(); });
    $("#simp").addEventListener("change", async (e) => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d.attempts) throw 0; localStorage.setItem(E.KEY, JSON.stringify(d)); location.reload(); } catch (err) { toast("That file is not a valid backup."); } });
    $("#slock")?.addEventListener("click", () => window.lockApp());
    $("#sreset").addEventListener("click", async () => { if (await ask("Delete ALL progress, tests and settings on this device? This cannot be undone.")) { E.reset(); nav("#/"); } });
  }

  function notFound() { page("Not found", `<p>That page doesn't exist. <a href="#/">Go home</a></p>`); }

  /* ---------- maths typesetting (KaTeX: local vendor copy first, then CDN) ---------- */
  function typeset() { /* fmt() renders KaTeX inline already; nothing to do. */ }
  function loadKatex() {
    const tryLoad = (base, onFail) => {
      const css = document.createElement("link"); css.rel = "stylesheet"; css.href = base + "katex.min.css"; document.head.appendChild(css);
      const s = document.createElement("script"); s.src = base + "katex.min.js"; s.onload = () => { if (P && CUR.startsWith("/practice") && P.i < P.qs.length) showPractice(); else route(); }; s.onerror = () => { css.remove(); onFail && onFail(); }; document.head.appendChild(s);
    };
    tryLoad("vendor/katex/", () => navigator.onLine && tryLoad("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/"));
  }

  /* ---------- router ---------- */
  { const br = document.querySelector(".brand span"); if (br) br.textContent = `Class ${E.SYL.class} Prep`; document.title = `Class ${E.SYL.class} Test Prep — CBSE`; }
  function route() {
    const h = CUR || "/"; const [path, qs] = h.split("?"); const params = new URLSearchParams(qs || ""); const parts = path.split("/").filter(Boolean);
    if (T && parts[0] !== "test" && parts[0] !== "selfcheck") { /* left a running test */ }
    $$(".nav a").forEach((a) => a.classList.toggle("on", (a.getAttribute("href").slice(2) || "") === (parts[0] || "")));
    switch (parts[0]) {
      case undefined: return home();
      case "subject": return subject(parts[1]);
      case "practice": return practice(parts[1], params);
      case "tests": return tests(params);
      case "test": return runTest();
      case "selfcheck": return selfcheck();
      case "result": return result(parts[1]);
      case "progress": return progress();
      case "revise": return parts[1] ? reviseChapter(parts[1]) : revise();
      case "mistakes": return mistakes();
      case "planner": return planner();
      case "parent": return parent();
      case "settings": return settings();
      default: return notFound();
    }
  }
  if (window.CBSE_USER && window.lockApp) {
    const b = document.createElement("button"); b.className = "logout"; b.id = "logout"; b.title = "Log out";
    b.innerHTML = `<span class="who">👤 ${esc(window.CBSE_USER.charAt(0).toUpperCase() + window.CBSE_USER.slice(1))}</span> Log out`;
    b.addEventListener("click", async () => { if (await ask("Log out of this device? Your progress stays saved for next time.")) window.lockApp(); });
    $(".top-actions").appendChild(b);
  }
  route(); loadKatex();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
