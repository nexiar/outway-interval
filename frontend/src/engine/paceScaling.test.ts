import { beforeEach, describe, expect, it } from "vitest";

import type { PaceSliderConfig, ScheduleDetail } from "../types/schedule";
import {
  clampSliderSpeed,
  clearSavedPaceSlider,
  getPaceSliderStorageKey,
  loadSavedPaceSlider,
  savePaceSlider,
  scaleScheduleDetail,
  scaleSpeedKmh,
  scaleTargetSpeedText,
} from "./paceScaling";

const CONFIG_4X4: PaceSliderConfig = {
  min_kmh: 10.0,
  max_kmh: 20.0,
  step_kmh: 0.1,
  default_kmh: 14.0,
};

const SAMPLE_4X4: ScheduleDetail = {
  id: "norwegian_4x4",
  name: { en: "Norwegian 4×4", sv: "Norska 4×4" },
  description: { en: "VO2max intervals", sv: "VO2max-intervaller" },
  difficulty: 9,
  pace_slider: CONFIG_4X4,
  total_duration_seconds: 2670,
  segment_count: 6,
  segments: [
    {
      index: 0,
      name: { en: "Warmup Walk", sv: "Uppvärmningsgång" },
      duration_seconds: 120,
      target_speed: { en: "6.0 km/h · 1% incline", sv: "6,0 km/h · 1% lutning" },
      phase: "warmup",
      scale_role: "fixed",
      start_seconds: 0,
      end_seconds: 120,
    },
    {
      index: 1,
      name: { en: "Easy Jog", sv: "Lätt jogg" },
      duration_seconds: 300,
      target_speed: { en: "10.0 km/h · 1% incline", sv: "10,0 km/h · 1% lutning" },
      phase: "warmup",
      scale_role: "easy_jog",
      start_seconds: 120,
      end_seconds: 420,
    },
    {
      index: 2,
      name: { en: "Warmup Build", sv: "Stegring" },
      duration_seconds: 180,
      target_speed: { en: "11.5 km/h · 1% incline", sv: "11,5 km/h · 1% lutning" },
      phase: "warmup",
      scale_role: "warmup_build",
      start_seconds: 420,
      end_seconds: 600,
    },
    {
      index: 3,
      name: { en: "Interval 1 of 4", sv: "Intervall 1 av 4" },
      duration_seconds: 240,
      target_speed: { en: "14.0 km/h · 1% incline", sv: "14,0 km/h · 1% lutning" },
      phase: "work",
      scale_role: "work",
      start_seconds: 600,
      end_seconds: 840,
    },
    {
      index: 4,
      name: { en: "Recovery 1", sv: "Vila 1" },
      duration_seconds: 180,
      target_speed: { en: "9.2 km/h · 1% incline", sv: "9,2 km/h · 1% lutning" },
      phase: "recovery",
      scale_role: "recovery_jog",
      start_seconds: 840,
      end_seconds: 1020,
    },
    {
      index: 5,
      name: { en: "Cooldown Jog", sv: "Nedvarvningsjogg" },
      duration_seconds: 240,
      target_speed: { en: "9.2 km/h · 1% incline", sv: "9,2 km/h · 1% lutning" },
      phase: "cooldown",
      scale_role: "cooldown_jog",
      start_seconds: 1020,
      end_seconds: 1260,
    },
  ],
};

describe("scaleSpeedKmh", () => {
  it.each([
    // target, walk, easy_jog, warmup_build, work, recovery_jog, cooldown_jog
    [10.0, 6.0, 7.7, 8.5, 10.0, 7.1, 7.1],
    [12.0, 6.0, 8.9, 10.0, 12.0, 8.1, 8.1],
    [14.0, 6.0, 10.0, 11.5, 14.0, 9.2, 9.2],
    [16.0, 6.0, 10.5, 12.4, 16.0, 9.6, 9.5],
    [18.0, 6.0, 11.0, 13.3, 18.0, 10.0, 9.9],
    [20.0, 6.0, 11.5, 14.2, 20.0, 10.4, 10.2],
  ])(
    "matches damped scaling curve at target %s km/h",
    (target, walk, easy, build, work, recovery, cooldown) => {
      expect(scaleSpeedKmh(6.0, target, 14.0, "fixed")).toBe(walk);
      expect(scaleSpeedKmh(10.0, target, 14.0, "easy_jog")).toBe(easy);
      expect(scaleSpeedKmh(11.5, target, 14.0, "warmup_build")).toBe(build);
      expect(scaleSpeedKmh(14.0, target, 14.0, "work")).toBe(work);
      expect(scaleSpeedKmh(9.2, target, 14.0, "recovery_jog")).toBe(recovery);
      expect(scaleSpeedKmh(9.2, target, 14.0, "cooldown_jog")).toBe(cooldown);
    },
  );
});

describe("scaleTargetSpeedText & scaleScheduleDetail", () => {
  it("preserves localized decimal separators and incline text", () => {
    const scaled = scaleTargetSpeedText(
      { en: "9.2 km/h · 1% incline", sv: "9,2 km/h · 1% lutning" },
      16.0,
      14.0,
      "cooldown_jog",
    );
    expect(scaled).toEqual({
      en: "9.5 km/h · 1% incline",
      sv: "9,5 km/h · 1% lutning",
    });
  });

  it("returns original schedule reference when at default speed or without pace_slider", () => {
    expect(scaleScheduleDetail(SAMPLE_4X4, 14.0)).toBe(SAMPLE_4X4);
    expect(scaleScheduleDetail(SAMPLE_4X4, null)).toBe(SAMPLE_4X4);

    const noSlider: ScheduleDetail = { ...SAMPLE_4X4, pace_slider: null };
    expect(scaleScheduleDetail(noSlider, 16.0)).toBe(noSlider);
  });

  it("scales all non-fixed segments on a schedule and leaves walking untouched", () => {
    const scaled = scaleScheduleDetail(SAMPLE_4X4, 16.0);
    expect(scaled.segments.map((s) => s.target_speed)).toEqual([
      { en: "6.0 km/h · 1% incline", sv: "6,0 km/h · 1% lutning" },
      { en: "10.5 km/h · 1% incline", sv: "10,5 km/h · 1% lutning" },
      { en: "12.4 km/h · 1% incline", sv: "12,4 km/h · 1% lutning" },
      { en: "16.0 km/h · 1% incline", sv: "16,0 km/h · 1% lutning" },
      { en: "9.6 km/h · 1% incline", sv: "9,6 km/h · 1% lutning" },
      { en: "9.5 km/h · 1% incline", sv: "9,5 km/h · 1% lutning" },
    ]);
  });
});

describe("pace slider localStorage persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("clamps and snaps to step increments", () => {
    expect(clampSliderSpeed(8.0, CONFIG_4X4)).toBe(10.0);
    expect(clampSliderSpeed(25.0, CONFIG_4X4)).toBe(20.0);
    expect(clampSliderSpeed(15.24, CONFIG_4X4)).toBe(15.2);
    expect(clampSliderSpeed(15.26, CONFIG_4X4)).toBe(15.3);
  });

  it("loads default when unset, saves custom speed, and removes key when reset to default", () => {
    expect(loadSavedPaceSlider("norwegian_4x4", CONFIG_4X4)).toBe(14.0);

    savePaceSlider("norwegian_4x4", 15.6, CONFIG_4X4);
    expect(window.localStorage.getItem(getPaceSliderStorageKey("norwegian_4x4"))).toBe("15.6");
    expect(loadSavedPaceSlider("norwegian_4x4", CONFIG_4X4)).toBe(15.6);

    savePaceSlider("norwegian_4x4", 14.0, CONFIG_4X4);
    expect(window.localStorage.getItem(getPaceSliderStorageKey("norwegian_4x4"))).toBeNull();
    expect(loadSavedPaceSlider("norwegian_4x4", CONFIG_4X4)).toBe(14.0);

    savePaceSlider("norwegian_4x4", 17.0, CONFIG_4X4);
    clearSavedPaceSlider("norwegian_4x4");
    expect(loadSavedPaceSlider("norwegian_4x4", CONFIG_4X4)).toBe(14.0);
  });

  it("falls back to default or clamps corrupted/out-of-bounds stored values", () => {
    window.localStorage.setItem(getPaceSliderStorageKey("norwegian_4x4"), "not-a-number");
    expect(loadSavedPaceSlider("norwegian_4x4", CONFIG_4X4)).toBe(14.0);

    window.localStorage.setItem(getPaceSliderStorageKey("norwegian_4x4"), "99.9");
    expect(loadSavedPaceSlider("norwegian_4x4", CONFIG_4X4)).toBe(20.0);
  });
});
