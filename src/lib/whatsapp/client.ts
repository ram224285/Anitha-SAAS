// Meta WhatsApp Cloud API (direct HTTPS). Every message is logged in whatsapp_messages.
import "server-only";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TemplateName } from "@/lib/whatsapp/templates";

export type SendInput = {
  orgId: string;
  to: string; // E.164
  template: TemplateName;
  params: string[];
  leadId?: string | null;
  siteVisitId?: string | null;
  /** Same key twice = sent once. */
  dedupeKey?: string;
};

export async function sendTemplate(input: SendInput): Promise<"sent" | "failed" | "skipped" | "duplicate"> {
  const db = createAdminClient();
  const params = input.params.map((p) => (p && p.trim() ? p.trim() : "-").slice(0, 1000));

  const { data: row, error } = await db
    .from("whatsapp_messages")
    .insert({
      org_id: input.orgId,
      lead_id: input.leadId ?? null,
      site_visit_id: input.siteVisitId ?? null,
      to_phone: input.to,
      template: input.template,
      params,
      dedupe_key: input.dedupeKey ?? null,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return "duplicate"; // unique dedupe_key
    throw new Error(error.message);
  }

  const token = env.whatsappToken();
  const phoneNumberId = env.whatsappPhoneNumberId();
  if (!token || !phoneNumberId) {
    await db.from("whatsapp_messages").update({ status: "skipped", error: "WhatsApp is not configured (WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID)" }).eq("id", row.id);
    return "skipped";
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${env.whatsappApiVersion()}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: input.to.replace(/^\+/, ""),
        type: "template",
        template: {
          name: input.template,
          language: { code: env.whatsappTemplateLang() },
          components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
    if (!res.ok) throw new Error(json.error?.message ?? `HTTP ${res.status}`);
    await db.from("whatsapp_messages").update({ status: "sent", provider_message_id: json.messages?.[0]?.id ?? null }).eq("id", row.id);
    return "sent";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("whatsapp send failed", input.template, msg);
    await db.from("whatsapp_messages").update({ status: "failed", error: msg.slice(0, 1000) }).eq("id", row.id);
    return "failed";
  }
}
