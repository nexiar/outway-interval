import { useCallback, useEffect, useRef, useState } from "react";

import { soundEngine } from "../audio/soundEngine";
import { detectSpeechAnnouncement, speechEngine } from "../audio/speechEngine";
import {
  clearActiveSession,
  isPersistableTimerState,
  saveActiveSession,
} from "../engine/sessionStorage";
import {
  createInitialTimerState,
  detectAudioCues,
  evaluateTimer,
  pauseWorkout,
  resumeWorkout,
  seekWithinSegment,
  seekWorkout,
  skipNextSegment,
  skipPreviousSegment,
  skipReadyCountdown,
  startWorkout,
  type TimerSnapshot,
  type TimerState,
} from "../engine/timer";
import type { Language, LocalizedText } from "../i18n/en";
import type { ScheduleDetail } from "../types/schedule";
import { useWakeLock, type WakeLockState } from "./useWakeLock";

/** Lightweight evaluation cadence (100ms gives crisp <100ms audio cues without 60fps CPU drain). */
const TICK_INTERVAL_MS = 100;

/**
 * Determine whether a new snapshot produces any visible UI change so React
 * skips redundant re-renders between whole-second ticks and subtle bar steps.
 */
function hasVisualChange(prev: TimerSnapshot | null, next: TimerSnapshot): boolean {
  if (!prev) return true;
  if (prev.status !== next.status) return true;
  if (prev.readySecondsRemaining !== next.readySecondsRemaining) return true;
  if (prev.currentSegmentIndex !== next.currentSegmentIndex) return true;
  if (prev.segmentRemainingSeconds !== next.segmentRemainingSeconds) return true;
  if (prev.isPreTransitionWarning !== next.isPreTransitionWarning) return true;
  if (Math.floor(prev.totalElapsedMs / 1000) !== Math.floor(next.totalElapsedMs / 1000)) {
    return true;
  }
  if (Math.floor(prev.segmentElapsedMs / 1000) !== Math.floor(next.segmentElapsedMs / 1000)) {
    return true;
  }
  if (Math.round(prev.segmentProgress * 400) !== Math.round(next.segmentProgress * 400)) {
    return true;
  }
  return false;
}

export interface UseIntervalTimerResult {
  snapshot: TimerSnapshot;
  isMuted: boolean;
  wakeLock: WakeLockState;
  start: () => void;
  pause: () => void;
  resume: () => void;
  togglePlayPause: () => void;
  skipReady: () => void;
  nextSegment: () => void;
  previousSegment: () => void;
  seekTo: (targetElapsedMs: number) => void;
  seekSegmentTo: (targetSegmentElapsedMs: number) => void;
  restart: () => void;
  toggleMute: () => void;
}

export interface UseIntervalTimerOptions {
  autoStart?: boolean;
  /** Resume directly from a persisted TimerState instead of starting fresh. */
  initialState?: TimerState | null;
  /** Persist active running/paused progress to localStorage (default true). */
  persistSession?: boolean;
  /** Optional custom target interval speed (km/h) to persist alongside the active session. */
  sliderSpeedKmh?: number | null;
  /** Speak segment/speed announcements via Web Speech API (default false — beeps only). */
  voiceEnabled?: boolean;
  /** Include min/km pace in spoken announcements when true. */
  showPace?: boolean;
  /** Active UI language for spoken cues (defaults to "en"). */
  lang?: Language;
  /** Resolver for LocalizedText values when building spoken cues. */
  resolveText?: (value: LocalizedText | null | undefined) => string;
}

const defaultResolveText = (value: LocalizedText | null | undefined): string => {
  if (!value) return "";
  return typeof value === "string" ? value : value.en || value.sv;
};

export function useIntervalTimer(
  schedule: ScheduleDetail,
  options?: UseIntervalTimerOptions,
): UseIntervalTimerResult {
  const autoStart = options?.autoStart ?? false;
  const initialState = options?.initialState ?? null;
  const persistSession = options?.persistSession ?? true;
  const sliderSpeedKmh = options?.sliderSpeedKmh ?? null;
  const voiceEnabled = options?.voiceEnabled ?? false;
  const showPace = options?.showPace ?? false;
  const lang = options?.lang ?? "en";
  const resolveText = options?.resolveText ?? defaultResolveText;

  const voiceEnabledRef = useRef(voiceEnabled);
  voiceEnabledRef.current = voiceEnabled;
  const showPaceRef = useRef(showPace);
  showPaceRef.current = showPace;
  const langRef = useRef(lang);
  langRef.current = lang;
  const resolveTextRef = useRef(resolveText);
  resolveTextRef.current = resolveText;

  const [timerState, setTimerState] = useState<TimerState>(() => {
    const now = Date.now();
    if (initialState) {
      return evaluateTimer(initialState, schedule, now).state;
    }
    return autoStart ? startWorkout(now) : createInitialTimerState();
  });
  const stateRef = useRef<TimerState>(timerState);

  const [snapshot, setSnapshot] = useState<TimerSnapshot>(
    () => evaluateTimer(timerState, schedule, Date.now()).snapshot,
  );
  // Seed lastSnapshotRef when resuming so past transitions never replay audio chimes
  const lastSnapshotRef = useRef<TimerSnapshot | null>(initialState ? snapshot : null);
  const lastRenderedSnapshotRef = useRef<TimerSnapshot | null>(snapshot);
  const scheduleIdRef = useRef<string>(schedule.id);

  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());

  // Persist active workout transitions (and clear on completion) without writing on every tick
  useEffect(() => {
    if (!persistSession) return;
    if (timerState.status === "completed") {
      clearActiveSession();
    } else if (isPersistableTimerState(timerState)) {
      saveActiveSession(schedule, timerState, Date.now(), sliderSpeedKmh);
    }
  }, [persistSession, schedule, sliderSpeedKmh, timerState]);

  // Reset only when switching to a different schedule (not on StrictMode remount)
  useEffect(() => {
    if (scheduleIdRef.current === schedule.id) {
      return;
    }
    scheduleIdRef.current = schedule.id;
    const fresh = autoStart ? startWorkout(Date.now()) : createInitialTimerState();
    stateRef.current = fresh;
    setTimerState(fresh);
    const evaluated = evaluateTimer(fresh, schedule, Date.now());
    lastSnapshotRef.current = null;
    lastRenderedSnapshotRef.current = evaluated.snapshot;
    setSnapshot(evaluated.snapshot);
  }, [schedule, autoStart]);

  const isTicking =
    timerState.status === "running" || timerState.status === "ready_countdown";

  const wakeLock = useWakeLock(isTicking);

  useEffect(() => {
    if (!isTicking) return;

    const tick = (): void => {
      const now = Date.now();
      const { state: nextState, snapshot: nextSnapshot } = evaluateTimer(
        stateRef.current,
        schedule,
        now,
      );

      const cues = detectAudioCues(lastSnapshotRef.current, nextSnapshot);
      for (const cue of cues) {
        soundEngine.playCue(cue);
      }

      if (voiceEnabledRef.current) {
        const phrase = detectSpeechAnnouncement(
          lastSnapshotRef.current,
          nextSnapshot,
          langRef.current,
          resolveTextRef.current,
          showPaceRef.current,
        );
        if (phrase) {
          speechEngine.speak(phrase, langRef.current);
        }
      }

      lastSnapshotRef.current = nextSnapshot;
      if (nextState.status !== stateRef.current.status) {
        stateRef.current = nextState;
        setTimerState(nextState);
      } else {
        stateRef.current = nextState;
      }

      if (hasVisualChange(lastRenderedSnapshotRef.current, nextSnapshot)) {
        lastRenderedSnapshotRef.current = nextSnapshot;
        setSnapshot(nextSnapshot);
      }
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };

    tick();
    const intervalId = window.setInterval(tick, TICK_INTERVAL_MS);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isTicking, schedule]);

  const commitState = useCallback(
    (nextState: TimerState, fireCues: boolean) => {
      const { state: evaluatedState, snapshot: evaluatedSnapshot } = evaluateTimer(
        nextState,
        schedule,
        Date.now(),
      );
      if (fireCues) {
        const cues = detectAudioCues(lastSnapshotRef.current, evaluatedSnapshot);
        for (const cue of cues) {
          soundEngine.playCue(cue);
        }
        if (voiceEnabledRef.current) {
          const phrase = detectSpeechAnnouncement(
            lastSnapshotRef.current,
            evaluatedSnapshot,
            langRef.current,
            resolveTextRef.current,
            showPaceRef.current,
          );
          if (phrase) {
            speechEngine.speak(phrase, langRef.current);
          }
        }
      } else {
        speechEngine.cancel();
      }
      stateRef.current = evaluatedState;
      lastSnapshotRef.current = evaluatedSnapshot;
      lastRenderedSnapshotRef.current = evaluatedSnapshot;
      setTimerState(evaluatedState);
      setSnapshot(evaluatedSnapshot);
    },
    [schedule],
  );

  const start = useCallback(() => {
    soundEngine.unlock();
    if (voiceEnabledRef.current) {
      speechEngine.unlock();
    }
    lastSnapshotRef.current = null;
    commitState(startWorkout(Date.now()), true);
  }, [commitState]);

  const skipReady = useCallback(() => {
    soundEngine.unlock();
    if (voiceEnabledRef.current) {
      speechEngine.unlock();
    }
    commitState(skipReadyCountdown(Date.now()), true);
  }, [commitState]);

  const pause = useCallback(() => {
    commitState(pauseWorkout(stateRef.current, schedule, Date.now()), false);
  }, [commitState, schedule]);

  const resume = useCallback(() => {
    soundEngine.unlock();
    commitState(resumeWorkout(stateRef.current, Date.now()), false);
  }, [commitState]);

  const togglePlayPause = useCallback(() => {
    if (stateRef.current.status === "paused") {
      resume();
    } else if (
      stateRef.current.status === "running" ||
      stateRef.current.status === "ready_countdown"
    ) {
      pause();
    } else {
      start();
    }
  }, [pause, resume, start]);

  const nextSegment = useCallback(() => {
    soundEngine.unlock();
    const next = skipNextSegment(stateRef.current, schedule, Date.now());
    commitState(next, next.status === "completed");
  }, [commitState, schedule]);

  const previousSegment = useCallback(() => {
    soundEngine.unlock();
    commitState(skipPreviousSegment(stateRef.current, schedule, Date.now()), false);
  }, [commitState, schedule]);

  const seekTo = useCallback(
    (targetElapsedMs: number) => {
      soundEngine.unlock();
      const next = seekWorkout(stateRef.current, schedule, targetElapsedMs, Date.now());
      commitState(next, next.status === "completed");
    },
    [commitState, schedule],
  );

  const seekSegmentTo = useCallback(
    (targetSegmentElapsedMs: number) => {
      soundEngine.unlock();
      const next = seekWithinSegment(
        stateRef.current,
        schedule,
        targetSegmentElapsedMs,
        Date.now(),
      );
      commitState(next, next.status === "completed");
    },
    [commitState, schedule],
  );

  const restart = useCallback(() => {
    start();
  }, [start]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  return {
    snapshot,
    isMuted,
    wakeLock,
    start,
    pause,
    resume,
    togglePlayPause,
    skipReady,
    nextSegment,
    previousSegment,
    seekTo,
    seekSegmentTo,
    restart,
    toggleMute,
  };
}
