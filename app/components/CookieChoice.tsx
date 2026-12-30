"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";

// Google Analytics and Microsoft Clarity load only if the visitor accepts.
// Clarity records visits, so it's also limited to the public pages listed here.
// It must never load where someone's CV can appear, or where they type their name and
// email (the enquiry forms). Any page not listed is excluded.
const CLARITY_PAGES = [
  "/", "/about", "/contact", "/cv-rewrite", "/lifetime",
  "/pricing", "/privacy", "/refunds", "/terms",
];
const clarityAllowed = (path: string) => CLARITY_PAGES.includes(path) || path.startsWith("/compare/");

const KEY = "ghostai_cookie_choice";
const OPEN_EVENT = "ghostai:cookie-choice";
type Choice = "accepted" | "rejected";

function readChoice(): Choice | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "accepted" || v === "rejected" ? v : null;
  } catch {
    return null;
  }
}

function clearAnalyticsCookies() {
  const host = window.location.hostname;
  const domains = ["", host, `.${host}`, `.${host.replace(/^www\./, "")}`];
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (!/^(_ga|_gid|_gat|_clck|_clsk)/.test(name)) continue;
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
    }
  }
}

const analyticsLoaded = () => "gtag" in window || "clarity" in window;

export default function CookieChoice() {
  const pathname = usePathname() || "/";
  const [choice, setChoice] = useState<Choice | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const saved = readChoice();
    setChoice(saved);
    setOpen(!saved);
    // Also removes cookies set before this choice existed.
    if (saved !== "accepted") clearAnalyticsCookies();

    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);

  // Clarity has no documented way to stop, so a fresh page load is what removes it
  // when someone moves from a public page to one it isn't allowed on.
  useEffect(() => {
    if (!clarityAllowed(pathname) && "clarity" in window) window.location.reload();
  }, [pathname]);

  const choose = (next: Choice) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage blocked: the choice still applies to this visit.
    }
    setChoice(next);
    setOpen(false);
    if (next === "rejected") {
      clearAnalyticsCookies();
      if (analyticsLoaded()) window.location.reload();
    }
  };

  return (
    <>
      {choice === "accepted" && (
        <>
          <Script src="https://www.googletagmanager.com/gtag/js?id=G-4ENL3PHNKD" strategy="afterInteractive" />
          <Script id="google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
              gtag('js', new Date());
              // Stripe adds its payment session ID to the success page address. Leave it out.
              var pageUrl = new URL(location.href);
              pageUrl.searchParams.delete('session_id');
              gtag('config', 'G-4ENL3PHNKD', { page_location: pageUrl.href });
            `}
          </Script>
        </>
      )}

      {choice === "accepted" && clarityAllowed(pathname) && (
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "wcneusp32l");
            window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
          `}
        </Script>
      )}

      {open && (
        <section
          aria-label="Cookie choice"
          className="fixed inset-x-3 bottom-3 z-[60] rounded-2xl border border-slate-700 bg-slate-900 p-4 text-white shadow-2xl sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-sm"
        >
          <p className="font-semibold">Can we use analytics cookies?</p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            They show us how people use GhostAI. We never record the pages where you work on your CV.{" "}
            <Link href="/privacy#cookies" className="text-sky-400 underline underline-offset-2 hover:text-sky-300">
              Read more
            </Link>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {(["rejected", "accepted"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => choose(c)}
                className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-semibold transition hover:bg-slate-700"
              >
                {c === "accepted" ? "Accept" : "Reject"}
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

// Footer and privacy page link that lets someone change their mind.
export function CookieChoiceButton({ className = "hover:text-slate-300" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      Cookie choices
    </button>
  );
}
