// Structured data (schema.org) for search engines and AI assistants.
// Rendered as a plain <script type="application/ld+json"> in the root layout,
// so it is in the raw HTML that crawlers read (not added later by JavaScript).
import { HOME_FAQS } from "./homeFaqs";

const SITE = "https://www.ghostaicorp.com";

export const SITE_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE}/#organization`,
      name: "GhostAI",
      url: SITE,
      logo: `${SITE}/ghostai-logo.png`,
      email: "ghostaicorp@gmail.com",
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "GhostAI",
      url: SITE,
      publisher: { "@id": `${SITE}/#organization` },
      description:
        "GhostAI is a job application tracker and CV tailoring tool. Tailor your CV to every job, track every application in one place, and get a reminder when you haven't heard back.",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE}/#app`,
      name: "GhostAI",
      url: SITE,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web browser",
      description:
        "Tailors your CV to each job description without adding skills you don't have, gives an ATS keyword match score, writes cover letters, and tracks every application with follow-up reminders.",
      publisher: { "@id": `${SITE}/#organization` },
      offers: [
        {
          "@type": "Offer",
          name: "Free",
          price: "0",
          priceCurrency: "GBP",
          url: `${SITE}/pricing`,
        },
        {
          "@type": "Offer",
          name: "Job Hunt Pass (90 days, no renewal)",
          price: "19",
          priceCurrency: "GBP",
          url: `${SITE}/pricing`,
        },
      ],
    },
    {
      "@type": "Service",
      "@id": `${SITE}/cv-rewrite#service`,
      name: "CV Rewrite",
      serviceType: "CV writing",
      url: `${SITE}/cv-rewrite`,
      provider: { "@id": `${SITE}/#organization` },
      areaServed: "Worldwide",
      description:
        "Your CV rewritten by a person for one target role, with a 5-minute video walkthrough of every change, back within 48 hours. Includes lifetime GhostAI access.",
      offers: {
        "@type": "Offer",
        price: "49",
        priceCurrency: "GBP",
        url: `${SITE}/cv-rewrite`,
      },
    },
  ],
};

// Homepage only: search engines expect FAQ data just on the page that shows the questions.
export const HOME_FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${SITE}/#faq`,
  mainEntity: HOME_FAQS.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};
