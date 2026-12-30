import { NextResponse } from "next/server";
import { getDocumentProxy } from "unpdf";
import { allow, clientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanText(input: string) {
  return input
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Bullet glyphs from Word/Symbol fonts come through as private-use characters.
const PDF_BULLETS = /^[▪●◦‣⁃·]\s*/;

// Rebuild the PDF's lines from each text item's position. unpdf's extractText joins
// everything with spaces, which lost headings, bullets and line structure: the ATS
// score then saw no section headings and almost no bullets or numbers.
async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const pages: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    let out = "";
    let lastY: number | null = null;
    let lastXEnd: number | null = null;
    for (const item of content.items as any[]) {
      if (typeof item.str !== "string") continue;
      const x = Array.isArray(item.transform) ? item.transform[4] : null;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      const newLine = lastY !== null && y !== null && Math.abs(y - lastY) > 2;
      if (newLine && !out.endsWith("\n")) out += "\n";
      if (item.str) {
        // Same line: add a space only where there's a visible gap and no space already.
        if (!newLine && out && !/\s$/.test(out) && !/^\s/.test(item.str) && x !== null && lastXEnd !== null && x - lastXEnd > 1) out += " ";
        out += item.str;
        if (x !== null && typeof item.width === "number") lastXEnd = x + item.width;
      }
      if (item.hasEOL) {
        out += "\n";
        lastXEnd = null;
      }
      if (y !== null) lastY = y;
    }
    pages.push(out);
  }
  const text = pages
    .join("\n\n")
    .split("\n")
    .map((l) => l.replace(PDF_BULLETS, "• ").trimEnd())
    .join("\n");
  return cleanText(text);
}

export async function POST(req: Request) {
  if (!allow(`filetext:${clientIp(req)}`, 100, 10 * 60_000)) {
    return NextResponse.json({ error: "Too many uploads. Try again in a few minutes, or paste the text." }, { status: 429 });
  }

  try {
    const form = await req.formData();
    const f = form.get("file");

    if (!f || typeof (f as any).arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "Missing file (did not receive a Blob/File in form-data)" },
        { status: 400 }
      );
    }

    const blob = f as Blob & { name?: string };
    const filename = (blob.name || "upload").toLowerCase();

    if (typeof blob.size === "number" && blob.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "That file is over 5 MB. Try a smaller file or paste the text." }, { status: 413 });
    }

    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (filename.endsWith(".txt") || filename.endsWith(".md")) {
      const text = cleanText(buffer.toString("utf8"));
      return NextResponse.json({
        ok: true,
        text,
        chars: text.length,
      });
    }

    if (filename.endsWith(".docx")) {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ buffer });
      const text = cleanText(value || "");
      return NextResponse.json({ ok: true, text, chars: text.length });
    }

    if (filename.endsWith(".pdf")) {
      const text = await extractPdfText(buffer);

      return NextResponse.json({
        ok: true,
        text,
        chars: text.length,
      });
    }

    return NextResponse.json(
      { error: "Unsupported file type. Use a PDF, Word (.docx) or .txt file." },
      { status: 400 }
    );
  } catch (err: any) {
    console.error("FILETEXT ERROR:", err);
    return NextResponse.json(
      {
        error: "We couldn't read that file. Try another format, or paste the text.",
      },
      { status: 500 }
    );
  }
}