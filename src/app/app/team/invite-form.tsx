"use client";
import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/form-message";
import { invite } from "./actions";

export function InviteForm() {
  const [state, action] = useActionState(invite, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_160px_auto] sm:items-end">
      <div className="space-y-1.5"><Label htmlFor="inv-email">Email</Label><Input id="inv-email" name="email" type="email" required /></div>
      <div className="space-y-1.5">
        <Label htmlFor="inv-role">Role</Label>
        <NativeSelect id="inv-role" name="role" defaultValue="manager">
          <option value="manager">Manager</option>
          <option value="viewer">Viewer (read-only)</option>
        </NativeSelect>
      </div>
      <SubmitButton pendingText="Sending…">Send invite</SubmitButton>
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
    </form>
  );
}
