// POST /api/demo - "Book a demo" form on the landing page. Creates a lead in YOUR own org
// (DEMO_ORG_ID + DEMO_PROJECT_ID), so Anika calls the prospect like any other lead.
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createLeads } from "@/lib/leads/create";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import type { Project } from "@/lib/types";

const Body = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.union([z.email(), z.literal("")]).optional(),
  company: z.string().trim().max(120).optional(),
  consent: z.literal(true, { message: "Please agree to be contacted" }),
});

export async function POST(req: Request) {
  if (!(await rateLimit(`demo:${await clientIp()}`, 5, 600))) {
    return NextResponse.json({ error: "Too many requests, please try again later." }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });

  const orgId = env.demoOrgId();
  const projectId = env.demoProjectId();
  if (!orgId || !projectId) return NextResponse.json({ error: "Demo booking is not configured yet." }, { status: 503 });

  const db = createAdminClient();
  const { data: project } = await db.from("projects").select("*").eq("id", projectId).eq("org_id", orgId).single<Project>();
  if (!project) return NextResponse.json({ error: "Demo booking is not configured yet." }, { status: 503 });

  const d = parsed.data;
  const res = await createLeads(db, orgId, project, [
    { name: d.name, phone: d.phone, email: d.email || null, source: "landing_demo", consent: true, notes: d.company ? `Company: ${d.company}` : null },
  ]);
  if (res.invalid.length) return NextResponse.json({ error: "Please enter a valid Indian mobile number." }, { status: 422 });
  return NextResponse.json({ ok: true });
}
