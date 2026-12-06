"use client";
import { useActionState, useTransition, useState } from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage, type ActionState } from "@/components/form-message";
import { LEAD_STATUSES, type Lead } from "@/lib/types";
import { callNow, updateLead } from "./actions";

export function CallNowButton({ leadId }: { leadId: string }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<ActionState>();
  return (
    <div className="space-y-2">
      <Button onClick={() => start(async () => setState(await callNow(leadId)))} disabled={pending}>
        <Phone /> {pending ? "Starting call…" : "Call now"}
      </Button>
      <FormMessage state={state} />
    </div>
  );
}

export function LeadEditForm({ lead }: { lead: Lead }) {
  const [state, action] = useActionState(updateLead.bind(null, lead.id), undefined);
  return (
    <form action={action} className="space-y-3">
      <NativeSelect name="status" defaultValue={lead.status}>
        {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
      </NativeSelect>
      <Textarea name="notes" defaultValue={lead.notes ?? ""} placeholder="Notes" rows={3} />
      <FormMessage state={state} />
      <SubmitButton size="sm">Save</SubmitButton>
    </form>
  );
}
