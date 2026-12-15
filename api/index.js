// Vercel entry point. vercel.json rewrites every address to /api?r=<original path>, and this function hands it to the
// same service the plain Node server uses (src/service.mjs). It uses Vercel's classic (req, res) signature, which works on
// every Vercel Node runtime, and it never lets an error escape: a problem is answered with readable JSON and logged.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHandler } from "../src/service.mjs";
import { configFromEnv } from "../src/config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let handler = null, boot = null;

async function get() {
  if (handler) return handler;
  boot ??= configFromEnv(process.env, root).then((cfg) => createHandler(cfg));
  try { handler = await boot; return handler; } catch (e) { boot = null; throw e; }   // a failed start is retried on the next request
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > 16_384) { reject(Object.assign(new Error("too big"), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function send(res, status, headers, body) {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers ?? {})) res.setHeader(k, v);
  res.end(body);
}
const fail = (res, status, message) => send(res, status, { "content-type": "application/json", "cache-control": "no-store" }, JSON.stringify({ ok: false, error: message }));

export default async function run(req, res) {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const r = url.searchParams.get("r");                // vercel.json passes the original path as ?r=
    let route = "/" + (r ?? url.pathname).replace(/^\/+/, "").replace(/^api\/?/, "");
    route = route === "/" ? "/" : route.replace(/\/+$/, "");
    const method = (req.method ?? "GET").toUpperCase();
    const body = method === "GET" || method === "HEAD" ? Buffer.alloc(0) : await readBody(req);
    let h;
    try { h = await get(); } catch (e) { console.error("license service failed to start:", e); return fail(res, 500, "License service is not configured: " + e.message); }
    const header = (n) => { const v = req.headers[n.toLowerCase()]; return Array.isArray(v) ? v[0] : v; };
    const ip = String(header("x-forwarded-for") ?? "").split(",")[0].trim() || "?";
    const out = await h({ method: method === "HEAD" ? "GET" : method, path: route, headers: header, body, ip });
    send(res, out.status, out.headers, method === "HEAD" ? undefined : out.body);
  } catch (e) {
    console.error("license service error:", e);
    fail(res, e.status ?? 500, String(e.message ?? e));
  }
}
