"use client";
import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/form-message";
import { createOrg } from "./actions";

export function CreateOrgForm() {
  const [state, action] = useActionState(createOrg, undefined);
  return (
    <form action={action} className="grid gap-3 md:grid-cols-[1fr_1fr_140px_auto] md:items-end">
      <div className="space-y-1.5"><Label htmlFor="o-name">Company</Label><Input id="o-name" name="name" required /></div>
      <div className="space-y-1.5"><Label htmlFor="o-email">Owner email</Label><Input id="o-email" name="owner_email" type="email" required /></div>
      <div className="space-y-1.5">
        <Label htmlFor="o-plan">Plan</Label>
        <NativeSelect id="o-plan" name="plan" defaultValue="pilot"><option value="pilot">Pilot</option><option value="growth">Growth</option><option value="scale">Scale</option></NativeSelect>
      </div>
      <SubmitButton pendingText="Creating…">Create & invite</SubmitButton>
      <div className="md:col-span-4"><FormMessage state={state} /></div>
    </form>
  );
}
