/*
 * QView — renders one question of any type and collects the response.
 * modes: "practice" (instant feedback), "test" (no feedback), "self" (self-check written
 * answers after a test), "review" (read-only with feedback).
 */
(function () {
  const { esc, fmt, shuffle } = U;
  const langAttr = (s) => (U.isDeva(s) ? ' lang="hi"' : "");
  // Translation helper (e.g. Marathi -> English / Telugu). Choice is remembered on this device.
  const TR_KEY = "cbse8-translate", TR_LANGS = { en: "English", te: "తెలుగు (Telugu)" };
  const trLang = () => { try { return localStorage.getItem(TR_KEY) || ""; } catch (e) { return ""; } };
  const trSpan = (s, block) => (s ? `<${block ? "div" : "span"} class="tr${block ? " tr-b" : ""}" lang="${trLang()}">${fmt(s)}</${block ? "div" : "span"}>` : "");

  class QView {
    constructor(q, opts = {}) {
      this.q = q; this.mode = opts.mode || "practice"; this.marks = opts.marks ?? q.marks;
      this.resp = opts.resp !== undefined ? structuredClone(opts.resp) : this.emptyResp();
      this.onChange = opts.onChange || (() => {}); this.onGraded = opts.onGraded || (() => {});
      this.checked = this.mode === "review" || this.mode === "self";
      this.order = opts.order || (q.type === "match" ? shuffle(q.pairs.map((_, i) => i)) : null);
      this.el = document.createElement("div"); this.el.className = "qcard";
      this.el.addEventListener("click", (e) => this.handle(e));
      this.el.addEventListener("input", (e) => this.handle(e));
      this.el.addEventListener("change", (e) => this.handle(e));
      this.render();
    }
    emptyResp() {
      const t = this.q.type;
      if (t === "match") return [];
      if (t === "case") return [];
      if (E.WRITTEN.includes(t)) return { text: "", kw: [] };
      return undefined;
    }
    get t() { const l = trLang(); return (this.q.tr && l && this.q.tr[l]) || null; }
    get written() { return E.WRITTEN.includes(this.q.type); }
    get locked() { return this.checked && this.mode !== "self"; }
    result() { return E.grade(this.q, this.resp, this.marks); }

    header() {
      const q = this.q, ch = E.chapterById[q.chapter];
      return `<div class="qmeta"><span class="chip">${E.TYPE_NAMES[q.type]}</span><span class="chip">${this.marks} mark${this.marks === 1 ? "" : "s"}</span><span class="chip diff-${q.difficulty}">${q.difficulty}</span><span class="muted small"${langAttr(ch.title)}>${esc(ch.title)} · ${esc(q.topic)}</span>${q.tr ? this.trPicker() : ""}</div>`;
    }
    trPicker() {
      const cur = trLang();
      return `<label class="trpick">🌐 Translate <select data-act="trlang"><option value="">Off</option>${Object.entries(TR_LANGS).filter(([k]) => this.q.tr[k]).map(([k, n]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
    }
    optionList(opts, sel, correctIdx, name, show, trOpts) {
      return `<div class="opts">${opts.map((o, i) => {
        let cls = "opt"; if (sel === i) cls += " sel";
        if (show) { if (i === correctIdx) cls += " right"; else if (sel === i) cls += " wrong"; }
        return `<button class="${cls}" data-act="${name}" data-i="${i}" ${this.locked ? "disabled" : ""}${langAttr(o)}><span class="opt-l">${String.fromCharCode(65 + i)}</span><span>${fmt(o)}${trOpts && trOpts[i] ? trSpan(trOpts[i]) : ""}</span></button>`;
      }).join("")}</div>`;
    }
    tfButtons(sel, ans, name, show) {
      return `<div class="opts tf">${[true, false].map((v) => {
        let cls = "opt"; if (sel === v) cls += " sel"; if (show) { if (v === ans) cls += " right"; else if (sel === v) cls += " wrong"; }
        return `<button class="${cls}" data-act="${name}" data-v="${v}" ${this.locked ? "disabled" : ""}>${v ? "True" : "False"}</button>`;
      }).join("")}</div>`;
    }
    body() {
      const q = this.q, show = this.checked && this.mode !== "test";
      let h = "";
      const t = this.t;
      if (q.passage) h += `<div class="passage"${langAttr(q.passage)}>${fmt(q.passage)}${t ? trSpan(t.p, true) : ""}</div>`;
      if (q.type === "ar") h += `<div class="ar"><p><b>Assertion (A):</b> ${fmt(q.assertion)}${t ? trSpan(t.as, true) : ""}</p><p><b>Reason (R):</b> ${fmt(q.reason)}${t ? trSpan(t.rs, true) : ""}</p></div>`;
      if (q.question && q.type !== "ar") h += `<div class="qtext"${langAttr(q.question)}>${fmt(q.question)}${t ? trSpan(t.q, true) : ""}</div>`;
      switch (q.type) {
        case "mcq": case "ar": h += this.optionList(q.options, this.resp, q.answer, "opt", show, t && t.o); break;
        case "tf": h += this.tfButtons(this.resp, q.answer, "tf", show); break;
        case "fib": case "num":
          h += `<input class="ans ${show ? (this.result().correct ? "right" : "wrong") : ""}" data-act="text" ${q.type === "num" ? 'inputmode="decimal"' : ""} placeholder="${q.type === "num" ? "Enter a number" : "Type your answer"}" value="${esc(this.resp ?? "")}" ${this.locked ? "disabled" : ""}>`; break;
        case "match":
          h += `<div class="match">${q.pairs.map(([l], i) => {
            const v = this.resp[i]; const cls = show ? (Number(v) === i ? "right" : "wrong") : "";
            const tp = t && t.pairs && t.pairs[i];
            return `<div class="mrow"><span${langAttr(l)}>${fmt(l)}${tp && tp[0] !== l ? trSpan(tp[0]) : ""}</span><select class="${cls}" data-act="match" data-i="${i}" ${this.locked ? "disabled" : ""}><option value="">Choose…</option>${this.order.map((j) => `<option value="${j}" ${String(v) === String(j) ? "selected" : ""}>${esc(q.pairs[j][1].replace(/\$/g, ""))}${t && t.pairs && t.pairs[j] && t.pairs[j][1] !== q.pairs[j][1] ? " — " + esc(t.pairs[j][1]) : ""}</option>`).join("")}</select></div>`;
          }).join("")}</div>`; break;
        case "case":
          h += `<ol class="subqs">${q.subQuestions.map((s, j) => {
            const r = this.resp[j]; let inner = ""; const ts = t && t.sub && t.sub[j];
            if (s.type === "mcq") inner = this.optionList(s.options, r, s.answer, `sub-opt-${j}`, show, ts && ts.o);
            else if (s.type === "tf") inner = this.tfButtons(r, s.answer, `sub-tf-${j}`, show);
            else { const ok = show && E.grade(s, r, 1).correct; inner = `<input class="ans ${show ? (ok ? "right" : "wrong") : ""}" data-act="sub-text" data-j="${j}" value="${esc(r ?? "")}" ${this.locked ? "disabled" : ""} placeholder="Your answer">`; }
            const fb = show ? `<div class="subfb muted small">Answer: ${fmt(E.correctAnswerText(s))}${ts && ts.a ? trSpan(ts.a) : ""}</div>` : "";
            return `<li><div${langAttr(s.question)}>${fmt(s.question)}${ts ? trSpan(ts.q, true) : ""}</div>${inner}${fb}</li>`;
          }).join("")}</ol>`; break;
        default:
          h += `<textarea class="ans" data-act="written" rows="${q.type === "la" ? 8 : 4}" placeholder="Write your answer here (you will compare it with the model answer)" ${this.locked || this.mode === "self" ? "disabled" : ""}>${esc(this.resp.text || "")}</textarea>`;
      }
      return h;
    }
    feedback() {
      const q = this.q;
      if (this.mode === "test" || !this.checked) return "";
      if (this.written) return this.selfCheck();
      const g = this.result();
      const verdict = g.correct ? `<div class="verdict ok">✔ Correct! +${g.score}</div>` : g.partial ? `<div class="verdict part">◐ ${g.partial} correct — ${g.score}/${g.max}</div>` : `<div class="verdict no">✘ Not quite${g.blank ? " (not answered)" : ""}</div>`;
      const t = this.t;
      const ans = q.type === "case" ? "" : `<p><b>Correct answer:</b> <span${langAttr(String(q.answer))}>${fmt(E.correctAnswerText(q))}</span>${t && t.a ? trSpan(t.a) : ""}</p>`;
      return `<div class="feedback">${verdict}${ans}${q.explanation ? `<p class="expl"${langAttr(q.explanation)}><b>Explanation:</b> ${fmt(q.explanation)}${t ? trSpan(t.x, true) : ""}</p>` : ""}</div>`;
    }
    selfCheck() {
      const q = this.q, kws = q.keywords || [], max = this.marks;
      const steps = []; for (let v = 0; v <= max + 1e-9; v += max <= 2 ? 0.5 : 1) steps.push(v);
      const checkedN = (this.resp.kw || []).length; const suggest = kws.length ? Math.round((checkedN / kws.length) * max * 2) / 2 : null;
      const readOnly = this.mode === "review";
      return `<div class="feedback selfcheck">
        <p><b>Model answer:</b></p><div class="model"${langAttr(q.answer)}>${fmt(q.answer)}${this.t ? trSpan(this.t.a, true) : ""}</div>
        ${kws.length ? `<p><b>Marking-scheme keywords</b> — tick the points your answer covers:</p><div class="kws">${kws.map((k, i) => `<label class="kw"><input type="checkbox" data-act="kw" data-i="${i}" ${(this.resp.kw || []).includes(i) ? "checked" : ""} ${readOnly ? "disabled" : ""}> <span${langAttr(k)}>${fmt(k)}</span></label>`).join("")}</div>` : ""}
        ${q.explanation ? `<p class="expl">${fmt(q.explanation)}</p>` : ""}
        <p><b>Your marks</b> ${suggest !== null ? `<span class="muted small">(suggested: ${suggest})</span>` : ""}</p>
        <div class="marks">${steps.map((v) => `<button class="mk ${this.resp.self === v ? "sel" : ""}" data-act="self" data-v="${v}" ${readOnly ? "disabled" : ""}>${v}</button>`).join("")}<span class="muted">/ ${max}</span></div>
        <p class="muted small">Tip: a parent or teacher can do this check too.</p></div>`;
    }
    render() {
      this.el.innerHTML = this.header() + this.body() + this.feedback();
    }
    handle(e) {
      const t = e.target.closest("[data-act]"); if (!t || (t.disabled && t.dataset.act !== "kw")) return;
      const act = t.dataset.act;
      if (act === "trlang") { if (e.type === "change") { try { localStorage.setItem(TR_KEY, t.value); } catch (err) { /* ignore */ } this.render(); } return; }
      if (act === "opt" && e.type === "click") { this.resp = Number(t.dataset.i); this.changed(true); }
      else if (act === "tf" && e.type === "click") { this.resp = t.dataset.v === "true"; this.changed(true); }
      else if (act.startsWith("sub-opt-") && e.type === "click") { this.resp[Number(act.slice(8))] = Number(t.dataset.i); this.changed(true); }
      else if (act.startsWith("sub-tf-") && e.type === "click") { this.resp[Number(act.slice(7))] = t.dataset.v === "true"; this.changed(true); }
      else if (act === "text" && e.type === "input") { this.resp = t.value; this.changed(false); }
      else if (act === "sub-text" && e.type === "input") { this.resp[Number(t.dataset.j)] = t.value; this.changed(false); }
      else if (act === "match" && e.type === "change") { this.resp[Number(t.dataset.i)] = t.value === "" ? undefined : Number(t.value); this.changed(false); }
      else if (act === "written" && e.type === "input") { this.resp.text = t.value; this.changed(false); }
      else if (act === "kw" && e.type === "change") {
        const i = Number(t.dataset.i); const kw = new Set(this.resp.kw || []); t.checked ? kw.add(i) : kw.delete(i); this.resp.kw = [...kw];
        this.render();
      } else if (act === "self" && e.type === "click") {
        this.resp.self = Number(t.dataset.v); this.render(); this.onGraded(this.result(), this.resp);
      }
    }
    changed(rerender) { this.onChange(this.resp); if (rerender) this.render(); }
    /** Practice: reveal feedback; returns grade (null if written needs self check). */
    check() { this.checked = true; this.render(); const g = this.result(); return g.needsSelf ? null : g; }
  }
  window.QView = QView;
})();
