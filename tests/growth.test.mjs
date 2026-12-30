// Run with: npm test (needs Node 22.18 or newer, which reads .ts files directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEnquiry } from "../lib/enquiry.ts";
import { jobAdFrom } from "../lib/jobAd.ts";
import { allow } from "../lib/rateLimit.ts";

const good = {
  name: "Sam Example", email: " Sam@Example.com ", organisation: "Example University",
  orgType: "University or college", groupSize: "20 to 50", interest: "A pilot", message: "Hello\nthere",
};

test("a complete enquiry is accepted and tidied", () => {
  const r = parseEnquiry(good);
  assert.equal(r.enquiry.email, "sam@example.com");
  assert.equal(r.enquiry.message, "Hello\nthere");
});
test("group size and message are optional", () => {
  assert.ok("enquiry" in parseEnquiry({ ...good, groupSize: "", message: undefined }));
});
test("missing or made-up answers are rejected", () => {
  for (const bad of [{ name: " " }, { email: "nope" }, { organisation: "" }, { orgType: "Bank" }, { interest: "" }, { name: {} }])
    assert.ok("error" in parseEnquiry({ ...good, ...bad }), JSON.stringify(bad));
  assert.ok("error" in parseEnquiry(null));
});
test("line breaks can't get into the email subject", () => {
  assert.equal(parseEnquiry({ ...good, organisation: "A\r\nBcc: x" }).enquiry.organisation, "A Bcc: x");
});
test("long messages are cut to the limit", () => {
  assert.equal(parseEnquiry({ ...good, message: "x".repeat(9000) }).enquiry.message.length, 2000);
});

const ad = "We need an analyst who knows SQL and Excel to build weekly reports for the sales team.";
test("the job ad is taken out of a tailoring message", () => {
  assert.equal(jobAdFrom(`Tailor my CV.\n\nJob description:\n${ad}`), ad);
});
test("a short follow-up isn't mistaken for a job ad", () => {
  assert.equal(jobAdFrom("make it shorter"), "");
  assert.equal(jobAdFrom(""), "");
});
test("a long pasted ad without a label is kept", () => {
  assert.ok(jobAdFrom(ad.repeat(6)).startsWith("We need an analyst"));
});

test("the limiter blocks after the maximum and recovers", () => {
  assert.equal(allow("k", 2, 1000, 0), true);
  assert.equal(allow("k", 2, 1000, 1), true);
  assert.equal(allow("k", 2, 1000, 2), false);
  assert.equal(allow("other", 2, 1000, 2), true);
  assert.equal(allow("k", 2, 1000, 1001), true);
});
