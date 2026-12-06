// POST /api/cron/daily-summary - 8 pm IST: summary to each org owner on WhatsApp.
import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { sendDailySummaries } from "@/lib/whatsapp/notify";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await sendDailySummaries());
}
export { POST as GET };
