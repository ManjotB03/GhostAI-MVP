import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { unsubscribeUrl } from "@/lib/emailTokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/cron/follow-ups  (run once a day by Vercel Cron, see vercel.json)
// Emails each user a short digest of applications that have sat in "Applied"
// for 7 or 14 days, so the follow-up check-in reaches them even if they don't
// open the tracker. Stateless: each run only looks at a 24-hour window per
// nudge, so a daily schedule sends each nudge once.

const DAY = 24 * 60 * 60 * 1000;
const NUDGE_DAYS = [7, 14];
const SITE = "https://www.ghostaicorp.com";

type Row = { email: string; role_title: string | null; company: string | null; applied_at: string };

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function label(r: Row) {
  const role = r.role_title || "Untitled role";
  return r.company ? `${role} at ${r.company}` : role;
}

async function sendDigest(to: string, rows: (Row & { days: number })[]) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.REMINDER_FROM_EMAIL || process.env.REPORT_FROM_EMAIL;
  if (!key || !from) return false;

  const unsub = unsubscribeUrl(to);
  const items = rows
    .map((r) => `<li style="margin:0 0 6px"><strong>${esc(label(r))}</strong>: applied ${r.days} days ago</li>`)
    .join("");
  const subject =
    rows.length === 1
      ? `Heard back from ${rows[0].company || "that application"} yet?`
      : `Heard back on ${rows.length} applications yet?`;

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#0f172a;line-height:1.5">
    <h2 style="margin:0 0 12px">Time for a quick follow-up check</h2>
    <ul style="padding-left:18px;margin:0 0 16px">${items}</ul>
    <p style="margin:0 0 16px">If you've heard back, update the status so your tracker stays accurate.
    If not, a short, polite follow-up to the recruiter or hiring manager is normal at this point.</p>
    <p style="margin:0 0 24px"><a href="${SITE}/applications" style="display:inline-block;background:#0ea5e9;color:#020617;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">Update my tracker</a></p>
    <p style="color:#64748b;font-size:12px">You're getting this because you track job applications on GhostAI.
    <a href="${unsub}" style="color:#64748b">Turn off these reminders</a>.</p>
  </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        headers: {
          "List-Unsubscribe": `<${unsub}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  // Vercel Cron sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const due: (Row & { days: number })[] = [];

  for (const days of NUDGE_DAYS) {
    const { data, error } = await supabaseServer
      .from("job_applications")
      .select("email, role_title, company, applied_at")
      .eq("status", "applied")
      .gte("applied_at", new Date(now - (days + 1) * DAY).toISOString())
      .lt("applied_at", new Date(now - days * DAY).toISOString())
      .limit(2000);
    if (error) {
      console.error("FOLLOW-UP CRON QUERY ERROR:", error.message);
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }
    for (const r of (data || []) as Row[]) due.push({ ...r, days });
  }

  const byEmail = new Map<string, (Row & { days: number })[]>();
  for (const r of due) {
    const e = String(r.email || "").toLowerCase();
    if (!e) continue;
    byEmail.set(e, [...(byEmail.get(e) || []), r]);
  }

  // Skip anyone who turned reminders off. If the column doesn't exist yet,
  // nobody can have opted out, so everyone is included.
  const optedOut = new Set<string>();
  if (byEmail.size) {
    const { data: users, error } = await supabaseServer
      .from("app_users")
      .select("email, email_reminders")
      .in("email", Array.from(byEmail.keys()));
    if (!error) {
      for (const u of users || []) {
        if ((u as any).email_reminders === false) optedOut.add(String((u as any).email).toLowerCase());
      }
    }
  }

  let sent = 0;
  let failed = 0;
  for (const [email, rows] of Array.from(byEmail.entries())) {
    if (optedOut.has(email)) continue;
    const ok = await sendDigest(email, rows.slice(0, 10));
    if (ok) sent++;
    else failed++;
  }

  return NextResponse.json({ due: due.length, users: byEmail.size, optedOut: optedOut.size, sent, failed });
}
