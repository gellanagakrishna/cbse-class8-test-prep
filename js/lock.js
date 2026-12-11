/* Sign-in screen (user ID + password).
 * Shown before the app loads. Passwords are never stored: each user has only a
 * salted, repeatedly hashed SHA-256 value in USERS below. Each signed-in user
 * gets their own progress on the device.
 * Manage users with:  node tools/users.js add <id> <password> | remove <id> | list
 *
 * NOTE: this is a simple deterrent for a static site. It keeps casual
 * visitors out; it is not strong security (the code is public).
 */
(function () {
  "use strict";
  // --- managed by tools/users.js ---
  var USERS = [
    {"id":"hiya","salt":"04bb6a1a5324637d3527bc29","hash":"331e87c5e87f688212c08263a7a4f8c859705f32832bcabcab24acf3ce696c6e"},
    {"id":"gella","salt":"f5fdece55aacc8c64aec6c98","hash":"4075ccb41a556aca2a0515113b72ff5401255a8425ed73a278669e16d45a2aea"}
  ];
  // ----------------------------------
  var APP_VERSION = "12"; // bump on every release so browsers fetch fresh files
  var ROUNDS = 20000;
  var KEY = "cbse8-session";
  var APP_SCRIPTS = ["BUNDLE", "js/util.js", "js/generators.js", "js/engine.js", "js/question-view.js", "js/app.js"];

  // Compact SHA-256 (pure JS, so it also works on file:// and old phones).
  function sha256(bytes) {
    var K = [], H = [], i, j;
    function frac(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
    for (var n = 2, c = 0; c < 64; n++) {
      var p = true; for (j = 2; j * j <= n; j++) if (n % j === 0) { p = false; break; }
      if (p) { if (c < 8) H[c] = frac(Math.sqrt(n)); K[c++] = frac(Math.cbrt(n)); }
    }
    var l = bytes.length, m = bytes.slice();
    m.push(0x80); while (m.length % 64 !== 56) m.push(0);
    var bits = l * 8; for (i = 7; i >= 0; i--) m.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
    var w = new Array(64);
    for (i = 0; i < m.length; i += 64) {
      for (j = 0; j < 16; j++) w[j] = (m[i + 4 * j] << 24) | (m[i + 4 * j + 1] << 16) | (m[i + 4 * j + 2] << 8) | m[i + 4 * j + 3];
      for (j = 16; j < 64; j++) {
        var a = w[j - 15], b = w[j - 2];
        var s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        var s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      var A = H[0], B = H[1], C = H[2], D = H[3], E = H[4], F = H[5], G = H[6], Hh = H[7];
      for (j = 0; j < 64; j++) {
        var S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7));
        var t1 = (Hh + S1 + ((E & F) ^ (~E & G)) + K[j] + w[j]) | 0;
        var S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
        var t2 = (S0 + ((A & B) ^ (A & C) ^ (B & C))) | 0;
        Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      H[0] = (H[0] + A) | 0; H[1] = (H[1] + B) | 0; H[2] = (H[2] + C) | 0; H[3] = (H[3] + D) | 0;
      H[4] = (H[4] + E) | 0; H[5] = (H[5] + F) | 0; H[6] = (H[6] + G) | 0; H[7] = (H[7] + Hh) | 0;
    }
    var out = [];
    for (i = 0; i < 8; i++) for (j = 3; j >= 0; j--) out.push((H[i] >>> (j * 8)) & 255);
    return out;
  }
  function utf8(s) { return Array.prototype.slice.call(unescape(encodeURIComponent(s))).map(function (ch) { return ch.charCodeAt(0); }); }
  function hex(b) { return b.map(function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function hashPass(pass, salt) {
    var h = sha256(utf8(salt + ":" + pass));
    for (var r = 1; r < ROUNDS; r++) h = sha256(h);
    return hex(h);
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { hashPass: hashPass }; return; }
  function norm(id) { return String(id || "").trim().toLowerCase(); }
  function findUser(id) { id = norm(id); for (var i = 0; i < USERS.length; i++) if (USERS[i].id === id) return USERS[i]; return null; }

  function loadApp() {
    var i = 0;
    // Which class this user is preparing for (set from the Parent view). Default: Class 8.
    window.CBSE_CLASS = get("cbse-class:" + (window.CBSE_USER || "")) === "3" ? "3" : "8";
    window.setClass = function (c) { set("cbse-class:" + (window.CBSE_USER || ""), String(c)); location.reload(); };
    (function next() {
      if (i >= APP_SCRIPTS.length) return;
      var s = document.createElement("script");
      var src = APP_SCRIPTS[i++]; if (src === "BUNDLE") src = window.CBSE_CLASS === "3" ? "data/bundle-c3.js" : "data/bundle.js";
      s.src = src + "?v=" + APP_VERSION; s.onload = next;
      s.onerror = function () { document.getElementById("main").innerHTML = '<div class="card"><p>Could not load the app. Check your connection and reload.</p></div>'; };
      document.body.appendChild(s);
    })();
  }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  window.lockApp = function () { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };

  if (!USERS.length) { loadApp(); return; }
  var saved = null; try { saved = JSON.parse(get(KEY) || "null"); } catch (e) {}
  var su = saved && findUser(saved.id);
  if (su && saved.h === su.hash) { window.CBSE_USER = su.id; loadApp(); return; }

  document.documentElement.classList.add("locked");
  try { document.documentElement.dataset.theme = (JSON.parse(get("cbse8-prep-v1") || "{}").settings || {}).theme || ""; } catch (e) {}
  var box = document.createElement("div");
  box.className = "lock-screen";
  box.innerHTML = '<form class="lock-box" autocomplete="off">' +
    '<div class="lock-icon">🔒</div><h1>Test Prep</h1><p class="muted">Sign in to continue.</p>' +
    '<input type="text" id="lock-id" placeholder="User ID" aria-label="User ID" autocapitalize="none" autocorrect="off" spellcheck="false">' +
    '<input type="password" id="lock-pass" placeholder="Password" aria-label="Password">' +
    '<label class="lock-remember"><input type="checkbox" id="lock-remember" checked> Remember on this device</label>' +
    '<button class="btn" type="submit">Sign in</button><p class="lock-err" id="lock-err" role="alert"></p></form>';
  document.body.appendChild(box);
  var fails = 0, idIn = box.querySelector("#lock-id"), input = box.querySelector("#lock-pass"), err = box.querySelector("#lock-err");
  setTimeout(function () { idIn.focus(); }, 50);
  box.querySelector("form").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = box.querySelector("button"); btn.disabled = true; err.textContent = "Checking…";
    setTimeout(function () {
      var u = findUser(idIn.value);
      var ok = u ? hashPass(input.value, u.salt) === u.hash : (hashPass(input.value, "x"), false);
      if (ok) {
        window.CBSE_USER = u.id;
        if (box.querySelector("#lock-remember").checked) set(KEY, JSON.stringify({ id: u.id, h: u.hash }));
        box.remove(); document.documentElement.classList.remove("locked"); loadApp();
      } else {
        fails++; input.value = "";
        var wait = fails >= 3 ? Math.min(30, 5 * (fails - 2)) : 0;
        err.textContent = wait ? "Wrong user ID or password. Try again in " + wait + " s." : "Wrong user ID or password.";
        setTimeout(function () { btn.disabled = false; if (wait) err.textContent = "Wrong user ID or password."; input.focus(); }, wait * 1000);
      }
    }, 30);
  });
})();
