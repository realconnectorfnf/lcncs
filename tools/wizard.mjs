// Guided setup for the license site: asks a few questions, makes your signing key and .env, checks the database, runs the tests, and can start the site.
// Run it with SETUP-LICENSE-SITE.bat (Windows) or ./SETUP-LICENSE-SITE.sh (Mac/Linux). Nothing you type here is sent anywhere.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { spawnSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = path.join(root, ".env");

// A tiny line reader that also works when the answers are piped in (used by the tests).
const queue = [], waiters = []; let closed = false;
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (l) => (waiters.length ? waiters.shift()(l) : queue.push(l)));
rl.on("close", () => { closed = true; while (waiters.length) waiters.shift()(""); });
const ask = (q, def = "") => new Promise((res) => {
  process.stdout.write(`${q}${def ? ` [${def}]` : ""}: `);
  const done = (l) => { const t = String(l).trim(); if (closed || !process.stdin.isTTY) process.stdout.write(t + "\n"); res(t || def); };
  queue.length ? done(queue.shift()) : waiters.push(done);
});
const yes = async (q, def) => /^y/i.test(await ask(`${q} (y/n)`, def ? "y" : "n"));
const say = (s = "") => console.log(s);

function setEnv(key, value) {
  let t = fs.existsSync(envFile) ? fs.readFileSync(envFile, "utf8") : "";
  const re = new RegExp(`^#?\\s*${key}=.*$`, "m");
  const line = `${key}=${value}`;
  t = re.test(t) ? t.replace(re, () => line) : (t && !t.endsWith("\n") ? t + "\n" : t) + line + "\n";
  fs.writeFileSync(envFile, t, { mode: 0o600 });
}

async function checkDatabase(url) {
  let pg;
  try { pg = (await import("pg")).default; } catch { return "the 'pg' package is not installed yet (run npm install in license-server)"; }
  const pool = new pg.Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 8000 });
  try { await pool.query("select 1"); return null; }
  catch (e) { return String(e?.message ?? e).replace(/postgres(ql)?:\/\/[^\s]+/gi, "(your connection string)"); }
  finally { await pool.end().catch(() => undefined); }
}

say("\n=== NovaVault license site setup ===\n");
if (Number(process.versions.node.split(".")[0]) < 20) { say("Node.js 20 or newer is needed (https://nodejs.org, pick LTS). You have " + process.versions.node + "."); process.exit(1); }

say("Where will the license site run?");
say("  1) Vercel + a Neon database (recommended, free, always online)");
say("  2) My own PC or a server (a plain Node program)");
const where = (await ask("Type 1 or 2", "1")) === "2" ? "own" : "vercel";

let url = "";
for (;;) {
  const def = where === "own" ? "http://localhost:8787" : "";
  url = (await ask(where === "own" ? "Address of the site (Enter = this PC only)" : "Address the site will have on Vercel, like https://my-licenses.vercel.app (Enter to skip for now)", def)).replace(/\/+$/, "");
  if (!url || /^https?:\/\/[^\s/]+/i.test(url)) break;
  say("  That does not look like an address. It must start with https:// (or http://).");
}

// 1) key, .env, website config (the same thing setup.bat does)
say("\nMaking your signing key and settings...");
const r = spawnSync(process.execPath, [path.join(root, "tools", "setup.mjs"), ...(url ? ["--url", url] : [])], { stdio: "inherit", cwd: root });
if (r.status !== 0) { say("Setup stopped with an error (see above)."); process.exit(1); }

// 2) database
say("\nDatabase: licenses are saved in a Neon (Postgres) database, or in a simple file if you leave this empty.");
say("Neon: create a project at https://neon.tech, then copy the POOLED connection string (the host contains -pooler).");
let db = "";
for (;;) {
  db = await ask("Paste the connection string (Enter = use a file for now)");
  if (!db) break;
  if (!/^postgres(ql)?:\/\//i.test(db)) { say("  That should start with postgresql://  Try again, or press Enter to skip."); continue; }
  process.stdout.write("  Checking the database... ");
  const bad = await checkDatabase(db);
  if (!bad) { say("works."); break; }
  say("could not connect.\n  " + bad);
  if (await yes("  Use it anyway?", false)) break;
}
if (db) { setEnv("DATABASE_URL", db); say("Saved it in license-server/.env (only on this computer; never share that file)."); }
else say("No database set: the site will use the file data/licenses.json. You can add DATABASE_URL to .env later.");

// 3) tests
if (await yes("\nRun the quick self-test (about 10 seconds)?", true)) {
  const t = spawnSync(process.execPath, ["--test", path.join(root, "test", "license.test.mjs")], { stdio: "inherit", cwd: root, env: { ...process.env, TEST_DATABASE_URL: "" } });
  say(t.status === 0 ? "Self-test passed." : "Self-test reported a problem (see above). The site may still work, but tell me what it printed.");
}

say("\n=== Done ===");
if (where === "vercel") {
  say("Next, on Vercel (details: license-server/README.md, part 2A):");
  say("  1. vercel.com > Add New > Project > this folder, Root Directory = license-server, framework preset = Other.");
  say("  2. Settings > Environment Variables: add ADMIN_TOKEN, LICENSE_PRIVATE_KEY and DATABASE_URL. The first two were printed above (they are SECRET).");
  say("  3. Deploy, open the site, sign in with ADMIN_TOKEN, make a license. /health should say {\"ok\":true}.");
  say("  4. If the real address differs from " + (url || "the one you gave") + ", run this setup again with the right one.");
} else {
  say("Your admin password is in license-server/.env (ADMIN_TOKEN). Make licenses at " + (url || "http://localhost:8787") + "/ or with make-license.bat.");
}
if (where === "own" && await yes("\nStart the license site now?", true)) {
  say("Starting. Press Ctrl+C to stop it.\n");
  const child = spawn(process.execPath, [path.join(root, "src", "local-server.mjs")], { stdio: "inherit", cwd: root });
  child.on("exit", (c) => process.exit(c ?? 0));
} else { rl.close(); }
