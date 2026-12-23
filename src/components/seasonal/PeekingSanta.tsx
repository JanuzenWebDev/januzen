import React from "react";
import { gsap } from "gsap";
import { X, ArrowRight, Gift } from "lucide-react";
import { SantaOffer } from "../../types";
import { prefersReducedMotion } from "../../lib/animations";

interface PeekingSantaProps {
  enabled: boolean;
  offers: SantaOffer[];
  onNavigate: (page: string, params?: Record<string, any>) => void;
}

const DISMISS_STORAGE_KEY = "januzen_santa_collapsed_v1";

/**
 * Charming refined inline-SVG Santa peeking cleanly from the right viewport edge,
 * holding onto the screen border with red mittens and presenting rotating offer bubbles.
 */
function SantaPeekSvg({ className = "h-20 w-16" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 88 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle drop shadow behind Santa peeking from the right */}
      <defs>
        <linearGradient id="santaHatGrad" x1="18" y1="6" x2="86" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D63B43" />
          <stop offset="60%" stopColor="#B82931" />
          <stop offset="100%" stopColor="#8F1D24" />
        </linearGradient>
        <linearGradient id="santaCoatGrad" x1="42" y1="74" x2="88" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8323A" />
          <stop offset="100%" stopColor="#8F1D24" />
        </linearGradient>
        <linearGradient id="santaSkinGrad" x1="28" y1="36" x2="78" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE0CC" />
          <stop offset="100%" stopColor="#F2C2A6" />
        </linearGradient>
        <linearGradient id="santaBeardGrad" x1="22" y1="54" x2="82" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E9EEF4" />
        </linearGradient>
        <linearGradient id="goldTrim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F6CF75" />
          <stop offset="100%" stopColor="#C9922A" />
        </linearGradient>
      </defs>

      {/* Hat tail curving gently left with pom-pom */}
      <path
        d="M84 36 C78 16 56 6 34 15 C25 19 20 26 17 31 C28 24 44 26 52 38 Z"
        fill="url(#santaHatGrad)"
      />
      <circle cx="15" cy="31" r="7.5" fill="#F8FAFC" stroke="#DDE4EC" strokeWidth="1.2" />

      {/* Red coat shoulder tucked at right edge */}
      <path
        d="M88 73 C68 72 52 80 48 97 L46 112 L88 112 Z"
        fill="url(#santaCoatGrad)"
      />
      {/* White fur shoulder trim */}
      <path
        d="M47 97 C54 88 70 84 88 86 L88 94 C72 93 58 97 50 105 Z"
        fill="#FFFFFF"
      />

      {/* Head peeking sideways */}
      <ellipse cx="62" cy="54" rx="23" ry="21" fill="url(#santaSkinGrad)" />

      {/* Rosy cheek */}
      <ellipse cx="47" cy="56" rx="5.5" ry="3.8" fill="#E87A7A" fillOpacity="0.42" />
      <ellipse cx="69" cy="57" rx="4.5" ry="3" fill="#E87A7A" fillOpacity="0.28" />

      {/* Fluffy beard */}
      <path
        d="M86 58 C86 78 72 92 53 91 C39 90 31 82 32 71 C33 63 39 59 46 61 C54 63 66 59 74 52 Z"
        fill="url(#santaBeardGrad)"
        stroke="#D9E2EC"
        strokeWidth="1"
      />

      {/* Curled moustache */}
      <path
        d="M47 59 C40 57 34 61 36 66 C39 69 47 65 51 62 C56 66 64 68 68 64 C70 60 64 56 56 59 Z"
        fill="#FFFFFF"
        stroke="#D9E2EC"
        strokeWidth="0.9"
      />

      {/* Nose */}
      <ellipse cx="48.5" cy="54.5" rx="5.2" ry="4.2" fill="#E89282" />
      <ellipse cx="47" cy="53" rx="1.8" ry="1.1" fill="#FCE5DA" fillOpacity="0.65" />

      {/* Gold-rimmed spectacles */}
      <circle cx="48" cy="46.5" r="6" fill="#FFFFFF" fillOpacity="0.22" stroke="url(#goldTrim)" strokeWidth="1.8" />
      <circle cx="64" cy="47.5" r="6" fill="#FFFFFF" fillOpacity="0.22" stroke="url(#goldTrim)" strokeWidth="1.8" />
      <line x1="54" y1="47" x2="58" y2="47.2" stroke="url(#goldTrim)" strokeWidth="1.6" />
      <line x1="70" y1="47.5" x2="80" y2="46" stroke="url(#goldTrim)" strokeWidth="1.4" />

      {/* Happy twinkling eyes */}
      <circle cx="47.5" cy="46.8" r="1.9" fill="#182A3A" />
      <circle cx="46.9" cy="46" r="0.7" fill="#FFFFFF" />
      <circle cx="63.5" cy="47.6" r="1.9" fill="#182A3A" />
      <circle cx="62.9" cy="46.8" r="0.7" fill="#FFFFFF" />

      {/* Fluffy white eyebrows */}
      <path d="M41 39.5 C44 37.2 49.5 37.4 52.5 39.8" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M58.5 40.4 C61.5 38 67 38.2 69.8 40.8" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />

      {/* Main red hat body over forehead */}
      <path
        d="M36 37 C38 20 57 11 78 16 C83 17 86 21 88 26 L88 40 C74 36 52 34 36 37 Z"
        fill="url(#santaHatGrad)"
      />
      {/* Fluffy white hat cuff */}
      <rect x="31" y="30" width="59" height="10.5" rx="5.25" transform="rotate(4 60 35)" fill="#FFFFFF" stroke="#DDE4EC" strokeWidth="1" />

      {/* Cute little mitten waving / peeking from edge */}
      <g transform="translate(29, 76)">
        <rect x="13" y="8" width="9" height="11" rx="4" fill="#FFFFFF" stroke="#DDE4EC" strokeWidth="0.9" />
        <ellipse cx="9" cy="10" rx="8.5" ry="7.2" transform="rotate(-12 9 10)" fill="#C8323A" />
        <ellipse cx="3.5" cy="5.5" rx="3.4" ry="4.5" transform="rotate(-38 3.5 5.5)" fill="#B82931" />
        <ellipse cx="8" cy="7.5" rx="3" ry="1.6" fill="#FFFFFF" fillOpacity="0.22" />
      </g>
    </svg>
  );
}

/**
 * Compact festive edge widget featuring a peeking Santa speaking store offers.
 * Automatically cycles active offers, pauses on hover, respects reduced motion,
 * and allows users to tuck/expand anytime without blocking checkout or toasts.
 */
export default function PeekingSanta({ enabled, offers, onNavigate }: PeekingSantaProps) {
  const activeOffers = React.useMemo(
    () => (Array.isArray(offers) ? offers.filter((o) => o && o.active && o.message.trim().length > 0) : []),
    [offers]
  );

  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return sessionStorage.getItem(DISMISS_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  // On very narrow mobile screens, start gently collapsed to a mini Santa tab so we don't cover cards
  const [hasInitializedViewport, setHasInitializedViewport] = React.useState(false);
  React.useEffect(() => {
    if (hasInitializedViewport || typeof window === "undefined") return;
    setHasInitializedViewport(true);
    try {
      if (sessionStorage.getItem(DISMISS_STORAGE_KEY) !== null) return;
    } catch {
      // ignore storage errors
    }
    if (window.innerWidth < 640) {
      setCollapsed(true);
    }
  }, [hasInitializedViewport]);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);
  const [isEntered, setIsEntered] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const santaRef = React.useRef<HTMLDivElement>(null);
  const bubbleRef = React.useRef<HTMLDivElement>(null);

  // Keep index in bounds when offers list updates from admin panel live
  React.useEffect(() => {
    if (activeIndex >= activeOffers.length) {
      setActiveIndex(0);
    }
  }, [activeOffers.length, activeIndex]);

  // Brief delayed entrance so initial hero text reveal gets the spotlight first
  React.useEffect(() => {
    if (!enabled || activeOffers.length === 0) return;
    const timer = window.setTimeout(() => setIsEntered(true), 1200);
    return () => window.clearTimeout(timer);
  }, [enabled, activeOffers.length]);

  // Rotate offers softly while open & not hovered
  React.useEffect(() => {
    if (!enabled || collapsed || isPaused || activeOffers.length <= 1 || !isEntered) return;
    const interval = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeOffers.length);
    }, 6500);
    return () => window.clearInterval(interval);
  }, [enabled, collapsed, isPaused, activeOffers.length, isEntered]);

  // GSAP slide-in from right edge + gentle peek bob (respects prefers-reduced-motion)
  React.useEffect(() => {
    if (!enabled || !isEntered || !containerRef.current) return;
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      if (!collapsed && santaRef.current) {
        gsap.fromTo(
          santaRef.current,
          { x: 34, opacity: 0.9 },
          { x: 0, opacity: 1, duration: 0.65, ease: "back.out(1.25)", clearProps: "opacity" }
        );
        gsap.to(santaRef.current, {
          y: -4,
          rotation: -1.5,
          duration: 2.8,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: 0.7,
        });
      }
      if (!collapsed && bubbleRef.current) {
        gsap.fromTo(
          bubbleRef.current,
          { opacity: 0, scale: 0.92, x: 14 },
          { opacity: 1, scale: 1, x: 0, duration: 0.45, ease: "power3.out", delay: 0.16, clearProps: "transform,opacity" }
        );
      }
    }, containerRef);

    return () => ctx.revert();
  }, [enabled, isEntered, collapsed]);

  // Subtle swap transition when changing offers
  React.useEffect(() => {
    if (collapsed || !bubbleRef.current || prefersReducedMotion()) return;
    const msgEl = bubbleRef.current.querySelector("[data-santa-offer-text]");
    if (!msgEl) return;
    gsap.fromTo(
      msgEl,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out", clearProps: "transform,opacity" }
    );
  }, [activeIndex, collapsed]);

  if (!enabled || activeOffers.length === 0 || !isEntered) {
    return null;
  }

  const currentOffer = activeOffers[activeIndex % activeOffers.length];

  const handleToggleCollapse = (next: boolean) => {
    setCollapsed(next);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  };

  const handleOfferCta = () => {
    const dest = currentOffer.targetPage || "stationery";
    onNavigate(dest);
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="pointer-events-none fixed right-0 bottom-28 sm:bottom-36 z-30 flex items-end justify-end select-none"
      aria-live="polite"
    >
      {collapsed ? (
        <button
          type="button"
          onClick={() => handleToggleCollapse(false)}
          aria-label="Show holiday offers from Santa"
          className="pointer-events-auto group flex cursor-pointer items-center gap-1.5 rounded-l-full border border-r-0 border-[#C8323A]/35 bg-surface pl-2.5 pr-1.5 py-1.5 shadow-lg transition-transform duration-200 hover:-translate-x-1"
        >
          <span className="hidden sm:inline text-[11px] font-bold tracking-wide text-[#B82931] dark:text-[#F49398]">
            Offers
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#B82931] text-white shadow-sm">
            <Gift className="h-4 w-4 transition-transform group-hover:rotate-12" />
          </span>
        </button>
      ) : (
        <div className="flex items-end max-w-[calc(100vw-8px)]">
          {/* Speech Bubble */}
          <div
            ref={bubbleRef}
            className="pointer-events-auto relative mr-[-6px] mb-5 w-[215px] sm:w-[248px] rounded-2xl rounded-br-sm border border-[#C8323A]/25 dark:border-[#F0BC58]/30 bg-surface/98 px-3.5 py-3 shadow-xl backdrop-blur-sm"
          >
            {/* Close / Tuck Away */}
            <button
              type="button"
              onClick={() => handleToggleCollapse(true)}
              aria-label="Tuck away Santa offers"
              className="absolute right-2 top-2 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-3 w-3" />
            </button>

            <div data-santa-offer-text="true" className="pr-4">
              {currentOffer.badge && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF0F0] dark:bg-[#3A2024] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.09em] text-[#B82931] dark:text-[#FF9BA0]">
                  <span>{currentOffer.badge}</span>
                </span>
              )}

              <p className="mt-1.5 text-[12px] sm:text-[12.5px] font-semibold leading-snug text-ink">
                {currentOffer.message}
              </p>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                {currentOffer.ctaLabel ? (
                  <button
                    type="button"
                    onClick={handleOfferCta}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#B82931] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#9E2229]"
                  >
                    <span>{currentOffer.ctaLabel}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </button>
                ) : (
                  <span />
                )}

                {activeOffers.length > 1 && (
                  <div className="flex items-center gap-1" role="tablist" aria-label="Holiday offers">
                    {activeOffers.map((offer, idx) => (
                      <button
                        key={offer.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === activeIndex}
                        aria-label={`Show offer ${idx + 1}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-1.5 cursor-pointer rounded-full transition-all ${
                          idx === activeIndex
                            ? "w-4 bg-[#B82931] dark:bg-[#F0BC58]"
                            : "w-1.5 bg-line hover:bg-muted"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Speech bubble pointer tail pointing directly at Santa */}
            <span
              aria-hidden="true"
              className="absolute -right-[7px] bottom-3 h-3.5 w-3.5 rotate-45 border-r border-t border-[#C8323A]/25 dark:border-[#F0BC58]/30 bg-surface"
            />
          </div>

          {/* Peeking Santa Figure */}
          <div
            ref={santaRef}
            onClick={() => {
              if (activeOffers.length > 1) {
                setActiveIndex((prev) => (prev + 1) % activeOffers.length);
              }
            }}
            title={activeOffers.length > 1 ? "Click for next offer" : "Holiday offers"}
            className="pointer-events-auto -mr-1.5 cursor-pointer drop-shadow-md"
          >
            <SantaPeekSvg className="h-[88px] w-[70px] sm:h-[104px] sm:w-[82px]" />
          </div>
        </div>
      )}
    </div>
  );
}
