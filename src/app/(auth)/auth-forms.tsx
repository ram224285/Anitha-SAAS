"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/form-message";
import { login, magicLink, signup, forgotPassword, resetPassword } from "./actions";

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={props.name}>{label}</Label>
      <Input id={props.name} {...props} />
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [pwState, pwAction] = useActionState(login, undefined);
  const [mlState, mlAction] = useActionState(magicLink, undefined);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Log in</h1>
      {mode === "password" ? (
        <form action={pwAction} className="space-y-4">
          <input type="hidden" name="next" value={next ?? "/app"} />
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          <FormMessage state={pwState} />
          <SubmitButton className="w-full" pendingText="Logging in…">Log in</SubmitButton>
        </form>
      ) : (
        <form action={mlAction} className="space-y-4">
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <FormMessage state={mlState} />
          <SubmitButton className="w-full" pendingText="Sending…">Email me a login link</SubmitButton>
        </form>
      )}
      <button type="button" className="text-sm text-primary underline-offset-4 hover:underline" onClick={() => setMode(mode === "password" ? "magic" : "password")}>
        {mode === "password" ? "Use a magic link instead" : "Use a password instead"}
      </button>
      <div className="flex justify-between text-sm text-muted-foreground">
        <Link href="/forgot-password" className="hover:underline">Forgot password?</Link>
        <Link href="/signup" className="hover:underline">Create account</Link>
      </div>
    </div>
  );
}

export function SignupForm() {
  const [state, action] = useActionState(signup, undefined);
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-xl font-semibold">Create your account</h1>
      <Field label="Your name" name="full_name" required autoComplete="name" />
      <Field label="Company name" name="org_name" required placeholder="e.g. Skyline Builders" />
      <Field label="Work email" name="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" type="password" required minLength={8} autoComplete="new-password" />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pendingText="Creating…">Create account</SubmitButton>
      <p className="text-sm text-muted-foreground">
        Already have an account? <Link href="/login" className="text-primary hover:underline">Log in</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-xl font-semibold">Reset your password</h1>
      <Field label="Email" name="email" type="email" required />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pendingText="Sending…">Send reset link</SubmitButton>
      <Link href="/login" className="block text-sm text-muted-foreground hover:underline">Back to log in</Link>
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <Field label="New password" name="password" type="password" required minLength={8} autoComplete="new-password" />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Save password</SubmitButton>
    </form>
  );
}
