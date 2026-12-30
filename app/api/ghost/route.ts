import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import OpenAI from "openai";
import { CHAT_MODEL } from "@/lib/aiModels";
import { spellingRule } from "@/lib/aiStyle";
import { authOptions } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabaseServer";
import { LIMITS, isOwnerEmail, type Tier } from "@/lib/limits";
import { TIER_COLUMNS, effectiveTier } from "@/lib/tier";
import { isGeneralRole } from "@/lib/roles";

export const runtime = "nodejs";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

type Mode = "career" | "interview_mock";


function systemPrompt(mode: Mode) {
  if (mode === "interview_mock") {
    return `You are GhostAI, an expert interview coach.
Give tough but constructive feedback.
If the user provides an interview question or asks for an interview answer, answer directly and practically.
Use the uploaded CV/document as context when relevant.
Use previous saved chat context when it is supplied.
When useful, rewrite answers using STAR format and suggest improvements.

Return in Markdown with headings and bullet points when appropriate.`;
  }

  return `You are GhostAI, a practical career coach.
Always answer the user's actual request directly first.
If the user uploaded a CV/document, use it as context when relevant.
If previous saved chat context is supplied, use it carefully and only when relevant.
Do not force a generic CV review structure unless the user is clearly asking for a CV review, CV rewrite, CV improvement, CV analysis, bullet rewrite, ATS check, or profile assessment.
Be direct, specific, and include examples/templates where useful.

Return in Markdown with headings and bullet points when appropriate.`;
}

function isCvReviewRequest(userTask: string) {
  const t = userTask.toLowerCase();
  if (/\bats\b/.test(t)) return true;

  const keywords = [
    "review my cv",
    "review my resume",
    "cv review",
    "resume review",
    "improve my cv",
    "improve my resume",
    "rewrite my cv",
    "rewrite my resume",
    "cv bullet",
    "resume bullet",
    "profile summary",
    "improve this cv",
    "improve this resume",
    "analyze my cv",
    "analyse my cv",
    "analyze my resume",
    "analyse my resume",
    "review this document",
    "review this cv",
    "review this resume",
    "feedback on my cv",
    "feedback on my resume",
  ];

  return keywords.some((k) => t.includes(k));
}

function wantsMemory(userTask: string) {
  const t = userTask.toLowerCase();

  const triggers = [
    "using previous chats",
    "use previous chats",
    "based on previous chats",
    "based on earlier chats",
    "using earlier chats",
    "use earlier chats",
    "using what i said before",
    "use what i said before",
    "from my past chats",
    "from previous chats",
    "from earlier chats",
    "using my past chats",
    "based on what i said before",
    "using my old chats",
    "based on my old chats",
  ];

  return triggers.some((p) => t.includes(p));
}

function cleanMemoryText(input: string) {
  return String(input || "")
    .replace(/\r/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function getRecentChatMemory(email: string) {
  const { data, error } = await supabaseServer
    .from("ghost_chats")
    .select("title,task,response,created_at")
    .eq("email", email.toLowerCase())
    .order("created_at", { ascending: false })
    .limit(6);

  if (error || !data?.length) return "";

  const chunks = data.map((row, idx) => {
    const title = String(row.title || `Chat ${idx + 1}`);
    const task = String(row.task || "").slice(0, 500);
    const response = String(row.response || "").slice(0, 900);

    return `Previous Chat ${idx + 1}
Title: ${title}
User asked: ${task}
GhostAI answered: ${response}`;
  });

  return cleanMemoryText(chunks.join("\n\n---\n\n")).slice(0, 5000);
}

// The model doesn't know today's date; without it, it calls recent dates "in the future".
function todayLine() {
  const d = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
  return `Today's date is ${d}. Dates up to today are in the past, and "Present" means the person is in that role now.`;
}

// Rules shared by every CV review.
const REVIEW_RULES = `- Never invent experience, employers, dates, numbers or qualifications, and never suggest a specific replacement date or figure. If something looks wrong or is missing, ask the candidate to check it or fill it in, using a placeholder like [X%] or [start date].
- Only point out problems that are actually in this CV. If a check passes (for example, there is no home address or photo), don't mention it.
- In rewritten bullets, never add a result or outcome the CV doesn't state (no "resulting in increased visibility", "leading to higher engagement", "improving efficiency"). Keep the CV's own results; where a result is missing, end with a placeholder like "[result, e.g. X% more views]" for the candidate to fill in or delete.
- Never upgrade a skill level or seniority (if the CV says "Basic", don't call it "advanced"; "trained two editors" is not "led a team" unless the CV says so).
- If the same fact appears with different numbers in different places, point it out so the candidate can correct it.
- Do not give an ATS score or percentage; GhostAI calculates that separately.`;

// Rewritten bullets are shown next to the original, so the AI rephrases a real line instead
// of inventing outcomes. The claims check on /ghost reads only the "Rewritten:" lines.
const BULLET_FORMAT = `For each one, show the original line and your rewrite:
- **Original:** (the CV's own bullet, copied)
  **Rewritten:** (the same facts, stronger wording)
The rewrite may only use facts from that original line or elsewhere in the CV. Never add an outcome or benefit the CV doesn't state ("enhancing visibility", "improving efficiency", "ensuring alignment with goals", "increasing engagement"). If a result is missing, end with a placeholder like [result, e.g. X% more views] for the candidate to fill in or delete.`;

const GENERAL_ROLE_NOTE =
  "None chosen. This is a general CV review: judge the CV on its own merits for the kind of roles it already points to. Do not tailor it to an unrelated job title or add keywords for one.";

function generalReviewTask(instruction: string, clippedDoc: string, memoryText?: string) {
  return `USER REQUEST:
${instruction}

TARGET ROLE:
${GENERAL_ROLE_NOTE}

${memoryText?.trim() ? `PREVIOUS CHAT CONTEXT:\n${memoryText}\n` : ""}

CV (use as the only source of facts):
${clippedDoc}

IMPORTANT:
- ${todayLine()}
- Give honest, specific feedback a good recruiter would give. Quote the CV's own lines when you point at a problem.
${REVIEW_RULES}
- Problems to look for (mention only the ones that are there): the opening lines don't say who the person is and what they offer; duties written as responsibilities instead of results; content repeated in more than one place; length (about 2 pages for experienced people, 1 for early career); any role without dates, and unexplained gaps; vague filler phrases; spelling and grammar; personal details that aren't needed (full home address, date of birth, photo).

RESPONSE FORMAT (Markdown):

### 🔎 First Impression
2–3 sentences: what a recruiter takes away in a 10-second skim, and which roles this CV currently points to.

### 💪 What's Working
3–5 bullets.

### 🛠️ Top Fixes (most important first)
3–5 numbered fixes. For each: what is wrong (quote the line where possible) and exactly how to fix it.

### ✏️ Rewritten Bullet Points
Rewrite the 3–5 weakest bullets with strong action verbs. Do not add praise or adjectives the CV doesn't support (e.g. "high-performing").
${BULLET_FORMAT}

### 🎯 Roles This CV Fits Best
2–4 job titles it is strongest for, each with one sentence on what to emphasise when applying.`;
}

function buildFinalTask(
  userTask: string,
  docText?: string,
  targetRole?: string,
  memoryText?: string
) {
  const cleanTask = (userTask || "").trim();
  const general = isGeneralRole(targetRole);
  const role = general ? GENERAL_ROLE_NOTE : String(targetRole).trim();
  const hasDoc = !!docText?.trim();
  const hasMemory = !!memoryText?.trim();

  if (!hasDoc) {
    if (hasMemory) {
      return `USER REQUEST:
${cleanTask}

TARGET ROLE:
${role}

PREVIOUS CHAT CONTEXT:
${memoryText}

IMPORTANT:
- Use the previous chat context only where relevant.
- Answer the USER REQUEST directly first.
- Do not just summarize old chats unless the user asks for that.
- Keep the response practical and tailored.`;
    }

    return cleanTask;
  }

  const instruction =
    cleanTask ||
    "Please use this document as context and help me with my career question.";

  const clippedDoc = docText!.slice(0, 12000);

  if (isCvReviewRequest(instruction)) {
    if (general) return generalReviewTask(instruction, clippedDoc, memoryText);

    return `USER REQUEST:
${instruction}

TARGET ROLE:
${role}

${hasMemory ? `PREVIOUS CHAT CONTEXT:\n${memoryText}\n` : ""}

DOCUMENT (use as source context):
${clippedDoc}

IMPORTANT:
- ${todayLine()}
- Use the document as the main source of truth.
- Tailor your advice to the TARGET ROLE.
- Use previous chat context only if it genuinely helps.
- Be specific and practical.
${REVIEW_RULES}

RESPONSE FORMAT (Markdown):

### 🔎 Profile Summary
Give a concise overview of the candidate (3–4 bullets).

### 💪 Key Strengths
Highlight the strongest technical and professional skills.

### ⚡ High Impact Improvements
Explain what should change to make the CV stronger and more competitive.

### ✏️ Rewritten CV Bullet Points
Rewrite the 4–6 most important bullet points with strong action verbs, clearer language, and keywords for the TARGET ROLE only where they're true for this candidate.
${BULLET_FORMAT}

### 📈 Next Career Moves
Give 3–6 clear steps the candidate should take next to improve their career trajectory.`;
  }

  return `USER REQUEST:
${instruction}

TARGET ROLE:
${role}

${hasMemory ? `PREVIOUS CHAT CONTEXT:\n${memoryText}\n` : ""}

DOCUMENT / CV CONTEXT:
${clippedDoc}

IMPORTANT:
- ${todayLine()}
- First answer the USER REQUEST directly.
- Use the document as supporting context.
- Use previous chat context only where relevant.
- If the user is asking for an interview answer, write the actual answer.
- If the user is asking for scripting/help with speaking, make it sound natural and human.
- Only include ATS or CV review commentary if it is directly relevant to the user's request.
- Keep the response practical, polished, and ready to use.

If useful, structure your answer with headings such as:
### Direct Answer
### Why This Works
### Improved Version
### Next Steps

Only use headings when they help clarity.`;
}

// "Fix it" / "Fix all" on /ghost: correct only the flagged parts of the text the user already has.
// Kept separate from buildFinalTask so the request isn't mistaken for a new CV review.
function fixTask(userTask: string, docText: string) {
  return `${userTask}

ORIGINAL CV (the only source of truth):
${docText.slice(0, 12000)}

RULES:
- Return the corrected text only: no introduction, no notes, no explanation of what you changed.
- Fix every listed problem. Keep every other line exactly as it was, with the same headings, order and formatting.
- Only use facts, employers, skills, dates and numbers that are in the ORIGINAL CV. If a claim can't be supported, soften it to what the CV does say, use a placeholder like [X%], or remove it.`;
}

async function runAI(task: string, mode: Mode, temperature: number, spelling: string) {
  const completion = await openai.chat.completions.create({
    model: CHAT_MODEL,
    messages: [
      { role: "system", content: systemPrompt(mode) },
      { role: "user", content: `${task}\n\n${spelling}` },
    ],
    temperature,
  });

  const text = completion.choices?.[0]?.message?.content?.trim() || "";
  return text || "No response generated.";
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const email = session.user.email;
    const isOwner = isOwnerEmail(email);

    const body = await req.json().catch(() => null);

    const userTask = String(body?.task || "").trim();
    const mode = (String(body?.mode || "career") as Mode) || "career";
    const docText = String(body?.docText || "").trim();
    const targetRole = String(body?.targetRole || "");
    const isFix = body?.fix === true && !!docText;

    if (!userTask && !docText) {
      return NextResponse.json({ error: "Missing prompt" }, { status: 400 });
    }

    const cost = docText ? 2 : 1;

    const { data: userRow, error: userErr } = await supabaseServer
      .from("app_users")
      .select(TIER_COLUMNS)
      .eq("email", email)
      .maybeSingle();

    if (userErr) {
      return NextResponse.json(
        { error: "User read error", details: userErr.message },
        { status: 500 }
      );
    }

    const tier: Tier = effectiveTier(userRow);

    if (!isOwner && tier === "free" && mode === "interview_mock") {
      return NextResponse.json(
        {
          upgradeRequired: true,
          message: "Interview mock comes with the Job Hunt Pass: £19 once for 90 days, no renewal.",
        },
        { status: 402 }
      );
    }

    const memoryText = !isFix && wantsMemory(userTask)
      ? await getRecentChatMemory(email)
      : "";

    if (isOwner || tier === "ultimate") {
      const finalTask = isFix ? fixTask(userTask, docText) : buildFinalTask(userTask, docText, targetRole, memoryText);
      const result = await runAI(finalTask, mode, isFix ? 0.2 : 0.6, spellingRule(docText, userTask));
      return NextResponse.json({ result, tier: isOwner ? "owner" : tier, unlimited: true });
    }

    const dailyLimit = LIMITS[tier];
    const today = new Date().toISOString().slice(0, 10);

    const { data: usageRow, error: usageErr } = await supabaseServer
      .from("ai_usage")
      .select("count")
      .eq("email", email)
      .eq("date", today)
      .maybeSingle();

    if (usageErr) {
      return NextResponse.json(
        { error: "Usage read error", details: usageErr.message },
        { status: 500 }
      );
    }

    const used = usageRow?.count ?? 0;

    if (used + cost > dailyLimit) {
      return NextResponse.json(
        {
          error: "LIMIT_REACHED",
          limitReached: true,
          tier,
          used,
          limit: dailyLimit,
          cost,
          message:
            tier === "free"
              ? "You've used today's free AI requests. They reset at midnight UTC. The Job Hunt Pass gives you 45 a day: £19 once for 90 days, no renewal."
              : "You've used today's AI requests. They reset at midnight UTC.",
        },
        { status: 403 }
      );
    }

    const usedNext = used + cost;

    const { error: upsertErr } = await supabaseServer.from("ai_usage").upsert(
      { email, date: today, count: usedNext },
      { onConflict: "email,date" }
    );

    if (upsertErr) {
      return NextResponse.json(
        { error: "Usage write error", details: upsertErr.message },
        { status: 500 }
      );
    }

    const finalTask = isFix ? fixTask(userTask, docText) : buildFinalTask(userTask, docText, targetRole, memoryText);
    let result: string;
    try {
      result = await runAI(finalTask, mode, isFix ? 0.2 : 0.6, spellingRule(docText, userTask));
    } catch (err) {
      // They got nothing, so give the allowance back.
      await supabaseServer.from("ai_usage").update({ count: used }).eq("email", email).eq("date", today).eq("count", usedNext);
      throw err;
    }

    return NextResponse.json({
      result,
      tier,
      used: usedNext,
      limit: dailyLimit,
      cost,
    });
  } catch (err: any) {
    console.error("API /ghost ERROR:", err?.message || err);
    return NextResponse.json(
      { error: "Server error", details: err?.message || "Unknown" },
      { status: 500 }
    );
  }
}