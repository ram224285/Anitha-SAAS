import { requireSession, isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/native-select";
import { formatDate } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { InviteForm } from "./invite-form";
import { cancelInvite, changeRole, removeMember } from "./actions";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const s = await requireSession();
  const owner = isOwner(s.profile.role);
  const supabase = await createClient();
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase.from("profiles").select("*").eq("org_id", s.org.id).order("created_at"),
    supabase.from("team_invites").select("*").eq("org_id", s.org.id).is("accepted_at", null).order("created_at", { ascending: false }),
  ]);

  return (
    <>
      <PageHeader title="Team" description="Owners manage everything. Managers handle projects and leads. Viewers can only look." />
      <div className="space-y-6">
        {owner && (
          <Card>
            <CardHeader><CardTitle>Invite a teammate</CardTitle><CardDescription>They get an email to set a password.</CardDescription></CardHeader>
            <CardContent><InviteForm /></CardContent>
          </Card>
        )}
        <Card>
          <CardHeader><CardTitle>Members</CardTitle></CardHeader>
          <CardContent className="divide-y">
            {(members as Profile[] | null)?.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-medium">{m.full_name || m.email}{m.id === s.userId && <span className="text-muted-foreground"> (you)</span>}</div>
                  <div className="text-xs text-muted-foreground">{m.email} · joined {formatDate(m.created_at)}</div>
                </div>
                {owner && m.id !== s.userId && m.role !== "super_admin" ? (
                  <div className="flex gap-2">
                    <form action={changeRole.bind(null, m.id)} className="flex gap-1">
                      <NativeSelect name="role" defaultValue={m.role} className="w-auto">
                        <option value="owner">Owner</option><option value="manager">Manager</option><option value="viewer">Viewer</option>
                      </NativeSelect>
                      <Button size="sm" variant="outline" type="submit">Save</Button>
                    </form>
                    <form action={removeMember.bind(null, m.id)}><Button size="sm" variant="destructive" type="submit">Remove</Button></form>
                  </div>
                ) : (
                  <span className="capitalize text-muted-foreground">{m.role.replace("_", " ")}</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
        {!!invites?.length && (
          <Card>
            <CardHeader><CardTitle>Pending invites</CardTitle></CardHeader>
            <CardContent className="divide-y">
              {invites.map((i) => (
                <div key={i.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{i.email} · <span className="capitalize">{i.role}</span></span>
                  {owner && <form action={cancelInvite.bind(null, i.id)}><Button size="sm" variant="ghost">Cancel</Button></form>}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
