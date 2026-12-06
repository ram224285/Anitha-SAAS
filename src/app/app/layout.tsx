import { requireSession } from "@/lib/auth";
import { Sidebar } from "@/components/app/sidebar";
import { BRAND } from "@/lib/brand";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  return (
    <div className="min-h-dvh bg-slate-50 lg:flex">
      <Sidebar
        brand={BRAND}
        orgName={s.org.name}
        userLabel={`${s.profile.full_name || s.email} · ${s.profile.role.replace("_", " ")}`}
        isSuperAdmin={s.profile.role === "super_admin"}
      />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
