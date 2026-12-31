import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw } from "lucide-react";
import { playSound } from "./sound";
import { getSnakeAchievement, MaintenanceBestScores } from "./scores";

interface SnakeGameProps {
  muted: boolean;
  bestScores: MaintenanceBestScores;
  onUpdateBest: (updater: (cur: MaintenanceBestScores) => MaintenanceBestScores) => void;
}

type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";
type Status = "IDLE" | "PLAYING" | "PAUSED" | "GAME_OVER";

interface Point {
  x: number;
  y: number;
}

const GRID_SIZE = 18;
const BASE_TICK_MS = 138;
const MIN_TICK_MS = 74;

function randomFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
  const open: Point[] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!occupied.has(`${x},${y}`)) {
        open.push({ x, y });
      }
    }
  }
  if (open.length === 0) return { x: 0, y: 0 };
  return open[Math.floor(Math.random() * open.length)];
}

function isOpposite(a: Direction, b: Direction): boolean {
  return (
    (a === "UP" && b === "DOWN") ||
    (a === "DOWN" && b === "UP") ||
    (a === "LEFT" && b === "RIGHT") ||
    (a === "RIGHT" && b === "LEFT")
  );
}

export function SnakeGame({ muted, bestScores, onUpdateBest }: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<Status>("IDLE");
  const [score, setScore] = useState(0);
  const [newBest, setNewBest] = useState(false);

  const snakeRef = useRef<Point[]>([
    { x: 8, y: 9 },
    { x: 7, y: 9 },
    { x: 6, y: 9 },
  ]);
  const dirRef = useRef<Direction>("RIGHT");
  const nextDirRef = useRef<Direction>("RIGHT");
  const foodRef = useRef<Point>({ x: 13, y: 9 });
  const scoreRef = useRef(0);
  const statusRef = useRef<Status>("IDLE");
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const mutedRef = useRef(muted);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isLight = document.documentElement.getAttribute("data-jm-theme") === "light";
    const bg = isLight ? "#edf3fb" : "#061022";
    const gridLine = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.09)";
    const headColor = isLight ? "#0284c7" : "#22d3ee";
    const tailColor = isLight ? "#2563eb" : "#3b82f6";
    const foodColor = isLight ? "#0891b2" : "#38bdf8";
    const eyeDark = "#04101f";

    const dpr = window.devicePixelRatio || 1;
    const size = 360;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cell = size / GRID_SIZE;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle grid lines
    ctx.strokeStyle = gridLine;
    ctx.lineWidth = 0.75;
    for (let i = 1; i < GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }

    // Cyan energy orb food
    const food = foodRef.current;
    const fx = food.x * cell + cell / 2;
    const fy = food.y * cell + cell / 2;
    ctx.fillStyle = isLight ? "rgba(8, 145, 178, 0.18)" : "rgba(34, 211, 238, 0.22)";
    ctx.beginPath();
    ctx.arc(fx, fy, cell * 0.46, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = foodColor;
    ctx.beginPath();
    ctx.arc(fx, fy, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(fx - cell * 0.08, fy - cell * 0.08, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Snake segments
    const snake = snakeRef.current;
    snake.forEach((seg, idx) => {
      const pad = idx === 0 ? 1.2 : 2;
      const x = seg.x * cell + pad;
      const y = seg.y * cell + pad;
      const w = cell - pad * 2;
      const r = idx === 0 ? 6 : 4.5;
      ctx.fillStyle = idx === 0 ? headColor : tailColor;
      ctx.globalAlpha = idx === 0 ? 1 : Math.max(0.38, 0.92 - idx * 0.024);
      ctx.beginPath();
      ctx.roundRect(x, y, w, w, r);
      ctx.fill();

      if (idx === 0) {
        ctx.globalAlpha = 1;
        const dir = dirRef.current;
        const eyeOffsetX = dir === "LEFT" ? -3.2 : dir === "RIGHT" ? 3.2 : 0;
        const eyeOffsetY = dir === "UP" ? -3.2 : dir === "DOWN" ? 3.2 : 0;
        const cx = seg.x * cell + cell / 2 + eyeOffsetX;
        const cy = seg.y * cell + cell / 2 + eyeOffsetY;
        const perpX = dir === "UP" || dir === "DOWN" ? 3.3 : 0;
        const perpY = dir === "LEFT" || dir === "RIGHT" ? 3.3 : 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx - perpX, cy - perpY, 2, 0, Math.PI * 2);
        ctx.arc(cx + perpX, cy + perpY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyeDark;
        ctx.beginPath();
        ctx.arc(cx - perpX, cy - perpY, 1, 0, Math.PI * 2);
        ctx.arc(cx + perpX, cy + perpY, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }, []);

  const resetGame = useCallback(
    (autoStart: boolean) => {
      const initial: Point[] = [
        { x: 8, y: 9 },
        { x: 7, y: 9 },
        { x: 6, y: 9 },
      ];
      snakeRef.current = initial;
      dirRef.current = "RIGHT";
      nextDirRef.current = "RIGHT";
      foodRef.current = randomFood(initial);
      scoreRef.current = 0;
      setScore(0);
      setNewBest(false);
      setStatus(autoStart ? "PLAYING" : "IDLE");
      if (autoStart) playSound("tap", mutedRef.current);
      requestAnimationFrame(drawBoard);
    },
    [drawBoard]
  );

  const steer = useCallback((next: Direction) => {
    if (statusRef.current === "IDLE") {
      dirRef.current = isOpposite("RIGHT", next) ? "RIGHT" : next;
      nextDirRef.current = dirRef.current;
      setStatus("PLAYING");
      playSound("tap", mutedRef.current);
      return;
    }
    if (statusRef.current !== "PLAYING") return;
    if (!isOpposite(dirRef.current, next)) {
      nextDirRef.current = next;
    }
  }, []);

  // Redraw when theme flips (data-jm-theme attribute on <html>)
  useEffect(() => {
    drawBoard();
    const obs = new MutationObserver(() => drawBoard());
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-jm-theme", "class"],
    });
    return () => obs.disconnect();
  }, [drawBoard]);

  // Game tick loop
  useEffect(() => {
    if (status !== "PLAYING") return;
    const tickMs = Math.max(MIN_TICK_MS, BASE_TICK_MS - Math.floor(score / 3) * 7);
    const id = window.setInterval(() => {
      dirRef.current = nextDirRef.current;
      const head = snakeRef.current[0];
      const d = dirRef.current;
      const newHead: Point = {
        x: head.x + (d === "LEFT" ? -1 : d === "RIGHT" ? 1 : 0),
        y: head.y + (d === "UP" ? -1 : d === "DOWN" ? 1 : 0),
      };

      const hitWall =
        newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE;
      const hitSelf = snakeRef.current.some((s) => s.x === newHead.x && s.y === newHead.y);

      if (hitWall || hitSelf) {
        setStatus("GAME_OVER");
        playSound("gameover", mutedRef.current);
        onUpdateBest((cur) => {
          if (scoreRef.current > cur.snake) {
            setNewBest(true);
            return { ...cur, snake: scoreRef.current };
          }
          return cur;
        });
        return;
      }

      const nextSnake = [newHead, ...snakeRef.current];
      const ateFood = newHead.x === foodRef.current.x && newHead.y === foodRef.current.y;
      if (ateFood) {
        snakeRef.current = nextSnake;
        foodRef.current = randomFood(nextSnake);
        scoreRef.current += 1;
        setScore(scoreRef.current);
        playSound("point", mutedRef.current);
      } else {
        nextSnake.pop();
        snakeRef.current = nextSnake;
      }
      drawBoard();
    }, tickMs);

    return () => window.clearInterval(id);
  }, [status, score, drawBoard, onUpdateBest]);

  // Keyboard controls (preventDefault prevents page scroll)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const map: Record<string, Direction> = {
        arrowup: "UP",
        w: "UP",
        arrowdown: "DOWN",
        s: "DOWN",
        arrowleft: "LEFT",
        a: "LEFT",
        arrowright: "RIGHT",
        d: "RIGHT",
      };
      if (map[key]) {
        e.preventDefault();
        steer(map[key]);
      } else if (key === " " || key === "p") {
        if (statusRef.current === "PLAYING") {
          e.preventDefault();
          setStatus("PAUSED");
          playSound("tap", mutedRef.current);
        } else if (statusRef.current === "PAUSED") {
          e.preventDefault();
          setStatus("PLAYING");
          playSound("tap", mutedRef.current);
        }
      } else if (key === "r" && (statusRef.current === "GAME_OVER" || statusRef.current === "PAUSED")) {
        e.preventDefault();
        resetGame(true);
      }
    };
    window.addEventListener("keydown", onKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [steer, resetGame]);

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const start = touchStartRef.current;
    const t = e.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      steer(dx > 0 ? "RIGHT" : "LEFT");
    } else {
      steer(dy > 0 ? "DOWN" : "UP");
    }
  };

  return (
    <div className="flex flex-col items-center gap-5">
      {/* HUD */}
      <div
        className="flex w-full max-w-[380px] flex-wrap items-center justify-between gap-4 border-b pb-3"
        style={{ borderColor: "var(--jm-border)" }}
      >
        <div className="flex items-center gap-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Score
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-ink)" }}>
              {score}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--jm-muted)" }}>
              Best
            </p>
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--jm-accent)" }}>
              {bestScores.snake}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(status === "PLAYING" || status === "PAUSED") && (
            <button
              type="button"
              onClick={() => {
                playSound("tap", muted);
                setStatus(status === "PLAYING" ? "PAUSED" : "PLAYING");
              }}
              aria-label={status === "PLAYING" ? "Pause snake game" : "Resume snake game"}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              style={{
                backgroundColor: "var(--jm-surface-muted)",
                borderColor: "var(--jm-border)",
                color: "var(--jm-ink)",
              }}
            >
              {status === "PLAYING" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {status === "PLAYING" ? "Pause" : "Resume"}
            </button>
          )}
          <button
            type="button"
            onClick={() => resetGame(true)}
            aria-label="Restart snake game"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            style={{
              backgroundColor: "var(--jm-surface-muted)",
              borderColor: "var(--jm-border)",
              color: "var(--jm-ink)",
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
        </div>
      </div>

      {/* Canvas Arena */}
      <div
        className="relative w-full max-w-[360px] overflow-hidden rounded-2xl border"
        style={{
          borderColor: "var(--jm-border-strong)",
          boxShadow: "0 0 36px -16px var(--jm-glow-blue)",
        }}
      >
        <canvas
          ref={canvasRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="block aspect-square w-full touch-none"
          aria-label="Snake game board"
        />

        {status === "IDLE" && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center backdrop-blur-sm"
            style={{ backgroundColor: "color-mix(in srgb, var(--jm-surface-solid) 86%, transparent)" }}
          >
            <div>
              <h4 className="font-display text-xl font-bold" style={{ color: "var(--jm-ink)" }}>
                Ready to Play
              </h4>
              <p className="mt-1.5 max-w-[250px] text-sm" style={{ color: "var(--jm-muted)" }}>
                Use Arrow keys, WASD, swipe, or the controls below. Collect cyan orbs to grow your streak.
              </p>
            </div>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              style={{ color: "#04101f" }}
            >
              <Play className="h-4 w-4" />
              Start Game
            </button>
          </div>
        )}

        {status === "PAUSED" && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center backdrop-blur-sm"
            style={{ backgroundColor: "color-mix(in srgb, var(--jm-surface-solid) 88%, transparent)" }}
          >
            <h4 className="font-display text-xl font-bold" style={{ color: "var(--jm-ink)" }}>
              Paused
            </h4>
            <p className="text-sm" style={{ color: "var(--jm-muted)" }}>
              Press Space or tap resume to continue.
            </p>
            <button
              type="button"
              onClick={() => {
                playSound("tap", muted);
                setStatus("PLAYING");
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              style={{ color: "#04101f" }}
            >
              <Play className="h-4 w-4" />
              Resume
            </button>
          </div>
        )}

        {status === "GAME_OVER" && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center backdrop-blur-sm"
            style={{ backgroundColor: "color-mix(in srgb, var(--jm-surface-solid) 92%, transparent)" }}
          >
            <p
              className="font-mono text-xs font-semibold uppercase tracking-widest"
              style={{ color: newBest ? "var(--jm-accent-cyan)" : "var(--jm-muted)" }}
            >
              {newBest ? "New Personal Best" : "Game Over"}
            </p>
            <h4 className="font-display text-3xl font-extrabold tabular-nums" style={{ color: "var(--jm-ink)" }}>
              Score: {score}
            </h4>
            <p className="max-w-[260px] text-sm" style={{ color: "var(--jm-muted)" }}>
              {getSnakeAchievement(score)}
            </p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-bold transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              style={{ color: "#04101f" }}
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        )}
      </div>

      {/* Touch / On-screen D-pad */}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Directional controls">
        <div />
        <button
          type="button"
          onClick={() => steer("UP")}
          aria-label="Move up"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border transition-all hover:border-sky-400 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border)",
            color: "var(--jm-ink)",
          }}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => steer("LEFT")}
          aria-label="Move left"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border transition-all hover:border-sky-400 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border)",
            color: "var(--jm-ink)",
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => steer("DOWN")}
          aria-label="Move down"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border transition-all hover:border-sky-400 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border)",
            color: "var(--jm-ink)",
          }}
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => steer("RIGHT")}
          aria-label="Move right"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border transition-all hover:border-sky-400 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          style={{
            backgroundColor: "var(--jm-surface-muted)",
            borderColor: "var(--jm-border)",
            color: "var(--jm-ink)",
          }}
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
