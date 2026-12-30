// The payment webhook, using signed events made here. No contact with Stripe.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { db, mails, post, reset } from "./setup.mjs";
import Stripe from "stripe";

const { POST } = await import("../app/api/stripe/webhook/route.ts");
const { effectiveTier } = await import("../lib/tier.ts");
const DAY = 86_400_000;

const deliver = (event, secret = "whsec_fake") => {
  const body = JSON.stringify(event);
  const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret });
  return POST(post(body, { "stripe-signature": signature }));
};
const paid = (plan, over = {}) => ({
  id: "evt_test", object: "event", type: "checkout.session.completed",
  data: { object: {
    mode: "payment", payment_status: "paid", customer: "cus_1", created: Math.floor(Date.now() / 1000),
    amount_total: 1900, currency: "gbp", customer_details: { email: "buyer@x.test" }, metadata: { plan, email: "buyer@x.test" }, ...over,
  } },
});

beforeEach(() => {
  reset();
  db.app_users.push({ id: "u1", email: "buyer@x.test", stripe_customer_id: "cus_1", subscription_tier: "free", subscription_status: null, subscription_current_period_end: null });
});

test("a paid Job Hunt Pass gives 90 days, then ends by itself", async () => {
  assert.equal((await deliver(paid("job-hunt-pass"))).status, 200);
  const u = db.app_users[0];
  assert.equal(u.subscription_status, "pass");
  assert.equal(effectiveTier(u), "pro");
  assert.equal(effectiveTier(u, Date.now() + 89 * DAY), "pro");
  assert.equal(effectiveTier(u, Date.now() + 91 * DAY), "free");
  assert.equal(mails.length, 2);
});
test("Stripe sending the same event twice doesn't add more time", async () => {
  const event = paid("job-hunt-pass");
  await deliver(event);
  const end = db.app_users[0].subscription_current_period_end;
  await deliver(event);
  assert.equal(db.app_users[0].subscription_current_period_end, end);
});
test("a CV Rewrite gives lifetime access", async () => {
  await deliver(paid("cv-rewrite"));
  assert.equal(db.app_users[0].subscription_status, "lifetime");
  assert.equal(effectiveTier(db.app_users[0], Date.now() + 9999 * DAY), "pro");
});
test("an unpaid checkout or a forged event unlocks nothing", async () => {
  await deliver(paid("job-hunt-pass", { payment_status: "unpaid" }));
  assert.equal((await deliver(paid("job-hunt-pass"), "whsec_wrong")).status, 400);
  assert.equal(db.app_users[0].subscription_tier, "free");
  assert.equal(mails.length, 0);
});
