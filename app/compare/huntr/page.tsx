import Link from "next/link";
import SimplePageShell from "../../components/SimplePageShell";

export const metadata = {
  title: "GhostAI vs Huntr: Job Application Tracker & CV Tailoring Compared | GhostAI",
  description:
    "An honest comparison of GhostAI and Huntr for tracking job applications and tailoring your CV: pricing, free plans, AI accuracy checks and what each does best.",
  alternates: { canonical: "/compare/huntr" },
};

const CHECKED = "1 December 2026";

type Cell = string;
const ROWS: { feature: string; ghost: Cell; huntr: Cell }[] = [
  { feature: "Paid price", ghost: "£19 once for 90 days (no renewal), or £49 lifetime", huntr: "Pro: $40/month, $90 per 3 months, or $160 per 6 months" },
  { feature: "Subscription required for paid features", ghost: "No, one-off payments", huntr: "Yes, recurring billing" },
  { feature: "Free job tracker", ghost: "Unlimited", huntr: "Up to 100 jobs" },
  { feature: "AI CV / resume tailoring", ghost: "Yes (limited daily on free, more on paid)", huntr: "Yes on Pro; free plan has 2 tailored resumes" },
  { feature: "Flags skills, numbers or inflated wording the AI added that your CV doesn't support", ghost: "Yes, after every rewrite, with one-click fixes", huntr: "Not stated" },
  { feature: "Proof-line builder (turns what you did into a result-led line)", ghost: "Yes", huntr: "Not stated" },
  { feature: "Cover letters", ghost: "Yes, one click from a saved application", huntr: "Yes, unlimited on Pro" },
  { feature: "Follow-up reminder after you apply", ghost: "Yes, by email 7 and 14 days after you apply, plus a check-in on the board", huntr: "Not stated on pricing page" },
  { feature: "Interview prep and practice", ghost: "Yes: one-click prep per application (likely questions, answer points from your CV) plus mock interviews", huntr: "Not stated on pricing page" },
  { feature: "Save jobs from job sites in one click", ghost: "Yes: a one-click bookmark button on LinkedIn, Indeed and company career pages (nothing to install), or paste a job link to fill in the details", huntr: "Yes, Chrome extension" },
  { feature: "Autofill application forms", ghost: "No", huntr: "Yes, Chrome extension" },
  { feature: "Your CV kept private by default", ghost: "Yes: stored in your browser unless you choose to save it to your account", huntr: "Not stated" },
  { feature: "Free ATS checker without signing up", ghost: "Yes", huntr: "Not stated" },
  { feature: "CV rewritten by a real person", ghost: "Yes, £49 (includes lifetime access)", huntr: "Not stated" },
];

export default function CompareHuntrPage() {
  return (
    <SimplePageShell>
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-sky-400 mb-3">Comparison</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-5">GhostAI vs Huntr</h1>
        <p className="text-lg text-slate-300 leading-relaxed mb-4">
          <strong className="text-white">Short answer:</strong> choose Huntr if you want a Chrome extension
          that autofills application forms. Choose GhostAI if you&apos;d
          rather pay once instead of subscribing, and want your tailored CV checked so the AI never adds skills
          you don&apos;t have.
        </p>
        <p className="text-sm text-slate-500 mb-10">
          Huntr details are taken from{" "}
          <a href="https://huntr.co/pricing" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:text-sky-300">
            huntr.co/pricing
          </a>{" "}
          on {CHECKED}. &quot;Not stated&quot; means we couldn&apos;t find it there, not that it doesn&apos;t exist.
          Prices change, so check their site for the latest.
        </p>

        <div className="overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-900/80">
              <tr>
                <th scope="col" className="px-5 py-4 font-medium text-slate-400">Feature</th>
                <th scope="col" className="px-5 py-4 font-semibold text-sky-300">GhostAI</th>
                <th scope="col" className="px-5 py-4 font-semibold text-slate-300">Huntr</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {ROWS.map((r) => (
                <tr key={r.feature} className="bg-slate-950 align-top">
                  <th scope="row" className="px-5 py-4 font-normal text-slate-200">{r.feature}</th>
                  <td className="px-5 py-4 text-slate-100 bg-sky-500/[0.04]">{r.ghost}</td>
                  <td className="px-5 py-4 text-slate-300">{r.huntr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="text-2xl font-bold mt-14 mb-3">Where Huntr is stronger</h2>
        <p className="text-slate-300 leading-relaxed mb-8">
          Huntr&apos;s Chrome extension autofills application forms. If you apply to very high volumes through
          job boards, that&apos;s a real advantage. (GhostAI saves jobs from any site in one click too, but
          doesn&apos;t fill in forms for you.)
        </p>

        <h2 className="text-2xl font-bold mb-3">Where GhostAI is stronger</h2>
        <ul className="space-y-3 text-slate-300 leading-relaxed mb-8">
          <li><strong className="text-white">You pay once.</strong> A job hunt has an end, so the £19 Job Hunt Pass covers 90 days with no subscription to cancel.</li>
          <li><strong className="text-white">Unlimited free tracking.</strong> Track every job you apply to on the free plan; Huntr&apos;s free plan stops at 100.</li>
          <li><strong className="text-white">Reminders that reach you.</strong> GhostAI emails you 7 and 14 days after you apply so no application goes quiet without a follow-up.</li>
          <li><strong className="text-white">Private by default.</strong> Your CV stays in your browser unless you choose to save it to your account.</li>
          <li><strong className="text-white">No made-up skills.</strong> After every CV rewrite, GhostAI compares it with your original and flags any new skill, tool, employer or number, plus inflated wording like &quot;led&quot; when you only &quot;helped&quot;. Keep it if it&apos;s true, or fix it in one click.</li>
          <li><strong className="text-white">Proof, not just keywords.</strong> The proof-line builder turns what you actually did into a concrete, result-led CV line.</li>
          <li><strong className="text-white">A human option.</strong> If you&apos;d rather have it done for you, a person rewrites your CV in 48 hours.</li>
        </ul>

        <h2 className="text-2xl font-bold mb-3">Which should you choose?</h2>
        <p className="text-slate-300 leading-relaxed mb-10">
          If autofilling application forms is what slows you down, try Huntr. If you want a
          CV that matches each role without invented claims, a tracker that reminds you to follow up, and no
          monthly bill, try GhostAI. Both have free plans, so you can test them side by side.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link href="/signup" className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-center transition">
            Try GhostAI free
          </Link>
          <Link href="/compare/teal" className="px-6 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 font-semibold text-center transition">
            See GhostAI vs Teal
          </Link>
        </div>
      </div>
    </SimplePageShell>
  );
}
