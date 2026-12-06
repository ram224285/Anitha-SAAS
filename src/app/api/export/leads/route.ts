// GET /api/export/leads?status=&project=&... - CSV of the org's leads (RLS applies).
import Papa from "papaparse";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { applyLeadFilters, readLeadFilters } from "@/lib/leads/query";
import { formatDateTime } from "@/lib/format";

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const filters = readLeadFilters(Object.fromEntries(new URL(req.url).searchParams));
  const query = applyLeadFilters(
    supabase.from("leads").select("*, projects(name)").order("created_at", { ascending: false }).limit(10000),
    filters,
  );
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const csv = Papa.unparse(
    (data ?? []).map((l) => ({
      name: l.name, phone: l.phone, email: l.email, source: l.source, project: l.projects?.name ?? "",
      status: l.status, lead_score: l.lead_score, attempts: l.attempts, consent: l.consent,
      last_called: formatDateTime(l.last_called_at), created: formatDateTime(l.created_at), notes: l.notes,
    })),
  );
  return new NextResponse(csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="leads.csv"` },
  });
}
