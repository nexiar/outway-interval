import { useMemo, type CSSProperties } from "react";
import { List, RotateCcw, Trophy } from "lucide-react";

import { estimateScheduleDistance, formatDistanceValue } from "../engine/distance";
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
  "bg-[#FF4D1A]",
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
  const { lang, t, text } = useI18n();
  const stats = summarizeSchedule(schedule);
  const distanceEstimate = useMemo(
    () => estimateScheduleDistance(schedule.segments),
    [schedule.segments],
  );
  const phaseSlices = schedule.segments.map((seg) => ({
    phase: seg.phase,
    duration_seconds: seg.duration_seconds,
  }));

  return (
    <div
      className="relative flex h-dvh max-h-dvh w-full flex-col items-center justify-between overflow-hidden bg-[#0A0B0D] px-4 text-center text-[#F7F8FA]"
      style={{
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1rem)",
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

      <main className="relative z-10 mx-auto flex h-full w-full max-w-md flex-1 flex-col justify-between py-2 gap-3 sm:gap-4 overflow-hidden">
        {/* Trophy Hero */}
        <div className="celebration-pop flex flex-col items-center shrink-0 mt-2 sm:mt-4">
          <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 border-emerald-400 bg-emerald-500/15 text-emerald-300">
            <Trophy className="h-8 w-8 sm:h-10 sm:w-10 stroke-[2]" aria-hidden="true" />
          </div>

          <p className="mt-3 text-xs font-semibold text-emerald-400">{t.complete.badge}</p>

          <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight text-[#F7F8FA] line-clamp-1">
            {t.complete.headline}
          </h1>
          <p className="mt-1 text-sm sm:text-base font-medium text-[#9299A6] line-clamp-1">
            {text(schedule.name)}
          </p>
        </div>

        {/* Track Split Summary */}
        <section
          aria-label={t.complete.summaryAria}
          className="rounded-2xl border border-[#232832] bg-[#13161B] p-4 shrink-0 text-left space-y-4"
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <p className="text-xs text-[#9299A6]">{t.complete.totalTime}</p>
              <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                {formatClock(stats.totalDurationSeconds)}
              </p>
            </div>

            <div>
              {distanceEstimate ? (
                <>
                  <p className="text-xs text-[#9299A6]">{t.complete.estDistance}</p>
                  <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                    {formatDistanceValue(distanceEstimate, lang)}{" "}
                    <span className="font-sans text-xs font-medium text-[#9299A6]">km</span>
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs text-[#9299A6]">{t.complete.segmentsDone}</p>
                  <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                    {stats.segmentCount}
                  </p>
                </>
              )}
            </div>

            {stats.workSegmentCount > 0 && (
              <>
                <div className="border-t border-[#232832] pt-3">
                  <p className="text-xs text-[#9299A6]">{t.complete.workBlocks}</p>
                  <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                    {stats.workSegmentCount}
                  </p>
                </div>

                <div className="border-t border-[#232832] pt-3">
                  <p className="text-xs text-[#9299A6]">{t.complete.hardEffort}</p>
                  <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-rose-400">
                    {formatClock(stats.workDurationSeconds)}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="space-y-1.5 border-t border-[#232832] pt-3">
            <p className="text-xs font-medium text-[#9299A6]">{t.complete.completedProfile}</p>
            <PhaseBar slices={phaseSlices} heightClass="h-2.5" />
          </div>
        </section>

        {/* Actions */}
        <div className="space-y-2.5 pt-1 shrink-0 mb-2">
          <button
            type="button"
            onClick={onRunAgain}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF4D1A] px-6 py-3.5 sm:py-4 text-sm sm:text-base font-bold text-white transition active:scale-[0.98] hover:brightness-110"
          >
            <RotateCcw className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            {t.complete.runAgain}
          </button>

          <button
            type="button"
            onClick={onBackToList}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#232832] bg-[#13161B] px-6 py-3.5 sm:py-4 text-sm sm:text-base font-semibold text-[#F7F8FA] transition active:scale-[0.98] hover:border-[#343B49]"
          >
            <List className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            {t.complete.allWorkouts}
          </button>
        </div>
      </main>
    </div>
  );
}
