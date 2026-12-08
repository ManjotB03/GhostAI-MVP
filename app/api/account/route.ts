import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabaseServer";
import { stripe } from "@/lib/stripe";
import { isOwnerEmail } from "@/lib/limits";
import { TIER_COLUMNS } from "@/lib/tier";
import { describePlan } from "@/lib/plan";

export const runtime = "nodejs";

// GET /api/account
// The signed-in user's plan and today's AI usage, for the Account and Pricing pages.
export async function GET() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const match = likeEmail(email);
  const { data: row } = await supabaseServer
    .from("app_users")
    .select(TIER_COLUMNS)
    .ilike("email", match)
    .maybeSingle();

  const plan = describePlan(row as any, isOwnerEmail(email));

  const today = new Date().toISOString().slice(0, 10);
  const { data: usage } = await supabaseServer
    .from("ai_usage")
    .select("count")
    .eq("email", session!.user!.email!)
    .eq("date", today)
    .maybeSingle();

  return NextResponse.json({ email, plan, usedToday: Number((usage as any)?.count ?? 0) });
}

// DELETE /api/account  body: { confirm: "DELETE" }
// Permanently deletes the signed-in user's GhostAI account and data:
// applications, chats, AI usage, saved CV, email-list entries and the login itself.
// An active Stripe subscription is cancelled first so they're never charged again.
// Stripe keeps its own payment records (needed for tax and refunds).

const ACTIVE_SUB = new Set(["active", "trialing", "past_due", "unpaid"]);

// Match the email case-insensitively. ilike treats % and _ as wildcards, so escape them.
function likeEmail(email: string) {
  return email.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (body?.confirm !== "DELETE") {
    return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400 });
  }

  // Founder accounts can't be deleted from the app, to avoid locking ourselves out.
  if (isOwnerEmail(email)) {
    return NextResponse.json({ error: "Owner accounts can't be deleted here." }, { status: 403 });
  }

  const match = likeEmail(email);

  // 1) Cancel any live subscription before removing the account.
  const { data: user } = await supabaseServer
    .from("app_users")
    .select("stripe_subscription_id, subscription_status")
    .ilike("email", match)
    .maybeSingle();

  const subId = (user as { stripe_subscription_id?: string | null } | null)?.stripe_subscription_id;
  const subStatus = String((user as { subscription_status?: string | null } | null)?.subscription_status || "");
  if (subId && ACTIVE_SUB.has(subStatus)) {
    try {
      await stripe.subscriptions.cancel(subId);
    } catch (err: any) {
      // Already cancelled or missing in Stripe is fine; anything else stops the delete.
      if (err?.code !== "resource_missing") {
        console.error("ACCOUNT DELETE: subscription cancel failed", err?.message);
        return NextResponse.json(
          { error: "We couldn't cancel your subscription, so nothing was deleted. Please email ghostaicorp@gmail.com." },
          { status: 502 }
        );
      }
    }
  }

  // 2) Delete their data, then the account row (which holds the login).
  const failed: string[] = [];
  for (const table of ["job_applications", "ghost_chats", "ai_usage", "leads"]) {
    const { error } = await supabaseServer.from(table).delete().ilike("email", match);
    if (error) {
      console.error(`ACCOUNT DELETE: ${table}`, error.message);
      failed.push(table);
    }
  }

  const { error: userErr } = await supabaseServer.from("app_users").delete().ilike("email", match);
  if (userErr) {
    console.error("ACCOUNT DELETE: app_users", userErr.message);
    failed.push("app_users");
  }

  if (failed.length) {
    return NextResponse.json(
      { error: "Some of your data couldn't be deleted. Please email ghostaicorp@gmail.com and we'll finish it.", failed },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
