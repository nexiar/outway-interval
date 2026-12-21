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
  total_duration_seconds: 180,
  segment_count: 3,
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
      name: "Plain Speed",
      duration_seconds: 60,
      target_speed: "14.0 km/h",
      phase: "work",
      start_seconds: 120,
      end_seconds: 180,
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

  it("uses the large speed font for standard speeds with incline detail", () => {
    renderTimer(true);
    fireEvent.click(screen.getByRole("button", { name: "Skip Countdown" }));

    const primarySpeed = screen.getByText("12.5 km/h");
    expect(primarySpeed).toHaveClass("text-[clamp(2.35rem,10.5vw,3.35rem)]");
    expect(primarySpeed).not.toHaveClass("text-[clamp(1.65rem,7.2vw,2.5rem)]");
    expect(screen.getByText("1% incline")).toBeInTheDocument();
    expect(screen.getByText("4:48 min/km")).toBeInTheDocument();
  });

  it("uses the compact speed font only when the primary speed itself exceeds 14 chars", () => {
    renderTimer(false);
    fireEvent.click(screen.getByRole("button", { name: "Skip Countdown" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));

    const primarySpeed = screen.getByText("6.0 or 9.5 km/h");
    expect(primarySpeed).toHaveClass("text-[clamp(1.65rem,7.2vw,2.5rem)]");
    expect(screen.getByText("1% incline")).toBeInTheDocument();
  });

  it("renders cleanly when a segment has no incline suffix", () => {
    renderTimer(false);
    fireEvent.click(screen.getByRole("button", { name: "Skip Countdown" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));

    const primarySpeed = screen.getByText("14.0 km/h");
    expect(primarySpeed).toHaveClass("text-[clamp(2.35rem,10.5vw,3.35rem)]");
    expect(screen.queryByText(/incline/i)).not.toBeInTheDocument();
  });
});
