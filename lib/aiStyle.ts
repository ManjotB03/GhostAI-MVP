// Spelling for AI replies. Most users are in the UK, but some apply for US
// roles. The code decides from the user's own CV and job ad, then gives the
// model one clear instruction, so a rewrite never mixes UK and US spelling.

const US_WORDS =
  /\b(?:(?:organi|priori|optimi|utili|summari|recogni|minimi|maximi|speciali|reali|standardi|analy|customi|finali|categori|emphasi|authori|centrali|moderni|visuali|criti|apologi)z(?:e|ed|es|ing|ation|ations)|colors?|behaviors?|favor(?:s|ed|ite)?|labor|centers?|centered|catalogs?|fulfill(?:ed|ing)?|enrolled)\b/gi;

const UK_WORDS =
  /\b(?:(?:organi|priori|optimi|utili|summari|recogni|minimi|maximi|speciali|reali|standardi|customi|finali|categori|emphasi|authori|centrali|moderni|visuali|criti|apologi)s(?:e|ed|es|ing|ation|ations)|analys(?:e|ed|es|ing)|colours?|behaviours?|favour(?:s|ed|ite)?|labour|centres?|centred|catalogues?|programmes?|fulfil(?:led|ling|s)?|enrolment)\b/gi;

function counts(text: string) {
  return {
    us: (text.match(US_WORDS) || []).length,
    uk: (text.match(UK_WORDS) || []).length,
  };
}

// The CV decides. The job ad only counts when the CV has no telling words.
// Defaults to UK English.
export function usesUsSpelling(cv?: string | null, jobAd?: string | null) {
  const c = counts(cv || "");
  if (c.us + c.uk > 0) return c.us > c.uk;
  const j = counts(jobAd || "");
  return j.us > j.uk;
}

export function spellingRule(cv?: string | null, jobAd?: string | null) {
  return usesUsSpelling(cv, jobAd)
    ? "Spelling: this person's CV uses US English. Write everything in US English (e.g. organized, optimized, program, color), including rewritten CV lines. This is a writing rule for you only: never mention spelling or suggest spelling changes in your reply."
    : "Spelling: write everything in UK English (e.g. organise, prioritise, optimise, programme, colour, CV), including rewritten CV lines. This is a writing rule for you only: never mention spelling or suggest spelling changes in your reply.";
}
