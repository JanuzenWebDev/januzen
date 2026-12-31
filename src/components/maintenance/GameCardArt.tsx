import React from "react";

interface GameCardArtProps {
  gameId: "snake" | "memory" | "reaction" | "click";
}

export function GameCardArt({ gameId }: GameCardArtProps) {
  if (gameId === "snake") {
    return (
      <svg viewBox="0 0 240 112" fill="none" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="jmSnakeBody" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        {/* Subtle grid */}
        {[24, 48, 72, 96, 120, 144, 168, 192, 216].map((x) => (
          <line key={x} x1={x} y1="12" x2={x} y2="100" stroke="var(--jm-border)" strokeWidth="0.7" opacity="0.55" />
        ))}
        {[28, 56, 84].map((y) => (
          <line key={y} x1="16" y1={y} x2="224" y2={y} stroke="var(--jm-border)" strokeWidth="0.7" opacity="0.55" />
        ))}
        {/* Snake path */}
        <path
          d="M 48 80 H 96 V 44 H 148 V 68 H 166"
          stroke="url(#jmSnakeBody)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="171" cy="68" r="2" fill="#04101f" />
        {/* Target orb */}
        <circle cx="198" cy="40" r="11" fill="#22d3ee" opacity="0.16" />
        <circle cx="198" cy="40" r="6" fill="#22d3ee" />
        <circle cx="196" cy="38" r="1.8" fill="#ffffff" opacity="0.75" />
      </svg>
    );
  }

  if (gameId === "memory") {
    return (
      <svg viewBox="0 0 240 112" fill="none" className="h-full w-full" aria-hidden="true">
        {/* Back pair */}
        <rect x="34" y="20" width="44" height="58" rx="9" fill="var(--jm-surface-muted)" stroke="var(--jm-border)" strokeWidth="1.2" transform="rotate(-6 56 49)" />
        <rect x="162" y="24" width="44" height="58" rx="9" fill="var(--jm-surface-muted)" stroke="var(--jm-border)" strokeWidth="1.2" transform="rotate(6 184 53)" />
        {/* Highlighted matched pair */}
        <rect x="74" y="24" width="44" height="60" rx="10" fill="rgba(59,130,246,0.16)" stroke="#38bdf8" strokeWidth="1.5" />
        <rect x="122" y="24" width="44" height="60" rx="10" fill="rgba(34,211,238,0.16)" stroke="#22d3ee" strokeWidth="1.5" />
        {/* Matched geometric icons */}
        <path d="M96 43 L105 54 L96 65 L87 54 Z" stroke="#38bdf8" strokeWidth="1.8" fill="rgba(56,189,248,0.25)" />
        <path d="M144 43 L153 54 L144 65 L135 54 Z" stroke="#22d3ee" strokeWidth="1.8" fill="rgba(34,211,238,0.25)" />
        {/* Connecting match spark */}
        <line x1="118" y1="54" x2="122" y2="54" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (gameId === "reaction") {
    return (
      <svg viewBox="0 0 240 112" fill="none" className="h-full w-full" aria-hidden="true">
        {/* Expanding radar rings */}
        <circle cx="120" cy="56" r="44" stroke="var(--jm-border)" strokeWidth="1" strokeDasharray="3 5" />
        <circle cx="120" cy="56" r="30" stroke="#22d3ee" strokeWidth="1.2" opacity="0.45" />
        <circle cx="120" cy="56" r="18" fill="rgba(16,185,129,0.2)" stroke="#10b981" strokeWidth="1.6" />
        {/* Lightning glyph */}
        <path
          d="M122 44 L112 58 H120 L118 68 L128 54 H120 Z"
          fill="#10b981"
        />
        {/* Pulse tick baseline */}
        <path
          d="M22 76 H66 L76 58 L84 82 L94 72 H102 M138 72 H148 L156 62 L164 80 L174 76 H218"
          stroke="#38bdf8"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.45"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 112" fill="none" className="h-full w-full" aria-hidden="true">
      {/* Concentric ripple */}
      <circle cx="120" cy="56" r="42" stroke="var(--jm-border)" strokeWidth="1" opacity="0.65" />
      <circle cx="120" cy="56" r="29" stroke="#3b82f6" strokeWidth="1.5" opacity="0.48" />
      <circle cx="120" cy="56" r="16" fill="rgba(56,189,248,0.22)" stroke="#22d3ee" strokeWidth="1.8" />
      {/* Cursor pointer */}
      <path
        d="M122 54 L137 64 L129 66 L133 74 L129 76 L125 68 L120 73 Z"
        fill="var(--jm-ink)"
        stroke="var(--jm-bg)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Countdown ticks */}
      <path d="M120 14 A 42 42 0 0 1 162 56" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
