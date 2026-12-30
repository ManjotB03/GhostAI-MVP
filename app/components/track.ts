// Sends a named event to Google Analytics, but only if the visitor accepted
// analytics cookies (gtag doesn't exist otherwise). Never pass CV text, job ads,
// names or emails here: only event names and simple labels or counts.
// Real sign-ups and sales come from the database and Stripe, not from these.

export type TrackEvent =
  | "ats_check_started"
  | "ats_check_completed"
  | "ats_check_limit"
  | "ats_to_coach"
  | "sign_up"
  | "google_sign_in_clicked"
  | "cv_tailored"
  | "application_saved"
  | "upgrade_prompt_shown"
  | "upgrade_clicked"
  | "begin_checkout"
  | "purchase"
  | "enquiry_submitted";

export function track(event: TrackEvent, params: Record<string, string | number | boolean> = {}) {
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    gtag?.("event", event, params);
  } catch {
    // Analytics must never break the page.
  }
}

const CHECKOUT_KEY = "ghostai_checkout";

/** Call once Stripe's checkout page is ready to open. Remembers the plan for trackPurchase. */
export function trackCheckout(plan: string, value: number) {
  track("begin_checkout", { plan, value, currency: "GBP" });
  try {
    sessionStorage.setItem(CHECKOUT_KEY, plan);
  } catch {
    // Storage blocked: the sale is still in Stripe.
  }
}

/**
 * Call on the success page. Sends "purchase" once per checkout started in this tab,
 * so refreshing or opening the page directly doesn't count as another sale.
 * No amount is sent, because a code may have changed it: Stripe has the real one.
 */
export function trackPurchase(plan: string | null) {
  try {
    if (!plan || sessionStorage.getItem(CHECKOUT_KEY) !== plan) return;
    sessionStorage.removeItem(CHECKOUT_KEY);
  } catch {
    return;
  }
  // This page has only just loaded, so give analytics up to 5 seconds to be ready.
  let tries = 0;
  const send = () => {
    if ("gtag" in window) track("purchase", { plan });
    else if (++tries < 20) setTimeout(send, 250);
  };
  send();
}
