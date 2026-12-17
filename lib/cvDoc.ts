// Turn the AI's Markdown answer into a structured document (a CV if it looks like one),
// so the Word and PDF exports can lay it out properly: name header, contact line,
// section headings, role lines with dates aligned right, bullets.

export type Inline = { text: string; bold?: boolean; italic?: boolean }[];

export type Block =
  | { kind: "role"; title: Inline; dates: string }
  | { kind: "sub"; text: Inline }
  | { kind: "bullet"; text: Inline }
  | { kind: "numbered"; n: number; text: Inline }
  | { kind: "para"; text: Inline }
  | { kind: "heading"; text: string }; // a minor heading inside a section

export type Section = { title: string; blocks: Block[] };

export type StructuredDoc = {
  isCv: boolean;
  name: string;
  headline: string;
  contact: string[];
  sections: Section[]; // a section with title "" holds content before the first heading
};

// ---------- small helpers ----------

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const YEAR = "(?:19|20)\\d{2}";
const POINT = `(?:${MONTH}\\s+${YEAR}|\\d{1,2}[/.-]${YEAR}|${YEAR})`;
const END = `(?:${POINT}|present|current|now|date|ongoing)`;
const DATES = new RegExp(`\\(?\\s*${POINT}\\s*(?:[-–—]|to)\\s*${END}\\s*\\)?|\\(?\\s*(?:since|from)\\s+${POINT}\\s*\\)?`, "i");

const CV_SECTIONS =
  /^(profile|professional profile|personal profile|summary|professional summary|career summary|executive summary|about me|objective|career objective|experience|work experience|professional experience|employment|employment history|career history|work history|relevant experience|education|education and training|education & training|qualifications|skills|key skills|core skills|technical skills|core competencies|competencies|areas of expertise|expertise|certifications|certificates|licences|licenses|training|courses|professional development|achievements|key achievements|awards|projects|key projects|publications|languages|interests|hobbies|volunteering|volunteer experience|memberships|professional memberships|affiliations|references|additional information|tools|technologies)$/i;

// Headings that end the CV part of an answer (advice the AI adds after the CV).
const AFTER_CV =
  /^(why this works|why it works|next steps|what (i|we) changed|changes made|key changes|summary of changes|notes?|tips|how to use (this|it)|final thoughts|recommendations)\b/i;

// A heading that wraps the CV itself ("Tailored CV", "Improved Version"), but not "Rewritten CV bullet points".
const CV_WRAPPER = /^(?=.*\b(cv|resume|résumé|improved version|updated version|revised version)\b)(?!.*\bbullet)/i;

function stripEmoji(s: string) {
  return s
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function plain(s: string) {
  return stripEmoji(s.replace(/\*\*|__|`/g, "").replace(/(^|\s)[*_](\S)/g, "$1$2").replace(/(\S)[*_](\s|$)/g, "$1$2")).trim();
}

export function parseInline(s: string): Inline {
  const out: Inline = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__|(?<![*\w])\*(?!\s)(.+?)\*(?!\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    if (m[1] || m[2]) out.push({ text: m[1] || m[2], bold: true });
    else out.push({ text: m[3], italic: true });
    last = re.lastIndex;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out
    .map((r) => ({ ...r, text: stripEmoji(r.text.replace(/`/g, "")) ? r.text.replace(/`/g, "") : "" }))
    .filter((r) => r.text);
}

const isRule = (l: string) => /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
const hasContact = (l: string) =>
  /@[\w-]+\.[\w.]+|linkedin\.com|github\.com|(?:\+?\d[\d\s().-]{8,}\d)|https?:\/\//i.test(l);

// "## Experience", "**EXPERIENCE**", "EXPERIENCE", "Experience:" -> "Experience"
function headingText(line: string): { text: string; level: number } | null {
  const md = line.match(/^(#{1,6})\s+(.*)$/);
  if (md) return { text: plain(md[2]).replace(/:$/, ""), level: md[1].length };
  const t = line.trim();
  const bold = t.match(/^\*\*([^*]+)\*\*:?$/) || t.match(/^__([^_]+)__:?$/);
  const inner = plain(bold ? bold[1] : t).replace(/:$/, "");
  if (CV_SECTIONS.test(inner)) return { text: inner, level: 2 };
  if (!bold && inner.length >= 4 && inner.length <= 40 && inner === inner.toUpperCase() && /^[A-Z&/ ]+$/.test(inner))
    return { text: inner, level: 2 };
  return null;
}

function titleCase(s: string) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\b(And|Of|The|In|For)\b/g, (w) => w.toLowerCase());
}

// Pick the CV part of an answer: after a "Tailored CV" style heading, up to advice headings.
function cvPortion(lines: string[]): string[] {
  let start = 0;
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^(#{1,6})\s+(.*)$/) || lines[i].trim().match(/^()\*\*([^*]+)\*\*:?$/);
    if (h && CV_WRAPPER.test(plain(h[2])) && !CV_SECTIONS.test(plain(h[2]).replace(/:$/, ""))) {
      start = i + 1;
      break;
    }
  }
  let end = lines.length;
  for (let i = start; i < lines.length; i++) {
    const h = headingText(lines[i]) || (lines[i].trim().match(/^\*\*([^*]+)\*\*:?$/) ? { text: plain(lines[i]), level: 3 } : null);
    if (h && AFTER_CV.test(h.text)) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end);
}

// ---------- parser ----------

export function parseDoc(markdown: string, sourceCv?: string): StructuredDoc {
  const all = markdown.replace(/\r\n/g, "\n").split("\n");
  let lines = cvPortion(all);
  while (lines.length && (!lines[0].trim() || isRule(lines[0]))) lines.shift();
  while (lines.length && (!lines[lines.length - 1].trim() || isRule(lines[lines.length - 1]))) lines.pop();

  const doc: StructuredDoc = { isCv: false, name: "", headline: "", contact: [], sections: [] };

  // Header: name, optional headline, contact lines before the first heading.
  let i = 0;
  const firstNonEmpty = () => {
    while (i < lines.length && (!lines[i].trim() || isRule(lines[i]))) i++;
  };
  firstNonEmpty();
  const first = lines[i] ? plain(lines[i].replace(/^#{1,6}\s+/, "")) : "";
  const looksLikeName =
    first && first.length <= 40 && /^[\p{L}][\p{L}'.\- ]+$/u.test(first) && first.split(/\s+/).length <= 5 && !CV_SECTIONS.test(first) && !headingText(lines[i])?.text.match(CV_SECTIONS);
  if (looksLikeName) {
    const nameAt = i;
    const firstRaw = lines[i].trim();
    doc.name = first;
    i++;
    for (let k = 0; k < 4 && i < lines.length; k++) {
      firstNonEmpty();
      const l = lines[i];
      if (!l || headingText(l) || /^\s*[-*•]\s/.test(l)) break;
      const p = plain(l);
      if (hasContact(p)) {
        doc.contact.push(...p.split(/\s*[|•·]\s*|\s{3,}/).map((s) => s.trim()).filter(Boolean));
        i++;
      } else if (!doc.headline && !doc.contact.length && p.length <= 90 && !DATES.test(p)) {
        doc.headline = p;
        i++;
      } else if (p.length <= 60 && !DATES.test(p) && doc.contact.length) {
        doc.contact.push(p); // e.g. a town on its own line after the contact line
        i++;
      } else break;
    }
    // Only a real name: followed by contact details, or written as the document's title ("# Name").
    // Otherwise it was a heading like "### First Impression" - undo.
    if (!doc.contact.length && !/^#\s/.test(firstRaw)) {
      doc.name = "";
      doc.headline = "";
      i = nameAt;
    }
  }

  // Body. The top markdown heading level used in the answer marks its sections ("##" or "###").
  const mdLevels = lines.slice(i).map((l) => l.match(/^(#{1,6})\s/)?.[1].length).filter((n): n is number => !!n);
  const sectionLevel = Math.max(2, mdLevels.length ? Math.min(...mdLevels) : 2);
  let current: Section = { title: "", blocks: [] };
  doc.sections.push(current);
  let lastWasRole = false;
  for (; i < lines.length; i++) {
    const raw = lines[i].trimEnd();
    if (!raw.trim() || isRule(raw)) {
      lastWasRole = false;
      continue;
    }
    const h = headingText(raw);
    if (h) {
      const d = h.text.match(DATES);
      if (CV_SECTIONS.test(h.text) || (!d && (h.level <= sectionLevel || !current.title))) {
        current = { title: titleCase(h.text), blocks: [] };
        doc.sections.push(current);
      } else if (d) {
        current.blocks.push(roleBlock(h.text, d)); // "### Operations Manager | Mar 2020 – Present"
      } else {
        current.blocks.push({ kind: "heading", text: h.text });
      }
      lastWasRole = !!d;
      continue;
    }
    const bullet = raw.match(/^\s*[-*•]\s+(.*)$/);
    if (bullet) {
      current.blocks.push({ kind: "bullet", text: parseInline(bullet[1]) });
      lastWasRole = false;
      continue;
    }
    const num = raw.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (num) {
      current.blocks.push({ kind: "numbered", n: Number(num[1]), text: parseInline(num[2]) });
      lastWasRole = false;
      continue;
    }
    const text = raw.trim();
    const d = plain(text).length <= 160 ? plain(text).match(DATES) : null;
    if (d) {
      current.blocks.push(roleBlock(plain(text), d, text));
      lastWasRole = true;
      continue;
    }
    if (lastWasRole && plain(text).length <= 90) {
      current.blocks.push({ kind: "sub", text: parseInline(text) });
      lastWasRole = false;
      continue;
    }
    current.blocks.push({ kind: "para", text: parseInline(text) });
    lastWasRole = false;
  }
  doc.sections = doc.sections.filter((s) => s.title || s.blocks.length);

  const known = doc.sections.filter((s) => CV_SECTIONS.test(s.title)).length;
  const roles = doc.sections.reduce((n, s) => n + s.blocks.filter((b) => b.kind === "role").length, 0);
  doc.isCv = known >= 2 || (known >= 1 && roles >= 1) || (!!doc.contact.length && roles >= 1);

  // If the AI left out the name or contact details, take them from the uploaded CV (the user's own details).
  if (doc.isCv && sourceCv && (!doc.name || !doc.contact.length)) {
    const src = parseHeader(sourceCv);
    if (!doc.name && src.name) doc.name = src.name;
    if (!doc.contact.length && src.contact.length) doc.contact = src.contact;
  }
  return doc;
}

function roleBlock(textPlain: string, d: RegExpMatchArray, original?: string): Block {
  const dates = d[0].replace(/[()]/g, "").replace(/\s*(?:-|–|—|to)\s*/i, " – ").trim();
  const rest = (original ? original : textPlain).replace(d[0].trim(), "").replace(/\s*[|,–—-]\s*$/, "").replace(/^\s*[|,–—-]\s*/, "").replace(/\(\s*\)/g, "").trim();
  let title = parseInline(rest.replace(/\s*\|\s*$/, ""));
  // Job title in bold, employer in normal weight. Keep the AI's own bold if it used any.
  if (!title.some((r) => r.bold)) {
    const text = inlineText(title);
    const m = text.match(/^(.+?)(\s*(?:,|\||—|–| - | at )\s*)(.+)$/);
    title = m ? [{ text: m[1], bold: true }, { text: m[2].trim() === "," ? ", " : ` ${m[2].trim()} ` }, { text: m[3] }] : [{ text, bold: true }];
  }
  return { kind: "role", title, dates };
}

function parseHeader(cv: string) {
  const lines = cv.replace(/\r\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 6);
  const name = lines[0] && lines[0].length <= 40 && /^[\p{L}][\p{L}'.\- ]+$/u.test(lines[0]) && lines[0].split(/\s+/).length <= 5 ? lines[0] : "";
  const contact = lines
    .slice(name ? 1 : 0)
    .filter(hasContact)
    .flatMap((l) => l.split(/\s*[|•·]\s*|\s{3,}/))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);
  return { name, contact };
}

export function inlineText(r: Inline) {
  return r.map((x) => x.text).join("");
}
