// Checks an enquiry from the university and organisation forms.
// Shared by the form (option lists) and /api/enquiries (validation).

export const ORG_TYPES = [
  "University or college",
  "Career coach or CV writer",
  "Bootcamp or training provider",
  "Charity or employability programme",
  "Outplacement or HR",
  "Other",
] as const;

export const GROUP_SIZES = ["Under 20", "20 to 50", "51 to 200", "Over 200", "Not sure yet"] as const;

export const INTERESTS = ["A pilot", "A demo", "Access for a group", "Prices for a group", "A partner code", "Something else"] as const;

// Pages that carry the form, so a lead shows where it came from.
export const ENQUIRY_PAGES = ["/for-universities", "/for-organisations", "/partners"] as const;

export type Enquiry = {
  name: string;
  email: string;
  organisation: string;
  orgType: string;
  groupSize: string;
  interest: string;
  message: string;
  page: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const line = (v: unknown, max: number) =>
  String(typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, max);

const oneOf = (v: unknown, options: readonly string[]) =>
  typeof v === "string" && options.includes(v) ? v : "";

export function parseEnquiry(body: any): { enquiry: Enquiry } | { error: string } {
  const enquiry: Enquiry = {
    name: line(body?.name, 100),
    email: line(body?.email, 254).toLowerCase(),
    organisation: line(body?.organisation, 150),
    orgType: oneOf(body?.orgType, ORG_TYPES),
    groupSize: oneOf(body?.groupSize, GROUP_SIZES),
    interest: oneOf(body?.interest, INTERESTS),
    message: String(typeof body?.message === "string" ? body.message : "").trim().slice(0, 2000),
    page: oneOf(body?.page, ENQUIRY_PAGES),
  };
  if (!enquiry.name) return { error: "Please enter your name." };
  if (!EMAIL_RE.test(enquiry.email)) return { error: "Please enter a valid work email." };
  if (!enquiry.organisation) return { error: "Please enter your organisation." };
  if (!enquiry.orgType) return { error: "Please choose the type of organisation." };
  if (!enquiry.interest) return { error: "Please choose what you're interested in." };
  return { enquiry };
}
