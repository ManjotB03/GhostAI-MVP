// Lets the tests run the real route files without Next.js, a database or email.
// - "@/..." and extensionless imports resolve to the .ts files.
// - getServerSession returns whoever the test says is signed in.
// - Every network call goes to a small in-memory stand-in. Anything unexpected fails,
//   so a test can never reach the live database, Stripe or Resend.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsFile = (p) => [p, `${p}.ts`, `${p}.tsx`].find((f) => /\.\w+$/.test(f) && existsSync(f));
const SESSION_STUB = "data:text/javascript,export const getServerSession = async () => globalThis.__session; export default () => () => {};";
const PROVIDER_STUB = "data:text/javascript,export default () => ({});";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "next-auth") return { url: SESSION_STUB, shortCircuit: true };
    if (spec.startsWith("next-auth/providers/")) return { url: PROVIDER_STUB, shortCircuit: true };
    if (spec === "next/server") return next("next/server.js", ctx);
    let file;
    if (spec.startsWith("@/")) file = tsFile(path.join(ROOT, spec.slice(2)));
    else if (spec.startsWith(".") && ctx.parentURL?.startsWith("file:") && !ctx.parentURL.includes("node_modules"))
      file = tsFile(path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec));
    return file ? { url: pathToFileURL(file).href, shortCircuit: true } : next(spec, ctx);
  },
});

Object.assign(process.env, {
  SUPABASE_URL: "http://db.test",
  SUPABASE_SERVICE_ROLE_KEY: "test",
  RESEND_API_KEY: "test",
  REMINDER_FROM_EMAIL: "GhostAI <test@example.test>",
  STRIPE_SECRET_KEY: "sk_test_fake",
  STRIPE_WEBHOOK_SECRET: "whsec_fake",
  OWNER_EMAILS: "boss@example.test",
});

export const db = { leads: [], app_users: [], ghost_chats: [], job_applications: [], ai_usage: [] };
export const mails = [];
export const fail = { insert: false, email: false };
let n = 0;

export function reset() {
  for (const t of Object.keys(db)) db[t].length = 0;
  mails.length = 0;
  fail.insert = fail.email = false;
  globalThis.__session = null;
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

globalThis.fetch = async (input, init = {}) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.host === "api.resend.com") {
    if (fail.email) return json({}, 500);
    mails.push(await req.json());
    return json({ id: "mail" });
  }
  if (url.host !== "db.test") throw new Error(`Unexpected network call to ${url.host}`);

  const table = db[url.pathname.split("/").pop()];
  const match = (row) =>
    [...url.searchParams].every(([k, v]) => {
      if (["select", "limit", "order", "columns"].includes(k)) return true;
      if (v.startsWith("eq.")) return String(row[k]) === v.slice(3);
      if (v.startsWith("gte.")) return String(row[k]) >= v.slice(4);
      throw new Error(`Filter not supported in tests: ${k}=${v}`);
    });
  const single = (req.headers.get("accept") || "").includes("vnd.pgrst.object");
  const reply = (rows) => (single ? json(rows[0] ?? null, rows[0] ? 200 : 406) : json(rows));

  if (req.method === "GET") return reply(table.filter(match));
  if (req.method === "POST") {
    if (fail.insert) return json({ message: "database down" }, 500);
    const row = { id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, created_at: new Date().toISOString(), ...(await req.json()) };
    if (table.some((r) => r.id === row.id)) return json({ code: "23505", message: "duplicate key" }, 409);
    table.push(row);
    return reply([row]);
  }
  if (req.method === "PATCH") {
    const change = await req.json();
    const rows = table.filter(match);
    rows.forEach((r) => Object.assign(r, change));
    return reply(rows);
  }
  throw new Error(`Unexpected ${req.method}`);
};

export const post = (body, headers = {}) =>
  new Request("http://site.test/api", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
