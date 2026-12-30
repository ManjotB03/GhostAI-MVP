import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabaseServer";
import { ensureUserRow } from "@/lib/users";

export const runtime = "nodejs";

// Opt-in CV saved to the user's account, so it's available on any device.
// GET    -> { cv: { name, savedAt, text } | null }
// PUT    { text, name } -> saves (overwrites) it
// DELETE -> removes it
// Nothing is stored unless the user explicitly chooses "Save to my account".

const MAX_CHARS = 12000;

async function userEmail() {
  const session = await getServerSession(authOptions);
  return session?.user?.email?.toLowerCase() || null;
}

export async function GET() {
  const email = await userEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabaseServer
    .from("app_users")
    .select("saved_cv_text, saved_cv_name, saved_cv_at")
    .eq("email", email)
    .maybeSingle();

  // Column missing (migration not run yet) or no row: behave as "nothing saved".
  if (error || !data?.saved_cv_text) return NextResponse.json({ cv: null });

  return NextResponse.json({
    cv: { text: data.saved_cv_text, name: data.saved_cv_name || "Your CV", savedAt: data.saved_cv_at },
  });
}

export async function PUT(req: Request) {
  const email = await userEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const text = String(body?.text || "").slice(0, MAX_CHARS).trim();
  const name = String(body?.name || "Your CV").slice(0, 200).trim() || "Your CV";
  if (text.length < 50) return NextResponse.json({ error: "That doesn't look like a full CV." }, { status: 400 });

  // An update on a missing row changes nothing but reports no error.
  if (!(await ensureUserRow(email))) {
    return NextResponse.json({ error: "Couldn't save your CV right now." }, { status: 500 });
  }

  const savedAt = new Date().toISOString();
  const { error } = await supabaseServer
    .from("app_users")
    .update({ saved_cv_text: text, saved_cv_name: name, saved_cv_at: savedAt })
    .eq("email", email);

  if (error) {
    console.error("SAVED CV PUT ERROR:", error.message);
    return NextResponse.json({ error: "Couldn't save your CV right now." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, savedAt });
}

export async function DELETE() {
  const email = await userEmail();
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { error } = await supabaseServer
    .from("app_users")
    .update({ saved_cv_text: null, saved_cv_name: null, saved_cv_at: null })
    .eq("email", email);

  if (error) {
    console.error("SAVED CV DELETE ERROR:", error.message);
    return NextResponse.json({ error: "Couldn't delete your saved CV right now." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
