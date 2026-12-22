import { Flag } from "lucide-react";

import { formatPaceFromTargetSpeed } from "../engine/pace";
import { parseTargetSpeed } from "../engine/speed";
import { formatClock } from "../engine/timer";
import { useI18n } from "../i18n";
import { PHASE_THEMES } from "../theme/phases";
import type { SegmentDetail } from "../types/schedule";
import { SpeedReadout } from "./SpeedReadout";

interface UpNextBannerProps {
  nextSegment: SegmentDetail | null;
  showPace?: boolean;
  hidden?: boolean;
}

/**
 * Compact docked preview of the upcoming segment shown during normal running.
 * Fades out smoothly while the elevated center spotlight takes over in the final 10 seconds.
 */
export function UpNextBanner({
  nextSegment,
  showPace = false,
  hidden = false,
}: UpNextBannerProps) {
  const { t, text } = useI18n();
  const visibilityClass = hidden
    ? "pointer-events-none opacity-0 scale-95"
    : "opacity-100 scale-100";

  if (!nextSegment) {
    return (
      <div
        aria-hidden={hidden}
        className={`flex items-center justify-between gap-3 rounded-2xl bg-black/30 px-4 py-3 transition-[opacity,transform] duration-300 ${visibilityClass}`}
      >
        <div className="flex items-center gap-2.5">
          <Flag className="h-4 w-4 text-white/85" aria-hidden="true" />
          <div>
            <p className="text-xs font-medium text-white/70">{t.upNext.upNext}</p>
            <p className="text-sm font-semibold text-white">{t.upNext.workoutComplete}</p>
          </div>
        </div>
      </div>
    );
  }

  const nextTheme = PHASE_THEMES[nextSegment.phase];
  const nextName = text(nextSegment.name);
  const nextRawSpeed = text(nextSegment.target_speed);
  const nextSpeed = parseTargetSpeed(nextRawSpeed);
  const rawNextPace = formatPaceFromTargetSpeed(nextRawSpeed);
  const nextPace = showPace ? rawNextPace : null;
  const isDualPace =
    rawNextPace !== null && (rawNextPace.includes("/") || rawNextPace.includes("–"));
  const rightColMinWidth = isDualPace ? "min-w-[9rem]" : "min-w-[6.5rem]";
  const isSteep = nextSpeed.inclineNumeric !== null && nextSpeed.inclineNumeric >= 2;

  return (
    <div
      aria-hidden={hidden}
      className={`flex items-center justify-between gap-3 rounded-2xl bg-black/30 px-3.5 py-2.5 sm:px-4 sm:py-3 transition-[opacity,transform] duration-300 ${visibilityClass}`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-medium text-white/70">
          <span>{t.upNext.upNext}</span>
          <span
            className={`h-2 w-2 rounded-full ${nextTheme.barColor}`}
            aria-hidden="true"
          />
          <span>{t.phases[nextSegment.phase]}</span>
          <span className="tabular-nums">{formatClock(nextSegment.duration_seconds)}</span>
        </div>
        <p className="mt-0.5 truncate text-sm sm:text-base font-semibold text-white">
          {nextName}
        </p>
      </div>

      <div className={`shrink-0 text-right ${rightColMinWidth}`}>
        <p className="font-display-num text-2xl sm:text-3xl font-bold leading-none text-white">
          {nextSpeed.speedValue}
          {nextSpeed.speedUnit && (
            <span className="ml-1 font-sans text-[11px] font-medium text-white/75">
              {nextSpeed.speedUnit}
            </span>
          )}
        </p>
        <p className="mt-0.5 flex h-4 items-center justify-end gap-1.5 whitespace-nowrap text-[11px] leading-4 tabular-nums text-white/75">
          {nextPace && <span>{nextPace}</span>}
          {nextSpeed.inclineValue !== null && (
            <span className={isSteep ? "font-bold text-amber-300" : ""}>
              {nextSpeed.inclineValue}%
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

interface UpNextSpotlightProps {
  nextSegment: SegmentDetail | null;
  secondsRemaining: number;
  showPace?: boolean;
}

/**
 * Large, treadmill-readable takeover card that rises smoothly to the center of the screen
 * during the final 10 seconds before a segment change.
 */
export function UpNextSpotlight({
  nextSegment,
  secondsRemaining,
  showPace = false,
}: UpNextSpotlightProps) {
  const { t, text } = useI18n();
  const isFinalCountdown = secondsRemaining <= 3;

  if (!nextSegment) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="up-next-rise w-full rounded-3xl border border-white/35 bg-[#0A0B0D]/82 p-5 sm:p-6 text-center text-white shadow-2xl shadow-black/50 backdrop-blur-xl"
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          {t.upNext.finishIn}
        </span>

        <div
          className={`font-display-num mt-2 text-7xl sm:text-8xl leading-[0.88] font-bold ${
            isFinalCountdown ? "text-amber-300" : "text-white"
          }`}
        >
          {secondsRemaining}
        </div>

        <p className="mt-3 text-xl sm:text-2xl font-bold text-white">
          {t.upNext.workoutComplete}
        </p>
        <p className="mt-1 text-xs sm:text-sm font-medium text-white/75">
          {t.upNext.strongFinish}
        </p>
      </div>
    );
  }

  const nextTheme = PHASE_THEMES[nextSegment.phase];
  const nextName = text(nextSegment.name);
  const nextRawSpeed = text(nextSegment.target_speed);

  return (
    <div
      role="status"
      aria-live="polite"
      className="up-next-rise w-full max-h-full overflow-y-auto rounded-3xl border border-white/35 bg-[#0A0B0D]/84 p-5 sm:p-6 text-center text-white shadow-2xl shadow-black/50 backdrop-blur-xl"
    >
      <div className="flex items-center justify-center gap-2 text-xs font-semibold text-white/80">
        <span>{t.upNext.switchIn}</span>
        <span
          className={`h-2 w-2 rounded-full ${nextTheme.barColor}`}
          aria-hidden="true"
        />
        <span className="text-white">{t.phases[nextSegment.phase]}</span>
      </div>

      {/* Countdown seconds until switch */}
      <div
        className={`font-display-num mt-2 text-7xl sm:text-8xl leading-[0.88] font-bold transition-colors ${
          isFinalCountdown ? "text-amber-300" : "text-white"
        }`}
      >
        {secondsRemaining}
      </div>

      {/* Baseline-locked next speed + incline readout */}
      <div className="mt-3 sm:mt-4">
        <SpeedReadout
          targetSpeed={nextRawSpeed}
          showPace={showPace}
          speedLabel={t.upNext.nextSpeed}
          compact
        />
      </div>

      {/* Concise next segment label + duration */}
      <p className="mt-3 text-base sm:text-lg font-semibold leading-snug text-white line-clamp-1">
        {nextName}
      </p>
      <p className="mt-0.5 text-xs sm:text-sm font-medium tabular-nums text-white/75">
        {formatClock(nextSegment.duration_seconds)}
      </p>
    </div>
  );
}
