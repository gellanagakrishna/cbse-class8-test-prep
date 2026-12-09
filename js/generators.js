/*
 * Question generators — produce fresh numeric questions for Maths (and any
 * subject you add). Used in two places:
 *   1. tools/build-data.js runs each generator with a fixed seed to add
 *      variants to the seeded bank (so the bundle is deterministic).
 *   2. The app calls them at runtime ("More like this") with a random seed.
 * A generator is (rng) => question in the compact authoring format (see README).
 * To add one: push a function into GENERATORS["<chapter-id>"].
 */
(function (root) {
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const R = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  function mcqFrom(rng, correct, wrongs) {
    const opts = [String(correct)];
    for (const w of wrongs) if (!opts.includes(String(w)) && opts.length < 4) opts.push(String(w));
    let k = 1;
    while (opts.length < 4) { const v = String(Number(correct) + k * 7); if (!opts.includes(v)) opts.push(v); k++; }
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return { o: opts, a: opts.indexOf(String(correct)) };
  }
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  const GENERATORS = {
    "m1-01": [
      (r) => { const n = R(r, 13, 39); return { t: "num", tp: "Square roots", d: "m", m: 2, q: `Find $\\sqrt{${n * n}}$.`, a: n, x: `$${n} \\times ${n} = ${n * n}$, so $\\sqrt{${n * n}} = ${n}$.` }; },
      (r) => { const n = R(r, 4, 15); const c = n ** 3; const m = mcqFrom(r, n, [n + 1, n - 1, n + 2]); return { t: "mcq", tp: "Cube roots", d: "e", q: `$\\sqrt[3]{${c}} =$`, ...m, x: `$${n}^3 = ${c}$.` }; },
      (r) => { const n = R(r, 11, 60); return { t: "fib", tp: "Perfect squares", d: "e", q: `$${n}^2 =$ ____`, a: String(n * n), x: `$${n} \\times ${n} = ${n * n}$.` }; },
      (r) => { const n = R(r, 10, 40); return { t: "vsa", tp: "Patterns in squares", d: "m", q: `How many non-square numbers lie between $${n}^2$ and $${n + 1}^2$?`, a: `${2 * n} (there are 2n of them; n = ${n}).`, k: ["2n", String(2 * n)] }; }
    ],
    "m1-02": [
      (r) => { const a = R(r, 2, 7), m = R(r, 2, 9), n = R(r, 2, 9); return { t: "fib", tp: "Laws of exponents", d: "e", q: `$${a}^{${m}} \\times ${a}^{${n}} = ${a}^{\\,?}$ — write the power.`, a: String(m + n), x: `Add the powers: ${m} + ${n} = ${m + n}.` }; },
      (r) => { const a = R(r, 2, 6), n = R(r, 1, 3); const v = `1/${a ** n}`; const m = mcqFrom(r, v, [`-${a ** n}`, `${a * n}`, `-${a * n}`]); return { t: "mcq", tp: "Negative exponents", d: "e", q: `$${a}^{-${n}} =$`, ...m, x: `$a^{-n} = 1/a^n = ${v}$.` }; },
      (r) => { const mant = (R(r, 101, 999) / 100).toFixed(2), e = R(r, 4, 9); const num = Math.round(Number(mant) * 10 ** e); return { t: "vsa", tp: "Scientific notation", d: "m", q: `Write ${num.toLocaleString("en-IN")} in scientific notation.`, a: `$${mant} \\times 10^{${e}}$`, k: [mant, `10^${e}`] }; },
      (r) => { const n = R(r, 5, 12); return { t: "num", tp: "Large numbers", d: "m", m: 2, q: `Evaluate $2^{${n}}$.`, a: 2 ** n, x: `Keep doubling: $2^{${n}} = ${2 ** n}$.` }; }
    ],
    "m1-03": [
      (r) => { const n = R(r, 5, 63); return { t: "num", tp: "Base systems", d: "m", m: 2, q: `Convert $${n.toString(2)}_2$ to base 10.`, a: n, x: `Add the place values (powers of 2) of the 1s: ${n}.` }; },
      (r) => { const n = R(r, 5, 40); return { t: "fib", tp: "Base systems", d: "m", q: `${n} in binary is ____.`, a: n.toString(2), x: `Divide by 2 repeatedly and read remainders upward: ${n.toString(2)}.` }; },
      (r) => { const n = R(r, 1900, 2030); const rom = toRoman(n); const m = mcqFrom(r, n, [n + 10, n - 9, n + 100]); return { t: "mcq", tp: "Number systems of ancient civilisations", d: "m", q: `The Roman numeral ${rom} stands for`, ...m, x: `${rom} = ${n}.` }; }
    ],
    "m1-04": [
      (r) => { const a = R(r, 60, 110), b = R(r, 60, 110), c = R(r, 60, 110); const d = 360 - a - b - c; if (d <= 0) return null; return { t: "num", tp: "Angle sum property", d: "e", m: 1, q: `Three angles of a quadrilateral are $${a}^\\circ, ${b}^\\circ, ${c}^\\circ$. Find the fourth (in degrees).`, a: d, x: `$360 - (${a}+${b}+${c}) = ${d}^\\circ$.` }; },
      (r) => { const a = R(r, 40, 140); return { t: "fib", tp: "Properties of parallelogram", d: "e", q: `One angle of a parallelogram is $${a}^\\circ$. Its adjacent angle is ____ degrees.`, a: String(180 - a), x: `Adjacent angles are supplementary: $180 - ${a} = ${180 - a}$.` }; },
      (r) => { const [p, q, h] = pick(r, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]]); return { t: "num", tp: "Diagonals", d: "m", m: 2, q: `The diagonals of a rhombus are ${2 * p} cm and ${2 * q} cm. Find its side (cm).`, a: h, x: `Half-diagonals ${p} and ${q}; side $= \\sqrt{${p}^2+${q}^2} = ${h}$ cm.` }; }
    ],
    "m1-05": [
      (r) => { const base = R(r, 100, 999) * 10; let d = R(r, 0, 9); const s = String(base).split("").reduce((x, y) => x + +y, 0); const need = (9 - (s % 9)) % 9; return { t: "num", tp: "Divisibility rules", d: "m", m: 2, q: `Find the digit $d$ so that ${String(base).slice(0, -1)}d is divisible by 9.`, a: need, x: `Digit sum without d is ${s}; add ${need} to reach a multiple of 9.` }; },
      (r) => { const n = R(r, 1000, 99999); const dr = 1 + ((n - 1) % 9); return { t: "fib", tp: "Digit sums", d: "e", q: `The digital root of ${n} is ____.`, a: String(dr), x: `Keep adding the digits until one digit remains: ${dr}.` }; },
      (r) => { const n = R(r, 100, 999) * 4 + pick(r, [0, 0, 2]); const yes = n % 4 === 0; return { t: "tf", tp: "Divisibility rules", d: "e", q: `${n} is divisible by 4.`, a: yes, x: `Last two digits ${String(n).slice(-2)} ${yes ? "are" : "are not"} divisible by 4.` }; }
    ],
    "m1-06": [
      (r) => { const n = R(r, 1, 9), b = pick(r, [10, 20, 30, 50, 100]); const v = (b + n) ** 2; return { t: "num", tp: "Using identities for mental maths", d: "m", m: 2, q: `Use $(a+b)^2$ to find $${b + n}^2$.`, a: v, x: `$(${b}+${n})^2 = ${b * b} + ${2 * b * n} + ${n * n} = ${v}$.` }; },
      (r) => { const b = pick(r, [50, 100, 200]), n = R(r, 1, 9); const v = b * b - n * n; return { t: "num", tp: "Algebraic identities", d: "m", m: 2, q: `Use $(a+b)(a-b)$ to find $${b + n} \\times ${b - n}$.`, a: v, x: `$${b}^2 - ${n}^2 = ${b * b} - ${n * n} = ${v}$.` }; },
      (r) => { const a = R(r, 1, 9), b = R(r, 1, 9); return { t: "vsa", tp: "Multiplying expressions", d: "e", q: `Expand $(x + ${a})(x + ${b})$.`, a: `$x^2 + ${a + b}x + ${a * b}$`, k: [`${a + b}x`, String(a * b)] }; }
    ],
    "m1-07": [
      (r) => { const g = R(r, 2, 12), a = R(r, 1, 9), b = R(r, 1, 9); if (gcd(a, b) !== 1 || a === b) return null; const m = mcqFrom(r, `${a} : ${b}`, [`${b} : ${a}`, `${a * 2} : ${b}`, `${a} : ${b * 2}`]); return { t: "mcq", tp: "Ratios", d: "e", q: `Simplify ${a * g} : ${b * g}.`, ...m, x: `Divide both by HCF ${g}.` }; },
      (r) => { const n = R(r, 3, 9), cost = R(r, 5, 40) * n, k = R(r, 2, 15); return { t: "num", tp: "Unitary method", d: "e", m: 2, q: `${n} notebooks cost ₹${cost}. What do ${k} notebooks cost (₹)?`, a: (cost / n) * k, x: `One costs ₹${cost / n}; ${k} cost ₹${(cost / n) * k}.` }; },
      (r) => { const a = R(r, 1, 7), b = R(r, 1, 7), t = (a + b) * R(r, 10, 60); return { t: "num", tp: "Ratios", d: "m", m: 2, q: `₹${t} is shared in the ratio ${a} : ${b}. Find the larger share (₹).`, a: (Math.max(a, b) * t) / (a + b), x: `Total parts ${a + b}; larger share = ${Math.max(a, b)}/${a + b} × ${t}.` }; }
    ],
    "m2-01": [
      (r) => { const p = pick(r, [5, 10, 12, 15, 20, 25, 30, 40]), n = R(r, 2, 40) * 20; return { t: "num", tp: "Converting fractions and percentages", d: "e", m: 1, q: `Find ${p}% of ${n}.`, a: (p * n) / 100, x: `${p}/100 × ${n} = ${(p * n) / 100}.` }; },
      (r) => { const P = R(r, 2, 20) * 1000, Rt = pick(r, [4, 5, 6, 8, 10, 12]), T = R(r, 1, 5); return { t: "num", tp: "Simple interest", d: "m", m: 2, q: `Find the simple interest on ₹${P} at ${Rt}% p.a. for ${T} years.`, a: (P * Rt * T) / 100, x: `SI = P×R×T/100 = ${P}×${Rt}×${T}/100 = ₹${(P * Rt * T) / 100}.` }; },
      (r) => { const cp = R(r, 5, 50) * 100, p = pick(r, [5, 10, 15, 20, 25]); const gain = r() < 0.5; const sp = gain ? cp * (1 + p / 100) : cp * (1 - p / 100); return { t: "num", tp: "Profit, loss and discount", d: "m", m: 2, q: `An article bought for ₹${cp} is sold at a ${gain ? "profit" : "loss"} of ${p}%. Find the selling price (₹).`, a: sp, x: `SP = ${cp} ${gain ? "+" : "−"} ${p}% of ${cp} = ₹${sp}.` }; }
    ],
    "m2-02": [
      (r) => { const [a, b, c] = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41]]); const k = R(r, 1, 3); return { t: "num", tp: "Statement of the theorem", d: "m", m: 2, q: `The legs of a right triangle are ${a * k} cm and ${b * k} cm. Find the hypotenuse (cm).`, a: c * k, x: `$\\sqrt{${(a * k) ** 2} + ${(b * k) ** 2}} = ${c * k}$.` }; },
      (r) => { const [a, b, c] = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [6, 8, 10]]); return { t: "num", tp: "Applications", d: "m", m: 2, q: `A ${c} m ladder reaches ${b} m up a wall. How far is its foot from the wall (m)?`, a: a, x: `$\\sqrt{${c * c} - ${b * b}} = ${a}$ m.` }; },
      (r) => { const t = pick(r, [[6, 7, 9, false], [9, 12, 15, true], [10, 24, 26, true], [4, 6, 8, false], [12, 16, 20, true], [5, 6, 7, false]]); return { t: "tf", tp: "Pythagorean triples", d: "e", q: `A triangle with sides ${t[0]}, ${t[1]}, ${t[2]} is right-angled.`, a: t[3], x: `${t[0]}² + ${t[1]}² = ${t[0] ** 2 + t[1] ** 2}; ${t[2]}² = ${t[2] ** 2}.` }; }
    ],
    "m2-03": [
      (r) => { const w = R(r, 4, 20), d = R(r, 6, 30); const divs = []; for (let k = 2; k <= 60; k++) if ((w * d) % k === 0 && k !== w) divs.push(k); const w2 = pick(r, divs); return { t: "num", tp: "Time and work", d: "m", m: 2, q: `${w} workers finish a job in ${d} days. How many days will ${w2} workers take?`, a: (w * d) / w2, x: `${w}×${d} = ${w * d} worker-days; ÷ ${w2} = ${(w * d) / w2}.` }; },
      (r) => { const s = pick(r, [40, 45, 50, 60, 72, 80]), t = pick(r, [2, 3, 4, 5, 6]); const s2 = pick(r, [30, 40, 60, 90, 120].filter((x) => (s * t) % x === 0 && x !== s)) || 2 * s; return { t: "num", tp: "Speed, time and distance", d: "m", m: 2, q: `At ${s} km/h a journey takes ${t} h. How long (h) at ${s2} km/h?`, a: (s * t) / s2, x: `Distance ${s * t} km ÷ ${s2} = ${(s * t) / s2} h.` }; }
    ],
    "m2-04": [
      (r) => { const n = R(r, 3, 10); const names = { 3: "triangular", 4: "square", 5: "pentagonal", 6: "hexagonal", 7: "heptagonal", 8: "octagonal", 9: "nonagonal", 10: "decagonal" }; const pr = r() < 0.5; const F = pr ? n + 2 : n + 1, V = pr ? 2 * n : n + 1, E = pr ? 3 * n : 2 * n; const ask = pick(r, ["faces", "vertices", "edges"]); const ans = { faces: F, vertices: V, edges: E }[ask]; return { t: "num", tp: "Faces, edges, vertices", d: "m", m: 1, q: `How many ${ask} does a ${names[n]} ${pr ? "prism" : "pyramid"} have?`, a: ans, x: `F = ${F}, V = ${V}, E = ${E}; check F + V − E = 2.` }; }
    ],
    "m2-05": [
      (r) => { const n = R(r, 4, 7); const arr = Array.from({ length: n }, () => R(r, 2, 30)); const s = arr.reduce((a, b) => a + b, 0); if (s % n) return null; return { t: "num", tp: "Mean, median, mode", d: "e", m: 1, q: `Find the mean of ${arr.join(", ")}.`, a: s / n, x: `Sum ${s} ÷ ${n} = ${s / n}.` }; },
      (r) => { const arr = Array.from({ length: 7 }, () => R(r, 1, 50)); const s = [...arr].sort((a, b) => a - b); return { t: "fib", tp: "Mean, median, mode", d: "m", q: `Median of ${arr.join(", ")} is ____.`, a: String(s[3]), x: `Ordered: ${s.join(", ")}; middle value ${s[3]}.` }; }
    ],
    "m2-06": [
      (r) => { const x = R(r, -9, 15), a = R(r, 2, 9), b = R(r, -20, 20); return { t: "num", tp: "Linear equations", d: "e", m: 1, q: `Solve: $${a}x ${b < 0 ? "-" : "+"} ${Math.abs(b)} = ${a * x + b}$`, a: x, x: `$${a}x = ${a * x}$, so $x = ${x}$.` }; },
      (r) => { const x = R(r, 2, 20), a = R(r, 2, 6), c = R(r, 1, 9); return { t: "num", tp: "Linear equations", d: "m", m: 2, q: `Solve: $${a}(x - ${c}) = ${a * (x - c)}$`, a: x, x: `$x - ${c} = ${x - c}$, so $x = ${x}$.` }; }
    ],
    "m2-07": [
      (r) => { const a = R(r, 4, 20), b = R(r, 4, 20), h = R(r, 2, 15) * 2; return { t: "num", tp: "Area of trapezium", d: "m", m: 2, q: `Find the area of a trapezium with parallel sides ${a} cm and ${b} cm and height ${h} cm (cm²).`, a: ((a + b) * h) / 2, x: `½ × (${a}+${b}) × ${h} = ${((a + b) * h) / 2}.` }; },
      (r) => { const rr = pick(r, [7, 14, 21, 28, 35]); return { t: "num", tp: "Area of circle", d: "m", m: 2, q: `Area of a circle of radius ${rr} cm, using π = 22/7 (cm²).`, a: (22 * rr * rr) / 7, x: `22/7 × ${rr}² = ${(22 * rr * rr) / 7}.` }; },
      (r) => { const d1 = R(r, 3, 20) * 2, d2 = R(r, 3, 20); return { t: "num", tp: "Area of rhombus", d: "e", m: 1, q: `Area of a rhombus with diagonals ${d1} cm and ${d2} cm (cm²).`, a: (d1 * d2) / 2, x: `½ × ${d1} × ${d2}.` }; }
    ]
  };

  function toRoman(n) {
    const map = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    let s = ""; for (const [v, sym] of map) while (n >= v) { s += sym; n -= v; } return s;
  }

  /** Generate `count` distinct questions for a chapter. */
  function generate(chapterId, count, seed) {
    const gens = GENERATORS[chapterId]; if (!gens) return [];
    const rng = mulberry32(seed >>> 0);
    const out = [], seen = new Set(); let tries = 0;
    while (out.length < count && tries < count * 30) {
      tries++;
      const g = gens[out.length % gens.length === 0 && tries < gens.length ? tries % gens.length : Math.floor(rng() * gens.length)];
      const q = g(rng); if (!q) continue;
      const key = q.q; if (seen.has(key)) continue;
      seen.add(key); q.gen = true; out.push(q);
    }
    return out;
  }

  const api = { GENERATORS, generate, mulberry32 };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.QGen = api;
})(typeof window !== "undefined" ? window : globalThis);
