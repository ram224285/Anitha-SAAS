"use client";
import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage, type ActionState } from "@/components/form-message";
import type { Project } from "@/lib/types";

type Props = {
  project?: Project;
  defaultAgentId: string;
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  readOnly?: boolean;
};

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ProjectForm({ project, defaultAgentId, action, readOnly }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const p = project;
  return (
    <form action={formAction} className="space-y-8">
      <fieldset disabled={readOnly} className="space-y-8">
        <section className="grid gap-4 sm:grid-cols-2">
          <h2 className="font-medium sm:col-span-2">Project</h2>
          <F label="Project name"><Input name="name" defaultValue={p?.name} required placeholder="Skyline Residences" /></F>
          <F label="City"><Input name="city" defaultValue={p?.city ?? ""} placeholder="Pune" /></F>
          <F label="Locality"><Input name="locality" defaultValue={p?.locality ?? ""} placeholder="Baner" /></F>
          <F label="Google Maps link" hint="Sent in the WhatsApp visit confirmation"><Input name="maps_url" defaultValue={p?.maps_url ?? ""} placeholder="https://maps.app.goo.gl/…" /></F>
          <F label="Brochure link" hint="Sent when a buyer asks for details only"><Input name="brochure_url" defaultValue={p?.brochure_url ?? ""} placeholder="https://…/brochure.pdf" /></F>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <h2 className="font-medium sm:col-span-2">Relationship manager</h2>
          <F label="RM name"><Input name="rm_name" defaultValue={p?.rm_name ?? ""} placeholder="Priya" /></F>
          <F label="RM phone" hint="Gets a WhatsApp alert for every booked visit"><Input name="rm_phone" defaultValue={p?.rm_phone ?? ""} placeholder="98765 43210" /></F>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <h2 className="font-medium sm:col-span-2">Calling</h2>
          <F label="Calling window starts (IST)"><Input type="time" name="calling_start" defaultValue={p?.calling_start?.slice(0, 5) ?? "10:00"} min="09:00" max="21:00" required /></F>
          <F label="Calling window ends (IST)" hint="Never outside 09:00–21:00"><Input type="time" name="calling_end" defaultValue={p?.calling_end?.slice(0, 5) ?? "19:00"} min="09:00" max="21:00" required /></F>
          <F label="Visit slots" hint="Comma separated, e.g. Sat 11:00, Sun 16:00">
            <Input name="visit_slots" defaultValue={(p?.visit_slots ?? []).join(", ")} placeholder="Sat 11:00, Sun 16:00" />
          </F>
          <F label="Status">
            <label className="flex h-8 items-center gap-2 text-sm">
              <input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="size-4" /> Active (leads are called)
            </label>
          </F>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <h2 className="font-medium sm:col-span-2">ElevenLabs</h2>
          <F label="Agent id" hint="Leave as is to use Anika"><Input name="elevenlabs_agent_id" defaultValue={p?.elevenlabs_agent_id ?? defaultAgentId} /></F>
          <F label="Phone number id" hint="Empty = use ELEVENLABS_PHONE_NUMBER_ID"><Input name="elevenlabs_phone_number_id" defaultValue={p?.elevenlabs_phone_number_id ?? ""} /></F>
          <F label="Telephony provider" hint="How this number is connected in ElevenLabs">
            <NativeSelect name="telephony_provider" defaultValue={p?.telephony_provider ?? "sip_trunk"}>
              <option value="sip_trunk">SIP trunk (Exotel/Plivo via SIP)</option>
              <option value="exotel">Exotel (native integration)</option>
              <option value="twilio">Twilio</option>
            </NativeSelect>
          </F>
        </section>
      </fieldset>
      <FormMessage state={state} />
      {!readOnly && <SubmitButton>{p ? "Save project" : "Create project"}</SubmitButton>}
    </form>
  );
}
