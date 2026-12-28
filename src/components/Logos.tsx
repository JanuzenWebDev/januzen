import React from "react";

interface LogoProps {
  className?: string;
  size?: number | string;
}

function resolveLogoSize(size: number | string): { css: number | string; num: number } {
  if (typeof size === "number") {
    return { css: size, num: size };
  }
  const trimmed = String(size).trim();
  if (/^\d+(\.\d+)?(px|rem|em|%|vw|vh)$/.test(trimmed)) {
    return { css: trimmed, num: parseInt(trimmed, 10) || 40 };
  }
  const presets: Record<string, number> = { xs: 28, sm: 36, md: 44, lg: 56, xl: 72 };
  const mapped = presets[trimmed.toLowerCase()] || parseInt(trimmed, 10) || 40;
  return { css: mapped, num: mapped };
}

export function JanuzenLogo({ className = "", size = 40 }: LogoProps) {
  const [imgError, setImgError] = React.useState(false);
  const { css: cssSize, num: sizeNum } = resolveLogoSize(size);

  if (imgError) {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-lg bg-primary text-primary-fg font-display font-extrabold ${className}`}
        style={{ width: sizeNum, height: sizeNum, fontSize: Math.max(12, sizeNum * 0.4) }}
      >
        J
      </div>
    );
  }

  return (
    <img
      src="/logo.png"
      alt="Januzen Enterprises LLP Logo"
      onError={() => setImgError(true)}
      className={`inline-block object-contain transition-transform duration-200 ${className}`}
      style={{ width: cssSize, height: cssSize }}
    />
  );
}

export function JaStationeryLogo({ className = "", size = 40 }: LogoProps) {
  const [imgError, setImgError] = React.useState(false);
  const { css: cssSize, num: sizeNum } = resolveLogoSize(size);

  if (imgError) {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-lg bg-primary text-primary-fg font-display font-bold ${className}`}
        style={{ width: sizeNum, height: sizeNum, fontSize: Math.max(11, sizeNum * 0.34) }}
      >
        JA
      </div>
    );
  }

  return (
    <img
      src="/ja_stationery.png"
      alt="JA Stationery Logo"
      onError={() => setImgError(true)}
      className={`inline-block object-contain transition-transform duration-200 ${className}`}
      style={{ width: cssSize, height: cssSize }}
    />
  );
}

export function LevraLogo({ className = "", size = 40 }: LogoProps) {
  const [imgError, setImgError] = React.useState(false);
  const { css: cssSize, num: sizeNum } = resolveLogoSize(size);

  if (imgError) {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-lg bg-accent text-[#182A3A] font-display font-bold ${className}`}
        style={{ width: sizeNum, height: sizeNum, fontSize: Math.max(12, sizeNum * 0.4) }}
      >
        L
      </div>
    );
  }

  return (
    <img
      src="/levra.png"
      alt="Levra Essentials Logo"
      onError={() => setImgError(true)}
      className={`inline-block object-contain transition-transform duration-200 ${className}`}
      style={{ width: cssSize, height: cssSize }}
    />
  );
}
