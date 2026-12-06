// Shared lead creation for manual entry, CSV import and the intake API.
// Validates Indian mobiles, de-duplicates by phone within the org, respects the suppression list,
// queues consenting leads for the next calling window, and triggers an immediate call when possible.
import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeIndianMobile } from "@/lib/phone";
import { nextWindowOpen, isInsideWindow } from "@/lib/time";
import { dispatch } from "@/lib/calling/dispatch";
import type { Lead, Project } from "@/lib/types";

export type LeadInput = {
  name?: string | null;
  phone: string;
  email?: string | null;
  source?: string | null;
  consent: boolean;
  notes?: string | null;
};

export type CreateLeadsResult = {
  created: Lead[];
  duplicates: string[];
  invalid: string[];
  suppressed: string[];
};

export async function createLeads(
  db: SupabaseClient,
  orgId: string,
  project: Project,
  inputs: LeadInput[],
  { callNow = true }: { callNow?: boolean } = {},
): Promise<CreateLeadsResult> {
  const result: CreateLeadsResult = { created: [], duplicates: [], invalid: [], suppressed: [] };

  const seen = new Set<string>();
  const valid: (LeadInput & { phone: string })[] = [];
  for (const input of inputs) {
    const phone = normalizeIndianMobile(input.phone);
    if (!phone) {
      result.invalid.push(input.phone);
      continue;
    }
    if (seen.has(phone)) {
      result.duplicates.push(phone);
      continue;
    }
    seen.add(phone);
    valid.push({ ...input, phone });
  }
  if (!valid.length) return result;

  const phones = valid.map((v) => v.phone);
  const existing = new Set<string>();
  const suppressed = new Set<string>();
  for (let i = 0; i < phones.length; i += 500) {
    const chunk = phones.slice(i, i + 500);
    const [{ data: ex }, { data: sup }] = await Promise.all([
      db.from("leads").select("phone").eq("org_id", orgId).in("phone", chunk),
      db.from("suppression_list").select("phone").eq("org_id", orgId).in("phone", chunk),
    ]);
    ex?.forEach((r) => existing.add(r.phone));
    sup?.forEach((r) => suppressed.add(r.phone));
  }

  const queueAt = nextWindowOpen(project).toISOString();
  const rows = valid
    .filter((v) => {
      if (existing.has(v.phone)) result.duplicates.push(v.phone);
      return !existing.has(v.phone);
    })
    .map((v) => {
      const isSuppressed = suppressed.has(v.phone);
      if (isSuppressed) result.suppressed.push(v.phone);
      const callable = v.consent && !isSuppressed;
      return {
        org_id: orgId,
        project_id: project.id,
        name: v.name?.trim() || null,
        phone: v.phone,
        email: v.email?.trim() || null,
        source: v.source?.trim() || null,
        consent: v.consent,
        notes: v.notes ?? null,
        status: isSuppressed ? "do_not_call" : callable ? "queued" : "new",
        next_attempt_at: callable ? queueAt : null,
      };
    });

  for (let i = 0; i < rows.length; i += 500) {
    // ignoreDuplicates guards against a race with another import of the same phone.
    const { data, error } = await db
      .from("leads")
      .upsert(rows.slice(i, i + 500), { onConflict: "org_id,phone", ignoreDuplicates: true })
      .select("*");
    if (error) throw new Error(error.message);
    result.created.push(...((data ?? []) as Lead[]));
  }

  // Speed-to-lead: call within seconds when we are inside the calling window.
  const toCall = result.created.filter((l) => l.status === "queued");
  if (callNow && toCall.length && isInsideWindow(project)) {
    after(async () => {
      for (const lead of toCall.slice(0, 20)) {
        try {
          await dispatch({ leadId: lead.id });
        } catch (e) {
          console.error("immediate dispatch failed", lead.id, e);
        }
      }
    });
  }
  return result;
}
