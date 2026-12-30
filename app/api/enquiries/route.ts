import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { senderAddress } from "@/lib/emailFrom";
import { SUPPORT_EMAIL, esc, p, panel, renderEmail } from "@/lib/emailLayout";
import { parseEnquiry, type Enquiry } from "@/lib/enquiry";
import { allow, clientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

// POST /api/enquiries
// Enquiries from universities, coaches and organisations. Saved in the existing
// leads table (source "org-enquiry") and emailed to the founder.

async function notifyFounder(e: Enquiry): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = senderAddress();
  if (!key || !from) return false;
  const row = (label: string, value: string) =>
    value ? `<strong>${label}:</strong> ${esc(value)}<br>` : "";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [SUPPORT_EMAIL],
        reply_to: e.email,
        subject: `New enquiry: ${e.organisation} (${e.interest})`,
        html: renderEmail({
          preheader: `${e.name} at ${e.organisation} is interested in: ${e.interest}.`,
          heading: "New organisation enquiry",
          body:
            panel(
              row("Name", e.name) +
                row("Email", e.email) +
                row("Organisation", e.organisation) +
                row("Type", e.orgType) +
                row("People", e.groupSize) +
                row("Interested in", e.interest)
            ) +
            (e.message ? p(esc(e.message).replace(/\n/g, "<br>")) : "") +
            p("Reply to this email to answer them directly."),
        }),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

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

  const { email, ...details } = enquiry;
  const { error } = await supabaseServer
    .from("leads")
    .insert({ email, source: "org-enquiry", marketing_consent: false, payload: details });
  if (error) console.error("ENQUIRY INSERT ERROR:", error.message);

  const emailed = await notifyFounder(enquiry);

  // Never claim success unless the enquiry was actually kept somewhere.
  if (error && !emailed) {
    return NextResponse.json(
      { error: `Something went wrong. Please email ${SUPPORT_EMAIL} instead.` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
