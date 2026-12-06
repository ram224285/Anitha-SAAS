// GET /api/export/visits - CSV of the org's site visits (RLS applies).
import Papa from "papaparse";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("site_visits")
    .select("*, leads(name, phone, lead_score), projects(name)")
    .order("scheduled_at", { ascending: false })
    .limit(10000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const csv = Papa.unparse(
    (data ?? []).map((v) => ({
      buyer: v.leads?.name, phone: v.leads?.phone, lead_score: v.leads?.lead_score, project: v.projects?.name,
      scheduled_at: formatDateTime(v.scheduled_at), said_on_call: v.raw_text, status: v.status, booked: formatDateTime(v.created_at),
    })),
  );
  return new NextResponse(csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="site-visits.csv"` },
  });
}
