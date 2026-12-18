import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useWakeLock } from "./useWakeLock";

describe("useWakeLock", () => {
  const originalWakeLockDescriptor = Object.getOwnPropertyDescriptor(navigator, "wakeLock");
  const originalVisibilityDescriptor = Object.getOwnPropertyDescriptor(
    document,
    "visibilityState",
  );

  afterEach(() => {
    if (originalWakeLockDescriptor) {
      Object.defineProperty(navigator, "wakeLock", originalWakeLockDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "wakeLock");
    }

    if (originalVisibilityDescriptor) {
      Object.defineProperty(document, "visibilityState", originalVisibilityDescriptor);
    }
    vi.restoreAllMocks();
  });

  it("reports unsupported when navigator.wakeLock is missing", () => {
    Reflect.deleteProperty(navigator, "wakeLock");

    const { result } = renderHook(() => useWakeLock(true));
    expect(result.current).toEqual({ isSupported: false, isActive: false });
  });

  it("acquires and releases wake lock based on enabled flag and visibility", async () => {
    const releaseMock = vi.fn().mockResolvedValue(undefined);
    const sentinel = {
      released: false,
      release: releaseMock,
      addEventListener: vi.fn(),
    };
    const requestMock = vi.fn().mockResolvedValue(sentinel);

    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request: requestMock },
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    const { result, rerender } = renderHook(({ enabled }) => useWakeLock(enabled), {
      initialProps: { enabled: true },
    });

    expect(result.current.isSupported).toBe(true);
    await waitFor(() => {
      expect(result.current.isActive).toBe(true);
    });
    expect(requestMock).toHaveBeenCalledWith("screen");

    // Re-acquires on visibilitychange when enabled
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => {
      expect(requestMock).toHaveBeenCalledTimes(2);
    });

    // Disabling releases the sentinel
    rerender({ enabled: false });
    await waitFor(() => {
      expect(releaseMock).toHaveBeenCalledTimes(1);
      expect(result.current.isActive).toBe(false);
    });
  });

  it("degrades cleanly if navigator.wakeLock.request rejects", async () => {
    const requestMock = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request: requestMock },
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    const { result } = renderHook(() => useWakeLock(true));
    await waitFor(() => {
      expect(requestMock).toHaveBeenCalledTimes(1);
    });
    expect(result.current).toEqual({ isSupported: true, isActive: false });
  });
});
