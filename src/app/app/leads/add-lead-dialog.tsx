"use client";
import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/form-message";
import { addLead } from "./actions";

export function AddLeadDialog({ projects }: { projects: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(addLead, undefined);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button><Plus /> Add lead</Button>} />
      <DialogContent>
        <DialogHeader><DialogTitle>Add a lead</DialogTitle></DialogHeader>
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">Create a project first.</p>
        ) : (
          <form action={action} className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" name="name" /></div>
            <div className="space-y-1.5"><Label htmlFor="phone">Mobile number</Label><Input id="phone" name="phone" required placeholder="98765 43210" inputMode="tel" /></div>
            <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="project_id">Project</Label>
              <NativeSelect id="project_id" name="project_id" required>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5"><Label htmlFor="source">Source</Label><Input id="source" name="source" placeholder="walk-in, 99acres, referral…" /></div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="consent" className="mt-0.5 size-4" defaultChecked />
              The buyer agreed to be contacted by phone, including by an AI assistant.
            </label>
            <FormMessage state={state} />
            <SubmitButton className="w-full">Add lead</SubmitButton>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
