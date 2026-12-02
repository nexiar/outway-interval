import { useId, useRef, useState } from "react";
import { FastForward, Gauge, Volume2, VolumeX, X } from "lucide-react";

import { formatPaceFromTargetSpeed } from "../engine/pace";
import { formatClock, formatRemainingMs } from "../engine/timer";
import { useIntervalTimer } from "../hooks/useIntervalTimer";
import { PHASE_THEMES } from "../theme/phases";
import type { ScheduleDetail } from "../types/schedule";
import { TimeScrubber } from "./TimeScrubber";
import { TimerControls } from "./TimerControls";
import { UpNextBanner, UpNextSpotlight } from "./UpNextBanner";
import { WorkoutComplete } from "./WorkoutComplete";

interface ActiveTimerProps {
  schedule: ScheduleDetail;
  showPace: boolean;
  onTogglePace: () => void;
  onExit: () => void;
}

export function ActiveTimer({
  schedule,
  showPace,
  onTogglePace,
  onExit,
}: ActiveTimerProps) {
  const {
    snapshot,
    isMuted,
    togglePlayPause,
    skipReady,
    nextSegment,
    previousSegment,
    seekTo,
    seekSegmentTo,
    restart,
    toggleMute,
  } = useIntervalTimer(schedule, { autoStart: true });

  const [isScrubbingSegment, setIsScrubbingSegment] = useState(false);
  const exitDialogRef = useRef<HTMLDialogElement | null>(null);
  const exitDialogTitleId = useId();

  const handleExitClick = (): void => {
    if (snapshot.status === "completed" || snapshot.status === "idle") {
      onExit();
      return;
    }
    exitDialogRef.current?.showModal();
  };

  const handleExitDialogClose = (): void => {
    const dialog = exitDialogRef.current;
    if (!dialog) return;
    const choice = dialog.returnValue;
    dialog.returnValue = "";
    if (choice === "exit") {
      onExit();
    }
  };

  if (snapshot.status === "completed") {
    return (
      <WorkoutComplete
        schedule={schedule}
        onRunAgain={restart}
        onBackToList={onExit}
      />
    );
  }

  const isReadyCountdown = snapshot.status === "ready_countdown";
  const isPaused = snapshot.status === "paused";
  const phaseTheme = PHASE_THEMES[snapshot.currentSegment.phase];
  const bgGradient = isReadyCountdown
    ? "from-slate-800 via-indigo-950 to-slate-950"
    : phaseTheme.screenBg;

  const totalProgressRatio = Math.min(1, Math.max(0, snapshot.totalProgress));
  const totalProgressPct = Math.round(totalProgressRatio * 100);
  const showSpotlight = snapshot.isPreTransitionWarning && !isScrubbingSegment;
  const currentPace = showPace
    ? formatPaceFromTargetSpeed(snapshot.currentSegment.target_speed)
    : null;
  const segmentTickPercents = schedule.segments
    .slice(1)
    .map((seg) => (seg.start_seconds / schedule.total_duration_seconds) * 100);

  return (
    <div
      className={`flex min-h-dvh w-full flex-col bg-gradient-to-b text-white transition-colors duration-500 ${bgGradient}`}
      style={{
        paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
      }}
    >
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-4">
        {/* Top HUD & overall workout progress */}
        <header className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleExitClick}
              aria-label="Exit workout"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-black/20 text-white transition active:scale-95 hover:bg-black/35"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-white/85">
                Segment {snapshot.currentSegmentIndex + 1} / {schedule.segment_count}
              </p>
              <p className="text-xs font-semibold tabular-nums text-white/80">
                {formatClock(Math.floor(snapshot.totalElapsedMs / 1000))} /{" "}
                {formatClock(schedule.total_duration_seconds)} · {totalProgressPct}%
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePace}
                aria-label={showPace ? "Hide min/km pace" : "Show min/km pace"}
                aria-pressed={showPace}
                className={`flex h-11 items-center justify-center rounded-xl border px-2.5 text-xs font-extrabold tracking-tight transition active:scale-95 ${
                  showPace
                    ? "border-white/55 bg-white/20 text-white"
                    : "border-white/20 bg-black/20 text-white/65 hover:bg-black/35 hover:text-white"
                }`}
              >
                min/km
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute audio cues" : "Mute audio cues"}
                aria-pressed={isMuted}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-black/20 text-white transition active:scale-95 hover:bg-black/35"
              >
                {isMuted ? (
                  <VolumeX className="h-5 w-5 text-white/60" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <TimeScrubber
            label="Workout timeline"
            valueText={`${formatClock(Math.floor(snapshot.totalElapsedMs / 1000))} of ${formatClock(schedule.total_duration_seconds)} (${totalProgressPct}%)`}
            valueMs={snapshot.totalElapsedMs}
            maxMs={snapshot.totalDurationMs}
            tickPercents={segmentTickPercents}
            trackHeightClass="h-4"
            thumbSizePx={24}
            onSeek={seekTo}
          />
        </header>

        {/* Center Hero */}
        {isReadyCountdown ? (
          <main className="flex flex-1 flex-col items-center justify-center gap-6 py-4 text-center">
            <span className="rounded-full border border-indigo-300/40 bg-indigo-400/20 px-4 py-1 text-xs font-bold uppercase tracking-widest text-indigo-100">
              Get Ready
            </span>

            <div
              className="text-[8.5rem] leading-none font-black tabular-nums tracking-tight text-white drop-shadow-lg"
              aria-live="assertive"
            >
              {snapshot.readySecondsRemaining}
            </div>

            <div className="w-full rounded-2xl border border-white/15 bg-black/25 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-wider text-white/70">
                Starting With
              </p>
              <h1 className="mt-1 text-xl font-bold text-white">
                {snapshot.currentSegment.name}
              </h1>
              <p className="mt-2 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-2xl font-black text-white">
                <Gauge className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{snapshot.currentSegment.target_speed}</span>
              </p>
              {currentPace && (
                <p className="mt-1.5 text-sm font-semibold tabular-nums text-white/80">
                  {currentPace}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={skipReady}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition active:scale-95 hover:bg-white/20"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              Skip Countdown
            </button>
          </main>
        ) : (
          <main className="relative flex flex-1 flex-col justify-center gap-5 py-2">
            {/* Current segment content softly recedes during the 10-second switch takeover */}
            <div
              className={`flex flex-col gap-5 transition-[opacity,transform] duration-300 ${
                showSpotlight
                  ? "pointer-events-none scale-95 opacity-15"
                  : "scale-100 opacity-100"
              }`}
              aria-hidden={showSpotlight}
            >
              <div className="flex flex-col items-center text-center">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span
                    className={`rounded-full border px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest ${phaseTheme.badgeBg}`}
                  >
                    {phaseTheme.label}
                  </span>
                  {isPaused && (
                    <span className="rounded-full border border-white/40 bg-white/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-white">
                      Paused
                    </span>
                  )}
                </div>

                <h1 className="mt-3 text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                  {snapshot.currentSegment.name}
                </h1>

                <div
                  className="mt-2 text-[5.25rem] leading-none font-black tabular-nums tracking-tight text-white drop-shadow-md sm:text-[6.5rem]"
                  aria-label={`Time remaining ${formatRemainingMs(snapshot.segmentRemainingMs)}`}
                >
                  {formatRemainingMs(snapshot.segmentRemainingMs)}
                </div>

                <div
                  className={`mt-4 inline-flex max-w-full flex-col items-center rounded-2xl border px-6 py-3.5 shadow-lg ${phaseTheme.speedCardBg}`}
                >
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Gauge className="h-7 w-7 shrink-0 text-white/85" aria-hidden="true" />
                    <span className="text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">
                      {snapshot.currentSegment.target_speed}
                    </span>
                  </div>
                  {currentPace && (
                    <span className="mt-1 text-sm font-semibold tabular-nums text-white/80">
                      {currentPace}
                    </span>
                  )}
                </div>

                {snapshot.currentSegment.notes && (
                  <p className="mt-3 text-sm text-white/80">{snapshot.currentSegment.notes}</p>
                )}
              </div>

              {/* Draggable current segment scrubber */}
              <div className="space-y-0.5">
                <TimeScrubber
                  label="Current segment timeline"
                  valueText={`${formatClock(Math.floor(snapshot.segmentElapsedMs / 1000))} of ${formatClock(snapshot.currentSegment.duration_seconds)}`}
                  valueMs={snapshot.segmentElapsedMs}
                  maxMs={snapshot.currentSegment.duration_seconds * 1000}
                  trackHeightClass="h-3"
                  thumbSizePx={20}
                  onSeek={seekSegmentTo}
                  onScrubStart={() => setIsScrubbingSegment(true)}
                  onScrubEnd={() => setIsScrubbingSegment(false)}
                />
                <div className="flex justify-between text-xs font-medium tabular-nums text-white/75">
                  <span>{formatClock(Math.floor(snapshot.segmentElapsedMs / 1000))}</span>
                  <span>{formatClock(snapshot.currentSegment.duration_seconds)}</span>
                </div>
              </div>
            </div>

            <UpNextBanner
              nextSegment={snapshot.nextSegment}
              showPace={showPace}
              hidden={showSpotlight}
            />

            {/* Elevated center takeover card in the last 10 seconds before switching */}
            {showSpotlight && (
              <div className="absolute inset-0 z-10 flex items-center justify-center">
                <UpNextSpotlight
                  nextSegment={snapshot.nextSegment}
                  secondsRemaining={snapshot.segmentRemainingSeconds}
                  showPace={showPace}
                />
              </div>
            )}
          </main>
        )}

        {/* Bottom thumb-zone controls */}
        <footer className="pt-2">
          <TimerControls
            isPaused={isPaused}
            onPrevious={previousSegment}
            onTogglePlayPause={togglePlayPause}
            onNext={nextSegment}
          />
        </footer>
      </div>

      {/* Native modal confirmation dialog for exiting an active workout */}
      <dialog
        ref={exitDialogRef}
        aria-labelledby={exitDialogTitleId}
        onClose={handleExitDialogClose}
        className="m-auto w-[min(22rem,calc(100vw-2rem))] rounded-3xl border border-slate-700 bg-slate-900 p-6 text-slate-50 shadow-2xl"
      >
        <h1 id={exitDialogTitleId} className="text-xl font-bold text-white">
          End workout?
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          Your current timer progress will be lost if you leave now.
        </p>
        <form method="dialog" className="mt-6 flex flex-col gap-2.5 sm:flex-row-reverse">
          <button
            value="cancel"
            autoFocus
            className="flex-1 rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-950 transition active:scale-95 hover:bg-white"
          >
            Keep Running
          </button>
          <button
            value="exit"
            className="flex-1 rounded-xl border border-rose-500/40 bg-rose-600/20 px-4 py-3 text-sm font-bold text-rose-200 transition active:scale-95 hover:bg-rose-600/35"
          >
            End Workout
          </button>
        </form>
      </dialog>
    </div>
  );
}
