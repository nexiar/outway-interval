import { describe, expect, it } from "vitest";

import type { ScheduleDetail } from "../types/schedule";
import {
  READY_COUNTDOWN_MS,
  createInitialTimerState,
  detectAudioCues,
  evaluateTimer,
  formatClock,
  formatRemainingMs,
  pauseWorkout,
  resumeWorkout,
  seekWithinSegment,
  seekWorkout,
  skipNextSegment,
  skipPreviousSegment,
  skipReadyCountdown,
  startWorkout,
  summarizeSchedule,
} from "./timer";

const sampleSchedule: ScheduleDetail = {
  id: "test_workout",
  name: "Test Workout",
  description: "Short 3-segment workout for deterministic testing",
  total_duration_seconds: 150, // 60 + 30 + 60
  segment_count: 3,
  segments: [
    {
      index: 0,
      name: "Warmup Walk",
      duration_seconds: 60,
      target_speed: "6,0 km/h",
      phase: "warmup",
      start_seconds: 0,
      end_seconds: 60,
    },
    {
      index: 1,
      name: "Fartblock 1",
      duration_seconds: 30,
      target_speed: "13,2 km/h",
      phase: "work",
      start_seconds: 60,
      end_seconds: 90,
    },
    {
      index: 2,
      name: "Cooldown",
      duration_seconds: 60,
      target_speed: "6,0 km/h",
      phase: "cooldown",
      start_seconds: 90,
      end_seconds: 150,
    },
  ],
};

describe("formatting helpers", () => {
  it("formats whole seconds as MM:SS", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(65)).toBe("01:05");
    expect(formatClock(2280)).toBe("38:00");
    expect(formatClock(-5)).toBe("00:00");
  });

  it("rounds remaining milliseconds up so 00:01 holds for the final second", () => {
    expect(formatRemainingMs(60_000)).toBe("01:00");
    expect(formatRemainingMs(59_001)).toBe("01:00");
    expect(formatRemainingMs(59_000)).toBe("00:59");
    expect(formatRemainingMs(1)).toBe("00:01");
    expect(formatRemainingMs(0)).toBe("00:00");
  });
});

describe("Get Ready countdown", () => {
  it("counts down 3 -> 2 -> 1 and transitions seamlessly into segment 1", () => {
    const t0 = 1_000_000;
    let state = startWorkout(t0);

    // At t = 0ms -> 3s remaining
    let res = evaluateTimer(state, sampleSchedule, t0);
    expect(res.snapshot.status).toBe("ready_countdown");
    expect(res.snapshot.readySecondsRemaining).toBe(3);
    expect(res.snapshot.currentSegmentIndex).toBe(0);

    // At t = 1500ms -> 2s remaining
    res = evaluateTimer(res.state, sampleSchedule, t0 + 1_500);
    expect(res.snapshot.status).toBe("ready_countdown");
    expect(res.snapshot.readySecondsRemaining).toBe(2);

    // At t = 2500ms -> 1s remaining
    res = evaluateTimer(res.state, sampleSchedule, t0 + 2_500);
    expect(res.snapshot.status).toBe("ready_countdown");
    expect(res.snapshot.readySecondsRemaining).toBe(1);

    // At t = 3400ms -> already 400ms into segment 1 (carries overflow without losing time)
    res = evaluateTimer(res.state, sampleSchedule, t0 + READY_COUNTDOWN_MS + 400);
    expect(res.snapshot.status).toBe("running");
    expect(res.snapshot.readySecondsRemaining).toBe(0);
    expect(res.snapshot.totalElapsedMs).toBe(400);
    expect(res.snapshot.currentSegmentIndex).toBe(0);
    expect(res.snapshot.segmentRemainingMs).toBe(59_600);
  });

  it("allows skipping Get Ready straight into segment 1", () => {
    const t0 = 5_000;
    const state = skipReadyCountdown(t0);
    const { snapshot } = evaluateTimer(state, sampleSchedule, t0 + 500);

    expect(snapshot.status).toBe("running");
    expect(snapshot.currentSegmentIndex).toBe(0);
    expect(snapshot.totalElapsedMs).toBe(500);
  });
});

describe("drift-free workout progression", () => {
  it("advances accurately across segments and handles large background time jumps", () => {
    const t0 = 10_000;
    const state = skipReadyCountdown(t0);

    // Jump straight to 75 seconds in (exact 50% of 150s workout, 15s into Fartblock 1)
    const mid = evaluateTimer(state, sampleSchedule, t0 + 75_000);
    expect(mid.snapshot.status).toBe("running");
    expect(mid.snapshot.totalProgress).toBeCloseTo(0.5, 5);
    expect(mid.snapshot.currentSegmentIndex).toBe(1);
    expect(mid.snapshot.currentSegment.name).toBe("Fartblock 1");
    expect(mid.snapshot.nextSegment?.name).toBe("Cooldown");
    expect(mid.snapshot.segmentElapsedMs).toBe(15_000);
    expect(mid.snapshot.segmentRemainingMs).toBe(15_000);
    expect(mid.snapshot.isPreTransitionWarning).toBe(false);

    // 22 seconds into Fartblock 1 -> 8s left -> pre-transition warning active
    const warn = evaluateTimer(mid.state, sampleSchedule, t0 + 82_000);
    expect(warn.snapshot.segmentRemainingSeconds).toBe(8);
    expect(warn.snapshot.isPreTransitionWarning).toBe(true);

    // Past total duration -> completed
    const done = evaluateTimer(warn.state, sampleSchedule, t0 + 200_000);
    expect(done.snapshot.status).toBe("completed");
    expect(done.snapshot.totalElapsedMs).toBe(150_000);
    expect(done.snapshot.totalRemainingMs).toBe(0);
    expect(done.snapshot.nextSegment).toBeNull();
  });

  it("preserves exact remaining time across pause and resume", () => {
    const t0 = 20_000;
    let state = skipReadyCountdown(t0);

    // Run for 12.5 seconds, then pause
    state = pauseWorkout(state, sampleSchedule, t0 + 12_500);
    const pausedSnap = evaluateTimer(state, sampleSchedule, t0 + 60_000).snapshot;
    expect(pausedSnap.status).toBe("paused");
    expect(pausedSnap.totalElapsedMs).toBe(12_500);
    expect(pausedSnap.segmentRemainingMs).toBe(47_500);

    // Resume 1 minute later and run 2.5 more seconds -> total elapsed must be 15s
    state = resumeWorkout(state, t0 + 72_500);
    const resumedSnap = evaluateTimer(state, sampleSchedule, t0 + 75_000).snapshot;
    expect(resumedSnap.status).toBe("running");
    expect(resumedSnap.totalElapsedMs).toBe(15_000);
    expect(resumedSnap.segmentRemainingMs).toBe(45_000);
  });
});

describe("skip controls", () => {
  it("skips to the start of the next segment and completes on the last segment", () => {
    const t0 = 30_000;
    let state = skipReadyCountdown(t0);

    // Skip from segment 0 -> segment 1
    state = skipNextSegment(state, sampleSchedule, t0 + 10_000);
    let snap = evaluateTimer(state, sampleSchedule, t0 + 10_000).snapshot;
    expect(snap.currentSegmentIndex).toBe(1);
    expect(snap.totalElapsedMs).toBe(60_000);
    expect(snap.segmentRemainingMs).toBe(30_000);

    // Skip from segment 1 -> segment 2
    state = skipNextSegment(state, sampleSchedule, t0 + 10_500);
    snap = evaluateTimer(state, sampleSchedule, t0 + 10_500).snapshot;
    expect(snap.currentSegmentIndex).toBe(2);
    expect(snap.totalElapsedMs).toBe(90_000);

    // Skip from last segment -> completed
    state = skipNextSegment(state, sampleSchedule, t0 + 11_000);
    snap = evaluateTimer(state, sampleSchedule, t0 + 11_000).snapshot;
    expect(snap.status).toBe("completed");
  });

  it("restarts current segment when >3s in, or jumps to previous segment when <=3s in", () => {
    const t0 = 40_000;
    // Start at segment 1 (60s elapsed)
    let state = skipNextSegment(skipReadyCountdown(t0), sampleSchedule, t0);

    // 10s into segment 1 -> Previous restarts segment 1
    state = skipPreviousSegment(state, sampleSchedule, t0 + 10_000);
    let snap = evaluateTimer(state, sampleSchedule, t0 + 10_000).snapshot;
    expect(snap.currentSegmentIndex).toBe(1);
    expect(snap.segmentElapsedMs).toBe(0);

    // 1s into segment 1 -> Previous jumps back to segment 0
    state = skipPreviousSegment(state, sampleSchedule, t0 + 11_000);
    snap = evaluateTimer(state, sampleSchedule, t0 + 11_000).snapshot;
    expect(snap.currentSegmentIndex).toBe(0);
    expect(snap.totalElapsedMs).toBe(0);
  });
});

describe("scrubbing / seeking", () => {
  it("seeks forward and backward across the full session while running", () => {
    const t0 = 50_000;
    let state = skipReadyCountdown(t0);

    // Drag slider to 75s (50% of 150s workout -> middle of Fartblock 1)
    state = seekWorkout(state, sampleSchedule, 75_000, t0 + 5_000);
    let snap = evaluateTimer(state, sampleSchedule, t0 + 5_000).snapshot;
    expect(snap.status).toBe("running");
    expect(snap.totalElapsedMs).toBe(75_000);
    expect(snap.totalProgress).toBeCloseTo(0.5, 5);
    expect(snap.currentSegmentIndex).toBe(1);

    // Verify timer keeps ticking normally after seek
    snap = evaluateTimer(state, sampleSchedule, t0 + 7_000).snapshot;
    expect(snap.totalElapsedMs).toBe(77_000);

    // Drag backward to 10s (back into Warmup Walk)
    state = seekWorkout(state, sampleSchedule, 10_000, t0 + 7_000);
    snap = evaluateTimer(state, sampleSchedule, t0 + 7_000).snapshot;
    expect(snap.currentSegmentIndex).toBe(0);
    expect(snap.totalElapsedMs).toBe(10_000);
  });

  it("preserves paused state when seeking and clamps bounds", () => {
    const t0 = 60_000;
    let state = pauseWorkout(skipReadyCountdown(t0), sampleSchedule, t0 + 5_000);

    state = seekWorkout(state, sampleSchedule, 100_000, t0 + 6_000);
    let snap = evaluateTimer(state, sampleSchedule, t0 + 20_000).snapshot;
    expect(snap.status).toBe("paused");
    expect(snap.totalElapsedMs).toBe(100_000);
    expect(snap.currentSegmentIndex).toBe(2);

    // Negative seek clamps to 0
    state = seekWorkout(state, sampleSchedule, -5_000, t0 + 21_000);
    snap = evaluateTimer(state, sampleSchedule, t0 + 21_000).snapshot;
    expect(snap.totalElapsedMs).toBe(0);

    // Seeking to end completes the workout
    state = seekWorkout(state, sampleSchedule, 150_000, t0 + 22_000);
    snap = evaluateTimer(state, sampleSchedule, t0 + 22_000).snapshot;
    expect(snap.status).toBe("completed");
  });

  it("seeks within the current segment without losing segment context", () => {
    const t0 = 70_000;
    // Start in segment 1 (60s..90s, duration 30s)
    let state = seekWorkout(skipReadyCountdown(t0), sampleSchedule, 65_000, t0);

    // Scrub to 25s into segment 1 (5s remaining -> pre-transition warning active)
    state = seekWithinSegment(state, sampleSchedule, 25_000, t0 + 1_000);
    const snap = evaluateTimer(state, sampleSchedule, t0 + 1_000).snapshot;
    expect(snap.currentSegmentIndex).toBe(1);
    expect(snap.totalElapsedMs).toBe(85_000);
    expect(snap.segmentRemainingSeconds).toBe(5);
    expect(snap.isPreTransitionWarning).toBe(true);
  });
});

describe("audio cue detection", () => {
  it("fires 3-2-1 beeps once per second during Get Ready and start chime on segment 1", () => {
    const t0 = 100_000;
    const idleSnap = evaluateTimer(createInitialTimerState(), sampleSchedule, t0).snapshot;

    let state = startWorkout(t0);
    let prevSnap = idleSnap;

    // Entering Get Ready at t = 0 -> beep 3
    let res = evaluateTimer(state, sampleSchedule, t0);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([
      { type: "countdown_beep", secondsLeft: 3 },
    ]);
    prevSnap = res.snapshot;
    state = res.state;

    // Another animation frame 16ms later -> NO duplicate beep
    res = evaluateTimer(state, sampleSchedule, t0 + 16);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([]);
    prevSnap = res.snapshot;
    state = res.state;

    // Cross into 2s left -> beep 2
    res = evaluateTimer(state, sampleSchedule, t0 + 1_050);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([
      { type: "countdown_beep", secondsLeft: 2 },
    ]);
    prevSnap = res.snapshot;
    state = res.state;

    // Cross into 1s left -> beep 1
    res = evaluateTimer(state, sampleSchedule, t0 + 2_050);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([
      { type: "countdown_beep", secondsLeft: 1 },
    ]);
    prevSnap = res.snapshot;
    state = res.state;

    // Cross into Segment 1 -> start_workout chime
    res = evaluateTimer(state, sampleSchedule, t0 + 3_050);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([{ type: "start_workout" }]);
  });

  it("fires 3-2-1 beeps before segment switch, phase-aware transition chime, and completion fanfare", () => {
    const t0 = 200_000;
    let state = skipReadyCountdown(t0);

    // At 56.5s (4s left) -> establish baseline
    let res = evaluateTimer(state, sampleSchedule, t0 + 56_500);
    let prevSnap = res.snapshot;
    state = res.state;

    // 57.1s (3s left) -> beep 3
    res = evaluateTimer(state, sampleSchedule, t0 + 57_100);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([
      { type: "countdown_beep", secondsLeft: 3 },
    ]);
    prevSnap = res.snapshot;
    state = res.state;

    // 57.2s (still 3s left) -> no duplicate
    res = evaluateTimer(state, sampleSchedule, t0 + 57_200);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([]);
    prevSnap = res.snapshot;
    state = res.state;

    // 58.1s (2s left) -> beep 2
    res = evaluateTimer(state, sampleSchedule, t0 + 58_100);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([
      { type: "countdown_beep", secondsLeft: 2 },
    ]);
    prevSnap = res.snapshot;
    state = res.state;

    // 59.1s (1s left) -> beep 1
    res = evaluateTimer(state, sampleSchedule, t0 + 59_100);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([
      { type: "countdown_beep", secondsLeft: 1 },
    ]);
    prevSnap = res.snapshot;
    state = res.state;

    // 60.05s -> enters Fartblock 1 (phase: "work")
    res = evaluateTimer(state, sampleSchedule, t0 + 60_050);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([
      { type: "segment_change", toPhase: "work" },
    ]);
    prevSnap = res.snapshot;
    state = res.state;

    // 150.1s -> workout complete
    res = evaluateTimer(state, sampleSchedule, t0 + 150_100);
    expect(detectAudioCues(prevSnap, res.snapshot)).toEqual([{ type: "workout_complete" }]);
  });
});

describe("workout completion stats", () => {
  it("counts total work segments and high-intensity work duration", () => {
    const stats = summarizeSchedule(sampleSchedule);
    expect(stats).toEqual({
      totalDurationSeconds: 150,
      segmentCount: 3,
      workSegmentCount: 1,
      workDurationSeconds: 30,
    });
  });
});

