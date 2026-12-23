import React, { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../../lib/animations";

interface SnowfallCanvasProps {
  enabled: boolean;
  theme: "light" | "dark";
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftPhase: number;
  driftAmp: number;
  alpha: number;
}

export default function SnowfallCanvas({ enabled, theme }: SnowfallCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let paused = document.hidden;

    const getParticleCount = (w: number) => {
      if (w < 640) return 26;
      if (w < 1024) return 46;
      return 74;
    };

    const createFlake = (randomY = true): Snowflake => {
      const r = 1.2 + Math.random() * 2.6;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12,
        r,
        vy: 0.35 + (r / 3.8) * 0.85 + Math.random() * 0.25,
        vx: (Math.random() - 0.5) * 0.22,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.25 + Math.random() * 0.55,
        alpha: 0.35 + Math.random() * 0.5,
      };
    };

    let flakes: Snowflake[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = getParticleCount(width);
      if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(true));
        }
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }
    };

    resize();

    let lastTime = performance.now();

    const tick = (now: number) => {
      if (paused) {
        rafId = requestAnimationFrame(tick);
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 16.667, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      const isDark = themeRef.current === "dark";

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.driftPhase += 0.014 * dt;
        f.x += (f.vx + Math.sin(f.driftPhase) * f.driftAmp * 0.38) * dt;
        f.y += f.vy * dt;

        if (f.y > height + 10) {
          flakes[i] = createFlake(false);
          continue;
        }
        if (f.x < -12) f.x = width + 10;
        if (f.x > width + 12) f.x = -10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);

        if (isDark) {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha * 0.72})`;
          ctx.fill();
        } else {
          // Subtle frosted sky tint so snow reads gracefully on white/light backgrounds
          ctx.fillStyle = `rgba(148, 179, 204, ${f.alpha * 0.42})`;
          ctx.fill();
          if (f.r > 2.2) {
            ctx.beginPath();
            ctx.arc(f.x - f.r * 0.2, f.y - f.r * 0.2, f.r * 0.48, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha * 0.85})`;
            ctx.fill();
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      paused = document.hidden;
    };

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled]);

  if (!enabled || prefersReducedMotion()) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1]"
    />
  );
}
