import Link from "next/link";
import { BRAND } from "@/lib/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2 text-lg font-semibold">
        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">☎</span>
        {BRAND}
      </Link>
      <div className="w-full max-w-sm rounded-xl border bg-white p-6 shadow-sm">{children}</div>
    </div>
  );
}
