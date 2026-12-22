import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { soundEngine } from "../audio/soundEngine";
import { speechEngine } from "../audio/speechEngine";
import { AUDIO_MODE_STORAGE_KEY, useAudioMode } from "./useAudioMode";

describe("useAudioMode", () => {
  beforeEach(() => {
    window.localStorage.clear();
    soundEngine.setMuted(false);
    vi.spyOn(soundEngine, "unlock").mockImplementation(() => {});
    vi.spyOn(speechEngine, "unlock").mockImplementation(() => {});
    vi.spyOn(speechEngine, "speak").mockImplementation(() => {});
    vi.spyOn(speechEngine, "cancel").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defaults to beeps, cycles beeps -> voice -> muted -> beeps, and persists to localStorage", () => {
    const { result } = renderHook(() => useAudioMode());

    expect(result.current.audioMode).toBe("beeps");
    expect(soundEngine.isMuted()).toBe(false);

    // beeps -> voice (silently unlocks speech without speaking a confirmation phrase)
    act(() => {
      result.current.cycleAudioMode();
    });
    expect(result.current.audioMode).toBe("voice");
    expect(window.localStorage.getItem(AUDIO_MODE_STORAGE_KEY)).toBe("voice");
    expect(soundEngine.isMuted()).toBe(false);
    expect(speechEngine.unlock).toHaveBeenCalled();
    expect(speechEngine.speak).not.toHaveBeenCalled();

    // voice -> muted
    act(() => {
      result.current.cycleAudioMode();
    });
    expect(result.current.audioMode).toBe("muted");
    expect(window.localStorage.getItem(AUDIO_MODE_STORAGE_KEY)).toBe("muted");
    expect(soundEngine.isMuted()).toBe(true);
    expect(speechEngine.cancel).toHaveBeenCalled();

    // muted -> beeps
    act(() => {
      result.current.cycleAudioMode();
    });
    expect(result.current.audioMode).toBe("beeps");
    expect(window.localStorage.getItem(AUDIO_MODE_STORAGE_KEY)).toBe("beeps");
    expect(soundEngine.isMuted()).toBe(false);
  });

  it("restores saved audio mode from localStorage on mount", () => {
    window.localStorage.setItem(AUDIO_MODE_STORAGE_KEY, "muted");
    const { result } = renderHook(() => useAudioMode());

    expect(result.current.audioMode).toBe("muted");
    expect(soundEngine.isMuted()).toBe(true);
  });
});
