import Link from "next/link";
import { CookieChoiceButton } from "@/app/components/CookieChoice";

const PROVIDERS = [
  { name: "OpenAI", what: "Writes the AI suggestions. It receives the text you submit, such as your CV, the job advert and your message." },
  { name: "Supabase", what: "Our database, held in France. It stores your account, chats, applications and saved CVs." },
  { name: "Vercel", what: "Runs the website and counts page visits. It also handles your requests, currently in the United States." },
  { name: "Stripe", what: "Takes payments. We never see or store your full card details." },
  { name: "Resend", what: "Sends our emails, such as follow-up reminders and receipts." },
  { name: "Google", what: "Sign-in, if you choose to sign in with Google. Google Analytics, only if you accept analytics cookies." },
  { name: "Microsoft Clarity", what: "Shows us how people use our public pages, only if you accept analytics cookies." },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white px-6 py-16">
      <div className="max-w-3xl mx-auto">
        <Link href="/" className="text-sky-400 hover:text-sky-300 text-sm">
          ← Back to GhostAI
        </Link>

        <h1 className="text-4xl font-bold mt-8 mb-4">Privacy Policy</h1>

        <p className="text-slate-400 mb-8">
          Last updated: 28 December 2026
        </p>

        <div className="space-y-8 text-slate-300 leading-relaxed">
          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              1. Overview
            </h2>
            <p>
              GhostAI helps users improve CVs, job applications, and interview
              preparation using AI-powered feedback. This Privacy Policy explains
              what information we collect, how we use it, and how we protect it.
              GhostAI is run from the UK by its founder, Manjot Bhoot, who is
              responsible for the information described here.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              2. Information We Collect
            </h2>
            <p>
              We may collect information you provide directly, including your
              name, email address, account details, CV content, job descriptions,
              prompts, uploaded files, and messages submitted to GhostAI.
            </p>
            <p className="mt-3">
              We also keep the applications you track, your notes, your plan, and how many AI requests you
              use each day. If you ask us to email you an ATS report, we keep your email address and score.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              3. How We Use Your Information
            </h2>
            <p>
              We use your information to provide AI feedback, improve CV and
              interview support, manage accounts, process subscriptions, improve
              the product, prevent misuse, and communicate important updates.
            </p>
            <p className="mt-3">
              Under UK data protection law, we rely on our contract with you to provide GhostAI, your consent
              for analytics cookies and marketing emails, our legitimate interest in keeping the service secure
              and improving it, and our legal duties for payment and tax records.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              4. CVs, Files, and Prompts
            </h2>
            <p>
              Content you upload or paste into GhostAI may be processed to
              generate feedback. You should avoid uploading information you do
              not want processed by the service. You remain responsible for
              reviewing and editing any AI-generated suggestions before using
              them.
            </p>
            <p className="mt-3">
              <strong className="text-white">Where your CV is kept.</strong> Uploaded files are not stored
              on our servers. To save you re-uploading, the text of your CV is remembered in your own browser
              (local storage) and is removed when you delete the chat it belongs to or clear your browser data.
              If you choose &quot;Save to my account&quot;, the text of that CV is stored with your account so
              you can use it on any device. This only happens when you ask for it, and you can remove it at
              any time with &quot;Remove from account&quot;, which deletes it from our servers. A tailored CV
              you save to the application tracker is stored with that application until you delete it.
            </p>
            <p className="mt-3">
              <strong className="text-white">Your chats.</strong> If you&apos;re signed in, the messages you
              send and GhostAI&apos;s replies are saved to your account so you can come back to them. They can
              include wording from your CV. They stay until you delete the chat or your account.
            </p>
            <p className="mt-3">
              <strong className="text-white">AI training.</strong> We use OpenAI&apos;s business API and
              have sharing for training switched off. OpenAI says it doesn&apos;t train its AI models on data
              sent this way unless the customer opts in. It may keep the data for up to 30 days to check for
              misuse, and may use some customers&apos; data to improve its safety checks.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              5. Third-Party Services
            </h2>
            <p>These companies process information for us so GhostAI can work:</p>
            <ul className="mt-3 space-y-2">
              {PROVIDERS.map((p) => (
                <li key={p.name}>
                  <strong className="text-white">{p.name}.</strong> {p.what}
                </li>
              ))}
            </ul>
            <p className="mt-3">
              Some of them handle information outside the UK, including in the United States. We don&apos;t
              sell your information.
            </p>
          </section>

          <section id="cookies" className="scroll-mt-8">
            <h2 className="text-2xl font-semibold text-white mb-3">
              6. Cookies and Analytics
            </h2>
            <p>
              We use essential cookies to keep you signed in, and your browser&apos;s storage to remember things
              like your CV text and your cookie choice.
            </p>
            <p className="mt-3">
              Google Analytics and Microsoft Clarity load only if you accept analytics cookies. Google Analytics
              counts visits and shows which pages are used. Clarity records
              how people move around our public pages, with the text on the page hidden. It doesn&apos;t run on
              the pages where you add or work on your CV, or on your tracker and account pages.
            </p>
            <p className="mt-3">
              Vercel also counts page visits for us, without third-party cookies.
            </p>
            <p className="mt-3">
              You can change your mind at any time:{" "}
              <CookieChoiceButton className="text-sky-400 underline underline-offset-2 hover:text-sky-300" />
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              7. Payments
            </h2>
            <p>
              Payments are processed by third-party payment providers. GhostAI
              does not store full payment card details directly.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              8. Data Retention
            </h2>
            <p>
              We keep your account, chats, applications and saved CVs until you delete them or your account. We
              don&apos;t currently delete inactive accounts automatically. Stripe keeps payment records after an
              account is deleted, because they&apos;re needed for tax and refunds.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              9. Your Rights
            </h2>
            <p>
              Depending on your location, you may have rights to access, correct,
              delete, or request a copy of your personal information. You can
              contact us to make a privacy-related request.
            </p>
            <p className="mt-3">
              You can delete your account yourself at any time from the{" "}
              <Link href="/account" className="text-sky-400 hover:text-sky-300">Account</Link> page. This
              permanently deletes your login, applications, saved CVs, chat history and reminders, and cancels
              any subscription.
            </p>
            <p className="mt-3">
              If you&apos;re unhappy with how we&apos;ve handled your information, please contact us first so we
              can put it right. You can also complain to the UK regulator, the{" "}
              <a href="https://ico.org.uk/make-a-complaint/" className="text-sky-400 hover:text-sky-300">
                Information Commissioner&apos;s Office
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              10. Security
            </h2>
            <p>
              We take reasonable steps to protect your information, but no online
              service can guarantee complete security. You should use strong
              passwords and avoid uploading unnecessary sensitive information.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-3">
              11. Contact
            </h2>
            <p>
              If you have questions about this Privacy Policy, contact us at{" "}
              <a
                href="mailto:ghostaicorp@gmail.com"
                className="text-sky-400 hover:text-sky-300"
              >
                ghostaicorp@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
