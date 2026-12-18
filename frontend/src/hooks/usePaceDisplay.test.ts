import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePaceDisplay } from "./usePaceDisplay";

describe("usePaceDisplay", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("defaults to false and persists toggles to localStorage", () => {
    const { result } = renderHook(() => usePaceDisplay());
    expect(result.current.showPace).toBe(false);

    act(() => {
      result.current.toggleShowPace();
    });
    expect(result.current.showPace).toBe(true);
    expect(window.localStorage.getItem("outway:showPace")).toBe("true");

    act(() => {
      result.current.toggleShowPace();
    });
    expect(result.current.showPace).toBe(false);
    expect(window.localStorage.getItem("outway:showPace")).toBe("false");
  });

  it("hydrates initial preference from localStorage", () => {
    window.localStorage.setItem("outway:showPace", "true");
    const { result } = renderHook(() => usePaceDisplay());
    expect(result.current.showPace).toBe(true);
  });

  it("handles localStorage access errors gracefully", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    const { result } = renderHook(() => usePaceDisplay());
    expect(result.current.showPace).toBe(false);

    expect(() => {
      act(() => {
        result.current.toggleShowPace();
      });
    }).not.toThrow();
    expect(result.current.showPace).toBe(true);
  });
});
