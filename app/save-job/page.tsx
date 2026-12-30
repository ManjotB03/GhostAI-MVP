"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { bookmarkletCode } from "@/lib/bookmarklet";
import { track } from "../components/track";

// Two jobs in one page:
// 1. Opened by the "Save to GhostAI" bookmark (window.opener set): receive the
//    job details from the job page, let the user check them, save to tracker.
// 2. Opened directly: show how to add the bookmark button.

type Job = { url: string; title: string; company: string; description: string };
const PENDING_KEY = "ghostai_pending_job";

function clean(v: unknown, max: number) {
  return typeof v === "string" ? v.slice(0, max) : "";
}

export default function SaveJobPage() {
  const { status: authStatus } = useSession();
  const [popup, setPopup] = useState<boolean | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [status, setStatus] = useState<"saved" | "applied">("saved");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [waitedOut, setWaitedOut] = useState(false);
  const linkRef = useRef<HTMLAnchorElement | null>(null);

  // Popup mode: ask the job page for the details and accept them once.
  useEffect(() => {
    const isPopup = !!window.opener;
    setPopup(isPopup);

    try {
      const raw = sessionStorage.getItem(PENDING_KEY);
      if (raw) setJob(JSON.parse(raw));
    } catch {}

    if (!isPopup) return;

    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.opener) return;
      const d = e.data;
      if (!d || d.type !== "ghostai-job") return;
      const next: Job = {
        url: /^https?:\/\//i.test(String(d.url || "")) ? clean(d.url, 1000) : "",
        title: clean(d.title, 200),
        company: clean(d.company, 120),
        description: clean(d.description, 12000),
      };
      setJob(next);
      try {
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(next));
      } catch {}
    };
    window.addEventListener("message", onMessage);

    let tries = 0;
    const ping = setInterval(() => {
      tries++;
      try {
        window.opener?.postMessage({ type: "ghostai-ready" }, "*");
      } catch {}
      if (tries >= 12) {
        clearInterval(ping);
        setWaitedOut(true);
      }
    }, 400);

    return () => {
      window.removeEventListener("message", onMessage);
      clearInterval(ping);
    };
  }, []);

  // Set the bookmark's javascript: link via the DOM (React won't render it as an href).
  useEffect(() => {
    if (linkRef.current) linkRef.current.setAttribute("href", bookmarkletCode(window.location.origin));
  }, [popup]);

  const save = async () => {
    if (!job || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleTitle: job.title.trim() || null,
          company: job.company.trim() || null,
          jobDescription: job.description.trim() || null,
          jobUrl: job.url || null,
          status,
        }),
      });
      if (!res.ok) throw new Error();
      setDone(true);
      track("application_saved", { from: "bookmark" });
      try {
        sessionStorage.removeItem(PENDING_KEY);
      } catch {}
    } catch {
      setError("Couldn't save right now. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const input = "w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500";

  // ---- Setup view (opened directly, no pending job) ----
  if (popup === false && !job) {
    return (
      <main className="min-h-screen bg-slate-950 text-white px-6 py-14">
        <div className="max-w-xl mx-auto">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-sky-400 mb-3">Save jobs from any site</p>
          <h1 className="text-3xl font-extrabold tracking-tight mb-4">Add the &quot;Save to GhostAI&quot; button</h1>
          <p className="text-slate-300 mb-8">
            One click on any job ad (LinkedIn, Indeed, company career pages) adds it to your tracker with the
            title, company, description and link. No extension to install.
          </p>

          <ol className="space-y-5 mb-10">
            <li className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500 text-slate-950 text-sm font-bold">1</span>
              <div>
                <p className="font-medium mb-3">Drag this button onto your bookmarks bar:</p>
                <a
                  ref={linkRef}
                  onClick={(e) => {
                    e.preventDefault();
                    alert("Drag this button to your bookmarks bar, then click it when you're on a job ad.");
                  }}
                  className="inline-block cursor-grab rounded-xl bg-sky-500 px-5 py-3 font-semibold text-slate-950 shadow-lg shadow-sky-500/25"
                >
                  + Save to GhostAI
                </a>
                <p className="text-xs text-slate-500 mt-3">
                  Can&apos;t see your bookmarks bar? Press Ctrl+Shift+B (Windows) or Cmd+Shift+B (Mac).
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500 text-slate-950 text-sm font-bold">2</span>
              <p className="font-medium pt-0.5">Open any job ad and click &quot;Save to GhostAI&quot; in your bookmarks bar.</p>
            </li>
            <li className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500 text-slate-950 text-sm font-bold">3</span>
              <p className="font-medium pt-0.5">Check the details in the small window and press Save. Done.</p>
            </li>
          </ol>

          <p className="text-sm text-slate-400 mb-8">
            Tip: if a site&apos;s description doesn&apos;t come through, highlight the job description text first, then
            click the button.
          </p>
          <Link href="/applications" className="text-sky-400 hover:text-sky-300">← Back to my tracker</Link>
        </div>
      </main>
    );
  }

  // ---- Popup view ----
  return (
    <main className="min-h-screen bg-slate-950 text-white px-5 py-6">
      <div className="max-w-md mx-auto">
        <h1 className="text-xl font-bold mb-4">Save to GhostAI</h1>

        {authStatus === "unauthenticated" ? (
          <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
            <p className="mb-3 text-slate-200">Sign in to save this job to your tracker.</p>
            <Link href="/login?next=/save-job" className="inline-block rounded-lg bg-sky-500 px-4 py-2 font-semibold text-slate-950">
              Sign in
            </Link>
            <p className="text-xs text-slate-500 mt-3">The job details will still be here when you come back.</p>
          </div>
        ) : done ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <p className="font-semibold text-emerald-300 mb-1">✓ Saved to your tracker</p>
            <p className="text-sm text-slate-300 mb-4">Want GhostAI to tailor your CV for it? Open it from your tracker.</p>
            <div className="flex gap-3">
              <a href="/applications" target="_blank" rel="noopener" className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950">
                Open tracker
              </a>
              <button onClick={() => window.close()} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">
                Close
              </button>
            </div>
          </div>
        ) : !job ? (
          <p className="text-slate-300">
            {waitedOut
              ? "We didn't receive the job details. Go back to the job ad and click “Save to GhostAI” again."
              : "Getting the job details..."}
          </p>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400">Role</label>
              <input className={input} value={job.title} onChange={(e) => setJob({ ...job, title: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-slate-400">Company</label>
              <input className={input} value={job.company} onChange={(e) => setJob({ ...job, company: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-slate-400">Job description</label>
              <textarea
                className={`${input} min-h-[180px]`}
                value={job.description}
                onChange={(e) => setJob({ ...job, description: e.target.value })}
                placeholder="Paste the job description if it didn't come through"
              />
            </div>
            {job.url && <p className="text-xs text-slate-500 truncate">Link: {job.url}</p>}
            <div className="flex items-center gap-3">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "saved" | "applied")}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white"
              >
                <option value="saved">Saved (not applied yet)</option>
                <option value="applied">Already applied</option>
              </select>
              <button
                onClick={save}
                disabled={saving || (!job.title.trim() && !job.company.trim())}
                className="flex-1 rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
            {error && <p className="text-sm text-red-300">{error}</p>}
          </div>
        )}
      </div>
    </main>
  );
}
