// Sends a named event to Google Analytics, but only if the visitor accepted
// analytics cookies (gtag doesn't exist otherwise). Never pass CV text, job ads,
// names or emails here: only event names and simple labels or counts.
// Real sign-ups and sales come from the database and Stripe, not from these.

export type TrackEvent =
  | "ats_check_completed"
  | "ats_check_limit"
  | "ats_to_coach"
  | "sign_up"
  | "cv_tailored"
  | "application_saved"
  | "upgrade_prompt_shown"
  | "upgrade_clicked"
  | "begin_checkout"
  | "enquiry_submitted";

export function track(event: TrackEvent, params: Record<string, string | number | boolean> = {}) {
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    gtag?.("event", event, params);
  } catch {
    // Analytics must never break the page.
  }
}
