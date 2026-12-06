# WhatsApp templates to submit to Meta

Meta Business Manager → WhatsApp Manager → **Message templates** → Create template.
Use **exactly** these names, the language **English (`en`)**, and the bodies below (variables `{{1}}`, `{{2}}`…
in this order). Add the sample values shown when Meta asks for examples. Approval usually takes minutes to a day.

The app sends them from `src/lib/whatsapp/templates.ts`. If you change a template here, change it there too.

---

## 1. `visit_confirmation` — category **Utility**
Sent to the buyer as soon as Anika books a visit.

```
Hi {{1}}, your site visit to {{2}} is confirmed for {{3}}.

Location: {{4}}

{{5}} from our team will meet you there. Reply to this message if you need to reschedule.
```
Samples: `Rahul` · `Skyline Residences` · `Sat, 13 Dec, 11:00 AM` · `https://maps.app.goo.gl/abc123` · `Priya`

## 2. `rm_visit_alert` — category **Utility**
Sent to the project's RM (Projects → RM phone).

```
New site visit booked for {{1}}.

Buyer: {{2}}
Phone: {{3}}
Budget: {{4}}
Configuration: {{5}}
Visit: {{6}}

Please call the buyer before the visit.
```
Samples: `Skyline Residences` · `Rahul Sharma` · `+91 98765 43210` · `80 L to 1 Cr` · `2 BHK` · `Sat, 13 Dec, 11:00 AM`

## 3. `visit_reminder` — category **Utility**
Sent the day before and again 2 hours before the visit ({{3}} is "tomorrow" or "today").

```
Hi {{1}}, a reminder of your site visit to {{2}} {{3}} at {{4}}.

Location: {{5}}

{{6}} from our team will meet you. Reply to this message if you need to reschedule.
```
Samples: `Rahul` · `Skyline Residences` · `tomorrow` · `11:00 AM` · `https://maps.app.goo.gl/abc123` · `Priya`

## 4. `project_brochure` — category **Marketing**
Sent when the call outcome is `send_details_only`. Needs the project's Brochure link set.

```
Hi {{1}}, thank you for your interest in {{2}}.

Here are the project details and brochure: {{3}}

To book a site visit, reply here or call {{4}} on {{5}}.
```
Samples: `Rahul` · `Skyline Residences` · `https://example.com/brochure.pdf` · `Priya` · `+91 98765 00000`

## 5. `daily_summary` — category **Utility**
Sent at 8 pm IST to each org's owner WhatsApp (Settings → General).

```
Daily summary for {{1}} ({{2}}):

New leads: {{3}}
Calls made: {{4}}
Site visits booked: {{5}}

Open your dashboard for details.
```
Samples: `Skyline Builders` · `6 Dec 2026` · `42` · `38` · `6`

---

**Test number note:** with Meta's free test number you can only message up to 5 phone numbers you add as
recipients in the API Setup page. Every send (and failure reason) is logged in the `whatsapp_messages` table.
