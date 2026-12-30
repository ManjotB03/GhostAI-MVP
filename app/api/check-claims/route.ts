import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import OpenAI from "openai";
import { ATS_MODEL } from "@/lib/aiModels";
import { spellingRule } from "@/lib/aiStyle";
import { authOptions } from "@/lib/auth";
import { allow } from "@/lib/rateLimit";

export const runtime = "nodejs";

// POST /api/check-claims  { original, rewritten }
// Flags anything in the AI-rewritten CV that isn't supported by the user's
// original CV (skills, tools, employers, job titles, qualifications, numbers),
// so the user can confirm or remove it before they send the CV.
// Not counted against daily AI usage: it's a safety check, not a request.

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

const MAX_CHARS = 12000;

const SYSTEM = `You compare a job seeker's ORIGINAL CV with a REWRITTEN version.
List every claim in the REWRITTEN text that is NOT supported by the ORIGINAL. Check two kinds:

1. NEW FACTS: skills, tools, technologies, employers, job titles, qualifications, certifications,
   awards, dates, and any numbers or metrics (percentages, amounts, counts).
2. INFLATED CLAIMS: wording that makes the person's role, responsibility, seniority or impact
   bigger than the original supports, even with no new facts. Examples: "contributed to" -> "led",
   "helped with" -> "managed", "assisted" -> "owned", "part of a team" -> "headed the team",
   "worked on" -> "delivered", "involved in" -> "drove", a team project described as a solo
   achievement, or an outcome stated more strongly than the original ("improved" -> "transformed").

Rewording, tightening or re-ordering something that IS in the original, at the same strength, is
fine and must not be listed. So are spelling changes between US and UK English (e.g. "organized" -> "organised").
Respond as JSON:
{"newClaims":[{"claim":"<short description, e.g. 'Says you led the project; original says you contributed'>","where":"<the rewritten phrase, max 15 words>"}]}
Return {"newClaims":[]} if there are none. Maximum 10 items.`;

// Deterministic backstop: every number in the rewrite must appear in the original.
// Catches invented metrics even if the model misses them.
const NUMBER_WORDS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8",
  nine: "9", ten: "10", eleven: "11", twelve: "12", fifteen: "15", twenty: "20", fifty: "50",
  hundred: "100", thousand: "1000",
};

function numbersIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    out.add(m[0].replace(/,/g, "").replace(/\.0+$/, ""));
  }
  for (const w of text.toLowerCase().match(/[a-z]+/g) || []) {
    if (NUMBER_WORDS[w]) out.add(NUMBER_WORDS[w]);
  }
  return out;
}

function unsupportedNumbers(original: string, rewrittenRaw: string) {
  const known = numbersIn(original);
  // List numbering ("1.", "2)", "### 3.") is formatting, not a claim.
  const rewritten = rewrittenRaw.replace(/^(\s*(?:#{1,6}\s*)?(?:[-*]\s*)?)\d{1,2}[.)](?=\s)/gm, "$1");
  const found: { claim: string; where: string }[] = [];
  const seen = new Set<string>();
  for (const m of rewritten.matchAll(/\d[\d,]*(?:\.\d+)?%?/g)) {
    const raw = m[0];
    const n = raw.replace(/%$/, "").replace(/,/g, "").replace(/\.0+$/, "");
    if (known.has(n) || seen.has(n)) continue;
    seen.add(n);
    const i = m.index ?? 0;
    const where = rewritten.slice(Math.max(0, i - 50), i + raw.length + 50).replace(/\s+/g, " ").trim();
    found.push({ claim: `The number "${raw}" isn't in your original CV`, where });
  }
  return found.slice(0, 10);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Free for users, but each call costs money. Well above what normal use needs.
  if (!allow(`claims:${session.user.email}`, 60, 60 * 60_000)) {
    return NextResponse.json({ error: "Too many checks. Please try again later." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const original = String(body?.original || "").slice(0, MAX_CHARS).trim();
  const rewritten = String(body?.rewritten || "").slice(0, MAX_CHARS).trim();

  if (!original || !rewritten) {
    return NextResponse.json({ error: "Missing text" }, { status: 400 });
  }

  const numberClaims = unsupportedNumbers(original, rewritten);

  try {
    const completion = await client.chat.completions.create({
      model: ATS_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: `${SYSTEM}\n${spellingRule(original)}` },
        { role: "user", content: `ORIGINAL CV:\n${original}\n\nREWRITTEN:\n${rewritten}` },
      ],
    });

    let parsed: any = null;
    try {
      parsed = JSON.parse(completion.choices[0]?.message?.content || "{}");
    } catch {
      parsed = null;
    }

    const items = Array.isArray(parsed?.newClaims) ? parsed.newClaims : [];
    const aiClaims = items
      .filter((x: any) => x && typeof x.claim === "string" && x.claim.trim())
      .map((x: any) => ({
        claim: String(x.claim).slice(0, 140),
        where: typeof x.where === "string" ? x.where.slice(0, 160) : "",
      }));

    // Drop AI items that only restate a number the deterministic check already caught.
    const caught = numberClaims.map((c) => c.claim.match(/"([^"]+)"/)?.[1]).filter(Boolean) as string[];
    const extra = aiClaims.filter(
      (c: { claim: string; where: string }) => !caught.some((n) => c.claim.includes(n) && /number|metric|%|figure/i.test(c.claim))
    );

    return NextResponse.json({ newClaims: [...numberClaims, ...extra].slice(0, 12) });
  } catch (err: any) {
    console.error("CHECK CLAIMS ERROR:", err?.message || err);
    // The AI check failed; still return the deterministic number findings.
    if (numberClaims.length) return NextResponse.json({ newClaims: numberClaims, partial: true });
    return NextResponse.json({ error: "Check failed" }, { status: 500 });
  }
}
