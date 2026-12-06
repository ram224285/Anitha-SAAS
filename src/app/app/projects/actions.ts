"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { normalizeIndianMobile } from "@/lib/phone";
import type { ActionState } from "@/components/form-message";

const time = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM");
const optionalUrl = z.union([z.url("Enter a full link starting with https://"), z.literal("")]).optional();

const Project = z
  .object({
    name: z.string().trim().min(2, "Project name is required").max(120),
    city: z.string().trim().max(80).optional(),
    locality: z.string().trim().max(120).optional(),
    rm_name: z.string().trim().max(80).optional(),
    rm_phone: z.string().trim().optional(),
    maps_url: optionalUrl,
    brochure_url: optionalUrl,
    calling_start: time,
    calling_end: time,
    visit_slots: z.string().optional(),
    elevenlabs_agent_id: z.string().trim().max(100).optional(),
    elevenlabs_phone_number_id: z.string().trim().max(100).optional(),
    telephony_provider: z.enum(["sip_trunk", "exotel", "twilio"]),
    active: z.string().optional(),
  })
  .refine((p) => p.calling_start < p.calling_end, { message: "Calling window must end after it starts" })
  .refine((p) => p.calling_start >= "09:00" && p.calling_end <= "21:00", {
    message: "Calls are only allowed between 09:00 and 21:00 IST",
  });

function toRow(form: FormData) {
  const parsed = Project.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const p = parsed.data;
  const rmPhone = p.rm_phone ? normalizeIndianMobile(p.rm_phone) : null;
  if (p.rm_phone && !rmPhone) return { error: "RM phone must be a valid Indian mobile number" } as const;
  return {
    row: {
      name: p.name,
      city: p.city || null,
      locality: p.locality || null,
      rm_name: p.rm_name || null,
      rm_phone: rmPhone,
      maps_url: p.maps_url || null,
      brochure_url: p.brochure_url || null,
      calling_start: p.calling_start,
      calling_end: p.calling_end,
      visit_slots: (p.visit_slots ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      elevenlabs_agent_id: p.elevenlabs_agent_id || null,
      elevenlabs_phone_number_id: p.elevenlabs_phone_number_id || null,
      telephony_provider: p.telephony_provider,
      active: p.active === "on",
    },
  } as const;
}

export async function createProject(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await requireRole(["owner", "manager", "super_admin"]);
  const r = toRow(form);
  if ("error" in r) return { error: r.error };
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").insert({ ...r.row, org_id: s.org.id }).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/app/projects");
  redirect(`/app/projects/${data.id}?created=1`);
}

export async function updateProject(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  await requireRole(["owner", "manager", "super_admin"]);
  const r = toRow(form);
  if ("error" in r) return { error: r.error };
  const supabase = await createClient();
  const { error } = await supabase.from("projects").update(r.row).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/app/projects");
  return { ok: "Project saved." };
}
