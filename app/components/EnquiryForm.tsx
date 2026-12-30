"use client";

import { useRef, useState, type FormEvent } from "react";
import { GROUP_SIZES, INTERESTS, ORG_TYPES } from "@/lib/enquiry";
import { track } from "./track";

const FIELD =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500";
const LABEL = "block text-sm font-medium text-slate-200 mb-1";

type Props = {
  heading: string;
  intro: string;
  button: string;
  /** Pre-selected answers for the page the form sits on. */
  orgType?: (typeof ORG_TYPES)[number];
  interest?: (typeof INTERESTS)[number];
};

// Enquiry form for universities, coaches and organisations.
export default function EnquiryForm({ heading, intro, button, orgType, interest }: Props) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  // Set at once, unlike state, so a fast double click can't send twice.
  const sending = useRef(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    const page = window.location.pathname;
    const data = { ...Object.fromEntries(new FormData(e.currentTarget)), page } as Record<string, unknown>;
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out?.error || "");
      track("enquiry_submitted", { org_type: String(data.orgType), interest: String(data.interest), page });
      setState("sent");
    } catch (err) {
      setError(
        (err instanceof Error && err.message !== "Failed to fetch" && err.message) ||
          "That didn't send. Please try again, or email ghostaicorp@gmail.com."
      );
      setState("idle");
    } finally {
      sending.current = false;
    }
  };

  return (
    <section id="enquire" className="scroll-mt-20 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-5 sm:p-7">
      {state === "sent" ? (
        <div role="status" className="py-6 text-center">
          <h2 className="text-2xl font-bold mb-2">Thanks, your enquiry is in</h2>
          <p className="text-slate-300">
            I&apos;ll reply by email myself, usually within 2 working days. A short confirmation should reach you shortly;
            if you don&apos;t see it, check your spam folder. Manjot, founder
          </p>
        </div>
      ) : (
        <>
          <h2 className="text-2xl font-bold mb-2">{heading}</h2>
          <p className="text-slate-300 mb-6">{intro}</p>
          <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="eq-name" className={LABEL}>Your name</label>
              <input id="eq-name" name="name" required maxLength={100} autoComplete="name" className={FIELD} />
            </div>
            <div>
              <label htmlFor="eq-email" className={LABEL}>Work email</label>
              <input id="eq-email" name="email" type="email" required maxLength={254} autoComplete="email" className={FIELD} />
            </div>
            <div>
              <label htmlFor="eq-org" className={LABEL}>Organisation</label>
              <input id="eq-org" name="organisation" required maxLength={150} autoComplete="organization" className={FIELD} />
            </div>
            <div>
              <label htmlFor="eq-type" className={LABEL}>Type of organisation</label>
              <select id="eq-type" name="orgType" required defaultValue={orgType || ""} className={FIELD}>
                <option value="" disabled>Choose one</option>
                {ORG_TYPES.map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="eq-size" className={LABEL}>
                How many people? <span className="text-slate-400">(optional)</span>
              </label>
              <select id="eq-size" name="groupSize" defaultValue="" className={FIELD}>
                <option value="">Choose one</option>
                {GROUP_SIZES.map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="eq-interest" className={LABEL}>Interested in</label>
              <select id="eq-interest" name="interest" required defaultValue={interest || ""} className={FIELD}>
                <option value="" disabled>Choose one</option>
                {INTERESTS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="eq-message" className={LABEL}>
                Anything else? <span className="text-slate-400">(optional)</span>
              </label>
              <textarea id="eq-message" name="message" rows={4} maxLength={2000} className={FIELD} />
            </div>
            {/* Trap for bots: hidden from people and screen readers. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="eq-website">Leave this empty</label>
              <input id="eq-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="sm:col-span-2">
              {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}
              <button
                type="submit"
                disabled={state === "sending"}
                className="w-full sm:w-auto rounded-xl bg-sky-500 hover:bg-sky-400 px-6 py-3 font-semibold text-slate-950 transition disabled:opacity-70"
              >
                {state === "sending" ? "Sending..." : button}
              </button>
              <p className="mt-3 text-xs text-slate-400">
                Your details are only used to answer your enquiry. Please don&apos;t include anyone&apos;s CV or personal
                details.{" "}
                <a href="/privacy" className="text-sky-400 hover:text-sky-300 underline">Privacy policy</a>
              </p>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
