import React, { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../../lib/animations";

interface FestiveCursorTrailProps {
  enabled: boolean;
  theme: "light" | "dark";
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
}

export default function FestiveCursorTrail({ enabled, theme }: FestiveCursorTrailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return;
    if (typeof window === "undefined" || !window.matchMedia("(pointer: fine)").matches) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let lastSpawn = 0;
    const sparks: TrailSpark[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const drawSnowStar = (x: number, y: number, r: number, rot: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
      }
      ctx.restore();
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      if (now - lastSpawn < 55) return;
      lastSpawn = now;

      if (sparks.length >= 22) sparks.shift();
      sparks.push({
        x: e.clientX + (Math.random() - 0.5) * 6,
        y: e.clientY + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 0.45,
        vy: 0.45 + Math.random() * 0.45,
        life: 0,
        maxLife: 34 + Math.random() * 18,
        size: 3 + Math.random() * 2.5,
        rotation: Math.random() * Math.PI,
      });
    };

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === "dark";

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += 1;
        s.x += s.vx;
        s.y += s.vy;
        s.rotation += 0.02;

        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }

        const alpha = (1 - s.life / s.maxLife) * (isDark ? 0.6 : 0.42);
        const color = isDark
          ? `rgba(232, 188, 112, ${alpha})`
          : `rgba(36, 91, 122, ${alpha})`;
        drawSnowStar(s.x, s.y, s.size, s.rotation, color);
      }

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("resize", resize);
    };
  }, [enabled]);

  if (!enabled || prefersReducedMotion()) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] hidden md:block"
    />
  );
}
