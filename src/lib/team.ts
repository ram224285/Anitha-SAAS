// Inviting people. The invite row is written BEFORE the auth user exists, so the signup
// trigger (handle_new_user) puts the new user into the right org with the right role.
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";

export async function inviteMember(orgId: string, email: string, role: "owner" | "manager" | "viewer", invitedBy: string | null) {
  const db = createAdminClient();
  const clean = email.trim().toLowerCase();
  await db.from("team_invites").delete().ilike("email", clean).is("accepted_at", null);
  const { data: invite, error } = await db
    .from("team_invites")
    .insert({ org_id: orgId, email: clean, role, invited_by: invitedBy })
    .select("id")
    .single();
  if (error) return { error: error.message };

  const { error: authError } = await db.auth.admin.inviteUserByEmail(clean, {
    redirectTo: `${env.appUrl()}/auth/callback?next=/reset-password`,
  });
  if (authError) {
    await db.from("team_invites").delete().eq("id", invite.id);
    const exists = /already|registered|exists/i.test(authError.message);
    return { error: exists ? "This email already has an account. Each person can belong to one organization." : authError.message };
  }
  return { ok: true as const };
}
