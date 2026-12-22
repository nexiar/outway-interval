import { useCallback, useEffect, useState } from "react";

import { soundEngine } from "../audio/soundEngine";
import { speechEngine } from "../audio/speechEngine";

/**
 * 3-state workout audio preference persisted in localStorage:
 * - "beeps": synthesized Web Audio chimes only (default, classic behavior)
 * - "voice": chimes + spoken Web Speech API coaching cues
 * - "muted": completely silent
 */
export type AudioMode = "beeps" | "voice" | "muted";

export const AUDIO_MODE_STORAGE_KEY = "outway.audioMode.v1";

const MODE_ORDER: readonly AudioMode[] = ["beeps", "voice", "muted"];

function readStoredAudioMode(): AudioMode {
  try {
    const stored = window.localStorage.getItem(AUDIO_MODE_STORAGE_KEY);
    if (stored === "beeps" || stored === "voice" || stored === "muted") {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return "beeps";
}

function writeStoredAudioMode(mode: AudioMode): void {
  try {
    window.localStorage.setItem(AUDIO_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function nextAudioMode(current: AudioMode): AudioMode {
  const idx = MODE_ORDER.indexOf(current);
  return MODE_ORDER[(idx + 1) % MODE_ORDER.length];
}

export function useAudioMode() {
  const [audioMode, setAudioModeState] = useState<AudioMode>(readStoredAudioMode);

  useEffect(() => {
    soundEngine.setMuted(audioMode === "muted");
    if (audioMode !== "voice") {
      speechEngine.cancel();
    }
  }, [audioMode]);

  const setAudioMode = useCallback((next: AudioMode) => {
    setAudioModeState(next);
    writeStoredAudioMode(next);
    soundEngine.setMuted(next === "muted");

    if (next === "voice") {
      soundEngine.unlock();
      speechEngine.unlock();
    } else {
      speechEngine.cancel();
    }
  }, []);

  const cycleAudioMode = useCallback(() => {
    setAudioMode(nextAudioMode(audioMode));
  }, [audioMode, setAudioMode]);

  return {
    audioMode,
    setAudioMode,
    cycleAudioMode,
  };
}
