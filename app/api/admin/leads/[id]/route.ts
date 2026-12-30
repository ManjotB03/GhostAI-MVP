import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabaseServer";
import { isOwnerEmail } from "@/lib/limits";
import { ORG_SOURCE, leadStatus, parseLeadUpdate, type LeadPayload } from "@/lib/leads";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// PATCH /api/admin/leads/:id  { status?, notes? }
// Founder accounts only. Changes the sales status or notes, never what the person sent.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!isOwnerEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const change = parseLeadUpdate(await req.json().catch(() => null));
  if (!change || !UUID_RE.test(params.id)) {
    return NextResponse.json({ error: "That change isn't valid." }, { status: 400 });
  }

  const { data: row, error: readErr } = await supabaseServer
    .from("leads")
    .select("payload")
    .eq("id", params.id)
    .eq("source", ORG_SOURCE)
    .maybeSingle();
  if (readErr) {
    console.error("LEAD READ ERROR:", readErr.message);
    return NextResponse.json({ error: "Couldn't save. Please try again." }, { status: 500 });
  }
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const before = (row.payload || {}) as LeadPayload;
  const payload: LeadPayload = { ...before, ...change };
  if (change.status && change.status !== leadStatus(before)) {
    payload.statusChangedAt = new Date().toISOString();
  }

  const { error } = await supabaseServer
    .from("leads")
    .update({ payload })
    .eq("id", params.id)
    .eq("source", ORG_SOURCE);
  if (error) {
    console.error("LEAD UPDATE ERROR:", error.message);
    return NextResponse.json({ error: "Couldn't save. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, status: leadStatus(payload), statusChangedAt: payload.statusChangedAt || null });
}
