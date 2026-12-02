import { useCallback, useEffect, useRef, useState } from "react";

import { soundEngine } from "../audio/soundEngine";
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
import type { ScheduleDetail } from "../types/schedule";
import { useWakeLock, type WakeLockState } from "./useWakeLock";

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
}

export function useIntervalTimer(
  schedule: ScheduleDetail,
  options?: UseIntervalTimerOptions,
): UseIntervalTimerResult {
  const autoStart = options?.autoStart ?? false;

  const [timerState, setTimerState] = useState<TimerState>(() =>
    autoStart ? startWorkout(Date.now()) : createInitialTimerState(),
  );
  const stateRef = useRef<TimerState>(timerState);

  const [snapshot, setSnapshot] = useState<TimerSnapshot>(
    () => evaluateTimer(timerState, schedule, Date.now()).snapshot,
  );
  const lastSnapshotRef = useRef<TimerSnapshot | null>(null);
  const scheduleIdRef = useRef<string>(schedule.id);

  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());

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
    setSnapshot(evaluated.snapshot);
  }, [schedule, autoStart]);

  const isTicking =
    timerState.status === "running" || timerState.status === "ready_countdown";

  const wakeLock = useWakeLock(isTicking);

  useEffect(() => {
    if (!isTicking) return;

    let rafId: number | null = null;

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

      lastSnapshotRef.current = nextSnapshot;
      if (nextState.status !== stateRef.current.status) {
        stateRef.current = nextState;
        setTimerState(nextState);
      } else {
        stateRef.current = nextState;
      }
      setSnapshot(nextSnapshot);
    };

    const loop = (): void => {
      tick();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    // Secondary low-frequency fallback ensures cues still fire if rAF pauses briefly
    const intervalId = window.setInterval(tick, 200);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.clearInterval(intervalId);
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
      }
      stateRef.current = evaluatedState;
      lastSnapshotRef.current = evaluatedSnapshot;
      setTimerState(evaluatedState);
      setSnapshot(evaluatedSnapshot);
    },
    [schedule],
  );

  const start = useCallback(() => {
    soundEngine.unlock();
    lastSnapshotRef.current = null;
    commitState(startWorkout(Date.now()), true);
  }, [commitState]);

  const skipReady = useCallback(() => {
    soundEngine.unlock();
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
