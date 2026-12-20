export type Language = "en" | "sv";

export type LocalizedText = string | { en: string; sv: string };

export const en = {
  language: {
    switcherLabel: "Language",
    switchToSv: "Switch language to Swedish",
    switchToEn: "Switch language to English",
  },
  phases: {
    warmup: "Warmup",
    work: "Work",
    recovery: "Recovery",
    cooldown: "Cooldown",
  },
  difficulty: {
    ariaLabel: (level: number) => `Difficulty ${level} out of 10`,
    title: (level: number) => `Difficulty ${level}/10`,
  },
  phaseBar: {
    ariaLabel: "Workout intensity profile",
  },
  list: {
    subtitle: "Select a workout schedule",
    refreshAria: "Refresh workouts",
    errorTitle: "Could not load workouts",
    errorFallback: "Unable to reach the backend API.",
    detailErrorFallback: "Failed to load workout details.",
    tryAgain: "Try again",
    emptyTitle: "No schedules found",
    emptyBodyPrefix: "Add a workout JSON file to ",
    emptyBodySuffix: " and tap refresh.",
    minutes: (mins: number) => `${mins} min`,
    segments: (count: number) => (count === 1 ? "1 segment" : `${count} segments`),
    info: "Info",
  },
  preview: {
    backAria: "Back to workouts",
    segments: (count: number) => (count === 1 ? "1 segment" : `${count} segments`),
    showPaceAria: "Show min/km pace",
    hidePaceAria: "Hide min/km pace",
    intensityOverviewAria: "Intensity overview",
    workoutSegmentsAria: "Workout segments",
    startWorkout: "Start Workout",
  },
  timer: {
    exitAria: "Exit workout",
    segmentCounter: (current: number, total: number) => `Segment ${current} / ${total}`,
    showPaceAria: "Show min/km pace",
    hidePaceAria: "Hide min/km pace",
    muteAria: "Mute audio cues",
    unmuteAria: "Unmute audio cues",
    workoutTimelineLabel: "Workout timeline",
    workoutTimelineValue: (elapsed: string, total: string, pct: number) =>
      `${elapsed} of ${total} (${pct}%)`,
    segmentTimelineLabel: "Current segment timeline",
    segmentTimelineValue: (elapsed: string, total: string) => `${elapsed} of ${total}`,
    getReady: "Get Ready",
    startingWith: "Starting With",
    skipCountdown: "Skip Countdown",
    paused: "Paused",
    timeRemainingAria: (formatted: string) => `Time remaining ${formatted}`,
    previousSegmentAria: "Previous segment",
    pauseWorkoutAria: "Pause workout",
    resumeWorkoutAria: "Resume workout",
    nextSegmentAria: "Next segment",
  },
  upNext: {
    upNext: "Up Next",
    workoutComplete: "Workout Complete",
    finishIn: "Finish In",
    strongFinish: "Strong finish!",
    switchIn: "Switch In",
    nextSpeed: "Next Speed",
  },
  exitDialog: {
    title: "End workout?",
    body: "Your current timer progress will be lost if you leave now.",
    keepRunning: "Keep Running",
    endWorkout: "End Workout",
  },
  complete: {
    badge: "Workout Complete",
    headline: "You crushed it!",
    summaryAria: "Workout summary",
    totalTime: "Total Time",
    segmentsDone: "Segments Done",
    workBlocks: "Work Blocks",
    hardEffort: "Hard Effort",
    completedProfile: "Completed Profile",
    runAgain: "Run Again",
    allWorkouts: "All Workouts",
  },
};

export type Translations = typeof en;
