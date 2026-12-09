/* Small helpers: escaping, math rendering, dates, DOM. */
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Lightweight fallback when KaTeX is not available (offline without vendor copy).
  function mathFallback(m) {
    let s = esc(m);
    const rep = [
      [/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '<span class="frac"><span>$1</span><span>$2</span></span>'],
      [/\\sqrt\[3\]\{([^{}]*)\}/g, "∛($1)"], [/\\sqrt\{([^{}]*)\}/g, "√($1)"], [/\\sqrt(\d+)/g, "√$1"],
      [/\^\{([^{}]*)\}/g, "<sup>$1</sup>"], [/\^(\S)/g, "<sup>$1</sup>"], [/_\{([^{}]*)\}/g, "<sub>$1</sub>"],
      [/\\times/g, "×"], [/\\div/g, "÷"], [/\\circ/g, "°"], [/\\pi/g, "π"], [/\\le(q)?/g, "≤"], [/\\ge(q)?/g, "≥"],
      [/\\Rightarrow/g, "⇒"], [/\\cdot/g, "·"], [/\\[;,!]/g, " "], [/\\_/g, "_"], [/\\text\{([^{}]*)\}/g, "$1"],
      [/\\left|\\right/g, ""], [/\\\{|\\\}/g, ""], [/[{}]/g, ""], [/\\/g, ""]
    ];
    for (const [a, b] of rep) s = s.replace(a, b);
    return `<span class="math-fb">${s}</span>`;
  }

  /** Format text that may contain $…$ inline maths. Returns safe HTML. */
  function fmt(text) {
    const parts = String(text ?? "").split(/\$([^$]+)\$/);
    return parts.map((p, i) => {
      if (i % 2 === 0) return esc(p).replace(/\n/g, "<br>");
      if (window.katex) { try { return window.katex.renderToString(p, { throwOnError: false }); } catch (e) { /* fall through */ } }
      return mathFallback(p);
    }).join("");
  }

  const pad = (n) => String(n).padStart(2, "0");
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmtDate = (d) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const fmtTime = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const isDeva = (s) => /[ऀ-ॿ]/.test(s || "");

  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.innerHTML = msg;
    document.body.appendChild(t); setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 400); }, 3200);
  }

  window.U = { esc, fmt, dayKey, parseDay, addDays, fmtDate, fmtTime, pct, shuffle, uid, isDeva, toast };
})();
