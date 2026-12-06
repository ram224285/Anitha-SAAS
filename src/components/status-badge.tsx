import { cn } from "@/lib/utils";

const COLORS: Record<string, string> = {
  new: "bg-slate-100 text-slate-700",
  queued: "bg-blue-50 text-blue-700",
  calling: "bg-amber-50 text-amber-700",
  connected: "bg-sky-50 text-sky-700",
  visit_booked: "bg-emerald-50 text-emerald-700",
  callback: "bg-violet-50 text-violet-700",
  not_interested: "bg-zinc-100 text-zinc-600",
  do_not_call: "bg-red-50 text-red-700",
  failed: "bg-rose-50 text-rose-700",
  booked: "bg-blue-50 text-blue-700",
  confirmed: "bg-emerald-50 text-emerald-700",
  done: "bg-emerald-100 text-emerald-800",
  no_show: "bg-rose-50 text-rose-700",
  cancelled: "bg-zinc-100 text-zinc-600",
  initiated: "bg-amber-50 text-amber-700",
  sent: "bg-emerald-50 text-emerald-700",
  skipped: "bg-zinc-100 text-zinc-600",
  pending: "bg-amber-50 text-amber-700",
  active: "bg-emerald-50 text-emerald-700",
  suspended: "bg-red-50 text-red-700",
};

export function label(s: string | null | undefined) {
  return (s ?? "").replace(/_/g, " ");
}

export function StatusBadge({ status, className }: { status: string | null | undefined; className?: string }) {
  if (!status) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize whitespace-nowrap", COLORS[status] ?? "bg-slate-100 text-slate-700", className)}>
      {label(status)}
    </span>
  );
}

export function ScoreBadge({ score }: { score: number | null | undefined }) {
  if (score == null) return <span className="text-muted-foreground">—</span>;
  const color = score >= 4 ? "bg-emerald-600 text-white" : score >= 3 ? "bg-amber-400 text-amber-950" : "bg-slate-200 text-slate-700";
  return <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold", color)}>{score}</span>;
}
