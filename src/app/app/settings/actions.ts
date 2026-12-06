"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateIntakeKey, sha256 } from "@/lib/crypto";
import { normalizeIndianMobile } from "@/lib/phone";
import type { ActionState } from "@/components/form-message";

export async function updateOrg(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await requireRole(["owner", "super_admin"]);
  const name = String(form.get("name") ?? "").trim();
  const wa = String(form.get("owner_whatsapp") ?? "").trim();
  if (name.length < 2) return { error: "Enter a company name" };
  const phone = wa ? normalizeIndianMobile(wa) : null;
  if (wa && !phone) return { error: "WhatsApp number must be a valid Indian mobile" };
  // organizations has no user write policy; the role check above is the guard.
  const { error } = await createAdminClient().from("organizations").update({ name, owner_whatsapp: phone }).eq("id", s.org.id);
  if (error) return { error: error.message };
  revalidatePath("/app", "layout");
  return { ok: "Saved." };
}

export type NewKeyState = { error?: string; ok?: string; key?: string; projectId?: string } | undefined;

export async function createIntakeKey(_: NewKeyState, form: FormData): Promise<NewKeyState> {
  const s = await requireRole(["owner", "super_admin"]);
  const projectId = String(form.get("project_id") ?? "");
  const label = String(form.get("label") ?? "").trim() || null;
  if (!z.uuid().safeParse(projectId).success) return { error: "Choose a project" };
  const key = generateIntakeKey();
  const supabase = await createClient();
  const { error } = await supabase.from("intake_keys").insert({
    org_id: s.org.id,
    project_id: projectId,
    key_hash: sha256(key),
    key_prefix: key.slice(0, 10),
    label,
  });
  if (error) return { error: error.message };
  revalidatePath("/app/settings");
  return { ok: "Key created. Copy it now: it will not be shown again.", key, projectId };
}

export async function revokeIntakeKey(id: string) {
  await requireRole(["owner", "super_admin"]);
  const supabase = await createClient();
  await supabase.from("intake_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/app/settings");
}

export async function addSuppression(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await requireRole(["owner", "manager", "super_admin"]);
  const phone = normalizeIndianMobile(String(form.get("phone") ?? ""));
  if (!phone) return { error: "Enter a valid Indian mobile number" };
  const reason = String(form.get("reason") ?? "").trim() || "Added manually";
  const supabase = await createClient();
  const { error } = await supabase.from("suppression_list").upsert({ org_id: s.org.id, phone, reason }, { onConflict: "org_id,phone" });
  if (error) return { error: error.message };
  await supabase.from("leads").update({ status: "do_not_call", next_attempt_at: null }).eq("org_id", s.org.id).eq("phone", phone);
  revalidatePath("/app/settings");
  return { ok: "Number added. It will never be called." };
}

export async function removeSuppression(id: string) {
  await requireRole(["owner", "manager", "super_admin"]);
  const supabase = await createClient();
  await supabase.from("suppression_list").delete().eq("id", id);
  revalidatePath("/app/settings");
}
