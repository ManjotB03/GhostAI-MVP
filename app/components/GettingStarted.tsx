"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Three-step checklist for new users. The tracker is what brings people back,
// so this nudges them from "tailor a CV" to "save it" to "mark it applied"
// (which starts the 7-day follow-up check-in). Hidden once done or dismissed.
const DISMISS_KEY = "ghostai_onboarding_dismissed";

export default function GettingStarted({
  tailored,
  savedNow,
}: {
  tailored: boolean;
  savedNow: boolean;
}) {
  const [apps, setApps] = useState<{ status: string }[] | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/applications")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setApps(Array.isArray(d?.applications) ? d.applications : []))
      .catch(() => setApps([]));
  }, [savedNow]);

  if (dismissed || apps === null) return null;

  const saved = savedNow || apps.length > 0;
  const applied = apps.some((a) => a.status && a.status !== "saved");
  const steps = [
    { done: tailored || saved, title: "Tailor your CV to a job", hint: "Attach your CV, paste the job ad, press send." },
    { done: saved, title: "Save it as an application", hint: "Click \"Save as application\" under your tailored CV." },
    {
      done: applied,
      title: "Mark it as applied",
      hint: "In the tracker. GhostAI checks in after 7 days if you haven't heard back.",
      link: "/applications",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <div className="w-full max-w-xl mb-6 rounded-2xl border border-slate-700 bg-slate-900/60 p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="font-semibold">Get started · {doneCount}/3</p>
          <p className="text-sm text-slate-400">Three steps to a job search you can actually track.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(DISMISS_KEY, "1");
            } catch {}
            setDismissed(true);
          }}
          className="text-xs text-slate-500 hover:text-slate-300"
        >
          Hide
        </button>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-800 mb-4 overflow-hidden">
        <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${(doneCount / 3) * 100}%` }} />
      </div>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                s.done ? "bg-sky-500 text-slate-950" : "bg-slate-800 text-slate-400"
              }`}
            >
              {s.done ? "✓" : i + 1}
            </span>
            <div>
              <p className={`text-sm font-medium ${s.done ? "text-slate-500 line-through" : "text-white"}`}>
                {s.link && !s.done ? (
                  <Link href={s.link} className="hover:text-sky-300">
                    {s.title} →
                  </Link>
                ) : (
                  s.title
                )}
              </p>
              {!s.done && <p className="text-xs text-slate-400">{s.hint}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
