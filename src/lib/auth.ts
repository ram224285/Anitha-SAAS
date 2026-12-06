// Session helpers for Server Components / Actions.
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Organization, Profile, Role } from "@/lib/types";

export type Session = {
  userId: string;
  email: string;
  profile: Profile;
  org: Organization;
};

/** Current user + profile + org, or null. Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!profile) return null;
  const { data: org } = await supabase.from("organizations").select("*").eq("id", profile.org_id).single<Organization>();
  if (!org) return null;
  return { userId: user.id, email: user.email ?? "", profile, org };
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.org.status === "suspended" && s.profile.role !== "super_admin") redirect("/suspended");
  return s;
}

/** Throws (for actions) when the user's role is not allowed. */
export async function requireRole(roles: Role[]): Promise<Session> {
  const s = await requireSession();
  if (!roles.includes(s.profile.role)) throw new Error("You do not have permission to do this.");
  return s;
}

export const canWrite = (role: Role) => role === "owner" || role === "manager" || role === "super_admin";
export const isOwner = (role: Role) => role === "owner" || role === "super_admin";
