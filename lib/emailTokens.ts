import crypto from "crypto";

// Signed, non-expiring token for one-click unsubscribe links in reminder emails.
// Anyone with the link can only turn reminders OFF for that one address.
function secret() {
  return process.env.UNSUBSCRIBE_SECRET || process.env.NEXTAUTH_SECRET || "";
}

export function unsubscribeToken(email: string): string {
  return crypto.createHmac("sha256", secret()).update(`unsub:${email.toLowerCase()}`).digest("hex").slice(0, 32);
}

export function verifyUnsubscribeToken(email: string, token: string): boolean {
  if (!secret() || !email || !token) return false;
  const expected = unsubscribeToken(email);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(token));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function unsubscribeUrl(email: string): string {
  const base = process.env.NEXTAUTH_URL || "https://www.ghostaicorp.com";
  return `${base}/api/unsubscribe?e=${encodeURIComponent(email.toLowerCase())}&t=${unsubscribeToken(email)}`;
}
