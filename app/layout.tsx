import "./globals.css";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import CookieChoice from "./components/CookieChoice";
import Providers from "./providers";
import { SITE_SCHEMA } from "@/lib/schema";
import { Analytics } from "@vercel/analytics/react";

// Body text: Inter. Headings: Plus Jakarta Sans (see globals.css).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL("https://www.ghostaicorp.com"),
  title: "Job Application Tracker & CV Tailoring Tool | GhostAI",
  description:
    "GhostAI is a free job application tracker and CV tailoring tool. Tailor your CV to every job, track every application in one place, and get a reminder when you haven't heard back.",
  alternates: {
    // Each page points at itself unless it sets its own. "/" here told Google that
    // every page without one was a copy of the homepage.
    canonical: "./",
  },
  openGraph: {
    title: "Job Application Tracker & CV Tailoring Tool | GhostAI",
    description:
      "GhostAI is a free job application tracker and CV tailoring tool. Tailor your CV to every job, track every application in one place, and get a reminder when you haven't heard back.",
    url: "https://www.ghostaicorp.com",
    siteName: "GhostAI",
    locale: "en_GB",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Job Application Tracker & CV Tailoring Tool | GhostAI",
    description:
      "GhostAI is a free job application tracker and CV tailoring tool. Tailor your CV to every job, track every application in one place, and get a reminder when you haven't heard back.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      {/* data-clarity-mask hides all on-page text from Microsoft Clarity. */}
      <body data-clarity-mask="true">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_SCHEMA) }}
        />

        <Providers>{children}</Providers>
        <CookieChoice />
        <Analytics />
      </body>
    </html>
  );
}
