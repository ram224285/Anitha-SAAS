// One call: outcome, summary, collected fields, transcript and recording.
import { StatusBadge, label } from "@/components/status-badge";
import { formatDateTime, formatDuration } from "@/lib/format";
import type { Call } from "@/lib/types";

const FIELD_ORDER = [
  "lead_name", "purpose", "configuration", "budget", "timeline", "needs_home_loan",
  "visit_datetime", "callback_time", "objections", "lead_score",
];

export function CallDetails({ call }: { call: Call }) {
  const data = (call.data ?? {}) as Record<string, unknown>;
  const fields = FIELD_ORDER.filter((k) => data[k] != null && data[k] !== "");
  const evals = Object.entries((call.evaluation ?? {}) as Record<string, { result?: string }>);
  return (
    <div className="space-y-3 rounded-lg border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-medium">{formatDateTime(call.started_at ?? call.created_at)}</div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {formatDuration(call.duration_secs)}
          <StatusBadge status={call.outcome ?? call.status} />
        </div>
      </div>
      {call.error && <p className="text-xs text-rose-600">{call.error}</p>}
      {call.summary && <p className="text-sm text-slate-700">{call.summary}</p>}
      {fields.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          {fields.map((k) => (
            <div key={k} className="contents">
              <dt className="capitalize text-muted-foreground">{label(k)}</dt>
              <dd>{String(data[k])}</dd>
            </div>
          ))}
        </dl>
      )}
      {evals.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {evals.map(([k, v]) => (
            <span key={k} className="rounded bg-slate-100 px-2 py-0.5 text-xs">{label(k)}: {v?.result ?? "—"}</span>
          ))}
        </div>
      )}
      {call.status === "done" && (
        <audio controls preload="none" className="w-full" src={`/api/recordings/${call.id}`} />
      )}
      {call.transcript && call.transcript.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-primary">Transcript ({call.transcript.length} turns)</summary>
          <div className="mt-2 max-h-80 space-y-2 overflow-y-auto">
            {call.transcript.filter((t) => t.message).map((t, i) => (
              <p key={i} className={t.role === "agent" ? "text-slate-600" : "font-medium"}>
                <span className="mr-1 text-xs uppercase text-muted-foreground">{t.role === "agent" ? "Anika" : "Buyer"}:</span>
                {t.message}
              </p>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
