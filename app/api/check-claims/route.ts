import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import OpenAI from "openai";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";

// POST /api/check-claims  { original, rewritten }
// Flags anything in the AI-rewritten CV that isn't supported by the user's
// original CV (skills, tools, employers, job titles, qualifications, numbers),
// so the user can confirm or remove it before they send the CV.
// Not counted against daily AI usage: it's a safety check, not a request.

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

const MAX_CHARS = 12000;

const SYSTEM = `You compare a job seeker's ORIGINAL CV with a REWRITTEN version.
List every claim in the REWRITTEN text that is NOT supported by the ORIGINAL: skills, tools,
technologies, employers, job titles, qualifications, certifications, awards, dates, and any
numbers or metrics (percentages, amounts, counts). Rewording or re-ordering something that IS in
the original is fine and must not be listed. Only list genuinely new facts.
Respond as JSON: {"newClaims":[{"claim":"<the new item, short>","where":"<the rewritten phrase it appears in, max 15 words>"}]}.
Return {"newClaims":[]} if there are none. Maximum 10 items.`;

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const original = String(body?.original || "").slice(0, MAX_CHARS).trim();
  const rewritten = String(body?.rewritten || "").slice(0, MAX_CHARS).trim();

  if (!original || !rewritten) {
    return NextResponse.json({ error: "Missing text" }, { status: 400 });
  }

  try {
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_ATS_MODEL || "gpt-4.1-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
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
    const newClaims = items
      .filter((x: any) => x && typeof x.claim === "string" && x.claim.trim())
      .slice(0, 10)
      .map((x: any) => ({
        claim: String(x.claim).slice(0, 120),
        where: typeof x.where === "string" ? x.where.slice(0, 160) : "",
      }));

    return NextResponse.json({ newClaims });
  } catch (err: any) {
    console.error("CHECK CLAIMS ERROR:", err?.message || err);
    return NextResponse.json({ error: "Check failed" }, { status: 500 });
  }
}
