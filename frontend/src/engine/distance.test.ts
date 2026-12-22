import { describe, expect, it } from "vitest";

import type { ScheduleDetail, SegmentDetail } from "../types/schedule";
import {
  estimateElapsedDistanceKm,
  estimateScheduleDistance,
  extractSegmentSpeedRangeKmh,
  formatDistanceValue,
  formatLiveDistance,
} from "./distance";

function makeSegment(
  index: number,
  duration_seconds: number,
  target_speed: SegmentDetail["target_speed"],
  start_seconds: number,
): SegmentDetail {
  return {
    index,
    name: `Seg ${index + 1}`,
    duration_seconds,
    target_speed,
    phase: "work",
    start_seconds,
    end_seconds: start_seconds + duration_seconds,
  };
}

describe("extractSegmentSpeedRangeKmh", () => {
  it("parses single speeds with incline suffixes", () => {
    expect(extractSegmentSpeedRangeKmh("14.0 km/h · 1% incline")).toEqual({
      minKmh: 14,
      maxKmh: 14,
    });
    expect(extractSegmentSpeedRangeKmh({ en: "10.5 km/h · 7% incline", sv: "10,5 km/h · 7% lutning" })).toEqual({
      minKmh: 10.5,
      maxKmh: 10.5,
    });
  });

  it("parses dual speed choices and stand-or-walk segments", () => {
    expect(extractSegmentSpeedRangeKmh("6.0 or 9.5 km/h · 1% incline")).toEqual({
      minKmh: 6,
      maxKmh: 9.5,
    });
    expect(extractSegmentSpeedRangeKmh("Stand or 5.5 km/h · 1% incline")).toEqual({
      minKmh: 0,
      maxKmh: 5.5,
    });
    expect(extractSegmentSpeedRangeKmh("Stå eller 5,5 km/h · 1% lutning")).toEqual({
      minKmh: 0,
      maxKmh: 5.5,
    });
  });

  it("returns null for non-km/h descriptions", () => {
    expect(extractSegmentSpeedRangeKmh("Easy effort")).toBeNull();
  });
});

describe("estimateScheduleDistance & formatting", () => {
  it("computes exact distance for single-speed workouts like Norwegian 4x4", () => {
    const segments: SegmentDetail[] = [
      makeSegment(0, 240, "6.0 km/h · 1% incline", 0),
      makeSegment(1, 300, "10.0 km/h · 1% incline", 240),
      makeSegment(2, 180, "11.5 km/h · 1% incline", 540),
      makeSegment(3, 960, "14.0 km/h · 1% incline", 720), // 4 x 4 min
      makeSegment(4, 540, "9.2 km/h · 1% incline", 1680), // 3 x 3 min
      makeSegment(5, 300, "9.2 km/h · 1% incline", 2220),
      makeSegment(6, 180, "5.8 km/h · 1% incline", 2520),
    ];

    const est = estimateScheduleDistance(segments);
    expect(est).not.toBeNull();
    expect(est!.isRange).toBe(false);
    expect(est!.midKm).toBeCloseTo(7.978, 2);
    expect(formatDistanceValue(est!, "en")).toBe("~8.0");
    expect(formatDistanceValue(est!, "sv")).toBe("~8,0");
  });

  it("computes a min–max range when a workout has optional stand/walk/jog rests", () => {
    const segments: SegmentDetail[] = [
      makeSegment(0, 600, "15.0 km/h · 1% incline", 0), // 2.5 km
      makeSegment(1, 600, "Stand or 5.5 km/h · 1% incline", 600), // 0–0.917 km
    ];

    const est = estimateScheduleDistance(segments);
    expect(est).not.toBeNull();
    expect(est!.isRange).toBe(true);
    expect(est!.minKm).toBeCloseTo(2.5, 2);
    expect(est!.maxKm).toBeCloseTo(3.417, 2);
    expect(formatDistanceValue(est!, "en")).toBe("2.5–3.4");
    expect(formatDistanceValue(est!, "sv")).toBe("2,5–3,4");
  });

  it("returns null when no segment has a parseable km/h speed", () => {
    expect(estimateScheduleDistance([makeSegment(0, 300, "Easy effort", 0)])).toBeNull();
  });
});

describe("estimateElapsedDistanceKm", () => {
  const schedule: ScheduleDetail = {
    id: "dist_test",
    name: "Distance Test",
    description: "Test",
    total_duration_seconds: 900,
    segment_count: 2,
    segments: [
      makeSegment(0, 300, "6.0 km/h", 0), // 0.5 km in 5 min
      makeSegment(1, 600, "12.0 km/h", 300), // 2.0 km in 10 min
    ],
  };

  it("interpolates cumulative distance across elapsed workout time", () => {
    expect(estimateElapsedDistanceKm(schedule, 0)).toBe(0);
    expect(estimateElapsedDistanceKm(schedule, 150_000)).toBeCloseTo(0.25, 4);
    expect(estimateElapsedDistanceKm(schedule, 300_000)).toBeCloseTo(0.5, 4);
    expect(estimateElapsedDistanceKm(schedule, 600_000)).toBeCloseTo(1.5, 4);
    expect(estimateElapsedDistanceKm(schedule, 900_000)).toBeCloseTo(2.5, 4);
    expect(estimateElapsedDistanceKm(schedule, 1_200_000)).toBeCloseTo(2.5, 4);
  });

  it("formats live rolling distance with locale decimal separator", () => {
    expect(formatLiveDistance(2.46, "en")).toBe("~2.5 km");
    expect(formatLiveDistance(2.46, "sv")).toBe("~2,5 km");
  });
});
