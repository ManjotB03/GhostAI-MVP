"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession, signOut } from "next-auth/react";
import { downloadPdf, downloadWord } from "@/lib/exportDoc";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { track } from "../components/track";

type Status = "saved" | "applied" | "interview" | "offer" | "rejected" | "no_response";

type Application = {
  id: string;
  company: string | null;
  role_title: string | null;
  job_description: string | null;
  status: Status;
  match_score: number | null;
  cv_version: string | null;
  notes: string | null;
  job_url?: string | null;
  applied_at: string | null;
  last_prompted_at: string | null;
  created_at: string;
};

const STATUSES: { key: Status; label: string; accent: string }[] = [
  { key: "saved", label: "Saved", accent: "border-slate-600" },
  { key: "applied", label: "Applied", accent: "border-sky-500/50" },
  { key: "interview", label: "Interview", accent: "border-indigo-500/50" },
  { key: "offer", label: "Offer", accent: "border-emerald-500/50" },
  { key: "rejected", label: "Rejected", accent: "border-red-500/40" },
  { key: "no_response", label: "No response", accent: "border-slate-700" },
];

const STATUS_LABEL: Record<Status, string> = {
  saved: "Saved",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  no_response: "No response",
};

// How many days an application sits in "Applied" before we ask for an update.
const FOLLOW_UP_DAYS = 7;

function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return Math.floor((Date.now() - then) / (1000 * 60 * 60 * 24));
}

// Free-text notes on a card (recruiter name, interview date, salary...). Saves on blur.
function NoteField({ value, onSave }: { value: string | null; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value || "");

  useEffect(() => {
    if (!editing) setDraft(value || "");
  }, [value, editing]);

  if (!editing) {
    return value ? (
      <button
        type="button"
        onClick={() => setEditing(true)}
        title="Edit note"
        className="w-full text-left text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg px-2 py-1.5 mb-2 whitespace-pre-wrap break-words hover:border-slate-600 transition"
      >
        {value}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="text-[11px] text-slate-500 hover:text-slate-300 mb-2 transition"
      >
        + Add note
      </button>
    );
  }

  const finish = () => {
    setEditing(false);
    const next = draft.trim().slice(0, 2000);
    if (next !== (value || "")) onSave(next);
  };

  return (
    <textarea
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setDraft(value || "");
          setEditing(false);
        }
      }}
      placeholder="Recruiter, interview date, salary, next step..."
      className="w-full min-h-[70px] text-xs rounded-lg bg-slate-950 border border-sky-500 text-slate-100 px-2 py-1.5 mb-2 outline-none"
    />
  );
}

export default function ApplicationsPage() {
  const { data: session, status: authStatus } = useSession();

  const [apps, setApps] = useState<Application[]>([]);
  const [tier, setTier] = useState<string>("free");
  const [unlimited, setUnlimited] = useState(false);
  const [limit, setLimit] = useState<number | null>(null);
  const [upgradeMsg, setUpgradeMsg] = useState("");

  // One-click cover letter
  const [coverFor, setCoverFor] = useState<Application | null>(null);
  const [coverText, setCoverText] = useState("");
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverError, setCoverError] = useState("");
  // The error is today's AI limit, so an upgrade would help (it wouldn't for a failed request).
  const [coverLimit, setCoverLimit] = useState(false);
  const [coverCopied, setCoverCopied] = useState(false);
  // The same window also does interview prep for a saved application.
  const [coverKind, setCoverKind] = useState<"letter" | "prep">("letter");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAdd, setShowAdd] = useState(false);
  const [company, setCompany] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [saving, setSaving] = useState(false);
  // Job link: stored on the card, and can auto-fill the form from the job ad.
  const [jobUrl, setJobUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");

  const importFromUrl = async () => {
    const url = jobUrl.trim();
    if (!url || importing) return;
    setImporting(true);
    setImportMsg("");
    try {
      const res = await fetch("/api/job-from-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setImportMsg(data?.error || "We couldn't read that page. Paste the job description instead.");
        return;
      }
      if (data?.roleTitle) setRoleTitle(data.roleTitle);
      if (data?.company) setCompany(data.company);
      if (data?.jobDescription) setJobDescription(data.jobDescription);
      setImportMsg(
        data?.partial
          ? "Filled what we could. The description looks short, so paste the full ad if you have it."
          : "Filled from the job ad. Check it looks right."
      );
    } catch {
      setImportMsg("We couldn't read that page. Paste the job description instead.");
    } finally {
      setImporting(false);
    }
  };

  // Load applications
  useEffect(() => {
    const load = async () => {
      if (!session?.user?.email) return;
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/applications");
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setError(data?.error || "Could not load applications.");
          return;
        }
        setApps(Array.isArray(data?.applications) ? data.applications : []);
        setTier(String(data?.tier || "free"));
        setUnlimited(Boolean(data?.unlimited));
        setLimit(typeof data?.limit === "number" ? data.limit : null);
      } catch {
        setError("Could not load applications.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [session?.user?.email]);

  const grouped = useMemo(() => {
    const map: Record<Status, Application[]> = {
      saved: [],
      applied: [],
      interview: [],
      offer: [],
      rejected: [],
      no_response: [],
    };
    for (const a of apps) {
      const s = (a.status as Status) in map ? (a.status as Status) : "saved";
      map[s].push(a);
    }
    return map;
  }, [apps]);

  const addApplication = async () => {
    if (!roleTitle.trim() && !company.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: company.trim() || null,
          roleTitle: roleTitle.trim() || null,
          jobDescription: jobDescription.trim() || null,
          jobUrl: jobUrl.trim() || null,
          status: "saved",
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.application) {
        setApps((prev) => [data.application, ...prev]);
        track("application_saved", { from: "tracker" });
        setCompany("");
        setRoleTitle("");
        setJobDescription("");
        setJobUrl("");
        setImportMsg("");
        setShowAdd(false);
      } else if (res.status === 402 || data?.limitReached) {
        setShowAdd(false);
        setUpgradeMsg(
          data?.message ||
            "You've reached the free limit for tracked applications."
        );
      } else {
        setError(data?.error || "Could not add application.");
      }
    } catch {
      setError("Could not add application.");
    } finally {
      setSaving(false);
    }
  };

  // Drag and drop between columns
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<Status | null>(null);

  const updateStatus = async (id: string, newStatus: Status) => {
    const oldStatus = apps.find((a) => a.id === id)?.status;
    if (!oldStatus || oldStatus === newStatus) return;
    // optimistic
    setApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a))
    );
    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error();
      setError("");
    } catch {
      // Put the card back, so the board never shows something that wasn't saved.
      setApps((prev) => prev.map((a) => (a.id === id ? { ...a, status: oldStatus } : a)));
      setError("That change wasn't saved, so we've put it back. Please try again.");
    }
  };

  const snoozePrompt = async (id: string) => {
    const now = new Date().toISOString();
    setApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, last_prompted_at: now } : a))
    );
    try {
      await fetch(`/api/applications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastPromptedAt: now }),
      });
    } catch {
      setError("Could not save. Refresh to resync.");
    }
  };

  const saveNotes = async (id: string, notes: string) => {
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, notes: notes || null } : a)));
    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: notes || null }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setError("Could not save your note. Refresh to resync.");
    }
  };

  const deleteApplication = async (id: string) => {
    const index = apps.findIndex((a) => a.id === id);
    const removed = apps[index];
    setApps((prev) => prev.filter((a) => a.id !== id));
    try {
      const res = await fetch(`/api/applications/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setError("");
    } catch {
      if (removed) setApps((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]);
      setError("That application wasn't deleted. Please try again.");
    }
  };

  const writeCoverLetter = async (a: Application, kind: "letter" | "prep" = "letter") => {
    setCoverKind(kind);
    setCoverFor(a);
    setCoverText("");
    setCoverError("");
    setCoverLimit(false);
    setCoverCopied(false);
    setCoverLoading(true);

    const role = a.role_title || "this role";
    const company = a.company || "the company";
    const jd = (a.job_description || "").slice(0, 6000);

    const prepTask = [
      `Prepare me for an interview for the ${role} position at ${company}.`,
      "Match the spelling of the job ad (UK or US English).",
      "## Likely questions: list the 8 questions I'm most likely to be asked, based on the job description. Mix role-specific, behavioural and motivation questions.",
      "For each question, give 2-3 short bullet points I could use in my answer, drawn ONLY from experience in my CV. If my CV has nothing relevant, say so and suggest how to answer honestly. Never invent experience, numbers or employers.",
      "## Gaps to prepare for: 2-3 requirements in the job ad my CV doesn't clearly show, and how to address each honestly.",
      "## Questions to ask them: 3 thoughtful questions for the end of the interview.",
      "Use Markdown headings and bullets. Keep it scannable.",
      jd
        ? `\nJob description:\n${jd}`
        : "\nNo job description was saved, so base it on the role title.",
    ].join("\n");

    const task = kind === "prep" ? prepTask : [
      `Write a tailored cover letter for the ${role} position at ${company}.`,
      "Match the spelling of the job ad (UK or US English). Keep it under 350 words, in 3–4 short paragraphs.",
      "Open with a specific reason for applying, not 'I am writing to apply'.",
      "Use only experience that appears in my CV; do not invent achievements, numbers or employers.",
      "Mirror the most important requirements from the job description.",
      "Return only the letter, starting with 'Dear Hiring Manager,' and ending with a sign-off and [Your name].",
      jd
        ? `\nJob description:\n${jd}`
        : "\nNo job description was saved, so keep it general to the role.",
    ].join("\n");

    try {
      const res = await fetch("/api/ghost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "career",
          targetRole: role,
          task,
          docText: (a.cv_version || "").slice(0, 12000),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 402 || data?.limitReached) {
        setCoverError(
          data?.message || "You've reached today's AI limit. Upgrade for more daily requests."
        );
        setCoverLimit(tier === "free");
        if (tier === "free") track("upgrade_prompt_shown", { reason: "daily_limit", tier, from: "tracker" });
        return;
      }
      if (!res.ok || !data?.result) {
        setCoverError(`Couldn't write the ${kind === "prep" ? "interview prep" : "cover letter"} right now. Please try again.`);
        return;
      }
      setCoverText(String(data.result).trim());
    } catch {
      setCoverError(`Couldn't write the ${kind === "prep" ? "interview prep" : "cover letter"} right now. Please try again.`);
    } finally {
      setCoverLoading(false);
    }
  };

  // Not signed in
  if (authStatus !== "loading" && !session?.user?.email) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-3">Sign in to track your applications</h1>
          <p className="text-slate-400 mb-6">
            Keep every job, CV version, and status in one place.
          </p>
          <Link
            href="/login?next=/applications"
            className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition"
          >
            Log in
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2">
            <Image src="/ghostai-icon.svg" alt="GhostAI" width={30} height={30} unoptimized />
            <span className="font-bold text-lg">GhostAI</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/ghost"
              className="text-sm text-slate-300 hover:text-white transition"
            >
              CV coach
            </Link>
            <Link
              href="/pricing"
              className="hidden sm:inline text-sm text-slate-300 hover:text-white transition"
            >
              Pricing
            </Link>
            <Link href="/account" className="text-sm text-slate-300 hover:text-white transition">
              Account
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="text-sm text-slate-300 border border-slate-700 rounded-lg px-3 py-1.5 hover:bg-slate-900 transition"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold">Application Tracker</h1>
            <p className="text-slate-400 mt-1">
              Every job you&apos;re applying to, in one place.{" "}
              <Link href="/save-job" className="text-sky-400 hover:text-sky-300">
                Save jobs from LinkedIn &amp; any site in one click →
              </Link>
            </p>
            {!unlimited && limit !== null && (
              <p className="text-xs text-slate-500 mt-2">
                {apps.length} of {limit} free applications used
                {apps.length >= limit && " — upgrade to track unlimited jobs"}
              </p>
            )}
          </div>
          {!unlimited && limit !== null && apps.length >= limit ? (
            <Link
              href="/pricing#one-off"
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition self-start sm:self-auto"
            >
              Unlock unlimited, from £19 →
            </Link>
          ) : (
            <button
              onClick={() => setShowAdd((v) => !v)}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition self-start sm:self-auto"
            >
              {showAdd ? "Close" : "+ Add application"}
            </button>
          )}
        </div>

        {upgradeMsg && (
          <div className="mb-6 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="font-semibold text-white mb-1">
                You&apos;ve hit the free tracking limit
              </p>
              <p className="text-sm text-slate-300">{upgradeMsg}</p>
              <p className="text-sm text-slate-300 mt-1">
                Track unlimited applications with the <strong className="text-white">Job Hunt Pass</strong>:
                £19 once, for 90 days. No subscription.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/pricing#one-off"
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition whitespace-nowrap"
              >
                Get the pass →
              </Link>
              <button
                onClick={() => setUpgradeMsg("")}
                className="text-sm text-slate-400 hover:text-slate-200 px-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Add form */}
        {showAdd && (
          <div className="mb-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="flex flex-col sm:flex-row gap-3 mb-2">
              <input
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") importFromUrl();
                }}
                type="url"
                inputMode="url"
                placeholder="Job link (optional), e.g. https://jobs.example.com/data-engineer"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500"
              />
              <button
                type="button"
                onClick={importFromUrl}
                disabled={!jobUrl.trim() || importing}
                className="px-5 py-3 rounded-xl border border-sky-500/50 text-sky-200 hover:bg-sky-500/10 disabled:opacity-50 font-semibold transition whitespace-nowrap"
              >
                {importing ? "Reading the ad..." : "Fill from link"}
              </button>
            </div>
            <p className={`text-xs mb-3 ${importMsg ? "text-slate-300" : "text-slate-500"}`}>
              {importMsg ||
                "Works with most company career pages. Some job boards (like LinkedIn) block this, so paste the description instead."}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <input
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Role title (e.g. Data Engineer)"
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500"
              />
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company"
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500"
              />
            </div>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job description (optional)"
              className="w-full min-h-[90px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500 mb-3"
            />
            <button
              onClick={addApplication}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition disabled:opacity-70"
            >
              {saving ? "Adding..." : "Add to tracker"}
            </button>
          </div>
        )}

        {/* Search progress */}
        {!loading && apps.length > 0 && (() => {
          const applied = apps.filter((a) => a.status !== "saved").length;
          const interviews = apps.filter((a) => a.status === "interview" || a.status === "offer").length;
          const heardBack = apps.filter((a) => ["interview", "offer", "rejected"].includes(a.status)).length;
          const stats = [
            { label: "Tracked", value: String(apps.length) },
            { label: "Applied", value: String(applied) },
            { label: "Interviews", value: String(interviews) },
            {
              label: "Heard back",
              value: applied ? `${Math.round((heardBack / applied) * 100)}%` : "–",
              hint: "Share of applications that got any reply (interview, offer or rejection)",
            },
          ];
          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
              {stats.map((s) => (
                <div key={s.label} title={s.hint} className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
                  <p className="text-2xl font-bold text-white">{s.value}</p>
                  <p className="text-xs text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>
          );
        })()}

        {/* Board */}
        {loading ? (
          <p className="text-slate-400">Loading your applications…</p>
        ) : apps.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center">
            <p className="text-lg font-semibold mb-2">No applications yet</p>
            <p className="text-slate-400 mb-5">
              Add your first job to start tracking your search.
            </p>
            <button
              onClick={() => setShowAdd(true)}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition"
            >
              + Add your first application
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {STATUSES.map((col) => (
              <div
                key={col.key}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dropCol !== col.key) setDropCol(col.key);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropCol(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = dragId || e.dataTransfer.getData("text/plain");
                  if (id) updateStatus(id, col.key);
                  setDragId(null);
                  setDropCol(null);
                }}
                className={`flex flex-col rounded-2xl p-1 -m-1 transition-colors ${
                  dropCol === col.key ? "bg-sky-500/10 ring-2 ring-sky-500/50" : ""
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-slate-200">
                    {col.label}
                  </h2>
                  <span className="text-xs text-slate-500 bg-slate-900 border border-slate-800 rounded-full px-2 py-0.5">
                    {grouped[col.key].length}
                  </span>
                </div>

                <div className="space-y-3 min-h-[60px]">
                  {grouped[col.key].length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-800 p-4 text-xs text-slate-600 text-center">
                      Empty
                    </div>
                  )}

                  {grouped[col.key].map((a) => (
                    <div
                      key={a.id}
                      draggable
                      onDragStart={(e) => {
                        const t = e.target as HTMLElement;
                        if (t.closest?.("input, textarea, select, button, a") && t !== e.currentTarget) {
                          e.preventDefault();
                          return;
                        }
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", a.id);
                        setDragId(a.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setDropCol(null);
                      }}
                      title="Drag to another column to change its stage"
                      className={`rounded-xl border ${col.accent} bg-slate-900/70 p-4 cursor-grab active:cursor-grabbing ${
                        dragId === a.id ? "opacity-50" : ""
                      }`}
                    >
                      <p className="font-semibold text-white leading-tight">
                        {a.role_title || "Untitled role"}
                      </p>
                      {a.company && (
                        <p className="text-sm text-slate-400 mb-2">{a.company}</p>
                      )}
                      {a.job_url && (
                        <a
                          href={a.job_url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="inline-block text-xs text-sky-300 hover:text-sky-200 mb-2"
                        >
                          Open job ad ↗
                        </a>
                      )}

                      {typeof a.match_score === "number" && (
                        <p className="text-xs text-sky-300 mb-2">
                          Match {a.match_score}/100
                        </p>
                      )}

                      {/* Outcome loop: ask for an update on stale "applied" cards */}
                      {(() => {
                        if (a.status !== "applied") return null;
                        const since = daysSince(a.applied_at || a.created_at);
                        if (since === null || since < FOLLOW_UP_DAYS) return null;
                        const askedAgo = daysSince(a.last_prompted_at);
                        if (askedAgo !== null && askedAgo < FOLLOW_UP_DAYS) return null;

                        return (
                          <div className="mb-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5">
                            <p className="text-[11px] text-sky-200 mb-2">
                              Applied {since} days ago — heard anything back?
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                onClick={() => updateStatus(a.id, "interview")}
                                className="text-[11px] px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white transition"
                              >
                                Interview
                              </button>
                              <button
                                onClick={() => updateStatus(a.id, "rejected")}
                                className="text-[11px] px-2 py-1 rounded-md bg-red-600/80 hover:bg-red-600 text-white transition"
                              >
                                Rejected
                              </button>
                              <button
                                onClick={() => updateStatus(a.id, "no_response")}
                                className="text-[11px] px-2 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-100 transition"
                              >
                                No reply
                              </button>
                              <button
                                onClick={() => snoozePrompt(a.id)}
                                className="text-[11px] px-2 py-1 rounded-md text-slate-400 hover:text-slate-200 transition"
                              >
                                Not yet
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      <NoteField value={a.notes} onSave={(v) => saveNotes(a.id, v)} />

                      <select
                        value={a.status}
                        onChange={(e) =>
                          updateStatus(a.id, e.target.value as Status)
                        }
                        className="w-full text-xs rounded-lg bg-slate-950 border border-slate-700 text-slate-200 px-2 py-1.5 mb-2 outline-none focus:border-sky-500"
                      >
                        {STATUSES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {STATUS_LABEL[s.key]}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => writeCoverLetter(a)}
                        className="w-full text-xs rounded-lg border border-sky-500/40 text-sky-200 hover:bg-sky-500/10 px-2 py-1.5 mb-2 transition"
                      >
                        Write cover letter
                      </button>

                      {(a.status === "interview" || a.status === "applied") && (
                        <button
                          onClick={() => writeCoverLetter(a, "prep")}
                          className={`w-full text-xs rounded-lg px-2 py-1.5 mb-2 transition ${
                            a.status === "interview"
                              ? "bg-indigo-600 hover:bg-indigo-500 text-white"
                              : "border border-indigo-500/40 text-indigo-200 hover:bg-indigo-500/10"
                          }`}
                        >
                          Prep for interview
                        </button>
                      )}

                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">
                          {new Date(a.created_at).toLocaleDateString()}
                        </span>
                        <button
                          onClick={() => deleteApplication(a.id)}
                          className="text-[11px] text-red-300 hover:text-red-200 transition"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {coverFor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={coverKind === "prep" ? "Interview prep" : "Cover letter"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          onClick={() => !coverLoading && setCoverFor(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-xl font-bold">{coverKind === "prep" ? "Interview prep" : "Cover letter"}</h2>
                <p className="text-sm text-slate-400">
                  {coverFor.role_title || "Untitled role"}
                  {coverFor.company ? ` · ${coverFor.company}` : ""}
                </p>
              </div>
              <button
                onClick={() => setCoverFor(null)}
                disabled={coverLoading}
                className="text-slate-400 hover:text-white text-sm"
              >
                Close
              </button>
            </div>

            {!coverFor.cv_version && (
              <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Tip: this application has no saved CV, so the result can&apos;t use your experience.
                Save it from the CV coach with &quot;Save as application&quot; for a better result.
              </p>
            )}

            {coverLoading && <p className="text-slate-300">{coverKind === "prep" ? "Preparing your interview questions... (about 20s)" : "Writing your cover letter..."}</p>}
            {coverError && (
              <div className="text-sm text-amber-200">
                <p className="mb-2">{coverError}</p>
                {coverLimit && (
                  <Link
                    href="/pricing#one-off"
                    onClick={() => track("upgrade_clicked", { from: "tracker_limit" })}
                    className="text-sky-400 hover:text-sky-300"
                  >
                    See the Job Hunt Pass: £19 once, no renewal →
                  </Link>
                )}
              </div>
            )}

            {coverText && (
              <>
                {coverKind === "prep" ? (
                  <div className="max-h-[55vh] overflow-y-auto rounded-xl bg-slate-950 border border-slate-700 p-4 text-sm text-slate-100 leading-relaxed prose prose-invert prose-sm max-w-none">
                    <Markdown remarkPlugins={[remarkGfm]}>{coverText}</Markdown>
                  </div>
                ) : (
                  <textarea
                    value={coverText}
                    onChange={(e) => setCoverText(e.target.value)}
                    className="w-full min-h-[320px] rounded-xl bg-slate-950 border border-slate-700 p-4 text-sm text-slate-100 leading-relaxed outline-none focus:border-sky-500"
                  />
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    onClick={async () => {
                      await navigator.clipboard.writeText(coverText);
                      setCoverCopied(true);
                    }}
                    className="rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950"
                  >
                    {coverCopied ? "Copied" : coverKind === "prep" ? "Copy" : "Copy letter"}
                  </button>
                  <button
                    onClick={() => downloadWord(coverText, `${coverKind === "prep" ? "Interview prep" : "Cover letter"}${coverFor?.company ? ` - ${coverFor.company}` : coverFor?.role_title ? ` - ${coverFor.role_title}` : ""}`)}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
                  >
                    Word
                  </button>
                  <button
                    onClick={() => downloadPdf(coverText, `${coverKind === "prep" ? "Interview prep" : "Cover letter"}${coverFor?.company ? ` - ${coverFor.company}` : coverFor?.role_title ? ` - ${coverFor.role_title}` : ""}`)}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
                  >
                    PDF
                  </button>
                  <button
                    onClick={() => writeCoverLetter(coverFor, coverKind)}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
                  >
                    Write another version
                  </button>
                  <p className="text-xs text-slate-500">
                    {coverKind === "prep" ? "Practise saying these out loud." : "Check every line before you send it."} Uses 2 AI requests if a CV is saved, otherwise 1.
                  </p>
                </div>
                {coverKind === "prep" && tier === "free" && (
                  <p className="mt-4 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-slate-200">
                    Want feedback on your answers before the real thing? Interview practice comes with the Job Hunt Pass:
                    £19 once for 90 days, no renewal.{" "}
                    <Link
                      href="/pricing#one-off"
                      onClick={() => track("upgrade_clicked", { from: "interview_prep" })}
                      className="text-sky-300 underline hover:text-sky-200"
                    >
                      See what&apos;s included
                    </Link>
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
