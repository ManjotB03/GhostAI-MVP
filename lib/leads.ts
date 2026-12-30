// Organisation enquiries live in the `leads` table with source "org-enquiry".
// Their sales status and notes sit in the same row's `payload`, so there's no
// separate CRM table and no migration. Nothing here talks to the database.
import type { Enquiry } from "./enquiry";

export const ORG_SOURCE = "org-enquiry";

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "DEMO SCHEDULED",
  "PILOT DISCUSSION",
  "PILOT ACTIVE",
  "WON",
  "LOST",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export type LeadPayload = Partial<Omit<Enquiry, "email">> & {
  status?: LeadStatus;
  notes?: string;
  statusChangedAt?: string;
};

export const NOTES_MAX = 4000;

/** Enquiries saved before statuses existed count as NEW. */
export function leadStatus(payload: LeadPayload | null | undefined): LeadStatus {
  const s = payload?.status;
  return s && LEAD_STATUSES.includes(s) ? s : "NEW";
}

/** Checks a change sent from the leads page. Only status and notes can be changed. */
export function parseLeadUpdate(body: unknown): { status?: LeadStatus; notes?: string } | null {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const out: { status?: LeadStatus; notes?: string } = {};
  if (b.status !== undefined) {
    if (!LEAD_STATUSES.includes(b.status as LeadStatus)) return null;
    out.status = b.status as LeadStatus;
  }
  if (b.notes !== undefined) {
    if (typeof b.notes !== "string") return null;
    out.notes = b.notes.slice(0, NOTES_MAX);
  }
  return Object.keys(out).length ? out : null;
}

/** True if this enquiry says exactly the same as one already saved (a double click or a resend). */
export function sameEnquiry(e: Enquiry, saved: LeadPayload | null | undefined): boolean {
  return (["name", "organisation", "orgType", "groupSize", "interest", "message"] as const).every(
    (k) => (saved?.[k] || "") === e[k]
  );
}

/**
 * First name for the acknowledgement email, or "" if it isn't plainly a name.
 * Anyone can type any address into the form, so nothing that could carry a link
 * or a message may reach the email.
 */
export function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] || "";
  return /^\p{L}[\p{L}\p{M}'’-]{0,29}$/u.test(first) ? first : "";
}
