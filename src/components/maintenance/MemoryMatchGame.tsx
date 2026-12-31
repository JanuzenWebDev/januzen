import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  Compass,
  Home,
  Layers,
  Package,
  PenTool,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { playSound } from "./sound";
import { getMemoryAchievement, MaintenanceBestScores } from "./scores";

interface MemoryMatchGameProps {
  muted: boolean;
  bestScores: MaintenanceBestScores;
  onUpdateBest: (updater: (cur: MaintenanceBestScores) => MaintenanceBestScores) => void;
}

interface CardItem {
  id: string;
  symbolKey: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  matched: boolean;
}

const SYMBOLS = [
  { key: "notebook", label: "Notebook", Icon: BookOpen },
  { key: "pen", label: "Fountain Pen", Icon: PenTool },
  { key: "parcel", label: "Parcel", Icon: Package },
  { key: "home", label: "Home Living", Icon: Home },
  { key: "layers", label: "Paper Stack", Icon: Layers },
  { key: "compass", label: "Drafting Compass", Icon: Compass },
  { key: "spark", label: "Clean Essentials", Icon: Sparkles },
  { key: "award", label: "Trusted Craft", Icon: Award },
];

function createDeck(): CardItem[] {
  const deck: CardItem[] = [];
  SYMBOLS.forEach((sym) => {
    deck.push({ id: `${sym.key}-a`, symbolKey: sym.key, label: sym.label, Icon: sym.Icon, matched: false });
    deck.push({ id: `${sym.key}-b`, symbolKey: sym.key, label: sym.label, Icon: sym.Icon, matched: false });
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function MemoryMatchGame({ muted, bestScores, onUpdateBest }: MemoryMatchGameProps) {
  const [cards, setCards] = useState<CardItem[]>(() => createDeck());
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const lockRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const flipBackTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!started || won) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [started, won]);

  useEffect(() => {
    return () => {
      if (flipBackTimeoutRef.current) window.clearTimeout(flipBackTimeoutRef.current);
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const restart = useCallback(() => {
    if (flipBackTimeoutRef.current) {
      window.clearTimeout(flipBackTimeoutRef.current);
      flipBackTimeoutRef.current = null;
    }
    lockRef.current = false;
    setCards(createDeck());
    setFlippedIds([]);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setWon(false);
    setNewBest(false);
    playSound("tap", muted);
  }, [muted]);

  const handleFlip = (cardId: string) => {
    if (lockRef.current || won) return;
    if (flippedIds.includes(cardId)) return;
    const target = cards.find((c) => c.id === cardId);
    if (!target || target.matched) return;

    if (!started) setStarted(true);
    playSound("flip", muted);

    const nextFlipped = [...flippedIds, cardId];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = cards.find((c) => c.id === nextFlipped[0]);
      if (first && first.symbolKey === target.symbolKey) {
        playSound("match", muted);
        const updated = cards.map((c) =>
          c.symbolKey === target.symbolKey ? { ...c, matched: true } : c
        );
        setCards(updated);
        setFlippedIds([]);
        if (updated.every((c) => c.matched)) {
          setWon(true);
          playSound("win", muted);
          onUpdateBest((cur) => {
            const betterMoves = cur.memoryMoves === null || nextMoves < cur.memoryMoves;
            const sameMovesFaster =
              cur.memoryMoves === nextMoves &&
              (cur.memorySeconds === null || seconds < cur.memorySeconds);
            if (betterMoves || sameMovesFaster) {
              setNewBest(true);
              return { ...cur, memoryMoves: nextMoves, memorySeconds: seconds };
            }
            return cur;
          });
        }
      } else {
        lockRef.current = true;
        playSound("mismatch", muted);
        flipBackTimeoutRef.current = window.setTimeout(() => {
          setFlippedIds([]);
          lockRef.current = false;
        }, 680);
      }
    }
  };

  const matchedPairs = cards.filter((c) => c.matched).length / 2;

  return (
    <div className="flex flex-col items-center gap-5">
      {/* HUD */}
      <div
        className="flex w-full max-w-[420px] flex-wrap items-center justify-between gap-4 border-b pb-3"
        style={{ borderColor: "var(--jm-border)" }}
      >
        <div className="flex items-center gap-5 sm:gap-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Moves
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-ink)" }}>
              {moves}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Time
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-ink)" }}>
              {formatTime(seconds)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Best
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-accent)" }}>
              {bestScores.memoryMoves !== null ? `${bestScores.memoryMoves}m` : "—"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={restart}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors hover:border-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border)",
            color: "var(--jm-ink)",
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Shuffle
        </button>
      </div>

      {/* Card Grid */}
      <div
        className="grid w-full max-w-[420px] grid-cols-4 gap-2.5 sm:gap-3"
        role="grid"
        aria-label="Memory match cards"
      >
        {cards.map((card) => {
          const isOpen = card.matched || flippedIds.includes(card.id);
          const Icon = card.Icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleFlip(card.id)}
              disabled={card.matched}
              aria-label={isOpen ? `${card.label}${card.matched ? " matched" : ""}` : "Hidden card"}
              aria-pressed={isOpen}
              className="group relative aspect-square w-full cursor-pointer rounded-xl [perspective:800px] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-default"
            >
              <div
                className={`relative h-full w-full transition-transform duration-300 [transform-style:preserve-3d] ${
                  isOpen ? "[transform:rotateY(180deg)]" : ""
                }`}
              >
                {/* Back face */}
                <div
                  className="absolute inset-0 flex items-center justify-center rounded-xl border transition-colors group-hover:border-sky-400/60 [backface-visibility:hidden]"
                  style={{
                    backgroundColor: "var(--jm-surface-muted)",
                    borderColor: "var(--jm-border)",
                  }}
                >
                  <span
                    className="font-display text-lg font-extrabold opacity-45 transition-opacity group-hover:opacity-80"
                    style={{ color: "var(--jm-accent)" }}
                  >
                    J
                  </span>
                </div>
                {/* Front face */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center rounded-xl border [backface-visibility:hidden] [transform:rotateY(180deg)]"
                  style={{
                    backgroundColor: card.matched ? "var(--jm-success-soft)" : "var(--jm-accent-soft)",
                    borderColor: card.matched ? "var(--jm-success)" : "var(--jm-border-strong)",
                    color: card.matched ? "var(--jm-success)" : "var(--jm-accent)",
                  }}
                >
                  <Icon className="h-6 w-6 sm:h-7 sm:w-7" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {won ? (
        <div
          className="w-full max-w-[420px] rounded-2xl border p-5 text-center"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border-strong)",
          }}
        >
          <p
            className="font-mono text-xs font-semibold uppercase tracking-widest"
            style={{ color: newBest ? "var(--jm-accent-cyan)" : "var(--jm-success)" }}
          >
            {newBest ? "New Personal Best" : "All Pairs Matched"}
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-ink)" }}>
            {moves} moves in {formatTime(seconds)}
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--jm-muted)" }}>
            {getMemoryAchievement(moves)}
          </p>
          <button
            type="button"
            onClick={restart}
            className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            style={{ color: "#04101f" }}
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
        </div>
      ) : (
        <p className="text-center text-xs tabular-nums" style={{ color: "var(--jm-muted)" }}>
          {matchedPairs} of 8 pairs matched · Find all JANUZEN symbols.
        </p>
      )}
    </div>
  );
}
