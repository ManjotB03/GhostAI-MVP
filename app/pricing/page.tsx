"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import SimplePageShell from "../components/SimplePageShell";
import { track, trackCheckout } from "../components/track";

// Four clear choices. Pro/Ultimate subscriptions are hidden for new visitors
// (existing subscribers keep them and can manage them via Manage Billing).

function Tick() {
  return <span className="text-sky-400 shrink-0">✓</span>;
}

// Only what the app does today. Keep in step with lib/limits.ts and the ghost route.
const COMPARE = [
  { what: "Messages a day that use your CV", free: "5", pass: "22" },
  { what: "Interview practice with feedback on your answers", free: "No", pass: "Yes" },
  { what: "CV tailoring, match score and honesty check", free: "Yes", pass: "Yes" },
  { what: "Cover letters and interview prep notes for a saved job", free: "Yes", pass: "Yes" },
  { what: "Application tracker and follow-up reminders", free: "Unlimited", pass: "Unlimited" },
  { what: "Renews automatically", free: "-", pass: "No" },
];

const FAQS = [
  {
    q: "Can I use GhostAI for free?",
    a: "Yes. The free plan includes 10 AI requests a day, CV feedback, a match score and unlimited application tracking. The ATS checker works without an account at all.",
  },
  {
    q: "What counts as an AI request?",
    a: "A message that uses your CV counts as 2, and one without it counts as 1. So the free plan covers 5 CV requests a day, and the Job Hunt Pass covers 22. The ATS checker doesn't use any, and neither does saving or updating applications.",
  },
  {
    q: "Why one-off passes instead of a subscription?",
    a: "A job hunt has an end. The Job Hunt Pass covers 90 days with no renewal, so there's nothing to remember to cancel once you're hired.",
  },
  {
    q: "What's the difference between the Job Hunt Pass and the CV Rewrite?",
    a: "The pass gives you GhostAI Pro to tailor CVs yourself. The CV Rewrite is done for you by a person, with a video walkthrough in 48 hours, and includes lifetime access.",
  },
  {
    q: "Will GhostAI add skills I don't have?",
    a: "It's told not to, but AI can still go too far. So after every rewrite GhostAI compares the result with your original CV and flags anything new for you to confirm or remove. The check can miss things, so read every line before you send it.",
  },
  {
    q: "Does GhostAI guarantee interviews?",
    a: "No. It helps you send stronger, better-tailored applications and keep track of them, but no tool can guarantee interviews or job offers.",
  },
  {
    q: "Can I get a refund?",
    a: "Yes, a full refund on your first payment if you ask within 14 days.",
  },
];

export default function PricingPage() {
  const { data: session, status } = useSession();
  const [passLoading, setPassLoading] = useState(false);
  // Only show the Lifetime card while the founding sale is actually open.
  const [lifetimeOpen, setLifetimeOpen] = useState(false);

  // The signed-in user's current plan, so we don't sell them what they already have.
  const [plan, setPlan] = useState<{ key: string; name: string; endsAt: string | null } | null>(null);
  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/account")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPlan(d?.plan || null))
      .catch(() => setPlan(null));
  }, [status]);
  const hasPassAccess = !!plan && ["owner", "pass", "lifetime", "pro", "ultimate"].includes(plan.key);
  const endsOn = plan?.endsAt
    ? new Date(plan.endsAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })
    : "";

  useEffect(() => {
    fetch("/api/lifetime")
      .then((r) => r.json())
      .then((d) => setLifetimeOpen(Boolean(d?.open)))
      .catch(() => setLifetimeOpen(false));
  }, []);

  const handleJobHuntPass = async () => {
    if (status === "loading") return;
    track("upgrade_clicked", { from: "pricing", signed_in: !!session?.user?.email });
    if (!session?.user?.email) {
      // Bring them back to the pass itself, not the top of the page.
      window.location.href = `/signup?next=${encodeURIComponent("/pricing#one-off")}`;
      return;
    }
    try {
      setPassLoading(true);
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "job-hunt-pass" }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.url) {
        trackCheckout("job-hunt-pass", 19);
        window.location.href = data.url;
        return;
      }
      alert(data?.message || data?.error || "Checkout failed");
    } catch (err: any) {
      alert(err?.message || "Checkout error");
    } finally {
      setPassLoading(false);
    }
  };

  const handleManageBilling = async () => {
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || data?.message || "Could not open billing portal");
        return;
      }
      if (data?.url) window.location.href = data.url;
    } catch (err: any) {
      alert(err?.message || "Portal error");
    }
  };

  return (
    <SimplePageShell>
      <div className="max-w-6xl mx-auto px-5 sm:px-6 pt-14 pb-20 text-center">
        <p className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-4 py-1 text-sm font-medium text-sky-300 mb-4">
          Start free. Pay once when you need more.
        </p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-4">Pricing</h1>
        <p className="text-slate-300 max-w-2xl mx-auto mb-3">
          Tailor your CV to every job and track every application. No subscription to remember to cancel.
        </p>
        <p className="text-slate-500 text-sm mb-10">Prices in GBP; checkout shows your local currency. 14-day full refund.</p>

        {plan && (
          <div className="mx-auto mb-10 max-w-2xl rounded-xl border border-sky-500/30 bg-sky-500/10 px-5 py-4 text-sm text-slate-200">
            <span className="text-slate-400">Your plan: </span>
            <strong className="text-white">{plan.name}</strong>
            {plan.key === "owner" && <> · everything is unlocked, so you don&apos;t need to buy anything.</>}
            {plan.key === "pass" && endsOn && <> · active until {endsOn}.</>}
            {plan.key === "lifetime" && <> · never expires.</>}
            {plan.key === "pass_ended" && endsOn && <> · your Job Hunt Pass ended on {endsOn}.</>}{" "}
            <Link href="/account" className="text-sky-300 hover:text-sky-200 whitespace-nowrap">
              View account
            </Link>
          </div>
        )}

        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-5 text-left ${
            lifetimeOpen ? "lg:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          {/* FREE */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col">
            <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">Try it</p>
            <h2 className="text-2xl font-bold mb-1">Free</h2>
            <p className="text-4xl font-extrabold mb-1">£0</p>
            <p className="text-slate-400 text-sm mb-5">No card needed</p>
            <ul className="space-y-2.5 text-slate-300 text-sm mb-6 flex-1">
              <li className="flex gap-2"><Tick />10 AI requests a day</li>
              <li className="flex gap-2"><Tick />CV feedback, match score, rewrites</li>
              <li className="flex gap-2"><Tick />Flags anything added that isn&apos;t in your CV</li>
              <li className="flex gap-2"><Tick />Unlimited application tracking</li>
              <li className="flex gap-2"><Tick />Free ATS checker</li>
            </ul>
            <Link
              href={session?.user?.email ? "/ghost" : "/signup"}
              className="block w-full py-3 text-center rounded-lg border border-slate-600 hover:bg-slate-800 font-semibold transition"
            >
              {session?.user?.email ? "Open GhostAI" : "Start free"}
            </Link>
          </div>

          {/* JOB HUNT PASS */}
          <div id="one-off" className="relative rounded-2xl border border-sky-500/50 bg-slate-900/60 p-6 flex flex-col shadow-xl shadow-sky-500/10 scroll-mt-24">
            <span className="absolute -top-3 left-6 rounded-full bg-sky-500 px-3 py-0.5 text-xs font-semibold text-slate-950">
              Most popular
            </span>
            <p className="text-xs uppercase tracking-wider text-sky-300 mb-2">One job hunt</p>
            <h2 className="text-2xl font-bold mb-1">Job Hunt Pass</h2>
            <p className="text-4xl font-extrabold mb-1">£19</p>
            <p className="text-slate-400 text-sm mb-5">One payment · 90 days · no renewal</p>
            <ul className="space-y-2.5 text-slate-300 text-sm mb-6 flex-1">
              <li className="flex gap-2"><Tick />Practise interview answers and get feedback based on your CV</li>
              <li className="flex gap-2"><Tick />Tailor your CV and write a cover letter for several jobs in one day</li>
              <li className="flex gap-2"><Tick />45 AI requests a day instead of 10</li>
              <li className="flex gap-2"><Tick />Everything in Free</li>
            </ul>
            {hasPassAccess ? (
              <div className="w-full py-3 rounded-lg border border-sky-500/40 bg-sky-500/10 text-center text-sky-200 font-semibold">
                {plan?.key === "pass" ? "You have this" : "Included in your plan"}
              </div>
            ) : (
              <button
                onClick={handleJobHuntPass}
                disabled={passLoading}
                className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition disabled:opacity-70"
              >
                {passLoading ? "Opening checkout..." : "Get the Job Hunt Pass"}
              </button>
            )}
          </div>

          {/* LIFETIME (only while the founding sale is open) */}
          {lifetimeOpen && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col">
            <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">Founding members</p>
            <h2 className="text-2xl font-bold mb-1">Lifetime</h2>
            <p className="text-4xl font-extrabold mb-1">£49</p>
            <p className="text-slate-400 text-sm mb-5">One payment · Pro forever · limited spots</p>
            <ul className="space-y-2.5 text-slate-300 text-sm mb-6 flex-1">
              <li className="flex gap-2"><Tick />Everything in the Job Hunt Pass</li>
              <li className="flex gap-2"><Tick />Covers every future job hunt</li>
              <li className="flex gap-2"><Tick />Only during the founding sale</li>
            </ul>
            <Link
              href="/lifetime"
              className="block w-full py-3 text-center rounded-lg border border-slate-600 hover:bg-slate-800 font-semibold transition"
            >
              See the Lifetime Pass
            </Link>
          </div>
          )}

          {/* CV REWRITE */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col">
            <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">Done for you</p>
            <h2 className="text-2xl font-bold mb-1">CV Rewrite</h2>
            <p className="text-4xl font-extrabold mb-1">£49</p>
            <p className="text-slate-400 text-sm mb-5">By a person · back in 48 hours</p>
            <ul className="space-y-2.5 text-slate-300 text-sm mb-6 flex-1">
              <li className="flex gap-2"><Tick />CV rewritten for your target role</li>
              <li className="flex gap-2"><Tick />5-minute video walkthrough</li>
              <li className="flex gap-2"><Tick />Includes lifetime GhostAI access</li>
            </ul>
            <Link
              href="/cv-rewrite"
              className="block w-full py-3 text-center rounded-lg border border-slate-600 hover:bg-slate-800 font-semibold transition"
            >
              See CV Rewrite
            </Link>
          </div>
        </div>

        {session?.user?.email && (
          <p className="mt-8 text-sm text-slate-400">
            Already subscribed?{" "}
            <button onClick={handleManageBilling} className="text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline">
              Manage billing
            </button>
          </p>
        )}

        {/* What the pass adds */}
        <div className="mt-16 text-left max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-3">What does the pass add?</h2>
          <p className="text-center text-slate-300 mb-6">
            Free is plenty for a few careful applications at a time. The pass is for weeks when you&apos;re applying to a
            lot, or have an interview coming up.
          </p>
          <div className="overflow-hidden rounded-2xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-900/80 text-left">
                <tr>
                  <th scope="col" className="p-3 sm:p-4 font-semibold"><span className="sr-only">Feature</span></th>
                  <th scope="col" className="p-3 sm:p-4 font-semibold">Free</th>
                  <th scope="col" className="p-3 sm:p-4 font-semibold text-sky-300">Job Hunt Pass</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.what} className="border-t border-slate-800">
                    <th scope="row" className="p-3 sm:p-4 text-left font-normal text-slate-300">{r.what}</th>
                    <td className="p-3 sm:p-4 text-slate-300">{r.free}</td>
                    <td className="p-3 sm:p-4 text-white">{r.pass}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ */}
        <div className="mt-16 text-left max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-8">Common pricing questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {FAQS.map((f) => (
              <div key={f.q} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                <h3 className="text-lg font-semibold mb-2">{f.q}</h3>
                <p className="text-slate-300 text-sm leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-12 text-sm text-slate-400">
          Buying for a group?{" "}
          <Link href="/for-universities" className="text-sky-400 hover:text-sky-300">Universities</Link> ·{" "}
          <Link href="/for-organisations" className="text-sky-400 hover:text-sky-300">Organisations</Link>
        </p>
        <p className="mt-4 text-sm text-slate-500">
          Not ready yet?{" "}
          <Link href="/ats-cv-checker" className="text-sky-400 hover:text-sky-300">
            Try the free ATS checker →
          </Link>{" "}
          · See our <Link href="/refunds" className="text-sky-400 hover:text-sky-300">Refund Policy</Link>
        </p>
      </div>
    </SimplePageShell>
  );
}
