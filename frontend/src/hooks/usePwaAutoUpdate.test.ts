import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usePwaAutoUpdate } from "./usePwaAutoUpdate";

interface MockServiceWorkerContainer extends EventTarget {
  controller: object | null;
  getRegistration: ReturnType<typeof vi.fn>;
}

function installMockServiceWorker(controller: object | null, updateFn = vi.fn().mockResolvedValue(undefined)) {
  const container = new EventTarget() as MockServiceWorkerContainer;
  container.controller = controller;
  container.getRegistration = vi.fn().mockResolvedValue({ update: updateFn });

  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: container,
  });

  return { container, updateFn };
}

describe("usePwaAutoUpdate", () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalDescriptor) {
      Object.defineProperty(navigator, "serviceWorker", originalDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "serviceWorker");
    }
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
  });

  it("no-ops safely when serviceWorker is not supported", async () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    const onReload = vi.fn();

    const { result } = renderHook(() => usePwaAutoUpdate({ canReload: true, onReload }));

    await expect(result.current.checkForUpdate()).resolves.toBeUndefined();
    expect(onReload).not.toHaveBeenCalled();
  });

  it("checks for updates on mount, visibilitychange (visible), online, and manual call", async () => {
    const { updateFn } = installMockServiceWorker({});

    const { result } = renderHook(() =>
      usePwaAutoUpdate({ canReload: true, onReload: vi.fn() }),
    );

    // Mount triggers initial check
    await act(async () => {
      await Promise.resolve();
    });
    expect(updateFn).toHaveBeenCalledTimes(1);

    // Hidden does NOT trigger check
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(updateFn).toHaveBeenCalledTimes(1);

    // Returning to foreground triggers check
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(updateFn).toHaveBeenCalledTimes(2);

    // Online event triggers check
    await act(async () => {
      window.dispatchEvent(new Event("online"));
      await Promise.resolve();
    });
    expect(updateFn).toHaveBeenCalledTimes(3);

    // Manual Refresh trigger
    await act(async () => {
      await result.current.checkForUpdate();
    });
    expect(updateFn).toHaveBeenCalledTimes(4);
  });

  it("ignores update errors gracefully when offline", async () => {
    const updateFn = vi.fn().mockRejectedValue(new Error("NetworkError"));
    installMockServiceWorker({}, updateFn);

    const { result } = renderHook(() =>
      usePwaAutoUpdate({ canReload: true, onReload: vi.fn() }),
    );

    await expect(result.current.checkForUpdate()).resolves.toBeUndefined();
  });

  it("does not reload on first-ever SW install, but reloads on subsequent update", () => {
    const { container } = installMockServiceWorker(null);
    const onReload = vi.fn();

    renderHook(() => usePwaAutoUpdate({ canReload: true, onReload }));

    // First controllerchange (initial install + clientsClaim) -> should NOT reload
    act(() => {
      container.controller = {};
      container.dispatchEvent(new Event("controllerchange"));
    });
    expect(onReload).not.toHaveBeenCalled();

    // Second controllerchange (real update) -> SHOULD reload once
    act(() => {
      container.dispatchEvent(new Event("controllerchange"));
      container.dispatchEvent(new Event("controllerchange"));
    });
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("defers reload while mid-workout and reloads once back on a safe screen", () => {
    const { container } = installMockServiceWorker({});
    const onReload = vi.fn();

    const { rerender } = renderHook(
      ({ canReload }) => usePwaAutoUpdate({ canReload, onReload }),
      { initialProps: { canReload: false } },
    );

    // Update activates mid-workout -> must NOT interrupt
    act(() => {
      container.dispatchEvent(new Event("controllerchange"));
    });
    expect(onReload).not.toHaveBeenCalled();

    // User exits workout back to home list -> reloads immediately
    rerender({ canReload: true });
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
