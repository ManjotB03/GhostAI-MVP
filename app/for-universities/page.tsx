import AudiencePage, { DATA_FAQS } from "../components/AudiencePage";

export const metadata = {
  title: "CV tailoring for university careers services | GhostAI",
  description:
    "GhostAI helps students and graduates tailor their CV to each job honestly, track applications and follow up. Discuss a small pilot for your careers service.",
  alternates: { canonical: "/for-universities" },
};

export default function ForUniversitiesPage() {
  return (
    <AudiencePage
      eyebrow="For university careers services"
      title="Support for the applications students send between appointments."
      intro="Your team can't sit with every student for every application. GhostAI helps them tailor their CV to a job ad without inventing experience, keep track of what they've sent, and remember to follow up."
      cta="Request a pilot"
      featuresTitle="What students and graduates can do"
      features={[
        {
          title: "Check a CV against a real job ad",
          body: "They see which of the job ad's keywords their CV covers, which are missing, and what to improve first. This part needs no account.",
        },
        {
          title: "Tailor it without overstating",
          body: "Anything the AI adds that isn't in their original CV is flagged, so they confirm it's true or take it out.",
        },
        {
          title: "Turn part-time work and projects into evidence",
          body: "Short prompts help them describe what they did and what changed because of it, in their own words.",
        },
        {
          title: "Keep track and follow up",
          body: "Every application sits in one place with the CV they used, plus an email reminder 7 and 14 days after applying.",
        },
      ]}
      sections={[
        {
          title: "How a careers team could use it",
          intro: "It sits alongside your advice. Everything here works today, with nothing to install.",
          cards: [
            {
              title: "In a CV workshop",
              body: "Everyone checks their own CV against a real job ad, then you talk through the gaps together. The check needs no account.",
            },
            {
              title: "Before an appointment",
              body: "Ask students to bring a tailored draft and the job ad, so the time goes on judgement rather than formatting.",
            },
            {
              title: "After an appointment",
              body: "They carry on with each new application, and the tracker shows them what they sent and what needs a follow-up.",
            },
            {
              title: "To teach honest use of AI",
              body: "Seeing which words the AI added, and deciding whether they're true, is a practical way to show why checking matters.",
            },
          ],
        },
        {
          title: "Why honest tailoring matters",
          cards: [
            {
              title: "For your students",
              body: "An invented skill can fall apart in an interview. Real experience, described in the employer's words, holds up.",
            },
            {
              title: "For employers you work with",
              body: "They meet people whose CVs describe what they've really done.",
            },
          ],
        },
      ]}
      stepsTitle="How a pilot could work"
      steps={[
        {
          title: "Your team tries it first",
          body: "Test it on a sample CV and job ad, and decide whether it fits the advice you already give.",
        },
        {
          title: "We agree a small group",
          body: "We settle who it's for, how long it runs, and what you'd need to see to call it useful.",
        },
        {
          title: "We review it together",
          body: "You get honest feedback on what helped and what didn't. There's no obligation to carry on.",
        },
      ]}
      faqs={[
        {
          q: "What does it cost?",
          a: "The free plan is open to any student today. Access for a group depends on its size and what you need, so we'd agree that with you before anything starts. To ask, choose \"Prices for a group\" in the form below.",
        },
        {
          q: "Can we see it first?",
          a: "Yes. Choose \"A demo\" in the form below and I'll show you round on a call. You can also try the free check yourself now.",
        },
        {
          q: "What would we agree before a pilot?",
          a: "What you want from it, who takes part, the start and end dates, what counts as useful, how feedback is collected, what happens to people's data, and any cost. I'll put it in a short written proposal you can change.",
        },
        {
          q: "Do we need to send you student records?",
          a: "No. Students choose whether to sign up and what to share. We don't need any student data from you.",
        },
        {
          q: "Is there a staff dashboard?",
          a: "Not at the moment. If you need reporting, tell us what would be useful and we'll be clear about what we can and can't provide.",
        },
        ...DATA_FAQS,
      ]}
      form={{
        heading: "Discuss institutional access",
        intro: "Ask for a demo, a pilot or group prices. I'll reply personally with answers or a time to talk.",
        button: "Send enquiry",
        orgType: "University or college",
        interest: "A pilot",
      }}
    />
  );
}
