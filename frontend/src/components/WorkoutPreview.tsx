import { useId, useMemo } from "react";
import { ArrowLeft, Minus, Play, Plus, RotateCcw, Speech, Volume2, VolumeX } from "lucide-react";

import { estimateScheduleDistance, formatDistanceValue } from "../engine/distance";
import { formatPaceFromTargetSpeed, speedKmhToPace } from "../engine/pace";
import { roundTenth } from "../engine/paceScaling";
import { formatSpeedNumber, parseTargetSpeed } from "../engine/speed";
import { formatClock, summarizeSchedule } from "../engine/timer";
import type { AudioMode } from "../hooks/useAudioMode";
import { useI18n } from "../i18n";
import { PHASE_THEMES } from "../theme/phases";
import type { Phase, ScheduleDetail } from "../types/schedule";
import { DifficultyBadge } from "./DifficultyBadge";
import { PhaseBar } from "./PhaseBar";

interface WorkoutPreviewProps {
  schedule: ScheduleDetail;
  showPace: boolean;
  audioMode?: AudioMode;
  sliderSpeedKmh?: number | null;
  onChangeSliderSpeed?: (kmh: number) => void;
  onResetSliderSpeed?: () => void;
  onTogglePace: () => void;
  onCycleAudioMode?: () => void;
  onBack: () => void;
  onStart: () => void;
}

const PHASE_LEGEND: Phase[] = ["warmup", "work", "recovery", "cooldown"];

export function WorkoutPreview({
  schedule,
  showPace,
  audioMode = "beeps",
  sliderSpeedKmh = null,
  onChangeSliderSpeed,
  onResetSliderSpeed,
  onTogglePace,
  onCycleAudioMode,
  onBack,
  onStart,
}: WorkoutPreviewProps) {
  const { lang, t, text } = useI18n();
  const sliderId = useId();
  const scheduleName = text(schedule.name);
  const scheduleDescription = text(schedule.description);
  const stats = useMemo(() => summarizeSchedule(schedule), [schedule]);
  const distanceEstimate = useMemo(
    () => estimateScheduleDistance(schedule.segments),
    [schedule.segments],
  );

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

  const paceSlider = schedule.pace_slider ?? null;
  const showSpeedSlider =
    paceSlider !== null && sliderSpeedKmh !== null && onChangeSliderSpeed !== undefined;
  const sliderPct =
    showSpeedSlider && paceSlider.max_kmh > paceSlider.min_kmh
      ? Math.min(
          100,
          Math.max(
            0,
            ((sliderSpeedKmh - paceSlider.min_kmh) / (paceSlider.max_kmh - paceSlider.min_kmh)) *
              100,
          ),
        )
      : 0;
  const isCustomSliderSpeed =
    showSpeedSlider && Math.abs(sliderSpeedKmh - paceSlider.default_kmh) >= 0.05;
  const sliderPace = showSpeedSlider && showPace ? speedKmhToPace(sliderSpeedKmh) : null;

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

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePace}
              aria-pressed={showPace}
              aria-label={showPace ? t.preview.hidePaceAria : t.preview.showPaceAria}
              className={`shrink-0 rounded-xl border px-2.5 py-2 text-xs font-bold tracking-tight transition active:scale-95 ${
                showPace
                  ? "border-[#FF4D1A] bg-[#FF4D1A]/15 text-[#FF8562]"
                  : "border-[#232832] bg-[#13161B] text-[#9299A6] hover:text-[#F7F8FA]"
              }`}
            >
              min/km
            </button>

            {onCycleAudioMode && (
              <button
                type="button"
                onClick={onCycleAudioMode}
                aria-label={
                  audioMode === "voice"
                    ? t.audio.voiceAria
                    : audioMode === "muted"
                      ? t.audio.mutedAria
                      : t.audio.beepsAria
                }
                className={`inline-flex min-w-[4.25rem] shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold tracking-tight transition active:scale-95 ${
                  audioMode === "voice"
                    ? "border-[#FF4D1A] bg-[#FF4D1A]/15 text-[#FF8562]"
                    : audioMode === "muted"
                      ? "border-[#232832] bg-[#13161B] text-[#6E7685] hover:text-[#9299A6]"
                      : "border-[#232832] bg-[#13161B] text-[#9299A6] hover:text-[#F7F8FA]"
                }`}
              >
                {audioMode === "voice" ? (
                  <Speech className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : audioMode === "muted" ? (
                  <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {audioMode === "voice"
                    ? t.audio.voiceLabel
                    : audioMode === "muted"
                      ? t.audio.mutedLabel
                      : t.audio.beepsLabel}
                </span>
              </button>
            )}
          </div>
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
          <div className={distanceEstimate ? "grid grid-cols-2 gap-x-4 gap-y-3" : "grid grid-cols-3 gap-3"}>
            <div>
              <p className="text-xs text-[#9299A6]">{t.preview.totalTime}</p>
              <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                {formatClock(schedule.total_duration_seconds)}
              </p>
            </div>

            {distanceEstimate && (
              <div>
                <p className="text-xs text-[#9299A6]">{t.preview.estDistance}</p>
                <p className="font-display-num mt-0.5 text-3xl font-bold leading-none text-[#F7F8FA]">
                  {formatDistanceValue(distanceEstimate, lang)}{" "}
                  <span className="font-sans text-xs font-medium text-[#9299A6]">km</span>
                </p>
              </div>
            )}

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

          {showSpeedSlider && (
            <div className="rounded-xl border border-[#232832] bg-[#13161B] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={sliderId} className="text-xs font-medium text-[#9299A6]">
                  {t.preview.intervalSpeed}
                </label>
                {onResetSliderSpeed && (
                  <button
                    type="button"
                    onClick={onResetSliderSpeed}
                    disabled={!isCustomSliderSpeed}
                    aria-hidden={!isCustomSliderSpeed}
                    tabIndex={isCustomSliderSpeed ? 0 : -1}
                    className={`inline-flex items-center gap-1 rounded-lg border border-[#232832] bg-[#0A0B0D] px-2 py-1 text-[11px] font-semibold text-[#B4BAC6] transition active:scale-95 hover:border-[#343B49] hover:text-[#F7F8FA] ${
                      isCustomSliderSpeed ? "opacity-100" : "invisible pointer-events-none opacity-0"
                    }`}
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    {t.preview.resetSpeed(formatSpeedNumber(paceSlider.default_kmh, lang))}
                  </button>
                )}
              </div>

              <div className="flex items-baseline gap-2">
                <span className="font-display-num text-3xl font-bold leading-none text-[#F7F8FA]">
                  {formatSpeedNumber(sliderSpeedKmh, lang)}
                </span>
                <span className="text-xs font-medium text-[#9299A6]">km/h</span>
                {sliderPace && (
                  <span className="text-xs font-medium tabular-nums text-[#9299A6]">
                    ({sliderPace} min/km)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangeSliderSpeed(roundTenth(sliderSpeedKmh - paceSlider.step_kmh))
                  }
                  disabled={sliderSpeedKmh <= paceSlider.min_kmh + 1e-6}
                  aria-label={t.preview.decreaseSpeedAria}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#232832] bg-[#0A0B0D] text-[#F7F8FA] transition active:scale-95 hover:border-[#343B49] disabled:opacity-35 disabled:pointer-events-none"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>

                <input
                  id={sliderId}
                  type="range"
                  min={paceSlider.min_kmh}
                  max={paceSlider.max_kmh}
                  step={paceSlider.step_kmh}
                  value={sliderSpeedKmh}
                  onChange={(e) => onChangeSliderSpeed(Number.parseFloat(e.target.value))}
                  aria-valuetext={`${formatSpeedNumber(sliderSpeedKmh, lang)} km/h`}
                  className="pace-range-slider flex-1"
                  style={{
                    background: `linear-gradient(to right, #FF4D1A 0%, #FF4D1A ${sliderPct}%, #232832 ${sliderPct}%, #232832 100%)`,
                  }}
                />

                <button
                  type="button"
                  onClick={() =>
                    onChangeSliderSpeed(roundTenth(sliderSpeedKmh + paceSlider.step_kmh))
                  }
                  disabled={sliderSpeedKmh >= paceSlider.max_kmh - 1e-6}
                  aria-label={t.preview.increaseSpeedAria}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#232832] bg-[#0A0B0D] text-[#F7F8FA] transition active:scale-95 hover:border-[#343B49] disabled:opacity-35 disabled:pointer-events-none"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex justify-between px-11 text-[11px] tabular-nums text-[#6E7685]">
                <span>{formatSpeedNumber(paceSlider.min_kmh, lang)} km/h</span>
                <span>{formatSpeedNumber(paceSlider.max_kmh, lang)} km/h</span>
              </div>
            </div>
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

                  <div
                    className={`shrink-0 text-right ${
                      pace && (pace.includes("/") || pace.includes("–"))
                        ? "min-w-[8.25rem]"
                        : "min-w-[5.75rem]"
                    }`}
                  >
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
                    {pace && (
                      <p className="mt-0.5 h-4 whitespace-nowrap text-[11px] font-medium leading-4 tabular-nums text-[#9299A6]">
                        {showPace ? `(${pace})` : ""}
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
