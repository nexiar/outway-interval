import type { CSSProperties } from "react";
import { Flame, Layers, List, RotateCcw, Sparkles, Timer, Trophy } from "lucide-react";

import { formatClock, summarizeSchedule } from "../engine/timer";
import { useI18n } from "../i18n";
import type { ScheduleDetail } from "../types/schedule";
import { PhaseBar } from "./PhaseBar";

interface WorkoutCompleteProps {
  schedule: ScheduleDetail;
  onRunAgain: () => void;
  onBackToList: () => void;
}

interface ConfettiPiece {
  leftPct: number;
  colorClass: string;
  widthPx: number;
  heightPx: number;
  delaySec: number;
  durationSec: number;
  driftPx: number;
  spinDeg: number;
}

const CONFETTI_COLORS = [
  "bg-amber-300",
  "bg-rose-400",
  "bg-emerald-400",
  "bg-sky-400",
  "bg-orange-400",
  "bg-white",
];

// Deterministic confetti pattern so renders stay pure and flicker-free
const CONFETTI_PIECES: ConfettiPiece[] = Array.from({ length: 28 }, (_, i) => ({
  leftPct: ((i * 37) % 94) + 3,
  colorClass: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  widthPx: i % 3 === 0 ? 10 : 7,
  heightPx: i % 2 === 0 ? 16 : 11,
  delaySec: (i % 7) * 0.14,
  durationSec: 2.4 + (i % 5) * 0.32,
  driftPx: (i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 16),
  spinDeg: (i % 2 === 0 ? 1 : -1) * (360 + (i % 3) * 180),
}));

export function WorkoutComplete({
  schedule,
  onRunAgain,
  onBackToList,
}: WorkoutCompleteProps) {
  const { t, text } = useI18n();
  const stats = summarizeSchedule(schedule);
  const phaseSlices = schedule.segments.map((seg) => ({
    phase: seg.phase,
    duration_seconds: seg.duration_seconds,
  }));

  return (
    <div
      className="relative flex h-dvh max-h-dvh w-full flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-emerald-700 via-teal-900 to-slate-950 px-4 text-center text-white"
      style={{
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.75rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)",
        paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
      }}
    >
      {/* One-shot decorative confetti burst (compositor-only, hidden under reduced motion) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {CONFETTI_PIECES.map((piece, idx) => (
          <span
            key={idx}
            className={`confetti-piece absolute top-0 rounded-sm ${piece.colorClass}`}
            style={
              {
                left: `${piece.leftPct}%`,
                width: `${piece.widthPx}px`,
                height: `${piece.heightPx}px`,
                "--confetti-delay": `${piece.delaySec}s`,
                "--confetti-duration": `${piece.durationSec}s`,
                "--confetti-drift": `${piece.driftPx}px`,
                "--confetti-spin": `${piece.spinDeg}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <main className="relative z-10 mx-auto flex h-full w-full max-w-md flex-1 flex-col justify-between py-1 gap-2 sm:gap-4 overflow-hidden">
        {/* Trophy Hero */}
        <div className="celebration-pop flex flex-col items-center shrink-0 mt-2 sm:mt-4">
          <div className="relative flex h-16 w-16 sm:h-24 sm:w-24 items-center justify-center rounded-[1.25rem] sm:rounded-3xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-slate-950 shadow-xl sm:shadow-2xl shadow-amber-500/35 ring-4 ring-amber-200/35">
            <Trophy className="h-8 w-8 sm:h-12 sm:w-12 stroke-[2.25]" aria-hidden="true" />
          </div>

          <span className="mt-3 sm:mt-5 inline-flex items-center gap-1.5 rounded-full border border-emerald-200/35 bg-emerald-400/20 px-3 sm:px-4 py-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-emerald-100">
            <Sparkles className="h-3 sm:h-3.5 w-3 sm:w-3.5" aria-hidden="true" />
            {t.complete.badge}
          </span>

          <h1 className="mt-2 sm:mt-3 text-2xl sm:text-4xl font-black tracking-tight text-white line-clamp-1">
            {t.complete.headline}
          </h1>
          <p className="mt-1 sm:mt-1.5 text-sm sm:text-base font-medium text-emerald-100/85 line-clamp-1">
            {text(schedule.name)}
          </p>
        </div>

        {/* Summary Stats */}
        <section
          aria-label={t.complete.summaryAria}
          className="rounded-2xl sm:rounded-3xl border border-white/15 bg-black/25 p-3 sm:p-4 backdrop-blur-sm shrink-0"
        >
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div className="rounded-xl sm:rounded-2xl border border-white/10 bg-white/8 p-2.5 sm:p-3.5 text-left">
              <p className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-emerald-100/75">
                <Timer className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-amber-300" aria-hidden="true" />
                {t.complete.totalTime}
              </p>
              <p className="mt-0.5 sm:mt-1 text-xl sm:text-2xl font-black tabular-nums text-white">
                {formatClock(stats.totalDurationSeconds)}
              </p>
            </div>

            <div className="rounded-xl sm:rounded-2xl border border-white/10 bg-white/8 p-2.5 sm:p-3.5 text-left">
              <p className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-emerald-100/75">
                <Layers className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-sky-300" aria-hidden="true" />
                {t.complete.segmentsDone}
              </p>
              <p className="mt-0.5 sm:mt-1 text-xl sm:text-2xl font-black tabular-nums text-white">
                {stats.segmentCount}
              </p>
            </div>

            {stats.workSegmentCount > 0 && (
              <>
                <div className="rounded-xl sm:rounded-2xl border border-white/10 bg-white/8 p-2.5 sm:p-3.5 text-left">
                  <p className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-emerald-100/75">
                    <Flame className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-rose-300" aria-hidden="true" />
                    {t.complete.workBlocks}
                  </p>
                  <p className="mt-0.5 sm:mt-1 text-xl sm:text-2xl font-black tabular-nums text-white">
                    {stats.workSegmentCount}
                  </p>
                </div>

                <div className="rounded-xl sm:rounded-2xl border border-white/10 bg-white/8 p-2.5 sm:p-3.5 text-left">
                  <p className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-emerald-100/75">
                    <Flame className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-orange-300" aria-hidden="true" />
                    {t.complete.hardEffort}
                  </p>
                  <p className="mt-0.5 sm:mt-1 text-xl sm:text-2xl font-black tabular-nums text-white">
                    {formatClock(stats.workDurationSeconds)}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="mt-3 sm:mt-4 space-y-1 sm:space-y-1.5 text-left">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-100/70">
              {t.complete.completedProfile}
            </p>
            <PhaseBar slices={phaseSlices} heightClass="h-2.5 sm:h-3" />
          </div>
        </section>

        {/* Actions */}
        <div className="space-y-2 sm:space-y-3 pt-1 shrink-0 mb-2 sm:mb-4">
          <button
            type="button"
            onClick={onRunAgain}
            className="flex w-full items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-white px-5 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-extrabold text-slate-950 shadow-lg sm:shadow-xl shadow-black/25 transition active:scale-[0.98] hover:bg-emerald-50"
          >
            <RotateCcw className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            {t.complete.runAgain}
          </button>

          <button
            type="button"
            onClick={onBackToList}
            className="flex w-full items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-white/25 bg-black/25 px-5 py-3 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-white transition active:scale-[0.98] hover:bg-black/35"
          >
            <List className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            {t.complete.allWorkouts}
          </button>
        </div>
      </main>
    </div>
  );
}
