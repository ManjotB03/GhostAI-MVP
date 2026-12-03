import Link from "next/link";
import SimplePageShell from "../../components/SimplePageShell";

export const metadata = {
  title: "GhostAI vs Teal: Job Application Tracker & CV Tailoring Compared | GhostAI",
  description:
    "An honest comparison of GhostAI and Teal for tracking job applications and tailoring your CV: pricing, free plans, AI accuracy checks and what each does best.",
  alternates: { canonical: "/compare/teal" },
};

const CHECKED = "1 December 2026";

const ROWS: { feature: string; ghost: string; teal: string }[] = [
  { feature: "Paid price", ghost: "£19 once for 90 days (no renewal), or £49 lifetime", teal: "Teal+: $13 per 7 days, $29 per 30 days, or $79 per 90 days" },
  { feature: "Subscription required for paid features", ghost: "No, one-off payments", teal: "Yes, recurring until you cancel" },
  { feature: "Free job tracker", ghost: "Unlimited", teal: "Unlimited" },
  { feature: "AI CV / resume tailoring", ghost: "Yes (10 AI requests a day free, 45 on paid)", teal: "Yes; free plan has limited AI credits (e.g. 5 bullet credits), unlimited on Teal+" },
  { feature: "Job description keyword match / match score", ghost: "Yes", teal: "Yes (top 5 keywords free, all on Teal+)" },
  { feature: "Flags skills, numbers or inflated wording the AI added that your CV doesn't support", ghost: "Yes, after every rewrite, with one-click fixes", teal: "Not stated" },
  { feature: "Proof-line builder (turns what you did into a result-led line)", ghost: "Yes", teal: "Not stated" },
  { feature: "Cover letters", ghost: "Yes, one click from a saved application", teal: "Yes (2 credits free, unlimited on Teal+)" },
  { feature: "Follow-up help", ghost: "Email reminders 7 and 14 days after you apply, plus a check-in on the board", teal: "Email templates for each job stage" },
  { feature: "Interview help", ghost: "One-click prep per application (likely questions, answer points from your CV) plus mock interview practice", teal: "Interview tracker" },
  { feature: "Save jobs from job sites in one click", ghost: "Yes: a one-click bookmark button on LinkedIn, Indeed and company career pages (nothing to install), or paste a job link to fill in the details", teal: "Yes, Chrome extension" },
  { feature: "Your CV kept private by default", ghost: "Yes: stored in your browser unless you choose to save it to your account", teal: "Not stated" },
  { feature: "LinkedIn profile tools and networking CRM", ghost: "No", teal: "Yes" },
  { feature: "Free ATS checker without signing up", ghost: "Yes", teal: "ATS resume checker (signup not stated)" },
  { feature: "CV rewritten by a real person", ghost: "Yes, £49 (includes lifetime access)", teal: "Not stated" },
];

export default function CompareTealPage() {
  return (
    <SimplePageShell>
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-sky-400 mb-3">Comparison</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-5">GhostAI vs Teal</h1>
        <p className="text-lg text-slate-300 leading-relaxed mb-4">
          <strong className="text-white">Short answer:</strong> choose Teal if you want a broad toolkit (LinkedIn
          tools, a networking CRM and resume templates). Choose GhostAI if you&apos;d rather pay once
          instead of subscribing, and want your tailored CV checked so the AI never adds skills you don&apos;t have.
        </p>
        <p className="text-sm text-slate-500 mb-10">
          Teal details are taken from{" "}
          <a href="https://www.tealhq.com/pricing" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:text-sky-300">
            tealhq.com/pricing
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
                <th scope="col" className="px-5 py-4 font-semibold text-slate-300">Teal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {ROWS.map((r) => (
                <tr key={r.feature} className="bg-slate-950 align-top">
                  <th scope="row" className="px-5 py-4 font-normal text-slate-200">{r.feature}</th>
                  <td className="px-5 py-4 text-slate-100 bg-sky-500/[0.04]">{r.ghost}</td>
                  <td className="px-5 py-4 text-slate-300">{r.teal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="text-2xl font-bold mt-14 mb-3">Where Teal is stronger</h2>
        <p className="text-slate-300 leading-relaxed mb-8">
          Teal has a wider set of tools, including LinkedIn profile
          and summary tools, a networking CRM, resume design templates and email templates for each stage of
          your search. If you want one large toolkit, that breadth is a real advantage.
        </p>

        <h2 className="text-2xl font-bold mb-3">Where GhostAI is stronger</h2>
        <ul className="space-y-3 text-slate-300 leading-relaxed mb-8">
          <li><strong className="text-white">You pay once.</strong> £19 covers 90 days with no renewal; Teal+ for the same period is $79 and recurs until you cancel.</li>
          <li><strong className="text-white">No made-up skills.</strong> After every CV rewrite, GhostAI compares it with your original and flags any new skill, tool, employer or number, plus inflated wording like &quot;led&quot; when you only &quot;helped&quot;. Keep it if it&apos;s true, or fix it in one click.</li>
          <li><strong className="text-white">Reminders that reach you.</strong> GhostAI emails you 7 and 14 days after you apply, so you follow up at the right time without checking a list.</li>
          <li><strong className="text-white">Private by default.</strong> Your CV stays in your browser unless you choose to save it to your account.</li>
          <li><strong className="text-white">Proof, not just keywords.</strong> The proof-line builder turns what you actually did into a concrete, result-led CV line.</li>
          <li><strong className="text-white">A human option.</strong> If you&apos;d rather have it done for you, a person rewrites your CV in 48 hours.</li>
        </ul>

        <h2 className="text-2xl font-bold mb-3">Which should you choose?</h2>
        <p className="text-slate-300 leading-relaxed mb-10">
          If you want the widest set of job-search tools and don&apos;t mind a subscription, try Teal. If you want a
          focused tool that tailors your CV without invented claims, reminds you to follow up, and costs one
          payment for your whole job hunt, try GhostAI. Both have free plans, so you can test them side by side.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link href="/signup" className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-center transition">
            Try GhostAI free
          </Link>
          <Link href="/compare/huntr" className="px-6 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 font-semibold text-center transition">
            See GhostAI vs Huntr
          </Link>
        </div>
      </div>
    </SimplePageShell>
  );
}
