"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";

type Plan = {
  key: string;
  name: string;
  aiPerDay: number | null;
  interviewMock: boolean;
  endsAt: string | null;
};

function niceDate(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

export default function AccountPage() {
  const { data: session, status } = useSession();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const email = session?.user?.email || "";

  const [plan, setPlan] = useState<Plan | null>(null);
  const [usedToday, setUsedToday] = useState(0);
  const [planError, setPlanError] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/account")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setPlan(d.plan);
        setUsedToday(Number(d.usedToday) || 0);
      })
      .catch(() => setPlanError(true));
  }, [status]);

  const paid = plan ? plan.key !== "free" && plan.key !== "pass_ended" : false;

  async function deleteAccount() {
    setError("");
    setDeleting(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Something went wrong. Please try again.");
        setDeleting(false);
        return;
      }
      // Clear what GhostAI keeps in this browser (CV text, chat drafts).
      try {
        Object.keys(localStorage)
          .filter((k) => k.toLowerCase().includes("ghost"))
          .forEach((k) => localStorage.removeItem(k));
      } catch {}
      await signOut({ callbackUrl: "/" });
    } catch {
      setError("Something went wrong. Please try again.");
      setDeleting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="max-w-2xl mx-auto px-5 py-10">
        <div className="flex items-center justify-between mb-8">
          <Link href="/ghost" className="text-sm text-sky-400 hover:text-sky-300">
            ← Back to GhostAI
          </Link>
          {email && (
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="text-sm text-slate-300 border border-slate-700 rounded-lg px-3 py-1.5 hover:bg-slate-900 transition"
            >
              Log out
            </button>
          )}
        </div>

        <h1 className="text-3xl font-bold mb-2">Your account</h1>

        {status === "loading" && <p className="text-slate-400">Loading…</p>}

        {status === "unauthenticated" && (
          <p className="text-slate-300">
            Please <Link href="/login?next=/account" className="text-sky-400 hover:text-sky-300">log in</Link> to manage your account.
          </p>
        )}

        {status === "authenticated" && (
          <>
            <p className="text-slate-400 mb-8">
              Signed in as <span className="text-slate-200">{email}</span>
            </p>

            <section className="rounded-2xl border border-sky-500/30 bg-slate-900/60 p-6 mb-6">
              <h2 className="text-lg font-semibold mb-3">Your plan</h2>
              {!plan && !planError && <p className="text-sm text-slate-400">Loading your plan…</p>}
              {planError && (
                <p className="text-sm text-slate-400">We couldn&apos;t load your plan just now. Please refresh the page.</p>
              )}
              {plan && (
                <>
                  <div className="flex flex-wrap items-center gap-3 mb-4">
                    <span
                      className={`rounded-full px-3 py-1 text-sm font-semibold ${
                        paid ? "bg-sky-500 text-slate-950" : "bg-slate-800 text-slate-200"
                      }`}
                    >
                      {plan.name}
                    </span>
                    {plan.key === "owner" && (
                      <span className="text-sm text-slate-300">Everything is unlocked. You never need to buy a plan.</span>
                    )}
                    {plan.key === "pass" && plan.endsAt && (
                      <span className="text-sm text-slate-300">Active until {niceDate(plan.endsAt)}</span>
                    )}
                    {plan.key === "pass_ended" && plan.endsAt && (
                      <span className="text-sm text-slate-400">Your Job Hunt Pass ended on {niceDate(plan.endsAt)}</span>
                    )}
                    {plan.key === "lifetime" && <span className="text-sm text-slate-300">Never expires</span>}
                  </div>
                  <ul className="text-sm text-slate-300 space-y-1.5 mb-4">
                    <li>
                      AI requests:{" "}
                      <span className="text-white font-medium">
                        {plan.aiPerDay === null
                          ? "unlimited"
                          : `${Math.min(usedToday, plan.aiPerDay)} of ${plan.aiPerDay} used today`}
                      </span>
                    </li>
                    <li>
                      Interview mock mode:{" "}
                      <span className="text-white font-medium">{plan.interviewMock ? "included" : "not included"}</span>
                    </li>
                    <li>
                      Application tracking: <span className="text-white font-medium">unlimited</span>
                    </li>
                  </ul>
                  {!paid && (
                    <Link
                      href="/pricing"
                      className="inline-block rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition"
                    >
                      See plans
                    </Link>
                  )}
                </>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 mb-6">
              <h2 className="text-lg font-semibold mb-2">Your data</h2>
              <p className="text-sm text-slate-400">
                Uploaded files are never stored. Your CV text is kept in this browser unless you choose
                &quot;Save to my account&quot;. Nothing you enter is used to train AI models. Read the{" "}
                <Link href="/privacy" className="text-sky-400 hover:text-sky-300">privacy policy</Link>.
              </p>
            </section>

            <section className="rounded-2xl border border-red-900/60 bg-red-950/20 p-6">
              <h2 className="text-lg font-semibold text-red-300 mb-2">Delete my account</h2>
              <p className="text-sm text-slate-300 mb-3">This permanently deletes:</p>
              <ul className="text-sm text-slate-300 list-disc pl-5 space-y-1 mb-4">
                <li>your login and account</li>
                <li>every application in your tracker, including saved tailored CVs</li>
                <li>your chat history and any CV saved to your account</li>
                <li>your follow-up reminders and email-list entries</li>
              </ul>
              <p className="text-sm text-slate-400 mb-4">
                If you have a subscription, it&apos;s cancelled straight away. Payment records stay with our
                payment provider, Stripe, as the law requires. This can&apos;t be undone.
              </p>

              <label htmlFor="confirm-delete" className="block text-sm text-slate-300 mb-2">
                Type <span className="font-mono font-semibold text-white">DELETE</span> to confirm
              </label>
              <input
                id="confirm-delete"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                autoComplete="off"
                className="w-full max-w-xs rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-white outline-none focus:border-red-500 mb-4"
              />

              {error && <p className="text-sm text-red-300 mb-3">{error}</p>}

              <button
                type="button"
                onClick={deleteAccount}
                disabled={confirmText.trim() !== "DELETE" || deleting}
                className="rounded-lg bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2 text-sm font-semibold transition"
              >
                {deleting ? "Deleting…" : "Permanently delete my account"}
              </button>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
