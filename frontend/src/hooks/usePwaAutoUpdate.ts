import { useCallback, useEffect, useRef } from "react";

interface UsePwaAutoUpdateOptions {
  /** Whether it is currently safe to reload the page (e.g., on the home list, not mid-workout). */
  canReload: boolean;
  /** Override reload implementation for testing. Defaults to window.location.reload(). */
  onReload?: () => void;
}

interface UsePwaAutoUpdateResult {
  /** Ask the browser to check the server for a newer Service Worker bundle. */
  checkForUpdate: () => Promise<void>;
}

function defaultReload(): void {
  window.location.reload();
}

/**
 * Keeps an installed PWA (especially iOS Home Screen standalone apps) up to date:
 *  - Checks for a newer Service Worker on startup, when returning to foreground
 *    (visibilitychange), when reconnecting online, and on manual refresh.
 *  - Automatically reloads once a new Service Worker takes control (`controllerchange`),
 *    skipping the very first install and deferring reloads while `canReload` is false
 *    so an active workout is never interrupted.
 */
export function usePwaAutoUpdate({
  canReload,
  onReload = defaultReload,
}: UsePwaAutoUpdateOptions): UsePwaAutoUpdateResult {
  const canReloadRef = useRef(canReload);
  const onReloadRef = useRef(onReload);
  const pendingReloadRef = useRef(false);
  const hasReloadedRef = useRef(false);

  canReloadRef.current = canReload;
  onReloadRef.current = onReload;

  const triggerReloadOnce = useCallback(() => {
    if (hasReloadedRef.current) {
      return;
    }
    hasReloadedRef.current = true;
    pendingReloadRef.current = false;
    onReloadRef.current();
  }, []);

  const checkForUpdate = useCallback(async () => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const sw = navigator.serviceWorker;
    if (!sw || typeof sw.getRegistration !== "function") {
      return;
    }
    try {
      const registration = await sw.getRegistration();
      await registration?.update();
    } catch {
      // Ignore update failures (e.g., offline at the gym).
    }
  }, []);

  // If an update took control while the user was busy, reload as soon as it becomes safe.
  useEffect(() => {
    if (canReload && pendingReloadRef.current) {
      triggerReloadOnce();
    }
  }, [canReload, triggerReloadOnce]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const sw = navigator.serviceWorker;
    if (!sw) {
      return;
    }

    // Track whether a Service Worker already controlled this page at startup so
    // the initial install's clientsClaim() does not cause an unnecessary reload.
    let hadController = Boolean(sw.controller);

    const handleControllerChange = () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      if (canReloadRef.current) {
        triggerReloadOnce();
      } else {
        pendingReloadRef.current = true;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdate();
      }
    };

    const handleOnline = () => {
      void checkForUpdate();
    };

    sw.addEventListener("controllerchange", handleControllerChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);

    // Check promptly on cold launch as well.
    void checkForUpdate();

    return () => {
      sw.removeEventListener("controllerchange", handleControllerChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
    };
  }, [checkForUpdate, triggerReloadOnce]);

  return { checkForUpdate };
}
