"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import ModernLayout from "../components/ModernLayout";
import ProofLineBuilder from "../components/ProofLineBuilder";
import GettingStarted from "../components/GettingStarted";
import { motion } from "framer-motion";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { DOC_TEMPLATES, downloadPdf, downloadWord, type DocTemplate } from "@/lib/exportDoc";
import { GENERAL_ROLE, OTHER_ROLES, TECH_ROLES, isGeneralRole } from "@/lib/roles";
import { jobAdFrom } from "@/lib/jobAd";
import { track } from "../components/track";
import { keywordMatch, scoreCv, type AtsCheck, type KeywordMatch } from "@/lib/atsScore";

// The claims check should only look at text GhostAI wrote as CV content.
// Reviews and advice contain numbered lists and quotes that aren't claims.
function claimsCheckText(resp: string) {
  const section = resp.match(/#{2,4}[^\n]*rewritten[^\n]*\n([\s\S]*?)(?=\n#{2,4}\s|$)/i);
  if (section) {
    const rewritten = section[1]
      .split("\n")
      .filter((l) => /rewritten\s*:/i.test(l))
      .map((l) => l.replace(/^.*?rewritten\s*:\s*/i, ""));
    return rewritten.length ? rewritten.join("\n") : section[1];
  }
  if (/#{2,4}[^\n]*(first impression|top fixes|what's working|direct answer|why this works)/i.test(resp)) return "";
  return resp;
}

type Mode = "career" | "interview_mock";

type Chat = {
  id: string;
  title: string;
  createdAt: number;
  mode: Mode;
  targetRole: string;
  customRole: string;
  task: string;
  response: string;
  fileName?: string | null;
  atsScore: number | null;
};

const STARTER_PROMPTS = [
  "Review my CV and tell me what to fix first",
  "Write a cover letter for this job using my CV",
  "Help me answer: “Tell me about yourself”",
  "How can I switch into tech?",
  "Write me a salary negotiation script for my next offer",
  "What should I do in the next 30 days to get interviews?",
];

function cleanText(input: string) {
  return input
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function makeTitle(task: string, fileName?: string | null) {
  const t = (task || "").trim();
  if (t) return t.length > 48 ? t.slice(0, 48) + "…" : t;
  if (fileName) return `(file) ${fileName}`;
  return "New chat";
}

async function extractFileTextViaServer(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);

  const res = await fetch("/api/filetext", { method: "POST", body: form });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || data?.details || "File extraction failed");
  }

  const text = String(data?.text || "").trim();
  return cleanText(text);
}

function clampScore(n: number) {
  if (Number.isNaN(n)) return null;
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
}

function extractAtsScore(raw: string): { score: number | null; cleaned: string } {
  const match = raw.match(/ATS_SCORE:\s*(\d{1,3})\b/i);
  const score = match ? clampScore(parseInt(match[1], 10)) : null;
  const cleaned = raw.replace(/\n?\s*ATS_SCORE:\s*\d{1,3}\s*$/i, "").trim();
  return { score, cleaned };
}

function dbToChat(row: any): Chat {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    mode: (row.mode as Mode) || "career",
    targetRole: row.target_role || GENERAL_ROLE,
    customRole: row.custom_role || "",
    task: row.task || "",
    response: row.response || "",
    fileName: row.file_name || null,
    atsScore: row.ats_score ?? null,
  };
}

// CVs are remembered in this browser only (localStorage), per chat, so users can
// reopen a chat or start a new one without re-uploading. Never sent to our database.
type CvMemory = { text: string; name: string };

function writeCvMemory(chatId: string, text: string, name: string) {
  try {
    const v = JSON.stringify({ text: text.slice(0, 12000), name });
    localStorage.setItem(`ghostai_cv_${chatId}`, v);
    localStorage.setItem("ghostai_cv_last", v);
  } catch {
    /* storage full or blocked: user can re-attach */
  }
}

function readCvMemory(key: string): CvMemory | null {
  try {
    const raw = localStorage.getItem(key === "last" ? "ghostai_cv_last" : `ghostai_cv_${key}`);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return typeof v?.text === "string" && v.text.trim() ? { text: v.text, name: String(v.name || "") } : null;
  } catch {
    return null;
  }
}

export default function GhostClient({
  initialPrompt = "",
}: {
  initialPrompt?: string;
}) {
  const { data: session } = useSession();

  const [mode, setMode] = useState<Mode>("career");
  const [targetRole, setTargetRole] = useState(GENERAL_ROLE);
  const [customRole, setCustomRole] = useState("");
  const effectiveTargetRole = (customRole.trim() || targetRole).trim();
  const generalReview = isGeneralRole(effectiveTargetRole);

  const [task, setTask] = useState(initialPrompt);
  const [response, setResponse] = useState("");
  
  const [atsScore, setAtsScore] = useState<number | null>(null);
  // How the score was worked out (only for scores calculated this session).
  const [atsDetail, setAtsDetail] = useState<{
    checks: AtsCheck[];
    kwBefore: KeywordMatch | null;
    kwAfter: KeywordMatch | null;
  } | null>(null);
  // "New claims" check: facts in the AI rewrite that weren't in the original CV.
  const [claims, setClaims] = useState<{ claim: string; where: string }[] | null>(null);
  const [checkingClaims, setCheckingClaims] = useState(false);
  const [confirmedClaims, setConfirmedClaims] = useState<string[]>([]);
  const [fixingClaim, setFixingClaim] = useState<string | null>(null);

  // Compare a rewrite with the original CV and list anything new or inflated.
  const runClaimsCheck = (rewritten: string) => {
    setClaims(null);
    setConfirmedClaims([]);
    if (!docText || !rewritten) return;
    setCheckingClaims(true);
    fetch("/api/check-claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ original: docText.slice(0, 12000), rewritten: rewritten.slice(0, 12000) }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setClaims(Array.isArray(d?.newClaims) ? d.newClaims : null))
      .catch(() => setClaims(null))
      .finally(() => setCheckingClaims(false));
  };

  // Ask the AI to correct flagged claims (one, or all at once) in the current answer, then re-check.
  // fixingClaim holds the claim being fixed, or FIX_ALL while fixing everything.
  const fixClaims = async (list: { claim: string; where: string }[], key: string) => {
    if (fixingClaim || list.length === 0) return;
    setFixingClaim(key);
    try {
      const problems = list.map((c, i) => `${i + 1}) ${c.claim}${c.where ? ` (in: "${c.where}")` : ""}`);
      const task = [
        `Below is the text you gave me. ${
          list.length === 1 ? "One part is" : `${list.length} parts are`
        } not supported by my original CV (attached).`,
        "Problems:",
        ...problems,
        "Rewrite only those parts so they match what my original CV actually says (same strength, no invented facts or numbers). " +
          "If something can't be supported, use a placeholder like [X%] or remove it.",
        "Change nothing else and keep the same headings and format. Return the full corrected text only.",
        "",
        "Text:",
        response.slice(0, 10000),
      ].join("\n");
      const res = await fetch("/api/ghost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, mode: "career", targetRole: effectiveTargetRole, docText: docText.slice(0, 12000), fix: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.result) {
        alert(data?.message || data?.error || "Couldn't fix that right now. Please try again.");
        return;
      }
      const fixed = String(data.result).trim();
      setResponse(fixed);
      setApplicationSaved(false);
      const toCheck = claimsCheckText(fixed);
      if (toCheck) runClaimsCheck(toCheck);
    } catch {
      alert("Couldn't fix that right now. Please try again.");
    } finally {
      setFixingClaim(null);
    }
  };
  const fixClaim = (c: { claim: string; where: string }) => fixClaims([c], c.claim);
  const FIX_ALL = "__all__";
  const [savingApplication, setSavingApplication] = useState(false);
  const [applicationSaved, setApplicationSaved] = useState(false);
  // The job ad behind the current answer, saved with the application.
  const [jobAd, setJobAd] = useState("");
  const [loading, setLoading] = useState(false);

  const [showUpgradeBox, setShowUpgradeBox] = useState(false);
  // The box sits below the form, so bring it into view when it opens.
  const upgradeRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (showUpgradeBox) upgradeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [showUpgradeBox]);
  const [upgradeTitle, setUpgradeTitle] = useState("Need more AI today?");
  const [upgradeMessage, setUpgradeMessage] = useState(
    ""
  );
  const [limitMeta, setLimitMeta] = useState<{
    tier?: string;
    used?: number;
    limit?: number;
  } | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [docText, setDocText] = useState("");
  // Set when the CV + job ad were carried over from the free ATS checker.
  const [handoffLoaded, setHandoffLoaded] = useState(false);
  // Name of a CV restored from browser memory (so users don't re-upload it).
  const [rememberedCv, setRememberedCv] = useState<string | null>(null);
  const [hasLastCv, setHasLastCv] = useState(false);
  // Progress feedback while the AI works, and a jump to the result when it lands,
  // so a 20-30s request never looks like nothing happened.
  const [loadingSecs, setLoadingSecs] = useState(0);
  const outputRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!loading) return;
    setLoadingSecs(0);
    const t = setInterval(() => setLoadingSecs((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [loading]);
  useEffect(() => {
    if (!loading && response) {
      outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading, response]);

  useEffect(() => {
    try {
      setHasLastCv(!!localStorage.getItem("ghostai_cv_last"));
    } catch {}
  }, []);

  // Opt-in CV saved to the account (any device). Only stored if the user asks.
  const [accountCv, setAccountCv] = useState<{ text: string; name: string } | null>(null);
  const [docTemplate, setDocTemplate] = useState<DocTemplate>("modern");
  useEffect(() => {
    try {
      const t = localStorage.getItem("ghostai_doc_template");
      if (t && DOC_TEMPLATES.some((d) => d.key === t)) setDocTemplate(t as DocTemplate);
    } catch {}
  }, []);
  const [accountCvBusy, setAccountCvBusy] = useState(false);
  const [accountCvMsg, setAccountCvMsg] = useState("");
  useEffect(() => {
    fetch("/api/saved-cv")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setAccountCv(d?.cv ? { text: d.cv.text, name: d.cv.name } : null))
      .catch(() => {});
  }, []);

  const saveCvToAccount = async () => {
    if (!docText || accountCvBusy) return;
    setAccountCvBusy(true);
    setAccountCvMsg("");
    const name = file?.name || rememberedCv || "Your CV";
    try {
      const res = await fetch("/api/saved-cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: docText.slice(0, 12000), name }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) throw new Error(d?.error || "Couldn't save your CV right now.");
      setAccountCv({ text: docText.slice(0, 12000), name });
      setAccountCvMsg("Saved to your account. It's now available on any device you sign in on.");
    } catch (e: any) {
      setAccountCvMsg(e?.message || "Couldn't save your CV right now.");
    } finally {
      setAccountCvBusy(false);
    }
  };

  const removeCvFromAccount = async () => {
    if (accountCvBusy) return;
    setAccountCvBusy(true);
    setAccountCvMsg("");
    try {
      const res = await fetch("/api/saved-cv", { method: "DELETE" });
      if (!res.ok) throw new Error();
      setAccountCv(null);
      setAccountCvMsg("Removed from your account. It's no longer stored on our servers.");
    } catch {
      setAccountCvMsg("Couldn't remove it right now. Please try again.");
    } finally {
      setAccountCvBusy(false);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ghostai_handoff");
      if (!raw) return;
      localStorage.removeItem("ghostai_handoff");
      const h = JSON.parse(raw);
      const fresh = typeof h?.ts === "number" && Date.now() - h.ts < 24 * 60 * 60 * 1000;
      if (!fresh || typeof h?.cv !== "string" || !h.cv.trim()) return;
      setDocText(h.cv.slice(0, 12000));
      const jd = typeof h.jd === "string" ? h.jd.trim().slice(0, 6000) : "";
      setTask(
        jd
          ? `Tailor my CV to this job description. Use only my real experience, add the missing keywords where they're true, and rewrite weak bullet points to match the role.

Job description:
${jd}`
          : "Tailor my CV for the role I'm targeting. Use only my real experience and rewrite weak bullet points."
      );
      setHandoffLoaded(true);
    } catch {
      /* ignore bad or blocked storage */
    }
  }, []);
  const [docPreview, setDocPreview] = useState("");
  const [docStats, setDocStats] = useState<{ chars: number; words: number } | null>(null);
  const [fileWarning, setFileWarning] = useState("");

  const [dragActive, setDragActive] = useState(false);

  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const filteredChats = chats.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase())
  );

  const placeholder = useMemo(() => {
    return mode === "interview_mock"
      ? "Paste interview question + your answer…"
      : initialPrompt
        ? "Now paste your CV or extra context, then press Submit..."
        : "Paste your CV + job description, or ask for CV/interviewer help...";
  }, [mode, initialPrompt]);

  useEffect(() => {
    const load = async () => {
      if (!session?.user?.email) return;

      setHistoryLoading(true);
      try {
        const res = await fetch("/api/chats", { method: "GET" });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          console.error("LOAD CHATS FAILED:", data);
          return;
        }

        const rows = Array.isArray(data?.chats) ? data.chats : [];
        setChats(rows.map(dbToChat));
      } finally {
        setHistoryLoading(false);
      }
    };

    load();
  }, [session?.user?.email]);

  const resetComposer = () => {
    setRememberedCv(null);
    setActiveChatId(null);
    setTask("");
    setResponse("");
    setJobAd("");
    setHandoffLoaded(false);
    setAtsScore(null);
    setAtsDetail(null);
    setClaims(null);
    setFile(null);
    setDocText("");
    setDocPreview("");
    setDocStats(null);
    setFileWarning("");
    setShowUpgradeBox(false);
    setLimitMeta(null);
    setMobileHistoryOpen(false);
    setDragActive(false);
  };

  const loadChat = (chat: Chat) => {
    setActiveChatId(chat.id);
    setMode(chat.mode);
    setTargetRole(chat.targetRole);
    setCustomRole(chat.customRole);
    setTask(chat.task);
    setResponse(chat.response);
    setJobAd(jobAdFrom(chat.task));
    setApplicationSaved(false);
    setHandoffLoaded(false);
    setAtsScore(chat.atsScore);
    setAtsDetail(null);

    setFile(null);
    setDocText("");
    setDocPreview("");
    setDocStats(null);
    setShowUpgradeBox(false);
    setLimitMeta(null);
    setDragActive(false);
    const mem = readCvMemory(chat.id);
    if (mem) {
      setDocText(mem.text);
      setRememberedCv(mem.name || chat.fileName || "your CV");
      setFileWarning("");
    } else {
      setRememberedCv(null);
      setFileWarning(
        chat.fileName
          ? `Previously used file: ${chat.fileName}. Re-attach it if you want to run again.`
          : ""
      );
    }
  };

  const deleteChat = async (id: string) => {
    try {
      const cv = localStorage.getItem(`ghostai_cv_${id}`);
      localStorage.removeItem(`ghostai_cv_${id}`);
      // The "last CV" copy goes too when it's the same CV, as the privacy policy promises.
      if (cv && cv === localStorage.getItem("ghostai_cv_last")) {
        localStorage.removeItem("ghostai_cv_last");
        setHasLastCv(false);
      }
    } catch {}
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeChatId === id) resetComposer();

    try {
      await fetch(`/api/chats/${id}`, { method: "DELETE" });
    } catch (e) {
      console.error("DELETE CHAT FAILED:", e);
    }
  };

  const handleFileSelected = async (f: File | null) => {
    setFile(f);
    setDocText("");
    setDocPreview("");
    setDocStats(null);
    setFileWarning("");
    setAtsScore(null);
    setAtsDetail(null);
    setClaims(null);

    if (!f) return;

    const lowerName = f.name.toLowerCase();
    const allowed = [".pdf", ".docx", ".txt", ".md"].some((ext) => lowerName.endsWith(ext));

    if (!allowed) {
      setFile(null);
      setFileWarning(
        lowerName.endsWith(".doc")
          ? "Old .doc files aren't supported. Save it as .docx or PDF, or paste the text."
          : "Unsupported file type. Please upload a PDF, Word (.docx) or .txt file."
      );
      return;
    }

    try {
      setExtracting(true);

      const extracted = await extractFileTextViaServer(f);
      const chars = extracted.length;
      const words = extracted ? extracted.split(/\s+/).filter(Boolean).length : 0;

      setDocText(extracted);
      setDocPreview(extracted.slice(0, 500));
      setDocStats({ chars, words });

      if (f.name.toLowerCase().endsWith(".pdf") && chars < 250) {
        setFileWarning(
          "This PDF might be scanned (very little selectable text). If results look wrong, export a text-based PDF or paste the text."
        );
      }
    } catch (err: any) {
      setFileWarning(err?.message || "Could not extract text from that file.");
    } finally {
      setExtracting(false);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const droppedFile = e.dataTransfer.files?.[0] || null;
    if (!droppedFile) return;

    await handleFileSelected(droppedFile);
  };

  const showLimitUpgrade = (data: any) => {
    setResponse("");
    setAtsScore(null);
    setAtsDetail(null);
    setClaims(null);
    const isFree = !data?.tier || data.tier === "free";
    setUpgradeTitle(isFree ? "You've used today's free AI requests" : "You've used today's AI requests");
    setUpgradeMessage(
      isFree
        ? "They reset at midnight UTC, and your tracker keeps working as normal. If you're applying to a lot of jobs, the Job Hunt Pass gives you 45 a day."
        : "They reset at midnight UTC. Your tracker and saved work are still here."
    );
    track("upgrade_prompt_shown", { reason: "daily_limit", tier: String(data?.tier || "free") });
    setLimitMeta({
      tier: data?.tier,
      used: data?.used,
      limit: data?.limit,
    });
    setShowUpgradeBox(true);
  };

  const showInterviewUpgrade = (data: any) => {
    setResponse("");
    setAtsScore(null);
    setAtsDetail(null);
    setClaims(null);
    setUpgradeTitle("Interview mock comes with the Job Hunt Pass");
    setUpgradeMessage(
      "Paste an interview question and your answer, and get tough, practical feedback using your CV. The pass also gives you 45 AI requests a day."
    );
    track("upgrade_prompt_shown", { reason: "interview_mock", tier: "free" });
    setLimitMeta(null);
    setShowUpgradeBox(true);
  };

  const handleSubmit = async () => {
    if (loading) return;
    if (!task.trim() && !file) return;

    setLoading(true);
    setResponse("");
    setAtsScore(null);
    setAtsDetail(null);
    setClaims(null);
    setShowUpgradeBox(false);
    setLimitMeta(null);

    try {
      if (file && !docText && !extracting) {
        await handleFileSelected(file);
      }

      // The CV used for this message (attached now, or remembered from before).
      const usedDoc = docText ? docText.slice(0, 12000) : "";
      const usedName = file?.name || rememberedCv || "";

      const taskToSend =
        task.trim() ||
        (file ? "Please review this document as my career coach and improve it." : "");

      const res = await fetch("/api/ghost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: taskToSend,
          mode,
          targetRole: effectiveTargetRole,
          docText: docText ? docText.slice(0, 12000) : "",
        }),
      });

      const raw = await res.text();
      let data: any = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error(`Server returned non-JSON (${res.status}): ${raw.slice(0, 250)}`);
      }

      if (!res.ok) {
        if (data?.error === "LIMIT_REACHED" || data?.limitReached) {
          showLimitUpgrade(data);
          return;
        }

        if (data?.upgradeRequired) {
          showInterviewUpgrade(data);
          return;
        }

        throw new Error(data?.error || data?.message || `Request failed (${res.status})`);
      }

      const resultText = String(data?.result || "").trim();
      // Older prompts asked the AI for a score; strip it and calculate our own instead.
      const { cleaned } = extractAtsScore(resultText);

      let score: number | null = null;
      if (usedDoc) {
        const calc = scoreCv(usedDoc);
        score = calc.score;
        // A long message is probably a pasted job ad: show keyword match before and after.
        const jobText = task.trim();
        const kwBefore = keywordMatch(usedDoc, jobText);
        const kwAfter = kwBefore && !generalReview ? keywordMatch(cleaned, jobText) : null;
        setAtsDetail({ checks: calc.checks, kwBefore, kwAfter });
      }

      setAtsScore(score);
      setResponse(cleaned || "No response returned.");
      // A follow-up like "make it shorter" keeps the job ad from the message before.
      const ad = jobAdFrom(taskToSend);
      if (ad) setJobAd(ad);
      setHandoffLoaded(false);
      if (usedDoc) track("cv_tailored", { from_checker: handoffLoaded, has_job_ad: !!(ad || jobAd) });

      // Safety check: flag anything the rewrite added that isn't in the original CV.
      setClaims(null);
      if (mode === "career") {
        const toCheck = claimsCheckText(cleaned);
        if (toCheck) runClaimsCheck(toCheck);
      }
      setApplicationSaved(false);

      const title = makeTitle(taskToSend, file?.name);

      if (activeChatId) {
        const up = await fetch(`/api/chats/${activeChatId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            mode,
            targetRole,
            customRole,
            task: taskToSend,
            response: cleaned,
            atsScore: score,
            fileName: file?.name || null,
          }),
        });

        const upData = await up.json().catch(() => null);
        if (up.ok && upData?.chat) {
          const updated = dbToChat(upData.chat);
          setChats((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
          if (usedDoc) writeCvMemory(updated.id, usedDoc, usedName);
        }
      } else {
        const cr = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            mode,
            targetRole,
            customRole,
            task: taskToSend,
            response: cleaned,
            atsScore: score,
            fileName: file?.name || null,
          }),
        });

        const crData = await cr.json().catch(() => null);
        if (cr.ok && crData?.chat) {
          const created = dbToChat(crData.chat);
          setChats((prev) => [created, ...prev]);
          setActiveChatId(created.id);
          if (usedDoc) writeCvMemory(created.id, usedDoc, usedName);
        }
      }

      setTask("");
      if (usedDoc) {
        // Keep the CV loaded for follow-ups instead of making the user re-attach it.
        setFile(null);
        setDocText(usedDoc);
        setRememberedCv(usedName || "your CV");
        setHasLastCv(true);
      } else {
        await handleFileSelected(null);
      }
    } catch (err: any) {
      setResponse(err?.message || "Unknown error");
      console.error("GHOST SUBMIT ERROR:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModernLayout>
      <div className="w-full flex min-h-[calc(100vh-0px)]">
        {/* Desktop / tablet sidebar */}
        <div className="w-72 bg-slate-950 border-r border-slate-800 p-4 hidden md:flex flex-col">
          <button
            onClick={resetComposer}
            className="w-full bg-sky-600 hover:bg-sky-700 text-white py-2 rounded-lg mb-4 transition"
          >
            + New chat
          </button>

          <div className="text-xs text-slate-400 mb-2">
            History {historyLoading ? "• loading…" : ""}
          </div>

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats..."
            className="w-full mb-3 bg-slate-900 border border-slate-700 text-white text-sm rounded-lg p-2"
          />

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredChats.length === 0 && !historyLoading && (
              <div className="text-sm text-slate-500">
                No chats yet. Run your first CV analysis.
              </div>
            )}

            {filteredChats.map((chat) => {
              const active = chat.id === activeChatId;
              return (
                <div
                  key={chat.id}
                  className={`group rounded-lg border transition ${
                    active
                      ? "bg-slate-800 border-slate-600"
                      : "bg-slate-900 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <button className="w-full text-left p-3" onClick={() => loadChat(chat)}>
                    <div className="text-sm text-white font-medium">{chat.title}</div>
                    <div className="text-xs text-slate-400 mt-1">
                      {new Date(chat.createdAt).toLocaleString()}
                    </div>
                  </button>

                  <div className="px-3 pb-3 flex items-center justify-between">
                    <div className="text-xs text-slate-400">
                      {chat.atsScore !== null ? `ATS ${chat.atsScore}/100` : "—"}
                    </div>
                    <button
                      onClick={() => deleteChat(chat.id)}
                      className="text-xs text-red-300 hover:text-red-200 opacity-0 group-hover:opacity-100 transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-800 mt-4">
            {session?.user?.email && (
              <div className="text-xs text-slate-400 mb-2 truncate">{session.user.email}</div>
            )}
            <Link
              href="/applications"
              className="block w-full text-center bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg transition text-sm mb-2"
            >
              📋 Application Tracker
            </Link>
            <Link
              href="/account"
              className="block w-full text-center bg-slate-900 border border-slate-700 text-slate-200 px-4 py-2 rounded-lg hover:bg-slate-800 transition text-sm mb-2"
            >
              Account
            </Link>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 px-4 py-2 rounded-lg hover:bg-slate-800 transition text-sm"
            >
              Log out
            </button>
          </div>
        </div>

        {/* Main */}
        <div className="flex-1 flex justify-center px-4">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex flex-col items-center w-full max-w-5xl py-6"
          >
            {/* Mobile top bar */}
            <div className="w-full flex items-center justify-between mb-4 md:hidden">
              <button
                type="button"
                onClick={() => setMobileHistoryOpen((prev) => !prev)}
                className="bg-slate-900 border border-slate-700 text-slate-200 px-4 py-2 rounded-lg hover:bg-slate-800 transition text-sm"
              >
                {mobileHistoryOpen ? "Hide History" : "Show History"}
              </button>

              <Link
                href="/account"
                className="ml-auto mr-2 bg-slate-900 border border-slate-700 text-slate-200 px-4 py-2 rounded-lg hover:bg-slate-800 transition text-sm"
              >
                Account
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="bg-slate-900 border border-slate-700 text-slate-200 px-4 py-2 rounded-lg hover:bg-slate-800 transition text-sm"
              >
                Log out
              </button>
            </div>

            {/* Mobile history panel */}
            {mobileHistoryOpen && (
              <div className="w-full mb-6 md:hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
                <button
                  onClick={resetComposer}
                  className="w-full bg-sky-600 hover:bg-sky-700 text-white py-2 rounded-lg mb-4 transition"
                >
                  + New chat
                </button>

                <div className="text-xs text-slate-400 mb-2">
                  History {historyLoading ? "• loading…" : ""}
                </div>

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search chats..."
                  className="w-full mb-3 bg-slate-900 border border-slate-700 text-white text-sm rounded-lg p-2"
                />

                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {filteredChats.length === 0 && !historyLoading && (
                    <div className="text-sm text-slate-500">
                      No chats yet. Run your first CV analysis.
                    </div>
                  )}

                  {filteredChats.map((chat) => {
                    const active = chat.id === activeChatId;
                    return (
                      <div
                        key={chat.id}
                        className={`rounded-lg border transition ${
                          active
                            ? "bg-slate-800 border-slate-600"
                            : "bg-slate-900 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        <button
                          className="w-full text-left p-3"
                          onClick={() => {
                            loadChat(chat);
                            setMobileHistoryOpen(false);
                          }}
                        >
                          <div className="text-sm text-white font-medium">{chat.title}</div>
                          <div className="text-xs text-slate-400 mt-1">
                            {new Date(chat.createdAt).toLocaleString()}
                          </div>
                        </button>

                        <div className="px-3 pb-3 flex items-center justify-between">
                          <div className="text-xs text-slate-400">
                            {chat.atsScore !== null ? `ATS ${chat.atsScore}/100` : "—"}
                          </div>
                          <button
                            onClick={() => deleteChat(chat.id)}
                            className="text-xs text-red-300 hover:text-red-200 transition"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <h1 className="text-5xl font-extrabold mb-4 text-white text-center">
              GhostAI Career Coach
            </h1>

            <p className="text-slate-300 mb-6 text-center max-w-2xl">
              Career advice that feels like a real coach — CVs, interviews, and salary growth.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 mb-6 w-full max-w-xl">
              <button
                onClick={() => setMode("career")}
                className={`px-4 py-2 rounded-lg border transition w-full ${
                  mode === "career"
                    ? "bg-sky-600 border-sky-500 text-white"
                    : "bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800"
                }`}
              >
                Career Advice
              </button>

              <button
                onClick={() => setMode("interview_mock")}
                className={`px-4 py-2 rounded-lg border transition w-full ${
                  mode === "interview_mock"
                    ? "bg-sky-600 border-sky-500 text-white"
                    : "bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800"
                }`}
              >
                Interview Mock (Pro)
              </button>
            </div>

            {/* Out of the way while a CV and job ad are waiting to be tailored. */}
            <div className={`flex-wrap gap-3 justify-center mb-6 max-w-3xl ${handoffLoaded && !response ? "hidden" : "flex"}`}>
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => setTask(p)}
                  className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg text-sm transition"
                >
                  {p}
                </button>
              ))}
            </div>

            {handoffLoaded && docText && !response && (
              <div className="w-full max-w-xl mb-6 rounded-2xl border border-sky-500/40 bg-sky-500/10 p-5 text-center">
                <p className="text-lg font-semibold text-white">Your CV and job ad are ready</p>
                <p className="mt-1 mb-4 text-sm text-slate-300">
                  One click tailors your CV to that job. Anything added that isn&apos;t in your CV gets flagged for you to check.
                </p>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading}
                  className="rounded-xl bg-sky-500 hover:bg-sky-400 px-6 py-3 font-bold text-slate-950 transition disabled:opacity-70"
                >
                  {loading ? `Tailoring your CV... ${loadingSecs}s` : "Tailor my CV now"}
                </button>
                <p className="mt-2 text-xs text-slate-400">
                  Usually 15 to 30 seconds.{" "}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setDocText("");
                      setTask("");
                      setHandoffLoaded(false);
                    }}
                    className="underline hover:text-white"
                  >
                    Start with something else
                  </button>
                </p>
              </div>
            )}

            <GettingStarted tailored={!!response || chats.length > 0} savedNow={applicationSaved} />

            <ProofLineBuilder targetRole={generalReview ? "" : effectiveTargetRole} />

            <div className="w-full max-w-xl mb-4">
              <label className="text-sm text-slate-300 block mb-1">Target Role</label>

              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 text-white rounded-lg p-2"
              >
                <option value={GENERAL_ROLE}>{GENERAL_ROLE}</option>
                <optgroup label="Tech roles">
                  {TECH_ROLES.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </optgroup>
                <optgroup label="Other roles">
                  {OTHER_ROLES.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </optgroup>
              </select>
              <div className="mt-1 text-xs text-slate-500">
                {generalReview
                  ? "General review: honest feedback on your CV as it stands, not tied to one job title. Pick a role to tailor it instead."
                  : "Your CV and advice will be tailored to this role."}
              </div>

              <div className="mt-3">
                <label className="text-xs text-slate-400 block mb-1">
                  Or type any custom role (optional)
                </label>
                <input
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  placeholder="e.g., Analytics Engineer, Quant Developer, Cyber Security Analyst…"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg p-2"
                />
                <div className="mt-1 text-xs text-slate-500">
                  Using: <span className="text-slate-200">{effectiveTargetRole}</span>
                </div>
              </div>
            </div>

            <div className="w-full max-w-xl mb-4">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed p-4 transition ${
                  dragActive
                    ? "border-sky-400 bg-sky-500/10"
                    : "border-slate-700 bg-slate-900/50"
                }`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 transition"
                  >
                    {extracting ? "Extracting..." : "Attach file"}
                  </button>

                  {file ? (
                    <div className="text-sm text-slate-300 truncate">
                      Attached: <span className="font-semibold">{file.name}</span>{" "}
                      <button
                        className="ml-2 text-red-300 hover:text-red-200 underline"
                        onClick={() => handleFileSelected(null)}
                      >
                        remove
                      </button>
                    </div>
                  ) : (
                    <div className="text-sm text-slate-400">
                      Drag & drop your CV here or click Attach file
                    </div>
                  )}
                </div>

                {!file && (
                  <div className="text-xs text-slate-500">
                    Supported: PDF, Word (.docx), TXT
                  </div>
                )}

                <p className="mt-3 flex items-start gap-2 text-xs text-slate-400 leading-relaxed">
                  <span aria-hidden className="text-sky-400">🔒</span>
                  <span>
                    Your CV isn&apos;t stored on our servers unless you choose &quot;Save to my account&quot;.
                    Otherwise its text is remembered in this browser only. Saved chats are kept, and you can delete them anytime. Our AI provider (OpenAI) doesn&apos;t use this data
                    to train its models.{" "}
                    <a href="/privacy" className="text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline">
                      Privacy policy
                    </a>
                  </span>
                </p>
              </div>

              {rememberedCv && !handoffLoaded && !file && docText && (
                <div className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-100">
                  <span>
                    📎 Using your CV: <span className="font-semibold">{rememberedCv}</span>. No need to attach it again.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDocText("");
                      setRememberedCv(null);
                    }}
                    className="shrink-0 text-xs text-sky-300 hover:text-white underline"
                  >
                    Clear
                  </button>
                </div>
              )}

              {!file && !docText && hasLastCv && (
                <button
                  type="button"
                  onClick={() => {
                    const mem = readCvMemory("last");
                    if (!mem) {
                      setHasLastCv(false);
                      return;
                    }
                    setDocText(mem.text);
                    setRememberedCv(mem.name || "your last CV");
                  }}
                  className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800 transition"
                >
                  📎 Use my last CV <span className="text-slate-500">(saved in this browser)</span>
                </button>
              )}

              {!file && !docText && accountCv && (
                <button
                  type="button"
                  onClick={() => {
                    setDocText(accountCv.text);
                    setRememberedCv(accountCv.name || "your saved CV");
                  }}
                  className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800 transition"
                >
                  ☁️ Use my saved CV <span className="text-slate-500">({accountCv.name}, from your account)</span>
                </button>
              )}

              {docText && !handoffLoaded && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  {accountCv && accountCv.text === docText.slice(0, 12000) ? (
                    <>
                      <span>☁️ This CV is saved to your account, so it works on any device.</span>
                      <button
                        type="button"
                        onClick={removeCvFromAccount}
                        disabled={accountCvBusy}
                        className="text-slate-400 hover:text-red-300 underline disabled:opacity-50"
                      >
                        {accountCvBusy ? "Removing..." : "Remove from account"}
                      </button>
                    </>
                  ) : (
                    <>
                      <span>Want this CV on your phone or another computer?</span>
                      <button
                        type="button"
                        onClick={saveCvToAccount}
                        disabled={accountCvBusy}
                        className="text-sky-300 hover:text-white underline disabled:opacity-50"
                      >
                        {accountCvBusy ? "Saving..." : accountCv ? "☁️ Replace my saved CV with this one" : "☁️ Save to my account"}
                      </button>
                    </>
                  )}
                </div>
              )}
              {accountCvMsg && <p className="mt-1 text-xs text-slate-300">{accountCvMsg}</p>}

              {fileWarning && (
                <div className="mt-3 text-sm bg-yellow-900/40 border border-yellow-700 text-yellow-200 p-3 rounded-lg">
                  {fileWarning}
                </div>
              )}

              {docStats && (
                <div className="mt-2 text-xs text-slate-400">
                  Extracted: {docStats.words.toLocaleString()} words •{" "}
                  {docStats.chars.toLocaleString()} chars{" "}
                  {docStats.chars > 12000 ? "• sending first 12,000 chars" : ""}
                </div>
              )}

              {docPreview && (
                <div className="mt-2 bg-slate-900 border border-slate-700 rounded-lg p-3">
                  <div className="text-xs text-slate-400 mb-2">Extract preview</div>
                  <div className="text-sm text-slate-200 whitespace-pre-wrap">
                    {docPreview}
                    {docStats && docStats.chars > 500 ? "…" : ""}
                  </div>
                </div>
              )}
            </div>

            <input
              type="text"
              placeholder={placeholder}
              className="border border-slate-600 p-3 mb-4 w-full max-w-xl rounded-lg bg-slate-800 text-white"
              value={task}
              onChange={(e) => setTask(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />

            <motion.button
              whileTap={{ scale: 0.98 }}
              whileHover={{ scale: 1.02 }}
              onClick={handleSubmit}
              disabled={loading || extracting}
              className="bg-sky-600 hover:bg-sky-700 text-white px-6 py-3 rounded-lg mb-4 disabled:opacity-70"
            >
              {loading ? (file || docText ? "Working on your CV..." : "Thinking...") : file ? "Analyze CV" : "Submit"}
            </motion.button>

            {loading && (
              <div
                role="status"
                aria-live="polite"
                className="mb-6 w-full max-w-xl flex items-center gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-100"
              >
                <span className="h-4 w-4 shrink-0 rounded-full border-2 border-sky-300 border-t-transparent animate-spin" />
                <span>
                  {mode === "career" && (file || docText)
                    ? loadingSecs < 8
                      ? "Reading your CV and the job ad..."
                      : loadingSecs < 20
                        ? "Tailoring your CV to the job..."
                        : "Nearly there. Checking the result..."
                    : "Working on it..."}{" "}
                  <span className="text-sky-300/70">
                    {loadingSecs}s · usually 15-30s. Your result will appear below.
                  </span>
                </span>
              </div>
            )}

            {showUpgradeBox && (
              <div ref={upgradeRef} role="status" className="mt-2 mb-6 w-full max-w-2xl rounded-2xl border border-sky-500/40 bg-sky-500/10 p-5 text-center">
                <h3 className="text-xl font-bold text-white mb-2">{upgradeTitle}</h3>
                <p className="text-slate-300 mb-4">{upgradeMessage}</p>

                {limitMeta?.limit !== undefined && limitMeta?.used !== undefined && (
                  <p className="text-sm text-slate-400 mb-4">
                    You’ve used {limitMeta.used}/{limitMeta.limit} daily requests.
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  {(!limitMeta?.tier || limitMeta.tier === "free") && (
                    <a
                      href="/pricing#one-off"
                      onClick={() => track("upgrade_clicked", { from: "coach" })}
                      className="px-6 py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition"
                    >
                      See the Job Hunt Pass: £19
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowUpgradeBox(false)}
                    className="px-6 py-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 transition"
                  >
                    Not now
                  </button>
                </div>
                {(!limitMeta?.tier || limitMeta.tier === "free") && (
                  <p className="mt-3 text-xs text-slate-400">
                    One payment for 90 days. It doesn&apos;t renew, and you can get a full refund within 14 days.
                  </p>
                )}
              </div>
            )}

            {response && (checkingClaims || claims) && (
              <div
                className={`mt-6 w-full max-w-3xl rounded-2xl border p-4 text-sm ${
                  checkingClaims
                    ? "border-slate-700 bg-slate-900/60 text-slate-300"
                    : claims && claims.length > 0
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-100"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
                }`}
              >
                {checkingClaims ? (
                  <p>Checking the rewrite against your original CV…</p>
                ) : claims && claims.length > 0 ? (
                  <>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">
                        Check before you use this: these weren&apos;t in your original CV
                      </p>
                      {(() => {
                        const open = claims.filter((c) => !confirmedClaims.includes(c.claim));
                        return open.length > 1 ? (
                          <button
                            type="button"
                            disabled={!!fixingClaim}
                            onClick={() => fixClaims(open, FIX_ALL)}
                            className="text-xs rounded-md bg-amber-400 text-slate-950 font-semibold px-3 py-1.5 hover:bg-amber-300 disabled:opacity-60"
                          >
                            {fixingClaim === FIX_ALL ? "Fixing all…" : `Fix all ${open.length}`}
                          </button>
                        ) : null;
                      })()}
                    </div>
                    {claims.filter((c) => !confirmedClaims.includes(c.claim)).length > 1 && (
                      <p className="text-xs text-amber-200/80 mb-2">
                        Mark anything that&apos;s true as &quot;It&apos;s true, keep it&quot; first, then Fix all fixes the rest.
                      </p>
                    )}
                    <ul className="space-y-1.5 mb-2">
                      {claims.map((c, i) => {
                        const ok = confirmedClaims.includes(c.claim);
                        return (
                          <li key={i} className={`rounded-lg p-2 ${ok ? "opacity-60" : "bg-amber-500/5"}`}>
                            <div>
                              {ok && <span className="mr-1">✓</span>}
                              <span className={`font-medium ${ok ? "line-through" : ""}`}>{c.claim}</span>
                              {c.where && <span className="text-amber-200/80"> — “{c.where}”</span>}
                            </div>
                            {!ok && (
                              <div className="mt-1.5 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => setConfirmedClaims((prev) => [...prev, c.claim])}
                                  className="text-xs rounded-md border border-amber-400/40 px-2 py-1 hover:bg-amber-400/10"
                                >
                                  It&apos;s true, keep it
                                </button>
                                <button
                                  type="button"
                                  disabled={!!fixingClaim}
                                  onClick={() => fixClaim(c)}
                                  className="text-xs rounded-md bg-amber-400 text-slate-950 font-semibold px-2 py-1 hover:bg-amber-300 disabled:opacity-60"
                                >
                                  {fixingClaim === c.claim ? "Fixing…" : "Fix it"}
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-amber-200/80 text-xs">
                      Keep them only if they&apos;re true. Recruiters will ask about anything on your CV.
                    </p>
                  </>
                ) : (
                  <p>✓ Checked: no new skills, employers or numbers were added that aren&apos;t in your original CV.</p>
                )}
              </div>
            )}

            {response && (
              <div ref={outputRef} className="mt-6 p-5 w-full max-w-3xl bg-slate-800 rounded-2xl border border-slate-700 scroll-mt-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                  <div className="text-sm text-slate-300">Your result</div>
                  <div className="flex flex-wrap items-center sm:justify-end gap-2">
                    <button
                      type="button"
                      disabled={savingApplication || applicationSaved}
                      onClick={async () => {
                        setSavingApplication(true);
                        try {
                          const res = await fetch("/api/applications", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              roleTitle: generalReview ? null : effectiveTargetRole || null,
                              company: null,
                              jobDescription: jobAd || null,
                              cvVersion: response || null,
                              matchScore: atsScore,
                              sourceChatId: activeChatId || null,
                              status: "saved",
                            }),
                          });
                          if (res.ok) {
                            setApplicationSaved(true);
                            track("application_saved", { from: "coach" });
                          }
                        } catch {
                          // silent; button stays available to retry
                        } finally {
                          setSavingApplication(false);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm transition"
                    >
                      {applicationSaved
                        ? "✓ Saved to tracker"
                        : savingApplication
                          ? "Saving..."
                          : "Save as application"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(response);
                        } catch {}
                      }}
                      className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm transition"
                    >
                      Copy
                    </button>
                    <select
                      value={docTemplate}
                      onChange={(e) => {
                        const v = e.target.value as DocTemplate;
                        setDocTemplate(v);
                        try {
                          localStorage.setItem("ghostai_doc_template", v);
                        } catch {}
                      }}
                      aria-label="Document design for Word and PDF"
                      title="Design used for Word and PDF downloads (all ATS-friendly)"
                      className="px-3 py-2 rounded-lg border border-slate-600 bg-slate-900 text-white text-sm"
                    >
                      {DOC_TEMPLATES.map((t) => (
                        <option key={t.key} value={t.key}>
                          {t.label} design
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => downloadWord(response, `CV${!generalReview && effectiveTargetRole ? ` - ${effectiveTargetRole}` : ""}`, docTemplate, docText)}
                      className="px-4 py-2 rounded-lg border border-slate-600 hover:bg-slate-700 text-white text-sm transition"
                      title="Download as a Word document (opens in Word, Google Docs or Pages)"
                    >
                      Word
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPdf(response, `CV${!generalReview && effectiveTargetRole ? ` - ${effectiveTargetRole}` : ""}`, docTemplate, docText)}
                      className="px-4 py-2 rounded-lg border border-slate-600 hover:bg-slate-700 text-white text-sm transition"
                      title="Save as PDF (choose 'Save as PDF' in the print window)"
                    >
                      PDF
                    </button>
                  </div>
                </div>

                {applicationSaved && (
                  <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                    <span>Added to your Application Tracker.</span>
                    <Link href="/applications" className="underline hover:text-emerald-200">
                      View tracker →
                    </Link>
                  </div>
                )}

                {atsScore !== null && (
                  <div className="mb-4 bg-slate-900 border border-slate-700 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-sm text-slate-200 font-semibold">ATS Score</div>
                      <div className="text-sm text-sky-300 font-bold">{atsScore}/100</div>
                    </div>
                    <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
                      <div className="h-2 bg-sky-500" style={{ width: `${atsScore}%` }} />
                    </div>
                    {atsDetail ? (
                      <>
                        <div className="mt-2 text-xs text-slate-400">
                          Calculated from your uploaded CV, from checks screening software relies on. The same CV always gets the same score.
                        </div>
                        <ul className="mt-3 space-y-1.5 text-xs">
                          {atsDetail.checks.map((c) => {
                            const full = c.points === c.max;
                            return (
                              <li key={c.id} className="flex items-start gap-2">
                                <span className={full ? "text-emerald-400" : c.points > 0 ? "text-amber-400" : "text-red-400"} aria-hidden>
                                  {full ? "✓" : c.points > 0 ? "◐" : "✗"}
                                </span>
                                <span className="flex-1">
                                  <span className="text-slate-200">{c.label}</span>
                                  <span className="text-slate-500"> · {c.points}/{c.max}</span>
                                  {!full && <span className="block text-slate-400">{c.tip}</span>}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                        {atsDetail.kwBefore && (
                          <div className="mt-3 border-t border-slate-700 pt-3 text-xs">
                            <div className="text-slate-200 font-semibold">
                              Keyword match with this job ad: {atsDetail.kwBefore.percent}%
                              {atsDetail.kwAfter && ` → ${atsDetail.kwAfter.percent}% after tailoring`}
                            </div>
                            {(atsDetail.kwAfter || atsDetail.kwBefore).missing.length > 0 && (
                              <div className="mt-1 text-slate-400">
                                Still missing: {(atsDetail.kwAfter || atsDetail.kwBefore).missing.slice(0, 12).join(", ")}.
                                Only add these if they're true for you.
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="mt-2 text-xs text-slate-400">Score saved with this chat.</div>
                    )}
                  </div>
                )}

                <div className="prose prose-invert max-w-none">
                  <Markdown remarkPlugins={[remarkGfm]}>{response}</Markdown>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </ModernLayout>
  );
}
