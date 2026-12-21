import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { soundEngine } from "../audio/soundEngine";
import { I18nProvider } from "../i18n";
import type { ScheduleDetail } from "../types/schedule";
import { ActiveTimer } from "./ActiveTimer";

const scheduleWithInclines: ScheduleDetail = {
  id: "test-incline",
  name: "Incline Readability Test",
  description: "Verify primary speed stays large even with incline suffixes.",
  total_duration_seconds: 240,
  segment_count: 4,
  segments: [
    {
      index: 0,
      name: "Work Block",
      duration_seconds: 60,
      target_speed: "12.5 km/h · 1% incline",
      phase: "work",
      start_seconds: 0,
      end_seconds: 60,
    },
    {
      index: 1,
      name: "Choice Recovery",
      duration_seconds: 60,
      target_speed: "6.0 or 9.5 km/h · 1% incline",
      phase: "recovery",
      start_seconds: 60,
      end_seconds: 120,
    },
    {
      index: 2,
      name: "Steep Climb",
      duration_seconds: 60,
      target_speed: "10.5 km/h · 7% incline",
      phase: "work",
      start_seconds: 120,
      end_seconds: 180,
    },
    {
      index: 3,
      name: "Plain Speed",
      duration_seconds: 60,
      target_speed: "14.0 km/h",
      phase: "work",
      start_seconds: 180,
      end_seconds: 240,
    },
  ],
};

function renderTimer(showPace = false) {
  return render(
    <I18nProvider>
      <ActiveTimer
        schedule={scheduleWithInclines}
        showPace={showPace}
        onTogglePace={() => {}}
        onExit={() => {}}
      />
    </I18nProvider>,
  );
}

describe("ActiveTimer speed display readability", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(soundEngine, "unlock").mockImplementation(() => {});
    vi.spyOn(soundEngine, "playCue").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses the large speed font for standard speeds with baseline-aligned incline", () => {
    renderTimer(true);
    fireEvent.click(screen.getByRole("button", { name: "Skip countdown" }));

    const primarySpeed = screen.getByText("12.5");
    expect(primarySpeed).toHaveClass("text-[clamp(3.35rem,15.5vw,4.35rem)]");
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.getByText("Incline")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("4:48 min/km")).toBeInTheDocument();
  });

  it("uses the dual-speed font size when two alternative speeds are shown", () => {
    renderTimer(false);
    fireEvent.click(screen.getByRole("button", { name: "Skip countdown" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));

    const primarySpeed = screen.getByText("6.0 / 9.5");
    expect(primarySpeed).toHaveClass("text-[clamp(2.35rem,10.5vw,3.15rem)]");
    expect(screen.getByText("Incline")).toBeInTheDocument();
  });

  it("highlights steep hill inclines (>= 2%) in high-contrast amber", () => {
    renderTimer(false);
    fireEvent.click(screen.getByRole("button", { name: "Skip countdown" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));

    expect(screen.getByText("10.5")).toHaveClass("text-[clamp(3.35rem,15.5vw,4.35rem)]");
    expect(screen.getByText("7")).toHaveClass("text-amber-300");
  });

  it("renders cleanly when a segment has no incline suffix", () => {
    renderTimer(false);
    fireEvent.click(screen.getByRole("button", { name: "Skip countdown" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));

    expect(screen.getByText("14.0")).toHaveClass("text-[clamp(3.35rem,15.5vw,4.35rem)]");
    expect(screen.queryByText("Incline")).not.toBeInTheDocument();
  });
});
