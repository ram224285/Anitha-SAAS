// POST /api/cron/reminders - every 15 minutes: WhatsApp visit reminders (day before + 2 hours before).
import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { sendVisitReminders } from "@/lib/whatsapp/notify";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await sendVisitReminders());
}
export { POST as GET };
