"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteMember } from "@/lib/team";
import { processEvent, type ElevenLabsEvent } from "@/lib/webhooks/elevenlabs";
import { PLAN_MINUTES } from "@/lib/usage";
import type { ActionState } from "@/components/form-message";

const NewOrg = z.object({
  name: z.string().trim().min(2, "Enter the company name"),
  owner_email: z.email("Enter the owner's email"),
  plan: z.enum(["pilot", "growth", "scale"]),
});

export async function createOrg(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await requireRole(["super_admin"]);
  const parsed = NewOrg.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const db = createAdminClient();
  const { data: org, error } = await db
    .from("organizations")
    .insert({ name: parsed.data.name, plan: parsed.data.plan, monthly_minutes_limit: PLAN_MINUTES[parsed.data.plan] })
    .select("id")
    .single();
  if (error) return { error: error.message };
  const res = await inviteMember(org.id, parsed.data.owner_email, "owner", s.userId);
  revalidatePath("/admin");
  if ("error" in res) return { error: `Organization created, but the invite failed: ${res.error}` };
  return { ok: `Created ${parsed.data.name} and invited ${parsed.data.owner_email}.` };
}

export async function setOrgStatus(orgId: string, status: "active" | "suspended") {
  await requireRole(["super_admin"]);
  await createAdminClient().from("organizations").update({ status }).eq("id", orgId);
  revalidatePath("/admin");
}

export async function updateOrgPlan(orgId: string, form: FormData) {
  await requireRole(["super_admin"]);
  const plan = z.enum(["pilot", "growth", "scale"]).parse(form.get("plan"));
  const limit = Math.max(0, Number(form.get("monthly_minutes_limit")) || PLAN_MINUTES[plan]);
  await createAdminClient().from("organizations").update({ plan, monthly_minutes_limit: limit }).eq("id", orgId);
  revalidatePath(`/admin/orgs/${orgId}`);
  revalidatePath("/admin");
}

export async function retryWebhookEvent(eventId: string) {
  await requireRole(["super_admin"]);
  const db = createAdminClient();
  const { data: ev } = await db.from("webhook_events").select("*").eq("id", eventId).single();
  if (!ev) return;
  try {
    await processEvent(ev.payload as ElevenLabsEvent, { force: true });
    await db.from("webhook_events").update({ processed: true, error: null }).eq("id", eventId);
  } catch (e) {
    await db.from("webhook_events").update({ error: e instanceof Error ? e.message : String(e) }).eq("id", eventId);
  }
  revalidatePath("/admin/events");
}
