// POST /api/cron/dispatch - called every minute by Supabase pg_cron + pg_net (see supabase/cron.sql).
import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { dispatch } from "@/lib/calling/dispatch";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const results = await dispatch({ limit: 25 });
  return NextResponse.json({
    dispatched: results.length,
    ok: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).map((r) => ({ lead: r.leadId, error: r.error })),
  });
}
export { POST as GET };
