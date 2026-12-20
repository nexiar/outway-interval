import { useI18n } from "../i18n";
import { PHASE_THEMES } from "../theme/phases";
import type { PhaseSlice } from "../types/schedule";

interface PhaseBarProps {
  slices: PhaseSlice[];
  heightClass?: string;
}

export function PhaseBar({ slices, heightClass = "h-2.5" }: PhaseBarProps) {
  const { t } = useI18n();
  const total = slices.reduce((sum, s) => sum + s.duration_seconds, 0);
  if (total <= 0) return null;

  return (
    <div
      className={`flex w-full gap-0.5 overflow-hidden rounded-full bg-slate-800/80 ${heightClass}`}
      role="img"
      aria-label={t.phaseBar.ariaLabel}
    >
      {slices.map((slice, idx) => (
        <div
          key={`${slice.phase}-${idx}`}
          className={PHASE_THEMES[slice.phase].barColor}
          style={{ flexGrow: slice.duration_seconds }}
        />
      ))}
    </div>
  );
}
