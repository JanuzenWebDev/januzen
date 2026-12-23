import React, { useEffect } from "react";
import { gsap } from "gsap";
import { ShieldCheck, Cpu, Library, Users, Award, Anchor, Milestone } from "lucide-react";

export default function AboutView() {
  const values = [
    {
      title: "Consistent Quality",
      desc: "All stationery paper goods meet certified environmental FSC standards, and every household item passes thorough quality checks.",
      icon: ShieldCheck,
      iconBg: "bg-accent-soft text-accent",
    },
    {
      title: "Trusted Operations",
      desc: "Built on transparent pricing and reliable service. Januzen LLP unites workspace and home essentials under one dependable storefront.",
      icon: Award,
      iconBg: "bg-primary-soft text-primary",
    },
    {
      title: "Smart Logistics",
      desc: "Barcode-tracked inventory and live dispatch coordination let us fulfill local orders quickly and accurately.",
      icon: Cpu,
      iconBg: "bg-primary-soft text-primary",
    },
    {
      title: "Responsible Sourcing",
      desc: "We prioritize responsibly sourced paper stock for JA Stationery and eco-conscious packaging across all shipments.",
      icon: Library,
      iconBg: "bg-success-soft text-success",
    },
  ];

  const timeline = [
    {
      year: "2024",
      title: "Launch of JA Stationery",
      desc: "Established on September 10, 2024 to bring quality diaries, writing instruments, copy paper, and archival desk supplies to offices and students.",
    },
    {
      year: "2025",
      title: "Launch of Levra Essentials",
      desc: "Introduced on March 2, 2025 to provide reliable household cleaners, cookware, and everyday home essentials delivered to your doorstep.",
    },
  ];

  useEffect(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      ".gsap-about-header",
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }
    );
    tl.fromTo(
      ".gsap-about-card",
      { opacity: 0, y: 24 },
      { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: "power2.out" },
      "-=0.3"
    );
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-16 px-4 py-10 pb-20 sm:px-6 sm:py-14 lg:px-8">
      {/* Header */}
      <section className="gsap-about-header mx-auto max-w-2xl space-y-4 text-center">
        <span className="block text-xs font-semibold uppercase tracking-widest text-primary">
          About Januzen LLP
        </span>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl">
          Built for everyday work and home
        </h1>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Quality office stationery and practical household essentials, brought together with
          transparent pricing and fast local delivery.
        </p>
      </section>

      {/* Story + Mission/Vision */}
      <section className="gsap-about-card grid grid-cols-1 items-center gap-10 rounded-2xl border border-line bg-surface p-6 sm:p-10 lg:grid-cols-2 lg:gap-12">
        <div className="space-y-5">
          <span className="inline-block text-xs font-semibold uppercase tracking-widest text-accent">
            Januzen LLP
          </span>
          <h2 className="font-display text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
            Two focused divisions under one trusted name
          </h2>
          <div className="space-y-4 text-sm leading-relaxed text-muted">
            <p>
              <strong className="font-semibold text-ink">Januzen LLP</strong>, founded by{" "}
              <strong className="font-semibold text-ink">Vinuthan Reddy Kongara</strong>, brings
              together everyday product categories people and businesses rely on most.{" "}
              <strong className="font-semibold text-ink">JA Stationery</strong> (launched
              September 10, 2024) equips offices, schools, and creators with paper goods, diaries,
              and writing tools. <strong className="font-semibold text-ink">Levra Essentials</strong>{" "}
              (launched March 2, 2025) delivers practical cleaning supplies, cookware, and daily
              home utilities.
            </p>
            <p>
              Both divisions operate from our central Hyderabad facility, giving customers a
              single cart, straightforward GST billing, real-time stock visibility, and reliable
              doorstep delivery.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border border-line bg-canvas p-6">
            <h3 className="flex items-center gap-2.5 font-display text-lg font-semibold text-ink">
              <Anchor className="h-5 w-5 text-accent" />
              Our Mission
            </h3>
            <p className="text-sm leading-relaxed text-muted">
              To make dependable office stationery and everyday household essentials easy to
              discover, fairly priced, and promptly delivered from verified inventory.
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-line bg-canvas p-6">
            <h3 className="flex items-center gap-2.5 font-display text-lg font-semibold text-ink">
              <Users className="h-5 w-5 text-primary" />
              Our Vision
            </h3>
            <p className="text-sm leading-relaxed text-muted">
              To build regional fulfillment hubs across India that simplify same-day delivery of
              everyday goods for both households and growing businesses.
            </p>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="space-y-8">
        <div className="mx-auto max-w-lg space-y-2 text-center">
          <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            Our Core Principles
          </h2>
          <p className="text-sm text-muted">
            Four standards that guide how we source, pack, and deliver every order.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((v, i) => {
            const Icon = v.icon;
            return (
              <div
                key={i}
                className="gsap-about-card rounded-xl border border-line bg-surface p-6 transition-shadow hover:shadow-md"
              >
                <div
                  className={`mb-4 flex h-11 w-11 items-center justify-center rounded-lg ${v.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-ink">{v.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted">{v.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Milestones */}
      <section className="space-y-8">
        <div className="mx-auto max-w-lg space-y-2 text-center">
          <h2 className="flex items-center justify-center gap-2.5 font-display text-2xl font-bold text-ink sm:text-3xl">
            <Milestone className="h-6 w-6 text-primary" />
            Our Journey
          </h2>
          <p className="text-sm text-muted">Key milestones in building the Januzen LLP platform.</p>
        </div>

        <div className="relative mx-auto max-w-3xl rounded-2xl border border-line bg-surface p-6 sm:p-10">
          <div className="absolute bottom-10 left-10 top-10 hidden w-px bg-line sm:left-1/2 sm:block" />

          <div className="relative z-10 space-y-10">
            {timeline.map((evt, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <div
                  key={idx}
                  className={`gsap-about-card relative flex flex-col items-stretch sm:flex-row sm:justify-between ${
                    isEven ? "" : "sm:flex-row-reverse"
                  }`}
                >
                  <div
                    className={`w-full space-y-1 pl-8 sm:w-[45%] sm:pl-0 ${
                      isEven ? "sm:text-right" : "sm:text-left"
                    }`}
                  >
                    <span
                      className={`block font-display text-lg font-bold tabular-nums ${
                        isEven ? "text-primary" : "text-accent"
                      }`}
                    >
                      {evt.year}
                    </span>
                    <h4 className="font-display text-base font-semibold text-ink">{evt.title}</h4>
                    <p className="text-xs leading-relaxed text-muted">{evt.desc}</p>
                  </div>

                  <div className="absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-4 border-surface bg-primary ring-1 ring-line sm:left-1/2 sm:-translate-x-1/2" />
                  <div className="hidden sm:block sm:w-[45%]" />
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
