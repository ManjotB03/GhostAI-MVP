import { supabaseServer } from "@/lib/supabaseServer";

// Every signed-in person needs an app_users row: it holds their plan, saved CV
// and reminder setting, and it's how sign-ups are counted. Email sign-up creates
// it; this does the same for Google sign-in. Safe to call more than once.
export async function ensureUserRow(rawEmail: string | null | undefined): Promise<boolean> {
  const email = String(rawEmail || "").trim().toLowerCase();
  if (!email) return false;

  const { data, error } = await supabaseServer.from("app_users").select("id").eq("email", email).limit(1);
  if (error) {
    console.error("ENSURE USER read error:", error.message);
    return false;
  }
  if (data?.length) return true;

  const { error: insertErr } = await supabaseServer
    .from("app_users")
    .insert({ email, subscription_tier: "free" });
  // 23505: another request created it first, which is fine.
  if (insertErr && insertErr.code !== "23505") {
    console.error("ENSURE USER insert error:", insertErr.message);
    return false;
  }
  return true;
}

/** True if GhostAI already holds activity for this email. Throws if it can't tell. */
export async function hasActivity(email: string): Promise<boolean> {
  const results = await Promise.all(
    ["ghost_chats", "job_applications", "ai_usage"].map((table) =>
      supabaseServer.from(table).select("email").eq("email", email).limit(1)
    )
  );
  for (const { data, error } of results) {
    if (error) throw new Error(error.message);
    if (data?.length) return true;
  }
  return false;
}
