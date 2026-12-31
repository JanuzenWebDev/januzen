import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, RotateCcw, Zap } from "lucide-react";
import { playSound } from "./sound";
import { getReactionAchievement, MaintenanceBestScores } from "./scores";

interface ReactionTimeGameProps {
  muted: boolean;
  bestScores: MaintenanceBestScores;
  onUpdateBest: (updater: (cur: MaintenanceBestScores) => MaintenanceBestScores) => void;
}

type Phase = "IDLE" | "WAITING" | "GO" | "TOO_EARLY" | "RESULT";

export function ReactionTimeGame({ muted, bestScores, onUpdateBest }: ReactionTimeGameProps) {
  const [phase, setPhase] = useState<Phase>("IDLE");
  const [reactionMs, setReactionMs] = useState<number | null>(null);
  const [newBest, setNewBest] = useState(false);

  const timeoutRef = useRef<number | null>(null);
  const goTimeRef = useRef<number>(0);

  const clearWaitTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearWaitTimer();
  }, [clearWaitTimer]);

  const startRound = useCallback(() => {
    clearWaitTimer();
    setReactionMs(null);
    setNewBest(false);
    setPhase("WAITING");
    playSound("tap", muted);
    const delay = 1500 + Math.random() * 2800;
    timeoutRef.current = window.setTimeout(() => {
      goTimeRef.current = performance.now();
      setPhase("GO");
      playSound("go", muted);
    }, delay);
  }, [clearWaitTimer, muted]);

  const handleInteract = useCallback(() => {
    if (phase === "IDLE" || phase === "RESULT" || phase === "TOO_EARLY") {
      startRound();
      return;
    }
    if (phase === "WAITING") {
      clearWaitTimer();
      setPhase("TOO_EARLY");
      playSound("early", muted);
      return;
    }
    if (phase === "GO") {
      const elapsed = Math.max(1, Math.round(performance.now() - goTimeRef.current));
      setReactionMs(elapsed);
      setPhase("RESULT");
      playSound("point", muted);
      onUpdateBest((cur) => {
        if (cur.reactionMs === null || elapsed < cur.reactionMs) {
          setNewBest(true);
          return { ...cur, reactionMs: elapsed };
        }
        return cur;
      });
    }
  }, [phase, startRound, clearWaitTimer, muted, onUpdateBest]);

  // Allow Space/Enter to trigger reaction cleanly without scrolling the page
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        handleInteract();
      }
    };
    window.addEventListener("keydown", onKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleInteract]);

  const padStyle: React.CSSProperties =
    phase === "GO"
      ? {
          backgroundColor: "#10b981",
          borderColor: "#34d399",
          color: "#031a13",
          boxShadow: "0 0 42px -12px rgba(16, 185, 129, 0.7)",
        }
      : phase === "WAITING"
      ? {
          backgroundColor: "var(--jm-warning-soft)",
          borderColor: "var(--jm-warning)",
          color: "var(--jm-ink)",
        }
      : phase === "TOO_EARLY"
      ? {
          backgroundColor: "var(--jm-danger-soft)",
          borderColor: "var(--jm-danger)",
          color: "var(--jm-ink)",
        }
      : {
          backgroundColor: "var(--jm-surface-muted)",
          borderColor: "var(--jm-border-strong)",
          color: "var(--jm-ink)",
        };

  return (
    <div className="flex flex-col items-center gap-5">
      <div
        className="flex w-full max-w-[460px] items-center justify-between border-b pb-3"
        style={{ borderColor: "var(--jm-border)" }}
      >
        <div className="flex items-center gap-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Last
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-ink)" }}>
              {reactionMs !== null ? `${reactionMs} ms` : "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Best
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-accent)" }}>
              {bestScores.reactionMs !== null ? `${bestScores.reactionMs} ms` : "—"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={startRound}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors hover:border-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border)",
            color: "var(--jm-ink)",
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Try Again
        </button>
      </div>

      <button
        type="button"
        onClick={handleInteract}
        aria-live="polite"
        style={padStyle}
        className="flex min-h-[260px] w-full max-w-[460px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 px-6 py-10 text-center transition-colors duration-150 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        {phase === "IDLE" && (
          <>
            <span
              className="flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ backgroundColor: "var(--jm-accent-soft)", color: "var(--jm-accent)" }}
            >
              <Zap className="h-7 w-7" />
            </span>
            <h4 className="font-display text-2xl font-bold">Tap or Press Space</h4>
            <p className="max-w-xs text-sm" style={{ color: "var(--jm-muted)" }}>
              Wait until this panel turns green and reads &ldquo;Click now,&rdquo; then react as quickly as possible.
            </p>
          </>
        )}

        {phase === "WAITING" && (
          <>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] opacity-80">
              Stand By
            </p>
            <h4 className="font-display text-2xl font-bold">Wait for green...</h4>
            <p className="text-sm opacity-75">Hold steady — do not click early.</p>
          </>
        )}

        {phase === "GO" && (
          <>
            <Zap className="h-11 w-11" />
            <h4 className="font-display text-3xl font-extrabold tracking-tight">CLICK NOW!</h4>
            <p className="text-sm font-medium opacity-85">Tap anywhere on this pad or press Space.</p>
          </>
        )}

        {phase === "TOO_EARLY" && (
          <>
            <AlertCircle className="h-10 w-10" style={{ color: "var(--jm-danger)" }} />
            <h4 className="font-display text-2xl font-bold">Too Soon</h4>
            <p className="max-w-xs text-sm" style={{ color: "var(--jm-muted)" }}>
              You tapped before the signal turned green. Click to start another round.
            </p>
          </>
        )}

        {phase === "RESULT" && reactionMs !== null && (
          <>
            <p
              className="font-mono text-xs font-semibold uppercase tracking-widest"
              style={{ color: newBest ? "var(--jm-accent-cyan)" : "var(--jm-muted)" }}
            >
              {newBest ? "New Personal Best" : "Reaction Recorded"}
            </p>
            <h4 className="font-display text-5xl font-extrabold tabular-nums">{reactionMs} ms</h4>
            <p className="max-w-xs text-sm" style={{ color: "var(--jm-muted)" }}>
              {getReactionAchievement(reactionMs)}
            </p>
            <span
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold"
              style={{ color: "var(--jm-accent)" }}
            >
              <RotateCcw className="h-4 w-4" />
              Click to test again
            </span>
          </>
        )}
      </button>
    </div>
  );
}
