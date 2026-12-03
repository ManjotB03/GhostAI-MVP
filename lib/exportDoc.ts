// Turn the AI's Markdown output into a clean document the user can send:
// a Word file (.doc, opened by Word, Google Docs and Pages) or a PDF via the
// browser's print dialog. No dependencies and nothing leaves the browser.

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inline(s: string) {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/`(.+?)`/g, "$1");
}

// Drop chat-style lines the AI sometimes adds around the document, so the
// exported file starts and ends with the CV or letter itself.
// "Sure! ..." lines go entirely; "Here's / I've ..." only when they end with ":" (an intro to what follows),
// so a real summary line like "I have 5 years of..." is kept.
const LEAD_CHATTER = /^(?:(?:sure|certainly|of course|absolutely|okay)\b.*|(?:here(?:'s| is| are)|below is|i've|i have)\b.*:)\s*$/i;
const TAIL_CHATTER = /^(let me know|i hope|hope this|good luck|feel free|if you(?:'d| would) like|would you like|want me to|happy to)\b/i;

export function cleanForExport(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const isBlankOrRule = (l: string) => !l.trim() || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
  let start = 0;
  let end = lines.length;
  // Leading: skip blank lines, at most 2 chatter lines, and any rule right after them.
  for (let n = 0; n < 2; n++) {
    while (start < end && isBlankOrRule(lines[start])) start++;
    const l = (lines[start] || "").replace(/[*_#>]/g, "").trim();
    if (start < end && LEAD_CHATTER.test(l) && l.length < 160) start++;
    else break;
  }
  while (start < end && isBlankOrRule(lines[start])) start++;
  // Trailing: same, from the bottom.
  for (let n = 0; n < 3; n++) {
    while (end > start && isBlankOrRule(lines[end - 1])) end--;
    const l = (lines[end - 1] || "").replace(/[*_#>]/g, "").trim();
    if (end > start && TAIL_CHATTER.test(l) && l.length < 240) end--;
    else break;
  }
  while (end > start && isBlankOrRule(lines[end - 1])) end--;
  const out = lines.slice(start, end).join("\n");
  return out.trim() ? out : md;
}

export function markdownToHtml(md: string): string {
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };

  for (const raw of md.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);

    if (h) {
      closeList();
      const level = Math.min(h[1].length, 3);
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
    } else if (ul || ol) {
      const want = ul ? "ul" : "ol";
      if (list !== want) {
        closeList();
        out.push(`<${want}>`);
        list = want;
      }
      out.push(`<li>${inline((ul || ol)![1])}</li>`);
    } else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      closeList();
      out.push("<hr/>");
    } else if (!line.trim()) {
      closeList();
    } else {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return out.join("\n");
}

// Document designs. All single-column with real text headings, so they stay
// readable by applicant tracking systems (no tables, columns or images).
export type DocTemplate = "classic" | "modern" | "elegant";

export const DOC_TEMPLATES: { key: DocTemplate; label: string; hint: string }[] = [
  { key: "classic", label: "Classic", hint: "Clean black and white" },
  { key: "modern", label: "Modern", hint: "Navy accent headings" },
  { key: "elegant", label: "Elegant", hint: "Serif, centred name" },
];

const BASE = `
  p { margin: 0 0 6pt; }
  ul, ol { margin: 0 0 6pt 18pt; padding: 0; }
  li { margin: 0 0 3pt; }
`;

const STYLES: Record<DocTemplate, string> = {
  classic: `
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.4; color: #111; margin: 0; }
  h1 { font-size: 18pt; margin: 0 0 6pt; }
  h2 { font-size: 13pt; margin: 14pt 0 4pt; border-bottom: 1px solid #999; padding-bottom: 2pt; }
  h3 { font-size: 11.5pt; margin: 10pt 0 2pt; }
  hr { border: 0; border-top: 1px solid #bbb; margin: 10pt 0; }
  ${BASE}`,
  modern: `
  body { font-family: "Segoe UI", Calibri, Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #1f2937; margin: 0; }
  h1 { font-size: 22pt; color: #1e3a8a; margin: 0 0 4pt; letter-spacing: 0.3pt; }
  h2 { font-size: 11pt; color: #1e3a8a; text-transform: uppercase; letter-spacing: 1pt; margin: 16pt 0 5pt; border-bottom: 2px solid #1e3a8a; padding-bottom: 2pt; }
  h3 { font-size: 11pt; color: #111827; margin: 10pt 0 2pt; }
  strong { color: #111827; }
  hr { border: 0; border-top: 1px solid #c7d2fe; margin: 10pt 0; }
  ${BASE}`,
  elegant: `
  body { font-family: Georgia, "Times New Roman", serif; font-size: 11pt; line-height: 1.45; color: #222; margin: 0; }
  h1 { font-size: 22pt; font-weight: normal; text-align: center; letter-spacing: 1.5pt; margin: 0 0 4pt; }
  h1 + p { text-align: center; color: #555; }
  h2 { font-size: 11.5pt; font-weight: normal; text-transform: uppercase; letter-spacing: 2pt; margin: 16pt 0 5pt; border-bottom: 1px solid #222; padding-bottom: 2pt; }
  h3 { font-size: 11pt; font-style: italic; margin: 10pt 0 2pt; }
  hr { border: 0; border-top: 1px solid #999; margin: 10pt 0; }
  ${BASE}`,
};

function safeName(name: string) {
  return (name || "GhostAI document").replace(/[\\/:*?"<>|]+/g, "").trim().slice(0, 80) || "GhostAI document";
}

export function downloadWord(markdown: string, name: string, template: DocTemplate = "classic") {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(
    safeName(name)
  )}</title><style>@page { margin: 2cm; } ${STYLES[template]}</style></head><body>${markdownToHtml(cleanForExport(markdown))}</body></html>`;
  const blob = new Blob(["﻿", html], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName(name)}.doc`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadPdf(markdown: string, name: string, template: DocTemplate = "classic") {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) return;
  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(safeName(name))}</title><style>@page { margin: 1.8cm; } ${STYLES[template]}</style></head><body>${markdownToHtml(cleanForExport(markdown))}</body></html>`
  );
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 60000);
  }, 250);
}
