// Turn the AI's answer into a document the user can send: a real Word file (.docx)
// or a PDF via the browser's print dialog. When the answer is a CV it gets a proper
// CV layout (name header, contact line, section headings, dates aligned right).
// Nothing leaves the browser.
import { parseDoc, type Block, type Inline, type StructuredDoc } from "@/lib/cvDoc";

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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
  for (let n = 0; n < 2; n++) {
    while (start < end && isBlankOrRule(lines[start])) start++;
    const l = (lines[start] || "").replace(/[*_#>]/g, "").trim();
    if (start < end && LEAD_CHATTER.test(l) && l.length < 160) start++;
    else break;
  }
  while (start < end && isBlankOrRule(lines[start])) start++;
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

// ---------- designs ----------
// All single-column with real text, so they stay readable by applicant tracking systems.
export type DocTemplate = "classic" | "modern" | "elegant" | "executive";

export const DOC_TEMPLATES: { key: DocTemplate; label: string; hint: string }[] = [
  { key: "modern", label: "Modern", hint: "Navy accents, clean sans-serif" },
  { key: "classic", label: "Classic", hint: "Black and white, traditional" },
  { key: "elegant", label: "Elegant", hint: "Serif, centred name" },
  { key: "executive", label: "Executive", hint: "Dark name banner, teal accents" },
];

type Theme = {
  font: string; // Word font
  css: string; // CSS font stack
  text: string;
  muted: string;
  accent: string;
  nameSize: number; // pt
  bodySize: number; // pt
  center: boolean;
  caps: boolean; // section headings in capitals
  rule: "thin" | "thick";
  band: boolean; // name on a coloured banner
};

const THEMES: Record<DocTemplate, Theme> = {
  modern: { font: "Calibri", css: 'Calibri, "Segoe UI", Arial, sans-serif', text: "1F2937", muted: "6B7280", accent: "1E3A8A", nameSize: 24, bodySize: 10.5, center: false, caps: true, rule: "thick", band: false },
  classic: { font: "Arial", css: "Arial, Helvetica, sans-serif", text: "111111", muted: "555555", accent: "111111", nameSize: 20, bodySize: 10.5, center: false, caps: false, rule: "thin", band: false },
  elegant: { font: "Georgia", css: 'Georgia, "Times New Roman", serif', text: "222222", muted: "666666", accent: "222222", nameSize: 24, bodySize: 10.5, center: true, caps: true, rule: "thin", band: false },
  executive: { font: "Calibri", css: 'Calibri, "Segoe UI", Arial, sans-serif', text: "1F2937", muted: "64748B", accent: "0F766E", nameSize: 24, bodySize: 10.5, center: false, caps: true, rule: "thin", band: true },
};
const BAND = "1E293B";

function safeName(name: string) {
  return (name || "GhostAI document").replace(/[\\/:*?"<>|]+/g, "").trim().slice(0, 80) || "GhostAI document";
}

// ---------- HTML (PDF) ----------

function inlineHtml(r: Inline) {
  return r
    .map((x) => {
      const t = escapeHtml(x.text);
      return x.bold ? `<strong>${t}</strong>` : x.italic ? `<em>${t}</em>` : t;
    })
    .join("");
}

function blocksHtml(blocks: Block[]) {
  const out: string[] = [];
  let list = false;
  for (const b of blocks) {
    if (b.kind !== "bullet" && list) {
      out.push("</ul>");
      list = false;
    }
    if (b.kind === "bullet") {
      if (!list) out.push("<ul>");
      list = true;
      out.push(`<li>${inlineHtml(b.text)}</li>`);
    } else if (b.kind === "role") {
      out.push(`<div class="role"><span class="rt">${inlineHtml(b.title)}</span><span class="rd">${escapeHtml(b.dates)}</span></div>`);
    } else if (b.kind === "sub") out.push(`<div class="sub">${inlineHtml(b.text)}</div>`);
    else if (b.kind === "numbered") out.push(`<p><strong>${b.n}.</strong> ${inlineHtml(b.text)}</p>`);
    else if (b.kind === "heading") out.push(`<h3>${escapeHtml(b.text)}</h3>`);
    else out.push(`<p>${inlineHtml(b.text)}</p>`);
  }
  if (list) out.push("</ul>");
  return out.join("\n");
}

function css(t: Theme) {
  const c = (h: string) => `#${h}`;
  return `
  @page { size: A4; margin: 1.6cm 1.8cm; }
  * { box-sizing: border-box; }
  body { font-family: ${t.css}; font-size: ${t.bodySize}pt; line-height: 1.4; color: ${c(t.text)}; margin: 0;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { margin-bottom: 10pt; ${t.center ? "text-align: center;" : ""}
    ${t.band ? `background: ${c(BAND)}; color: #fff; padding: 14pt 16pt; border-radius: 2pt;` : ""} }
  .name { font-size: ${t.nameSize}pt; font-weight: ${t.center ? "normal" : "700"}; letter-spacing: ${t.center ? "2pt" : "0.3pt"};
    color: ${t.band ? "#fff" : c(t.accent)}; margin: 0; line-height: 1.15; }
  .headline { font-size: 11.5pt; color: ${t.band ? "#99f6e4" : c(t.accent)}; margin-top: 3pt; ${t.center ? "font-style: italic;" : ""} }
  .contact { font-size: 9.5pt; color: ${t.band ? "#e2e8f0" : c(t.muted)}; margin-top: 5pt; }
  .contact span + span::before { content: "  |  "; white-space: pre; color: ${t.band ? "#94a3b8" : "#bbb"}; }
  ${t.band ? "" : `header::after { content: ""; display: block; margin-top: 8pt; border-bottom: ${t.rule === "thick" ? `2.5pt solid ${c(t.accent)}` : `0.75pt solid ${c(t.muted)}`}; }`}
  h2 { font-size: ${t.caps ? 10.5 : 12}pt; ${t.caps ? "text-transform: uppercase; letter-spacing: 1.2pt;" : ""} color: ${c(t.accent)};
    margin: 13pt 0 5pt; padding-bottom: 2pt; border-bottom: ${t.rule === "thick" ? `1.5pt solid ${c(t.accent)}` : `0.75pt solid #999`};
    font-weight: ${t.center ? "normal" : "700"}; ${t.center ? "text-align: center;" : ""} page-break-after: avoid; }
  h3 { font-size: ${t.bodySize + 0.5}pt; margin: 8pt 0 2pt; page-break-after: avoid; }
  .role { display: flex; justify-content: space-between; align-items: baseline; gap: 12pt; margin: 8pt 0 1pt; page-break-after: avoid; }
  .rt { font-weight: 400; } .rt strong { font-weight: 700; }
  .rd { color: ${c(t.muted)}; white-space: nowrap; font-size: ${t.bodySize - 0.5}pt; }
  .sub { color: ${c(t.muted)}; font-style: italic; margin: 0 0 3pt; }
  p { margin: 0 0 5pt; }
  ul { margin: 2pt 0 6pt 14pt; padding: 0; }
  li { margin: 0 0 2.5pt; padding-left: 2pt; }
  li::marker { color: ${c(t.accent)}; }
  section { page-break-inside: auto; }
  `;
}

function docHtml(d: StructuredDoc, t: Theme, title: string) {
  const header = d.name
    ? `<header><div class="name">${escapeHtml(d.name)}</div>${d.headline ? `<div class="headline">${escapeHtml(d.headline)}</div>` : ""}${
        d.contact.length ? `<div class="contact">${d.contact.map((c) => `<span>${escapeHtml(c)}</span>`).join("")}</div>` : ""
      }</header>`
    : "";
  const body = d.sections
    .map((s) => `<section>${s.title ? `<h2>${escapeHtml(s.title)}</h2>` : ""}${blocksHtml(s.blocks)}</section>`)
    .join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${css(t)}</style></head><body>${header}${body}</body></html>`;
}

export function downloadPdf(markdown: string, name: string, template: DocTemplate = "modern", sourceCv?: string) {
  const d = parseDoc(cleanForExport(markdown), sourceCv);
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) return;
  doc.open();
  doc.write(docHtml(d, THEMES[template] || THEMES.modern, safeName(name)));
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 60000);
  }, 300);
}

// ---------- Word (.docx) ----------

export async function buildDocx(markdown: string, template: DocTemplate = "modern", sourceCv?: string): Promise<Blob> {
  const D = await import("docx");
  const t = THEMES[template] || THEMES.modern;
  const d = parseDoc(cleanForExport(markdown), sourceCv);
  const PAGE_W = 11906; // A4 in twips
  const MARGIN_X = 1020; // 1.8cm
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const half = (pt: number) => Math.round(pt * 2);
  const align = t.center ? D.AlignmentType.CENTER : D.AlignmentType.LEFT;

  const runs = (r: Inline, extra: Record<string, unknown> = {}) =>
    r.map((x) => new D.TextRun({ text: x.text, bold: x.bold || undefined, italics: x.italic || undefined, ...extra }));

  const children: InstanceType<typeof D.Paragraph>[] = [];
  const band = t.band ? { shading: { type: D.ShadingType.CLEAR, color: "auto", fill: BAND } } : {};

  if (d.name) {
    children.push(
      new D.Paragraph({
        alignment: align,
        spacing: { after: 40 },
        ...band,
        children: [
          new D.TextRun({
            text: t.band ? ` ${d.name}` : d.name,
            bold: !t.center,
            size: half(t.nameSize),
            color: t.band ? "FFFFFF" : t.accent,
            characterSpacing: t.center ? 40 : 6,
          }),
        ],
      })
    );
    if (d.headline)
      children.push(
        new D.Paragraph({
          alignment: align,
          spacing: { after: 40 },
          ...band,
          children: [new D.TextRun({ text: t.band ? ` ${d.headline}` : d.headline, size: half(11.5), color: t.band ? "99F6E4" : t.accent, italics: t.center || undefined })],
        })
      );
    if (d.contact.length)
      children.push(
        new D.Paragraph({
          alignment: align,
          spacing: { after: t.band ? 200 : 80 },
          ...band,
          children: [new D.TextRun({ text: (t.band ? " " : "") + d.contact.join("   |   "), size: half(9.5), color: t.band ? "E2E8F0" : t.muted })],
        })
      );
    if (!t.band)
      children.push(
        new D.Paragraph({
          spacing: { after: 120 },
          border: { bottom: { style: D.BorderStyle.SINGLE, size: t.rule === "thick" ? 18 : 6, color: t.rule === "thick" ? t.accent : t.muted, space: 1 } },
          children: [],
        })
      );
  }

  for (const s of d.sections) {
    if (s.title)
      children.push(
        new D.Paragraph({
          alignment: align,
          keepNext: true,
          spacing: { before: 260, after: 100 },
          border: { bottom: { style: D.BorderStyle.SINGLE, size: t.rule === "thick" ? 12 : 4, color: t.rule === "thick" ? t.accent : "999999", space: 2 } },
          children: [
            new D.TextRun({
              text: t.caps ? s.title.toUpperCase() : s.title,
              bold: !t.center,
              size: half(t.caps ? 10.5 : 12),
              color: t.accent,
              characterSpacing: t.caps ? 24 : 0,
            }),
          ],
        })
      );
    for (const b of s.blocks) {
      if (b.kind === "role")
        children.push(
          new D.Paragraph({
            keepNext: true,
            spacing: { before: 140, after: 20 },
            tabStops: [{ type: D.TabStopType.RIGHT, position: CONTENT_W }],
            children: [...runs(b.title), new D.TextRun({ text: `\t${b.dates}`, color: t.muted, size: half(t.bodySize - 0.5) })],
          })
        );
      else if (b.kind === "sub")
        children.push(new D.Paragraph({ keepNext: true, spacing: { after: 60 }, children: runs(b.text, { italics: true, color: t.muted }) }));
      else if (b.kind === "bullet")
        children.push(new D.Paragraph({ numbering: { reference: "cv-bullets", level: 0 }, spacing: { after: 50 }, children: runs(b.text) }));
      else if (b.kind === "numbered")
        children.push(new D.Paragraph({ spacing: { after: 60 }, children: [new D.TextRun({ text: `${b.n}. `, bold: true }), ...runs(b.text)] }));
      else if (b.kind === "heading")
        children.push(new D.Paragraph({ keepNext: true, spacing: { before: 140, after: 40 }, children: [new D.TextRun({ text: b.text, bold: true })] }));
      else children.push(new D.Paragraph({ spacing: { after: 90 }, children: runs(b.text) }));
    }
  }

  const doc = new D.Document({
    creator: "GhostAI",
    styles: {
      default: {
        document: { run: { font: t.font, size: half(t.bodySize), color: t.text }, paragraph: { spacing: { line: 264 } } },
      },
    },
    numbering: {
      config: [
        {
          reference: "cv-bullets",
          levels: [
            {
              level: 0,
              format: D.LevelFormat.BULLET,
              text: "•",
              alignment: D.AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 340, hanging: 220 } }, run: { color: t.accent } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: 900, bottom: 900, left: MARGIN_X, right: MARGIN_X } } },
        children,
      },
    ],
  });
  return D.Packer.toBlob(doc);
}

export async function downloadWord(markdown: string, name: string, template: DocTemplate = "modern", sourceCv?: string) {
  const blob = await buildDocx(markdown, template, sourceCv);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName(name)}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// For previews and tests: the HTML used for the PDF.
export function exportHtml(markdown: string, template: DocTemplate = "modern", sourceCv?: string) {
  return docHtml(parseDoc(cleanForExport(markdown), sourceCv), THEMES[template] || THEMES.modern, "CV");
}
