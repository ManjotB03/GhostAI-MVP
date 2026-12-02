import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { lookup } from "dns/promises";
import net from "net";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";

// POST /api/job-from-url  { url }
// Reads a public job ad and returns { roleTitle, company, jobDescription }.
// Uses the schema.org JobPosting data most career sites publish (Greenhouse,
// Lever, Workable, Ashby, many company sites), falling back to page metadata.
// No AI call, so it costs nothing. Some boards (LinkedIn, Indeed) block
// automated reads; the client then asks the user to paste the description.

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8000;

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

async function assertPublicUrl(raw: string): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("bad-protocol");
  if (u.username || u.password) throw new Error("bad-url");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("blocked");
  const addrs = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("blocked");
  return u;
}

async function fetchPage(start: string): Promise<string> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    const u = await assertPublicUrl(url);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(u, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; GhostAI job importer)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) throw new Error("bad-redirect");
        url = new URL(loc, u).toString();
        continue;
      }
      if (!res.ok) throw new Error(`status-${res.status}`);
      const type = res.headers.get("content-type") || "";
      if (!/html|xml/i.test(type)) throw new Error("not-html");
      const reader = res.body?.getReader();
      if (!reader) return "";
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > MAX_BYTES) break;
        chunks.push(value);
      }
      return new TextDecoder().decode(Buffer.concat(chunks));
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("too-many-redirects");
}

function decodeEntities(s: string) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function htmlToText(html: string) {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, "\n\n")
      .replace(/<li[^>]*>/gi, "\n- ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*(\n\s*)+/g, "\n\n")
    .trim();
}

function findJobPosting(node: any): any {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = findJobPosting(n);
      if (f) return f;
    }
    return null;
  }
  const t = node["@type"];
  if (t === "JobPosting" || (Array.isArray(t) && t.includes("JobPosting"))) return node;
  return findJobPosting(node["@graph"]) || null;
}

function meta(html: string, key: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i");
  return decodeEntities((html.match(re) || html.match(re2) || [])[1] || "").trim();
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const url = String(body?.url || "").trim();
  if (!/^https?:\/\//i.test(url) || url.length > 1000) {
    return NextResponse.json({ error: "Enter a full job link starting with https://" }, { status: 400 });
  }

  let html = "";
  try {
    html = await fetchPage(url);
  } catch (err: any) {
    const blockedSite = /status-(401|403|429|999)/.test(String(err?.message));
    return NextResponse.json(
      {
        error: blockedSite
          ? "That site doesn't let us read its job pages. Paste the job description instead."
          : "We couldn't read that page. Paste the job description instead.",
      },
      { status: 422 }
    );
  }

  let roleTitle = "";
  let company = "";
  let jobDescription = "";

  for (const m of Array.from(html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi))) {
    try {
      const job = findJobPosting(JSON.parse(m[1].trim()));
      if (job) {
        roleTitle = String(job.title || "").trim();
        const org = job.hiringOrganization;
        company = String((typeof org === "string" ? org : org?.name) || "").trim();
        jobDescription = htmlToText(decodeEntities(String(job.description || "")));
        break;
      }
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }

  if (!roleTitle) roleTitle = meta(html, "og:title") || decodeEntities((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "").trim();
  if (!company) company = meta(html, "og:site_name");
  if (!jobDescription) jobDescription = meta(html, "og:description") || meta(html, "description");

  if (!roleTitle && !jobDescription) {
    return NextResponse.json({ error: "No job details found on that page. Paste the job description instead." }, { status: 422 });
  }

  return NextResponse.json({
    roleTitle: roleTitle.slice(0, 200),
    company: company.slice(0, 120),
    jobDescription: jobDescription.slice(0, 12000),
    // A short meta description isn't the full ad; tell the user to check it.
    partial: jobDescription.length < 400,
  });
}
