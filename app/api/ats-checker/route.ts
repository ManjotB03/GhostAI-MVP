import { NextResponse } from "next/server";
import OpenAI from "openai";
import { ATS_MODEL } from "@/lib/aiModels";
import { spellingRule } from "@/lib/aiStyle";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isOwnerEmail } from "@/lib/limits";
import { keywordMatch, scoreCv } from "@/lib/atsScore";

export const runtime = "nodejs";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// --- Guardrails ------------------------------------------------------------
// This route is intentionally PUBLIC (no auth) so visitors can try GhostAI
// before signing up. That makes input caps + rate limiting essential.
const MAX_CV_CHARS = 15000;
const MAX_JD_CHARS = 8000;
const MIN_CHARS = 50;

// Simple in-memory rate limit. Note: per-instance only (resets on redeploy and
// isn't shared across serverless instances). Good enough to stop casual abuse;
// swap for Upstash/Redis if this needs to be strict.
const RATE_LIMIT_MAX = 5; // requests
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // per hour
const hits = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

function rateLimit(ip: string): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = hits.get(ip);

  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { ok: true, retryAfterSec: 0 };
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { ok: true, retryAfterSec: 0 };
}

// Opportunistic cleanup so the map can't grow unbounded.
function sweep() {
  const now = Date.now();
  for (const [k, v] of hits) {
    if (now > v.resetAt) hits.delete(k);
  }
}

function clampScore(n: any): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function toStringArray(v: any, max = 12): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => typeof x === "string" && x.trim())
    .map((x) => String(x).trim())
    .slice(0, max);
}

export async function POST(request: Request) {
  try {
    if (hits.size > 5000) sweep();

    // Founder accounts skip the hourly cap.
    const session = await getServerSession(authOptions).catch(() => null);
    const isOwner = isOwnerEmail(session?.user?.email);

    const ip = getClientIp(request);
    const limited = isOwner ? { ok: true, retryAfterSec: 0 } : rateLimit(ip);

    if (!limited.ok) {
      return NextResponse.json(
        {
          error: "RATE_LIMITED",
          message:
            "You've used your free checks for now. Create a free account to keep going.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfterSec) },
        }
      );
    }

    const body = await request.json().catch(() => null);

    const cvRaw = typeof body?.cv === "string" ? body.cv.trim() : "";
    const jdRaw =
      typeof body?.jobDescription === "string" ? body.jobDescription.trim() : "";

    if (!cvRaw || !jdRaw) {
      return NextResponse.json(
        { error: "CV and job description are required." },
        { status: 400 }
      );
    }

    if (cvRaw.length < MIN_CHARS || jdRaw.length < MIN_CHARS) {
      return NextResponse.json(
        {
          error:
            "Please paste a bit more text — both your CV and the job description are needed to score a match.",
        },
        { status: 400 }
      );
    }

    // Cap input size (protects cost + latency).
    const cv = cvRaw.slice(0, MAX_CV_CHARS);
    const jobDescription = jdRaw.slice(0, MAX_JD_CHARS);

    // The score and keywords are calculated, so the same CV and job ad always
    // get the same result. Overall = 60% keyword match + 40% CV format checks.
    const format = scoreCv(cv);
    const kw = keywordMatch(cv, jobDescription, 30);
    const score = kw ? Math.round(kw.percent * 0.6 + format.score * 0.4) : format.score;

    // The AI only writes the 3 improvements. If it fails, the visitor still gets their score.
    let improvements: string[] = [];
    try {
      const completion = await client.chat.completions.create({
        model: ATS_MODEL,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'You are an ATS and CV expert. Return ONLY valid JSON: { "improvements": string[] } with exactly 3 concise, specific improvements that would make this CV a better match for this job. ' +
              "Only point out problems that are actually in the CV. Never suggest adding experience, skills, dates or numbers the person doesn't have; say \"if you have it\" where relevant. Never suggest changing or tailoring their past job titles, employers or dates: employers check these. Suggest the profile, bullet points or skills instead. Do not give a score. " + spellingRule(cv, jobDescription),
          },
          {
            role: "user",
            content: `CV:\n${cv}\n\nJob description:\n${jobDescription}${
              kw?.missing.length ? `\n\nKeywords from the job ad not found in the CV: ${kw.missing.join(", ")}` : ""
            }`,
          },
        ],
      });
      const parsed = JSON.parse(completion.choices?.[0]?.message?.content?.trim() || "{}");
      improvements = toStringArray(parsed?.improvements, 3);
    } catch (e: any) {
      console.error("ATS CHECKER AI ERROR:", e?.message || e);
    }

    const result = {
      score: clampScore(score),
      formatScore: format.score,
      keywordPercent: kw ? kw.percent : null,
      checks: format.checks,
      matchedKeywords: kw ? kw.matched.slice(0, 15) : [],
      missingKeywords: kw ? kw.missing.slice(0, 15) : [],
      improvements,
    };

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("ATS CHECKER ERROR:", error?.message || error);
    // Don't leak internal error details to a public endpoint.
    return NextResponse.json(
      { error: "ATS checker failed. Please try again." },
      { status: 500 }
    );
  }
}