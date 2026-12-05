// One branded layout for every email GhostAI sends.
// Table-based with inline styles so it renders the same in Gmail, Outlook and
// Apple Mail. The logo is a text wordmark, because many email apps block
// images and SVG by default.

export const SITE = "https://www.ghostaicorp.com";
export const SUPPORT_EMAIL = "ghostaicorp@gmail.com";

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const INK = "#0f172a";
const MUTED = "#64748b";
const BRAND = "#0ea5e9";

export function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** A paragraph of body text. Pass already-escaped HTML. */
export const p = (html: string) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:${INK}">${html}</p>`;

/** A bulleted list. Pass already-escaped HTML items. */
export const list = (items: string[]) =>
  `<ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:24px;color:${INK}">${items
    .map((i) => `<li style="margin:0 0 6px">${i}</li>`)
    .join("")}</ul>`;

/** A small grey panel, for key facts (score, buyer, next step). */
export const panel = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td style="background:#f1f5f9;border-radius:10px;padding:16px 18px;font-size:14px;line-height:22px;color:${INK}">${html}</td></tr></table>`;

/** A subheading inside the body. */
export const h3 = (text: string) =>
  `<p style="margin:20px 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:${MUTED}">${esc(text)}</p>`;

type Layout = {
  /** Inbox preview text shown next to the subject line. */
  preheader: string;
  heading: string;
  body: string;
  cta?: { href: string; label: string };
  /** Small print under the card, e.g. why they got it or an unsubscribe link. */
  footerNote?: string;
};

export function renderEmail({ preheader, heading, body, cta, footerNote }: Layout): string {
  const button = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 8px"><tr><td style="border-radius:8px;background:${BRAND}">
        <a href="${cta.href}" style="display:inline-block;padding:12px 22px;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px">${esc(cta.label)}</a>
      </td></tr></table>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:${FONT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9">
  <tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
      <tr><td style="background:#020617;border-radius:12px 12px 0 0;padding:20px 28px">
        <a href="${SITE}" style="text-decoration:none;font-family:${FONT};font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.01em">Ghost<span style="color:#38bdf8">AI</span></a>
      </td></tr>
      <tr><td style="background:#ffffff;border-radius:0 0 12px 12px;padding:32px 28px 28px;font-family:${FONT}">
        <h1 style="margin:0 0 18px;font-size:22px;line-height:30px;font-weight:700;color:${INK}">${esc(heading)}</h1>
        ${body}
        ${button}
      </td></tr>
      <tr><td style="padding:20px 28px 0;font-family:${FONT};font-size:12px;line-height:18px;color:${MUTED};text-align:center">
        ${footerNote ? `<p style="margin:0 0 8px">${footerNote}</p>` : ""}
        <p style="margin:0">GhostAI · AI CV tailoring and job application tracking · <a href="${SITE}" style="color:${MUTED}">ghostaicorp.com</a></p>
        <p style="margin:6px 0 0">Questions? Reply to this email or write to <a href="mailto:${SUPPORT_EMAIL}" style="color:${MUTED}">${SUPPORT_EMAIL}</a></p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
