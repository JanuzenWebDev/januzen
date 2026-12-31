const MUTE_KEY = "januzen_maint_muted";

let audioCtx: AudioContext | null = null;

export function getInitialMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setMutedPreference(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "true" : "false");
  } catch {
    // Ignore storage failures in restricted browsing modes
  }
}

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  gainPeak = 0.06,
  delay = 0,
  freqEnd?: number
): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export type SoundEffect =
  | "tap"
  | "flip"
  | "match"
  | "mismatch"
  | "point"
  | "go"
  | "early"
  | "gameover"
  | "win";

export function playSound(effect: SoundEffect, muted: boolean): void {
  if (muted) return;
  try {
    switch (effect) {
      case "tap":
        tone(520, 0.055, "triangle", 0.045, 0, 620);
        break;
      case "flip":
        tone(340, 0.065, "sine", 0.04, 0, 480);
        break;
      case "match":
        tone(523.25, 0.11, "triangle", 0.055, 0);
        tone(659.25, 0.16, "triangle", 0.055, 0.07);
        break;
      case "mismatch":
        tone(220, 0.12, "sine", 0.035, 0, 175);
        break;
      case "point":
        tone(587.33, 0.075, "triangle", 0.05, 0, 783.99);
        break;
      case "go":
        tone(698.46, 0.14, "triangle", 0.065, 0);
        break;
      case "early":
        tone(190, 0.18, "sawtooth", 0.035, 0, 130);
        break;
      case "gameover":
        tone(320, 0.15, "triangle", 0.05, 0, 220);
        tone(210, 0.24, "triangle", 0.045, 0.12, 140);
        break;
      case "win":
        tone(523.25, 0.12, "triangle", 0.055, 0);
        tone(659.25, 0.12, "triangle", 0.055, 0.085);
        tone(783.99, 0.14, "triangle", 0.055, 0.17);
        tone(1046.5, 0.26, "triangle", 0.06, 0.26);
        break;
    }
  } catch {
    // Ignore Web Audio errors when autoplay is blocked
  }
}
