// Target-role options for the CV page (/ghost) and the AI prompt.
// "General" means: review the CV on its own merits, not against one job title.

export const GENERAL_ROLE = "General CV review (any role)";

export const TECH_ROLES = [
  "Data Engineer",
  "Data Analyst",
  "Machine Learning Engineer",
  "Software Engineer",
  "AI Engineer",
  "Cloud Engineer",
  "DevOps Engineer",
];

export const OTHER_ROLES = [
  "Project / Programme Manager",
  "Operations Manager",
  "Supply Chain / Logistics",
  "Marketing / Communications",
  "Sales / Account Manager",
  "Finance / Accounting",
  "HR / People",
  "Customer Success / Service",
];

// Older clients and saved chats may send "General", an empty string or nothing.
export function isGeneralRole(role?: string | null) {
  const r = String(role ?? "").trim().toLowerCase();
  return !r || r === "general" || r === GENERAL_ROLE.toLowerCase();
}
