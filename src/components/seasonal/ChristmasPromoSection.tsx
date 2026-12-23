import React from "react";
import { ArrowRight, Gift, Sparkles } from "lucide-react";
import { Product } from "../../types";
import ProductCard from "../ProductCard";
import { EvergreenSprig, FestiveStringLights } from "./ChristmasDecorations";
import xmasGiftStationery from "../../assets/images/xmas_gift_stationery_1798020250248.jpg";
import xmasGiftEssentials from "../../assets/images/xmas_gift_essentials_1798020248710.jpg";
import xmasPromoBanner from "../../assets/images/xmas_promo_banner_1798020249248.jpg";

interface ChristmasPromoSectionProps {
  products: Product[];
  onNavigate: (page: string, params?: Record<string, any>) => void;
  onAddToBag: (product: Product) => void;
  wishlistProductIds: string[];
  onToggleWishlist: (product: Product) => void;
  showDecorations: boolean;
}

export default function ChristmasPromoSection({
  products,
  onNavigate,
  onAddToBag,
  wishlistProductIds,
  onToggleWishlist,
  showDecorations,
}: ChristmasPromoSectionProps) {
  // Only select real DB products — prioritize genuine discounted items first, then featured picks
  const discounted = products.filter(
    (p) =>
      p.stock > 0 &&
      typeof p.discountPrice === "number" &&
      p.discountPrice > 0 &&
      p.discountPrice < p.price
  );
  const featured = products.filter((p) => p.stock > 0 && p.featured && !discounted.includes(p));
  const fallback = products.filter(
    (p) => p.stock > 0 && !discounted.includes(p) && !featured.includes(p)
  );
  const holidayPicks = [...discounted, ...featured, ...fallback].slice(0, 4);

  return (
    <section
      id="christmas-special"
      className="relative overflow-hidden border-y border-xmas-gold/30 bg-surface-muted/55 pb-14 pt-3 sm:pb-20 sm:pt-4"
    >
      {showDecorations && (
        <div className="mb-6 text-ink">
          <FestiveStringLights compact={true} />
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Atmospheric Wide Campaign Banner */}
        <div
          data-gsap="banner"
          className="relative overflow-hidden rounded-2xl border border-xmas-gold/30 bg-[#152430] shadow-md"
        >
          <img
            src={xmasPromoBanner}
            alt="Christmas evergreen garland, warm fairy lights, and wrapped gift boxes"
            loading="lazy"
            data-gsap="parallax-media"
            className="h-full w-full object-cover object-right absolute inset-0 scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F1E29]/95 via-[#0F1E29]/82 to-[#0F1E29]/30 sm:via-[#0F1E29]/72 sm:to-transparent" />

          <div className="relative z-10 max-w-2xl px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-xmas-gold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Seasonal Collection</span>
            </div>

            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl leading-[1.15]">
              Make This Christmas a Little More Special
            </h2>

            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-[15px]">
              Discover thoughtful stationery, everyday essentials, and seasonal picks from JANUZEN.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate("stationery")}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-xmas-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-xmas-red-hover whitespace-nowrap"
              >
                <Gift className="h-4 w-4" />
                <span>Shop Stationery Gifts</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("levra")}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 whitespace-nowrap"
              >
                <span>Explore Levra Essentials</span>
              </button>
            </div>
          </div>
        </div>

        {/* Two Curated Holiday Gift Collection Cards */}
        <div
          data-gsap="stagger-grid"
          className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2"
        >
          {/* Stationery Gift Collection */}
          <article
            onClick={() => onNavigate("stationery")}
            className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-xmas-green/45 hover:shadow-[0_12px_30px_rgba(24,42,58,0.09)] dark:hover:shadow-[0_12px_30px_rgba(0,0,0,0.38)]"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
              <img
                src={xmasGiftStationery}
                alt="Curated JA Stationery Christmas gift box set"
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <span className="absolute left-3.5 top-3.5 rounded-md bg-xmas-green px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white shadow-xs">
                JA Stationery
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex items-center gap-2">
                {showDecorations && <EvergreenSprig className="h-4 w-8" />}
                <h3 className="font-display text-lg font-bold text-ink group-hover:text-xmas-green transition-colors">
                  Stationery Gift Collections
                </h3>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Hardcover journals, brass pens, and desk sets ready for thoughtful year-end gifting and fresh starts.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:gap-2 transition-all">
                <span>Shop Now</span>
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </article>

          {/* Everyday Essentials Gift Collection */}
          <article
            onClick={() => onNavigate("levra")}
            className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-xmas-red/45 hover:shadow-[0_12px_30px_rgba(24,42,58,0.09)] dark:hover:shadow-[0_12px_30px_rgba(0,0,0,0.38)]"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
              <img
                src={xmasGiftEssentials}
                alt="Curated Levra Essentials holiday home gift set"
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <span className="absolute left-3.5 top-3.5 rounded-md bg-xmas-red px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white shadow-xs">
                Levra Essentials
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex items-center gap-2">
                {showDecorations && <EvergreenSprig className="h-4 w-8" />}
                <h3 className="font-display text-lg font-bold text-ink group-hover:text-xmas-red transition-colors">
                  Holiday Home Essentials
                </h3>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Practical household upgrades, hosting utilities, and everyday comforts for warm seasonal gatherings.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary group-hover:gap-2 transition-all">
                <span>Shop Now</span>
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </article>
        </div>

        {/* Real DB Seasonal Picks Grid */}
        {holidayPicks.length > 0 && (
          <div className="mt-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-xmas-red">
                  Curated from Our Catalog
                </p>
                <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                  {discounted.length > 0 ? "Seasonal Offers & Gift Picks" : "Christmas Gift Picks"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("stationery")}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <span>Browse All</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div
              data-gsap="stagger-grid"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5"
            >
              {holidayPicks.map((product) => (
                <ProductCard
                  key={`xmas-${product.id}`}
                  product={product}
                  isWishlisted={wishlistProductIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToBag}
                  onSelect={(p) => onNavigate("product-detail", { productId: p.id })}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
