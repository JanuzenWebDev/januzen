import React, { useEffect, useRef } from "react";
import { BookOpen, Home, Package, Search, ShoppingBag, Sparkles } from "lucide-react";
import { JanuzenLogo } from "../Logos";

export function EcosystemVisual() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const layer = parallaxRef.current;
    if (!stage || !layer) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarse =
      window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (prefersReduced || isCoarse) return;

    let rafId = 0;
    const handleMove = (e: MouseEvent) => {
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const tx = Math.max(-1, Math.min(1, nx)) * 6;
      const ty = Math.max(-1, Math.min(1, ny)) * 6;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        layer.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      });
    };
    const handleLeave = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        layer.style.transform = "translate3d(0, 0, 0)";
      });
    };

    stage.addEventListener("mousemove", handleMove);
    stage.addEventListener("mouseleave", handleLeave);
    return () => {
      cancelAnimationFrame(rafId);
      stage.removeEventListener("mousemove", handleMove);
      stage.removeEventListener("mouseleave", handleLeave);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className="relative mx-auto aspect-square w-full max-w-[330px] select-none sm:max-w-[430px] lg:max-w-[490px]"
      aria-label="Animated visualization of the upgraded JANUZEN digital ecosystem"
      role="img"
    >
      {/* Subtle radial core glow behind hub */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[64%] w-[64%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-90 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, var(--jm-glow-blue) 0%, var(--jm-glow-cyan) 48%, transparent 74%)",
        }}
      />

      {/* Precision SVG architecture: orbits, connecting paths & orbiting particles */}
      <svg
        viewBox="0 0 480 480"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="jmArcCyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="jmLineGlow" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* Static structural rings */}
        <circle cx="240" cy="240" r="88" stroke="var(--jm-border)" strokeWidth="1" />
        <circle cx="240" cy="240" r="142" stroke="var(--jm-border)" strokeWidth="1" strokeDasharray="3 6" />
        <circle cx="240" cy="240" r="196" stroke="var(--jm-border)" strokeWidth="1" opacity="0.65" />

        {/* Crosshair architectural axes */}
        <line x1="240" y1="34" x2="240" y2="446" stroke="var(--jm-border)" strokeWidth="1" opacity="0.35" />
        <line x1="34" y1="240" x2="446" y2="240" stroke="var(--jm-border)" strokeWidth="1" opacity="0.35" />

        {/* Connecting data pathways from 4 ecosystem panels to core */}
        <path
          d="M118 118 Q174 148 206 206"
          stroke="url(#jmLineGlow)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
          className="jm-dash-flow"
        />
        <path
          d="M362 118 Q306 148 274 206"
          stroke="url(#jmLineGlow)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
          className="jm-dash-flow"
        />
        <path
          d="M118 362 Q174 332 206 274"
          stroke="url(#jmLineGlow)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
          className="jm-dash-flow"
        />
        <path
          d="M362 362 Q306 332 274 274"
          stroke="url(#jmLineGlow)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
          className="jm-dash-flow"
        />

        {/* Rotating orbital arc + particles (outer ring) */}
        <g className="jm-orbit-slow" style={{ transformOrigin: "240px 240px" }}>
          <path
            d="M 240 44 A 196 196 0 0 1 421 164"
            stroke="url(#jmArcCyan)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="240" cy="44" r="4" fill="#22d3ee" />
          <circle cx="436" cy="240" r="3" fill="#3b82f6" opacity="0.85" />
          <circle cx="96" cy="374" r="2.5" fill="#38bdf8" opacity="0.7" />
        </g>

        {/* Counter-rotating inner orbital arc + particles */}
        <g className="jm-orbit-reverse" style={{ transformOrigin: "240px 240px" }}>
          <path
            d="M 240 98 A 142 142 0 0 1 368 180"
            stroke="#38bdf8"
            strokeWidth="1.75"
            strokeLinecap="round"
            opacity="0.7"
          />
          <circle cx="240" cy="382" r="3.5" fill="#38bdf8" />
          <circle cx="110" cy="182" r="2.5" fill="#60a5fa" opacity="0.9" />
        </g>
      </svg>

      {/* Central JANUZEN Brand Core */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
        <div
          className="relative flex h-[96px] w-[96px] items-center justify-center rounded-2xl border p-2.5 backdrop-blur-xl sm:h-[118px] sm:w-[118px] sm:rounded-3xl"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-strong)",
            boxShadow: "0 0 42px -10px var(--jm-glow-blue), var(--jm-shadow)",
          }}
        >
          {/* Crisp light pad so the original navy JANUZEN emblem stays sharp in both themes */}
          <div className="flex h-full w-full items-center justify-center rounded-xl bg-white p-2 shadow-inner sm:rounded-2xl">
            <JanuzenLogo size="100%" className="h-full w-full object-contain" />
          </div>
          {/* Corner micro-ticks */}
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: "var(--jm-accent-cyan)", boxShadow: "0 0 10px var(--jm-accent-cyan)" }}
          />
        </div>
      </div>

      {/* Layered Floating Ecosystem Panels with gentle pointer parallax */}
      <div
        ref={parallaxRef}
        className="pointer-events-none absolute inset-0 z-20 transition-transform duration-300 ease-out"
      >
        {/* Top-left: JA Stationery product card */}
        <div className="jm-float-1 absolute left-[2%] top-[7%] w-[41%] max-w-[174px] sm:left-[1%] sm:top-[8%]">
          <div
            className="rounded-xl border p-2.5 backdrop-blur-xl sm:rounded-2xl sm:p-3.5"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border)",
              boxShadow: "var(--jm-card-shadow)",
            }}
          >
            <div className="flex items-center gap-2">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8"
                style={{ backgroundColor: "var(--jm-accent-soft)", color: "var(--jm-accent)" }}
              >
                <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-[11px] font-bold sm:text-xs" style={{ color: "var(--jm-ink)" }}>
                  JA Stationery
                </p>
                <p className="truncate text-[9px] sm:text-[10px]" style={{ color: "var(--jm-muted)" }}>
                  Curated Deskcraft
                </p>
              </div>
            </div>
            <div className="mt-2.5 space-y-1.5 sm:mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--jm-surface-muted)" }}>
                <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-sky-400 to-blue-500" />
              </div>
              <div className="h-1.5 w-2/3 rounded-full" style={{ backgroundColor: "var(--jm-surface-muted)" }} />
            </div>
          </div>
        </div>

        {/* Top-right: Levra Essentials card */}
        <div className="jm-float-2 absolute right-[2%] top-[10%] w-[40%] max-w-[168px] sm:right-[1%] sm:top-[12%]">
          <div
            className="rounded-xl border p-2.5 backdrop-blur-xl sm:rounded-2xl sm:p-3.5"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border)",
              boxShadow: "var(--jm-card-shadow)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg sm:h-8 sm:w-8"
                style={{ backgroundColor: "rgba(34, 211, 238, 0.14)", color: "var(--jm-accent-cyan)" }}
              >
                <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
              <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--jm-accent)" }} />
            </div>
            <p className="mt-2 truncate font-display text-[11px] font-bold sm:mt-2.5 sm:text-xs" style={{ color: "var(--jm-ink)" }}>
              Levra Essentials
            </p>
            <p className="text-[9px] sm:text-[10px]" style={{ color: "var(--jm-muted)" }}>
              Home &amp; Everyday Living
            </p>
          </div>
        </div>

        {/* Bottom-left: Smart Discovery / Storefront motif */}
        <div className="jm-float-3 absolute bottom-[10%] left-[2%] w-[42%] max-w-[178px] sm:bottom-[12%] sm:left-[2%]">
          <div
            className="rounded-xl border p-2.5 backdrop-blur-xl sm:rounded-2xl sm:p-3.5"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border)",
              boxShadow: "var(--jm-card-shadow)",
            }}
          >
            <div
              className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5"
              style={{
                backgroundColor: "var(--jm-surface-muted)",
                borderColor: "var(--jm-border)",
              }}
            >
              <Search className="h-3 w-3 shrink-0" style={{ color: "var(--jm-accent)" }} />
              <span className="truncate text-[9px] font-medium sm:text-[10px]" style={{ color: "var(--jm-muted)" }}>
                Seamless Discovery
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <div className="h-5 rounded-md sm:h-6" style={{ backgroundColor: "var(--jm-accent-soft)" }} />
              <div className="h-5 rounded-md sm:h-6" style={{ backgroundColor: "var(--jm-surface-muted)" }} />
              <div className="h-5 rounded-md sm:h-6" style={{ backgroundColor: "rgba(59, 130, 246, 0.16)" }} />
            </div>
          </div>
        </div>

        {/* Bottom-right: Shopping Bag / Express Package motif */}
        <div className="jm-float-4 absolute bottom-[7%] right-[2%] w-[40%] max-w-[168px] sm:bottom-[9%] sm:right-[1%]">
          <div
            className="rounded-xl border p-2.5 backdrop-blur-xl sm:rounded-2xl sm:p-3.5"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border)",
              boxShadow: "var(--jm-card-shadow)",
            }}
          >
            <div className="flex items-center gap-2">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8"
                style={{ backgroundColor: "rgba(59, 130, 246, 0.16)", color: "var(--jm-accent-blue)" }}
              >
                <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8"
                style={{ backgroundColor: "var(--jm-success-soft)", color: "var(--jm-success)" }}
              >
                <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-[11px] font-bold sm:mt-2.5 sm:text-xs" style={{ color: "var(--jm-ink)" }}>
              Reimagined Store
            </p>
            <p className="text-[9px] sm:text-[10px]" style={{ color: "var(--jm-muted)" }}>
              Faster shop &amp; track
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
