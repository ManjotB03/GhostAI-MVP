import Link from "next/link";
import SimplePageShell from "../components/SimplePageShell";
import EnquiryForm from "../components/EnquiryForm";

export const metadata = {
  title: "For coaches & organisations – GhostAI",
  description:
    "Partner with GhostAI: your clients get 10% off a job-search tool that tailors CVs, flags anything it added and tracks every application. You earn 20% of every sale.",
};

const EMAIL = "ghostaicorp@gmail.com";

const CLIENT_GETS = [
  "Their CV tailored to each job description, with a match score and the keywords they're missing",
  "Every skill, number or claim that wasn't in their original CV flagged for them to approve or remove",
  "Every application tracked in one place, with the CV version they sent",
  "An email reminder when an application has gone quiet for 7 or 14 days",
  "Cover letters drafted from the job ad, plus interview practice with feedback",
];

const COACH_BENEFITS = [
  {
    title: "Better-prepared sessions",
    body: "Clients can bring a tailored draft and a list of what they've applied for, so you spend less time catching up.",
  },
  {
    title: "Help between sessions",
    body: "They keep tailoring and following up using the advice you've given, without waiting for the next call.",
  },
  {
    title: "You stay the expert",
    body: "GhostAI drafts and flags. Which story to tell, and what to leave out, is still your work with the client.",
  },
];

const WHO = [
  {
    title: "Career coaches",
    body: "Your clients apply for jobs between sessions. GhostAI keeps that work organised and honest, so sessions go on strategy, not admin.",
  },
  {
    title: "CV writers",
    body: "Once you've delivered the CV, clients still have to adapt it to dozens of jobs. GhostAI is the self-serve next step.",
  },
  {
    title: "HR advisers & outplacement",
    body: "For small redundancies where full outplacement isn't in the budget, give each leaver a tool that helps them land on their feet.",
  },
  {
    title: "Bootcamps, colleges & universities",
    body: "Graduates often have a lot of applications to send after the course ends. GhostAI helps them tailor, track and follow up.",
  },
  {
    title: "Charities & employability programmes",
    body: "Help the people you support apply with confidence, without overstating their experience.",
  },
];

const OFFER = [
  {
    big: "10% off",
    title: "For your clients",
    body: "Your own code takes 10% off the Job Hunt Pass (£19) and the CV Rewrite (£49).",
  },
  {
    big: "20%",
    title: "For you",
    body: "You earn 20% of what your clients pay with your code, with a summary of every sale made with it.",
  },
  {
    big: "Free",
    title: "To try first",
    body: "Full access for you, so you can test it on a real CV and job ad before recommending it.",
  },
];

const STEPS = [
  {
    n: "1",
    title: "Try it yourself",
    body: "Get in touch and I'll set you up with full access, so you can test it on a real CV and job ad first.",
  },
  {
    n: "2",
    title: "Get your own code",
    body: "If it's useful, I'll create a code in your name. Share it with clients, learners or your audience.",
  },
  {
    n: "3",
    title: "Earn on every sale",
    body: "Your clients save 10% and you earn 20% of what they pay. Your feedback also shapes what gets built next.",
  },
];

export default function PartnersPage() {
  return (
    <SimplePageShell>
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-sky-400 mb-3">
          For coaches &amp; organisations
        </p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-6">
          Help the people you support apply smarter, and honestly.
        </h1>
        <p className="text-lg text-slate-300 leading-relaxed mb-8 max-w-3xl">
          GhostAI is a job-search tool for people applying to lots of roles. It tailors their CV to
          each job, flags anything that wasn&apos;t in the original, tracks every application, and reminds them to follow up.
          Partners get their own code: their clients save 10%, and they earn 20% of every sale.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 mb-14">
          <a
            href="#enquire"
            className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-center transition"
          >
            Get your partner code
          </a>
          <Link
            href="/ats-cv-checker"
            className="px-6 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 font-semibold text-center transition"
          >
            Try the free ATS check (no signup)
          </Link>
        </div>
        <p className="-mt-10 mb-14 text-sm text-slate-400">
          Rather see it first? Choose &quot;A demo&quot; in the{" "}
          <a href="#enquire" className="text-sky-400 hover:text-sky-300 underline">form</a> and I&apos;ll show you round on a
          call.
        </p>

        <div id="offer" className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-7 mb-12 scroll-mt-20">
          <h2 className="text-xl font-bold mb-1">The partner offer</h2>
          <p className="text-sm text-slate-400 mb-5">
            For career coaches, CV writers, organisations and creators with a job-seeking audience.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {OFFER.map((o) => (
              <div key={o.title} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <p className="text-3xl font-extrabold text-sky-300 mb-1">{o.big}</p>
                <h3 className="font-semibold mb-2">{o.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{o.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-7 mb-12">
          <h2 className="text-xl font-bold mb-4">What your clients get</h2>
          <ul className="space-y-3">
            {CLIENT_GETS.map((f) => (
              <li key={f} className="flex gap-3 text-slate-200">
                <span className="text-sky-400">✓</span>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-7 mb-14">
          <h2 className="text-xl font-bold mb-3">Nothing added that isn&apos;t true</h2>
          <p className="text-slate-300 leading-relaxed">
            AI can easily add a skill or a percentage that sounds good. That&apos;s a risk
            for your clients: one invented claim can unravel an interview. GhostAI compares every
            suggestion with the original CV and flags anything new, so your client decides
            &quot;yes, that&apos;s true&quot; or removes it before anything is sent.
          </p>
        </div>

        <h2 className="text-2xl font-bold mb-6">What it does for your work</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-14">
          {COACH_BENEFITS.map((b) => (
            <div key={b.title} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
              <h3 className="font-semibold mb-2">{b.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{b.body}</p>
            </div>
          ))}
        </div>

        <h2 className="text-2xl font-bold mb-6">Who it&apos;s for</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-14">
          {WHO.map((w) => (
            <div key={w.title} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
              <h3 className="font-semibold mb-2">{w.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{w.body}</p>
            </div>
          ))}
        </div>

        <p className="-mt-8 mb-14 text-slate-300">
          Supporting a whole group? See{" "}
          <Link href="/for-universities" className="text-sky-400 hover:text-sky-300 underline">GhostAI for universities</Link>{" "}
          or{" "}
          <Link href="/for-organisations" className="text-sky-400 hover:text-sky-300 underline">for organisations</Link>.
        </p>

        <h2 className="text-2xl font-bold mb-6">How it works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-14">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/15 text-sky-300 font-bold mb-3">
                {s.n}
              </span>
              <h3 className="font-semibold mb-2">{s.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <div id="data" className="rounded-2xl border border-slate-800 bg-slate-900/50 p-7 mb-14 scroll-mt-20">
          <h2 className="text-xl font-bold mb-4">What happens to your clients&apos; CVs</h2>
          <ul className="space-y-3 text-slate-300 leading-relaxed">
            <li className="flex gap-3">
              <span aria-hidden className="text-sky-400">🔒</span>
              <span>Uploaded files are turned into text and are not stored on our servers.</span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden className="text-sky-400">🔒</span>
              <span>
                The CV text is remembered in the user&apos;s own browser. It&apos;s only kept with their
                account if they choose &quot;Save to my account&quot;, and they can remove it any time.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden className="text-sky-400">🔒</span>
              <span>
                Applications they track, and chats they keep, are stored with their account until they
                delete them.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden className="text-sky-400">🔒</span>
              <span>
                Anyone can delete their account from the Account page. That permanently removes their
                login, applications, saved CVs, chat history and reminders.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden className="text-sky-400">🔒</span>
              <span>AI suggestions are generated using OpenAI&apos;s API.</span>
            </li>
          </ul>
          <p className="mt-4 text-sm text-slate-400">
            Full details are in the{" "}
            <Link href="/privacy" className="text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline">
              privacy policy
            </Link>
            .
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-7 mb-12">
          <h2 className="text-xl font-bold mb-3">Who you&apos;ll be working with</h2>
          <p className="text-slate-300 leading-relaxed">
            I&apos;m Manjot, the founder of GhostAI, based in Leicester. I built it after my own job hunt
            felt like sending CVs into a void. GhostAI helps people prepare stronger applications. It
            doesn&apos;t guarantee interviews or offers, and users stay in control of everything on
            their CV.
          </p>
        </div>

        <EnquiryForm
          heading="Want your own partner code?"
          intro="Tell me who you support. I'll set you up to try it first, or show you round if you'd like a demo."
          button="Ask for a partner code"
          interest="A partner code"
        />
        <p className="mt-4 text-center text-sm text-slate-400">
          Prefer email?{" "}
          <a href={`mailto:${EMAIL}`} className="text-sky-400 hover:text-sky-300">{EMAIL}</a>
        </p>
      </div>
    </SimplePageShell>
  );
}
