import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { db, fail, mails, post, reset } from "./setup.mjs";

const { POST } = await import("../app/api/enquiries/route.ts");
const { PATCH } = await import("../app/api/admin/leads/[id]/route.ts");
const { POST: signup } = await import("../app/api/signup/route.ts");
const { firstName, leadStatus, parseLeadUpdate } = await import("../lib/leads.ts");
const { acknowledgementEmail, founderEmail } = await import("../lib/enquiryEmails.ts");

const good = {
  name: "Sam Example", email: "sam@uni.test", organisation: "Example University",
  orgType: "University or college", groupSize: "20 to 50", interest: "A pilot", message: "Hello", page: "/for-universities",
};
let ip = 0;
const send = (over = {}, from = `10.0.0.${++ip}`) => POST(post({ ...good, ...over }, { "x-forwarded-for": from }));
const to = (address) => mails.filter((m) => m.to[0] === address);
const FOUNDER = "ghostaicorp@gmail.com";

beforeEach(reset);

test("an enquiry is saved as NEW with its page, and both emails go out", async () => {
  assert.equal((await send()).status, 200);
  assert.equal(db.leads.length, 1);
  const { payload, source, email, marketing_consent } = db.leads[0];
  assert.deepEqual([source, email, marketing_consent], ["org-enquiry", "sam@uni.test", false]);
  assert.deepEqual([payload.status, payload.page, payload.interest], ["NEW", "/for-universities", "A pilot"]);
  assert.equal(to(FOUNDER).length, 1);
  assert.equal(to(FOUNDER)[0].reply_to, "sam@uni.test");
  assert.equal(to("sam@uni.test").length, 1);
  assert.match(to("sam@uni.test")[0].html, /Hi Sam,/);
});
test("sending the same enquiry again changes nothing and sends nothing", async () => {
  await send();
  assert.equal((await send()).status, 200);
  assert.equal(db.leads.length, 1);
  assert.equal(mails.length, 2);
});
test("a double click, arriving at the same moment, is saved once", async () => {
  const codes = await Promise.all([send(), send(), send()]);
  assert.deepEqual(codes.map((r) => r.status), [200, 200, 200]);
  assert.equal(db.leads.length, 1);
  assert.equal(mails.length, 2);
});
test("a different enquiry the same day is kept, without a second acknowledgement", async () => {
  await send();
  await send({ message: "One more thing" });
  assert.equal(db.leads.length, 2);
  assert.equal(to(FOUNDER).length, 2);
  assert.equal(to("sam@uni.test").length, 1);
});
test("if saving fails, the founder still hears and nobody is acknowledged", async () => {
  fail.insert = true;
  assert.equal((await send()).status, 200);
  assert.equal(to("sam@uni.test").length, 0);
  assert.match(to(FOUNDER)[0].html, /only copy/);
});
test("if email fails, the enquiry is still saved", async () => {
  fail.email = true;
  assert.equal((await send()).status, 200);
  assert.equal(db.leads.length, 1);
});
test("if saving and email both fail, the person is told", async () => {
  fail.insert = fail.email = true;
  assert.equal((await send()).status, 500);
});
test("bots, bad details and floods are stopped", async () => {
  await send({ website: "http://spam.test" });
  assert.equal((await send({ email: "nope" })).status, 400);
  assert.equal(db.leads.length + mails.length, 0);
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await send({ email: `p${i}@uni.test` }, "10.9.9.9")).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
});
test("a made-up page isn't stored", async () => {
  await send({ page: "https://evil.test" });
  assert.equal(db.leads[0].payload.page, "");
});
test("what someone types can't add links or code to the emails", () => {
  for (const bad of ["www.evil.test", "http://evil.test hi", "<b>Sam</b>", "12345", ""]) assert.equal(firstName(bad), "");
  assert.equal(firstName("Zoë O’Neil"), "Zoë");
  assert.equal(firstName("Anne-Marie Smith"), "Anne-Marie");
  const e = { ...good, name: "<img src=x>", organisation: "<script>", message: "<a href=x>" };
  const ack = acknowledgementEmail(e).html;
  assert.match(ack, /Hi,/);
  assert.doesNotMatch(ack, /img src|script&|a href=x/);
  assert.doesNotMatch(founderEmail(e, true).html, /<img src=x>|<script>|<a href=x>/);
});

const change = (id, body) => PATCH(post(body), { params: { id } });
test("only founder accounts can change a lead", async () => {
  await send();
  const { id } = db.leads[0];
  for (const who of [null, { user: { email: "sam@uni.test" } }, { user: {} }]) {
    globalThis.__session = who;
    assert.equal((await change(id, { status: "WON" })).status, 404);
  }
  assert.equal(db.leads[0].payload.status, "NEW");
});
test("a founder can set the status and notes, and nothing else", async () => {
  await send();
  const { id } = db.leads[0];
  globalThis.__session = { user: { email: "boss@example.test" } };
  assert.equal((await change(id, { status: "DEMO SCHEDULED", organisation: "Hacked" })).status, 200);
  assert.equal((await change(id, { notes: "Call on Friday" })).status, 200);
  const p = db.leads[0].payload;
  assert.deepEqual([p.status, p.notes, p.organisation], ["DEMO SCHEDULED", "Call on Friday", "Example University"]);
  assert.ok(p.statusChangedAt);
  assert.equal((await change(id, { status: "MAYBE" })).status, 400);
  assert.equal((await change("1", { status: "WON" })).status, 400);
  assert.equal((await change("00000000-0000-4000-8000-999999999999", { status: "WON" })).status, 404);
});
test("other sign-ups in the leads table can't be changed as if they were enquiries", async () => {
  const id = "00000000-0000-4000-8000-aaaaaaaaaaaa";
  db.leads.push({ id, source: "ats-report", email: "x@y.test", payload: { score: 50 } });
  globalThis.__session = { user: { email: "boss@example.test" } };
  assert.equal((await change(id, { status: "WON" })).status, 404);
});
test("enquiries from before statuses existed show as NEW", () => {
  assert.equal(leadStatus({ name: "Old" }), "NEW");
  assert.equal(leadStatus(null), "NEW");
  assert.equal(parseLeadUpdate({}), null);
  assert.equal(parseLeadUpdate(null), null);
});

test("nobody can sign up with a founder's email", async () => {
  const r = await signup(post({ email: "Boss@Example.test", password: "longenough1" }));
  assert.equal(r.status, 409);
  assert.equal(db.app_users.length, 0);
});
test("a normal sign-up still works, once", async () => {
  const body = { email: "new@person.test", password: "longenough1" };
  assert.equal((await signup(post(body))).status, 200);
  assert.equal(db.app_users[0].subscription_tier, "free");
  assert.notEqual(db.app_users[0].password_hash, body.password);
  assert.equal((await signup(post(body))).status, 409);
});
