import { beforeEach, describe, expect, it } from "vitest";

import type { ScheduleDetail } from "../types/schedule";
import {
  ACTIVE_SESSION_STORAGE_KEY,
  clearActiveSession,
  loadValidActiveSession,
  PAUSED_SESSION_MAX_AGE_MS,
  saveActiveSession,
  sessionMatchesSchedule,
} from "./sessionStorage";
import { pauseWorkout, skipReadyCountdown, startWorkout } from "./timer";

const sampleSchedule: ScheduleDetail = {
  id: "norwegian_4x4",
  name: { en: "Norwegian 4×4", sv: "Norska 4×4" },
  description: "VO2max",
  difficulty: 9,
  total_duration_seconds: 2700, // 45:00
  segment_count: 12,
  segments: [
    {
      index: 0,
      name: "Warmup",
      duration_seconds: 2700,
      target_speed: "10,0 km/h",
      phase: "warmup",
      start_seconds: 0,
      end_seconds: 2700,
    },
  ],
};

describe("sessionStorage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves and restores a running workout with live wall-clock elapsed time", () => {
    const t0 = 1_700_000_000_000;
    const running = skipReadyCountdown(t0);
    saveActiveSession(sampleSchedule, running, t0);

    // 10 minutes later, still running within 45:00 duration
    const loaded = loadValidActiveSession(t0 + 10 * 60_000);
    expect(loaded).not.toBeNull();
    expect(loaded?.scheduleId).toBe("norwegian_4x4");
    expect(loaded?.currentElapsedMs).toBe(10 * 60_000);
  });

  it("expires and clears a running workout once its end time has passed", () => {
    const t0 = 1_700_000_000_000;
    const running = skipReadyCountdown(t0);
    saveActiveSession(sampleSchedule, running, t0);

    // 45 min + 1s later -> workout naturally finished, should not prompt to resume
    const loaded = loadValidActiveSession(t0 + 2701 * 1000);
    expect(loaded).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("restores a paused workout within 30 minutes and expires it after 30 minutes", () => {
    const t0 = 1_700_000_000_000;
    const running = skipReadyCountdown(t0);
    const pausedAt = t0 + 12 * 60_000;
    const paused = pauseWorkout(running, sampleSchedule, pausedAt);

    saveActiveSession(sampleSchedule, paused, pausedAt);

    // 29 minutes after pausing -> still valid, elapsed stays frozen at 12:00
    const withinLimit = loadValidActiveSession(pausedAt + 29 * 60_000);
    expect(withinLimit).not.toBeNull();
    expect(withinLimit?.currentElapsedMs).toBe(12 * 60_000);

    // 30 minutes + 1s after pausing -> expired and cleared
    const expired = loadValidActiveSession(pausedAt + PAUSED_SESSION_MAX_AGE_MS + 1000);
    expect(expired).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("does not persist ready_countdown or paused-during-ready states", () => {
    const t0 = 1_700_000_000_000;
    const ready = startWorkout(t0);
    saveActiveSession(sampleSchedule, ready, t0);
    expect(window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)).toBeNull();

    const pausedReady = pauseWorkout(ready, sampleSchedule, t0 + 1000);
    saveActiveSession(sampleSchedule, pausedReady, t0 + 1000);
    expect(window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("clears corrupt JSON gracefully and verifies schedule fingerprints", () => {
    window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, "{broken json");
    expect(loadValidActiveSession()).toBeNull();
    expect(window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)).toBeNull();

    const t0 = 1_700_000_000_000;
    saveActiveSession(sampleSchedule, skipReadyCountdown(t0), t0);
    const loaded = loadValidActiveSession(t0 + 60_000)!;

    expect(sessionMatchesSchedule(loaded, sampleSchedule)).toBe(true);
    expect(
      sessionMatchesSchedule(loaded, { ...sampleSchedule, total_duration_seconds: 2400 }),
    ).toBe(false);

    clearActiveSession();
    expect(loadValidActiveSession(t0 + 60_000)).toBeNull();
  });
});
