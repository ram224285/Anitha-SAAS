"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function DemoForm() {
  const [state, setState] = useState<{ ok?: boolean; error?: string; pending?: boolean }>({});
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ pending: true });
    const res = await fetch("/api/demo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: f.get("name"), phone: f.get("phone"), email: f.get("email"), company: f.get("company"), consent: f.get("consent") === "on" }),
    });
    const json = await res.json().catch(() => ({}));
    setState(res.ok ? { ok: true } : { error: json.error ?? "Something went wrong" });
  }
  if (state.ok) {
    return <div className="rounded-xl bg-emerald-50 p-6 text-emerald-800"><p className="font-semibold">Thank you!</p><p>Anika will call you shortly (during 10 am – 7 pm IST) to set up your demo.</p></div>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="d-name">Name</Label><Input id="d-name" name="name" required /></div>
        <div className="space-y-1.5"><Label htmlFor="d-phone">Mobile</Label><Input id="d-phone" name="phone" required inputMode="tel" placeholder="98765 43210" /></div>
        <div className="space-y-1.5"><Label htmlFor="d-email">Email</Label><Input id="d-email" name="email" type="email" /></div>
        <div className="space-y-1.5"><Label htmlFor="d-company">Company</Label><Input id="d-company" name="company" /></div>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4" />
        I agree to be contacted by phone, including by an AI assistant.
      </label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <Button type="submit" size="lg" disabled={state.pending} className="w-full">{state.pending ? "Sending…" : "Book a demo"}</Button>
    </form>
  );
}
