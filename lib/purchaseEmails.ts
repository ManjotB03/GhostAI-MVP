// Emails sent after a one-off purchase is fulfilled (see the Stripe webhook).
// - The buyer gets a confirmation, and for a CV Rewrite, how to send their CV.
// - The founder gets a sale alert, so a CV Rewrite is never missed.
// Never throws: a failed email must not make Stripe retry the fulfilment.

import { senderAddress } from "./emailFrom";
import { SITE, SUPPORT_EMAIL, esc, list, p, panel, renderEmail } from "./emailLayout";

const REFUND_NOTE = "Not happy? Email us within 14 days of your payment for a full refund.";

async function send(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = senderAddress();
  if (!key || !from || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], reply_to: SUPPORT_EMAIL, subject, html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function buyerEmail(plan: string): { subject: string; html: string } | null {
  if (plan === "cv-rewrite") {
    return {
      subject: "Your CV Rewrite is booked: reply with your CV",
      html: renderEmail({
        preheader: "Reply to this email with your CV and the job ad, and I'll get started.",
        heading: "Your CV Rewrite is booked",
        body:
          p("Thank you for your order. To get started, simply <strong>reply to this email</strong> with:") +
          list([
            "Your current CV, attached (Word or PDF)",
            "The job ad, a link to it, or the role you're targeting",
            "Your deadline, if you have one",
          ]) +
          panel(
            "<strong>What happens next</strong><br>Within 48 hours of receiving your CV, you'll get it back rewritten for your target role, with a 5-minute video walking you through every change."
          ) +
          p("Your lifetime GhostAI access is already active, so you can start tailoring other applications straight away.") +
          p("Manjot<br><span style=\"color:#64748b\">Founder, GhostAI</span>"),
        cta: { href: `${SITE}/ghost`, label: "Open GhostAI" },
        footerNote: REFUND_NOTE,
      }),
    };
  }
  if (plan === "job-hunt-pass") {
    return {
      subject: "Your Job Hunt Pass is active",
      html: renderEmail({
        preheader: "You have GhostAI Pro for the next 90 days. No renewal, nothing to cancel.",
        heading: "Your Job Hunt Pass is active",
        body:
          p("Thank you for your order. You now have GhostAI Pro for the next 90 days:") +
          list([
            "45 AI requests a day to tailor your CV to each job",
            "Cover letters and interview mock mode",
            "Application tracking with follow-up reminders",
          ]) +
          panel("<strong>No subscription.</strong> The pass doesn't renew, so there's nothing to cancel."),
        cta: { href: `${SITE}/ghost`, label: "Start tailoring" },
        footerNote: REFUND_NOTE,
      }),
    };
  }
  if (plan === "lifetime") {
    return {
      subject: "Welcome, founding member: your Lifetime Pass is active",
      html: renderEmail({
        preheader: "You have GhostAI Pro for life. One payment, nothing to cancel.",
        heading: "Welcome, founding member",
        body:
          p("Thank you for backing GhostAI early. Your Lifetime Pass is active, which means GhostAI Pro for every job hunt from now on.") +
          panel("<strong>One payment.</strong> There's no subscription and nothing to cancel."),
        cta: { href: `${SITE}/ghost`, label: "Open GhostAI" },
        footerNote: REFUND_NOTE,
      }),
    };
  }
  return null;
}

export function founderAlert(plan: string, buyer: string, buyerSent: boolean, amountPaid?: string) {
  const next =
    plan === "cv-rewrite"
      ? "<br><br><strong>Next step:</strong> wait for their CV (they were asked to reply to the confirmation). The 48 hours start when it arrives."
      : "";
  return renderEmail({
    preheader: `${buyer || "Someone"} bought ${plan}.`,
    heading: `New sale: ${plan}`,
    body: panel(
      `<strong>Buyer:</strong> ${esc(buyer || "unknown")}` +
        (amountPaid ? `<br><strong>Paid:</strong> ${esc(amountPaid)}` : "") +
        `<br><strong>Confirmation to buyer:</strong> ${
          buyerSent ? "sent" : '<span style="color:#dc2626">FAILED, email them yourself</span>'
        }` +
        next
    ),
  });
}

export async function sendPurchaseEmails(plan: string, buyer: string, amountPaid?: string) {
  const mail = buyerEmail(plan);
  if (!mail) return;

  const buyerSent = await send(buyer, mail.subject, mail.html);
  await send(
    SUPPORT_EMAIL,
    `New sale: ${plan}${amountPaid ? ` (${amountPaid})` : ""}`,
    founderAlert(plan, buyer, buyerSent, amountPaid)
  );
}
