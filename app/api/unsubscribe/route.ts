import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { verifyUnsubscribeToken } from "@/lib/emailTokens";
import { ensureUserRow } from "@/lib/users";

export const runtime = "nodejs";

// /api/unsubscribe?e=<email>&t=<token>
// GET: link in the email footer. POST: one-click unsubscribe from the mail app
// (List-Unsubscribe-Post). Both turn follow-up reminder emails off.

async function optOut(req: Request) {
  const url = new URL(req.url);
  const email = String(url.searchParams.get("e") || "").toLowerCase().trim();
  const token = String(url.searchParams.get("t") || "");
  if (!verifyUnsubscribeToken(email, token)) return false;
  // Without a user row the update would change nothing and reminders would carry on.
  if (!(await ensureUserRow(email))) return false;
  const { error } = await supabaseServer.from("app_users").update({ email_reminders: false }).eq("email", email);
  if (error) {
    console.error("UNSUBSCRIBE ERROR:", error.message);
    return false;
  }
  return true;
}

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | GhostAI</title></head>
<body style="margin:0;background:#020617;color:#e2e8f0;font-family:Arial,Helvetica,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center">
<div style="max-width:440px;padding:32px;text-align:center"><h1 style="font-size:24px;margin:0 0 12px">${title}</h1><p style="color:#94a3b8;line-height:1.5;margin:0 0 24px">${body}</p>
<a href="https://www.ghostaicorp.com/applications" style="color:#38bdf8">Go to my tracker</a></div></body></html>`;
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function GET(req: Request) {
  const ok = await optOut(req);
  return ok
    ? page("Reminders turned off", "You won't get follow-up reminder emails from GhostAI any more. Your tracker still works as normal.")
    : page("Link not valid", "This unsubscribe link is invalid or expired. Reply to any GhostAI email and we'll turn reminders off for you.", 400);
}

export async function POST(req: Request) {
  const ok = await optOut(req);
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}
