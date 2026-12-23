import { useLayoutEffect, RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Register ScrollTrigger once at module initialization
gsap.registerPlugin(ScrollTrigger);

export const EASE_PREMIUM = "power3.out";
export const EASE_SNAP = "power2.out";
export const DUR_HERO = 0.82;
export const DUR_REVEAL = 0.58;
export const DUR_MICRO = 0.22;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Returns true if the element is already visible in or above the viewport threshold.
 * Used so we never trap already-visible or scrolled-past elements at opacity: 0.
 */
function isAlreadyInOrPastViewport(el: Element, thresholdRatio = 0.96): boolean {
  if (typeof window === "undefined") return true;
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || document.documentElement.clientHeight || 800;
  return rect.top <= vh * thresholdRatio;
}

/**
 * Ensures an element is cleanly visible with no leftover hiding inline styles.
 */
function forceReveal(els: Element | Element[] | NodeListOf<Element>) {
  gsap.set(els, { opacity: 1, clearProps: "transform,opacity,clipPath" });
}

/**
 * Reusable GSAP timeline for the homepage hero entrance.
 * Uses gsap.matchMedia() for distinct desktop/mobile motion curves and
 * automatically respects prefers-reduced-motion.
 */
export function useHeroEntrance(
  scopeRef: RefObject<HTMLElement | null>,
  deps: ReadonlyArray<unknown> = []
) {
  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope || prefersReducedMotion()) return;

    const mm = gsap.matchMedia();

    // Desktop: cinematic coordinated sequence (fully readable within ~1.25s)
    mm.add("(min-width: 768px)", () => {
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
      });

      const eyebrow = scope.querySelector("[data-hero='eyebrow']");
      const words = scope.querySelectorAll("[data-hero='word']");
      const lines = scope.querySelectorAll("[data-hero='line']");
      const desc = scope.querySelector("[data-hero='desc']");
      const ctas = scope.querySelectorAll("[data-hero='cta']");
      const stats = scope.querySelectorAll("[data-hero='stat']");
      const media = scope.querySelector("[data-hero='media']");
      const accents = scope.querySelectorAll("[data-hero='accent']");
      const sparkles = scope.querySelectorAll("[data-hero='sparkle']");

      if (eyebrow) {
        tl.fromTo(
          eyebrow,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4, clearProps: "transform,opacity" },
          0.03
        );
      }

      if (words.length) {
        tl.fromTo(
          words,
          { yPercent: 108, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.68,
            ease: "expo.out",
            stagger: 0.05,
            clearProps: "transform,opacity",
          },
          0.1
        );
      } else if (lines.length) {
        tl.fromTo(
          lines,
          { yPercent: 104, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.66,
            ease: "expo.out",
            stagger: 0.09,
            clearProps: "transform,opacity",
          },
          0.1
        );
      }

      if (desc) {
        tl.fromTo(
          desc,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.48, clearProps: "transform,opacity" },
          0.44
        );
      }

      if (ctas.length) {
        tl.fromTo(
          ctas,
          { opacity: 0, y: 12, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.42, stagger: 0.08, clearProps: "transform,opacity" },
          0.56
        );
      }

      if (stats.length) {
        tl.fromTo(
          stats,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.38, stagger: 0.06, clearProps: "transform,opacity" },
          0.7
        );
      }

      // Media entrance on inner node + gentle scroll parallax on parent wrapper so they never fight
      if (media) {
        tl.fromTo(
          media,
          { opacity: 0, scale: 1.04, y: 10 },
          { opacity: 1, scale: 1, y: 0, duration: 0.68, ease: "power2.out", clearProps: "transform,opacity" },
          0.12
        );

        const mediaWrapper = media.parentElement;
        if (mediaWrapper && mediaWrapper !== scope) {
          gsap.to(mediaWrapper, {
            yPercent: 4,
            ease: "none",
            scrollTrigger: {
              trigger: scope,
              start: "top top",
              end: "bottom top",
              scrub: 0.7,
            },
          });
        }
      }

      if (accents.length) {
        tl.fromTo(
          accents,
          { opacity: 0, scale: 0.92 },
          { opacity: 1, scale: 1, duration: 0.56, stagger: 0.1, clearProps: "transform,opacity" },
          0.48
        );

        accents.forEach((accent, idx) => {
          gsap.to(accent, {
            y: idx % 2 === 0 ? -6 : 6,
            rotation: idx % 2 === 0 ? 1 : -1,
            duration: 3.8 + idx * 0.6,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: 1.1,
          });
        });
      }

      if (sparkles.length) {
        tl.fromTo(
          sparkles,
          { opacity: 0, scale: 0.5 },
          { opacity: 1, scale: 1, duration: 0.48, stagger: 0.08, clearProps: "transform,opacity" },
          0.56
        );
        sparkles.forEach((sp, idx) => {
          gsap.to(sp, {
            opacity: 0.4,
            scale: 0.85,
            y: idx % 2 === 0 ? -5 : 5,
            duration: 2.6 + idx * 0.45,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: 1.1 + idx * 0.2,
          });
        });
      }
    }, scope);

    // Mobile: crisp masked reveal, fast readability (~0.8s), no heavy parallax
    mm.add("(max-width: 767px)", () => {
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
      });

      const eyebrow = scope.querySelector("[data-hero='eyebrow']");
      const words = scope.querySelectorAll("[data-hero='word']");
      const desc = scope.querySelector("[data-hero='desc']");
      const ctas = scope.querySelectorAll("[data-hero='cta']");
      const media = scope.querySelector("[data-hero='media']");

      if (eyebrow) {
        tl.fromTo(
          eyebrow,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.3, clearProps: "transform,opacity" },
          0.02
        );
      }
      if (words.length) {
        tl.fromTo(
          words,
          { yPercent: 105, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.5, ease: "expo.out", stagger: 0.04, clearProps: "transform,opacity" },
          0.06
        );
      }
      if (desc) {
        tl.fromTo(
          desc,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.36, clearProps: "transform,opacity" },
          0.3
        );
      }
      if (ctas.length) {
        tl.fromTo(
          ctas,
          { opacity: 0, y: 8, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.32, stagger: 0.06, clearProps: "transform,opacity" },
          0.4
        );
      }
      if (media) {
        tl.fromTo(
          media,
          { opacity: 0, scale: 1.03 },
          { opacity: 1, scale: 1, duration: 0.48, clearProps: "transform,opacity" },
          0.2
        );
      }
    }, scope);

    return () => {
      mm.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Reusable, fail-safe ScrollTrigger animation suite for landing page sections and footer.
 * - Uses a single gsap.matchMedia(scope) instance (no conflicting double-revert).
 * - Uses fromTo() with explicit opacity: 1 destinations and clears inline styles on completion.
 * - Checks if elements are already in/past viewport before hiding them.
 * - Adds a ResizeObserver + safety IntersectionObserver so NO section or footer can ever stay stuck hidden
 *   after dynamic catalog loads, image decodes, or SPA route changes.
 */
export function useScrollReveals(
  scopeRef: RefObject<HTMLElement | null>,
  deps: ReadonlyArray<unknown> = []
) {
  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;

    const allAnimatedNodes: HTMLElement[] = Array.from(
      scope.querySelectorAll<HTMLElement>(
        "[data-gsap='section'], [data-gsap='banner'], [data-gsap='image-reveal'], [data-gsap='footer-reveal']"
      )
    ) as HTMLElement[];
    const gridChildren: HTMLElement[] = [];
    scope.querySelectorAll<HTMLElement>("[data-gsap='stagger-grid']").forEach((grid) => {
      Array.from(grid.children).forEach((child) => {
        if (child instanceof HTMLElement) gridChildren.push(child);
      });
    });

    if (prefersReducedMotion()) {
      forceReveal(allAnimatedNodes);
      forceReveal(gridChildren);
      return;
    }

    const mm = gsap.matchMedia();

    const animateFadeRise = (
      el: HTMLElement,
      opts: { y: number; duration: number; scale?: number; start: string; delay?: number }
    ) => {
      if (isAlreadyInOrPastViewport(el, 0.98)) {
        gsap.fromTo(
          el,
          { opacity: 0.92, y: Math.min(opts.y, 10) },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: Math.min(opts.duration, 0.36),
            ease: EASE_SNAP,
            clearProps: "transform,opacity",
          }
        );
        return;
      }

      gsap.fromTo(
        el,
        { opacity: 0, y: opts.y, scale: opts.scale ?? 1 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: opts.duration,
          delay: opts.delay ?? 0,
          ease: EASE_PREMIUM,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: opts.start,
            once: true,
          },
        }
      );
    };

    // Desktop rich reveals
    mm.add("(min-width: 768px)", () => {
      // Sections
      scope.querySelectorAll<HTMLElement>("[data-gsap='section']").forEach((sec) => {
        animateFadeRise(sec, { y: 20, duration: DUR_REVEAL, start: "top 94%" });
      });

      // Stagger grids (only hide children if the grid itself is below the fold)
      scope.querySelectorAll<HTMLElement>("[data-gsap='stagger-grid']").forEach((grid) => {
        const items = Array.from(grid.children).filter(
          (c): c is HTMLElement => c instanceof HTMLElement
        );
        if (!items.length) return;

        if (isAlreadyInOrPastViewport(grid, 0.98)) {
          forceReveal(items);
          return;
        }

        gsap.fromTo(
          items,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: { amount: 0.28, from: "start" },
            ease: EASE_PREMIUM,
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: grid,
              start: "top 94%",
              once: true,
            },
          }
        );
      });

      // Image reveals — animate subtle scale + opacity without risking permanent clipPath hiding
      scope.querySelectorAll<HTMLElement>("[data-gsap='image-reveal']").forEach((el) => {
        if (isAlreadyInOrPastViewport(el, 0.98)) {
          forceReveal(el);
          return;
        }
        gsap.fromTo(
          el,
          { opacity: 0.01, scale: 1.035 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.65,
            ease: EASE_PREMIUM,
            clearProps: "transform,opacity,clipPath",
            scrollTrigger: {
              trigger: el,
              start: "top 94%",
              once: true,
            },
          }
        );
      });

      // Gentle background media parallax
      scope.querySelectorAll<HTMLElement>("[data-gsap='parallax-media']").forEach((el) => {
        gsap.to(el, {
          yPercent: -6,
          ease: "none",
          scrollTrigger: {
            trigger: el.parentElement || el,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.65,
          },
        });
      });

      // Promotional & newsletter banners
      scope.querySelectorAll<HTMLElement>("[data-gsap='banner']").forEach((banner) => {
        animateFadeRise(banner, { y: 18, scale: 0.99, duration: 0.6, start: "top 94%" });
      });

      // Footer reveal — guaranteed visible the instant even 1px enters viewport
      scope.querySelectorAll<HTMLElement>("[data-gsap='footer-reveal']").forEach((el) => {
        if (isAlreadyInOrPastViewport(el, 1.0)) {
          forceReveal(el);
          return;
        }
        gsap.fromTo(
          el,
          { opacity: 0.01, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            ease: EASE_SNAP,
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: el,
              start: "top bottom",
              once: true,
            },
          }
        );
      });
    }, scope);

    // Mobile streamlined reveals
    mm.add("(max-width: 767px)", () => {
      scope
        .querySelectorAll<HTMLElement>(
          "[data-gsap='section'], [data-gsap='banner'], [data-gsap='footer-reveal']"
        )
        .forEach((el) => {
          animateFadeRise(el, { y: 12, duration: 0.38, start: "top 96%" });
        });
      // Ensure stagger-grid children and image reveals are never hidden on mobile
      forceReveal(gridChildren);
      forceReveal(scope.querySelectorAll<HTMLElement>("[data-gsap='image-reveal']"));
    }, scope);

    // Safety net: IntersectionObserver reveals any element that scrolls into view
    // even if a ScrollTrigger position went stale after dynamic layout changes.
    let safetyIO: IntersectionObserver | null = null;
    const safetyTimers: number[] = [];
    const tracked: HTMLElement[] = [...allAnimatedNodes, ...gridChildren];

    if (typeof window !== "undefined" && "IntersectionObserver" in window && tracked.length) {
      safetyIO = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target as HTMLElement;
            const timerId = window.setTimeout(() => {
              const computed = window.getComputedStyle(target);
              if (parseFloat(computed.opacity) < 0.95) {
                gsap.to(target, {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  duration: 0.3,
                  ease: EASE_SNAP,
                  overwrite: "auto",
                  clearProps: "transform,opacity,clipPath",
                });
              }
            }, 650);
            safetyTimers.push(timerId);
            safetyIO?.unobserve(target);
          });
        },
        { threshold: 0.01, rootMargin: "0px 0px 40px 0px" }
      );
      tracked.forEach((el) => safetyIO?.observe(el));
    }

    // Keep ScrollTrigger positions accurate as images load or page height changes
    let refreshRaf: number | null = null;
    const scheduleRefresh = () => {
      if (refreshRaf !== null) window.cancelAnimationFrame(refreshRaf);
      refreshRaf = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        refreshRaf = null;
      });
    };

    const refreshTimer1 = window.setTimeout(scheduleRefresh, 250);
    const refreshTimer2 = window.setTimeout(scheduleRefresh, 900);

    let ro: ResizeObserver | null = null;
    let roDebounce: number | null = null;
    if (typeof window !== "undefined" && "ResizeObserver" in window) {
      ro = new ResizeObserver(() => {
        if (roDebounce !== null) window.clearTimeout(roDebounce);
        roDebounce = window.setTimeout(scheduleRefresh, 180);
      });
      ro.observe(scope);
    }

    return () => {
      window.clearTimeout(refreshTimer1);
      window.clearTimeout(refreshTimer2);
      if (refreshRaf !== null) window.cancelAnimationFrame(refreshRaf);
      if (roDebounce !== null) window.clearTimeout(roDebounce);
      safetyTimers.forEach((id) => window.clearTimeout(id));
      safetyIO?.disconnect();
      ro?.disconnect();
      mm.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Tactile cart icon pulse when an item is added.
 */
export function animateCartBump(el: HTMLElement | null) {
  if (!el || prefersReducedMotion()) return;
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { scale: 1 },
    {
      scale: 1.18,
      duration: 0.14,
      ease: "power2.out",
      yoyo: true,
      repeat: 1,
      clearProps: "transform",
    }
  );
}

/**
 * Quick heart pop micro-interaction on wishlist toggle.
 */
export function animateHeartPop(el: HTMLElement | null) {
  if (!el || prefersReducedMotion()) return;
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { scale: 0.85 },
    {
      scale: 1.24,
      duration: 0.16,
      ease: "power2.out",
      yoyo: true,
      repeat: 1,
      clearProps: "transform",
    }
  );
}

/**
 * Subtle button rebound when clicking Add to Cart.
 */
export function animateAddButtonPulse(el: HTMLElement | null) {
  if (!el || prefersReducedMotion()) return;
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { scale: 0.96 },
    {
      scale: 1,
      duration: DUR_MICRO,
      ease: "power2.out",
      clearProps: "transform",
    }
  );
}

export { gsap, ScrollTrigger };
