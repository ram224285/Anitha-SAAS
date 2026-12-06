"use client";
import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/form-message";
import { testCall } from "./actions";

export function TestCallForm({ projects }: { projects: { id: string; name: string }[] }) {
  const [state, action] = useActionState(testCall, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="space-y-1.5"><Label htmlFor="tc-name">Your name</Label><Input id="tc-name" name="name" /></div>
      <div className="space-y-1.5"><Label htmlFor="tc-phone">Your mobile number</Label><Input id="tc-phone" name="phone" required inputMode="tel" placeholder="98765 43210" /></div>
      <div className="space-y-1.5">
        <Label htmlFor="tc-project">Project</Label>
        <NativeSelect id="tc-project" name="project_id">{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</NativeSelect>
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Calling…">Call me</SubmitButton>
    </form>
  );
}
