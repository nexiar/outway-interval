import { describe, expect, it } from "vitest";

import {
  formatPaceFromTargetSpeed,
  speedKmhToPace,
  splitTargetSpeed,
} from "./pace";

describe("speedKmhToPace", () => {
  it("converts standard running speeds accurately", () => {
    expect(speedKmhToPace(6)).toBe("10:00");
    expect(speedKmhToPace(10)).toBe("6:00");
    expect(speedKmhToPace(12)).toBe("5:00");
    expect(speedKmhToPace(12.5)).toBe("4:48");
    expect(speedKmhToPace(14.2)).toBe("4:14");
  });

  it("returns null for non-positive or non-finite values", () => {
    expect(speedKmhToPace(0)).toBeNull();
    expect(speedKmhToPace(-5)).toBeNull();
    expect(speedKmhToPace(Number.NaN)).toBeNull();
    expect(speedKmhToPace(Number.POSITIVE_INFINITY)).toBeNull();
    expect(speedKmhToPace(Number.NEGATIVE_INFINITY)).toBeNull();
  });
});

describe("formatPaceFromTargetSpeed", () => {
  it("formats single Swedish-comma and dot speeds", () => {
    expect(formatPaceFromTargetSpeed("12,5 km/h")).toBe("4:48 min/km");
    expect(formatPaceFromTargetSpeed("10.6 km/h")).toBe("5:40 min/km");
    expect(formatPaceFromTargetSpeed("6,0 km/h")).toBe("10:00 min/km");
    expect(formatPaceFromTargetSpeed("12,0 KM/H")).toBe("5:00 min/km");
  });

  it("ignores incline percentages after km/h", () => {
    expect(formatPaceFromTargetSpeed("11,8 km/h · 3% lutning")).toBe("5:05 min/km");
    expect(formatPaceFromTargetSpeed("10,5 km/h · 7% lutning")).toBe("5:43 min/km");
  });

  it("handles multiple choice speeds and dash/hyphen/em-dash ranges", () => {
    expect(formatPaceFromTargetSpeed("6,0 eller 9,5 km/h")).toBe("10:00 / 6:19 min/km");
    expect(formatPaceFromTargetSpeed("6,0 eller 9,0 km/h · 1% lutning")).toBe(
      "10:00 / 6:40 min/km",
    );
    expect(formatPaceFromTargetSpeed("10,0–11,0 km/h")).toBe("6:00–5:27 min/km");
    expect(formatPaceFromTargetSpeed("10,0-12,0 km/h")).toBe("6:00–5:00 min/km");
    expect(formatPaceFromTargetSpeed("10,0—12,0 km/h")).toBe("6:00–5:00 min/km");
  });

  it("returns null when no valid km/h speed is present", () => {
    expect(formatPaceFromTargetSpeed("")).toBeNull();
    expect(formatPaceFromTargetSpeed("km/h")).toBeNull();
    expect(formatPaceFromTargetSpeed("0 km/h")).toBeNull();
    expect(formatPaceFromTargetSpeed("Easy conversational pace")).toBeNull();
    expect(formatPaceFromTargetSpeed("5% lutning")).toBeNull();
  });
});

describe("splitTargetSpeed", () => {
  it("splits speed and incline detail around the middle dot", () => {
    expect(splitTargetSpeed("12.5 km/h · 1% incline")).toEqual({
      speed: "12.5 km/h",
      detail: "1% incline",
    });
    expect(splitTargetSpeed("11,8 km/h · 3% lutning")).toEqual({
      speed: "11,8 km/h",
      detail: "3% lutning",
    });
    expect(splitTargetSpeed("6,0 eller 9,5 km/h · 1% lutning")).toEqual({
      speed: "6,0 eller 9,5 km/h",
      detail: "1% lutning",
    });
  });

  it("returns null detail when no separator is present", () => {
    expect(splitTargetSpeed("12,5 km/h")).toEqual({
      speed: "12,5 km/h",
      detail: null,
    });
    expect(splitTargetSpeed("  6.0 km/h  ")).toEqual({
      speed: "6.0 km/h",
      detail: null,
    });
  });

  it("handles edge cases cleanly", () => {
    expect(splitTargetSpeed("12,5 km/h · ")).toEqual({
      speed: "12,5 km/h",
      detail: null,
    });
    expect(splitTargetSpeed("· 1% incline")).toEqual({
      speed: "· 1% incline",
      detail: null,
    });
  });
});
