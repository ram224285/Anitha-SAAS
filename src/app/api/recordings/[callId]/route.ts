// GET /api/recordings/{callId} - redirects to a 5-minute signed URL for the call audio.
// Access check uses the user's own Supabase client, so RLS decides who can hear what.
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureRecording } from "@/lib/webhooks/elevenlabs";
import type { Call } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/recordings/[callId]">) {
  const { callId } = await ctx.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: call } = await supabase.from("calls").select("*").eq("id", callId).maybeSingle<Call>();
  if (!call) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let path = call.recording_path;
  if (!path) {
    try {
      path = await ensureRecording(call);
    } catch (e) {
      console.error("recording fetch failed", e);
    }
  }
  if (!path) return NextResponse.json({ error: "Recording not available yet" }, { status: 404 });

  const { data, error } = await createAdminClient().storage.from("recordings").createSignedUrl(path, 300);
  if (error || !data) return NextResponse.json({ error: "Could not sign URL" }, { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
