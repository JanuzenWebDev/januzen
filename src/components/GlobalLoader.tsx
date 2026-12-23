import React, { useEffect, useLayoutEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "../lib/animations";
import { JanuzenLogo } from "./Logos";
import { useSeasonal } from "../config/seasonal";

interface GlobalLoaderProps {
  fullScreen?: boolean;
  message?: string;
  progress?: number;
  fadeOut?: boolean;
}

/**
 * Single unified, premium branded loader for JANUZEN.
 * - Light palette: #F8FAFC bg, #172B3A ink, #167D85 primary accent, #E5A34B seasonal highlight
 * - Dark palette:  #171A20 bg, #242932 surface, #F5F5F4 ink, #36A6A0 primary accent, #F0B95E seasonal highlight
 */
export default function GlobalLoader({
  fullScreen = true,
  message,
  progress = 0,
  fadeOut = false,
}: GlobalLoaderProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const sparkleRef = useRef<SVGSVGElement | null>(null);
  const wordmarkRef = useRef<HTMLSpanElement | null>(null);
  const subtitleRef = useRef<HTMLParagraphElement | null>(null);
  const progressWrapRef = useRef<HTMLDivElement | null>(null);
  const { config: seasonal } = useSeasonal();

  const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !fullScreen || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "power3.out", clearProps: "transform,opacity" },
      });

      if (logoWrapRef.current) {
        tl.from(logoWrapRef.current, { opacity: 0, scale: 0.86, y: 8, duration: 0.48 }, 0);
      }

      if (wordmarkRef.current) {
        tl.from(wordmarkRef.current, { opacity: 0, y: 18, duration: 0.45 }, 0.14);
      }

      if (subtitleRef.current) {
        tl.from(subtitleRef.current, { opacity: 0, y: 8, duration: 0.36 }, 0.24);
      }

      if (progressWrapRef.current) {
        tl.from(progressWrapRef.current, { opacity: 0, y: 8, duration: 0.35 }, 0.28);
      }

      if (sparkleRef.current) {
        gsap.fromTo(
          sparkleRef.current,
          { opacity: 0.35, scale: 0.78, rotate: -10 },
          {
            opacity: 1,
            scale: 1.08,
            rotate: 12,
            duration: 1.45,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          }
        );
      }
    }, root);

    return () => ctx.revert();
  }, [fullScreen]);

  // Prevent background scrolling only while active full-screen loader covers the viewport
  useEffect(() => {
    if (!fullScreen || fadeOut) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [fullScreen, fadeOut]);

  if (!fullScreen) {
    // Lightweight inline brand loader for async view chunks / sections
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[300px] w-full flex-col items-center justify-center px-6 py-16 text-center select-none"
      >
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface shadow-sm">
          <JanuzenLogo size={34} />
          {seasonal.christmasMode && (
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="xmas-bulb absolute -right-1.5 -top-1.5 h-3.5 w-3.5 text-[#E5A34B] dark:text-[#F0B95E]"
              fill="currentColor"
            >
              <path d="M10 1L11.8 8.2L19 10L11.8 11.8L10 19L8.2 11.8L1 10L8.2 8.2L10 1Z" />
            </svg>
          )}
        </div>
        <div className="mt-4 h-1 w-28 overflow-hidden rounded-full bg-surface-muted">
          <div className="loader-indeterminate h-full w-1/2 rounded-full bg-[#167D85] dark:bg-[#36A6A0]" />
        </div>
        <p className="mt-3 text-xs font-medium text-muted">{message || "Loading…"}</p>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      id="januzen-global-loader"
      role="status"
      aria-live="polite"
      aria-label="Loading JANUZEN storefront"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 select-none bg-[#F8FAFC] text-[#172B3A] dark:bg-[#171A20] dark:text-[#F5F5F4] transition-opacity duration-400 ease-out ${
        fadeOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Ambient soft glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-72 rounded-full bg-[#167D85]/8 blur-3xl dark:bg-[#36A6A0]/12"
      />
      {seasonal.christmasMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute translate-x-10 -translate-y-10 h-40 w-40 rounded-full bg-[#E5A34B]/12 blur-3xl dark:bg-[#F0B95E]/10"
        />
      )}

      {/* Brand mark with subtle seasonal sparkle */}
      <div
        ref={logoWrapRef}
        className="relative mb-6 flex h-24 w-24 items-center justify-center rounded-3xl border border-[#172B3A]/10 bg-white shadow-[0_14px_40px_rgba(23,43,58,0.08)] dark:border-white/10 dark:bg-[#242932] dark:shadow-[0_16px_44px_rgba(0,0,0,0.42)]"
      >
        <JanuzenLogo size={58} />
        {seasonal.christmasMode && (
          <svg
            ref={sparkleRef}
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute -right-2.5 -top-2.5 h-6 w-6 text-[#E5A34B] dark:text-[#F0B95E] drop-shadow-[0_0_8px_rgba(229,163,75,0.55)]"
            fill="currentColor"
          >
            <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" />
          </svg>
        )}
      </div>

      {/* Masked wordmark reveal */}
      <div className="overflow-hidden">
        <span
          ref={wordmarkRef}
          className="block text-center font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#172B3A] dark:text-[#F5F5F4]"
        >
          Januzen Enterprises LLP
        </span>
      </div>

      <p
        ref={subtitleRef}
        className="mt-2 text-xs font-medium tracking-wide text-[#172B3A]/60 dark:text-[#F5F5F4]/60"
      >
        {seasonal.christmasMode
          ? "JA Stationery · Levra Essentials · Holiday Edition"
          : "JA Stationery · Levra Essentials"}
      </p>

      {/* Thin refined progress track */}
      <div ref={progressWrapRef} className="mt-8 w-full max-w-[220px]">
        <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#172B3A]/10 dark:bg-white/12">
          <div
            className="h-full rounded-full transition-all duration-300 ease-out bg-gradient-to-r from-[#167D85] to-[#E5A34B] dark:from-[#36A6A0] dark:to-[#F0B95E]"
            style={{ width: `${Math.max(8, clampedProgress)}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-[#172B3A]/55 dark:text-[#F5F5F4]/55">
          <span className="truncate">{message || "Preparing storefront"}</span>
          <span className="tabular-nums">{clampedProgress}%</span>
        </div>
      </div>

      <p className="absolute bottom-7 text-[11px] font-medium text-[#172B3A]/45 dark:text-[#F5F5F4]/45">
        © {new Date().getFullYear()} Januzen Enterprises LLP
      </p>
    </div>
  );
}
