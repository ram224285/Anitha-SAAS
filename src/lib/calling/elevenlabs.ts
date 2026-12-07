// Thin wrapper around the official ElevenLabs SDK for the calls we make.
// Endpoints (checked against @elevenlabs/elevenlabs-js v2.81 / docs):
//   POST /v1/convai/sip-trunk/outbound-call  -> conversationalAi.sipTrunk.outboundCall
//   POST /v1/convai/exotel/outbound-call     -> conversationalAi.exotel.outboundCall
//   POST /v1/convai/twilio/outbound-call     -> conversationalAi.twilio.outboundCall
//   GET  /v1/convai/conversations/{id}/audio -> conversationalAi.conversations.audio.get
//   GET  /v1/convai/conversation/token       -> conversationalAi.conversations.getWebrtcToken
import "server-only";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { env } from "@/lib/env";

let client: ElevenLabsClient | null = null;
export function elevenlabs(): ElevenLabsClient {
  if (!client) client = new ElevenLabsClient({ apiKey: env.elevenlabsApiKey() });
  return client;
}

export type OutboundCallInput = {
  provider: "sip_trunk" | "exotel" | "twilio";
  agentId: string;
  agentPhoneNumberId: string;
  toNumber: string;
  dynamicVariables: Record<string, string>;
};

export type OutboundCallResult = { ok: boolean; conversationId: string | null; message: string };

export async function startOutboundCall(input: OutboundCallInput): Promise<OutboundCallResult> {
  const body = {
    agentId: input.agentId,
    agentPhoneNumberId: input.agentPhoneNumberId,
    toNumber: input.toNumber,
    conversationInitiationClientData: { dynamicVariables: input.dynamicVariables },
  };
  const ai = elevenlabs().conversationalAi;
  const res =
    input.provider === "exotel"
      ? await ai.exotel.outboundCall(body)
      : input.provider === "twilio"
        ? await ai.twilio.outboundCall(body)
        : await ai.sipTrunk.outboundCall(body);
  return { ok: res.success, conversationId: res.conversationId ?? null, message: res.message };
}

/** Downloads a conversation's audio (mp3) as bytes. */
export async function fetchConversationAudio(conversationId: string): Promise<Uint8Array> {
  const stream = await elevenlabs().conversationalAi.conversations.audio.get(conversationId);
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

/** Short-lived WebRTC token so a browser can talk to an agent without exposing the API key. */
export async function getConversationToken(agentId: string): Promise<string> {
  const res = await elevenlabs().conversationalAi.conversations.getWebrtcToken({ agentId });
  return res.token;
}

/** Signed WebSocket URL (valid ~15 min). WebSocket runs over normal HTTPS, so it works on
 *  networks that block the UDP ports WebRTC needs. */
export async function getConversationSignedUrl(agentId: string): Promise<string> {
  const res = await elevenlabs().conversationalAi.conversations.getSignedUrl({ agentId });
  return res.signedUrl;
}
