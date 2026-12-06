// Lead intake API: POST /api/intake/{projectId}
// Auth: header x-intake-key (JSON/fetch), or a hidden "intake_key" field (plain HTML form posts).
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sha256 } from "@/lib/crypto";
import { createLeads } from "@/lib/leads/create";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import type { Project } from "@/lib/types";

const truthy = z
  .union([z.boolean(), z.string()])
  .transform((v) => v === true || ["true", "on", "yes", "1"].includes(String(v).toLowerCase()));

const Body = z.object({
  name: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().min(8).max(20),
  email: z.union([z.email().max(200), z.literal("")]).optional().nullable(),
  source: z.string().trim().max(80).optional().nullable(),
  consent: truthy.default(false),
  intake_key: z.string().optional(),
  redirect: z.url().optional(),
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, x-intake-key",
};

function reply(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: CORS });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest, ctx: RouteContext<"/api/intake/[projectId]">) {
  const { projectId } = await ctx.params;
  const ip = await clientIp();
  if (!(await rateLimit(`intake:ip:${ip}`, 30, 60))) return reply({ error: "Too many requests" }, 429);

  const isJson = (req.headers.get("content-type") ?? "").includes("application/json");
  let raw: Record<string, unknown>;
  try {
    raw = isJson ? await req.json() : Object.fromEntries((await req.formData()).entries());
  } catch {
    return reply({ error: "Invalid body" }, 400);
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return reply({ error: "Invalid input", issues: z.flattenError(parsed.error).fieldErrors }, 400);
  const input = parsed.data;

  const key = req.headers.get("x-intake-key") ?? input.intake_key ?? "";
  if (!key) return reply({ error: "Missing intake key" }, 401);

  const db = createAdminClient();
  const { data: keyRow } = await db
    .from("intake_keys")
    .select("org_id, project_id")
    .eq("key_hash", sha256(key))
    .is("revoked_at", null)
    .maybeSingle();
  if (!keyRow || keyRow.project_id !== projectId) return reply({ error: "Invalid intake key" }, 401);
  if (!(await rateLimit(`intake:project:${projectId}`, 600, 60))) return reply({ error: "Too many requests" }, 429);

  const { data: project } = await db.from("projects").select("*").eq("id", projectId).single<Project>();
  if (!project?.active) return reply({ error: "Project is not active" }, 404);
  const { data: org } = await db.from("organizations").select("status").eq("id", keyRow.org_id).single();
  if (org?.status !== "active") return reply({ error: "Account suspended" }, 403);

  const result = await createLeads(db, keyRow.org_id, project, [
    { name: input.name, phone: input.phone, email: input.email || null, source: input.source || "website", consent: input.consent },
  ]);

  if (result.invalid.length) return reply({ error: "Invalid Indian mobile number" }, 422);
  const lead = result.created[0];
  const body = {
    ok: true,
    duplicate: result.duplicates.length > 0,
    lead_id: lead?.id ?? null,
    status: lead?.status ?? "duplicate",
  };
  if (!isJson && input.redirect) return NextResponse.redirect(input.redirect, 303);
  if (!isJson) {
    return new NextResponse(
      `<!doctype html><meta name="viewport" content="width=device-width"><title>Thank you</title><body style="font-family:system-ui;padding:3rem;text-align:center"><h1>Thank you!</h1><p>We will call you shortly.</p></body>`,
      { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
  return reply(body, lead ? 201 : 200);
}
