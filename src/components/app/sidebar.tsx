"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, Users, PhoneCall, CalendarCheck, Building2, UsersRound, Settings, Shield, Menu, X, FlaskConical, LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/app/(auth)/actions";

const NAV = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/leads", label: "Leads", icon: Users },
  { href: "/app/calls", label: "Calls", icon: PhoneCall },
  { href: "/app/visits", label: "Site Visits", icon: CalendarCheck },
  { href: "/app/projects", label: "Projects", icon: Building2 },
  { href: "/app/team", label: "Team", icon: UsersRound },
  { href: "/app/settings", label: "Settings", icon: Settings },
  { href: "/app/test-call", label: "Test call", icon: FlaskConical },
];

export function Sidebar({ brand, orgName, userLabel, isSuperAdmin }: { brand: string; orgName: string; userLabel: string; isSuperAdmin: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const items = isSuperAdmin ? [...NAV, { href: "/admin", label: "Admin", icon: Shield }] : NAV;

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/app" ? path === "/app" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t pt-3 text-xs text-slate-500">
      <div className="truncate font-medium text-slate-700">{orgName}</div>
      <div className="truncate">{userLabel}</div>
      <form action={logout}>
        <button className="mt-2 flex items-center gap-2 text-slate-600 hover:text-slate-900">
          <LogOut className="size-3.5" /> Log out
        </button>
      </form>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-white px-4 lg:hidden">
        <Link href="/app" className="font-semibold">{brand}</Link>
        <button onClick={() => setOpen(!open)} aria-label="Menu" className="rounded-md p-2 hover:bg-slate-100">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 top-14 z-20 flex flex-col gap-4 bg-white p-4 lg:hidden">
          {nav}
          {footer}
        </div>
      )}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r bg-white p-4 lg:flex">
        <Link href="/app" className="flex items-center gap-2 px-2 text-lg font-semibold">
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-primary text-sm text-primary-foreground">☎</span>
          {brand}
        </Link>
        {nav}
        {footer}
      </aside>
    </>
  );
}
