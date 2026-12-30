import { SAMPLE_RESULT as r } from "@/lib/sampleCheck";

const SHOWN = 5;

function Words({ title, words, mark, tone }: { title: string; words: string[]; mark: string; tone: string }) {
  const more = words.length - SHOWN;
  return (
    <div>
      <h3 className="font-semibold mb-3">
        {title} ({words.length})
      </h3>
      <ul className="flex flex-wrap gap-2">
        {words.slice(0, SHOWN).map((w) => (
          <li key={w} className={`border px-3 py-1.5 rounded-full text-sm ${tone}`}>
            <span aria-hidden>{mark}</span> {w}
          </li>
        ))}
        {more > 0 && <li className="px-1 py-1.5 text-sm text-slate-400">and {more} more</li>}
      </ul>
    </div>
  );
}

export default function SampleCheck() {
  return (
    <section
      id="example"
      aria-labelledby="example-title"
      className="mt-12 scroll-mt-20 bg-slate-900/70 border border-slate-800 rounded-3xl p-5 sm:p-8"
    >
      <p className="inline-block rounded-full border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-300">
        Example
      </p>
      <h2 id="example-title" className="mt-3 text-2xl font-bold">
        What your result looks like
      </h2>
      <p className="mt-2 text-sm text-slate-400">
        A real result from this checker, for a made-up marketing CV and job ad.
      </p>

      <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="w-24 h-24 shrink-0 rounded-full bg-amber-500 flex items-center justify-center text-3xl font-extrabold text-slate-950">
          {r.score}%
        </div>
        <p className="text-slate-300">
          Keyword match {r.keywordPercent}%, CV format {r.formatScore}/100. The CV is laid out well, but it leaves out
          words the job ad asks for.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-8">
        <Words title="Missing keywords" words={r.missing} mark="✕" tone="bg-red-500/15 border-red-500/30 text-red-300" />
        <Words
          title="Matched keywords"
          words={r.matched}
          mark="✓"
          tone="bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
        />
      </div>

      <div className="mt-8">
        <h3 className="font-semibold mb-2">One of the 3 improvements</h3>
        <p className="text-slate-300">{r.improvement}</p>
      </div>
    </section>
  );
}
