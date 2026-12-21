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
    <div className="flex items-center justify-center gap-7 sm:gap-9">
      <button
        type="button"
        onClick={onPrevious}
        aria-label={t.timer.previousSegmentAria}
        className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-black/25 text-white/75 transition active:scale-95 hover:bg-black/40 hover:text-white"
      >
        <SkipBack className="h-5 w-5 fill-current" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onTogglePlayPause}
        aria-label={isPaused ? t.timer.resumeWorkoutAria : t.timer.pauseWorkoutAria}
        className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-white text-[#0A0B0D] shadow-xl shadow-black/35 transition active:scale-95 hover:bg-white/90"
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
        className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-black/25 text-white/75 transition active:scale-95 hover:bg-black/40 hover:text-white"
      >
        <SkipForward className="h-5 w-5 fill-current" aria-hidden="true" />
      </button>
    </div>
  );
}
