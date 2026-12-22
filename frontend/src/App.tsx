import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fetchSchedule, fetchSchedules } from "./api/schedules";
import { soundEngine } from "./audio/soundEngine";
import { speechEngine } from "./audio/speechEngine";
import { ActiveTimer } from "./components/ActiveTimer";
import { WorkoutList } from "./components/WorkoutList";
import { WorkoutPreview } from "./components/WorkoutPreview";
import {
  clearSavedPaceSlider,
  loadSavedPaceSlider,
  savePaceSlider,
  scaleScheduleDetail,
} from "./engine/paceScaling";
import {
  clearActiveSession,
  loadValidActiveSession,
  sessionMatchesSchedule,
  type ValidatedWorkoutSession,
} from "./engine/sessionStorage";
import type { TimerState } from "./engine/timer";
import { useAudioMode } from "./hooks/useAudioMode";
import { usePaceDisplay } from "./hooks/usePaceDisplay";
import { usePwaAutoUpdate } from "./hooks/usePwaAutoUpdate";
import { I18nProvider, useI18n } from "./i18n";
import type { ScheduleDetail, ScheduleSummary } from "./types/schedule";

type Screen = "list" | "preview" | "active";

function AppContent() {
  const { t } = useI18n();
  const { showPace, toggleShowPace } = usePaceDisplay();
  const { audioMode, cycleAudioMode } = useAudioMode();
  const [screen, setScreen] = useState<Screen>("list");
  const { checkForUpdate } = usePwaAutoUpdate({ canReload: screen === "list" });
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const schedulesRef = useRef<ScheduleSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleDetail | null>(null);
  const [sliderSpeedKmh, setSliderSpeedKmh] = useState<number | null>(null);
  const [resumeTimerState, setResumeTimerState] = useState<TimerState | null>(null);
  const [resumableSession, setResumableSession] = useState<ValidatedWorkoutSession | null>(() =>
    loadValidActiveSession(),
  );
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const refreshResumableSession = useCallback((loadedSchedules?: ScheduleSummary[]) => {
    const valid = loadValidActiveSession();
    if (!valid) {
      setResumableSession(null);
      return;
    }
    const list = loadedSchedules ?? schedulesRef.current;
    if (list.length > 0) {
      const match = list.find((s) => sessionMatchesSchedule(valid, s));
      if (!match) {
        clearActiveSession();
        setResumableSession(null);
        return;
      }
      setResumableSession({ ...valid, scheduleName: match.name });
      return;
    }
    setResumableSession(valid);
  }, []);

  const loadSchedules = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await fetchSchedules();
      schedulesRef.current = data;
      setSchedules(data);
      refreshResumableSession(data);
    } catch (err) {
      setListError(err instanceof Error ? err.message : t.list.errorFallback);
    } finally {
      setIsLoadingList(false);
    }
  }, [refreshResumableSession, t.list.errorFallback]);

  useEffect(() => {
    void loadSchedules();
  }, [loadSchedules]);

  // Keep the resume banner fresh when returning to the Home list or waking from background
  useEffect(() => {
    if (screen !== "list") return;
    refreshResumableSession();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshResumableSession();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [screen, refreshResumableSession]);

  const handleRefresh = useCallback(() => {
    void checkForUpdate();
    void loadSchedules();
  }, [checkForUpdate, loadSchedules]);

  const handleSelectSchedule = async (scheduleId: string): Promise<void> => {
    setIsLoadingDetail(true);
    setDetailError(null);
    try {
      const detail = await fetchSchedule(scheduleId);
      setSelectedSchedule(detail);
      setSliderSpeedKmh(
        detail.pace_slider ? loadSavedPaceSlider(detail.id, detail.pace_slider) : null,
      );
      setResumeTimerState(null);
      setScreen("preview");
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : t.list.detailErrorFallback);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleChangeSliderSpeed = useCallback(
    (nextKmh: number) => {
      if (!selectedSchedule?.pace_slider) return;
      const saved = savePaceSlider(selectedSchedule.id, nextKmh, selectedSchedule.pace_slider);
      setSliderSpeedKmh(saved);
    },
    [selectedSchedule],
  );

  const handleResetSliderSpeed = useCallback(() => {
    if (!selectedSchedule?.pace_slider) return;
    clearSavedPaceSlider(selectedSchedule.id);
    setSliderSpeedKmh(selectedSchedule.pace_slider.default_kmh);
  }, [selectedSchedule]);

  const effectiveSchedule = useMemo(
    () => (selectedSchedule ? scaleScheduleDetail(selectedSchedule, sliderSpeedKmh) : null),
    [selectedSchedule, sliderSpeedKmh],
  );

  const handleStartWorkout = (): void => {
    // Unlock Web Audio (and Speech Synthesis when in voice mode) synchronously inside the tap gesture
    soundEngine.unlock();
    if (audioMode === "voice") {
      speechEngine.unlock();
    }
    clearActiveSession();
    setResumableSession(null);
    setResumeTimerState(null);
    setScreen("active");
  };

  const handleResumeSession = async (): Promise<void> => {
    soundEngine.unlock();
    if (audioMode === "voice") {
      speechEngine.unlock();
    }
    const fresh = loadValidActiveSession();
    if (!fresh) {
      setResumableSession(null);
      return;
    }

    setIsLoadingDetail(true);
    setDetailError(null);
    try {
      const detail = await fetchSchedule(fresh.scheduleId);
      if (!sessionMatchesSchedule(fresh, detail)) {
        clearActiveSession();
        setResumableSession(null);
        return;
      }
      setSelectedSchedule(detail);
      setSliderSpeedKmh(
        fresh.sliderSpeedKmh != null
          ? fresh.sliderSpeedKmh
          : detail.pace_slider
            ? loadSavedPaceSlider(detail.id, detail.pace_slider)
            : null,
      );
      setResumeTimerState(fresh.timerState);
      setResumableSession(null);
      setScreen("active");
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : t.list.detailErrorFallback);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleDismissResume = (): void => {
    clearActiveSession();
    setResumableSession(null);
  };

  if (screen === "active" && effectiveSchedule) {
    return (
      <ActiveTimer
        schedule={effectiveSchedule}
        showPace={showPace}
        audioMode={audioMode}
        initialTimerState={resumeTimerState}
        sliderSpeedKmh={sliderSpeedKmh}
        onTogglePace={toggleShowPace}
        onCycleAudioMode={cycleAudioMode}
        onExit={() => {
          setResumeTimerState(null);
          setScreen("preview");
        }}
      />
    );
  }

  if (screen === "preview" && effectiveSchedule) {
    return (
      <WorkoutPreview
        schedule={effectiveSchedule}
        showPace={showPace}
        audioMode={audioMode}
        sliderSpeedKmh={sliderSpeedKmh}
        onChangeSliderSpeed={handleChangeSliderSpeed}
        onResetSliderSpeed={handleResetSliderSpeed}
        onTogglePace={toggleShowPace}
        onCycleAudioMode={cycleAudioMode}
        onBack={() => setScreen("list")}
        onStart={handleStartWorkout}
      />
    );
  }

  return (
    <WorkoutList
      schedules={schedules}
      isLoading={isLoadingList || isLoadingDetail}
      error={listError ?? detailError}
      resumableSession={resumableSession}
      onSelect={(id) => void handleSelectSchedule(id)}
      onResume={() => void handleResumeSession()}
      onDismissResume={handleDismissResume}
      onRefresh={handleRefresh}
    />
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}
