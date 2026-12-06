import { LegalPage } from "@/components/legal-page";
import { BRAND, SUPPORT_EMAIL } from "@/lib/brand";

export const metadata = { title: "Terms of service" };

// Template. Have it reviewed by a lawyer before launch.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="6 December 2026">
      <p>These terms govern the use of {BRAND} by businesses (&ldquo;Client&rdquo;, &ldquo;you&rdquo;). By creating an account you agree to them.</p>
      <h2>1. The service</h2>
      <p>
        {BRAND} places automated calls to your property leads using an AI voice assistant, records and transcribes them,
        books site visits and sends WhatsApp messages on your behalf. AI output can be wrong: you remain responsible for
        verifying prices, availability and any commitment before relying on it.
      </p>
      <h2>2. Your responsibilities</h2>
      <ul>
        <li>Only upload or send leads who have given valid, recorded consent to be contacted by phone, including by an AI assistant, and to call recording.</li>
        <li>Provide accurate project information (prices, RERA number, amenities) for the assistant to use.</li>
        <li>Comply with applicable law, including the DPDP Act 2023, TRAI&apos;s commercial communication rules (TCCCPR) and RERA advertising rules.</li>
        <li>Keep your login credentials and intake API keys confidential.</li>
      </ul>
      <h2>3. Calling rules we enforce</h2>
      <p>Calls only inside your calling window and never outside 9 am–9 pm IST; at most 3 attempts per lead; numbers on the do-not-call list are never called; leads without consent are not called.</p>
      <h2>4. Data protection</h2>
      <p>For your leads&apos; personal data, you are the Data Fiduciary and we are your Data Processor. We process it only to provide the service, as described in our Privacy Policy.</p>
      <h2>5. Fees</h2>
      <p>Fees are as per your plan or order form, exclusive of GST, payable in advance. Per-visit fees apply to site visits booked by the assistant. Call minutes above your plan&apos;s limit may be billed separately.</p>
      <h2>6. Suspension</h2>
      <p>We may suspend the service for non-payment, suspected misuse (for example calling without consent), or a legal request.</p>
      <h2>7. Liability</h2>
      <p>The service is provided &ldquo;as is&rdquo;. To the extent permitted by law, our total liability is limited to the fees you paid in the 3 months before the claim.</p>
      <h2>8. Termination</h2>
      <p>Either party may terminate with 30 days&apos; written notice. On termination we delete your data within 30 days, after giving you the chance to export it.</p>
      <h2>9. Governing law</h2>
      <p>These terms are governed by the laws of India. Courts at Pune, Maharashtra have exclusive jurisdiction.</p>
      <h2>10. Contact</h2>
      <p><a className="text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
    </LegalPage>
  );
}
