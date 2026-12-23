import React, { useRef } from "react";
import { Mail, MapPin, Phone, ArrowUpRight, ShieldCheck, Truck, FileText } from "lucide-react";
import { JanuzenLogo } from "./Logos";
import { useSeasonal } from "../config/seasonal";
import { FestiveStringLights } from "./seasonal/ChristmasDecorations";
import { useScrollReveals } from "../lib/animations";

interface FooterProps {
  onNavigate: (view: string, params?: Record<string, any>) => void;
}

export default function Footer({ onNavigate }: FooterProps) {
  const year = new Date().getFullYear();
  const footerRef = useRef<HTMLElement | null>(null);
  const { config: seasonal } = useSeasonal();
  const showLights = seasonal.christmasMode && seasonal.festiveDecorationsEnabled;

  useScrollReveals(footerRef, [showLights]);

  return (
    <footer ref={footerRef} className="relative mt-16 border-t border-line bg-surface text-ink">
      {showLights && (
        <div className="bg-canvas/70 pt-1 text-ink">
          <FestiveStringLights compact={true} />
        </div>
      )}
      {/* Subtle trust bar */}
      <div className="border-b border-line bg-canvas/70">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-5 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <Truck className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-ink">Free Shipping Above ₹1,000</p>
              <p className="text-xs text-muted">Fast dispatch from Hyderabad hub</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-ink">Secure Checkout</p>
              <p className="text-xs text-muted">UPI, cards, netbanking &amp; COD</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <FileText className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-ink">Verified GST Invoices</p>
              <p className="text-xs text-muted">Instant digital receipts on every order</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main columns */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div data-gsap="footer-reveal" className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand summary */}
          <div className="space-y-4 lg:col-span-4">
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="flex cursor-pointer items-center gap-3 text-left"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-canvas p-1">
                <JanuzenLogo size={32} />
              </div>
              <div>
                <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight text-ink leading-tight">
                  Januzen Enterprises LLP
                </span>
              </div>
            </button>
            <p className="max-w-xs text-sm leading-relaxed text-muted">
              Curated office stationery from JA Stationery and reliable home essentials from Levra Essentials — built for everyday clarity, quality, and dependability.
            </p>
            <div className="space-y-2 pt-1 text-xs text-muted">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>Gajularamaram, Hyderabad, Telangana 500055</span>
              </p>
              <a
                href="tel:+919666588553"
                className="flex items-center gap-2 transition-colors hover:text-primary"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="tabular-nums">+91 96665 88553</span>
              </a>
              <a
                href="mailto:team@januzen.in"
                className="flex items-center gap-2 transition-colors hover:text-primary"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>team@januzen.in</span>
              </a>
            </div>
          </div>

          {/* Divisions */}
          <div className="lg:col-span-2">
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-ink">
              Divisions
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("stationery")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  JA Stationery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("levra")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Levra Essentials
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("stationery", { category: "Notebooks" })}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Notebooks &amp; Journals
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("levra")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Home &amp; Kitchen
                </button>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div className="lg:col-span-3">
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-ink">
              Company
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("about")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  About Januzen Enterprises LLP
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("contact")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Contact &amp; Bulk Orders
                </button>
              </li>
              <li>
                <a
                  href="mailto:sales@januzen.in"
                  className="inline-flex items-center gap-1 transition-colors hover:text-primary"
                >
                  Corporate Sales Desk
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </li>
            </ul>
          </div>

          {/* Customer Care */}
          <div className="lg:col-span-3">
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-ink">
              Customer Care
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("orders")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Order History
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("live-tracking")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Track Shipment
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("profile", { tab: "wishlist" })}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Saved Wishlist
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("cart")}
                  className="cursor-pointer transition-colors hover:text-primary"
                >
                  Shopping Cart
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom legal bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center">
          <p>© {year} Januzen Enterprises LLP. All rights reserved.</p>
          <p>
            JA Stationery &amp; Levra Essentials • Managed by Vinuthan Reddy Kongara
          </p>
        </div>
      </div>
    </footer>
  );
}
