import { useCallback, useState } from "react";

const STORAGE_KEY = "outway:showPace";

function readStoredPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * Persisted toggle for showing equivalent min/km pace alongside km/h targets.
 * Off by default to keep the treadmill screen clean and uncluttered.
 */
export function usePaceDisplay(): { showPace: boolean; toggleShowPace: () => void } {
  const [showPace, setShowPace] = useState<boolean>(readStoredPreference);

  const toggleShowPace = useCallback(() => {
    setShowPace((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage quota or private-mode errors
      }
      return next;
    });
  }, []);

  return { showPace, toggleShowPace };
}
