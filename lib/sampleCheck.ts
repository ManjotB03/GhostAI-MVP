// The example result on the free checker page. The person, employers and job are made up.
// The result is what the real checker returned for this CV and job ad; tests/sample.test.mjs
// recalculates the score and keywords, so the example can't drift from the real thing.

export const SAMPLE_CV = `Alex Morgan
Leeds | 01632 960123 | alex.morgan@example.com

Profile
Marketing executive with five years of experience in email campaigns and events for software companies.

Experience
Marketing Executive, Brightwell Software
March 2022 - October 2026
- Ran a monthly email campaign to 12,000 subscribers and raised the open rate from 18% to 26%
- Planned 9 customer events with a yearly budget of £40,000
- Wrote blog posts and product pages with the sales team
- Reported campaign results to the head of marketing each month

Marketing Assistant, Northfield Print
June 2020 - February 2022
- Scheduled social media posts across three channels
- Kept the customer database up to date in Excel

Education
BA English, University of Hull, 2020

Skills
Email marketing, events, copywriting, Excel, Mailchimp`;

export const SAMPLE_JOB = `Campaign Marketing Manager, Leeds
We are looking for a Campaign Marketing Manager to plan campaigns that bring in new customers for our software.
You will plan email marketing, paid social and events, and report on campaign performance to the leadership team each month.
What you'll do:
- Plan and run campaigns across email marketing, paid social and events
- Manage the campaign budget and report on results
- Use HubSpot for marketing automation and lead scoring
- Work with sales on lead scoring and follow-up
- Track performance in Google Analytics
What we're looking for:
- Experience of email marketing and copywriting
- Confident with HubSpot, or a similar marketing automation tool
- Good with Google Analytics and Excel
- Able to manage stakeholders and a budget`;

export const SAMPLE_RESULT = {
  score: 58,
  keywordPercent: 44,
  formatScore: 78,
  matched: ["email marketing", "plan", "budget", "campaigns", "events", "report", "excel"],
  missing: [
    "campaign marketing manager",
    "google analytics",
    "hubspot",
    "marketing automation",
    "paid social",
    "performance",
    "scoring",
    "confident",
    "track",
  ],
  // One of the three the AI wrote, word for word.
  improvement:
    "Add any experience you have with paid social, marketing automation or HubSpot, and Google Analytics; these are key requirements in the job ad but are not currently shown.",
};
