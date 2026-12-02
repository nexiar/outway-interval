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
    screenBg: "from-amber-600 via-amber-700 to-orange-950",
    barColor: "bg-amber-400",
    badgeBg: "bg-amber-400/20 text-amber-100 border-amber-300/35",
    stripColor: "bg-amber-400",
    speedCardBg: "bg-black/25 border-amber-200/30",
  },
  work: {
    label: "Work",
    screenBg: "from-rose-600 via-red-700 to-rose-950",
    barColor: "bg-rose-500",
    badgeBg: "bg-rose-300/20 text-rose-50 border-rose-200/40",
    stripColor: "bg-rose-500",
    speedCardBg: "bg-black/25 border-rose-200/35",
  },
  recovery: {
    label: "Recovery",
    screenBg: "from-emerald-600 via-teal-700 to-emerald-950",
    barColor: "bg-emerald-400",
    badgeBg: "bg-emerald-300/20 text-emerald-50 border-emerald-200/35",
    stripColor: "bg-emerald-400",
    speedCardBg: "bg-black/25 border-emerald-200/30",
  },
  cooldown: {
    label: "Cooldown",
    screenBg: "from-sky-600 via-blue-700 to-slate-950",
    barColor: "bg-sky-400",
    badgeBg: "bg-sky-300/20 text-sky-50 border-sky-200/35",
    stripColor: "bg-sky-400",
    speedCardBg: "bg-black/25 border-sky-200/30",
  },
};
