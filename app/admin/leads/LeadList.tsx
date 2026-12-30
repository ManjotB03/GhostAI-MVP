"use client";

import { useState } from "react";
import { LEAD_STATUSES, NOTES_MAX, type LeadStatus } from "@/lib/leads";

export type Lead = {
  id: string;
  email: string;
  createdAt: string;
  name: string;
  organisation: string;
  orgType: string;
  groupSize: string;
  interest: string;
  message: string;
  page: string;
  status: LeadStatus;
  notes: string;
  statusChangedAt: string | null;
};

const nice = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });

export default function LeadList({ initial }: { initial: Lead[] }) {
  const [leads, setLeads] = useState(initial);
  const [filter, setFilter] = useState<LeadStatus | "ALL">("ALL");
  // One short message per lead: "Saved" or what went wrong.
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});

  const save = async (id: string, change: { status?: LeadStatus; notes?: string }) => {
    const say = (ok: boolean, text: string) => setMsg((m) => ({ ...m, [id]: { ok, text } }));
    say(true, "Saving...");
    try {
      const res = await fetch(`/api/admin/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      // Shown only after the server has it.
      setLeads((all) =>
        all.map((l) => (l.id === id ? { ...l, ...change, statusChangedAt: out.statusChangedAt ?? l.statusChangedAt } : l))
      );
      say(true, "Saved");
    } catch {
      say(false, "Not saved. Check you're logged in, then try again.");
    }
  };

  if (!leads.length) {
    return (
      <p className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center text-slate-300">
        No enquiries yet. New ones appear here and in your inbox.
      </p>
    );
  }

  const shown = leads.filter((l) => filter === "ALL" || l.status === filter);

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Filter by status">
        {(["ALL", ...LEAD_STATUSES] as const).map((s) => {
          const count = s === "ALL" ? leads.length : leads.filter((l) => l.status === s).length;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${
                filter === s ? "border-sky-500 bg-sky-500/15 text-sky-200" : "border-slate-700 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {nice(s)} {count}
            </button>
          );
        })}
      </div>

      {!shown.length && <p className="text-slate-400">None with this status.</p>}

      <ul className="space-y-4">
        {shown.map((l) => (
          <li key={l.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold break-words">{l.organisation}</h2>
                <p className="text-sm text-slate-300 break-words">
                  {l.name} ·{" "}
                  <a href={`mailto:${l.email}`} className="text-sky-400 hover:text-sky-300 underline break-all">{l.email}</a>
                </p>
              </div>
              <label className="text-sm text-slate-400 shrink-0">
                <span className="sr-only">Status for {l.organisation}</span>
                <select
                  value={l.status}
                  onChange={(e) => save(l.id, { status: e.target.value as LeadStatus })}
                  className="w-full sm:w-auto rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                >
                  {LEAD_STATUSES.map((s) => <option key={s} value={s}>{nice(s)}</option>)}
                </select>
              </label>
            </div>

            <p className="text-sm text-slate-400 mb-3">
              {[l.orgType, l.interest, l.groupSize && `${l.groupSize} people`, l.page && `from ${l.page}`]
                .filter(Boolean)
                .join(" · ")}
              <br />
              Received {day(l.createdAt)}
              {l.statusChangedAt && <> · status changed {day(l.statusChangedAt)}</>}
            </p>

            {l.message && <p className="mb-4 whitespace-pre-wrap break-words text-slate-200">{l.message}</p>}

            <label htmlFor={`notes-${l.id}`} className="block text-sm text-slate-400 mb-1">
              Notes (only you see these)
            </label>
            <textarea
              id={`notes-${l.id}`}
              defaultValue={l.notes}
              rows={2}
              maxLength={NOTES_MAX}
              placeholder="Next step and date"
              onBlur={(e) => {
                if (e.target.value !== l.notes) save(l.id, { notes: e.target.value });
              }}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
            <p role="status" className={`mt-1 min-h-5 text-sm ${msg[l.id]?.ok === false ? "text-red-300" : "text-emerald-300"}`}>
              {msg[l.id]?.text}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
