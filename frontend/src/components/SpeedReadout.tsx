import { formatPaceFromTargetSpeed } from "../engine/pace";
import { parseTargetSpeed } from "../engine/speed";
import { useI18n } from "../i18n";

interface SpeedReadoutProps {
  targetSpeed: string;
  showPace?: boolean;
  /** Optional custom label for the speed column (defaults to "Speed" / "Fart"). */
  speedLabel?: string;
  /** Slightly tighter vertical sizing for Spotlight / Get Ready cards. */
  compact?: boolean;
}

/**
 * Baseline-locked 2-column treadmill instrument panel:
 *  - Left column (~2/3): centered, dominant current/next speed numeral (+ optional min/km pace).
 *  - Right column (~1/3): centered, baseline-aligned incline readout separated by a 1px hairline
 *    (subtle on flat 0–1%, highlighted in high-contrast amber on climbs >= 2%).
 */
export function SpeedReadout({
  targetSpeed,
  showPace = false,
  speedLabel,
  compact = false,
}: SpeedReadoutProps) {
  const { t } = useI18n();
  const parsed = parseTargetSpeed(targetSpeed);
  const pace = showPace ? formatPaceFromTargetSpeed(targetSpeed) : null;
  const isDualSpeed = parsed.speedValue.includes("/") || parsed.speedValue.length > 6;
  const isSteep = parsed.inclineNumeric !== null && parsed.inclineNumeric >= 2;
  const hasIncline = parsed.inclineValue !== null;

  const speedNumClass = compact
    ? isDualSpeed
      ? "text-[clamp(2rem,9vw,2.65rem)]"
      : "text-[clamp(2.85rem,13vw,3.75rem)]"
    : isDualSpeed
      ? "text-[clamp(2.35rem,10.5vw,3.15rem)]"
      : "text-[clamp(3.35rem,15.5vw,4.35rem)]";

  const inclineNumClass = compact
    ? "text-[clamp(2.85rem,13vw,3.75rem)]"
    : "text-[clamp(3.35rem,15.5vw,4.35rem)]";

  const padClass = compact ? "px-4 pt-3 pb-2.5" : "px-5 pt-3.5 pb-3";

  return (
    <div
      className={`w-full overflow-hidden rounded-2xl border border-white/15 bg-black/30 shadow-lg ${
        hasIncline ? "grid grid-cols-[minmax(0,2fr)_minmax(96px,1fr)]" : ""
      }`}
    >
      {/* Dominant Speed Column */}
      <div className={`flex min-w-0 flex-col items-center justify-between text-center ${padClass}`}>
        <span className="text-xs font-medium text-white/75">
          {speedLabel ?? t.timer.speedLabel}
        </span>

        <div className="mt-2 flex items-baseline justify-center gap-1.5">
          <span
            className={`font-display-num font-bold leading-none text-white ${speedNumClass}`}
          >
            {parsed.speedValue}
          </span>
          {parsed.speedUnit && (
            <span className="text-sm sm:text-base font-semibold text-white/80">
              {parsed.speedUnit}
            </span>
          )}
        </div>

        {/* Fixed-height pace slot so toggling min/km causes zero layout shift */}
        <div className="mt-1.5 h-4 whitespace-nowrap text-xs font-semibold leading-4 tabular-nums text-white/85">
          {pace ?? ""}
        </div>
      </div>

      {/* Baseline-Locked Incline Column */}
      {hasIncline && (
        <div
          className={`flex flex-col items-center justify-between border-l border-white/15 text-center ${padClass} ${
            isSteep ? "bg-amber-400/20" : ""
          }`}
        >
          <span
            className={`text-xs font-medium ${isSteep ? "text-amber-200" : "text-white/70"}`}
          >
            {t.timer.inclineLabel}
          </span>

          <div className="mt-2 flex items-baseline justify-center gap-0.5">
            <span
              className={`font-display-num font-bold leading-none ${inclineNumClass} ${
                isSteep ? "text-amber-300" : "text-white/85"
              }`}
            >
              {parsed.inclineValue}
            </span>
            <span
              className={`text-sm sm:text-base font-semibold ${
                isSteep ? "text-amber-200" : "text-white/75"
              }`}
            >
              %
            </span>
          </div>

          <div className="mt-1.5 h-4" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
