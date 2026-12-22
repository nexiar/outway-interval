import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import * as schedulesApi from "./api/schedules";
import { soundEngine } from "./audio/soundEngine";
import { speechEngine } from "./audio/speechEngine";
import { saveActiveSession } from "./engine/sessionStorage";
import { pauseWorkout, skipReadyCountdown } from "./engine/timer";
import type { ScheduleDetail, ScheduleSummary } from "./types/schedule";

const sampleSummaries: ScheduleSummary[] = [
  {
    id: "interval1",
    name: "Fast Finish Ladder",
    description: "Build heat through 4 speed blocks.",
    difficulty: 6,
    total_duration_seconds: 150,
    segment_count: 3,
    phase_slices: [
      { phase: "warmup", duration_seconds: 60 },
      { phase: "work", duration_seconds: 30 },
      { phase: "cooldown", duration_seconds: 60 },
    ],
  },
];

const sampleDetail: ScheduleDetail = {
  id: "interval1",
  name: "Fast Finish Ladder",
  description: "Build heat through 4 speed blocks.",
  difficulty: 6,
  total_duration_seconds: 150,
  segment_count: 3,
  segments: [
    {
      index: 0,
      name: "Warmup Walk",
      duration_seconds: 60,
      target_speed: "6,0 km/h",
      phase: "warmup",
      notes: "Easy stride",
      start_seconds: 0,
      end_seconds: 60,
    },
    {
      index: 1,
      name: "Fartblock 1",
      duration_seconds: 30,
      target_speed: "12,5 km/h",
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

describe("App end-to-end workout flow", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(soundEngine, "unlock").mockImplementation(() => {});
    vi.spyOn(soundEngine, "playCue").mockImplementation(() => {});
    vi.spyOn(speechEngine, "unlock").mockImplementation(() => {});
    vi.spyOn(speechEngine, "speak").mockImplementation(() => {});
    vi.spyOn(speechEngine, "cancel").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows error state on fetch failure and recovers on retry", async () => {
    const user = userEvent.setup();
    const fetchSchedulesSpy = vi
      .spyOn(schedulesApi, "fetchSchedules")
      .mockRejectedValueOnce(new Error("Backend unreachable"))
      .mockResolvedValueOnce(sampleSummaries);

    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Backend unreachable");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Fast Finish Ladder")).toBeInTheDocument();
    expect(fetchSchedulesSpy).toHaveBeenCalledTimes(2);
  });

  it("shows empty state when no schedules are returned", async () => {
    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce([]);

    render(<App />);

    expect(await screen.findByText("No schedules found")).toBeInTheDocument();
  });

  it("navigates list -> preview (pace toggle) -> active timer -> spotlight -> completion", async () => {
    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce(sampleSummaries);
    vi.spyOn(schedulesApi, "fetchSchedule").mockResolvedValueOnce(sampleDetail);

    render(<App />);

    // 1. Select workout from list (difficulty badge is visible on home list)
    const workoutHeading = await screen.findByRole("heading", { name: "Fast Finish Ladder" });
    expect(screen.getByLabelText("Difficulty 6 out of 10")).toHaveTextContent(/^6$/);
    fireEvent.click(workoutHeading);

    // 2. Preview screen renders segments, difficulty badge, notes, and pace toggle
    expect(await screen.findByText("Warmup Walk")).toBeInTheDocument();
    expect(screen.getByLabelText("Difficulty 6 out of 10")).toHaveTextContent(/^6$/);
    expect(screen.getByText("Easy stride")).toBeInTheDocument();

    const paceToggle = screen.getByRole("button", { name: "Show min/km pace" });
    fireEvent.click(paceToggle);
    expect(screen.getByText("(4:48 min/km)")).toBeInTheDocument();

    // Switch to fake timers right before starting the workout
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    // 3. Start Workout -> unlocks Web Audio and enters Get Ready countdown
    fireEvent.click(screen.getByRole("button", { name: /Start workout/i }));
    expect(soundEngine.unlock).toHaveBeenCalled();
    expect(screen.getByText("Get ready")).toBeInTheDocument();
    expect(screen.getByText("Skip countdown")).toBeInTheDocument();

    // 4. Skip Countdown -> Segment 1 running
    fireEvent.click(screen.getByRole("button", { name: "Skip countdown" }));
    expect(screen.getByText("Segment 1 of 3")).toBeInTheDocument();
    expect(screen.getByText("Warmup Walk")).toBeInTheDocument();

    // 5. Pause and resume
    fireEvent.click(screen.getByRole("button", { name: "Pause workout" }));
    expect(screen.getByText("Paused")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume workout" }));
    expect(screen.queryByText("Paused")).not.toBeInTheDocument();

    // 6. Advance 52s into Segment 1 (8s left) -> UpNextSpotlight rises
    act(() => {
      vi.advanceTimersByTime(52_000);
    });
    expect(screen.getByText("Switch in")).toBeInTheDocument();
    expect(screen.getByText("Next speed")).toBeInTheDocument();

    // 7. Advance 10s -> Segment 2 ("Fartblock 1")
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByText("Segment 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Fartblock 1" })).toBeInTheDocument();

    // 8. Next segment -> Segment 3 ("Cooldown"), Next again -> Workout Complete
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));
    expect(screen.getByText("Segment 3 of 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));
    expect(screen.getByText("Workout complete")).toBeInTheDocument();
    expect(screen.getByText("You crushed it!")).toBeInTheDocument();
    expect(screen.getByText("02:30")).toBeInTheDocument();
    expect(screen.getByText("~0.3")).toBeInTheDocument(); // 60s@6 + 30s@12.5 + 60s@6 = 0.304 km
    expect(screen.getByText("00:30")).toBeInTheDocument(); // Hard work

    // 9. Run again restarts countdown
    fireEvent.click(screen.getByRole("button", { name: /Run again/i }));
    expect(screen.getByText("Get ready")).toBeInTheDocument();
  });

  it("prompts confirmation before exiting an active workout", async () => {
    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce(sampleSummaries);
    vi.spyOn(schedulesApi, "fetchSchedule").mockResolvedValueOnce(sampleDetail);

    render(<App />);

    fireEvent.click(await screen.findByRole("heading", { name: "Fast Finish Ladder" }));
    await screen.findByText("Warmup Walk");
    fireEvent.click(screen.getByRole("button", { name: /Start workout/i }));

    // Open exit dialog
    fireEvent.click(screen.getByRole("button", { name: "Exit workout" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("open");
    expect(screen.getByText("End workout?")).toBeInTheDocument();

    // Keep running closes dialog and stays on ActiveTimer
    const dialogEl = dialog as HTMLDialogElement;
    fireEvent.click(screen.getByRole("button", { name: "Keep running" }));
    act(() => {
      dialogEl.close("cancel");
    });
    expect(screen.getByText("Get ready")).toBeInTheDocument();

    // End workout exits back to preview
    fireEvent.click(screen.getByRole("button", { name: "Exit workout" }));
    act(() => {
      dialogEl.close("exit");
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Start workout/i })).toBeInTheDocument();
    });
  });

  it("switches both UI and localized workout content between English and Swedish", async () => {
    const localizedSummary: ScheduleSummary[] = [
      {
        id: "hard_one",
        name: { en: "Norwegian 4×4", sv: "Norska 4×4" },
        description: { en: "Hard VO2max", sv: "Hårt VO2max-pass" },
        difficulty: 9,
        total_duration_seconds: 2700,
        segment_count: 1,
        phase_slices: [{ phase: "work", duration_seconds: 240 }],
      },
      {
        id: "interval1",
        name: { en: "Fast Finish Ladder", sv: "Snabb fartstege" },
        description: { en: "English desc", sv: "Svensk beskrivning" },
        difficulty: 5,
        total_duration_seconds: 150,
        segment_count: 1,
        phase_slices: [{ phase: "work", duration_seconds: 150 }],
      },
    ];
    const localizedDetail: ScheduleDetail = {
      id: "interval1",
      name: { en: "Fast Finish Ladder", sv: "Snabb fartstege" },
      description: { en: "English desc", sv: "Svensk beskrivning" },
      difficulty: 5,
      total_duration_seconds: 150,
      segment_count: 1,
      segments: [
        {
          index: 0,
          name: { en: "Speed Block 1", sv: "Fartblock 1" },
          duration_seconds: 150,
          target_speed: { en: "12.5 km/h · 1% incline", sv: "12,5 km/h · 1% lutning" },
          phase: "work",
          notes: { en: "Stay tall", sv: "Rak hållning" },
          start_seconds: 0,
          end_seconds: 150,
        },
      ],
    };

    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce(localizedSummary);
    vi.spyOn(schedulesApi, "fetchSchedule").mockResolvedValueOnce(localizedDetail);

    render(<App />);

    // Starts in English and sorts workouts by difficulty ascending (5 before 9)
    expect(await screen.findByText("Sorted by effort")).toBeInTheDocument();
    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual(["Fast Finish Ladder", "Norwegian 4×4"]);

    // Switch to Swedish via header toggle
    fireEvent.click(screen.getByRole("button", { name: "Switch language to Swedish" }));
    expect(screen.getByText("Sorterat efter nivå")).toBeInTheDocument();
    expect(screen.getByText("Snabb fartstege")).toBeInTheDocument();
    expect(screen.getByLabelText("Svårighetsgrad 5 av 10")).toBeInTheDocument();

    // Open workout preview -> everything renders in Swedish with split speed & incline
    fireEvent.click(screen.getByRole("heading", { name: "Snabb fartstege" }));
    expect(await screen.findByText("Fartblock 1")).toBeInTheDocument();
    expect(screen.getAllByText(/12,5/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("1%")).toBeInTheDocument();
    expect(screen.getByText("Rak hållning")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Starta pass/i })).toBeInTheDocument();
  });

  it("shows resume banner for a saved session and resumes directly at saved progress", async () => {
    const now = Date.now();
    // Simulate a workout paused at 65s (inside Segment 2: Fartblock 1) 5 minutes ago
    const running = skipReadyCountdown(now - 5 * 60_000 - 65_000);
    const paused = pauseWorkout(running, sampleDetail, now - 5 * 60_000);
    saveActiveSession(sampleDetail, paused, now - 5 * 60_000);

    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce(sampleSummaries);
    vi.spyOn(schedulesApi, "fetchSchedule").mockResolvedValueOnce(sampleDetail);

    render(<App />);

    expect(await screen.findByText("Paused")).toBeInTheDocument();
    expect(screen.getByText("01:05 / 02:30")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Resume" }));

    // Jumps straight back into Segment 2 ("Fartblock 1"), paused without replaying chimes
    expect(await screen.findByText("Segment 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Fartblock 1" })).toBeInTheDocument();
    expect(soundEngine.unlock).toHaveBeenCalled();
    expect(soundEngine.playCue).not.toHaveBeenCalled();
  });

  it("allows dismissing a saved workout banner and clears storage", async () => {
    const now = Date.now();
    saveActiveSession(sampleDetail, skipReadyCountdown(now - 30_000), now - 30_000);

    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce(sampleSummaries);

    render(<App />);

    expect(await screen.findByText("In progress")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss saved workout" }));

    expect(screen.queryByText("In progress")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("outway.activeSession.v1")).toBeNull();
  });

  it("scales speeds live with the pre-start slider, persists to localStorage, and carries into ActiveTimer", async () => {
    const fourByFourSummary: ScheduleSummary[] = [
      {
        id: "norwegian_4x4",
        name: { en: "Norwegian 4×4", sv: "Norska 4×4" },
        description: { en: "VO2max intervals", sv: "VO2max-intervaller" },
        difficulty: 9,
        total_duration_seconds: 600,
        segment_count: 3,
        phase_slices: [
          { phase: "warmup", duration_seconds: 120 },
          { phase: "work", duration_seconds: 240 },
          { phase: "cooldown", duration_seconds: 240 },
        ],
      },
    ];
    const fourByFourDetail: ScheduleDetail = {
      id: "norwegian_4x4",
      name: { en: "Norwegian 4×4", sv: "Norska 4×4" },
      description: { en: "VO2max intervals", sv: "VO2max-intervaller" },
      difficulty: 9,
      pace_slider: { min_kmh: 10.0, max_kmh: 20.0, step_kmh: 0.1, default_kmh: 14.0 },
      total_duration_seconds: 600,
      segment_count: 3,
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
          name: { en: "Interval 1 of 4", sv: "Intervall 1 av 4" },
          duration_seconds: 240,
          target_speed: { en: "14.0 km/h · 1% incline", sv: "14,0 km/h · 1% lutning" },
          phase: "work",
          scale_role: "work",
          start_seconds: 120,
          end_seconds: 360,
        },
        {
          index: 2,
          name: { en: "Cooldown Jog", sv: "Nedvarvningsjogg" },
          duration_seconds: 240,
          target_speed: { en: "9.2 km/h · 1% incline", sv: "9,2 km/h · 1% lutning" },
          phase: "cooldown",
          scale_role: "cooldown_jog",
          start_seconds: 360,
          end_seconds: 600,
        },
      ],
    };

    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce(fourByFourSummary);
    vi.spyOn(schedulesApi, "fetchSchedule").mockResolvedValueOnce(fourByFourDetail);

    render(<App />);

    fireEvent.click(await screen.findByRole("heading", { name: "Norwegian 4×4" }));
    const slider = await screen.findByRole("slider", { name: "Interval speed" });
    expect(slider).toHaveValue("14");
    // 120s@6.0 (0.2) + 240s@14.0 (0.933) + 240s@9.2 (0.613) = 1.747 km -> ~1.7
    expect(screen.getByText("~1.7")).toBeInTheDocument();

    // Adjust slider to 16.0 km/h -> work becomes 16.0, cooldown gently moves 9.2 -> 9.5, walk stays 6.0
    // New distance: 0.2 + 1.067 + 0.633 = 1.900 km -> ~1.9
    fireEvent.change(slider, { target: { value: "16" } });
    expect(window.localStorage.getItem("outway.paceSlider.norwegian_4x4")).toBe("16.0");
    expect(screen.getAllByText(/16\.0/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("9.5")).toBeInTheDocument();
    expect(screen.getByText("6.0")).toBeInTheDocument();
    expect(screen.getByText("~1.9")).toBeInTheDocument();

    // Start workout -> scaled 16.0 km/h carries into ActiveTimer when skipping to Interval 1
    fireEvent.click(screen.getByRole("button", { name: /Start workout/i }));
    fireEvent.click(screen.getByRole("button", { name: "Skip countdown" }));
    fireEvent.click(screen.getByRole("button", { name: "Next segment" }));
    expect(screen.getByRole("heading", { name: "Interval 1 of 4" })).toBeInTheDocument();
    expect(screen.getByText("16.0")).toBeInTheDocument();

    // Exit back to preview and reset slider back to 14.0
    fireEvent.click(screen.getByRole("button", { name: "Exit workout" }));
    const dialogEl = screen.getByRole("dialog") as HTMLDialogElement;
    act(() => {
      dialogEl.close("exit");
    });

    const resetBtn = await screen.findByRole("button", { name: /Reset 14\.0/i });
    fireEvent.click(resetBtn);
    expect(window.localStorage.getItem("outway.paceSlider.norwegian_4x4")).toBeNull();
    expect(screen.getByText("9.2")).toBeInTheDocument();
  });

  it("cycles audio mode Beeps -> Voice -> Muted and speaks cues only in Voice mode", async () => {
    vi.spyOn(schedulesApi, "fetchSchedules").mockResolvedValueOnce(sampleSummaries);
    vi.spyOn(schedulesApi, "fetchSchedule").mockResolvedValueOnce(sampleDetail);

    render(<App />);

    fireEvent.click(await screen.findByRole("heading", { name: "Fast Finish Ladder" }));

    // Defaults to Beeps only
    const audioBtn = await screen.findByRole("button", {
      name: "Audio: Beeps only. Tap to enable voice coaching",
    });
    expect(audioBtn).toHaveTextContent("Beeps");

    // Switch to Voice mode -> silently unlocks and persists without speaking out loud
    fireEvent.click(audioBtn);
    expect(speechEngine.unlock).toHaveBeenCalled();
    expect(speechEngine.speak).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("outway.audioMode.v1")).toBe("voice");
    expect(screen.getByRole("button", { name: /Audio: Voice and beeps/i })).toHaveTextContent(
      "Voice",
    );

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    fireEvent.click(screen.getByRole("button", { name: /Start workout/i }));
    fireEvent.click(screen.getByRole("button", { name: "Skip countdown" }));
    expect(speechEngine.speak).toHaveBeenCalledWith("Warmup Walk. 6 km/h", "en");

    // Advance 52s -> 10-second heads-up speaks upcoming speed
    act(() => {
      vi.advanceTimersByTime(52_000);
    });
    expect(speechEngine.speak).toHaveBeenCalledWith("In 10 seconds: 12.5 km/h", "en");

    // Enable min/km pace -> Segment 2 transition speaks both km/h and min/km pace
    fireEvent.click(screen.getByRole("button", { name: "Show min/km pace" }));

    // Advance 10s -> Segment 2 transition speaks new segment + speed + pace
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(speechEngine.speak).toHaveBeenCalledWith(
      "Fartblock 1. 12.5 km/h, 4 minutes 48 seconds per kilometer",
      "en",
    );

    // Toggle inside ActiveTimer: Voice -> Muted -> Beeps
    fireEvent.click(screen.getByRole("button", { name: /Audio: Voice and beeps/i }));
    expect(window.localStorage.getItem("outway.audioMode.v1")).toBe("muted");
    expect(speechEngine.cancel).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Audio: Muted/i }));
    expect(window.localStorage.getItem("outway.audioMode.v1")).toBe("beeps");
  });
});
