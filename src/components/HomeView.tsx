import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Truck,
  ShieldCheck,
  FileText,
  RotateCcw,
  Star,
  CheckCircle2,
  Mail,
  Gift,
  Sparkles,
} from "lucide-react";
import { Product } from "../types";
import ProductCard from "./ProductCard";
import { useSeasonal } from "../config/seasonal";
import { useHeroEntrance, useScrollReveals } from "../lib/animations";
import { cachedFetchJson } from "../lib/apiCache";
import {
  EvergreenSprig,
  FestiveStringLights,
  HolidayStarDivider,
} from "./seasonal/ChristmasDecorations";
import ChristmasPromoSection from "./seasonal/ChristmasPromoSection";
import heroShowcase from "../assets/images/hero_commerce_showcase_1798019223621.jpg";
import xmasHeroShowcase from "../assets/images/xmas_hero_showcase_1798020249752.jpg";
import stationeryShowcase from "../assets/images/category_ja_stationery_1798019223101.jpg";
import levraShowcase from "../assets/images/category_levra_essentials_1798019223948.jpg";
import corporateBulkBanner from "../assets/images/promo_corporate_bulk_1798019223282.jpg";

interface HomeViewProps {
  onNavigate: (view: string, params?: Record<string, any>) => void;
  featuredProducts: Product[];
  onAddToBag: (product: Product) => void;
  wishlistProductIds?: string[];
  onToggleWishlist?: (productId: string, productType: "stationery" | "levra") => void;
}

const TESTIMONIALS = [
  {
    name: "Ananya Rao",
    role: "Operations Lead, Hyderabad",
    quote:
      "Every monthly office stationery order arrives packed neatly with a clear GST invoice. JA Stationery has made restocking effortless.",
  },
  {
    name: "Karthik Nair",
    role: "Verified Home Buyer",
    quote:
      "Levra Essentials products feel thoughtfully made and durable. The bamboo board and microfiber cloths became daily staples right away.",
  },
  {
    name: "Meera Kulkarni",
    role: "Studio Director",
    quote:
      "From crisp hardcover journals to fast Hyderabad delivery, Januzen LLP consistently gets the details right.",
  },
];

export default function HomeView({
  onNavigate,
  featuredProducts,
  onAddToBag,
  wishlistProductIds = [],
  onToggleWishlist,
}: HomeViewProps) {
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [newsletterMsg, setNewsletterMsg] = useState("");
  const { config: seasonal } = useSeasonal();
  const pageRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  const isChristmasMode = seasonal.christmasMode;
  const isChristmasHero = isChristmasMode && seasonal.christmasHeroEnabled;
  const showDecorations = isChristmasMode && seasonal.festiveDecorationsEnabled;

  useHeroEntrance(heroRef, [isChristmasHero]);
  useScrollReveals(pageRef, [isChristmasMode, catalogProducts.length > 0]);

  useEffect(() => {
    let active = true;
    cachedFetchJson<{ products?: Product[] }>("/api/products?limit=48", { ttlMs: 60_000 })
      .then((data) => {
        if (active && data && Array.isArray(data.products)) {
          setCatalogProducts(data.products);
        }
      })
      .catch((err) => console.error("Failed to fetch homepage catalog:", err))
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Derive Featured, Best Sellers, and New Arrivals strictly from real DB records
  const allProducts = catalogProducts.length > 0 ? catalogProducts : featuredProducts;
  const featured = (featuredProducts.length > 0 ? featuredProducts : allProducts).slice(0, 4);

  const bestSellers = React.useMemo(() => {
    const withDiscountOrPopular = [...allProducts].sort((a, b) => {
      const aFeatured = a.featured ? 1 : 0;
      const bFeatured = b.featured ? 1 : 0;
      if (bFeatured !== aFeatured) return bFeatured - aFeatured;
      return (b.stock || 0) - (a.stock || 0);
    });
    const featuredIds = new Set(featured.map((p) => p.id));
    const distinct = withDiscountOrPopular.filter((p) => !featuredIds.has(p.id));
    return (distinct.length >= 4 ? distinct : withDiscountOrPopular).slice(0, 4);
  }, [allProducts, featured]);

  const newArrivals = React.useMemo(() => {
    const sorted = [...allProducts].sort((a, b) => {
      const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return db - da;
    });
    return sorted.slice(0, 4);
  }, [allProducts]);

  const stationeryCount = allProducts.filter((p) => p.shop === "stationery").length;
  const levraCount = allProducts.filter((p) => p.shop === "levra").length;

  const handleToggle = (product: Product) => {
    if (onToggleWishlist) {
      onToggleWishlist(product.id, product.shop);
    }
  };

  const handleSelectProduct = (product: Product) => {
    onNavigate("product-detail", { productId: product.id });
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus("loading");
    setNewsletterMsg("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newsletterEmail.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setNewsletterStatus("success");
        setNewsletterMsg(data.message || "Subscribed! You'll hear about new arrivals first.");
        setNewsletterEmail("");
      } else {
        setNewsletterStatus("error");
        setNewsletterMsg(data.error || "Please enter a valid email address.");
      }
    } catch {
      setNewsletterStatus("error");
      setNewsletterMsg("Unable to subscribe right now. Please try again.");
    }
  };

  return (
    <div ref={pageRef} className="bg-canvas text-ink">
      {/* 1. Hero Section — Christmas Editorial Showcase or Standard Light-First Hero */}
      <section
        ref={heroRef}
        className={`relative overflow-hidden border-b border-line ${
          isChristmasHero
            ? "bg-gradient-to-br from-surface via-surface to-xmas-gold-soft/55 dark:from-surface dark:via-surface dark:to-[#182936]"
            : "bg-surface"
        }`}
      >
        {/* Symmetrical Christmas light garland aligned precisely with the hero content width */}
        {showDecorations && isChristmasHero && (
          <div className="relative z-10 pt-0.5 text-ink">
            <FestiveStringLights compact={true} />
          </div>
        )}

        {/* Subtle warm golden ambient glow accents & tiny floating sparkles (behind content) */}
        {isChristmasHero && showDecorations && (
          <>
            <div
              data-hero="accent"
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute -top-12 right-16 h-44 w-44 rounded-full bg-xmas-gold/15 blur-3xl"
            />
            <div
              data-hero="accent"
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute bottom-6 left-10 h-32 w-32 rounded-full bg-xmas-green/10 blur-3xl"
            />
            <svg
              data-hero="sparkle"
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="pointer-events-none hidden md:block absolute left-[44%] top-14 h-3 w-3 text-xmas-gold/75"
              fill="currentColor"
            >
              <path d="M10 1L11.8 8.2L19 10L11.8 11.8L10 19L8.2 11.8L1 10L8.2 8.2L10 1Z" />
            </svg>
            <svg
              data-hero="sparkle"
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="pointer-events-none hidden lg:block absolute right-10 bottom-16 h-3.5 w-3.5 text-xmas-gold/65"
              fill="currentColor"
            >
              <path d="M10 1L11.8 8.2L19 10L11.8 11.8L10 19L8.2 11.8L1 10L8.2 8.2L10 1Z" />
            </svg>
          </>
        )}

        <div
          className={`relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${
            isChristmasHero && showDecorations
              ? "pb-8 pt-2 sm:pb-12 sm:pt-5 lg:pb-16 lg:pt-8"
              : "py-7 sm:py-12 lg:py-16"
          }`}
        >
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-8 lg:gap-10">
            <div className="space-y-4 sm:space-y-5 md:col-span-6 lg:col-span-5">
              <p
                data-hero="eyebrow"
                className={`flex items-center gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] ${
                  isChristmasHero ? "text-xmas-red" : "text-primary"
                }`}
              >
                {isChristmasHero && <Sparkles className="h-3.5 w-3.5 shrink-0 text-xmas-gold-deep" />}
                <span>
                  {isChristmasHero
                    ? "Holiday Collection • 2026"
                    : "Januzen Enterprises LLP • Official Store"}
                </span>
              </p>

              <h1 className="font-display text-[clamp(1.85rem,7.2vw,3.15rem)] font-extrabold leading-[1.09] tracking-[-0.02em] text-ink">
                {isChristmasHero ? (
                  <>
                    <span data-hero="line" className="block overflow-hidden pb-[0.06em]">
                      <span className="inline-flex flex-wrap gap-x-[0.26em]">
                        <span data-hero="word" className="inline-block">Thoughtful</span>
                        <span data-hero="word" className="inline-block">gifts</span>
                      </span>
                    </span>
                    <span data-hero="line" className="block overflow-hidden pb-[0.06em]">
                      <span className="inline-flex flex-wrap gap-x-[0.26em]">
                        <span data-hero="word" className="inline-block">for</span>
                        <span data-hero="word" className="inline-block">a</span>
                        <span data-hero="word" className="inline-block">warmer</span>
                      </span>
                    </span>
                    <span data-hero="line" className="block overflow-hidden pb-[0.08em]">
                      <span className="inline-flex flex-wrap gap-x-[0.26em]">
                        <span data-hero="word" className="inline-block xmas-hero-gradient-text">Christmas</span>
                        <span data-hero="word" className="inline-block xmas-hero-gradient-text">season.</span>
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span data-hero="line" className="block overflow-hidden pb-[0.06em]">
                      <span className="inline-flex flex-wrap gap-x-[0.26em]">
                        <span data-hero="word" className="inline-block">Refined</span>
                        <span data-hero="word" className="inline-block">essentials</span>
                      </span>
                    </span>
                    <span data-hero="line" className="block overflow-hidden pb-[0.08em]">
                      <span className="inline-flex flex-wrap gap-x-[0.26em]">
                        <span data-hero="word" className="inline-block">for</span>
                        <span data-hero="word" className="inline-block">desk</span>
                        <span data-hero="word" className="inline-block">and</span>
                        <span data-hero="word" className="inline-block">home.</span>
                      </span>
                    </span>
                  </>
                )}
              </h1>

              <p data-hero="desc" className="max-w-md text-[14.5px] sm:text-base leading-relaxed text-muted">
                {isChristmasHero ? (
                  <>
                    Curated journals and desk tools from{" "}
                    <strong className="font-semibold text-ink">JA Stationery</strong> and everyday picks from{" "}
                    <strong className="font-semibold text-ink">Levra Essentials</strong> — wrapped with care and delivered across Hyderabad.
                  </>
                ) : (
                  <>
                    Shop thoughtfully crafted office stationery from{" "}
                    <strong className="font-semibold text-ink">JA Stationery</strong> and dependable household goods from{" "}
                    <strong className="font-semibold text-ink">Levra Essentials</strong> — delivered fast across Hyderabad and India.
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  data-hero="cta"
                  type="button"
                  onClick={() => onNavigate("stationery")}
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 sm:px-6 sm:py-3 text-[13px] sm:text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap ${
                    isChristmasHero
                      ? "bg-xmas-red text-white hover:bg-xmas-red-hover"
                      : "bg-primary text-primary-fg hover:bg-primary-hover"
                  }`}
                >
                  {isChristmasHero && <Gift className="h-4 w-4 shrink-0" />}
                  <span>{isChristmasHero ? "Shop Holiday Gifts" : "Shop JA Stationery"}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
                <button
                  data-hero="cta"
                  type="button"
                  onClick={() => onNavigate("levra")}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 sm:px-6 sm:py-3 text-[13px] sm:text-sm font-semibold text-ink transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-canvas whitespace-nowrap"
                >
                  <span>Explore Levra</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-line pt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-6 sm:pt-5 text-[11px] sm:text-xs text-muted">
                <div data-hero="stat">
                  <span className="block font-display text-sm sm:text-lg font-bold text-ink tabular-nums">
                    2 Divisions
                  </span>
                  <span className="block truncate">Stationery &amp; Home</span>
                </div>
                <div data-hero="stat">
                  <span className="block font-display text-sm sm:text-lg font-bold text-ink tabular-nums">
                    Free ₹1,000+
                  </span>
                  <span className="block truncate">Standard delivery</span>
                </div>
                <div data-hero="stat">
                  <span className="block font-display text-sm sm:text-lg font-bold text-ink tabular-nums">
                    GST Ready
                  </span>
                  <span className="block truncate">Digital invoices</span>
                </div>
              </div>
            </div>

            <div className="relative md:col-span-6 lg:col-span-7">
              <div
                data-hero="media"
                className="relative overflow-hidden rounded-2xl border border-line bg-surface-muted shadow-md"
              >
                <img
                  src={isChristmasHero ? xmasHeroShowcase : heroShowcase}
                  alt={
                    isChristmasHero
                      ? "JANUZEN Christmas stationery and wrapped gift boxes with evergreen branches and warm fairy lights"
                      : "JA Stationery notebooks, brass pen, and Levra Essentials household goods"
                  }
                  className="aspect-[16/10] w-full object-cover object-center"
                />
                {isChristmasHero && showDecorations && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#182A3A]/35 to-transparent" />
                )}
              </div>

              {isChristmasHero && showDecorations && (
                <div
                  data-hero="accent"
                  className="hidden sm:flex absolute -bottom-3 -left-3 items-center gap-2 rounded-xl border border-xmas-gold/45 bg-surface px-3.5 py-2 shadow-md"
                >
                  <EvergreenSprig className="h-4 w-8" />
                  <span className="text-xs font-semibold text-ink">Ready for Holiday Gifting</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Delivery & Shopping Benefits Strip */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div data-gsap="stagger-grid" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Truck,
              title: "Fast Local Dispatch",
              desc: "Free shipping on orders above ₹1,000 from Hyderabad.",
            },
            {
              icon: ShieldCheck,
              title: "Secure Payments",
              desc: "UPI, cards, netbanking, and Cash on Delivery.",
            },
            {
              icon: FileText,
              title: "GST Tax Invoices",
              desc: "Clean digital receipts ready for business accounts.",
            },
            {
              icon: RotateCcw,
              title: "Easy Support",
              desc: "Direct help for replacements and bulk orders.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3.5 rounded-xl border border-line bg-surface p-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">{item.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Two Division Category Showcases (JA Stationery & Levra Essentials) */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div data-gsap="section" className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Shop by Division
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Two Focused Collections
            </h2>
          </div>
        </div>

        <div data-gsap="stagger-grid" className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* JA Stationery Showcase */}
          <button
            type="button"
            onClick={() => onNavigate("stationery")}
            className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_12px_28px_rgba(24,42,58,0.08)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.34)]"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
              <img
                src={stationeryShowcase}
                alt="JA Stationery hardcover journals, copy paper, and desk tools"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>Est. 2024</span>
                {stationeryCount > 0 && (
                  <span className="tabular-nums">{stationeryCount} products</span>
                )}
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-ink transition-colors group-hover:text-primary">
                JA Stationery
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Executive diaries, archival A4 paper, smooth writing instruments, and daily desk organizers for offices and students.
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                <span>Browse JA Stationery</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>

          {/* Levra Essentials Showcase */}
          <button
            type="button"
            onClick={() => onNavigate("levra")}
            className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_12px_28px_rgba(24,42,58,0.08)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.34)]"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
              <img
                src={levraShowcase}
                alt="Levra Essentials bamboo cutting board, microfiber cloths, and glass dispenser"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>Est. 2025</span>
                {levraCount > 0 && (
                  <span className="tabular-nums">{levraCount} products</span>
                )}
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-ink transition-colors group-hover:text-primary">
                Levra Essentials
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Practical home &amp; kitchen essentials, durable cleaning cloths, and minimalist household supplies designed to last.
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                <span>Browse Levra Essentials</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* 3b. Dedicated Christmas Special Experience Section */}
      {isChristmasMode && (
        <div className="my-8">
          <ChristmasPromoSection
            products={allProducts}
            onNavigate={onNavigate}
            onAddToBag={onAddToBag}
            wishlistProductIds={wishlistProductIds}
            onToggleWishlist={handleToggle}
            showDecorations={showDecorations}
          />
        </div>
      )}

      {/* 4. Featured Products */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div data-gsap="section" className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Handpicked
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Featured Products
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("stationery")}
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>View catalog</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loadingCatalog && featured.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-xl border border-line bg-surface" />
            ))}
          </div>
        ) : featured.length > 0 ? (
          <div data-gsap="stagger-grid" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlistProductIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist ? handleToggle : undefined}
                onAddToCart={onAddToBag}
                onSelect={handleSelectProduct}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-muted">
            No products are currently featured. Explore JA Stationery or Levra Essentials to view available inventory.
          </div>
        )}
      </section>

      {/* 5. Promotional Banners */}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Primary Corporate Bulk Banner */}
          <div data-gsap="banner" className="relative overflow-hidden rounded-2xl border border-line bg-surface lg:col-span-8">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="flex flex-col justify-center space-y-4 p-7 md:col-span-6 lg:p-9">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                  For Offices &amp; Teams
                </p>
                <h3 className="font-display text-2xl font-bold leading-tight text-ink">
                  Bulk Corporate Supply with GST Billing
                </h3>
                <p className="text-sm leading-relaxed text-muted">
                  Stock your workspace with notebooks, copier paper, and pantry essentials on scheduled delivery terms.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate("contact")}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
                  >
                    <span>Request a Quote</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="md:col-span-6">
                <img
                  src={corporateBulkBanner}
                  alt="Modern bright office desk stocked with notebooks and paper reams"
                  className="h-full min-h-[220px] w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Secondary Accent Promo Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-accent/30 bg-accent-soft p-7 lg:col-span-4 lg:p-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6612] dark:text-accent">
                Free Delivery Offer
              </p>
              <h3 className="font-display text-2xl font-bold leading-tight text-ink">
                Complimentary shipping on orders over ₹1,000.
              </h3>
              <p className="text-sm leading-relaxed text-muted">
                Mix and match items from both JA Stationery and Levra Essentials in a single checkout.
              </p>
            </div>
            <div className="pt-6">
              <button
                type="button"
                onClick={() => onNavigate("levra")}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-surface transition-opacity hover:opacity-90"
              >
                <span>Shop Essentials</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Best Sellers */}
      {bestSellers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          {showDecorations && <HolidayStarDivider className="mb-8" />}
          <div data-gsap="section" className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Most Popular
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Best Sellers
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("levra")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <span>Shop Levra Essentials</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div data-gsap="stagger-grid" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {bestSellers.map((product) => (
              <ProductCard
                key={`best-${product.id}`}
                product={product}
                isWishlisted={wishlistProductIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist ? handleToggle : undefined}
                onAddToCart={onAddToBag}
                onSelect={handleSelectProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7. New Arrivals */}
      {newArrivals.length > 0 && (
        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div data-gsap="section" className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Just Added
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  New Arrivals
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("stationery")}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <span>See all stationery</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <div data-gsap="stagger-grid" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {newArrivals.map((product) => (
                <ProductCard
                  key={`new-${product.id}`}
                  product={product}
                  isWishlisted={wishlistProductIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist ? handleToggle : undefined}
                  onAddToCart={onAddToBag}
                  onSelect={handleSelectProduct}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Customer Trust Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div data-gsap="section" className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Customer Trust
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Trusted by Teams and Homes
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
            Reliable fulfillment, authentic products, and direct support from our Hyderabad team.
          </p>
        </div>

        <div data-gsap="stagger-grid" className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure
              key={t.name}
              className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6"
            >
              <div>
                <div className="mb-3 flex items-center gap-0.5 text-accent">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} className="h-4 w-4 fill-accent text-accent" />
                  ))}
                </div>
                <blockquote className="text-sm leading-relaxed text-ink">
                  “{t.quote}”
                </blockquote>
              </div>
              <figcaption className="mt-5 border-t border-line pt-4">
                <p className="font-display text-sm font-bold text-ink">{t.name}</p>
                <p className="text-xs text-muted">{t.role}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* 9. Newsletter Signup Strip */}
      <section data-gsap="banner" className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-line bg-surface p-7 sm:p-9 lg:flex-row lg:items-center">
          <div className="max-w-lg space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <Mail className="h-3.5 w-3.5" />
              <span>Stay Updated</span>
            </div>
            <h3 className="font-display text-xl font-bold text-ink sm:text-2xl">
              Get notified on new releases and seasonal offers.
            </h3>
            <p className="text-sm text-muted">
              No spam — just occasional updates from JA Stationery and Levra Essentials.
            </p>
          </div>

          <form onSubmit={handleNewsletterSubmit} className="w-full max-w-md">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@company.com"
                className="h-11 flex-1 rounded-lg border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
              <button
                type="submit"
                disabled={newsletterStatus === "loading"}
                className="h-11 shrink-0 cursor-pointer rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {newsletterStatus === "loading" ? "Saving…" : "Subscribe"}
              </button>
            </div>
            {newsletterMsg && (
              <p
                className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${
                  newsletterStatus === "success" ? "text-success" : "text-sale"
                }`}
              >
                {newsletterStatus === "success" && <CheckCircle2 className="h-3.5 w-3.5" />}
                {newsletterMsg}
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
