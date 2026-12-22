import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleDetail, SegmentDetail } from "../types/schedule";
import type { TimerSnapshot } from "../engine/timer";
import {
  detectSpeechAnnouncement,
  formatSpokenTargetSpeed,
  SpeechEngine,
} from "./speechEngine";

const seg0: SegmentDetail = {
  index: 0,
  name: { en: "Warmup: Brisk walk", sv: "Uppvärmning: Rask gång" },
  duration_seconds: 240,
  target_speed: { en: "6.0 km/h · 1% incline", sv: "6,0 km/h · 1% lutning" },
  phase: "warmup",
  start_seconds: 0,
  end_seconds: 240,
};

const seg1: SegmentDetail = {
  index: 1,
  name: { en: "Interval 1 of 4", sv: "Intervall 1 av 4" },
  duration_seconds: 240,
  target_speed: { en: "14.0 km/h · 1% incline", sv: "14,0 km/h · 1% lutning" },
  phase: "work",
  start_seconds: 240,
  end_seconds: 480,
};

const segHill: SegmentDetail = {
  index: 2,
  name: { en: "Hill 2", sv: "Backe 2" },
  duration_seconds: 120,
  target_speed: { en: "11.5 km/h · 4.5% incline", sv: "11,5 km/h · 4,5% lutning" },
  phase: "work",
  start_seconds: 480,
  end_seconds: 600,
};

function makeSnapshot(overrides: Partial<TimerSnapshot>): TimerSnapshot {
  return {
    status: "running",
    readySecondsRemaining: 0,
    totalDurationMs: 600_000,
    totalElapsedMs: 0,
    totalRemainingMs: 600_000,
    totalProgress: 0,
    currentSegmentIndex: 0,
    currentSegment: seg0,
    nextSegment: seg1,
    segmentElapsedMs: 0,
    segmentRemainingMs: 240_000,
    segmentRemainingSeconds: 240,
    segmentProgress: 0,
    isPreTransitionWarning: false,
    ...overrides,
  };
}

const resolveSv = (val: ScheduleDetail["name"] | null | undefined) =>
  !val ? "" : typeof val === "string" ? val : val.sv;
const resolveEn = (val: ScheduleDetail["name"] | null | undefined) =>
  !val ? "" : typeof val === "string" ? val : val.en;

describe("formatSpokenTargetSpeed", () => {
  it("drops trailing .0/,0 and omits flat 1% incline", () => {
    expect(formatSpokenTargetSpeed("14,0 km/h · 1% lutning", "sv")).toBe("14 km/h");
    expect(formatSpokenTargetSpeed("14.0 km/h · 1% incline", "en")).toBe("14 km/h");
    expect(formatSpokenTargetSpeed("9,2 km/h · 1% lutning", "sv")).toBe("9,2 km/h");
  });

  it("includes incline for climbs >= 2%", () => {
    expect(formatSpokenTargetSpeed("11,5 km/h · 4,5% lutning", "sv")).toBe(
      "11,5 km/h, 4,5 procent lutning",
    );
    expect(formatSpokenTargetSpeed("10.5 km/h · 7% incline", "en")).toBe(
      "10.5 km/h, 7 percent incline",
    );
  });

  it("handles dual choice and stand-or-walk speeds cleanly", () => {
    expect(formatSpokenTargetSpeed("6,0 eller 9,5 km/h · 1% lutning", "sv")).toBe(
      "6 eller 9,5 km/h",
    );
    expect(formatSpokenTargetSpeed("Stand or 5.5 km/h · 1% incline", "en")).toBe(
      "Stand or 5.5 km/h",
    );
  });

  it("includes natural spoken min/km pace when showPace is enabled", () => {
    expect(formatSpokenTargetSpeed("14,0 km/h · 1% lutning", "sv", true)).toBe(
      "14 km/h, 4 minuter 17 sekunder per kilometer",
    );
    expect(formatSpokenTargetSpeed("6.0 km/h · 1% incline", "en", true)).toBe(
      "6 km/h, 10 minutes per kilometer",
    );
    expect(formatSpokenTargetSpeed("11,5 km/h · 4,5% lutning", "sv", true)).toBe(
      "11,5 km/h, 5 minuter 13 sekunder per kilometer, 4,5 procent lutning",
    );
    expect(formatSpokenTargetSpeed("6,0 eller 9,5 km/h · 1% lutning", "sv", true)).toBe(
      "6 eller 9,5 km/h, 10 minuter eller 6 minuter 19 sekunder per kilometer",
    );
  });
});

describe("detectSpeechAnnouncement", () => {
  it("announces 10-second warning, segment changes, start, and completion", () => {
    const ready = makeSnapshot({ status: "ready_countdown", readySecondsRemaining: 1 });
    const started = makeSnapshot({ status: "running", currentSegmentIndex: 0, currentSegment: seg0 });
    expect(detectSpeechAnnouncement(ready, started, "sv", resolveSv)).toBe(
      "Uppvärmning: Rask gång. 6 km/h",
    );

    const beforeWarning = makeSnapshot({ isPreTransitionWarning: false, nextSegment: seg1 });
    const inWarning = makeSnapshot({ isPreTransitionWarning: true, nextSegment: seg1 });
    expect(detectSpeechAnnouncement(beforeWarning, inWarning, "sv", resolveSv)).toBe(
      "Om 10 sekunder: 14 km/h",
    );
    expect(detectSpeechAnnouncement(beforeWarning, inWarning, "en", resolveEn)).toBe(
      "In 10 seconds: 14 km/h",
    );

    // Final segment 10s warning
    const finalBefore = makeSnapshot({ isPreTransitionWarning: false, nextSegment: null });
    const finalIn = makeSnapshot({ isPreTransitionWarning: true, nextSegment: null });
    expect(detectSpeechAnnouncement(finalBefore, finalIn, "sv", resolveSv)).toBe("10 sekunder kvar");

    // Segment transition into a hill climb
    const segSwitch = makeSnapshot({
      currentSegmentIndex: 2,
      currentSegment: segHill,
      nextSegment: null,
    });
    expect(detectSpeechAnnouncement(inWarning, segSwitch, "sv", resolveSv)).toBe(
      "Backe 2. 11,5 km/h, 4,5 procent lutning",
    );

    // Completion
    const completed = makeSnapshot({ status: "completed" });
    expect(detectSpeechAnnouncement(segSwitch, completed, "en", resolveEn)).toBe(
      "Workout complete! Great job!",
    );
  });
});

describe("SpeechEngine", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("cancels previous speech, selects matching locale voice, and speaks", () => {
    const speakSpy = vi.fn();
    const cancelSpy = vi.fn();
    const svVoice = { name: "Alva (Enhanced)", lang: "sv-SE", localService: true, default: false };

    class MockUtterance {
      text: string;
      lang = "";
      rate = 1;
      volume = 1;
      voice: unknown = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    vi.stubGlobal("speechSynthesis", {
      speak: speakSpy,
      cancel: cancelSpy,
      getVoices: () => [svVoice],
    });

    const engine = new SpeechEngine();
    expect(engine.isSupported()).toBe(true);

    engine.unlock();
    expect(speakSpy).toHaveBeenCalledTimes(1);

    engine.speak("Om 10 sekunder: 14 km/h", "sv");
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(speakSpy).toHaveBeenCalledTimes(2);
    const spoken = speakSpy.mock.calls[1][0] as MockUtterance;
    expect(spoken.text).toBe("Om 10 sekunder: 14 km/h");
    expect(spoken.lang).toBe("sv-SE");
    expect(spoken.voice).toBe(svVoice);
  });

  it("degrades safely when speechSynthesis is unavailable", () => {
    vi.stubGlobal("speechSynthesis", undefined);
    const engine = new SpeechEngine();

    expect(() => {
      engine.unlock();
      engine.speak("Test", "en");
      engine.cancel();
    }).not.toThrow();
  });
});
