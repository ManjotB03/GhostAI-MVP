import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { trackCheckout, trackPurchase } from "../app/components/track.ts";
import { nextPath } from "../lib/nextPath.ts";

let events, store;
beforeEach(() => {
  events = [];
  store = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k),
  };
  globalThis.window = { gtag: (_, name, params) => events.push([name, params]), location: { search: "" } };
});

test("a purchase counts once, even if the success page is refreshed", () => {
  trackCheckout("job-hunt-pass", 19);
  trackPurchase("job-hunt-pass");
  trackPurchase("job-hunt-pass");
  assert.deepEqual(events.map((e) => e[0]), ["begin_checkout", "purchase"]);
});
test("opening the success page without a checkout counts nothing", () => {
  trackPurchase("cv-rewrite");
  trackCheckout("job-hunt-pass", 19);
  trackPurchase("cv-rewrite");
  trackPurchase(null);
  assert.equal(events.filter((e) => e[0] === "purchase").length, 0);
});
test("after logging in, people can only be sent to a page on this site", () => {
  const go = (next) => ((window.location.search = `?next=${encodeURIComponent(next)}`), nextPath());
  assert.equal(go("/pricing#one-off"), "/pricing#one-off");
  assert.equal(go("/cv-rewrite"), "/cv-rewrite");
  for (const bad of ["//evil.test", "https://evil.test", "/\\evil.test", "/x#//evil.test", "javascript:alert(1)"]) assert.equal(go(bad), "/ghost");
});
