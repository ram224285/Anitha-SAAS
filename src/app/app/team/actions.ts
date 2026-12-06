"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteMember } from "@/lib/team";
import type { ActionState } from "@/components/form-message";

const Invite = z.object({ email: z.email("Enter a valid email"), role: z.enum(["manager", "viewer"]) });

export async function invite(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await requireRole(["owner", "super_admin"]);
  const parsed = Invite.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const res = await inviteMember(s.org.id, parsed.data.email, parsed.data.role, s.userId);
  revalidatePath("/app/team");
  return "error" in res ? { error: res.error } : { ok: `Invitation sent to ${parsed.data.email}.` };
}

async function memberOfMyOrg(memberId: string) {
  const s = await requireRole(["owner", "super_admin"]);
  if (memberId === s.userId) throw new Error("You cannot change your own access.");
  const db = createAdminClient();
  const { data } = await db.from("profiles").select("id, org_id, role").eq("id", memberId).single();
  if (!data || data.org_id !== s.org.id || data.role === "super_admin") throw new Error("Not allowed");
  return db;
}

export async function changeRole(memberId: string, form: FormData) {
  const role = z.enum(["owner", "manager", "viewer"]).parse(form.get("role"));
  const db = await memberOfMyOrg(memberId);
  await db.from("profiles").update({ role }).eq("id", memberId);
  revalidatePath("/app/team");
}

export async function removeMember(memberId: string) {
  const db = await memberOfMyOrg(memberId);
  await db.auth.admin.deleteUser(memberId); // profile is removed by ON DELETE CASCADE
  revalidatePath("/app/team");
}

export async function cancelInvite(inviteId: string) {
  const s = await requireRole(["owner", "super_admin"]);
  await createAdminClient().from("team_invites").delete().eq("id", inviteId).eq("org_id", s.org.id);
  revalidatePath("/app/team");
}
