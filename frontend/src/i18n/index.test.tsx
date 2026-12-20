import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { I18nProvider, resolveText, useI18n } from "./index";

function wrapper({ children }: { children: ReactNode }) {
  return <I18nProvider>{children}</I18nProvider>;
}

describe("i18n module", () => {
  const originalLanguage = Object.getOwnPropertyDescriptor(navigator, "language");

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    if (originalLanguage) {
      Object.defineProperty(navigator, "language", originalLanguage);
    }
    document.documentElement.lang = "en";
  });

  it("resolves both plain strings and localized text objects", () => {
    expect(resolveText("Plain", "en")).toBe("Plain");
    expect(resolveText("Plain", "sv")).toBe("Plain");
    expect(resolveText({ en: "Warmup", sv: "Uppvärmning" }, "en")).toBe("Warmup");
    expect(resolveText({ en: "Warmup", sv: "Uppvärmning" }, "sv")).toBe("Uppvärmning");
    expect(resolveText(null, "sv")).toBe("");
    expect(resolveText(undefined, "en")).toBe("");
  });

  it("auto-detects Swedish from navigator.language when nothing is stored", () => {
    Object.defineProperty(navigator, "language", {
      configurable: true,
      value: "sv-SE",
    });

    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.lang).toBe("sv");
    expect(result.current.t.preview.startWorkout).toBe("Starta pass");
    expect(document.documentElement.lang).toBe("sv");
  });

  it("persists language choice in localStorage and updates document lang", () => {
    Object.defineProperty(navigator, "language", {
      configurable: true,
      value: "en-US",
    });

    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.lang).toBe("en");

    act(() => {
      result.current.setLang("sv");
    });

    expect(result.current.lang).toBe("sv");
    expect(window.localStorage.getItem("outway.language")).toBe("sv");
    expect(document.documentElement.lang).toBe("sv");
    expect(result.current.text({ en: "Speed Block 1", sv: "Fartblock 1" })).toBe("Fartblock 1");
  });

  it("respects stored localStorage preference over navigator.language", () => {
    window.localStorage.setItem("outway.language", "en");
    Object.defineProperty(navigator, "language", {
      configurable: true,
      value: "sv-SE",
    });

    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.lang).toBe("en");
  });
});
