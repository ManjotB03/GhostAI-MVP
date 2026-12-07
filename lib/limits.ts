// lib/limits.ts
export type Tier = "free" | "pro" | "ultimate";

// Founder accounts: unlimited AI and every Pro feature, whatever their plan.
// Add more with the OWNER_EMAILS env var (comma-separated), no code change needed.
export const OWNER_EMAIL = ["ghostaicorp@gmail.com", "msb_01@outlook.com"];

export function ownerEmails(): string[] {
  const extra = String(process.env.OWNER_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...OWNER_EMAIL.map((e) => e.toLowerCase()), ...extra]));
}

/** True for founder accounts. Case-insensitive, ignores surrounding spaces. */
export function isOwnerEmail(email: unknown): boolean {
  const e = String(email ?? "").trim().toLowerCase();
  return !!e && ownerEmails().includes(e);
}

// change these whenever you want
export const LIMITS: Record<Tier, number> = {
  free: 10,
  pro: 45,
  ultimate: 100000,
};

export function normalizeTier(input: any): Tier {
  const t = String(input ?? "free").toLowerCase();
  if (t === "free" || t === "pro" || t === "ultimate") return t;
  return "free";
}
