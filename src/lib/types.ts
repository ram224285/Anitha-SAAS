// Shared row types (hand-written to match supabase/migrations).

export type Role = "owner" | "manager" | "viewer" | "super_admin";

export type LeadStatus =
  | "new" | "queued" | "calling" | "connected" | "visit_booked"
  | "callback" | "not_interested" | "do_not_call" | "failed";

export const LEAD_STATUSES: LeadStatus[] = [
  "new", "queued", "calling", "connected", "visit_booked",
  "callback", "not_interested", "do_not_call", "failed",
];

export type VisitStatus = "booked" | "confirmed" | "done" | "no_show" | "cancelled";
export const VISIT_STATUSES: VisitStatus[] = ["booked", "confirmed", "done", "no_show", "cancelled"];

export type CallOutcome =
  | "visit_booked" | "callback_requested" | "send_details_only" | "not_interested"
  | "do_not_call" | "wrong_number" | "no_conversation";

export type Organization = {
  id: string;
  name: string;
  plan: "pilot" | "growth" | "scale";
  status: "active" | "suspended";
  monthly_minutes_limit: number;
  owner_whatsapp: string | null;
  created_at: string;
};

export type Profile = {
  id: string;
  org_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: Role;
  created_at: string;
};

export type Project = {
  id: string;
  org_id: string;
  name: string;
  city: string | null;
  locality: string | null;
  elevenlabs_agent_id: string | null;
  elevenlabs_phone_number_id: string | null;
  telephony_provider: "sip_trunk" | "exotel" | "twilio";
  rm_name: string | null;
  rm_phone: string | null;
  maps_url: string | null;
  brochure_url: string | null;
  calling_start: string;
  calling_end: string;
  visit_slots: string[];
  active: boolean;
  created_at: string;
};

export type Lead = {
  id: string;
  org_id: string;
  project_id: string | null;
  name: string | null;
  phone: string;
  email: string | null;
  source: string | null;
  consent: boolean;
  status: LeadStatus;
  attempts: number;
  next_attempt_at: string | null;
  last_called_at: string | null;
  first_called_at: string | null;
  lead_score: number | null;
  notes: string | null;
  created_at: string;
};

export type Call = {
  id: string;
  org_id: string;
  lead_id: string | null;
  project_id: string | null;
  elevenlabs_conversation_id: string | null;
  status: "initiated" | "done" | "failed";
  started_at: string | null;
  duration_secs: number | null;
  outcome: string | null;
  summary: string | null;
  transcript: { role: string; message: string | null; time_in_call_secs?: number }[] | null;
  data: Record<string, unknown> | null;
  evaluation: Record<string, unknown> | null;
  recording_path: string | null;
  error: string | null;
  processed_at: string | null;
  created_at: string;
};

export type SiteVisit = {
  id: string;
  org_id: string;
  lead_id: string;
  project_id: string | null;
  call_id: string | null;
  scheduled_at: string | null;
  raw_text: string | null;
  status: VisitStatus;
  created_at: string;
};
