import Link from "next/link";
import { PhoneCall, Zap, CalendarCheck, MessageCircle, BarChart3, ShieldCheck, Clock } from "lucide-react";
import { BRAND, SUPPORT_EMAIL } from "@/lib/brand";
import { buttonVariants } from "@/components/ui/button";
import { TalkToAgent } from "@/components/talk-to-agent";
import { DemoForm } from "@/components/landing/demo-form";

const STEPS = [
  { icon: Zap, title: "A lead comes in", body: "From your website, Facebook or Google ads, 99acres, MagicBricks or a CSV. Connect them in minutes." },
  { icon: PhoneCall, title: "Anika calls in 60 seconds", body: "Our AI pre-sales caller rings the buyer while they are still interested, asks the right questions and answers theirs." },
  { icon: CalendarCheck, title: "Site visit booked", body: "Visits land on your dashboard, the buyer gets a WhatsApp confirmation and your RM gets the buyer's details." },
];

const BENEFITS = [
  { icon: Clock, title: "No lead waits", body: "Most leads go cold within an hour. Every lead is called within a minute, inside your calling hours." },
  { icon: BarChart3, title: "Qualified, scored leads", body: "Budget, configuration, timeline and home-loan need captured on every call, with a 1–5 lead score." },
  { icon: MessageCircle, title: "WhatsApp built in", body: "Confirmations, reminders the day before and 2 hours before, and brochures when buyers ask." },
  { icon: ShieldCheck, title: "Compliance first", body: "Consent required, do-not-call list honoured, calls only 9 am–9 pm, max 3 attempts per lead." },
];

const PLANS = [
  { name: "Pilot", price: "₹15,000", unit: "for 30 days", features: ["1 project", "Up to 1,000 call minutes", "WhatsApp confirmations", "Full dashboard"], cta: "Start a pilot" },
  { name: "Growth", price: "₹20,000", unit: "/month + ₹400 per booked site visit", features: ["Multiple projects", "Up to 3,000 call minutes", "Reminders & brochures", "Team access & exports"], cta: "Book a demo", featured: true },
  { name: "Scale", price: "Let's talk", unit: "for large builders & channel partners", features: ["Unlimited projects", "Custom agent per project", "Dedicated number", "Priority support"], cta: "Contact us" },
];

const FAQ = [
  { q: "Is this legal?", a: "Yes, when done right. We only call leads who gave consent to be contacted (including by an AI assistant), honour your do-not-call list, call only between 9 am and 9 pm, and use numbers registered for automated calling with our telecom partner. The agent says it is an AI assistant if asked." },
  { q: "Which languages does it speak?", a: "The demo agent speaks English. Hindi, Hinglish and regional languages such as Marathi, Tamil, Telugu and Kannada can be set up per project." },
  { q: "Does it sound human?", a: "Try it yourself above. Anika speaks naturally, handles interruptions and answers questions about your project. She never pretends to be a person." },
  { q: "How fast can we go live?", a: "You can test in your browser on day one. Live phone calls start as soon as your calling number is verified with the telecom provider, typically 1–2 weeks." },
];

export default function Home() {
  return (
    <div className="bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">☎</span>{BRAND}
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <a href="#pricing" className="hidden hover:underline sm:inline">Pricing</a>
            <a href="#faq" className="hidden hover:underline sm:inline">FAQ</a>
            <Link href="/login" className="hover:underline">Log in</Link>
            <a href="#demo" className={buttonVariants({ size: "sm" })}>Book a demo</a>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <p className="mb-3 inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">AI pre-sales caller for Indian real estate</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Every property lead called in 60 seconds.</h1>
          <p className="mt-5 text-lg text-slate-600">
            {BRAND} calls every new enquiry within a minute, qualifies the buyer and books the site visit,
            then confirms it on WhatsApp. Your sales team only meets buyers who are ready.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#demo" className={buttonVariants({ size: "lg" })}>Book a demo</a>
            <a href="#talk" className={buttonVariants({ size: "lg", variant: "outline" })}>Talk to Anika now</a>
          </div>
        </div>
        <div id="talk" className="rounded-2xl border bg-gradient-to-br from-blue-50 to-white p-8 shadow-sm">
          <h2 className="text-xl font-semibold">Talk to Anika, live</h2>
          <p className="mt-2 text-sm text-slate-600">
            Play a home buyer who enquired about &ldquo;Skyline Residences&rdquo;, a sample project in Baner, Pune.
            Ask about prices, sizes or amenities, and try to book a visit. Uses your microphone.
          </p>
          <div className="mt-6"><TalkToAgent size="lg" label="Start talking to Anika" /></div>
        </div>
      </section>

      <section className="border-y bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">How it works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="rounded-xl border bg-white p-6">
                <div className="flex items-center gap-3"><s.icon className="size-6 text-primary" /><span className="text-sm text-slate-500">Step {i + 1}</span></div>
                <h3 className="mt-3 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold">Why builders use {BRAND}</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {BENEFITS.map((b) => (
            <div key={b.title} className="flex gap-4">
              <b.icon className="mt-1 size-6 shrink-0 text-primary" />
              <div><h3 className="font-semibold">{b.title}</h3><p className="mt-1 text-sm text-slate-600">{b.body}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="border-y bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Simple pricing</h2>
          <p className="mt-2 text-center text-slate-600">Prices exclude GST.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.name} className={`flex flex-col rounded-2xl border bg-white p-6 ${p.featured ? "border-primary shadow-lg ring-1 ring-primary" : ""}`}>
                <h3 className="font-semibold">{p.name}</h3>
                <div className="mt-3 text-3xl font-bold">{p.price}</div>
                <div className="text-sm text-slate-500">{p.unit}</div>
                <ul className="mt-6 flex-1 space-y-2 text-sm">{p.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
                <a href="#demo" className={buttonVariants({ variant: p.featured ? "default" : "outline", className: "mt-6" })}>{p.cta}</a>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold">Questions</h2>
        <div className="mt-8 divide-y rounded-xl border">
          {FAQ.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                {f.q}<span className="text-slate-400 group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm text-slate-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="demo" className="bg-slate-900 py-16 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">See it on your own leads</h2>
            <p className="mt-4 text-slate-300">Leave your number and Anika will call you to set up a demo. Yes, that call is the demo.</p>
          </div>
          <div className="rounded-2xl bg-white p-6 text-slate-900"><DemoForm /></div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500">
        <span>© {BRAND}</span>
        <div className="flex gap-4">
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <Link href="/terms" className="hover:underline">Terms</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:underline">{SUPPORT_EMAIL}</a>
        </div>
      </footer>
    </div>
  );
}
