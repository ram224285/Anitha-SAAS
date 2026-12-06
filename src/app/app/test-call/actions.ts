"use server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeIndianMobile } from "@/lib/phone";
import { dispatch } from "@/lib/calling/dispatch";
import type { ActionState } from "@/components/form-message";
import type { Project } from "@/lib/types";

/**
 * Places a real outbound call to your own number. The number is added (or reset) as a lead
 * with source "test", so the call flows through the normal pipeline and appears on the dashboard.
 */
export async function testCall(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await requireRole(["owner", "manager", "super_admin"]);
  const phone = normalizeIndianMobile(String(form.get("phone") ?? ""));
  if (!phone) return { error: "Enter a valid Indian mobile number" };
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("*").eq("id", String(form.get("project_id"))).single<Project>();
  if (!project) return { error: "Choose a project" };

  const db = createAdminClient();
  const { data: sup } = await db.from("suppression_list").select("id").eq("org_id", s.org.id).eq("phone", phone).maybeSingle();
  if (sup) return { error: "This number is on your do-not-call list." };

  const { data: lead, error } = await db
    .from("leads")
    .upsert(
      {
        org_id: s.org.id, project_id: project.id, phone, name: String(form.get("name") ?? "") || s.profile.full_name,
        source: "test", consent: true, status: "queued", attempts: 0, next_attempt_at: new Date().toISOString(),
      },
      { onConflict: "org_id,phone" },
    )
    .select("id")
    .single();
  if (error) return { error: error.message };

  const [res] = await dispatch({ leadId: lead.id, force: true });
  if (!res) return { error: "Not called: outside the project's calling window (IST), or a call is already running." };
  return res.ok ? { ok: `Calling ${phone} now. Results appear under Leads after the call.` } : { error: res.error };
}
