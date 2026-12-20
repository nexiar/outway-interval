import { ArrowLeft, Clock, Gauge, Play } from "lucide-react";

import { formatPaceFromTargetSpeed } from "../engine/pace";
import { formatClock } from "../engine/timer";
import { useI18n } from "../i18n";
import { PHASE_THEMES } from "../theme/phases";
import type { Phase, ScheduleDetail } from "../types/schedule";
import { DifficultyBadge } from "./DifficultyBadge";
import { PhaseBar } from "./PhaseBar";

interface WorkoutPreviewProps {
  schedule: ScheduleDetail;
  showPace: boolean;
  onTogglePace: () => void;
  onBack: () => void;
  onStart: () => void;
}

const PHASE_LEGEND: Phase[] = ["warmup", "work", "recovery", "cooldown"];

export function WorkoutPreview({
  schedule,
  showPace,
  onTogglePace,
  onBack,
  onStart,
}: WorkoutPreviewProps) {
  const { t, text } = useI18n();
  const scheduleName = text(schedule.name);
  const scheduleDescription = text(schedule.description);
  const phaseSlices = schedule.segments.map((seg) => ({
    phase: seg.phase,
    duration_seconds: seg.duration_seconds,
  }));

  return (
    <div className="mx-auto flex h-dvh max-h-dvh w-full max-w-lg flex-col overflow-hidden relative">
      <header
        className="sticky top-0 z-10 shrink-0 border-b border-slate-800/80 bg-slate-950"
        style={{
          paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.75rem)",
          paddingBottom: "0.75rem",
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.preview.backAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-200 transition active:scale-95 hover:bg-slate-800"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold leading-tight text-white line-clamp-1">
              {scheduleName}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatClock(schedule.total_duration_seconds)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t.preview.segments(schedule.segment_count)}</span>
              {schedule.difficulty != null && (
                <DifficultyBadge difficulty={schedule.difficulty} />
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onTogglePace}
            aria-pressed={showPace}
            aria-label={showPace ? t.preview.hidePaceAria : t.preview.showPaceAria}
            className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold tracking-tight transition active:scale-95 ${
              showPace
                ? "border-orange-400/60 bg-orange-500/20 text-orange-200"
                : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            min/km
          </button>
        </div>
      </header>

      <main
        className="flex-1 overflow-y-auto overscroll-contain space-y-5 py-5"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
          paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        {scheduleDescription && (
          <p className="text-sm leading-relaxed text-slate-300">{scheduleDescription}</p>
        )}

        <section aria-label={t.preview.intensityOverviewAria} className="space-y-2.5">
          <PhaseBar slices={phaseSlices} heightClass="h-3" />
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-400">
            {PHASE_LEGEND.map((phase) => (
              <span key={phase} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${PHASE_THEMES[phase].barColor}`}
                  aria-hidden="true"
                />
                {t.phases[phase]}
              </span>
            ))}
          </div>
        </section>

        <section aria-label={t.preview.workoutSegmentsAria}>
          <ol className="space-y-2.5">
            {schedule.segments.map((seg) => {
              const theme = PHASE_THEMES[seg.phase];
              const segName = text(seg.name);
              const segSpeed = text(seg.target_speed);
              const segNotes = text(seg.notes);
              const pace = showPace ? formatPaceFromTargetSpeed(segSpeed) : null;
              return (
                <li
                  key={seg.index}
                  className="flex overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90"
                >
                  <div className={`w-1.5 shrink-0 ${theme.stripColor}`} aria-hidden="true" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2 px-4 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-medium tabular-nums text-slate-400">
                          {formatClock(seg.start_seconds)}–{formatClock(seg.end_seconds)}
                        </span>
                        <h2 className="mt-0.5 text-base font-semibold leading-snug text-white">
                          {segName}
                        </h2>
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-200">
                        {formatClock(seg.duration_seconds)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                          <Gauge className="h-4 w-4 text-slate-400" aria-hidden="true" />
                          {segSpeed}
                        </span>
                        {pace && (
                          <span className="text-xs font-medium tabular-nums text-slate-400">
                            ({pace})
                          </span>
                        )}
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${theme.badgeBg}`}
                      >
                        {t.phases[seg.phase]}
                      </span>
                    </div>

                    {segNotes && <p className="text-xs text-slate-400">{segNotes}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <div
        className="fixed right-0 bottom-0 left-0 z-20 border-t border-slate-800/80 bg-slate-950/92 backdrop-blur-md"
        style={{
          paddingTop: "0.75rem",
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.85rem)",
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="mx-auto max-w-lg">
          <button
            type="button"
            onClick={onStart}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-600 px-6 py-4 text-lg font-bold text-white shadow-lg shadow-rose-950/60 transition active:scale-[0.98] hover:brightness-110"
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            {t.preview.startWorkout}
          </button>
        </div>
      </div>
    </div>
  );
}
