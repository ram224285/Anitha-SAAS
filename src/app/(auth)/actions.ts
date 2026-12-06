"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import type { ActionState } from "@/components/form-message";

async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_APP_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

async function limited(kind: string) {
  return !(await rateLimit(`auth:${kind}:${await clientIp()}`, 10, 600));
}

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/app";
}

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  if (await limited("login")) return { error: "Too many attempts. Please wait a few minutes." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: "Wrong email or password." };
  redirect(safeNext(form.get("next")));
}

export async function magicLink(_: ActionState, form: FormData): Promise<ActionState> {
  if (await limited("magic")) return { error: "Too many attempts. Please wait a few minutes." };
  const email = String(form.get("email") ?? "");
  if (!z.email().safeParse(email).success) return { error: "Enter a valid email." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${await origin()}/auth/callback?next=/app` },
  });
  if (error) return { error: error.message };
  return { ok: "Check your email for a login link." };
}

const SignUp = z.object({
  full_name: z.string().trim().min(2, "Enter your name"),
  org_name: z.string().trim().min(2, "Enter your company name"),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function signup(_: ActionState, form: FormData): Promise<ActionState> {
  if (await limited("signup")) return { error: "Too many attempts. Please wait a few minutes." };
  const parsed = SignUp.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, full_name, org_name } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name, org_name }, emailRedirectTo: `${await origin()}/auth/callback?next=/app` },
  });
  if (error) return { error: error.message };
  if (!data.session) return { ok: "Almost done: check your email to confirm your account." };
  redirect("/app/projects?welcome=1");
}

export async function forgotPassword(_: ActionState, form: FormData): Promise<ActionState> {
  if (await limited("forgot")) return { error: "Too many attempts. Please wait a few minutes." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(String(form.get("email") ?? ""), {
    redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
  });
  return { ok: "If that email has an account, a reset link is on its way." };
}

export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/app");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
