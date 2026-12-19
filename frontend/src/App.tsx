import { useCallback, useEffect, useState } from "react";

import { fetchSchedule, fetchSchedules } from "./api/schedules";
import { soundEngine } from "./audio/soundEngine";
import { ActiveTimer } from "./components/ActiveTimer";
import { WorkoutList } from "./components/WorkoutList";
import { WorkoutPreview } from "./components/WorkoutPreview";
import { usePaceDisplay } from "./hooks/usePaceDisplay";
import { usePwaAutoUpdate } from "./hooks/usePwaAutoUpdate";
import type { ScheduleDetail, ScheduleSummary } from "./types/schedule";

type Screen = "list" | "preview" | "active";

export default function App() {
  const { showPace, toggleShowPace } = usePaceDisplay();
  const [screen, setScreen] = useState<Screen>("list");
  const { checkForUpdate } = usePwaAutoUpdate({ canReload: screen === "list" });
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadSchedules = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await fetchSchedules();
      setSchedules(data);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Unable to reach the backend API.");
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedules();
  }, [loadSchedules]);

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
      setScreen("preview");
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load workout details.");
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleStartWorkout = (): void => {
    // Unlock Web Audio synchronously inside the user tap gesture (required for iOS Safari)
    soundEngine.unlock();
    setScreen("active");
  };

  if (screen === "active" && selectedSchedule) {
    return (
      <ActiveTimer
        schedule={selectedSchedule}
        showPace={showPace}
        onTogglePace={toggleShowPace}
        onExit={() => setScreen("preview")}
      />
    );
  }

  if (screen === "preview" && selectedSchedule) {
    return (
      <WorkoutPreview
        schedule={selectedSchedule}
        showPace={showPace}
        onTogglePace={toggleShowPace}
        onBack={() => setScreen("list")}
        onStart={handleStartWorkout}
      />
    );
  }

  return (
    <>
      <WorkoutList
        schedules={schedules}
        isLoading={isLoadingList || isLoadingDetail}
        error={listError ?? detailError}
        onSelect={(id) => void handleSelectSchedule(id)}
        onRefresh={handleRefresh}
      />
    </>
  );
}
