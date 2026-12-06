import { LegalPage } from "@/components/legal-page";
import { BRAND, SUPPORT_EMAIL } from "@/lib/brand";

export const metadata = { title: "Privacy policy" };

// Template written with India's Digital Personal Data Protection Act, 2023 (DPDP Act) in mind.
// Have it reviewed by a lawyer before launch.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="6 December 2026">
      <p>
        {BRAND} (&ldquo;we&rdquo;) provides an AI calling service to real-estate builders and channel partners
        (&ldquo;clients&rdquo;). This policy explains what personal data we process, why, and your rights under the
        Digital Personal Data Protection Act, 2023 (&ldquo;DPDP Act&rdquo;).
      </p>
      <h2>1. Our role</h2>
      <p>
        For home buyers who enquire about a property, the builder or channel partner is the <strong>Data Fiduciary</strong>.
        We act as their <strong>Data Processor</strong> and process your data only on their instructions. For our own
        website visitors and client users, we are the Data Fiduciary.
      </p>
      <h2>2. What we collect</h2>
      <ul>
        <li>Enquiry details: name, mobile number, email, the project you asked about and where the enquiry came from.</li>
        <li>Call data: audio recordings and transcripts of calls with our AI assistant, call times and duration.</li>
        <li>Information you share on the call: for example budget, preferred configuration, purchase timeline, home-loan need and preferred visit time.</li>
        <li>WhatsApp message delivery records (confirmations and reminders we send you).</li>
        <li>For client users: account details (name, email) and usage logs.</li>
      </ul>
      <h2>3. Consent and AI calling</h2>
      <p>
        We call you only if you gave consent to be contacted by phone, including by an AI assistant, when you made your
        enquiry. Calls are made by an <strong>AI voice assistant</strong>, which will tell you it is an AI if you ask.
        <strong> Calls are recorded</strong> for quality, to record your preferences accurately and to resolve disputes.
        Calls are placed only between 9 am and 9 pm IST, and we attempt a number at most three times per enquiry.
      </p>
      <h2>4. Why we use your data</h2>
      <ul>
        <li>To answer your enquiry, understand your requirements and schedule a site visit.</li>
        <li>To send you visit confirmations, reminders and project information on WhatsApp.</li>
        <li>To share your requirements with the builder&apos;s sales team so they can help you.</li>
        <li>To keep the service secure, prevent misuse and meet legal obligations.</li>
      </ul>
      <p>We do not sell your personal data and do not use call recordings to train AI models for other clients.</p>
      <h2>5. Who we share it with</h2>
      <p>
        The builder or channel partner you enquired with, and service providers that help us run the service: ElevenLabs
        (voice AI), our telecom provider, Meta (WhatsApp Business), Supabase (database and storage) and Vercel (hosting).
        Some providers may process data outside India, with safeguards in our agreements and as permitted under the DPDP Act.
      </p>
      <h2>6. How long we keep it</h2>
      <p>
        Lead and call data are kept for as long as the client&apos;s contract requires and then deleted, normally within
        12 months of your last interaction. Numbers on a do-not-call list are kept so that we can keep honouring your request.
      </p>
      <h2>7. Your rights</h2>
      <ul>
        <li>Withdraw consent at any time: say &ldquo;don&apos;t call me&rdquo; on a call, or email us. Your number goes on the do-not-call list immediately.</li>
        <li>Access a summary of your data, and ask us to correct or erase it.</li>
        <li>Nominate another person to exercise your rights in case of death or incapacity.</li>
        <li>Raise a grievance with us, and if unresolved, with the Data Protection Board of India.</li>
      </ul>
      <h2>8. Security</h2>
      <p>Data is encrypted in transit, recordings are stored privately and accessed only through short-lived links, and access is limited by role.</p>
      <h2>9. Grievance officer</h2>
      <p>Email <a className="text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. We respond within 7 days.</p>
    </LegalPage>
  );
}
