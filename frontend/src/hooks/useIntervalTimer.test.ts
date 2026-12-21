import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { soundEngine } from "../audio/soundEngine";
import type { ScheduleDetail } from "../types/schedule";
import { useIntervalTimer } from "./useIntervalTimer";

const workoutA: ScheduleDetail = {
  id: "workout_a",
  name: "Workout A",
  description: "Two-segment test",
  total_duration_seconds: 20,
  segment_count: 2,
  segments: [
    {
      index: 0,
      name: "Warmup",
      duration_seconds: 10,
      target_speed: "6,0 km/h",
      phase: "warmup",
      start_seconds: 0,
      end_seconds: 10,
    },
    {
      index: 1,
      name: "Sprint",
      duration_seconds: 10,
      target_speed: "14,0 km/h",
      phase: "work",
      start_seconds: 10,
      end_seconds: 20,
    },
  ],
};

const workoutB: ScheduleDetail = {
  ...workoutA,
  id: "workout_b",
  name: "Workout B",
};

describe("useIntervalTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T10:00:00.000Z"));
    soundEngine.setMuted(false);
    vi.spyOn(soundEngine, "unlock").mockImplementation(() => {});
    vi.spyOn(soundEngine, "playCue").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("auto-starts Get Ready countdown, plays audio cues, and advances into workout", () => {
    const { result } = renderHook(() => useIntervalTimer(workoutA, { autoStart: true }));

    expect(result.current.snapshot.status).toBe("ready_countdown");
    expect(result.current.snapshot.readySecondsRemaining).toBe(3);

    // Advance 3.1s -> passes 3, 2, 1 countdown and starts Segment 0
    act(() => {
      vi.advanceTimersByTime(3_100);
    });

    expect(result.current.snapshot.status).toBe("running");
    expect(result.current.snapshot.currentSegmentIndex).toBe(0);
    expect(soundEngine.playCue).toHaveBeenCalledWith({ type: "start_workout" });

    // Advance 10s -> crosses into Segment 1 (work)
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(result.current.snapshot.currentSegmentIndex).toBe(1);
    expect(soundEngine.playCue).toHaveBeenCalledWith({
      type: "segment_change",
      toPhase: "work",
    });

    // Advance another 10s -> completes workout
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(result.current.snapshot.status).toBe("completed");
    expect(soundEngine.playCue).toHaveBeenCalledWith({ type: "workout_complete" });
  });

  it("supports manual start, togglePlayPause, skipReady, next/previous, seek, mute, and restart", () => {
    const { result } = renderHook(() => useIntervalTimer(workoutA, { autoStart: false }));
    expect(result.current.snapshot.status).toBe("idle");

    act(() => {
      result.current.togglePlayPause();
    });
    expect(result.current.snapshot.status).toBe("ready_countdown");

    act(() => {
      result.current.skipReady();
    });
    expect(result.current.snapshot.status).toBe("running");
    expect(result.current.snapshot.currentSegmentIndex).toBe(0);

    act(() => {
      result.current.togglePlayPause();
    });
    expect(result.current.snapshot.status).toBe("paused");

    act(() => {
      result.current.togglePlayPause();
    });
    expect(result.current.snapshot.status).toBe("running");

    act(() => {
      result.current.nextSegment();
    });
    expect(result.current.snapshot.currentSegmentIndex).toBe(1);

    act(() => {
      result.current.previousSegment();
    });
    expect(result.current.snapshot.currentSegmentIndex).toBe(0);

    act(() => {
      result.current.seekTo(15_000);
    });
    expect(result.current.snapshot.currentSegmentIndex).toBe(1);
    expect(result.current.snapshot.totalElapsedMs).toBe(15_000);

    act(() => {
      result.current.seekSegmentTo(2_000);
    });
    expect(result.current.snapshot.totalElapsedMs).toBe(12_000);

    act(() => {
      result.current.toggleMute();
    });
    expect(result.current.isMuted).toBe(true);
    expect(soundEngine.isMuted()).toBe(true);

    act(() => {
      result.current.restart();
    });
    expect(result.current.snapshot.status).toBe("ready_countdown");
  });

  it("resets timer state when switching to a different schedule ID", () => {
    const { result, rerender } = renderHook(
      ({ schedule }) => useIntervalTimer(schedule, { autoStart: false }),
      { initialProps: { schedule: workoutA } },
    );

    act(() => {
      result.current.skipReady();
      result.current.seekTo(14_000);
    });
    expect(result.current.snapshot.currentSegmentIndex).toBe(1);

    rerender({ schedule: workoutB });
    expect(result.current.snapshot.status).toBe("idle");
    expect(result.current.snapshot.currentSegmentIndex).toBe(0);
    expect(result.current.snapshot.totalElapsedMs).toBe(0);
  });

  it("avoids 60fps re-renders on long segments while keeping audio cues accurate", () => {
    const longWorkout: ScheduleDetail = {
      id: "long_run",
      name: "Long Segment",
      description: "Battery optimization check",
      total_duration_seconds: 240,
      segment_count: 1,
      segments: [
        {
          index: 0,
          name: "4-min Block",
          duration_seconds: 240,
          target_speed: "14,0 km/h",
          phase: "work",
          start_seconds: 0,
          end_seconds: 240,
        },
      ],
    };

    const rafSpy = vi.spyOn(window, "requestAnimationFrame");
    let renderCount = 0;
    const { result } = renderHook(() => {
      renderCount += 1;
      return useIntervalTimer(longWorkout, { autoStart: false });
    });

    act(() => {
      result.current.skipReady();
    });
    const rendersBeforeRun = renderCount;

    // Advance 50 discrete 100ms ticks (5 full seconds):
    // without throttling, 50 ticks or 300 rAF frames would re-render React.
    // With visual-change gating, only whole-second + progress ticks re-render (~5–15).
    for (let i = 0; i < 50; i += 1) {
      act(() => {
        vi.advanceTimersByTime(100);
      });
    }

    const rendersDuring5Sec = renderCount - rendersBeforeRun;
    expect(rafSpy).not.toHaveBeenCalled();
    expect(rendersDuring5Sec).toBeGreaterThanOrEqual(5);
    expect(rendersDuring5Sec).toBeLessThanOrEqual(15);
    expect(result.current.snapshot.segmentRemainingSeconds).toBe(235);
  });
});
