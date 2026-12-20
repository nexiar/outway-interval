import { useCallback, useEffect, useState } from "react";

import { fetchSchedule, fetchSchedules } from "./api/schedules";
import { soundEngine } from "./audio/soundEngine";
import { ActiveTimer } from "./components/ActiveTimer";
import { WorkoutList } from "./components/WorkoutList";
import { WorkoutPreview } from "./components/WorkoutPreview";
import { usePaceDisplay } from "./hooks/usePaceDisplay";
import { usePwaAutoUpdate } from "./hooks/usePwaAutoUpdate";
import { I18nProvider, useI18n } from "./i18n";
import type { ScheduleDetail, ScheduleSummary } from "./types/schedule";

type Screen = "list" | "preview" | "active";

function AppContent() {
  const { t } = useI18n();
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
      setListError(err instanceof Error ? err.message : t.list.errorFallback);
    } finally {
      setIsLoadingList(false);
    }
  }, [t.list.errorFallback]);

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
      setDetailError(err instanceof Error ? err.message : t.list.detailErrorFallback);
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
    <WorkoutList
      schedules={schedules}
      isLoading={isLoadingList || isLoadingDetail}
      error={listError ?? detailError}
      onSelect={(id) => void handleSelectSchedule(id)}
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
