import { useId, useRef, useState } from "react";
import { FastForward, Gauge, Volume2, VolumeX, X } from "lucide-react";

import { formatPaceFromTargetSpeed, splitTargetSpeed } from "../engine/pace";
import { formatClock, formatRemainingMs } from "../engine/timer";
import { useIntervalTimer } from "../hooks/useIntervalTimer";
import { useI18n } from "../i18n";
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
  const { t, text } = useI18n();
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
  const phaseLabel = t.phases[snapshot.currentSegment.phase];
  const bgGradient = isReadyCountdown
    ? "from-slate-800 via-indigo-950 to-slate-950"
    : phaseTheme.screenBg;

  const currentSegName = text(snapshot.currentSegment.name);
  const currentSegSpeed = text(snapshot.currentSegment.target_speed);
  const currentSegNotes = text(snapshot.currentSegment.notes);

  const totalProgressRatio = Math.min(1, Math.max(0, snapshot.totalProgress));
  const totalProgressPct = Math.round(totalProgressRatio * 100);
  const showSpotlight = snapshot.isPreTransitionWarning && !isScrubbingSegment;
  const currentPace = showPace ? formatPaceFromTargetSpeed(currentSegSpeed) : null;
  const { speed: currentSpeedPrimary, detail: currentSpeedDetail } =
    splitTargetSpeed(currentSegSpeed);
  const isLongSpeedLabel = currentSpeedPrimary.length > 14;
  const segmentTickPercents = schedule.segments
    .slice(1)
    .map((seg) => (seg.start_seconds / schedule.total_duration_seconds) * 100);

  return (
    <div
      className={`flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-gradient-to-b text-white transition-colors duration-500 ${bgGradient}`}
      style={{
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.5rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right, 0px))",
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-lg flex-1 flex-col justify-between gap-1 sm:gap-3 overflow-hidden">
        {/* Top HUD & overall workout progress */}
        <header className="space-y-1 sm:space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleExitClick}
              aria-label={t.timer.exitAria}
              className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-black/20 text-white transition active:scale-95 hover:bg-black/35"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0 text-center">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/85">
                {t.timer.segmentCounter(snapshot.currentSegmentIndex + 1, schedule.segment_count)}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold tabular-nums text-white/80">
                {formatClock(Math.floor(snapshot.totalElapsedMs / 1000))} /{" "}
                {formatClock(schedule.total_duration_seconds)} · {totalProgressPct}%
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePace}
                aria-label={showPace ? t.timer.hidePaceAria : t.timer.showPaceAria}
                aria-pressed={showPace}
                className={`flex h-9 sm:h-11 items-center justify-center rounded-xl border px-2 sm:px-2.5 text-[11px] sm:text-xs font-extrabold tracking-tight transition active:scale-95 ${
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
                aria-label={isMuted ? t.timer.unmuteAria : t.timer.muteAria}
                aria-pressed={isMuted}
                className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-white/20 bg-black/20 text-white transition active:scale-95 hover:bg-black/35"
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4 sm:h-5 sm:w-5 text-white/60" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <TimeScrubber
            label={t.timer.workoutTimelineLabel}
            valueText={t.timer.workoutTimelineValue(
              formatClock(Math.floor(snapshot.totalElapsedMs / 1000)),
              formatClock(schedule.total_duration_seconds),
              totalProgressPct,
            )}
            valueMs={snapshot.totalElapsedMs}
            maxMs={snapshot.totalDurationMs}
            tickPercents={segmentTickPercents}
            trackHeightClass="h-2.5 sm:h-3.5"
            thumbSizePx={20}
            onSeek={seekTo}
          />
        </header>

        {/* Center Hero */}
        {isReadyCountdown ? (
          <main className="flex flex-1 flex-col items-center justify-center gap-3 sm:gap-6 py-2 text-center min-h-0 overflow-hidden">
            <span className="rounded-full border border-indigo-300/40 bg-indigo-400/20 px-3 sm:px-4 py-1 text-[11px] sm:text-xs font-bold uppercase tracking-widest text-indigo-100 shrink-0">
              {t.timer.getReady}
            </span>

            <div
              className="text-7xl sm:text-8xl md:text-[8.5rem] leading-none font-black tabular-nums tracking-tight text-white drop-shadow-lg shrink-0"
              aria-live="assertive"
            >
              {snapshot.readySecondsRemaining}
            </div>

            <div className="w-full rounded-2xl border border-white/15 bg-black/25 px-4 py-3 sm:px-5 sm:py-4 shrink-0">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/70">
                {t.timer.startingWith}
              </p>
              <h1 className="mt-0.5 sm:mt-1 text-base sm:text-xl font-bold text-white line-clamp-1">
                {currentSegName}
              </h1>
              <p className="mt-1.5 sm:mt-2 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-1.5 sm:px-4 sm:py-2 text-xl sm:text-2xl font-black tabular-nums text-white">
                <Gauge className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" aria-hidden="true" />
                <span>{currentSpeedPrimary}</span>
              </p>
              {(currentSpeedDetail || currentPace) && (
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs sm:text-sm font-semibold tabular-nums text-white/80">
                  {currentSpeedDetail && (
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white/95">
                      {currentSpeedDetail}
                    </span>
                  )}
                  {currentPace && <span>{currentPace}</span>}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={skipReady}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-semibold text-white transition active:scale-95 hover:bg-white/20 shrink-0 mt-1 sm:mt-0"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              {t.timer.skipCountdown}
            </button>
          </main>
        ) : (
          <main className="relative flex flex-1 flex-col justify-between py-1 min-h-0 overflow-hidden">
            {/* Current segment content softly recedes during the 10-second switch takeover */}
            <div
              className={`flex flex-1 flex-col items-center justify-center gap-3 sm:gap-4 transition-[opacity,transform] duration-300 min-h-0 ${
                showSpotlight
                  ? "pointer-events-none scale-95 opacity-15"
                  : "scale-100 opacity-100"
              }`}
              aria-hidden={showSpotlight}
            >
              <div className="flex w-full flex-col items-center text-center">
                <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                  <span
                    className={`rounded-full border px-3 py-0.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-widest ${phaseTheme.badgeBg}`}
                  >
                    {phaseLabel}
                  </span>
                  {isPaused && (
                    <span className="rounded-full border border-white/40 bg-white/20 px-3 py-0.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-widest text-white">
                      {t.timer.paused}
                    </span>
                  )}
                </div>

                <h1 className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-extrabold leading-tight text-white max-w-full">
                  {currentSegName}
                </h1>

                <div
                  className="mt-1 text-[clamp(5.25rem,25vw,7.5rem)] leading-[0.95] font-black tabular-nums tracking-tighter text-white drop-shadow-md shrink-0"
                  aria-label={t.timer.timeRemainingAria(
                    formatRemainingMs(snapshot.segmentRemainingMs),
                  )}
                >
                  {formatRemainingMs(snapshot.segmentRemainingMs)}
                </div>

                <div
                  className={`mt-3 flex w-full flex-col items-center justify-center rounded-3xl border px-5 py-3.5 sm:py-4 shadow-lg shrink-0 ${phaseTheme.speedCardBg}`}
                >
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <Gauge
                      className="h-6 w-6 sm:h-8 sm:w-8 shrink-0 text-white/85"
                      aria-hidden="true"
                    />
                    <span
                      className={`font-black leading-tight tracking-tight tabular-nums text-white ${
                        isLongSpeedLabel
                          ? "text-[clamp(1.65rem,7.2vw,2.5rem)]"
                          : "text-[clamp(2.35rem,10.5vw,3.35rem)]"
                      }`}
                    >
                      {currentSpeedPrimary}
                    </span>
                  </div>
                  {(currentSpeedDetail || currentPace) && (
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm sm:text-base font-bold tabular-nums text-white/85">
                      {currentSpeedDetail && (
                        <span className="rounded-full bg-white/15 px-3 py-0.5 text-white">
                          {currentSpeedDetail}
                        </span>
                      )}
                      {currentPace && (
                        <span className="text-white/80">{currentPace}</span>
                      )}
                    </div>
                  )}
                </div>

                {currentSegNotes && (
                  <p className="mt-2 text-xs sm:text-sm font-medium text-white/85 line-clamp-2 sm:line-clamp-none max-w-full">
                    {currentSegNotes}
                  </p>
                )}
              </div>

              {/* Draggable current segment scrubber */}
              <div className="w-full space-y-0.5 px-1 shrink-0">
                <TimeScrubber
                  label={t.timer.segmentTimelineLabel}
                  valueText={t.timer.segmentTimelineValue(
                    formatClock(Math.floor(snapshot.segmentElapsedMs / 1000)),
                    formatClock(snapshot.currentSegment.duration_seconds),
                  )}
                  valueMs={snapshot.segmentElapsedMs}
                  maxMs={snapshot.currentSegment.duration_seconds * 1000}
                  trackHeightClass="h-2.5 sm:h-3"
                  thumbSizePx={18}
                  onSeek={seekSegmentTo}
                  onScrubStart={() => setIsScrubbingSegment(true)}
                  onScrubEnd={() => setIsScrubbingSegment(false)}
                />
                <div className="flex justify-between text-[11px] sm:text-xs font-medium tabular-nums text-white/75">
                  <span>{formatClock(Math.floor(snapshot.segmentElapsedMs / 1000))}</span>
                  <span>{formatClock(snapshot.currentSegment.duration_seconds)}</span>
                </div>
              </div>
            </div>

            <div className="shrink-0 pt-1">
              <UpNextBanner
                nextSegment={snapshot.nextSegment}
                showPace={showPace}
                hidden={showSpotlight}
              />
            </div>

            {/* Elevated center takeover card in the last 10 seconds before switching */}
            {showSpotlight && (
              <div className="absolute inset-0 z-10 flex items-center justify-center p-2">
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
        <footer className="pt-1 shrink-0">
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
          {t.exitDialog.title}
        </h1>
        <p className="mt-2 text-sm text-slate-300">{t.exitDialog.body}</p>
        <form method="dialog" className="mt-6 flex flex-col gap-2.5 sm:flex-row-reverse">
          <button
            value="cancel"
            autoFocus
            className="flex-1 rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-950 transition active:scale-95 hover:bg-white"
          >
            {t.exitDialog.keepRunning}
          </button>
          <button
            value="exit"
            className="flex-1 rounded-xl border border-rose-500/40 bg-rose-600/20 px-4 py-3 text-sm font-bold text-rose-200 transition active:scale-95 hover:bg-rose-600/35"
          >
            {t.exitDialog.endWorkout}
          </button>
        </form>
      </dialog>
    </div>
  );
}
