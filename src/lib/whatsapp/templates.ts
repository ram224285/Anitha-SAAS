// WhatsApp message templates. These must be submitted to Meta for approval with EXACTLY these
// names and bodies (see docs/whatsapp-templates.md). Parameter order matters: {{1}}, {{2}}, ...

export type TemplateName =
  | "visit_confirmation"
  | "rm_visit_alert"
  | "visit_reminder"
  | "project_brochure"
  | "daily_summary";

export const TEMPLATES: Record<TemplateName, { category: "UTILITY" | "MARKETING"; body: string; params: string[]; example: string[] }> = {
  visit_confirmation: {
    category: "UTILITY",
    body:
      "Hi {{1}}, your site visit to {{2}} is confirmed for {{3}}.\n\nLocation: {{4}}\n\n{{5}} from our team will meet you there. Reply to this message if you need to reschedule.",
    params: ["buyer name", "project name", "date and time", "location link", "RM name"],
    example: ["Rahul", "Skyline Residences", "Sat, 13 Dec, 11:00 AM", "https://maps.app.goo.gl/abc123", "Priya"],
  },
  rm_visit_alert: {
    category: "UTILITY",
    body:
      "New site visit booked for {{1}}.\n\nBuyer: {{2}}\nPhone: {{3}}\nBudget: {{4}}\nConfiguration: {{5}}\nVisit: {{6}}\n\nPlease call the buyer before the visit.",
    params: ["project name", "buyer name", "buyer phone", "budget", "configuration", "date and time"],
    example: ["Skyline Residences", "Rahul Sharma", "+91 98765 43210", "80 L to 1 Cr", "2 BHK", "Sat, 13 Dec, 11:00 AM"],
  },
  visit_reminder: {
    category: "UTILITY",
    body:
      "Hi {{1}}, a reminder of your site visit to {{2}} {{3}} at {{4}}.\n\nLocation: {{5}}\n\n{{6}} from our team will meet you. Reply to this message if you need to reschedule.",
    params: ["buyer name", "project name", "'tomorrow' or 'today'", "time", "location link", "RM name"],
    example: ["Rahul", "Skyline Residences", "tomorrow", "11:00 AM", "https://maps.app.goo.gl/abc123", "Priya"],
  },
  project_brochure: {
    category: "MARKETING",
    body:
      "Hi {{1}}, thank you for your interest in {{2}}.\n\nHere are the project details and brochure: {{3}}\n\nTo book a site visit, reply here or call {{4}} on {{5}}.",
    params: ["buyer name", "project name", "brochure link", "RM name", "RM phone"],
    example: ["Rahul", "Skyline Residences", "https://example.com/brochure.pdf", "Priya", "+91 98765 00000"],
  },
  daily_summary: {
    category: "UTILITY",
    body:
      "Daily summary for {{1}} ({{2}}):\n\nNew leads: {{3}}\nCalls made: {{4}}\nSite visits booked: {{5}}\n\nOpen your dashboard for details.",
    params: ["organization name", "date", "leads", "calls", "visits booked"],
    example: ["Skyline Builders", "6 Dec 2026", "42", "38", "6"],
  },
};
