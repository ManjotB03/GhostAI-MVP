// Calculated ATS score: the same CV text always gets the same score.
// Each check is something applicant tracking systems or recruiters actually
// rely on, and each one is shown to the user so the number is explainable.

export type AtsCheck = {
  id: string;
  label: string;
  points: number; // points earned
  max: number; // points available
  tip: string; // what to do about it (shown when not full marks)
};

export type KeywordMatch = {
  percent: number;
  matched: string[];
  missing: string[];
};

export type AtsResult = {
  score: number;
  checks: AtsCheck[];
};

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const YEAR = "(?:19[6-9]\\d|20[0-4]\\d)";
const END = `(?:${MONTH}\\s*${YEAR}|${YEAR}|present|current|now|date)`;
// "Jan 2021 – Apr 2024", "2016 - 2021", "Sep 2025-Present", "03/2019 – 06/2022"
const DATE_RANGE = new RegExp(
  `(?:${MONTH}\\s*${YEAR}|\\d{1,2}/${YEAR}|${YEAR})\\s*(?:-|–|—|to)\\s*(?:\\d{1,2}/${YEAR}|${END})`,
  "gi"
);

function lines(text: string) {
  return text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
}

function words(text: string) {
  return text.split(/\s+/).filter(Boolean);
}

function hasHeading(ls: string[], re: RegExp) {
  // A heading is a short line (not a sentence) that matches the section name.
  return ls.some((l) => l.length <= 45 && re.test(l));
}

export function scoreCv(cvText: string): AtsResult {
  const text = String(cvText || "").replace(/\r/g, "\n");
  const ls = lines(text);
  const ws = words(text);
  const wordCount = ws.length;
  const checks: AtsCheck[] = [];

  // 1. Text could be read at all (scanned PDFs / images give almost nothing).
  const badChars = (text.match(/[�\u0000-\u0008]/g) || []).length;
  const readable = wordCount >= 120 && badChars < 5;
  checks.push({
    id: "readable",
    label: "Text can be read by screening software",
    points: readable ? 10 : wordCount >= 60 ? 4 : 0,
    max: 10,
    tip: "Very little text could be read. Use a text-based PDF or Word file, not a scan or image.",
  });

  // 2. Contact details.
  const email = /[\w.+-]+@[\w-]+\.[\w.]+/.test(text);
  const phone = /(?:\+?\d[\d\s().-]{8,}\d)/.test(text.replace(DATE_RANGE, " "));
  checks.push({
    id: "contact",
    label: "Email and phone number",
    points: (email ? 5 : 0) + (phone ? 5 : 0),
    max: 10,
    tip: !email && !phone
      ? "No email or phone found. Add both at the top (if you removed them before sharing, ignore this)."
      : !email
        ? "No email address found. Add one at the top."
        : "No phone number found. Add one at the top.",
  });

  // 3. Standard section headings.
  const exp = hasHeading(ls, /\b(experience|employment|work history|career history|professional history)\b/i);
  const edu = hasHeading(ls, /\b(education|qualifications|academic)\b/i);
  const skills = hasHeading(ls, /\b(skills|competencies|expertise|technical skills|core skills)\b/i);
  const missing = [!exp && "Experience", !edu && "Education", !skills && "Skills"].filter(Boolean);
  checks.push({
    id: "headings",
    label: "Standard section headings (Experience, Education, Skills)",
    points: (exp ? 10 : 0) + (edu ? 5 : 0) + (skills ? 5 : 0),
    max: 20,
    tip: `Add a clearly named ${missing.join(", ")} section. Screening software looks for standard names.`,
  });

  // 4. Dates on roles.
  const ranges = (text.match(DATE_RANGE) || []).length;
  checks.push({
    id: "dates",
    label: "Dates on your roles",
    points: ranges >= 2 ? 15 : ranges === 1 ? 8 : 0,
    max: 15,
    tip: ranges === 0
      ? "No date ranges found. Add start and end dates (e.g. Jan 2021 – Apr 2024) to every role."
      : "Only one date range found. Make sure every role has start and end dates.",
  });

  // 5. Length.
  const lengthPoints =
    wordCount >= 350 && wordCount <= 1100 ? 15 : (wordCount >= 200 && wordCount < 350) || (wordCount > 1100 && wordCount <= 1400) ? 8 : 0;
  checks.push({
    id: "length",
    label: `Length (${wordCount} words)`,
    points: lengthPoints,
    max: 15,
    tip: wordCount > 1100
      ? "Over about 2 pages. Cut repeats and older roles to 1–2 lines."
      : "Quite short. Add results and detail to your main roles.",
  });

  // 6. Bullet-style lines, not long paragraphs.
  const longParas = ls.filter((l) => words(l).length > 80).length;
  checks.push({
    id: "bullets",
    label: "Short bullet points, not long paragraphs",
    points: longParas === 0 ? 10 : longParas === 1 ? 5 : 0,
    max: 10,
    tip: "Break long paragraphs into short bullets of 1–2 lines each.",
  });

  // 7. Measurable results (numbers, %, money) outside of dates.
  const noDates = text.replace(DATE_RANGE, " ").replace(new RegExp(`\\b${YEAR}\\b`, "g"), " ");
  const resultLines = lines(noDates).filter((l) => /(\d+%|[£$€]\s?\d|\b\d[\d,.]*\s?(k|m|bn|million|thousand)\b|\b\d{2,}\b)/i.test(l)).length;
  checks.push({
    id: "results",
    label: `Measurable results (${resultLines} line${resultLines === 1 ? "" : "s"} with numbers)`,
    points: resultLines >= 4 ? 15 : resultLines >= 2 ? 8 : resultLines === 1 ? 4 : 0,
    max: 15,
    tip: "Add numbers where you can: money saved, % improved, team size, volumes.",
  });

  // 8. A short profile/summary at the top.
  const top = ls.slice(0, 8).join("\n");
  const summary = /\b(profile|summary|about me|personal statement|objective)\b/i.test(top);
  checks.push({
    id: "summary",
    label: "Profile or summary at the top",
    points: summary ? 5 : 0,
    max: 5,
    tip: "Add a 2–3 line profile at the top saying who you are and what you offer.",
  });

  const score = Math.round(checks.reduce((s, c) => s + c.points, 0));
  return { score: Math.max(0, Math.min(100, score)), checks };
}

// ---- Keyword match against a job ad --------------------------------------

const STOP = new Set(
  (
    "a about above after again against all also am an and any are as at be because been before being below between both but by can " +
    "could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it " +
    "its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than " +
    "that the their them then there these they this those through to too under until up very was we were what when where which while who " +
    "whom why will with would you your yours " +
    // job-ad filler
    "role job jobs candidate candidates applicant team teams work working company business opportunity opportunities including ability able " +
    "experience experienced years year strong excellent good great new within across ensure etc well using use used must may might " +
    "please apply application applications salary benefits package per day days week weeks month months location based hybrid remote " +
    "office full time part permanent contract join looking seeking responsible responsibilities requirements required essential desirable " +
    "skills skill knowledge understanding key will help support provide make take including such other ideal successful person people " +
    "first one two three level levels high highly us our we're you'll you're it's they're " +
    "proven plus growing membership qualification qualifications member members preferred bonus " +
    "nice nice-to-have nice-to-haves must-have must-haves " +
    // generic verbs that say nothing about fit
    "manage manages managing managed lead leads leading led produce produces producing deliver delivers delivering delivered " +
    "coordinate coordinates coordinating own owns owning drive drives driving develop develops developing ensure ensures ensuring " +
    "maintain maintains maintaining provide provides providing create creates creating build builds building improve improves " +
    "improving improved operate operates operating assist assists assisting perform performs performing achieve achieves"
  ).split(/\s+/)
);

function tokens(text: string) {
  // Words with a letter ("prince2", "p6"), plus 4-digit standard numbers like "9001".
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9+#./-]*[a-z0-9+#]/g) || []).filter(
    (w) => w.length >= 3 && !STOP.has(w) && (/[a-z]/.test(w) || /^\d{4}$/.test(w))
  );
}

// "budgets" should match "budget"/"budgeting", "kpis" should match "kpi".
function stem(w: string) {
  if (w.length > 5) return w.replace(/(ing|ed|es|s)$/, "");
  return w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Is this word written like a tool, standard or acronym somewhere in the ad?
// All caps or with a digit ("SAP", "3PL", "PRINCE2"), or Capitalised mid-sentence ("Primavera").
// The first line (job title and location) doesn't count, so towns like "Leeds" aren't keywords.
function looksLikeTerm(job: string, w: string) {
  const body = job.split("\n").slice(1).join("\n");
  for (const m of body.matchAll(new RegExp(`(^|[^A-Za-z0-9])(${esc(w)})(?![A-Za-z0-9])`, "gi"))) {
    const orig = m[2];
    if (/\d/.test(orig) || (orig.length >= 2 && orig === orig.toUpperCase() && /[A-Z]/.test(orig))) return true;
    const before = body.slice(0, m.index! + m[1].length).trimEnd();
    if (/^[A-Z][a-z]/.test(orig) && before && !/[.:;!?\n(]$/.test(before)) return true;
  }
  return false;
}

export function keywordMatch(cvText: string, jobText: string, max = 25): KeywordMatch | null {
  const job = String(jobText || "");
  if (words(job).length < 60) return null; // not a job ad

  // Phrases of 2-4 words that repeat ("supply chain", "core web vitals") count as one keyword.
  const phraseCounts = new Map<string, number>();
  for (const sentence of job.toLowerCase().split(/[\n.,;:()!?]+/)) {
    const ws = sentence.match(/[a-z0-9][a-z0-9+#&/-]*/g) || [];
    for (let i = 0; i < ws.length; i++) {
      for (let j = i; j < ws.length && j < i + 4; j++) {
        if (ws[j].length < 3 || STOP.has(ws[j])) break;
        if (j === i) continue;
        const p = ws.slice(i, j + 1).join(" ");
        phraseCounts.set(p, (phraseCounts.get(p) || 0) + 1);
      }
    }
  }
  const repeated = [...phraseCounts.entries()].filter(([, n]) => n >= 2);
  // Drop "core web" and "web vitals" when they only ever appear inside "core web vitals".
  const phrases = repeated.filter(
    ([p, n]) => !repeated.some(([q, m]) => q.length > p.length && m === n && ` ${q} `.includes(` ${p} `))
  );
  const inPhrase = new Set(phrases.flatMap(([p]) => p.split(" ")));

  const counts = new Map<string, number>();
  for (const t of tokens(job)) if (!inPhrase.has(t)) counts.set(t, (counts.get(t) || 0) + 1);
  // Single words: keep ones that repeat, or that are written like a tool/standard/acronym.
  const singles = [...counts.entries()].filter(([w, n]) => n >= 2 || looksLikeTerm(job, w));

  const keywords = [...phrases, ...singles]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([w]) => w);
  if (keywords.length < 5) return null;

  const cv = String(cvText || "").toLowerCase();
  // A phrase matches if its words appear next to each other in the CV (allowing "and"/"&" between).
  const has = (w: string) =>
    new RegExp(
      `(^|[^a-z0-9])${w.split(" ").map((p) => esc(stem(p))).join("[a-z]*(?:\\s+(?:and|&)\\s+|[\\s-]+)")}`,
      "i"
    ).test(cv);
  const matched = keywords.filter(has);
  const missing = keywords.filter((w) => !has(w));
  return { percent: Math.round((matched.length / keywords.length) * 100), matched, missing };
}
