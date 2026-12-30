import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { SUPPORT_EMAIL } from "@/lib/emailLayout";
import { parseEnquiry, type Enquiry } from "@/lib/enquiry";
import { acknowledgementEmail, founderEmail, sendMail } from "@/lib/enquiryEmails";
import { ORG_SOURCE, sameEnquiry, type LeadPayload } from "@/lib/leads";
import { allow, clientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

const DAY = 24 * 60 * 60_000;

// The same enquiry on the same day always gets the same ID, so the database itself
// refuses a second copy even if two arrive at the same moment.
function enquiryId(e: Enquiry): string {
  const h = createHash("sha256")
    .update(JSON.stringify([new Date().toISOString().slice(0, 10), e]))
    .digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

// POST /api/enquiries
// Enquiries from universities, coaches and organisations. Saved in the existing
// leads table (source "org-enquiry"), emailed to the founder, and acknowledged.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);

  // Hidden field that people never see. Only bots fill it in, so act as if it worked.
  if (typeof body?.website === "string" && body.website.trim()) {
    return NextResponse.json({ ok: true });
  }

  const parsed = parseEnquiry(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { enquiry } = parsed;

  // Counted after the checks above, so correcting a typo never locks anyone out.
  if (!allow(`enquiry:${clientIp(req)}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please try again in a few minutes." }, { status: 429 });
  }

  // What this address has already sent in the last day. If it can't be read, carry on:
  // a possible duplicate is better than a lost enquiry.
  const { data: recent, error: readErr } = await supabaseServer
    .from("leads")
    .select("payload")
    .eq("source", ORG_SOURCE)
    .eq("email", enquiry.email)
    .gte("created_at", new Date(Date.now() - DAY).toISOString())
    .limit(50);
  if (readErr) console.error("ENQUIRY READ ERROR:", readErr.message);

  if (recent?.some((r) => sameEnquiry(enquiry, r.payload as LeadPayload))) {
    return NextResponse.json({ ok: true });
  }

  const { email, ...details } = enquiry;
  const payload: LeadPayload = { ...details, status: "NEW" };
  const { error } = await supabaseServer
    .from("leads")
    .insert({ id: enquiryId(enquiry), email, source: ORG_SOURCE, marketing_consent: false, payload });
  if (error?.code === "23505") return NextResponse.json({ ok: true }); // already saved
  if (error) console.error("ENQUIRY INSERT ERROR:", error.message);

  // Acknowledged only once it's saved, and at most once a day per address, so the
  // form can't be used to flood someone else's inbox.
  const acknowledge = !error && !readErr && !recent?.length;
  const [founderTold] = await Promise.all([
    sendMail(founderEmail(enquiry, !error)),
    acknowledge ? sendMail(acknowledgementEmail(enquiry)) : false,
  ]);

  // Never claim success unless the enquiry was actually kept somewhere.
  if (error && !founderTold) {
    return NextResponse.json(
      { error: `Something went wrong. Please email ${SUPPORT_EMAIL} instead.` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
