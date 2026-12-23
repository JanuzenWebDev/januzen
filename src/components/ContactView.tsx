import React from "react";
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  ShieldAlert,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Map,
  Briefcase,
} from "lucide-react";
import { FAQSkeleton } from "./SkeletonLoader";

export default function ContactView() {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [shop, setShop] = React.useState("general");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [success, setSuccess] = React.useState("");
  const [error, setError] = React.useState("");
  const [faqsLoading, setFaqsLoading] = React.useState(true);

  React.useEffect(() => {
    const timer = setTimeout(() => setFaqsLoading(false), 400);
    return () => clearTimeout(timer);
  }, []);

  const [faqOpen, setFaqOpen] = React.useState<Record<number, boolean>>({
    0: true,
  });

  const faqs = [
    {
      q: "What are your shipping fees and delivery timelines?",
      a: "Orders of ₹1,000 or more qualify for free delivery across Hyderabad and surrounding areas. Orders below ₹1,000 carry a flat ₹150 delivery fee. Most orders dispatch from our local hub within 4 hours for same-day or next-day delivery.",
    },
    {
      q: "Do you offer bulk or corporate wholesale accounts?",
      a: "Yes. Offices, schools, retailers, and institutions can request bulk pricing accounts with volume discounts, GST tax invoices, and dedicated support. Reach us using the form below or email sales@januzen.in.",
    },
    {
      q: "What products are available under JA Stationery and Levra Essentials?",
      a: "JA Stationery offers copy paper, executive notebooks, journals, pens, binders, and creative art supplies. Levra Essentials features everyday household cleaners, cookware, kitchen utilities, and daily living products.",
    },
    {
      q: "What is your return and exchange policy?",
      a: "For eligible stationery and household essentials, we provide a 14-day hassle-free return window from the invoice date for items in original, unused packaging.",
    },
  ];

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccess("");
    setError("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, shop, message }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(data.message || "Your message has been sent. We'll respond shortly.");
        setName("");
        setEmail("");
        setSubject("");
        setShop("general");
        setMessage("");
      } else {
        setError(data.error || "Unable to send your message. Please try again.");
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleFaq = (idx: number) => {
    setFaqOpen((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const inputClass =
    "w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

  return (
    <div className="mx-auto max-w-7xl space-y-16 px-4 py-10 pb-20 sm:px-6 sm:py-14 lg:px-8">
      {/* Header */}
      <section className="mx-auto max-w-xl space-y-3 text-center">
        <span className="block text-xs font-semibold uppercase tracking-widest text-primary">
          Customer Support
        </span>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl">
          Contact Us
        </h1>
        <p className="text-sm leading-relaxed text-muted sm:text-base">
          Questions about an order, product availability, or bulk corporate pricing? Our team is
          ready to help.
        </p>
      </section>

      {/* HQ & Division Contact Cards */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-line bg-surface p-6 sm:p-8 md:flex-row md:items-center">
          <div className="max-w-xl space-y-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-accent">
              Registered Office
            </span>
            <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              Januzen LLP Headquarters
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Central operations for JA Stationery and Levra Essentials. Founded and directed by{" "}
              <strong className="font-semibold text-ink">Vinuthan Reddy Kongara</strong>.
            </p>
          </div>

          <div className="shrink-0 space-y-3 rounded-xl border border-line bg-canvas p-5 text-xs md:w-96">
            <div className="flex items-start gap-2.5">
              <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-ink">Corporate Address</p>
                <p className="mt-0.5 leading-relaxed text-muted">
                  P.No- P-12, Mahadevpuram, Gajularamaram, Hyderabad, Telangana 500055
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 border-t border-line pt-2.5">
              <Phone className="h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-ink">Helpline</p>
                <a href="tel:+919666588553" className="text-muted tabular-nums hover:text-primary">
                  +91 96665 88553
                </a>
              </div>
            </div>
            <div className="flex items-center gap-2.5 border-t border-line pt-2.5">
              <Mail className="h-4 w-4 shrink-0 text-accent" />
              <div>
                <p className="font-semibold text-ink">Bulk B2B Sales</p>
                <a href="mailto:sales@januzen.in" className="font-semibold text-primary hover:underline">
                  sales@januzen.in
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* JA Stationery */}
          <div className="space-y-5 rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Office & Writing Division
                </span>
                <h3 className="mt-1 font-display text-xl font-bold text-ink">
                  JA Stationery Showroom
                </h3>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-muted">
              Serving corporate copy paper orders, executive notebooks, binders, filing systems,
              and art supplies. Established September 10, 2024.
            </p>

            <div className="space-y-3 text-xs text-muted">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  Phase-2, Pno 46 street no 5, Samskruthi Avenues Rd., Dwaraka Nagar,
                  Gajularamaram, Hyderabad, Telangana 500117
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-primary" />
                <span className="tabular-nums">+91 96665 88553 (Order Desk)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <a href="mailto:team@januzen.in" className="font-semibold text-primary hover:underline">
                  team@januzen.in
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                <span>10:00 AM – 08:00 PM (Mon–Sat)</span>
              </div>
            </div>
          </div>

          {/* Levra Essentials */}
          <div className="space-y-5 rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Home & Daily Living Division
                </span>
                <h3 className="mt-1 font-display text-xl font-bold text-ink">
                  Levra Essentials Hub
                </h3>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-muted">
              Eco-friendly cleaning supplies, cookware, kitchen utilities, and everyday household
              products. Established March 2, 2025.
            </p>

            <div className="space-y-3 text-xs text-muted">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>P.No- P-12, Mahadevpuram, Gajularamaram, Hyderabad, Telangana 500055</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-primary" />
                <span className="tabular-nums">+91 96665 88553 (Order Desk)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <a href="mailto:team@januzen.in" className="font-semibold text-primary hover:underline">
                  team@januzen.in
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                <span>Express dispatch: 09:00 AM – 09:00 PM</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Form & Location Card */}
      <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="space-y-5 rounded-2xl border border-line bg-surface p-6 sm:p-8 lg:col-span-7">
          <div className="border-b border-line pb-4">
            <h2 className="font-display text-xl font-bold text-ink">Send a Message</h2>
            <p className="mt-1 text-xs text-muted">
              We reply to most inquiries within one business day.
            </p>
          </div>

          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-xs font-medium text-success">
              <CheckCircle className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-sale/30 bg-sale-soft px-4 py-3 text-xs font-medium text-sale">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleContactSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">Your Name</label>
              <input
                type="text"
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">Email Address</label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">Subject</label>
              <input
                type="text"
                required
                placeholder="How can we help?"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">Department</label>
              <select
                value={shop}
                onChange={(e) => setShop(e.target.value)}
                className={`${inputClass} cursor-pointer font-medium`}
              >
                <option value="general">General / Corporate HQ</option>
                <option value="stationery">JA Stationery</option>
                <option value="levra">Levra Essentials</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-ink">Message</label>
              <textarea
                required
                rows={5}
                placeholder="Include order ID, product details, or bulk quantities..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="pt-2 text-right sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {submitting ? "Sending..." : "Send Message"}
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>

        {/* Service Area Visual Card */}
        <div className="relative flex h-96 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface lg:col-span-5">
          <div className="absolute inset-0 bg-canvas">
            <div className="absolute left-0 right-0 top-1/4 h-3 -rotate-6 bg-surface" />
            <div className="absolute left-0 right-0 top-2/3 h-4 rotate-2 bg-surface" />
            <div className="absolute bottom-0 left-1/3 top-0 w-3 rotate-12 bg-surface" />
            <div className="absolute bottom-0 left-2/3 top-0 w-5 -rotate-12 bg-surface" />
            <div className="absolute right-4 top-12 flex h-24 w-28 items-center justify-center rounded-full border border-success/20 bg-success-soft text-[11px] font-medium text-success">
              Local Hub
            </div>
            <div className="absolute bottom-14 left-6 flex h-16 w-36 items-center justify-center rounded-lg border border-primary/20 bg-primary-soft text-[11px] font-medium text-primary">
              Gajularamaram
            </div>
            <div className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
              <div className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg shadow-md">
                Januzen LLP Hub
              </div>
              <div className="mt-1 h-3 w-3 rounded-full border-2 border-surface bg-accent" />
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-b border-line bg-surface/95 p-4 backdrop-blur-xs">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Service Location
              </span>
              <p className="font-display text-sm font-bold text-ink">Hyderabad Dispatch Hub</p>
            </div>
            <Map className="h-5 w-5 text-primary" />
          </div>

          <div className="relative z-10 border-t border-line bg-surface/95 px-4 py-3 text-xs text-muted backdrop-blur-xs">
            Fast same-day &amp; next-day local delivery across Hyderabad &amp; Telangana.
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="space-y-8">
        <div className="mx-auto max-w-lg space-y-2 text-center">
          <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <p className="text-sm text-muted">
            Answers regarding delivery, bulk pricing, returns, and product divisions.
          </p>
        </div>

        <div className="mx-auto max-w-3xl divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {faqsLoading ? (
            <div className="space-y-4 p-6">
              {[...Array(4)].map((_, i) => (
                <FAQSkeleton key={i} />
              ))}
            </div>
          ) : (
            faqs.map((faq, idx) => {
              const isOpen = !!faqOpen[idx];
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-canvas"
                  >
                    <span className="font-display text-sm font-semibold text-ink sm:text-base">
                      {faq.q}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-line bg-canvas px-5 py-4 text-sm leading-relaxed text-muted">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
