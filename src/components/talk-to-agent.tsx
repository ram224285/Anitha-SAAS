"use client";
// Browser voice conversation with an ElevenLabs agent. The API key stays on the server:
// we ask /api/agent-token for a short-lived signed URL. WebSocket (not WebRTC) because it runs
// over plain HTTPS and works behind firewalls/routers that block WebRTC's UDP ports.
import { useState } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { Mic, PhoneOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = { agentId?: string; dynamicVariables?: Record<string, string>; size?: "default" | "lg"; label?: string };

export function TalkToAgent(props: Props) {
  return (
    <ConversationProvider>
      <Inner {...props} />
    </ConversationProvider>
  );
}

function Inner({ agentId, dynamicVariables, size = "default", label = "Talk to agent in browser" }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const conv = useConversation();

  async function start() {
    setError(null);
    setBusy(true);
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const res = await fetch("/api/agent-token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ agentId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not start");
      conv.startSession({
        signedUrl: json.signedUrl,
        connectionType: "websocket",
        dynamicVariables,
        onError: (m: unknown) => setError(typeof m === "string" ? m : "Connection error"),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Microphone permission is needed");
    } finally {
      setBusy(false);
    }
  }

  const live = conv.status === "connected";
  const connecting = conv.status === "connecting" || busy;
  return (
    <div className="space-y-2">
      {live ? (
        <div className="flex items-center gap-3">
          <span className={cn("relative flex size-3", conv.isSpeaking && "animate-pulse")}>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-3 rounded-full bg-emerald-500" />
          </span>
          <span className="text-sm">{conv.isSpeaking ? "Agent is speaking…" : "Listening…"}</span>
          <Button variant="destructive" size={size} onClick={() => conv.endSession()}>
            <PhoneOff /> End
          </Button>
        </div>
      ) : (
        <Button size={size} onClick={start} disabled={connecting}>
          {connecting ? <Loader2 className="animate-spin" /> : <Mic />} {connecting ? "Connecting…" : label}
        </Button>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
