import { Pause, Play, SkipBack, SkipForward } from "lucide-react";

import { useI18n } from "../i18n";

interface TimerControlsProps {
  isPaused: boolean;
  onPrevious: () => void;
  onTogglePlayPause: () => void;
  onNext: () => void;
}

export function TimerControls({
  isPaused,
  onPrevious,
  onTogglePlayPause,
  onNext,
}: TimerControlsProps) {
  const { t } = useI18n();

  return (
    <div className="flex items-center justify-center gap-4 sm:gap-6">
      <button
        type="button"
        onClick={onPrevious}
        aria-label={t.timer.previousSegmentAria}
        className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white transition active:scale-95 hover:bg-black/35"
      >
        <SkipBack className="h-5 w-5 sm:h-6 sm:w-6 fill-current" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onTogglePlayPause}
        aria-label={isPaused ? t.timer.resumeWorkoutAria : t.timer.pauseWorkoutAria}
        className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-white text-slate-950 shadow-xl shadow-black/30 transition active:scale-95 hover:bg-slate-100"
      >
        {isPaused ? (
          <Play className="ml-1 h-7 w-7 sm:h-9 sm:w-9 fill-current" aria-hidden="true" />
        ) : (
          <Pause className="h-7 w-7 sm:h-9 sm:w-9 fill-current" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={onNext}
        aria-label={t.timer.nextSegmentAria}
        className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white transition active:scale-95 hover:bg-black/35"
      >
        <SkipForward className="h-5 w-5 sm:h-6 sm:w-6 fill-current" aria-hidden="true" />
      </button>
    </div>
  );
}
