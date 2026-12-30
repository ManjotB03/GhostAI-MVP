// The two emails sent after an organisation enquiry: an alert to the founder and
// an acknowledgement to the person who asked. Neither is marketing.
// Never throws: a failed email must not lose a saved enquiry.
import { senderAddress } from "./emailFrom";
import { SITE, SUPPORT_EMAIL, esc, p, panel, renderEmail } from "./emailLayout";
import type { Enquiry } from "./enquiry";
import { firstName } from "./leads";

type Mail = { to: string; replyTo: string; subject: string; html: string };

export function founderEmail(e: Enquiry, saved: boolean): Mail {
  const row = (label: string, value: string) =>
    value ? `<strong>${label}:</strong> ${esc(value)}<br>` : "";
  return {
    to: SUPPORT_EMAIL,
    replyTo: e.email,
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
            row("Interested in", e.interest) +
            row("Sent from", e.page)
        ) +
        (e.message ? p(esc(e.message).replace(/\n/g, "<br>")) : "") +
        p(
          saved
            ? "Reply to this email to answer them directly, then update their status on your leads page."
            : "<strong>This enquiry couldn't be saved to your leads page, so this email is the only copy.</strong> They haven't had an acknowledgement. Reply to this email to answer them."
        ),
      cta: saved ? { href: `${SITE}/admin/leads`, label: "Open leads" } : undefined,
    }),
  };
}

export function acknowledgementEmail(e: Enquiry): Mail {
  const name = firstName(e.name);
  return {
    to: e.email,
    replyTo: SUPPORT_EMAIL,
    subject: "Thanks for your interest in GhostAI",
    html: renderEmail({
      preheader: "We've received your enquiry and will follow up directly.",
      heading: "Thanks for getting in touch",
      body:
        p(name ? `Hi ${esc(name)},` : "Hi,") +
        p(
          "Thanks for getting in touch about GhostAI. We've received your enquiry and would be happy to explore how GhostAI could support your students, clients or organisation."
        ) +
        panel(
          "<strong>What happens next</strong><br>We'll review what you've told us and follow up directly, usually within 2 working days. If you'd like to add anything, just reply to this email."
        ) +
        p("In the meantime, you can try the free CV check. It doesn't need an account.") +
        p('Best regards,<br>Manjot<br><span style="color:#64748b">Founder, GhostAI</span>'),
      cta: { href: `${SITE}/ats-cv-checker`, label: "Try the free CV check" },
      footerNote:
        "You're getting this one email because this address was used in an enquiry form on ghostaicorp.com. You haven't been added to a mailing list. If it wasn't you, you can ignore it.",
    }),
  };
}

export async function sendMail(mail: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = senderAddress();
  if (!key || !from) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [mail.to], reply_to: mail.replyTo, subject: mail.subject, html: mail.html }),
    });
    if (!res.ok) console.error("ENQUIRY EMAIL failed:", res.status);
    return res.ok;
  } catch {
    console.error("ENQUIRY EMAIL failed: network");
    return false;
  }
}
