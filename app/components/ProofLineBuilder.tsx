"use client";

import { useState } from "react";

// Turns "what I actually did" into a concrete, one-line CV bullet with a result.
// Recruiters see the same keywords on every graduate CV; one line of real proof
// is what stands out. Never invents numbers: leaves placeholders to fill in.
export default function ProofLineBuilder({ targetRole }: { targetRole: string }) {
  const [open, setOpen] = useState(false);
  const [did, setDid] = useState("");
  const [result, setResult] = useState("");
  const [lines, setLines] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function build() {
    if (!did.trim() || loading) return;
    setLoading(true);
    setError("");
    setLines("");

    const task = [
      "Turn what I did into 2 alternative one-line CV bullet points.",
      "Each must start with a strong action verb and end with the result or impact.",
      "Use ONLY the facts I give. Do not invent tools, employers or numbers.",
      "If I haven't given a number, put a placeholder like [X%] or [number] and remind me to fill it in honestly.",
      "Return just the 2 bullets, then one short line on what number or detail would make them stronger.",
      "",
      `What I did: ${did.trim()}`,
      result.trim() ? `What happened as a result: ${result.trim()}` : "Result: not given.",
    ].join("\n");

    try {
      const res = await fetch("/api/ghost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "career", targetRole: targetRole || "General", task, docText: "" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 402 || data?.limitReached) {
        setError(data?.message || "You've used today's AI requests. Upgrade for more.");
        return;
      }
      if (!res.ok || !data?.result) {
        setError("Couldn't write it right now. Please try again.");
        return;
      }
      setLines(String(data.result).trim());
    } catch {
      setError("Couldn't write it right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full max-w-xl mb-6 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-left hover:bg-sky-500/15 transition"
      >
        <span className="block font-semibold text-white">✍️ Turn what you did into a proof line</span>
        <span className="block text-sm text-slate-300">
          Recruiters see the same keywords on every CV. One concrete result is what stands out.
        </span>
      </button>
    );
  }

  return (
    <div className="w-full max-w-xl mb-6 rounded-2xl border border-slate-700 bg-slate-900/60 p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="font-semibold">Proof line builder</p>
          <p className="text-sm text-slate-400">Tell it what you really did. It won&apos;t make anything up.</p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-slate-400 hover:text-white">
          Close
        </button>
      </div>

      <label className="block text-sm text-slate-300 mb-1">What did you actually do?</label>
      <textarea
        value={did}
        onChange={(e) => setDid(e.target.value)}
        placeholder="e.g. In my café job I reorganised the stock room and set up a weekly order list"
        className="w-full min-h-[80px] rounded-lg bg-slate-950 border border-slate-700 p-3 text-sm text-white outline-none focus:border-sky-500 mb-3"
      />

      {/* Question used with permission from Julia Pawar, who asked to be credited. */}
      <div className="mb-4 border-l-2 border-sky-500/60 pl-3">
        <p className="text-sm text-slate-200">
          Stuck, or thinking &ldquo;that was just part of my job&rdquo;? Ask yourself:{" "}
          <strong className="text-white">what would your colleagues always come to you for?</strong>
        </p>
        <p className="mt-1 text-xs text-slate-400">Question from Julia Pawar, Career Transition Coach</p>
      </div>

      <label className="block text-sm text-slate-300 mb-1">What happened as a result? (optional)</label>
      <input
        value={result}
        onChange={(e) => setResult(e.target.value)}
        placeholder="e.g. we stopped running out of milk; saved about 2 hours a week"
        className="w-full rounded-lg bg-slate-950 border border-slate-700 p-3 text-sm text-white outline-none focus:border-sky-500 mb-4"
      />

      <button
        type="button"
        onClick={build}
        disabled={loading || !did.trim()}
        className="rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition disabled:opacity-60"
      >
        {loading ? "Writing…" : "Write my proof line"}
      </button>
      <span className="ml-3 text-xs text-slate-500">Uses 1 AI request</span>

      {error && <p className="mt-3 text-sm text-amber-300">{error}</p>}

      {lines && (
        <div className="mt-4 rounded-xl border border-sky-500/30 bg-slate-950 p-4">
          <pre className="whitespace-pre-wrap font-sans text-sm text-slate-100 leading-relaxed">{lines}</pre>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(lines)}
            className="mt-3 text-xs text-sky-300 hover:text-sky-200"
          >
            Copy
          </button>
        </div>
      )}
    </div>
  );
}
