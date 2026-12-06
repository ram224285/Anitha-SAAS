// Central place to read environment variables.
// Server-only secrets are read lazily so a missing optional key never breaks the build.
import "server-only";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. Add it to .env.local (see .env.example).`);
  return v;
}

export const env = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY"),
  elevenlabsApiKey: () => required("ELEVENLABS_API_KEY"),
  elevenlabsWebhookSecret: () => required("ELEVENLABS_WEBHOOK_SECRET"),
  defaultAgentId: () => process.env.ELEVENLABS_DEFAULT_AGENT_ID ?? "",
  defaultPhoneNumberId: () => process.env.ELEVENLABS_PHONE_NUMBER_ID ?? "",
  defaultTelephonyProvider: () =>
    (process.env.ELEVENLABS_TELEPHONY_PROVIDER ?? "sip_trunk") as "sip_trunk" | "exotel" | "twilio",
  cronSecret: () => required("CRON_SECRET"),
  whatsappToken: () => process.env.WHATSAPP_TOKEN ?? "",
  whatsappPhoneNumberId: () => process.env.WHATSAPP_PHONE_NUMBER_ID ?? "",
  whatsappApiVersion: () => process.env.WHATSAPP_API_VERSION ?? "v23.0",
  whatsappTemplateLang: () => process.env.WHATSAPP_TEMPLATE_LANG ?? "en",
  appUrl: () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  demoOrgId: () => process.env.DEMO_ORG_ID ?? "",
  demoProjectId: () => process.env.DEMO_PROJECT_ID ?? "",
};
