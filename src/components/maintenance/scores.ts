const SCORES_KEY = "januzen_maint_best_scores";

export interface MaintenanceBestScores {
  snake: number;
  memoryMoves: number | null;
  memorySeconds: number | null;
  reactionMs: number | null;
  clickCount: number;
}

const DEFAULT_SCORES: MaintenanceBestScores = {
  snake: 0,
  memoryMoves: null,
  memorySeconds: null,
  reactionMs: null,
  clickCount: 0,
};

export function loadBestScores(): MaintenanceBestScores {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return { ...DEFAULT_SCORES };
    const parsed = JSON.parse(raw);
    return {
      snake: typeof parsed.snake === "number" && parsed.snake >= 0 ? parsed.snake : 0,
      memoryMoves: typeof parsed.memoryMoves === "number" && parsed.memoryMoves > 0 ? parsed.memoryMoves : null,
      memorySeconds: typeof parsed.memorySeconds === "number" && parsed.memorySeconds >= 0 ? parsed.memorySeconds : null,
      reactionMs: typeof parsed.reactionMs === "number" && parsed.reactionMs > 0 ? parsed.reactionMs : null,
      clickCount: typeof parsed.clickCount === "number" && parsed.clickCount >= 0 ? parsed.clickCount : 0,
    };
  } catch {
    return { ...DEFAULT_SCORES };
  }
}

export function saveBestScores(next: MaintenanceBestScores): void {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
}

export function updateBestScore(
  updater: (current: MaintenanceBestScores) => MaintenanceBestScores
): MaintenanceBestScores {
  const current = loadBestScores();
  const next = updater(current);
  saveBestScores(next);
  return next;
}

export function getSnakeAchievement(score: number): string {
  if (score >= 25) return "Master Navigator — remarkable precision on the grid.";
  if (score >= 15) return "Sharp Reflexes — you kept the studio running smoothly.";
  if (score >= 8) return "Solid Run — steady focus pays off.";
  if (score >= 3) return "Warmed Up — give it another go to beat your best.";
  return "Quick Warm-Up — use arrow keys, WASD, or swipe to steer.";
}

export function getMemoryAchievement(moves: number): string {
  if (moves <= 12) return "Photographic Recall — practically effortless matching.";
  if (moves <= 16) return "Sharp Eye — every detail neatly paired.";
  if (moves <= 22) return "Well Organized — clean desk, clear memory.";
  return "All Pairs Found — persistence wins every time.";
}

export function getReactionAchievement(ms: number): string {
  if (ms < 190) return "Lightning Fast — blink-and-you-miss-it reflexes.";
  if (ms < 250) return "Crisp Timing — right on the mark.";
  if (ms < 340) return "Steady Hand — dependable everyday speed.";
  return "Relaxed Pace — try again for a quicker split.";
}

export function getClickAchievement(clicks: number): string {
  if (clicks >= 80) return "Sprint Champion — extraordinary tap speed.";
  if (clicks >= 60) return "Rapid Fire — you kept that pace rolling.";
  if (clicks >= 40) return "Brisk Rhythm — nice steady momentum.";
  return "Easy Stride — warm up your fingers for another sprint.";
}
