import { ArrowRight, Flag, Gauge } from "lucide-react";

import { formatClock } from "../engine/timer";
import { PHASE_THEMES } from "../theme/phases";
import type { SegmentDetail } from "../types/schedule";

interface UpNextBannerProps {
  nextSegment: SegmentDetail | null;
  isWarning: boolean;
}

export function UpNextBanner({ nextSegment, isWarning }: UpNextBannerProps) {
  if (!nextSegment) {
    return (
      <div
        className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-all ${
          isWarning
            ? "animate-pulse border-white bg-white/20 shadow-lg"
            : "border-white/20 bg-black/25"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Flag className="h-5 w-5 text-white/90" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">
              {isWarning ? "Almost Done" : "Up Next"}
            </p>
            <p className="text-base font-bold text-white">Workout Complete</p>
          </div>
        </div>
      </div>
    );
  }

  const nextTheme = PHASE_THEMES[nextSegment.phase];

  return (
    <div
      className={`rounded-2xl border px-4 py-3.5 transition-all ${
        isWarning
          ? "animate-pulse border-white bg-white/22 shadow-lg shadow-black/30 ring-2 ring-white/50"
          : "border-white/20 bg-black/25"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          {isWarning ? "Switching Soon" : "Up Next"}
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-white/90">
          <span
            className={`h-2 w-2 rounded-full ${nextTheme.barColor}`}
            aria-hidden="true"
          />
          {nextTheme.label} · {formatClock(nextSegment.duration_seconds)}
        </span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 text-base font-bold leading-snug text-white">
          {nextSegment.name}
        </p>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-black/30 px-2.5 py-0.5 text-sm font-bold text-white">
          <Gauge className="h-3.5 w-3.5 text-white/80" aria-hidden="true" />
          {nextSegment.target_speed}
        </span>
      </div>
    </div>
  );
}
