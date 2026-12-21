import { useMemo } from "react";
import { ArrowLeft, Play } from "lucide-react";

import { formatPaceFromTargetSpeed } from "../engine/pace";
import { formatSpeedNumber, parseTargetSpeed } from "../engine/speed";
import { formatClock, summarizeSchedule } from "../engine/timer";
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
  const { lang, t, text } = useI18n();
  const scheduleName = text(schedule.name);
  const scheduleDescription = text(schedule.description);
  const stats = useMemo(() => summarizeSchedule(schedule), [schedule]);

  const parsedSegments = useMemo(
    () =>
      schedule.segments.map((seg) => {
        const rawSpeed = text(seg.target_speed);
        return {
          seg,
          name: text(seg.name),
          notes: text(seg.notes),
          speed: parseTargetSpeed(rawSpeed),
          pace: formatPaceFromTargetSpeed(rawSpeed),
        };
      }),
    [schedule.segments, text],
  );

  const peakSpeedKmh = useMemo(() => {
    let peak: number | null = null;
    for (const item of parsedSegments) {
      if (item.speed.maxSpeedKmh !== null) {
        peak = peak === null ? item.speed.maxSpeedKmh : Math.max(peak, item.speed.maxSpeedKmh);
      }
    }
    return peak;
  }, [parsedSegments]);

  const peakIncline = useMemo(() => {
    let peak: number | null = null;
    for (const item of parsedSegments) {
      if (item.speed.inclineNumeric !== null) {
        peak = peak === null ? item.speed.inclineNumeric : Math.max(peak, item.speed.inclineNumeric);
      }
    }
    return peak;
  }, [parsedSegments]);

  const phaseSlices = schedule.segments.map((seg) => ({
    phase: seg.phase,
    duration_seconds: seg.duration_seconds,
  }));

  return (
    <div className="mx-auto flex h-dvh max-h-dvh w-full max-w-lg flex-col overflow-hidden relative bg-[#0A0B0D] text-[#F7F8FA]">
      <header
        className="sticky top-0 z-10 shrink-0 border-b border-[#232832] bg-[#0A0B0D]"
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
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#232832] bg-[#13161B] text-[#F7F8FA] transition active:scale-95 hover:border-[#343B49]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-bold leading-tight text-[#F7F8FA]">
                {scheduleName}
              </h1>
              {schedule.difficulty != null && (
                <DifficultyBadge difficulty={schedule.difficulty} variant="inline" />
              )}
            </div>
            <p className="mt-0.5 text-xs tabular-nums text-[#9299A6]">
              {t.preview.segments(schedule.segment_count)}
            </p>
          </div>

          <button
            type="button"
            onClick={onTogglePace}
            aria-pressed={showPace}
            aria-label={showPace ? t.preview.hidePaceAria : t.preview.showPaceAria}
            className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold tracking-tight transition active:scale-95 ${
              showPace
                ? "border-[#FF4D1A] bg-[#FF4D1A]/15 text-[#FF8562]"
                : "border-[#232832] bg-[#13161B] text-[#9299A6] hover:text-[#F7F8FA]"
            }`}
          >
            min/km
          </button>
        </div>
      </header>

      <main
        className="flex-1 overflow-y-auto overscroll-contain"
        style={{
          paddingBottom: "calc(5.75rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        {/* 3-metric Track Summary Strip */}
        <section
          aria-label={t.preview.intensityOverviewAria}
          className="border-b border-[#232832] bg-[#101216] py-4 space-y-3"
          style={{
            paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
            paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
          }}
        >
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-xs text-[#9299A6]">{t.preview.totalTime}</p>
              <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                {formatClock(schedule.total_duration_seconds)}
              </p>
            </div>

            <div>
              <p className="text-xs text-[#9299A6]">{t.preview.hardWork}</p>
              <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-rose-400">
                {formatClock(stats.workDurationSeconds)}
              </p>
            </div>

            <div>
              <p className="text-xs text-[#9299A6]">
                {peakIncline !== null && peakIncline >= 3
                  ? t.preview.peakIncline
                  : t.preview.peakSpeed}
              </p>
              {peakIncline !== null && peakIncline >= 3 ? (
                <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-amber-300">
                  {lang === "sv" ? String(peakIncline).replace(".", ",") : peakIncline}%
                </p>
              ) : peakSpeedKmh !== null ? (
                <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                  {formatSpeedNumber(peakSpeedKmh, lang)}{" "}
                  <span className="font-sans text-xs font-medium text-[#9299A6]">km/h</span>
                </p>
              ) : (
                <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#9299A6]">
                  —
                </p>
              )}
            </div>
          </div>

          <PhaseBar slices={phaseSlices} heightClass="h-2.5" />

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#9299A6]">
            {PHASE_LEGEND.map((phase) => (
              <span key={phase} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${PHASE_THEMES[phase].barColor}`}
                  aria-hidden="true"
                />
                {t.phases[phase]}
              </span>
            ))}
          </div>

          {scheduleDescription && (
            <p className="pt-1 text-xs leading-relaxed text-[#B4BAC6]">{scheduleDescription}</p>
          )}
        </section>

        {/* Swiss Split-Sheet */}
        <section
          aria-label={t.preview.workoutSegmentsAria}
          style={{
            paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
            paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
          }}
        >
          <ol className="divide-y divide-[#1C2029]">
            {parsedSegments.map(({ seg, name, notes, speed, pace }) => {
              const theme = PHASE_THEMES[seg.phase];
              const isWork = seg.phase === "work";
              const isSteep = speed.inclineNumeric !== null && speed.inclineNumeric >= 2;

              return (
                <li key={seg.index} className="flex items-start gap-3 py-3">
                  <div
                    className={`mt-1 w-1 self-stretch rounded-full shrink-0 ${theme.stripColor} ${
                      isWork ? "opacity-100" : "opacity-55"
                    }`}
                    aria-hidden="true"
                  />

                  <span className="w-11 shrink-0 pt-0.5 text-xs font-medium tabular-nums text-[#6E7685]">
                    {formatClock(seg.start_seconds)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h2
                      className={`text-sm font-semibold leading-snug ${
                        isWork ? "text-[#F7F8FA]" : "text-[#C7CDD8]"
                      }`}
                    >
                      {name}
                    </h2>
                    {notes && (
                      <p className="mt-0.5 text-xs leading-snug text-[#858D9D]">{notes}</p>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold tabular-nums text-[#F7F8FA]">
                      {speed.speedValue}
                      {speed.speedUnit && (
                        <span className="ml-1 text-[11px] font-medium text-[#9299A6]">
                          {speed.speedUnit}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 flex items-center justify-end gap-1.5 text-[11px] tabular-nums text-[#858D9D]">
                      <span>{formatClock(seg.duration_seconds)}</span>
                      {speed.inclineValue !== null && (
                        <span
                          className={
                            isSteep ? "font-bold text-amber-300" : "text-[#858D9D]"
                          }
                        >
                          {speed.inclineValue}%
                        </span>
                      )}
                    </p>
                    {showPace && pace && (
                      <p className="mt-0.5 text-[11px] font-medium tabular-nums text-[#9299A6]">
                        ({pace})
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <div
        className="fixed right-0 bottom-0 left-0 z-20 border-t border-[#232832] bg-[#0A0B0D]/95 backdrop-blur-md"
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
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#FF4D1A] px-6 py-4 text-base font-bold text-white shadow-lg shadow-black/40 transition active:scale-[0.98] hover:brightness-110"
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            {t.preview.startWorkout}
          </button>
        </div>
      </div>
    </div>
  );
}
