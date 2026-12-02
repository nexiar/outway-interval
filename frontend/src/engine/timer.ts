import type { Phase, ScheduleDetail, SegmentDetail } from "../types/schedule";

export const READY_COUNTDOWN_MS = 3_000;
export const PRE_TRANSITION_WARNING_MS = 10_000;
export const COUNTDOWN_BEEP_SECONDS = 3;
export const PREV_SEGMENT_RESTART_THRESHOLD_MS = 3_000;

export type TimerStatus = "idle" | "ready_countdown" | "running" | "paused" | "completed";

export interface TimerState {
  status: TimerStatus;
  /** Remaining ms in the pre-start Get Ready countdown (0 once workout starts). */
  readyRemainingMs: number;
  /** Accumulated workout elapsed time in ms (0..totalDurationMs). */
  elapsedMs: number;
  /** Wall-clock timestamp (Date.now()) when the active period began, or null when not ticking. */
  anchorTimestampMs: number | null;
  /** Snapshot of readyRemainingMs (in ready_countdown) or elapsedMs (in running) at anchorTimestampMs. */
  anchorOffsetMs: number;
  /** Remembers whether pause happened during ready_countdown or running. */
  pausedFrom: "ready_countdown" | "running" | null;
}

export interface TimerSnapshot {
  status: TimerStatus;
  readySecondsRemaining: number;
  totalDurationMs: number;
  totalElapsedMs: number;
  totalRemainingMs: number;
  totalProgress: number;
  currentSegmentIndex: number;
  currentSegment: SegmentDetail;
  nextSegment: SegmentDetail | null;
  segmentElapsedMs: number;
  segmentRemainingMs: number;
  segmentRemainingSeconds: number;
  segmentProgress: number;
  isPreTransitionWarning: boolean;
}

export type AudioCue =
  | { type: "countdown_beep"; secondsLeft: 1 | 2 | 3 }
  | { type: "start_workout" }
  | { type: "segment_change"; toPhase: Phase }
  | { type: "workout_complete" };

export function createInitialTimerState(): TimerState {
  return {
    status: "idle",
    readyRemainingMs: READY_COUNTDOWN_MS,
    elapsedMs: 0,
    anchorTimestampMs: null,
    anchorOffsetMs: 0,
    pausedFrom: null,
  };
}

export function startWorkout(nowMs: number): TimerState {
  return {
    status: "ready_countdown",
    readyRemainingMs: READY_COUNTDOWN_MS,
    elapsedMs: 0,
    anchorTimestampMs: nowMs,
    anchorOffsetMs: READY_COUNTDOWN_MS,
    pausedFrom: null,
  };
}

export function skipReadyCountdown(nowMs: number): TimerState {
  return {
    status: "running",
    readyRemainingMs: 0,
    elapsedMs: 0,
    anchorTimestampMs: nowMs,
    anchorOffsetMs: 0,
    pausedFrom: null,
  };
}

export function pauseWorkout(
  state: TimerState,
  schedule: ScheduleDetail,
  nowMs: number,
): TimerState {
  const { state: current } = evaluateTimer(state, schedule, nowMs);
  if (current.status !== "running" && current.status !== "ready_countdown") {
    return current;
  }

  return {
    ...current,
    status: "paused",
    anchorTimestampMs: null,
    anchorOffsetMs:
      current.status === "ready_countdown" ? current.readyRemainingMs : current.elapsedMs,
    pausedFrom: current.status,
  };
}

export function resumeWorkout(state: TimerState, nowMs: number): TimerState {
  if (state.status !== "paused") {
    return state;
  }

  const targetStatus = state.pausedFrom ?? "running";
  return {
    ...state,
    status: targetStatus,
    anchorTimestampMs: nowMs,
    anchorOffsetMs: targetStatus === "ready_countdown" ? state.readyRemainingMs : state.elapsedMs,
    pausedFrom: null,
  };
}

export function skipNextSegment(
  state: TimerState,
  schedule: ScheduleDetail,
  nowMs: number,
): TimerState {
  const { state: current, snapshot } = evaluateTimer(state, schedule, nowMs);

  if (current.status === "ready_countdown" || current.pausedFrom === "ready_countdown") {
    return skipReadyCountdown(nowMs);
  }
  if (current.status === "idle" || current.status === "completed") {
    return current;
  }

  const nextIndex = snapshot.currentSegmentIndex + 1;
  const totalDurationMs = schedule.total_duration_seconds * 1000;

  if (nextIndex >= schedule.segments.length) {
    return {
      status: "completed",
      readyRemainingMs: 0,
      elapsedMs: totalDurationMs,
      anchorTimestampMs: null,
      anchorOffsetMs: totalDurationMs,
      pausedFrom: null,
    };
  }

  const targetElapsedMs = schedule.segments[nextIndex].start_seconds * 1000;
  return jumpToElapsed(current, targetElapsedMs, nowMs);
}

export function skipPreviousSegment(
  state: TimerState,
  schedule: ScheduleDetail,
  nowMs: number,
): TimerState {
  const { state: current, snapshot } = evaluateTimer(state, schedule, nowMs);

  if (current.status === "idle" || current.status === "ready_countdown") {
    return current;
  }

  if (current.status === "completed") {
    const lastSegment = schedule.segments[schedule.segments.length - 1];
    return {
      status: "running",
      readyRemainingMs: 0,
      elapsedMs: lastSegment.start_seconds * 1000,
      anchorTimestampMs: nowMs,
      anchorOffsetMs: lastSegment.start_seconds * 1000,
      pausedFrom: null,
    };
  }

  // If more than 3 seconds into the current segment, restart this segment;
  // otherwise jump back to the start of the previous segment.
  const targetIndex =
    snapshot.segmentElapsedMs > PREV_SEGMENT_RESTART_THRESHOLD_MS
      ? snapshot.currentSegmentIndex
      : Math.max(0, snapshot.currentSegmentIndex - 1);

  const targetElapsedMs = schedule.segments[targetIndex].start_seconds * 1000;
  return jumpToElapsed(current, targetElapsedMs, nowMs);
}

/**
 * Jump directly to an arbitrary elapsed position in the workout (e.g. scrubbing the session slider).
 * Preserves paused state when paused; otherwise continues running smoothly from the new time.
 */
export function seekWorkout(
  state: TimerState,
  schedule: ScheduleDetail,
  targetElapsedMs: number,
  nowMs: number,
): TimerState {
  const { state: current } = evaluateTimer(state, schedule, nowMs);
  const totalDurationMs = schedule.total_duration_seconds * 1000;
  const clampedMs = Math.min(Math.max(0, targetElapsedMs), totalDurationMs);

  if (clampedMs >= totalDurationMs) {
    return {
      status: "completed",
      readyRemainingMs: 0,
      elapsedMs: totalDurationMs,
      anchorTimestampMs: null,
      anchorOffsetMs: totalDurationMs,
      pausedFrom: null,
    };
  }

  return jumpToElapsed(current, clampedMs, nowMs);
}

/**
 * Jump to an elapsed offset within the current segment (e.g. scrubbing the segment slider).
 */
export function seekWithinSegment(
  state: TimerState,
  schedule: ScheduleDetail,
  targetSegmentElapsedMs: number,
  nowMs: number,
): TimerState {
  const { state: current, snapshot } = evaluateTimer(state, schedule, nowMs);
  const segStartMs = snapshot.currentSegment.start_seconds * 1000;
  const segDurationMs = snapshot.currentSegment.duration_seconds * 1000;
  const clampedOffsetMs = Math.min(Math.max(0, targetSegmentElapsedMs), segDurationMs);
  return seekWorkout(current, schedule, segStartMs + clampedOffsetMs, nowMs);
}

function jumpToElapsed(state: TimerState, targetElapsedMs: number, nowMs: number): TimerState {
  if (state.status === "paused") {
    return {
      ...state,
      readyRemainingMs: 0,
      elapsedMs: targetElapsedMs,
      anchorTimestampMs: null,
      anchorOffsetMs: targetElapsedMs,
      pausedFrom: "running",
    };
  }

  return {
    status: "running",
    readyRemainingMs: 0,
    elapsedMs: targetElapsedMs,
    anchorTimestampMs: nowMs,
    anchorOffsetMs: targetElapsedMs,
    pausedFrom: null,
  };
}

/**
 * Pure wall-clock evaluation: computes the exact state and UI snapshot at `nowMs`.
 * Never drifts even if the browser throttles timers or the tab is backgrounded.
 */
export function evaluateTimer(
  state: TimerState,
  schedule: ScheduleDetail,
  nowMs: number,
): { state: TimerState; snapshot: TimerSnapshot } {
  const totalDurationMs = schedule.total_duration_seconds * 1000;
  let nextState = state;

  if (state.status === "ready_countdown" && state.anchorTimestampMs !== null) {
    const deltaMs = Math.max(0, nowMs - state.anchorTimestampMs);
    const remainingReadyMs = state.anchorOffsetMs - deltaMs;

    if (remainingReadyMs > 0) {
      nextState = {
        ...state,
        readyRemainingMs: remainingReadyMs,
      };
    } else {
      // Carry over any ms elapsed past the end of the Get Ready countdown into Segment 1.
      const overflowElapsedMs = Math.min(-remainingReadyMs, totalDurationMs);
      if (overflowElapsedMs >= totalDurationMs) {
        nextState = {
          status: "completed",
          readyRemainingMs: 0,
          elapsedMs: totalDurationMs,
          anchorTimestampMs: null,
          anchorOffsetMs: totalDurationMs,
          pausedFrom: null,
        };
      } else {
        nextState = {
          status: "running",
          readyRemainingMs: 0,
          elapsedMs: overflowElapsedMs,
          anchorTimestampMs: nowMs,
          anchorOffsetMs: overflowElapsedMs,
          pausedFrom: null,
        };
      }
    }
  } else if (state.status === "running" && state.anchorTimestampMs !== null) {
    const deltaMs = Math.max(0, nowMs - state.anchorTimestampMs);
    const rawElapsedMs = state.anchorOffsetMs + deltaMs;

    if (rawElapsedMs >= totalDurationMs) {
      nextState = {
        status: "completed",
        readyRemainingMs: 0,
        elapsedMs: totalDurationMs,
        anchorTimestampMs: null,
        anchorOffsetMs: totalDurationMs,
        pausedFrom: null,
      };
    } else {
      nextState = {
        ...state,
        elapsedMs: rawElapsedMs,
      };
    }
  }

  return {
    state: nextState,
    snapshot: buildSnapshot(nextState, schedule),
  };
}

function buildSnapshot(state: TimerState, schedule: ScheduleDetail): TimerSnapshot {
  const totalDurationMs = schedule.total_duration_seconds * 1000;
  const clampedElapsedMs = Math.min(Math.max(0, state.elapsedMs), totalDurationMs);
  const totalRemainingMs = Math.max(0, totalDurationMs - clampedElapsedMs);

  const segmentIndex = findSegmentIndex(schedule.segments, clampedElapsedMs);
  const currentSegment = schedule.segments[segmentIndex];
  const nextSegment =
    segmentIndex + 1 < schedule.segments.length ? schedule.segments[segmentIndex + 1] : null;

  const segStartMs = currentSegment.start_seconds * 1000;
  const segDurationMs = currentSegment.duration_seconds * 1000;
  const segmentElapsedMs =
    state.status === "completed"
      ? segDurationMs
      : Math.min(Math.max(0, clampedElapsedMs - segStartMs), segDurationMs);
  const segmentRemainingMs = Math.max(0, segDurationMs - segmentElapsedMs);
  const segmentRemainingSeconds = Math.ceil(segmentRemainingMs / 1000);

  const readySecondsRemaining =
    state.status === "ready_countdown" || state.pausedFrom === "ready_countdown"
      ? Math.ceil(state.readyRemainingMs / 1000)
      : 0;

  return {
    status: state.status,
    readySecondsRemaining,
    totalDurationMs,
    totalElapsedMs: clampedElapsedMs,
    totalRemainingMs,
    totalProgress: totalDurationMs > 0 ? clampedElapsedMs / totalDurationMs : 0,
    currentSegmentIndex: segmentIndex,
    currentSegment,
    nextSegment,
    segmentElapsedMs,
    segmentRemainingMs,
    segmentRemainingSeconds,
    segmentProgress: segDurationMs > 0 ? segmentElapsedMs / segDurationMs : 0,
    isPreTransitionWarning:
      state.status === "running" &&
      segmentRemainingMs > 0 &&
      segmentRemainingMs <= PRE_TRANSITION_WARNING_MS,
  };
}

function findSegmentIndex(segments: SegmentDetail[], elapsedMs: number): number {
  for (let i = 0; i < segments.length; i += 1) {
    if (elapsedMs < segments[i].end_seconds * 1000) {
      return i;
    }
  }
  return segments.length - 1;
}

/**
 * Pure audio cue detector comparing the previous and current snapshots.
 * Returns at most one cue per tick so rapid 60fps animation frames never double-fire tones.
 */
export function detectAudioCues(
  prev: TimerSnapshot | null,
  next: TimerSnapshot,
): AudioCue[] {
  // Entering Get Ready countdown (initial "3" beep)
  if (
    next.status === "ready_countdown" &&
    (prev === null || prev.status === "idle") &&
    next.readySecondsRemaining >= 1 &&
    next.readySecondsRemaining <= COUNTDOWN_BEEP_SECONDS
  ) {
    return [{ type: "countdown_beep", secondsLeft: next.readySecondsRemaining as 1 | 2 | 3 }];
  }

  if (prev === null) {
    return [];
  }

  // Counting down 3 -> 2 -> 1 during Get Ready
  if (
    prev.status === "ready_countdown" &&
    next.status === "ready_countdown" &&
    next.readySecondsRemaining < prev.readySecondsRemaining &&
    next.readySecondsRemaining >= 1 &&
    next.readySecondsRemaining <= COUNTDOWN_BEEP_SECONDS
  ) {
    return [{ type: "countdown_beep", secondsLeft: next.readySecondsRemaining as 1 | 2 | 3 }];
  }

  // Transitioning from Get Ready into Segment 1
  if (prev.status === "ready_countdown" && next.status === "running") {
    return [{ type: "start_workout" }];
  }

  // Workout completed
  if (prev.status !== "completed" && next.status === "completed") {
    return [{ type: "workout_complete" }];
  }

  // Active workout cues
  if (prev.status === "running" && next.status === "running") {
    if (next.currentSegmentIndex !== prev.currentSegmentIndex) {
      return [{ type: "segment_change", toPhase: next.currentSegment.phase }];
    }

    if (
      next.segmentRemainingSeconds < prev.segmentRemainingSeconds &&
      next.segmentRemainingSeconds >= 1 &&
      next.segmentRemainingSeconds <= COUNTDOWN_BEEP_SECONDS
    ) {
      return [{ type: "countdown_beep", secondsLeft: next.segmentRemainingSeconds as 1 | 2 | 3 }];
    }
  }

  return [];
}

/** Format a whole number of seconds as MM:SS (e.g., 240 -> "04:00", 2280 -> "38:00"). */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Format remaining milliseconds as MM:SS, rounding up so "00:01" holds for the final second. */
export function formatRemainingMs(remainingMs: number): string {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  return formatClock(seconds);
}

export interface WorkoutCompletionStats {
  totalDurationSeconds: number;
  segmentCount: number;
  workSegmentCount: number;
  workDurationSeconds: number;
}

/** Aggregate completed workout metrics shown on the celebration screen. */
export function summarizeSchedule(schedule: ScheduleDetail): WorkoutCompletionStats {
  let workSegmentCount = 0;
  let workDurationSeconds = 0;

  for (const segment of schedule.segments) {
    if (segment.phase === "work") {
      workSegmentCount += 1;
      workDurationSeconds += segment.duration_seconds;
    }
  }

  return {
    totalDurationSeconds: schedule.total_duration_seconds,
    segmentCount: schedule.segment_count,
    workSegmentCount,
    workDurationSeconds,
  };
}

