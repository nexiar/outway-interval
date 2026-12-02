import { useEffect, useRef, useState } from "react";

export interface WakeLockState {
  isSupported: boolean;
  isActive: boolean;
}

/**
 * Keeps the mobile screen awake while `enabled` is true using the Screen Wake Lock API.
 * Automatically re-acquires the lock if the user switches tabs and returns.
 * Degrades silently in browsers or insecure HTTP contexts where Wake Lock is unavailable.
 */
export function useWakeLock(enabled: boolean): WakeLockState {
  const isSupported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  const [isActive, setIsActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!isSupported) {
      setIsActive(false);
      return;
    }

    let cancelled = false;

    const releaseLock = async (): Promise<void> => {
      const sentinel = sentinelRef.current;
      sentinelRef.current = null;
      if (sentinel && !sentinel.released) {
        try {
          await sentinel.release();
        } catch {
          // Ignore release errors when browser already released the lock
        }
      }
      if (!cancelled) {
        setIsActive(false);
      }
    };

    const requestLock = async (): Promise<void> => {
      if (cancelled || !enabled || document.visibilityState !== "visible") {
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (cancelled) {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
        setIsActive(true);
        sentinel.addEventListener("release", () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
          if (!cancelled) {
            setIsActive(false);
          }
        });
      } catch {
        // Expected on plain HTTP LAN URLs or low-battery power-saver mode
        if (!cancelled) {
          setIsActive(false);
        }
      }
    };

    if (enabled) {
      void requestLock();
    } else {
      void releaseLock();
    }

    const handleVisibilityChange = (): void => {
      if (enabled && document.visibilityState === "visible") {
        void requestLock();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void releaseLock();
    };
  }, [enabled, isSupported]);

  return { isSupported, isActive };
}
