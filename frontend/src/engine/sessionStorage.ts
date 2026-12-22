import type { LocalizedText } from "../i18n/en";
import type { ScheduleDetail, ScheduleSummary } from "../types/schedule";
import type { TimerState } from "./timer";

export const ACTIVE_SESSION_STORAGE_KEY = "outway.activeSession.v1";

/** Paused workouts remain resumable for 30 minutes after pausing. */
export const PAUSED_SESSION_MAX_AGE_MS = 30 * 60 * 1000;

export interface PersistedWorkoutSession {
  version: 1;
  scheduleId: string;
  scheduleName: LocalizedText;
  totalDurationSeconds: number;
  segmentCount: number;
  timerState: TimerState;
  savedAtMs: number;
  sliderSpeedKmh?: number | null;
}

export interface ValidatedWorkoutSession extends PersistedWorkoutSession {
  /** Current computed elapsed time in ms (live wall-clock for running, frozen for paused). */
  currentElapsedMs: number;
}

function isValidTimerState(value: unknown): value is TimerState {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  if (s.status !== "running" && s.status !== "paused") return false;
  if (typeof s.readyRemainingMs !== "number" || !Number.isFinite(s.readyRemainingMs)) return false;
  if (typeof s.elapsedMs !== "number" || !Number.isFinite(s.elapsedMs) || s.elapsedMs < 0) {
    return false;
  }
  if (typeof s.anchorOffsetMs !== "number" || !Number.isFinite(s.anchorOffsetMs)) return false;
  if (s.status === "running") {
    if (typeof s.anchorTimestampMs !== "number" || !Number.isFinite(s.anchorTimestampMs)) {
      return false;
    }
  } else if (s.anchorTimestampMs !== null && typeof s.anchorTimestampMs !== "number") {
    return false;
  }
  return true;
}

export function isPersistableTimerState(state: TimerState): boolean {
  if (state.status === "running") {
    return true;
  }
  if (state.status === "paused" && state.pausedFrom !== "ready_countdown") {
    return true;
  }
  return false;
}

export function saveActiveSession(
  schedule: ScheduleDetail,
  timerState: TimerState,
  nowMs: number = Date.now(),
  sliderSpeedKmh?: number | null,
): void {
  if (!isPersistableTimerState(timerState)) {
    return;
  }

  const payload: PersistedWorkoutSession = {
    version: 1,
    scheduleId: schedule.id,
    scheduleName: schedule.name,
    totalDurationSeconds: schedule.total_duration_seconds,
    segmentCount: schedule.segment_count,
    timerState,
    savedAtMs: nowMs,
    ...(sliderSpeedKmh != null && Number.isFinite(sliderSpeedKmh) ? { sliderSpeedKmh } : {}),
  };

  try {
    window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private-browsing errors
  }
}

export function clearActiveSession(): void {
  try {
    window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Evaluate whether a persisted session is still fresh and valid at `nowMs`.
 * Returns the session enriched with `currentElapsedMs`, or null if expired/corrupt.
 */
export function validatePersistedSession(
  raw: unknown,
  nowMs: number = Date.now(),
): ValidatedWorkoutSession | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  if (obj.version !== 1) return null;
  if (typeof obj.scheduleId !== "string" || !obj.scheduleId) return null;
  if (typeof obj.totalDurationSeconds !== "number" || obj.totalDurationSeconds <= 0) return null;
  if (typeof obj.segmentCount !== "number" || obj.segmentCount <= 0) return null;
  if (typeof obj.savedAtMs !== "number" || !Number.isFinite(obj.savedAtMs)) return null;
  if (!isValidTimerState(obj.timerState)) return null;

  const session = obj as unknown as PersistedWorkoutSession;
  const totalDurationMs = session.totalDurationSeconds * 1000;

  if (session.timerState.status === "paused") {
    if (session.timerState.pausedFrom === "ready_countdown") {
      return null;
    }
    const ageMs = nowMs - session.savedAtMs;
    if (ageMs > PAUSED_SESSION_MAX_AGE_MS || ageMs < -60_000) {
      return null;
    }
    const currentElapsedMs = Math.max(0, session.timerState.elapsedMs);
    if (currentElapsedMs >= totalDurationMs) {
      return null;
    }
    return { ...session, currentElapsedMs };
  }

  // status === "running": wall-clock expires naturally when workout end time passes
  const anchorMs = session.timerState.anchorTimestampMs!;
  const currentElapsedMs = session.timerState.anchorOffsetMs + Math.max(0, nowMs - anchorMs);
  if (currentElapsedMs >= totalDurationMs) {
    return null;
  }

  return { ...session, currentElapsedMs };
}

export function loadValidActiveSession(
  nowMs: number = Date.now(),
): ValidatedWorkoutSession | null {
  let rawText: string | null = null;
  try {
    rawText = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!rawText) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    const valid = validatePersistedSession(parsed, nowMs);
    if (!valid) {
      clearActiveSession();
      return null;
    }
    return valid;
  } catch {
    clearActiveSession();
    return null;
  }
}

/** Ensure a saved session still matches the live schedule structure (no stale schema drift). */
export function sessionMatchesSchedule(
  session: PersistedWorkoutSession,
  schedule: Pick<ScheduleSummary, "id" | "total_duration_seconds" | "segment_count">,
): boolean {
  return (
    session.scheduleId === schedule.id &&
    session.totalDurationSeconds === schedule.total_duration_seconds &&
    session.segmentCount === schedule.segment_count
  );
}
