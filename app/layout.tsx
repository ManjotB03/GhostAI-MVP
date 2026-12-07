import "./globals.css";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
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
    canonical: "/",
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
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_SCHEMA) }}
        />

        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-4ENL3PHNKD"
          strategy="afterInteractive"
        />

        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-4ENL3PHNKD');
          `}
        </Script>

        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "wcneusp32l");
          `}
        </Script>

        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
