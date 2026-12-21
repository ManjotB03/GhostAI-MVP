// One place for the OpenAI models GhostAI uses.
//
// OpenAI retires the GPT-4o and GPT-4.1 families on 14 Jan 2027, so an
// OPENAI_MODEL or OPENAI_ATS_MODEL setting that still names one of them is
// ignored and the default below is used instead.

const DEFAULT_MODEL = "gpt-5.4-mini";

const RETIRED = /^gpt-4(o|\.1)?(-|$)/i;

function pick(envValue: string | undefined) {
  const v = (envValue || "").trim();
  if (!v) return DEFAULT_MODEL;
  if (RETIRED.test(v)) {
    console.warn(`OpenAI model "${v}" is retired; using ${DEFAULT_MODEL} instead.`);
    return DEFAULT_MODEL;
  }
  return v;
}

// CV review, tailoring, bullet rewrites, fixes and mock interviews.
export const CHAT_MODEL = pick(process.env.OPENAI_MODEL);

// ATS checker suggestions and the "new claims" check.
export const ATS_MODEL = pick(process.env.OPENAI_ATS_MODEL);
