// Finds the job ad inside a message sent to the CV coach, so it can be saved with
// the application (cover letters and interview prep are written from it).

const MARKER = /job (?:description|ad|advert)\s*:\s*\n?/i;
// Shorter messages are requests ("make it shorter"), not a pasted job ad.
const MIN_CHARS = 400;

export function jobAdFrom(message: string): string {
  const text = String(message || "").trim();
  const m = text.match(MARKER);
  const ad = m ? text.slice((m.index ?? 0) + m[0].length).trim() : text;
  if (m && ad.length >= 50) return ad.slice(0, 12000);
  return text.length >= MIN_CHARS ? text.slice(0, 12000) : "";
}
