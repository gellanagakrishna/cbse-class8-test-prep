#!/usr/bin/env node
/* Manage sign-in users for the app (stored as salted hashes in js/lock.js).
 *
 *   node tools/users.js add <id> [password]   add or change a user (asks for the password if left out)
 *   node tools/users.js remove <id>           remove a user
 *   node tools/users.js list                  list user IDs
 *
 * With no users at all, the app opens without a sign-in screen.
 * Then commit and push js/lock.js (and bump VERSION in sw.js).
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { hashPass } = require("../js/lock.js");

const FILE = path.join(__dirname, "..", "js", "lock.js");
const RE = /var USERS = (\[[\s\S]*?\]);/;

function read() { const src = fs.readFileSync(FILE, "utf8"); return { src, users: JSON.parse(src.match(RE)[1]) }; }
function write(src, users) {
  const json = users.length ? "[\n" + users.map((u) => "    " + JSON.stringify(u)).join(",\n") + "\n  ]" : "[]";
  fs.writeFileSync(FILE, src.replace(RE, () => "var USERS = " + json + ";"));
}
function askHidden(q) {
  return new Promise((resolve) => {
    const rl = require("readline").createInterface({ input: process.stdin, output: process.stdout });
    rl._writeToOutput = (s) => { if (s.startsWith(q)) process.stdout.write(s); };
    rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); resolve(a); });
  });
}

(async () => {
  const [cmd, rawId, pass] = process.argv.slice(2);
  const id = String(rawId || "").trim().toLowerCase();
  const { src, users } = read();
  if (cmd === "list") { console.log(users.length ? users.map((u) => u.id).join("\n") : "(no users: app opens without sign-in)"); return; }
  if (cmd === "remove" && id) { write(src, users.filter((u) => u.id !== id)); console.log("Removed " + id); return; }
  if (cmd === "add" && /^[a-z0-9._-]{2,32}$/.test(id)) {
    let p = pass;
    if (p === undefined) { p = await askHidden("Password for " + id + ": "); if (p !== await askHidden("Repeat password: ")) { console.error("Passwords do not match."); process.exit(1); } }
    if (!p || p.length < 6) { console.error("Use a password of at least 6 characters."); process.exit(1); }
    const salt = crypto.randomBytes(12).toString("hex");
    const user = { id, salt, hash: hashPass(p, salt) };
    write(src, users.filter((u) => u.id !== id).concat(user));
    console.log((users.some((u) => u.id === id) ? "Updated " : "Added ") + id);
    return;
  }
  console.error("Usage: node tools/users.js add <id> [password] | remove <id> | list\nUser IDs: 2-32 letters, digits, . _ -");
  process.exit(1);
})();
