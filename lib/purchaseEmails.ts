// Emails sent after a one-off purchase is fulfilled (see the Stripe webhook).
// - The buyer gets a confirmation, and for a CV Rewrite, how to send their CV.
// - The founder gets a sale alert, so a CV Rewrite is never missed.
// Never throws: a failed email must not make Stripe retry the fulfilment.

const SITE = "https://www.ghostaicorp.com";
const FOUNDER = "ghostaicorp@gmail.com";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function send(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.REMINDER_FROM_EMAIL || process.env.REPORT_FROM_EMAIL;
  if (!key || !from || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], reply_to: FOUNDER, subject, html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const wrap = (body: string) =>
  `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#0f172a;line-height:1.5">${body}</div>`;

const button = (href: string, text: string) =>
  `<p style="margin:0 0 24px"><a href="${href}" style="display:inline-block;background:#0ea5e9;color:#020617;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">${text}</a></p>`;

function buyerEmail(plan: string): { subject: string; html: string } | null {
  if (plan === "cv-rewrite") {
    return {
      subject: "Your CV Rewrite: reply with your CV",
      html: wrap(`
        <h2 style="margin:0 0 12px">Thanks for booking your CV Rewrite</h2>
        <p style="margin:0 0 12px">To get started, just <strong>reply to this email</strong> with:</p>
        <ul style="padding-left:18px;margin:0 0 16px">
          <li>Your current CV (attached)</li>
          <li>The job ad, or a link to it, or the role you're targeting</li>
          <li>Your deadline, if you have one</li>
        </ul>
        <p style="margin:0 0 16px">You'll get your rewritten CV and a 5-minute video walkthrough of every change within 48 hours of sending it.</p>
        <p style="margin:0 0 16px">Your lifetime GhostAI access is already active.</p>
        ${button(`${SITE}/ghost`, "Open GhostAI")}
        <p style="margin:0 0 4px">Manjot, founder of GhostAI</p>
        <p style="color:#64748b;font-size:12px">Not happy? Email within 14 days for a full refund.</p>`),
    };
  }
  if (plan === "job-hunt-pass") {
    return {
      subject: "Your Job Hunt Pass is active",
      html: wrap(`
        <h2 style="margin:0 0 12px">Your Job Hunt Pass is active</h2>
        <p style="margin:0 0 16px">You have GhostAI Pro for the next 90 days: 45 AI requests a day, interview mock mode, cover letters and application tracking. It doesn't renew, so there's nothing to cancel.</p>
        ${button(`${SITE}/ghost`, "Open GhostAI")}
        <p style="color:#64748b;font-size:12px">Questions? Just reply. Not happy? Email within 14 days for a full refund.</p>`),
    };
  }
  if (plan === "lifetime") {
    return {
      subject: "Your Lifetime Pass is active",
      html: wrap(`
        <h2 style="margin:0 0 12px">Welcome, founding member</h2>
        <p style="margin:0 0 16px">You have GhostAI Pro for life. One payment, so there's nothing to cancel.</p>
        ${button(`${SITE}/ghost`, "Open GhostAI")}
        <p style="color:#64748b;font-size:12px">Questions? Just reply. Not happy? Email within 14 days for a full refund.</p>`),
    };
  }
  return null;
}

export async function sendPurchaseEmails(plan: string, buyer: string, amountPaid?: string) {
  const mail = buyerEmail(plan);
  if (!mail) return;

  const buyerSent = await send(buyer, mail.subject, mail.html);

  const action =
    plan === "cv-rewrite"
      ? "<p style=\"margin:0 0 12px\"><strong>Action:</strong> wait for their CV (they were told to reply to the confirmation). The 48 hours start when it arrives.</p>"
      : "";
  await send(
    FOUNDER,
    `New sale: ${plan}${amountPaid ? ` (${amountPaid})` : ""}`,
    wrap(`
      <h2 style="margin:0 0 12px">New ${esc(plan)} purchase</h2>
      <p style="margin:0 0 12px">Buyer: ${esc(buyer || "unknown")}</p>
      ${action}
      <p style="margin:0 0 12px">Confirmation email to buyer: ${buyerSent ? "sent" : "<strong>FAILED, email them yourself</strong>"}</p>`)
  );
}
