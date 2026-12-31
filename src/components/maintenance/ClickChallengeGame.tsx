import React, { useCallback, useEffect, useRef, useState } from "react";
import { MousePointerClick, RotateCcw } from "lucide-react";
import { playSound } from "./sound";
import { getClickAchievement, MaintenanceBestScores } from "./scores";

interface ClickChallengeGameProps {
  muted: boolean;
  bestScores: MaintenanceBestScores;
  onUpdateBest: (updater: (cur: MaintenanceBestScores) => MaintenanceBestScores) => void;
}

const DURATION_MS = 10000;
const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
type Phase = "IDLE" | "ACTIVE" | "DONE";

export function ClickChallengeGame({ muted, bestScores, onUpdateBest }: ClickChallengeGameProps) {
  const [phase, setPhase] = useState<Phase>("IDLE");
  const [clicks, setClicks] = useState(0);
  const [remainingMs, setRemainingMs] = useState(DURATION_MS);
  const [newBest, setNewBest] = useState(false);

  const clicksRef = useRef(0);
  const endTimeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const mutedRef = useRef(muted);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopTimer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopTimer();
  }, [stopTimer]);

  const finishRound = useCallback(() => {
    stopTimer();
    setRemainingMs(0);
    setPhase("DONE");
    playSound("win", mutedRef.current);
    onUpdateBest((cur) => {
      if (clicksRef.current > cur.clickCount) {
        setNewBest(true);
        return { ...cur, clickCount: clicksRef.current };
      }
      return cur;
    });
  }, [stopTimer, onUpdateBest]);

  const tick = useCallback(() => {
    const left = Math.max(0, endTimeRef.current - performance.now());
    setRemainingMs(left);
    if (left <= 0) {
      finishRound();
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [finishRound]);

  const reset = useCallback(() => {
    stopTimer();
    clicksRef.current = 0;
    setClicks(0);
    setRemainingMs(DURATION_MS);
    setNewBest(false);
    setPhase("IDLE");
    playSound("tap", mutedRef.current);
  }, [stopTimer]);

  const handleTargetClick = () => {
    if (phase === "DONE") return;
    if (phase === "IDLE") {
      clicksRef.current = 1;
      setClicks(1);
      setNewBest(false);
      setPhase("ACTIVE");
      endTimeRef.current = performance.now() + DURATION_MS;
      playSound("tap", muted);
      rafRef.current = requestAnimationFrame(tick);
      return;
    }
    clicksRef.current += 1;
    setClicks(clicksRef.current);
    playSound("flip", muted);
  };

  const elapsedSec = Math.max(0.1, (DURATION_MS - remainingMs) / 1000);
  const cps = phase === "IDLE" ? 0 : clicks / (phase === "DONE" ? 10 : elapsedSec);
  const fractionLeft = Math.max(0, remainingMs / DURATION_MS);
  const dashOffset = RING_CIRCUMFERENCE * (1 - fractionLeft);

  return (
    <div className="flex flex-col items-center gap-6">
      <div
        className="flex w-full max-w-[460px] flex-wrap items-center justify-between gap-4 border-b pb-3"
        style={{ borderColor: "var(--jm-border)" }}
      >
        <div className="flex items-center gap-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Clicks
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-ink)" }}>
              {clicks}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Time Left
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-ink)" }}>
              {(remainingMs / 1000).toFixed(1)}s
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Best
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-accent)" }}>
              {bestScores.clickCount}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors hover:border-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border)",
            color: "var(--jm-ink)",
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {phase !== "DONE" ? (
        <div className="relative flex h-[228px] w-[228px] items-center justify-center">
          <svg
            viewBox="0 0 200 200"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="100"
              cy="100"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--jm-border)"
              strokeWidth="6"
            />
            <circle
              cx="100"
              cy="100"
              r={RING_RADIUS}
              fill="none"
              stroke="url(#jmClickRingGrad)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
            <defs>
              <linearGradient id="jmClickRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#3b82f6" />
              </linearGradient>
            </defs>
          </svg>

          <button
            type="button"
            onClick={handleTargetClick}
            className="group flex h-[176px] w-[176px] cursor-pointer select-none flex-col items-center justify-center gap-1.5 rounded-full border-2 text-center transition-transform duration-75 hover:scale-[1.02] active:scale-[0.94] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            style={{
              backgroundColor: "var(--jm-surface-muted)",
              borderColor: "var(--jm-border-strong)",
              boxShadow: "0 0 38px -14px var(--jm-glow-blue)",
              color: "var(--jm-ink)",
            }}
          >
            <MousePointerClick
              className="h-7 w-7 transition-transform duration-100 group-active:scale-90"
              style={{ color: "var(--jm-accent)" }}
            />
            <span className="font-display text-2xl font-extrabold tabular-nums">
              {phase === "IDLE" ? "Start" : clicks}
            </span>
            <span className="text-[11px] font-medium tabular-nums" style={{ color: "var(--jm-muted)" }}>
              {phase === "IDLE" ? "10s Sprint" : `${cps.toFixed(1)} taps/sec`}
            </span>
          </button>
        </div>
      ) : (
        <div
          className="flex w-full max-w-[460px] flex-col items-center gap-3 rounded-2xl border p-8 text-center"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border-strong)",
          }}
        >
          <p
            className="font-mono text-xs font-semibold uppercase tracking-widest"
            style={{ color: newBest ? "var(--jm-accent-cyan)" : "var(--jm-muted)" }}
          >
            {newBest ? "New Personal Best" : "Sprint Complete"}
          </p>
          <h4 className="font-display text-5xl font-extrabold tabular-nums" style={{ color: "var(--jm-ink)" }}>
            {clicks}
          </h4>
          <p className="font-mono text-xs tabular-nums" style={{ color: "var(--jm-muted)" }}>
            {clicks} clicks in 10 seconds · {cps.toFixed(1)} clicks/sec
          </p>
          <p className="max-w-xs text-sm" style={{ color: "var(--jm-muted)" }}>
            {getClickAchievement(clicks)}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            style={{ color: "#04101f" }}
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
        </div>
      )}

      {phase !== "DONE" && (
        <p className="text-center text-xs" style={{ color: "var(--jm-muted)" }}>
          {phase === "IDLE"
            ? "The 10-second countdown begins on your very first tap."
            : "Keep tapping as fast as you can!"}
        </p>
      )}
    </div>
  );
}
