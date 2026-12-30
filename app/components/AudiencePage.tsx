import Link from "next/link";
import SimplePageShell from "./SimplePageShell";
import EnquiryForm from "./EnquiryForm";
import type { ComponentProps, ReactNode } from "react";

type Card = { title: string; body: string };

// Shared layout for the university and organisation pages.
export default function AudiencePage(props: {
  eyebrow: string;
  title: string;
  intro: string;
  cta: string;
  featuresTitle: string;
  features: Card[];
  /** Extra card sections, shown between the features and the steps. */
  sections?: { title: string; intro?: string; cards: Card[] }[];
  stepsTitle: string;
  steps: Card[];
  faqs: { q: string; a: ReactNode }[];
  form: ComponentProps<typeof EnquiryForm>;
}) {
  const card = "rounded-2xl border border-slate-800 bg-slate-900/50 p-5";
  return (
    <SimplePageShell>
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-sky-400 mb-3">{props.eyebrow}</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-6">{props.title}</h1>
        <p className="text-lg text-slate-300 leading-relaxed mb-8 max-w-3xl">{props.intro}</p>
        <div className="flex flex-col sm:flex-row gap-3 mb-14">
          <a
            href="#enquire"
            className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-center transition"
          >
            {props.cta}
          </a>
          <Link
            href="/ats-cv-checker"
            className="px-6 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 font-semibold text-center transition"
          >
            Try the free CV check (no signup)
          </Link>
        </div>

        <h2 className="text-2xl font-bold mb-6">{props.featuresTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-14">
          {props.features.map((f) => (
            <div key={f.title} className={card}>
              <h3 className="font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{f.body}</p>
            </div>
          ))}
        </div>

        {props.sections?.map((s) => (
          <section key={s.title} className="mb-14">
            <h2 className="text-2xl font-bold mb-3">{s.title}</h2>
            {s.intro && <p className="text-slate-300 mb-6 max-w-3xl">{s.intro}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {s.cards.map((c) => (
                <div key={c.title} className={card}>
                  <h3 className="font-semibold mb-2">{c.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{c.body}</p>
                </div>
              ))}
            </div>
          </section>
        ))}

        <h2 className="text-2xl font-bold mb-6">{props.stepsTitle}</h2>
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-14">
          {props.steps.map((s, i) => (
            <li key={s.title} className={card}>
              <span aria-hidden className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/15 text-sky-300 font-bold mb-3">
                {i + 1}
              </span>
              <h3 className="font-semibold mb-2">{s.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>

        <h2 className="text-2xl font-bold mb-6">Questions you&apos;ll probably be asked</h2>
        <dl className="space-y-4 mb-14">
          {props.faqs.map((f) => (
            <div key={f.q} className={card}>
              <dt className="font-semibold mb-2">{f.q}</dt>
              <dd className="text-sm text-slate-300 leading-relaxed">{f.a}</dd>
            </div>
          ))}
        </dl>

        <EnquiryForm {...props.form} />
      </div>
    </SimplePageShell>
  );
}

const link = "text-sky-400 hover:text-sky-300 underline";

/** Answers that are the same for every audience. Keep in step with /privacy. */
export const DATA_FAQS: { q: string; a: ReactNode }[] = [
  {
    q: "What happens to people's CVs?",
    a: (
      <>
        Uploaded files are read, then discarded. The CV text stays in the person&apos;s own browser unless they choose to
        save it to their account. Chats, tracked jobs and tailored CVs they save are kept until they delete them. OpenAI
        processes the text to write suggestions, and we have sharing for AI training switched off. Details are in the{" "}
        <Link href="/privacy" className={link}>privacy policy</Link>.
      </>
    ),
  },
  {
    q: "Does the AI make things up?",
    a: "AI can suggest wording that goes too far, so GhostAI compares each rewritten CV with the original and flags new skills, employers and numbers. The person decides what to keep. The check can miss things, so they should still read every line.",
  },
  {
    q: "Does it guarantee interviews?",
    a: "No, and we'd ask you not to present it that way. It helps people prepare relevant applications and keep track of them. The match score is GhostAI's own estimate, not one an employer sees.",
  },
];
