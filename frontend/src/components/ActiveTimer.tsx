import { useId, useRef, useState } from "react";
import { FastForward, Speech, Volume2, VolumeX, X } from "lucide-react";

import { speechEngine } from "../audio/speechEngine";
import { estimateElapsedDistanceKm, formatLiveDistance } from "../engine/distance";
import { clearActiveSession } from "../engine/sessionStorage";
import { formatClock, formatRemainingMs, type TimerState } from "../engine/timer";
import type { AudioMode } from "../hooks/useAudioMode";
import { useIntervalTimer } from "../hooks/useIntervalTimer";
import { useI18n } from "../i18n";
import { PHASE_THEMES } from "../theme/phases";
import type { ScheduleDetail } from "../types/schedule";
import { SpeedReadout } from "./SpeedReadout";
import { TimeScrubber } from "./TimeScrubber";
import { TimerControls } from "./TimerControls";
import { UpNextBanner, UpNextSpotlight } from "./UpNextBanner";
import { WorkoutComplete } from "./WorkoutComplete";

interface ActiveTimerProps {
  schedule: ScheduleDetail;
  showPace: boolean;
  audioMode?: AudioMode;
  initialTimerState?: TimerState | null;
  sliderSpeedKmh?: number | null;
  onTogglePace: () => void;
  onCycleAudioMode?: () => void;
  onExit: () => void;
}

export function ActiveTimer({
  schedule,
  showPace,
  audioMode,
  initialTimerState = null,
  sliderSpeedKmh = null,
  onTogglePace,
  onCycleAudioMode,
  onExit,
}: ActiveTimerProps) {
  const { lang, t, text } = useI18n();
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
  } = useIntervalTimer(schedule, {
    autoStart: true,
    initialState: initialTimerState,
    sliderSpeedKmh,
    voiceEnabled: audioMode === "voice",
    showPace,
    lang,
    resolveText: text,
  });

  const effectiveAudioMode: AudioMode = audioMode ?? (isMuted ? "muted" : "beeps");
  const handleAudioClick = onCycleAudioMode ?? toggleMute;

  const [isScrubbingSegment, setIsScrubbingSegment] = useState(false);
  const exitDialogRef = useRef<HTMLDialogElement | null>(null);
  const exitDialogTitleId = useId();

  const handleExitClick = (): void => {
    if (snapshot.status === "completed" || snapshot.status === "idle") {
      speechEngine.cancel();
      clearActiveSession();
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
      speechEngine.cancel();
      clearActiveSession();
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
  const bgSurface = isReadyCountdown ? "bg-[#0A0B0D]" : phaseTheme.screenBg;

  const currentSegName = text(snapshot.currentSegment.name);
  const currentSegSpeed = text(snapshot.currentSegment.target_speed);
  const currentSegNotes = text(snapshot.currentSegment.notes);

  const totalProgressRatio = Math.min(1, Math.max(0, snapshot.totalProgress));
  const totalProgressPct = Math.round(totalProgressRatio * 100);
  const liveDistanceKm = estimateElapsedDistanceKm(schedule, snapshot.totalElapsedMs);
  const showSpotlight = snapshot.isPreTransitionWarning && !isScrubbingSegment;
  const segmentTickPercents = schedule.segments
    .slice(1)
    .map((seg) => (seg.start_seconds / schedule.total_duration_seconds) * 100);

  return (
    <div
      className={`flex h-dvh max-h-dvh w-full flex-col overflow-hidden text-white transition-colors duration-500 ${bgSurface}`}
      style={{
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.5rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.65rem)",
        paddingLeft: "max(0.85rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(0.85rem, env(safe-area-inset-right, 0px))",
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-lg flex-1 flex-col justify-between gap-1 sm:gap-2 overflow-hidden">
        {/* Top HUD & overall workout progress */}
        <header className="space-y-1 sm:space-y-1.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleExitClick}
              aria-label={t.timer.exitAria}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/25 text-white transition active:scale-95 hover:bg-black/40"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0 text-center">
              <p className="text-xs font-semibold tabular-nums text-white/90">
                {t.timer.segmentCounter(snapshot.currentSegmentIndex + 1, schedule.segment_count)}
              </p>
              <p className="text-[11px] font-medium tabular-nums text-white/75">
                {formatClock(Math.floor(snapshot.totalElapsedMs / 1000))} /{" "}
                {formatClock(schedule.total_duration_seconds)}
                {liveDistanceKm !== null && ` · ${formatLiveDistance(liveDistanceKm, lang)}`}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePace}
                aria-label={showPace ? t.timer.hidePaceAria : t.timer.showPaceAria}
                aria-pressed={showPace}
                className={`flex h-10 items-center justify-center rounded-xl px-2.5 text-xs font-bold tracking-tight transition active:scale-95 ${
                  showPace
                    ? "bg-white text-[#0A0B0D]"
                    : "bg-black/25 text-white/80 hover:bg-black/40 hover:text-white"
                }`}
              >
                min/km
              </button>

              <button
                type="button"
                onClick={handleAudioClick}
                aria-label={
                  effectiveAudioMode === "voice"
                    ? t.audio.voiceAria
                    : effectiveAudioMode === "muted"
                      ? t.audio.mutedAria
                      : t.audio.beepsAria
                }
                aria-pressed={effectiveAudioMode === "voice"}
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition active:scale-95 ${
                  effectiveAudioMode === "voice"
                    ? "bg-white text-[#0A0B0D]"
                    : "bg-black/25 text-white hover:bg-black/40"
                }`}
              >
                {effectiveAudioMode === "voice" ? (
                  <Speech className="h-5 w-5" aria-hidden="true" />
                ) : effectiveAudioMode === "muted" ? (
                  <VolumeX className="h-5 w-5 text-white/60" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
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
            trackHeightClass="h-2.5 sm:h-3"
            thumbSizePx={18}
            onSeek={seekTo}
          />
        </header>

        {/* Center Hero */}
        {isReadyCountdown ? (
          <main className="flex flex-1 flex-col items-center justify-between py-4 text-center min-h-0 overflow-hidden">
            <div className="pt-2">
              <p className="text-sm font-medium text-[#9299A6]">{t.timer.getReady}</p>
            </div>

            <div
              className="font-display-num text-[clamp(6.5rem,30vw,9.5rem)] leading-[0.86] font-bold text-white shrink-0"
              aria-live="assertive"
            >
              {snapshot.readySecondsRemaining}
            </div>

            <div className="w-full space-y-3 shrink-0">
              <div>
                <p className="text-xs font-medium text-[#9299A6]">{t.timer.startingWith}</p>
                <h1 className="mt-0.5 text-lg font-bold text-[#F7F8FA] line-clamp-1">
                  {currentSegName}
                </h1>
              </div>

              <SpeedReadout targetSpeed={currentSegSpeed} showPace={showPace} compact />

              <button
                type="button"
                onClick={skipReady}
                className="inline-flex items-center gap-2 rounded-full border border-[#232832] bg-[#13161B] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#F7F8FA] transition active:scale-95 hover:border-[#343B49]"
              >
                <FastForward className="h-4 w-4" aria-hidden="true" />
                {t.timer.skipCountdown}
              </button>
            </div>
          </main>
        ) : (
          <main className="relative flex flex-1 flex-col justify-between min-h-0 overflow-hidden">
            {/* Current segment content softly recedes during the 10-second switch takeover */}
            <div
              className={`flex flex-1 flex-col justify-between py-1 sm:py-2 transition-[opacity,transform] duration-300 min-h-0 ${
                showSpotlight
                  ? "pointer-events-none scale-95 opacity-15"
                  : "scale-100 opacity-100"
              }`}
              aria-hidden={showSpotlight}
            >
              {/* Segment identity anchored cleanly at top, well separated from the clock */}
              <div className="text-center pt-0.5 shrink-0">
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-medium text-white/75">{phaseLabel}</span>
                  {isPaused && (
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold text-white">
                      {t.timer.paused}
                    </span>
                  )}
                </div>
                <h1 className="mt-0.5 text-base sm:text-lg font-semibold leading-snug text-white/95 line-clamp-1">
                  {currentSegName}
                </h1>
              </div>

              {/* Undisputed hero: giant countdown with generous breathing room */}
              <div className="flex flex-1 flex-col items-center justify-center my-2 min-h-0">
                <div
                  className="font-display-num text-[clamp(6.25rem,30vw,8.75rem)] leading-none font-bold text-white drop-shadow-md"
                  aria-label={t.timer.timeRemainingAria(
                    formatRemainingMs(snapshot.segmentRemainingMs),
                  )}
                >
                  {formatRemainingMs(snapshot.segmentRemainingMs)}
                </div>
              </div>

              {/* Baseline-locked Speed + Incline panel + optional note + segment scrubber */}
              <div className="w-full space-y-2 sm:space-y-2.5 shrink-0">
                <SpeedReadout targetSpeed={currentSegSpeed} showPace={showPace} />

                {currentSegNotes && (
                  <p className="mx-auto max-w-[34ch] text-center text-xs font-medium leading-snug text-white/80 line-clamp-2 sm:line-clamp-none">
                    {currentSegNotes}
                  </p>
                )}

                <div className="w-full space-y-0.5 px-0.5">
                  <TimeScrubber
                    label={t.timer.segmentTimelineLabel}
                    valueText={t.timer.segmentTimelineValue(
                      formatClock(Math.floor(snapshot.segmentElapsedMs / 1000)),
                      formatClock(snapshot.currentSegment.duration_seconds),
                    )}
                    valueMs={snapshot.segmentElapsedMs}
                    maxMs={snapshot.currentSegment.duration_seconds * 1000}
                    trackHeightClass="h-2 sm:h-2.5"
                    thumbSizePx={16}
                    onSeek={seekSegmentTo}
                    onScrubStart={() => setIsScrubbingSegment(true)}
                    onScrubEnd={() => setIsScrubbingSegment(false)}
                  />
                  <div className="flex justify-between text-[11px] font-medium tabular-nums text-white/75">
                    <span>{formatClock(Math.floor(snapshot.segmentElapsedMs / 1000))}</span>
                    <span>{formatClock(snapshot.currentSegment.duration_seconds)}</span>
                  </div>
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
        <footer className="pt-1.5 shrink-0">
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
        className="m-auto w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[#232832] bg-[#13161B] p-6 text-[#F7F8FA] shadow-2xl"
      >
        <h1 id={exitDialogTitleId} className="text-lg font-bold text-[#F7F8FA]">
          {t.exitDialog.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#9299A6]">{t.exitDialog.body}</p>
        <form method="dialog" className="mt-6 flex flex-col gap-2.5 sm:flex-row-reverse">
          <button
            value="cancel"
            autoFocus
            className="flex-1 rounded-xl bg-[#F7F8FA] px-4 py-3 text-sm font-bold text-[#0A0B0D] transition active:scale-95 hover:bg-white"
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
