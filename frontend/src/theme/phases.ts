import type { Phase } from "../types/schedule";

export interface PhaseTheme {
  label: string;
  screenBg: string;
  barColor: string;
  badgeBg: string;
  stripColor: string;
  speedCardBg: string;
}

export const PHASE_THEMES: Record<Phase, PhaseTheme> = {
  warmup: {
    label: "Warmup",
    screenBg: "bg-[#9A4209]",
    barColor: "bg-amber-400",
    badgeBg: "bg-amber-400/15 text-amber-100 border-amber-300/35",
    stripColor: "bg-amber-400",
    speedCardBg: "bg-black/30 border-white/15",
  },
  work: {
    label: "Work",
    screenBg: "bg-[#991B1B]",
    barColor: "bg-rose-500",
    badgeBg: "bg-rose-400/15 text-rose-100 border-rose-300/35",
    stripColor: "bg-rose-500",
    speedCardBg: "bg-black/30 border-white/15",
  },
  recovery: {
    label: "Recovery",
    screenBg: "bg-[#047857]",
    barColor: "bg-emerald-400",
    badgeBg: "bg-emerald-400/15 text-emerald-100 border-emerald-300/35",
    stripColor: "bg-emerald-400",
    speedCardBg: "bg-black/30 border-white/15",
  },
  cooldown: {
    label: "Cooldown",
    screenBg: "bg-[#1D4ED8]",
    barColor: "bg-sky-400",
    badgeBg: "bg-sky-400/15 text-sky-100 border-sky-300/35",
    stripColor: "bg-sky-400",
    speedCardBg: "bg-black/30 border-white/15",
  },
};
