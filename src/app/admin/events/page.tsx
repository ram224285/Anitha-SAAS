import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { retryWebhookEvent } from "../actions";

export const metadata = { title: "Webhook events" };

export default async function EventsPage({ searchParams }: PageProps<"/admin/events">) {
  const { all } = await searchParams;
  const db = createAdminClient();
  let q = db.from("webhook_events").select("id, source, event_type, conversation_id, received_at, processed, error").order("received_at", { ascending: false }).limit(100);
  if (!all) q = q.eq("processed", false);
  const { data } = await q;

  return (
    <>
      <PageHeader title={all ? "All webhook events" : "Failed webhook events"} description="Raw payloads are stored before processing, so any event can be re-processed.">
        <a href={all ? "/admin/events" : "/admin/events?all=1"} className="text-sm text-primary hover:underline">{all ? "Show failed only" : "Show all"}</a>
      </PageHeader>
      <div className="divide-y rounded-xl border bg-white">
        {!data?.length && <p className="p-8 text-center text-muted-foreground">Nothing here. 🎉</p>}
        {data?.map((e) => (
          <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div className="min-w-0">
              <div className="font-medium">{e.event_type} <span className="text-xs text-muted-foreground">· {e.conversation_id}</span></div>
              <div className="text-xs text-muted-foreground">{formatDateTime(e.received_at)} · {e.processed ? "processed" : "not processed"}</div>
              {e.error && <div className="mt-1 text-xs text-rose-600">{e.error}</div>}
            </div>
            <form action={retryWebhookEvent.bind(null, e.id)}><Button size="sm" variant="outline" type="submit">Retry</Button></form>
          </div>
        ))}
      </div>
    </>
  );
}
