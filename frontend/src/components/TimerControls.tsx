import { Pause, Play, SkipBack, SkipForward } from "lucide-react";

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
  return (
    <div className="flex items-center justify-center gap-6">
      <button
        type="button"
        onClick={onPrevious}
        aria-label="Previous segment"
        className="flex h-15 w-15 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white transition active:scale-95 hover:bg-black/35"
      >
        <SkipBack className="h-6 w-6 fill-current" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onTogglePlayPause}
        aria-label={isPaused ? "Resume workout" : "Pause workout"}
        className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-slate-950 shadow-xl shadow-black/30 transition active:scale-95 hover:bg-slate-100"
      >
        {isPaused ? (
          <Play className="ml-1 h-9 w-9 fill-current" aria-hidden="true" />
        ) : (
          <Pause className="h-9 w-9 fill-current" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={onNext}
        aria-label="Next segment"
        className="flex h-15 w-15 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white transition active:scale-95 hover:bg-black/35"
      >
        <SkipForward className="h-6 w-6 fill-current" aria-hidden="true" />
      </button>
    </div>
  );
}
