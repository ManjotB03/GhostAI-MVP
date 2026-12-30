"use client";

import { useRef, useState } from "react";

// A textarea you can type or paste into, or drop a file on (or pick one).
// Files are turned into text by /api/filetext (PDF, Word .docx, .txt).

type Props = {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
};

const ACCEPT = ".pdf,.docx,.txt,.md";

export default function FileDropTextarea({ value, onChange, placeholder, label }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState("");

  async function readFile(file: File) {
    setNote("");
    const name = file.name.toLowerCase();
    if (!/\.(pdf|docx|txt|md)$/.test(name)) {
      setNote(name.endsWith(".doc") ? "Old .doc files aren't supported. Save it as .docx or PDF, or paste the text." : "Use a PDF, Word (.docx) or .txt file, or paste the text.");
      return;
    }
    setReading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/filetext", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.text) {
        setNote(data?.error || "Couldn't read that file. Try pasting the text instead.");
        return;
      }
      onChange(data.text);
      setNote(`Loaded ${file.name}. You can edit the text below.`);
    } catch {
      setNote("Couldn't read that file. Try pasting the text instead.");
    } finally {
      setReading(false);
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-slate-200">{label}</span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="text-sm text-sky-400 hover:text-sky-300"
        >
          Upload a file
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) readFile(f);
            e.target.value = "";
          }}
        />
      </div>
      <div
        className="relative"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) readFile(f);
        }}
      >
        <textarea
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full min-h-[350px] rounded-2xl bg-slate-900 border p-5 text-white outline-none focus:border-sky-500 ${
            dragging ? "border-sky-400 border-dashed" : "border-slate-700"
          }`}
        />
        {(dragging || reading) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/80 text-sky-300 font-semibold">
            {reading ? "Reading your file..." : "Drop your file here"}
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {note || "Type or paste the text, or drop in a PDF, Word (.docx) or .txt file."}
      </p>
    </div>
  );
}
