"use client";
import { useActionState, useState } from "react";
import { Copy, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/form-message";
import { addSuppression, createIntakeKey, updateOrg } from "./actions";

export function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 pr-12 text-xs text-slate-100"><code>{text}</code></pre>
      <button
        type="button"
        onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
        className="absolute right-2 top-2 rounded-md bg-slate-700 p-1.5 text-white hover:bg-slate-600"
        aria-label="Copy"
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

export function OrgForm({ name, ownerWhatsapp, readOnly }: { name: string; ownerWhatsapp: string; readOnly: boolean }) {
  const [state, action] = useActionState(updateOrg, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <fieldset disabled={readOnly} className="contents">
        <div className="space-y-1.5"><Label htmlFor="org-name">Company name</Label><Input id="org-name" name="name" defaultValue={name} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="owner-wa">Owner WhatsApp (daily 8 pm summary)</Label>
          <Input id="owner-wa" name="owner_whatsapp" defaultValue={ownerWhatsapp} placeholder="98765 43210" />
        </div>
      </fieldset>
      <div className="space-y-2 sm:col-span-2"><FormMessage state={state} />{!readOnly && <SubmitButton size="sm">Save</SubmitButton>}</div>
    </form>
  );
}

export function NewIntakeKeyForm({ projects, appUrl }: { projects: { id: string; name: string }[]; appUrl: string }) {
  const [state, action] = useActionState(createIntakeKey, undefined);
  const endpoint = state?.projectId ? `${appUrl}/api/intake/${state.projectId}` : "";
  return (
    <div className="space-y-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="key-project">Project</Label>
          <NativeSelect id="key-project" name="project_id">{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</NativeSelect>
        </div>
        <div className="space-y-1.5"><Label htmlFor="key-label">Label</Label><Input id="key-label" name="label" placeholder="Website form" /></div>
        <SubmitButton>Create key</SubmitButton>
      </form>
      <FormMessage state={state} />
      {state?.key && (
        <div className="space-y-3">
          <CopyBlock text={state.key} />
          <p className="text-sm font-medium">Send a lead with curl:</p>
          <CopyBlock
            text={`curl -X POST ${endpoint} \\
  -H "content-type: application/json" \\
  -H "x-intake-key: ${state.key}" \\
  -d '{"name":"Rahul Sharma","phone":"9876543210","email":"rahul@example.com","source":"website","consent":true}'`}
          />
          <p className="text-sm font-medium">Or paste this form into your website:</p>
          <CopyBlock
            text={`<form action="${endpoint}" method="POST">
  <input type="hidden" name="intake_key" value="${state.key}">
  <input type="hidden" name="source" value="website">
  <!-- optional: where to send the buyer after submitting -->
  <!-- <input type="hidden" name="redirect" value="https://your-site.com/thank-you"> -->
  <input name="name" placeholder="Your name" required>
  <input name="phone" type="tel" placeholder="Mobile number" required>
  <input name="email" type="email" placeholder="Email (optional)">
  <label>
    <input type="checkbox" name="consent" value="true" required>
    I agree to be contacted by phone, including by an AI assistant.
  </label>
  <button type="submit">Get a call back</button>
</form>`}
          />
        </div>
      )}
    </div>
  );
}

export function SuppressionForm() {
  const [state, action] = useActionState(addSuppression, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="space-y-1.5"><Label htmlFor="sup-phone">Mobile number</Label><Input id="sup-phone" name="phone" required /></div>
      <div className="space-y-1.5"><Label htmlFor="sup-reason">Reason</Label><Input id="sup-reason" name="reason" placeholder="Asked not to be called" /></div>
      <SubmitButton>Add</SubmitButton>
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
    </form>
  );
}
