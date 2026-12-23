import React, { useEffect, useState } from "react";
import { SeasonalBadgeType } from "../../types";

interface BulbSpec {
  id: number;
  xPct: number;
  yPx: number;
  angleDeg: number;
  color: string;
  glow: string;
  duration: number;
  delay: number;
}

/**
 * Computes evenly spaced bulbs mathematically along a single continuous,
 * symmetrical shallow quadratic Bezier wire:
 *   P0 = (0, yEnd), P1 = (50, yCtrl), P2 = (100, yEnd)
 * Ensuring zero misalignment, crisp circular bulbs, and clean scaling across
 * every viewport from 320px to 1920px.
 */
function buildGarlandBulbs(count: number, yEnd: number, yCtrl: number): BulbSpec[] {
  const palette = [
    { color: "#E8BC70", glow: "rgba(232, 188, 112, 0.55)" }, // Warm gold
    { color: "#C83E46", glow: "rgba(200, 62, 70, 0.45)" },   // Christmas red
    { color: "#176B50", glow: "rgba(23, 107, 80, 0.45)" },   // Evergreen
    { color: "#E8BC70", glow: "rgba(232, 188, 112, 0.55)" }, // Warm gold
  ];

  const bulbs: BulbSpec[] = [];
  for (let i = 0; i < count; i++) {
    // Symmetric inset from left/right ends so bulbs never clip viewport edges
    const t = 0.055 + (i / (count - 1)) * 0.89;
    const inv = 1 - t;
    const xPct = inv * inv * 0 + 2 * inv * t * 50 + t * t * 100;
    const yPx = inv * inv * yEnd + 2 * inv * t * yCtrl + t * t * yEnd;

    // Gentle plumb-weighted tilt aligned subtly with wire slope
    const slope = (2 * (1 - t) * (yCtrl - yEnd) + 2 * t * (yEnd - yCtrl)) / 100;
    const angleDeg = Math.max(-8, Math.min(8, Math.atan(slope) * (180 / Math.PI) * 0.4));

    const tone = palette[i % palette.length];
    bulbs.push({
      id: i,
      xPct,
      yPx,
      angleDeg,
      color: tone.color,
      glow: tone.glow,
      duration: 2.8 + (i % 4) * 0.55,
      delay: ((i * 0.37) % 2.4),
    });
  }
  return bulbs;
}

/**
 * Symmetrical, mathematically aligned horizontal Christmas light garland.
 * Stays inside the page content container and renders crisp, undistorted bulbs
 * attached squarely to the continuous curved wire.
 */
export function FestiveStringLights({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const [bulbCount, setBulbCount] = useState<number>(() => {
    if (typeof window === "undefined") return 13;
    if (window.innerWidth < 640) return 7;
    if (window.innerWidth < 1024) return 11;
    return 15;
  });

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      if (w < 640) setBulbCount(7);
      else if (w < 1024) setBulbCount(11);
      else setBulbCount(15);
    };
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  const height = compact ? 30 : 38;
  const yEnd = 6;
  const yMid = compact ? 15 : 21;
  // For quadratic Bezier passing through (50, yMid) at t=0.5: yCtrl = 2*yMid - yEnd
  const yCtrl = 2 * yMid - yEnd;
  const bulbs = React.useMemo(
    () => buildGarlandBulbs(bulbCount, yEnd, yCtrl),
    [bulbCount, yEnd, yCtrl]
  );

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 select-none ${className}`}
    >
      <div className="relative w-full" style={{ height: `${height}px` }}>
        {/* Single continuous symmetrical wire (non-scaling stroke keeps line crisp at all widths) */}
        <svg
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          fill="none"
        >
          <path
            d={`M 0 ${yEnd} Q 50 ${yCtrl} 100 ${yEnd}`}
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Crisp undistorted socket + glowing bulb mounted directly on the wire coordinate */}
        {bulbs.map((b) => (
          <div
            key={b.id}
            className="absolute flex flex-col items-center"
            style={{
              left: `${b.xPct}%`,
              top: `${b.yPx}px`,
              transform: `translate(-50%, -1px) rotate(${b.angleDeg}deg)`,
              transformOrigin: "top center",
            }}
          >
            {/* Socket cap attached directly to wire */}
            <span className="block h-[5px] w-[5px] rounded-[1px] bg-ink/40 dark:bg-white/35" />
            {/* Bulb glass */}
            <span
              className="xmas-bulb-node block h-[9px] w-[7px] rounded-full sm:h-[10px] sm:w-[8px]"
              style={{
                backgroundColor: b.color,
                boxShadow: `0 0 8px 1px ${b.glow}`,
                animationDuration: `${b.duration}s`,
                animationDelay: `${b.delay}s`,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Understated botanical evergreen sprig accent for holiday headings and cards.
 */
export function EvergreenSprig({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 24"
      fill="none"
      className={`inline-block shrink-0 ${className}`}
    >
      <path
        d="M4 18C14 14 26 10 42 7"
        stroke="var(--xmas-green)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 15L9 9M17 13L15 7M23 11L21 5M29 9.5L28 4M35 8L34 3.5"
        stroke="var(--xmas-green)"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M13 15L15 20M19 13L22 18M25 11L28 16M31 9.5L34 14"
        stroke="var(--xmas-green)"
        strokeOpacity="0.85"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="9.5" cy="14" r="2.1" fill="var(--xmas-red)" />
      <circle cx="13.2" cy="17.5" r="1.8" fill="var(--xmas-red)" />
      <circle cx="10.2" cy="17.8" r="1.4" fill="var(--xmas-gold)" />
    </svg>
  );
}

/**
 * Subtle four-point star horizontal divider.
 */
export function HolidayStarDivider({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex items-center gap-3 ${className}`}>
      <span className="h-px flex-1 bg-line" />
      <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" fill="var(--xmas-gold)">
        <path d="M10 1L11.9 8.1L19 10L11.9 11.9L10 19L8.1 11.9L1 10L8.1 8.1L10 1Z" />
      </svg>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/**
 * Quiet, refined holiday tag rendered selectively on product cards.
 */
export function SeasonalBadgeTag({
  badge,
  className = "",
}: {
  badge: SeasonalBadgeType;
  className?: string;
}) {
  if (!badge) return null;

  const tone =
    badge === "Christmas Pick"
      ? "bg-xmas-red text-white"
      : badge === "Holiday Special"
        ? "bg-xmas-green text-white"
        : badge === "Perfect Gift"
          ? "bg-xmas-gold text-[#182A3A]"
          : "bg-primary text-primary-fg";

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold tracking-wide whitespace-nowrap shadow-xs ${tone} ${className}`}
    >
      {badge}
    </span>
  );
}
