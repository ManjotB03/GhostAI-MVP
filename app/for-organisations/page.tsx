import Link from "next/link";
import AudiencePage, { DATA_FAQS } from "../components/AudiencePage";

export const metadata = {
  title: "Job search support for programmes and employers | GhostAI",
  description:
    "For bootcamps, charities, employability programmes and outplacement: help the people you support tailor honest applications and keep track of them.",
  alternates: { canonical: "/for-organisations" },
};

export default function ForOrganisationsPage() {
  return (
    <AudiencePage
      eyebrow="For bootcamps, charities and employers"
      title="Practical help for the people you support into work."
      intro="Whether they're finishing a course, coming back to work or leaving after a redundancy, people have to send a lot of applications. GhostAI helps them tailor each one honestly and keep track of them all."
      cta="Discuss a pilot"
      featuresTitle="Where it helps"
      features={[
        {
          title: "Bootcamps and training providers",
          body: "Learners turn projects and earlier jobs into CVs that match the roles they're applying for.",
        },
        {
          title: "Charities and employability programmes",
          body: "People get a clear next step for each application, and keep control of what's said about them.",
        },
        {
          title: "Employers making redundancies",
          body: "Give people who are leaving something practical to use from day one of their search.",
        },
        {
          title: "Your advisers",
          body: "People arrive with a tailored draft and a list of what they've applied for, so sessions can go further.",
        },
      ]}
      stepsTitle="How it could work"
      steps={[
        { title: "Try it yourself", body: "Run the free check on a sample CV and job ad. It takes a couple of minutes and needs no account." },
        { title: "Tell us about your group", body: "How many people, what kinds of jobs, and what good support looks like for you." },
        { title: "Start small", body: "We agree a small first group, then review what helped before deciding anything bigger." },
      ]}
      faqs={[
        {
          q: "What does it cost?",
          a: (
            <>
              Anyone can use the free plan today, and individual prices are on the{" "}
              <Link href="/pricing" className="text-sky-400 hover:text-sky-300 underline">pricing page</Link>. Access for a
              group depends on its size and needs, so we&apos;d agree that with you first.
            </>
          ),
        },
        {
          q: "I'm a career coach or CV writer. Is this the right page?",
          a: (
            <>
              The{" "}
              <Link href="/partners" className="text-sky-400 hover:text-sky-300 underline">partner page</Link> is a better
              fit. It explains the client discount and commission.
            </>
          ),
        },
        ...DATA_FAQS,
      ]}
      form={{
        heading: "Explore a partnership",
        intro: "Tell me who you support and what would help. I'll reply personally.",
        button: "Send enquiry",
        interest: "Access for a group",
      }}
    />
  );
}
