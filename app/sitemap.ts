import type { MetadataRoute } from "next";

const BASE = "https://www.ghostaicorp.com";

// Public, indexable pages only. App pages (/ghost, /applications, /success) are blocked in robots.ts.
const PAGES: { path: string; freq: "weekly" | "monthly" | "yearly"; priority: number }[] = [
    { path: "", freq: "weekly", priority: 1.0 },
    { path: "/ats-cv-checker", freq: "weekly", priority: 0.9 },
    { path: "/signup", freq: "weekly", priority: 0.8 },
    { path: "/pricing", freq: "weekly", priority: 0.8 },
    { path: "/cv-rewrite", freq: "weekly", priority: 0.7 },
    { path: "/lifetime", freq: "weekly", priority: 0.7 },
    { path: "/for-universities", freq: "monthly", priority: 0.7 },
    { path: "/for-organisations", freq: "monthly", priority: 0.7 },
    { path: "/partners", freq: "monthly", priority: 0.7 },
    { path: "/compare/teal", freq: "monthly", priority: 0.6 },
    { path: "/compare/huntr", freq: "monthly", priority: 0.6 },
    { path: "/about", freq: "monthly", priority: 0.5 },
    { path: "/contact", freq: "yearly", priority: 0.4 },
    { path: "/refunds", freq: "yearly", priority: 0.3 },
    { path: "/privacy", freq: "yearly", priority: 0.3 },
    { path: "/terms", freq: "yearly", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
    return PAGES.map((p) => ({
        url: `${BASE}${p.path}`,
        lastModified: new Date(),
        changeFrequency: p.freq,
        priority: p.priority,
    }));
}
