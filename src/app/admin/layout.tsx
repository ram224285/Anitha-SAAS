import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  if (s.profile.role !== "super_admin") notFound();
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="flex h-14 items-center gap-6 border-b bg-slate-900 px-4 text-sm text-white sm:px-8">
        <span className="font-semibold">{BRAND} admin</span>
        <Link href="/admin" className="hover:underline">Organizations</Link>
        <Link href="/admin/events" className="hover:underline">Webhook events</Link>
        <Link href="/app" className="ml-auto text-slate-300 hover:text-white">Back to app →</Link>
      </header>
      <main className="p-4 sm:p-8">{children}</main>
    </div>
  );
}
