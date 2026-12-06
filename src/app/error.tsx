"use client";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="max-w-md text-slate-600">Please try again. If it keeps happening, contact support{error.digest ? ` and mention code ${error.digest}` : ""}.</p>
      <button onClick={reset} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">Try again</button>
    </div>
  );
}
