// The "from" address for every email GhostAI sends through Resend.
// Accepts any of the names the variable has been saved under in Vercel
// (including the "REMAINDER" misspelling), so one setting covers all emails.
export function senderAddress(): string | undefined {
  return (
    process.env.REMINDER_FROM_EMAIL ||
    process.env.REMAINDER_FROM_EMAIL ||
    process.env.REPORT_FROM_EMAIL ||
    undefined
  );
}
