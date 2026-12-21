import { ArrowRight, Flag, Gauge } from "lucide-react";

import { formatPaceFromTargetSpeed, splitTargetSpeed } from "../engine/pace";
import { formatClock } from "../engine/timer";
import { useI18n } from "../i18n";
import { PHASE_THEMES } from "../theme/phases";
import type { SegmentDetail } from "../types/schedule";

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
        className={`flex items-center justify-between gap-3 rounded-2xl border border-white/20 bg-black/25 px-4 py-3.5 transition-[opacity,transform] duration-300 ${visibilityClass}`}
      >
        <div className="flex items-center gap-2.5">
          <Flag className="h-5 w-5 text-white/90" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">
              {t.upNext.upNext}
            </p>
            <p className="text-base font-bold text-white">{t.upNext.workoutComplete}</p>
          </div>
        </div>
      </div>
    );
  }

  const nextTheme = PHASE_THEMES[nextSegment.phase];
  const nextName = text(nextSegment.name);
  const nextSpeed = text(nextSegment.target_speed);
  const nextPace = showPace ? formatPaceFromTargetSpeed(nextSpeed) : null;

  return (
    <div
      aria-hidden={hidden}
      className={`rounded-2xl border border-white/20 bg-black/25 px-3.5 py-2.5 sm:px-4 sm:py-3.5 transition-[opacity,transform] duration-300 ${visibilityClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          {t.upNext.upNext}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold tabular-nums text-white/90">
          <span
            className={`h-2 w-2 rounded-full ${nextTheme.barColor}`}
            aria-hidden="true"
          />
          {t.phases[nextSegment.phase]} · {formatClock(nextSegment.duration_seconds)}
        </span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 text-sm sm:text-base font-bold leading-snug text-white line-clamp-1">
          {nextName}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-black/30 px-2 py-0.5 sm:px-2.5 sm:py-0.5 text-xs sm:text-sm font-bold text-white">
            <Gauge className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-white/80" aria-hidden="true" />
            {nextSpeed}
          </span>
          {nextPace && (
            <span className="text-[11px] sm:text-xs font-semibold tabular-nums text-white/75">
              {nextPace}
            </span>
          )}
        </div>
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
        className="up-next-rise w-full rounded-3xl border-2 border-white/75 bg-slate-950/55 p-4 sm:p-6 text-center text-white shadow-2xl shadow-black/45 backdrop-blur-xl"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/25 px-2.5 py-1 sm:px-3.5 sm:py-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-emerald-200">
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          {t.upNext.finishIn}
        </span>

        <div
          className={`mt-2 sm:mt-3 text-5xl sm:text-7xl leading-none font-black tabular-nums tracking-tight ${
            isFinalCountdown ? "text-amber-300" : "text-white"
          }`}
        >
          {secondsRemaining}
        </div>

        <p className="mt-2 sm:mt-3 text-xl sm:text-2xl font-black text-white">
          {t.upNext.workoutComplete}
        </p>
        <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm font-medium text-white/80">
          {t.upNext.strongFinish}
        </p>
      </div>
    );
  }

  const nextTheme = PHASE_THEMES[nextSegment.phase];
  const nextName = text(nextSegment.name);
  const nextSpeed = text(nextSegment.target_speed);
  const { speed: nextSpeedPrimary, detail: nextSpeedDetail } =
    splitTargetSpeed(nextSpeed);
  const isLongNextSpeed = nextSpeedPrimary.length > 14;
  const nextPace = showPace ? formatPaceFromTargetSpeed(nextSpeed) : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="up-next-rise w-full max-h-full overflow-y-auto rounded-3xl border-2 border-white/75 bg-slate-950/55 p-4 sm:p-6 text-center text-white shadow-2xl shadow-black/45 backdrop-blur-xl"
    >
      <div className="flex items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 sm:px-3.5 sm:py-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-white">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          {t.upNext.switchIn}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider ${nextTheme.badgeBg}`}
        >
          <span
            className={`h-2 w-2 rounded-full ${nextTheme.barColor}`}
            aria-hidden="true"
          />
          {t.phases[nextSegment.phase]}
        </span>
      </div>

      {/* Countdown seconds until switch */}
      <div
        className={`mt-2 sm:mt-3 text-5xl sm:text-7xl leading-none font-black tabular-nums tracking-tight transition-colors ${
          isFinalCountdown ? "text-amber-300" : "text-white"
        }`}
      >
        {secondsRemaining}
      </div>

      {/* Prominent next speed target */}
      <div className="mt-3 sm:mt-4 rounded-2xl border border-white/25 bg-black/25 px-4 py-3 sm:px-5 sm:py-5">
        <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-white/75">
          {t.upNext.nextSpeed}
        </p>
        <div className="mt-1 sm:mt-1.5 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <Gauge className="h-6 w-6 sm:h-8 sm:w-8 shrink-0 text-amber-300" aria-hidden="true" />
          <span
            className={`font-black leading-tight tracking-tight tabular-nums text-white ${
              isLongNextSpeed
                ? "text-[clamp(1.5rem,6.8vw,2.25rem)]"
                : "text-[clamp(2.1rem,9.5vw,3rem)]"
            }`}
          >
            {nextSpeedPrimary}
          </span>
        </div>
        {(nextSpeedDetail || nextPace) && (
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-bold tabular-nums text-white/85">
            {nextSpeedDetail && (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white">
                {nextSpeedDetail}
              </span>
            )}
            {nextPace && <span className="text-white/80">{nextPace}</span>}
          </div>
        )}
      </div>

      {/* Concise next segment label + duration */}
      <p className="mt-3 sm:mt-4 text-base sm:text-lg font-bold leading-snug text-white line-clamp-1">
        {nextName}
      </p>
      <p className="mt-0.5 text-xs sm:text-sm font-semibold tabular-nums text-white/80">
        {formatClock(nextSegment.duration_seconds)}
      </p>
    </div>
  );
}
