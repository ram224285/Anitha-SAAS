"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { VISIT_STATUSES, type VisitStatus } from "@/lib/types";

export async function setVisitStatus(visitId: string, form: FormData) {
  await requireRole(["owner", "manager", "super_admin"]);
  const status = String(form.get("status")) as VisitStatus;
  if (!VISIT_STATUSES.includes(status)) return;
  const supabase = await createClient();
  await supabase.from("site_visits").update({ status }).eq("id", visitId);
  revalidatePath("/app/visits");
}

export async function rescheduleVisit(visitId: string, form: FormData) {
  await requireRole(["owner", "manager", "super_admin"]);
  const local = String(form.get("scheduled_at") ?? ""); // yyyy-MM-ddTHH:mm in IST
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return;
  const supabase = await createClient();
  await supabase.from("site_visits").update({ scheduled_at: new Date(`${local}:00+05:30`).toISOString() }).eq("id", visitId);
  revalidatePath("/app/visits");
}
