"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import Image from "next/image";
import EmailCapture from "../components/EmailCapture";
import FileDropTextarea from "../components/FileDropTextarea";
import SampleCheck from "../components/SampleCheck";
import { track } from "../components/track";

const SCORE_ANSWER =
  "On GhostAI's checker, 70% or higher means your CV covers most of the job ad's keywords and passes most of our format checks. It's our own score, not one an employer sees, and there's no pass mark that applies everywhere.";
const TAILOR_ANSWER =
  "Yes, for jobs you really want. Using the job ad's own words for things you've done makes it easier for a recruiter to see you fit. Only add what's true for you.";

const REJECT_ANSWER =
  "It depends how the employer sets it up. Some use screening questions, such as whether you have the right to work, and some search or sort applications by keywords. We can't see any employer's settings, so nobody outside can tell you for certain.";
const GRADUATE_ANSWER =
  "Yes. Paste the job ad for the scheme and check your CV against it. Some schemes ask for an application form or online tests instead of a CV, so check what yours needs first.";

export default function ATSCheckerPage() {
  const { status: authStatus } = useSession();

  // Carry the CV + job ad into the CV coach so the user doesn't paste them again.
  // Stored only in this browser (localStorage), read once by the CV coach.
  const continueToCoach = () => {
    track("ats_to_coach", { signed_in: authStatus === "authenticated" });
    try {
      localStorage.setItem(
        "ghostai_handoff",
        JSON.stringify({ cv: cv.slice(0, 12000), jd: jobDescription.slice(0, 6000), ts: Date.now() })
      );
    } catch {
      /* storage blocked: the user can still paste manually */
    }
    window.location.href = authStatus === "authenticated" ? "/ghost" : "/signup?next=/ghost";
  };

  const [cv, setCv] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState("");
  const [rateLimited, setRateLimited] = useState(false);

  // The score appears below two tall boxes, so bring it into view.
  const resultsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (results) resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [results]);

  async function handleCheck() {
    if (loading) return;
    setError("");
    if (cv.trim().length < 50 || jobDescription.trim().length < 50) {
      setResults(null);
      setError(
        cv.trim().length < 50
          ? "Add your CV first: paste the text or upload the file."
          : "Add the job description too, so there's something to compare your CV with."
      );
      return;
    }
    track("ats_check_started");
    setLoading(true);
    setRateLimited(false);
    setResults(null);

    try {
      const res = await fetch("/api/ats-checker", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cv,
          jobDescription,
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.status === 429) {
        // Rate limit is a conversion moment, not an error.
        setRateLimited(true);
        track("ats_check_limit");
        return;
      }

      if (!res.ok) {
        setError(data?.error || "Something went wrong.");
        return;
      }

      setResults(data);
      track("ats_check_completed", { has_keywords: data?.keywordPercent != null });
    } catch (err: any) {
      setError(err?.message || "ATS checker failed.");
    } finally {
      setLoading(false);
    }
  }

  const scoreColor =
    results?.score >= 70
      ? "bg-emerald-500"
      : results?.score >= 40
      ? "bg-amber-500"
      : "bg-red-500";

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      {/* NAV */}
      <nav className="border-b border-slate-800 sticky top-0 z-40 bg-slate-950/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/ghostai-icon.svg"
              alt="GhostAI ATS CV checker logo"
              width={30}
              height={30}
              unoptimized
            />
            <span className="text-xl font-bold text-white">GhostAI</span>
          </Link>

          <Link
            href="/signup"
            className="bg-sky-500 hover:bg-sky-600 transition px-5 py-2 rounded-lg font-semibold text-white shadow-lg shadow-sky-500/20"
          >
            Sign up free
          </Link>
        </div>
      </nav>

      {/* HERO */}
      <section className="max-w-4xl mx-auto px-6 pt-16 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold mb-6">
          Free ATS CV checker: see what your CV is missing
        </h1>

        <p className="text-lg sm:text-xl text-slate-300 mb-8">
          Paste your CV (or resume) and a job ad to get a match score, the missing keywords and 3
          improvements. Then tailor it honestly: GhostAI flags anything it adds that wasn&apos;t in your CV.
        </p>

        <div className="flex flex-wrap justify-center gap-3 mb-12">
          <span className="bg-slate-900 border border-slate-700 px-4 py-2 rounded-full text-sm text-slate-300">
            Free
          </span>

          <span className="bg-slate-900 border border-slate-700 px-4 py-2 rounded-full text-sm text-slate-300">
            No signup
          </span>

          <span className="bg-slate-900 border border-slate-700 px-4 py-2 rounded-full text-sm text-slate-300">
            Instant results
          </span>
        </div>

        {!results && !rateLimited && (
          <p className="-mt-6 mb-10 text-sm">
            <a href="#example" className="text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline">
              See an example result
            </a>
          </p>
        )}
      </section>

      {/* TOOL */}
      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <FileDropTextarea
            label="Your CV"
            value={cv}
            onChange={setCv}
            placeholder="Type or paste your full CV here, or drop in the file..."
          />

          <FileDropTextarea
            label="The job description"
            value={jobDescription}
            onChange={setJobDescription}
            placeholder="Type or paste the job description here, or drop in the file..."
          />
        </div>

        <p className="mt-4 flex items-start gap-2 text-xs text-slate-400 leading-relaxed">
          <span aria-hidden className="text-sky-400">🔒</span>
          <span>
            GhostAI calculates your score itself. Your CV and the job description are also sent to our AI
            provider (OpenAI) to write the 3 improvements, then discarded. We don&apos;t save them, and uploaded files aren&apos;t stored.{" "}
            <a href="/privacy" className="text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline">
              Privacy policy
            </a>
          </span>
        </p>

        <button
          onClick={handleCheck}
          disabled={loading}
          className="w-full mt-6 bg-sky-500 hover:bg-sky-600 disabled:opacity-70 transition py-4 rounded-2xl font-bold text-lg text-white shadow-lg shadow-sky-500/20"
        >
          {loading ? "Checking your CV..." : "Check my CV →"}
        </button>

        {error && (
          <div role="alert" className="mt-6 bg-red-500/10 border border-red-500/30 text-red-300 p-4 rounded-xl">
            {error}
          </div>
        )}

        {/* Rate limited -> signup prompt */}
        {rateLimited && (
          <div className="mt-6 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-6 text-center">
            <p className="text-lg font-semibold text-white mb-2">
              You&apos;ve used your free checks for now
            </p>
            <p className="text-slate-300 mb-5">
              You can run more in about an hour. Or tailor your CV for this job now with a free
              account. Your CV and the job ad come with you.
            </p>
            <button
              type="button"
              onClick={continueToCoach}
              className="inline-block bg-sky-500 hover:bg-sky-400 transition px-7 py-3 rounded-xl font-bold text-slate-950"
            >
              Tailor my CV for free →
            </button>
          </div>
        )}

        {!results && !rateLimited && <SampleCheck />}

        {/* RESULTS */}
        {results && (
          <div ref={resultsRef} className="mt-12 scroll-mt-20 bg-slate-900/70 border border-slate-800 rounded-3xl p-5 sm:p-8">
            <div className="flex justify-center mb-10">
              <div
                className={`w-40 h-40 rounded-full ${scoreColor} flex items-center justify-center text-5xl font-extrabold text-slate-950`}
              >
                {results.score}%
              </div>
            </div>

            {/* How the score was worked out */}
            {Array.isArray(results.checks) && (
              <div className="-mt-4 mb-10 mx-auto max-w-2xl">
                <p className="text-center text-sm text-slate-400">
                  {results.keywordPercent !== null && results.keywordPercent !== undefined ? (
                    <>
                      Keyword match <span className="text-slate-200 font-semibold">{results.keywordPercent}%</span> (60%
                      of the score) + CV format <span className="text-slate-200 font-semibold">{results.formatScore}/100</span>{" "}
                      (40%). The same CV and job ad always get the same score.
                    </>
                  ) : (
                    <>
                      The job description was too short to match keywords, so this is your CV format score only. Paste the
                      full job ad for a match score.
                    </>
                  )}
                </p>
                <div className="mt-6 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-5 text-center">
                  <p className="font-semibold text-white">
                    {results.missingKeywords?.length
                      ? `${results.missingKeywords.length} ${results.missingKeywords.length === 1 ? "keyword" : "keywords"} from this job ad ${results.missingKeywords.length === 1 ? "isn't" : "aren't"} in your CV yet`
                      : "Next: make your bullet points stronger for this job"}
                  </p>
                  <p className="mt-1 mb-4 text-sm text-slate-300">
                    GhostAI can rewrite your CV for this job, and flags anything it adds that you didn&apos;t say.
                  </p>
                  <button
                    type="button"
                    onClick={continueToCoach}
                    className="rounded-xl bg-sky-500 hover:bg-sky-400 transition px-6 py-3 font-bold text-slate-950"
                  >
                    Tailor my CV for this job →
                  </button>
                  <p className="mt-2 text-xs text-slate-400">
                    {authStatus === "authenticated" ? "Nothing to paste again." : "Free account, no card. Nothing to paste again."}
                  </p>
                </div>
                <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                  {results.checks.map((c: { id: string; label: string; points: number; max: number; tip: string }) => {
                    const full = c.points === c.max;
                    return (
                      <li key={c.id} className="flex items-start gap-2">
                        <span
                          aria-hidden
                          className={full ? "text-emerald-400" : c.points > 0 ? "text-amber-400" : "text-red-400"}
                        >
                          {full ? "✓" : c.points > 0 ? "◐" : "✗"}
                        </span>
                        <span>
                          <span className="text-slate-200">{c.label}</span>
                          <span className="text-slate-500"> · {c.points}/{c.max}</span>
                          {!full && <span className="block text-xs text-slate-400">{c.tip}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Missing */}
              <div>
                <h3 className="text-2xl font-bold mb-4 text-red-400">
                  Missing Keywords
                </h3>
                <p className="-mt-2 mb-3 text-xs text-slate-400">
                  Words the job ad uses that your CV doesn&apos;t. Only add them if they&apos;re true for you.
                </p>

                <div className="flex flex-wrap gap-2">
                  {results.missingKeywords?.length ? (
                    results.missingKeywords.map((item: string) => (
                      <span
                        key={item}
                        className="bg-red-500/15 border border-red-500/30 text-red-300 px-3 py-2 rounded-full text-sm"
                      >
                        ✕ {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500 text-sm">
                      No obvious gaps found.
                    </span>
                  )}
                </div>
              </div>

              {/* Matched */}
              <div>
                <h3 className="text-2xl font-bold mb-4 text-emerald-400">
                  Matched Keywords
                </h3>

                <div className="flex flex-wrap gap-2">
                  {results.matchedKeywords?.length ? (
                    results.matchedKeywords.map((item: string) => (
                      <span
                        key={item}
                        className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-3 py-2 rounded-full text-sm"
                      >
                        ✓ {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500 text-sm">
                      No strong matches found.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Improvements */}
            {results.improvements?.length > 0 && (
              <div className="mt-12">
                <h3 className="text-2xl sm:text-3xl font-bold mb-6">
                  Top 3 Improvements
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {results.improvements.map((item: string, index: number) => (
                    <div
                      key={index}
                      className="bg-slate-950 border border-slate-800 rounded-2xl p-5"
                    >
                      <div className="text-sky-400 text-2xl font-bold mb-3">
                        {index + 1}
                      </div>

                      <p className="text-slate-300">{item}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Email capture */}
            <div className="mt-12 rounded-2xl border border-slate-800 bg-slate-950 p-6">
              <h3 className="text-xl font-bold mb-1">Email me this report</h3>
              <p className="text-slate-400 text-sm mb-4">
                Get your score, keywords and improvements in your inbox, so you have them when you edit your CV.
              </p>
              <EmailCapture source="ats-report" buttonLabel="Send my report" report={results} />
            </div>

            {/* CTA */}
            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={continueToCoach}
                className="inline-block bg-sky-500 hover:bg-sky-400 transition px-8 py-4 rounded-2xl font-bold text-slate-950 text-lg shadow-lg shadow-sky-500/20"
              >
                Tailor my CV for this job →
              </button>
              <p className="text-sm text-slate-400 mt-3">
                Your CV and this job ad come with you, so there&apos;s nothing to paste again.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* SEO ARTICLE */}
      <section className="max-w-4xl mx-auto px-6 pb-24">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-8">
          <h2 className="text-3xl sm:text-4xl font-bold mb-6">
            What is an ATS score and why does it matter?
          </h2>

          <div className="space-y-5 text-slate-300 leading-relaxed">
            <p>
              An ATS score measures how well your CV matches a job description.
              ATS stands for{" "}
              <a
                href="https://en.wikipedia.org/wiki/Applicant_tracking_system"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-400 underline-offset-2 hover:underline"
              >
                Applicant Tracking System
              </a>{" "}
              — software used by many employers and recruiters to scan CVs before a
              human reviews them. Widely used systems include Workday, Greenhouse,
              Lever and Oracle Taleo.
            </p>

            <p>
              Employers set these systems up differently. Many let recruiters search or
              sort applications by keywords and skills, so a CV that doesn&apos;t use the
              job ad&apos;s own words can be harder to find.
            </p>

            <p>
              This is why tailoring your CV for every application matters. A generic
              CV can look strong but still leave out the exact terms a recruiter for that
              role is looking for.
            </p>

            <p>
              The score here is GhostAI&apos;s own. It isn&apos;t the score an employer sees, and
              we can&apos;t know how a particular employer screens applications. Use it to
              compare versions of your CV and find gaps, not to predict a result.
            </p>

            <p>
              GhostAI helps you improve your CV by identifying
              missing keywords, highlighting matched skills, and suggesting practical
              CV improvements. Keywords are matched on the words themselves, so check
              whether you already show a skill in different words.
            </p>

            <p>
              Questions about your result or the checker? Email{" "}
              <a href="mailto:ghostaicorp@gmail.com" className="text-sky-400 hover:text-sky-300">
                ghostaicorp@gmail.com
              </a>
              .
            </p>

            <p>
              While ATS optimisation is important, recruiters still review your
              experience, achievements, and communication skills. The goal is not to
              &ldquo;trick&rdquo; ATS systems, but to make your CV clearer, more
              relevant, and easier for both software and recruiters to understand.
            </p>
          </div>
        </div>
      </section>

      {/* GRADUATES */}
      <section className="max-w-4xl mx-auto px-6 pb-20 scroll-mt-20" id="graduates">
        <h2 className="text-3xl font-bold mb-4">Checking a graduate CV with little experience</h2>
        <p className="text-slate-300 leading-relaxed mb-6">
          A low score on a first CV often means the evidence is there but described in different words. Work through
          these before you check again:
        </p>
        <ol className="space-y-4 text-slate-300 leading-relaxed list-decimal pl-5">
          <li>
            <strong className="text-white">Look at the missing keywords and ask where you&apos;ve done it.</strong> A
            dissertation can show research and data analysis. A bar job can show handling complaints and cash.
          </li>
          <li>
            <strong className="text-white">Say what you did, then what changed.</strong> &ldquo;Worked in a team on a
            group project&rdquo; says less than &ldquo;Built the survey for a four-person project and presented the
            results to our tutor&rdquo;.
          </li>
          <li>
            <strong className="text-white">Use the job ad&apos;s word when it&apos;s true.</strong> If the ad says
            &ldquo;stakeholders&rdquo; and you dealt with society sponsors, you can say so.
          </li>
          <li>
            <strong className="text-white">Leave out what you can&apos;t back up.</strong> A higher score isn&apos;t worth
            a skill you&apos;d struggle to talk about in an interview.
          </li>
        </ol>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-6 pb-24">
        <h2 className="text-3xl sm:text-4xl font-bold mb-8 text-center">
          Free ATS CV Checker FAQs
        </h2>

        <div className="space-y-4">
          {[
            {
              q: "What is a good ATS score?",
              a: SCORE_ANSWER,
            },
            {
              q: "Is this ATS checker free?",
              a: "Yes. GhostAI's ATS CV checker is free to use and does not require signup to get your initial score and keyword feedback.",
            },
            {
              q: "Should I tailor my CV for every job?",
              a: TAILOR_ANSWER,
            },
            {
              q: "Can ATS software reject my CV automatically?",
              a: REJECT_ANSWER,
            },
            {
              q: "Does GhostAI guarantee interviews?",
              a: "No. GhostAI helps improve your CV, ATS match, and interview preparation, but it cannot guarantee interviews or job offers.",
            },
            {
              q: "Does it work for graduate schemes and first jobs?",
              a: GRADUATE_ANSWER,
            },
          ].map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
            >
              <h3 className="text-xl font-semibold mb-2">{item.q}</h3>
              <p className="text-slate-300 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: "What is a good ATS score?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: SCORE_ANSWER,
                },
              },
              {
                "@type": "Question",
                name: "Is this ATS checker free?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Yes. GhostAI's ATS CV checker is free to use and does not require signup to get your initial score and keyword feedback.",
                },
              },
              {
                "@type": "Question",
                name: "Should I tailor my CV for every job?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: TAILOR_ANSWER,
                },
              },
              {
                "@type": "Question",
                name: "Can ATS software reject my CV automatically?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: REJECT_ANSWER,
                },
              },
              {
                "@type": "Question",
                name: "Does GhostAI guarantee interviews?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "No. GhostAI helps improve your CV, ATS match, and interview preparation, but it cannot guarantee interviews or job offers.",
                },
              },
              {
                "@type": "Question",
                name: "Does it work for graduate schemes and first jobs?",
                acceptedAnswer: { "@type": "Answer", text: GRADUATE_ANSWER },
              },
            ],
          }),
        }}
      />
    </main>
  );
}
