// Content of the follow-up reminder and ATS report emails, in the shared layout.
// (Purchase emails live in purchaseEmails.ts.)

import { SITE, esc, h3, list, p, panel, renderEmail } from "./emailLayout";

export type FollowUpRow = { role_title: string | null; company: string | null; days: number };

function label(r: FollowUpRow) {
  const role = r.role_title || "Untitled role";
  return r.company ? `${role} at ${r.company}` : role;
}

export function followUpEmail(rows: FollowUpRow[], unsubscribeUrl: string) {
  return renderEmail({
    preheader:
      rows.length === 1
        ? `You applied to ${label(rows[0])} ${rows[0].days} days ago. Time for a quick check-in.`
        : `${rows.length} of your applications are due a follow-up.`,
    heading: "Time for a quick follow-up",
    body:
      p(rows.length === 1 ? "This application has been waiting a while:" : "These applications have been waiting a while:") +
      panel(
        rows
          .map((r) => `<strong>${esc(label(r))}</strong><br><span style="color:#64748b">Applied ${r.days} days ago</span>`)
          .join("<br><br>")
      ) +
      p("If you've heard back, update the status so your tracker stays accurate. If not, a short, polite follow-up to the recruiter or hiring manager is normal at this point."),
    cta: { href: `${SITE}/applications`, label: "Update my tracker" },
    footerNote: `You're getting this because you track job applications on GhostAI. <a href="${unsubscribeUrl}" style="color:#64748b">Turn off these reminders</a>.`,
  });
}

export type Report = { score: number; missing: string[]; matched: string[]; improvements: string[] };

const chips = (items: string[], bg: string, fg: string) =>
  items.length
    ? `<p style="margin:0 0 8px;line-height:30px">${items
        .map(
          (i) =>
            `<span style="display:inline-block;margin:0 6px 6px 0;padding:2px 10px;border-radius:999px;background:${bg};color:${fg};font-size:13px;line-height:22px">${esc(i)}</span>`
        )
        .join("")}</p>`
    : p('<span style="color:#64748b">None found.</span>');

export function atsReportEmail(report: Report) {
  const colour = report.score >= 70 ? "#16a34a" : report.score >= 45 ? "#d97706" : "#dc2626";
  return renderEmail({
    preheader: `Your CV scored ${report.score}% for this job. Here's what to fix first.`,
    heading: "Your ATS report",
    body:
      panel(
        `<span style="font-size:36px;line-height:44px;font-weight:800;color:${colour}">${report.score}%</span><br><span style="color:#64748b">GhostAI match score: keywords and CV format. Our own estimate, not an employer's score.</span>`
      ) +
      h3("Missing keywords") +
      chips(report.missing, "#fee2e2", "#991b1b") +
      h3("Keywords you already match") +
      chips(report.matched, "#dcfce7", "#166534") +
      h3("Top improvements") +
      (report.improvements.length ? list(report.improvements.map(esc)) : p('<span style="color:#64748b">None found.</span>')) +
      p("Want GhostAI to tailor your CV to this role, without adding anything you haven't done, and track the application for you?"),
    cta: { href: `${SITE}/signup`, label: "Start free" },
    footerNote:
      "You're getting this because you asked for your report on ghostaicorp.com. GhostAI helps you prepare stronger applications; it doesn't guarantee interviews or job offers.",
  });
}
