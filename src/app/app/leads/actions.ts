"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createLeads, type LeadInput } from "@/lib/leads/create";
import { dispatch } from "@/lib/calling/dispatch";
import { isInsideWindow } from "@/lib/time";
import { LEAD_STATUSES, type Lead, type Project } from "@/lib/types";
import type { ActionState } from "@/components/form-message";

const WRITE = ["owner", "manager", "super_admin"] as const;

async function loadProject(projectId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("id", projectId).maybeSingle<Project>();
  return data;
}

const AddLead = z.object({
  name: z.string().trim().max(120).optional(),
  phone: z.string().trim().min(8, "Enter a phone number"),
  email: z.union([z.email("Enter a valid email"), z.literal("")]).optional(),
  project_id: z.uuid("Choose a project"),
  source: z.string().trim().max(80).optional(),
  consent: z.string().optional(),
});

export async function addLead(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await requireRole([...WRITE]);
  const parsed = AddLead.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const project = await loadProject(d.project_id);
  if (!project) return { error: "Project not found" };

  const res = await createLeads(await createClient(), s.org.id, project, [
    { name: d.name, phone: d.phone, email: d.email || null, source: d.source || "manual", consent: d.consent === "on" },
  ]);
  revalidatePath("/app/leads");
  if (res.invalid.length) return { error: "That is not a valid Indian mobile number." };
  if (res.duplicates.length) return { error: "A lead with this phone number already exists." };
  const lead = res.created[0];
  if (lead?.status === "do_not_call") return { ok: "Lead added, but the number is on your suppression list, so it will not be called." };
  if (lead?.status === "new") return { ok: "Lead added. It will not be called because consent was not given." };
  return { ok: isInsideWindow(project) ? "Lead added. Anika is calling now." : "Lead added. It will be called when the calling window opens." };
}

export type ImportSummary = {
  total: number;
  created: number;
  duplicates: number;
  invalid: string[];
  suppressed: number;
  error?: string;
};

export async function importLeads(projectId: string, rows: LeadInput[], consent: boolean): Promise<ImportSummary> {
  const s = await requireRole([...WRITE]);
  const project = await loadProject(projectId);
  if (!project) return { total: rows.length, created: 0, duplicates: 0, invalid: [], suppressed: 0, error: "Project not found" };
  if (rows.length > 5000) return { total: rows.length, created: 0, duplicates: 0, invalid: [], suppressed: 0, error: "Max 5,000 rows per upload" };
  try {
    const res = await createLeads(
      await createClient(),
      s.org.id,
      project,
      rows.map((r) => ({ ...r, consent, source: r.source || "csv" })),
    );
    revalidatePath("/app/leads");
    return {
      total: rows.length,
      created: res.created.length,
      duplicates: res.duplicates.length,
      invalid: res.invalid.slice(0, 50),
      suppressed: res.suppressed.length,
    };
  } catch (e) {
    return { total: rows.length, created: 0, duplicates: 0, invalid: [], suppressed: 0, error: e instanceof Error ? e.message : "Import failed" };
  }
}

export async function callNow(leadId: string): Promise<ActionState> {
  await requireRole([...WRITE]);
  const supabase = await createClient();
  const { data: lead } = await supabase.from("leads").select("*, projects(*)").eq("id", leadId).maybeSingle<Lead & { projects: Project | null }>();
  if (!lead) return { error: "Lead not found" };
  if (!lead.consent) return { error: "This lead has not given consent to be called." };
  if (lead.status === "do_not_call") return { error: "This number is on the do-not-call list." };
  if (lead.attempts >= 3) return { error: "This lead already had 3 call attempts." };
  if (!lead.projects) return { error: "Assign the lead to a project first." };
  if (!isInsideWindow(lead.projects)) return { error: "Outside this project's calling window (IST)." };

  const [res] = await dispatch({ leadId, force: true });
  revalidatePath("/app/leads");
  if (!res) return { error: "Could not start the call (already calling, or suppressed)." };
  return res.ok ? { ok: "Calling now…" } : { error: res.error ?? "Call failed" };
}

export async function updateLead(leadId: string, _: ActionState, form: FormData): Promise<ActionState> {
  await requireRole([...WRITE]);
  const status = String(form.get("status") ?? "");
  const notes = String(form.get("notes") ?? "");
  if (!LEAD_STATUSES.includes(status as Lead["status"])) return { error: "Invalid status" };
  const supabase = await createClient();
  const update: Partial<Lead> = { status: status as Lead["status"], notes: notes || null };
  if (status === "queued") update.next_attempt_at = new Date().toISOString();
  const { error } = await supabase.from("leads").update(update).eq("id", leadId);
  if (error) return { error: error.message };
  revalidatePath("/app/leads");
  return { ok: "Saved." };
}
