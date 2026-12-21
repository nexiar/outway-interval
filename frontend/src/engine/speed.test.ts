import { describe, expect, it } from "vitest";

import { formatSpeedNumber, formatWorkPattern, parseTargetSpeed } from "./speed";

describe("parseTargetSpeed", () => {
  it("splits single speed and incline in Swedish and English", () => {
    expect(parseTargetSpeed("14,0 km/h · 1% lutning")).toEqual({
      speedValue: "14,0",
      speedUnit: "km/h",
      inclineValue: "1",
      inclineNumeric: 1,
      maxSpeedKmh: 14,
      raw: "14,0 km/h · 1% lutning",
    });

    expect(parseTargetSpeed("11.5 km/h · 4.5% incline")).toEqual({
      speedValue: "11.5",
      speedUnit: "km/h",
      inclineValue: "4.5",
      inclineNumeric: 4.5,
      maxSpeedKmh: 11.5,
      raw: "11.5 km/h · 4.5% incline",
    });
  });

  it("compacts dual speed alternatives cleanly", () => {
    expect(parseTargetSpeed("6,0 eller 9,5 km/h · 1% lutning")).toEqual({
      speedValue: "6,0 / 9,5",
      speedUnit: "km/h",
      inclineValue: "1",
      inclineNumeric: 1,
      maxSpeedKmh: 9.5,
      raw: "6,0 eller 9,5 km/h · 1% lutning",
    });

    expect(parseTargetSpeed("Stand or 5.5 km/h · 1% incline")).toEqual({
      speedValue: "Stand / 5.5",
      speedUnit: "km/h",
      inclineValue: "1",
      inclineNumeric: 1,
      maxSpeedKmh: 5.5,
      raw: "Stand or 5.5 km/h · 1% incline",
    });
  });

  it("handles speed without incline and free-text fallback", () => {
    expect(parseTargetSpeed("12,5 km/h")).toEqual({
      speedValue: "12,5",
      speedUnit: "km/h",
      inclineValue: null,
      inclineNumeric: null,
      maxSpeedKmh: 12.5,
      raw: "12,5 km/h",
    });

    expect(parseTargetSpeed("Easy effort")).toEqual({
      speedValue: "Easy effort",
      speedUnit: null,
      inclineValue: null,
      inclineNumeric: null,
      maxSpeedKmh: null,
      raw: "Easy effort",
    });
  });
});

describe("formatSpeedNumber", () => {
  it("formats decimals according to language", () => {
    expect(formatSpeedNumber(14, "sv")).toBe("14,0");
    expect(formatSpeedNumber(14, "en")).toBe("14.0");
    expect(formatSpeedNumber(15.5, "sv")).toBe("15,5");
  });
});

describe("formatWorkPattern", () => {
  it("formats uniform work blocks as N×M min", () => {
    const slices = [
      { phase: "warmup" as const, duration_seconds: 600 },
      { phase: "work" as const, duration_seconds: 240 },
      { phase: "recovery" as const, duration_seconds: 180 },
      { phase: "work" as const, duration_seconds: 240 },
      { phase: "work" as const, duration_seconds: 240 },
      { phase: "work" as const, duration_seconds: 240 },
    ];
    expect(formatWorkPattern(slices, "sv")).toBe("4×4 min");
    expect(formatWorkPattern(slices, "en")).toBe("4×4 min");
  });

  it("formats short ladder patterns cleanly", () => {
    const slices = [
      { phase: "work" as const, duration_seconds: 240 },
      { phase: "work" as const, duration_seconds: 180 },
      { phase: "work" as const, duration_seconds: 120 },
      { phase: "work" as const, duration_seconds: 120 },
    ];
    expect(formatWorkPattern(slices, "sv")).toBe("4–3–2–2 min");
  });

  it("formats mixed multi-block hills with total work minutes", () => {
    const slices = [
      { phase: "work" as const, duration_seconds: 150 },
      { phase: "work" as const, duration_seconds: 120 },
      { phase: "work" as const, duration_seconds: 120 },
      { phase: "work" as const, duration_seconds: 90 },
      { phase: "work" as const, duration_seconds: 120 },
    ];
    expect(formatWorkPattern(slices, "sv")).toBe("5 block · 10 min arbete");
    expect(formatWorkPattern(slices, "en")).toBe("5 blocks · 10 min work");
  });
});
