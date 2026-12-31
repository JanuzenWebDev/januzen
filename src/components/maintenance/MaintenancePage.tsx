import React, { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowLeft,
  ArrowRight,
  Mail,
  MessageCircle,
  Moon,
  Phone,
  Play,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { JanuzenLogo } from "../Logos";
import { EcosystemVisual } from "./EcosystemVisual";
import { GameCardArt } from "./GameCardArt";
import { SnakeGame } from "./SnakeGame";
import { MemoryMatchGame } from "./MemoryMatchGame";
import { ReactionTimeGame } from "./ReactionTimeGame";
import { ClickChallengeGame } from "./ClickChallengeGame";
import { getInitialMuted, playSound, setMutedPreference } from "./sound";
import { loadBestScores, MaintenanceBestScores, updateBestScore } from "./scores";

gsap.registerPlugin(ScrollTrigger);

type GameId = "snake" | "memory" | "reaction" | "click";
type JmTheme = "dark" | "light";

interface GameDefinition {
  id: GameId;
  title: string;
  description: string;
  hint: string;
}

const GAMES: GameDefinition[] = [
  {
    id: "snake",
    title: "Snake",
    description: "Classic arcade steering. Collect cyan orbs and beat your high score.",
    hint: "Arrow keys · WASD · Swipe",
  },
  {
    id: "memory",
    title: "Memory Match",
    description: "Flip cards and pair JANUZEN-inspired symbols in the fewest moves.",
    hint: "4×4 grid · Moves & timer",
  },
  {
    id: "reaction",
    title: "Reaction Challenge",
    description: "Wait for the emerald flash and test your reflex speed in milliseconds.",
    hint: "Click or Spacebar",
  },
  {
    id: "click",
    title: "Click Challenge",
    description: "Tap as fast as possible in a sharp 10-second sprint.",
    hint: "10 seconds · Live pace",
  },
];

function getInitialTheme(): JmTheme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-jm-theme") === "light" ? "light" : "dark";
}

function formatBestScore(id: GameId, scores: MaintenanceBestScores): string {
  switch (id) {
    case "snake":
      return scores.snake > 0 ? `Best ${scores.snake}` : "Unplayed";
    case "memory":
      return scores.memoryMoves !== null ? `Best ${scores.memoryMoves} moves` : "Unplayed";
    case "reaction":
      return scores.reactionMs !== null ? `Best ${scores.reactionMs} ms` : "Unplayed";
    case "click":
      return scores.clickCount > 0 ? `Best ${scores.clickCount} taps` : "Unplayed";
  }
}

export function MaintenancePage() {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const playgroundRef = useRef<HTMLElement | null>(null);
  const modalPanelRef = useRef<HTMLDivElement | null>(null);

  const [theme, setTheme] = useState<JmTheme>(getInitialTheme);
  const [muted, setMuted] = useState<boolean>(getInitialMuted);
  const [openGame, setOpenGame] = useState<GameId | null>(null);
  const [bestScores, setBestScores] = useState<MaintenanceBestScores>(() => loadBestScores());

  // Hero entrance & playground scroll reveal (respects prefers-reduced-motion)
  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        gsap.from(".jm-hero-reveal", {
          y: 20,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });

        gsap.from(".jm-play-reveal", {
          y: 22,
          opacity: 0,
          duration: 0.58,
          stagger: 0.07,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "#playground",
            start: "top 82%",
            once: true,
          },
        });
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  // Lock page scrolling & support Escape while a game modal is open
  useEffect(() => {
    if (!openGame) {
      document.documentElement.classList.remove("jm-scroll-lock");
      return;
    }
    document.documentElement.classList.add("jm-scroll-lock");

    const panel = modalPanelRef.current;
    const mm = gsap.matchMedia();
    if (panel) {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          panel,
          { opacity: 0, y: 18, scale: 0.98 },
          { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: "power2.out", clearProps: "transform,opacity" }
        );
      });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenGame(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      mm.revert();
      document.documentElement.classList.remove("jm-scroll-lock");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openGame]);

  const toggleTheme = () => {
    const next: JmTheme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    const root = document.documentElement;
    root.setAttribute("data-jm-theme", next);
    root.classList.toggle("dark", next === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "dark" ? "#040914" : "#F4F7FC");
    try {
      localStorage.setItem("januzen_maint_theme", next);
    } catch {
      // Ignore restricted storage errors
    }
    playSound("tap", muted);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedPreference(next);
    if (!next) playSound("tap", false);
  };

  const handleUpdateBest = useCallback(
    (updater: (cur: MaintenanceBestScores) => MaintenanceBestScores) => {
      setBestScores(updateBestScore(updater));
    },
    []
  );

  const launchGame = (id: GameId) => {
    playSound("tap", muted);
    setOpenGame(id);
  };

  const closeGame = () => {
    playSound("tap", muted);
    setOpenGame(null);
  };

  const scrollToPlayground = () => {
    playSound("tap", muted);
    playgroundRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeGameMeta = GAMES.find((g) => g.id === openGame) || null;
  const currentYear = new Date().getFullYear();

  return (
    <div ref={pageRef} className="jm-shell relative min-h-screen overflow-x-clip antialiased">
      {/* Subtle fixed atmospheric background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="jm-grid-pattern absolute inset-0" />
        <div
          className="jm-drift-a absolute -left-32 -top-28 h-[420px] w-[420px] rounded-full blur-[110px]"
          style={{ backgroundColor: "var(--jm-glow-blue)" }}
        />
        <div
          className="jm-drift-b absolute -right-28 top-[28%] h-[380px] w-[380px] rounded-full blur-[110px]"
          style={{ backgroundColor: "var(--jm-glow-cyan)" }}
        />
      </div>

      {/* Compact Premium Translucent Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-xl"
        style={{
          backgroundColor: "var(--jm-header-bg)",
          borderColor: "var(--jm-border)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1 shadow-sm">
              <JanuzenLogo size={28} className="h-full w-full object-contain" />
            </div>
            <div className="leading-tight">
              <p
                className="font-display text-sm font-extrabold tracking-tight sm:text-[15px]"
                style={{ color: "var(--jm-ink)" }}
              >
                JANUZEN Enterprises LLP
              </p>
              <p
                className="text-[11px] font-medium"
                style={{ color: "var(--jm-muted)" }}
              >
                Digital Experience Upgrade
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
              title={muted ? "Sound muted" : "Sound enabled"}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:border-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border)",
                color: "var(--jm-muted)",
              }}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:border-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border)",
                color: "var(--jm-muted)",
              }}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Balanced Two-Column Hero */}
        <section
          className="border-b"
          style={{ borderColor: "var(--jm-border)" }}
        >
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-14">
            {/* Left content */}
            <div className="flex flex-col items-start gap-5 lg:col-span-6">
              {/* Requested animated status indicator */}
              <div
                className="jm-hero-reveal inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 backdrop-blur-md"
                style={{
                  backgroundColor: "var(--jm-surface)",
                  borderColor: "var(--jm-border)",
                }}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span
                    className="jm-status-ping absolute inline-flex h-full w-full rounded-full"
                    style={{ backgroundColor: "var(--jm-accent-cyan)" }}
                  />
                  <span
                    className="relative inline-flex h-2 w-2 rounded-full"
                    style={{ backgroundColor: "var(--jm-accent-cyan)" }}
                  />
                </span>
                <span className="text-xs font-medium" style={{ color: "var(--jm-ink)" }}>
                  Experience Upgrade in Progress
                </span>
              </div>

              <div className="jm-hero-reveal space-y-3">
                <p
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] sm:text-xs"
                  style={{ color: "var(--jm-accent)" }}
                >
                  WE&apos;RE PREPARING SOMETHING NEW
                </p>

                <h1
                  className="font-display font-extrabold leading-[1.06] tracking-tight"
                  style={{
                    fontSize: "clamp(2.3rem, 4.4vw, 3.7rem)",
                    color: "var(--jm-ink)",
                    textWrap: "balance",
                  }}
                >
                  Something Better
                  <span className="jm-gradient-text block">Is On Its Way.</span>
                </h1>
              </div>

              <p
                className="jm-hero-reveal max-w-lg text-[15px] leading-relaxed sm:text-[17px]"
                style={{ color: "var(--jm-muted)" }}
              >
                JANUZEN is getting a fresh new experience. We&apos;re upgrading the way you shop, discover, and connect with us.
              </p>

              {/* Actions */}
              <div className="jm-hero-reveal flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={scrollToPlayground}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-3 text-sm font-bold shadow-lg shadow-blue-950/30 transition-all hover:brightness-110 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                  style={{ color: "#04101f" }}
                >
                  Explore While You Wait
                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href="mailto:team@januzen.in"
                  className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold backdrop-blur-md transition-colors hover:border-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border)",
                    color: "var(--jm-ink)",
                  }}
                >
                  Contact Our Team
                </a>
              </div>

              {/* Direct support email line */}
              <div
                className="jm-hero-reveal flex items-center gap-2 border-t pt-4 text-xs sm:text-sm"
                style={{ borderColor: "var(--jm-border)", color: "var(--jm-muted)" }}
              >
                <Mail className="h-4 w-4 shrink-0" style={{ color: "var(--jm-accent)" }} />
                <span>Direct support:</span>
                <a
                  href="mailto:team@januzen.in"
                  className="font-semibold underline-offset-4 transition-colors hover:underline"
                  style={{ color: "var(--jm-ink)" }}
                >
                  team@januzen.in
                </a>
              </div>
            </div>

            {/* Right custom digital ecosystem visual */}
            <div className="jm-hero-reveal lg:col-span-6">
              <EcosystemVisual />
            </div>
          </div>
        </section>

        {/* Interactive Playground Section */}
        <section
          ref={playgroundRef}
          id="playground"
          className="py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="jm-play-reveal mx-auto max-w-2xl text-center">
              <p
                className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] sm:text-xs"
                style={{ color: "var(--jm-accent)" }}
              >
                Interactive Playground
              </p>
              <h2
                className="mt-2.5 font-display font-extrabold tracking-tight"
                style={{
                  fontSize: "clamp(1.85rem, 3.2vw, 2.75rem)",
                  color: "var(--jm-ink)",
                  textWrap: "balance",
                }}
              >
                Your Wait. Your Playground.
              </h2>
              <p
                className="mt-3 text-sm sm:text-base"
                style={{ color: "var(--jm-muted)" }}
              >
                Take a break and challenge yourself while we get things ready.
              </p>
            </div>

            {/* Responsive Grid of 4 Balanced Game Cards */}
            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4 lg:gap-5">
              {GAMES.map((game) => (
                <article
                  key={game.id}
                  onClick={() => launchGame(game.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      launchGame(game.id);
                    }
                  }}
                  className="jm-play-reveal group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border)",
                    boxShadow: "var(--jm-card-shadow)",
                  }}
                >
                  {/* Custom Miniature Visual Banner */}
                  <div
                    className="relative h-28 overflow-hidden border-b px-3 py-2 transition-colors group-hover:border-sky-400/40"
                    style={{
                      backgroundColor: "var(--jm-bg-elevated)",
                      borderColor: "var(--jm-border)",
                    }}
                  >
                    <div className="h-full w-full transition-transform duration-300 group-hover:scale-[1.04]">
                      <GameCardArt gameId={game.id} />
                    </div>
                  </div>

                  {/* Card body */}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        className="font-display text-base font-bold"
                        style={{ color: "var(--jm-ink)" }}
                      >
                        {game.title}
                      </h3>
                      <span
                        className="font-mono text-[11px] font-medium tabular-nums"
                        style={{ color: "var(--jm-accent)" }}
                      >
                        {formatBestScore(game.id, bestScores)}
                      </span>
                    </div>

                    <p
                      className="mt-2 flex-1 text-xs leading-relaxed sm:text-[13px]"
                      style={{ color: "var(--jm-muted)" }}
                    >
                      {game.description}
                    </p>

                    <div
                      className="mt-4 flex items-center justify-between border-t pt-3.5"
                      style={{ borderColor: "var(--jm-border)" }}
                    >
                      <span className="text-[11px]" style={{ color: "var(--jm-subtle)" }}>
                        {game.hint}
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-bold transition-transform group-hover:translate-x-0.5"
                        style={{ color: "var(--jm-accent-cyan)" }}
                      >
                        <Play className="h-3 w-3 fill-current" />
                        Play
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Compact Professional Footer */}
      <footer
        className="relative z-10 border-t backdrop-blur-md"
        style={{
          backgroundColor: "var(--jm-header-bg)",
          borderColor: "var(--jm-border)",
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1 shadow-sm">
                <JanuzenLogo size={26} className="h-full w-full object-contain" />
              </div>
              <div>
                <p
                  className="font-display text-sm font-extrabold"
                  style={{ color: "var(--jm-ink)" }}
                >
                  JANUZEN Enterprises LLP
                </p>
                <p className="text-xs" style={{ color: "var(--jm-muted)" }}>
                  Building a better experience for you.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs sm:text-sm">
              <a
                href="mailto:team@januzen.in"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-sky-400"
                style={{ color: "var(--jm-muted)" }}
              >
                <Mail className="h-3.5 w-3.5" style={{ color: "var(--jm-accent)" }} />
                team@januzen.in
              </a>
              <a
                href="tel:+919666588553"
                className="inline-flex items-center gap-1.5 tabular-nums transition-colors hover:text-sky-400"
                style={{ color: "var(--jm-muted)" }}
              >
                <Phone className="h-3.5 w-3.5" style={{ color: "var(--jm-accent)" }} />
                +91 96665 88553
              </a>
              <a
                href="https://wa.me/919666588553?text=Hello%20JANUZEN%20Support%2C%20I%20would%20like%20assistance."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-emerald-400"
                style={{ color: "var(--jm-muted)" }}
              >
                <MessageCircle className="h-3.5 w-3.5" style={{ color: "var(--jm-success)" }} />
                WhatsApp
              </a>
            </div>
          </div>

          <div
            className="mt-6 flex flex-col gap-1 border-t pt-5 text-xs sm:flex-row sm:items-center sm:justify-between"
            style={{ borderColor: "var(--jm-border)", color: "var(--jm-subtle)" }}
          >
            <p>&copy; {currentYear} JANUZEN Enterprises LLP. All rights reserved.</p>
            <a
              href="mailto:sales@januzen.in"
              className="transition-colors hover:text-sky-400"
            >
              Corporate &amp; bulk inquiries: sales@januzen.in
            </a>
          </div>
        </div>
      </footer>

      {/* Dedicated Polished Game Modal */}
      {openGame && activeGameMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="jm-game-modal-title"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-slate-950/75 backdrop-blur-md"
            onClick={closeGame}
            aria-hidden="true"
          />

          {/* Modal Panel */}
          <div
            ref={modalPanelRef}
            className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border backdrop-blur-2xl"
            style={{
              backgroundColor: "var(--jm-surface-solid)",
              borderColor: "var(--jm-border-strong)",
              boxShadow: "var(--jm-shadow)",
            }}
          >
            {/* Modal header with persistent JANUZEN branding & back button */}
            <div
              className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"
              style={{ borderColor: "var(--jm-border)" }}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={closeGame}
                  aria-label="Back to maintenance page"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors hover:border-sky-400/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{
                    backgroundColor: "var(--jm-surface-muted)",
                    borderColor: "var(--jm-border)",
                    color: "var(--jm-ink)",
                  }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>

                <div className="flex items-center gap-2.5">
                  <div className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white p-0.5 sm:flex">
                    <JanuzenLogo size={22} className="h-full w-full object-contain" />
                  </div>
                  <div className="leading-tight">
                    <h3
                      id="jm-game-modal-title"
                      className="font-display text-sm font-bold sm:text-base"
                      style={{ color: "var(--jm-ink)" }}
                    >
                      {activeGameMeta.title}
                    </h3>
                    <p
                      className="hidden text-[11px] sm:block"
                      style={{ color: "var(--jm-muted)" }}
                    >
                      JANUZEN Playground
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:border-sky-400/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                style={{
                  backgroundColor: "var(--jm-surface-muted)",
                  borderColor: "var(--jm-border)",
                  color: "var(--jm-muted)",
                }}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>

            {/* Scroll-safe Game Arena Body */}
            <div className="overflow-y-auto px-4 py-6 sm:px-8 sm:py-7">
              {openGame === "snake" && (
                <SnakeGame
                  muted={muted}
                  bestScores={bestScores}
                  onUpdateBest={handleUpdateBest}
                />
              )}
              {openGame === "memory" && (
                <MemoryMatchGame
                  muted={muted}
                  bestScores={bestScores}
                  onUpdateBest={handleUpdateBest}
                />
              )}
              {openGame === "reaction" && (
                <ReactionTimeGame
                  muted={muted}
                  bestScores={bestScores}
                  onUpdateBest={handleUpdateBest}
                />
              )}
              {openGame === "click" && (
                <ClickChallengeGame
                  muted={muted}
                  bestScores={bestScores}
                  onUpdateBest={handleUpdateBest}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
