import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SoundEngine } from "./soundEngine";

interface MockOscillator {
  type: OscillatorType;
  frequency: { setValueAtTime: ReturnType<typeof vi.fn> };
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

interface MockGain {
  gain: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    linearRampToValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  connect: ReturnType<typeof vi.fn>;
}

function createMockAudioContext(state: AudioContextState = "suspended") {
  const oscillators: MockOscillator[] = [];
  const gains: MockGain[] = [];

  const ctx = {
    state,
    currentTime: 10,
    destination: {},
    resume: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
    createOscillator: vi.fn(() => {
      const osc: MockOscillator = {
        type: "sine",
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc;
    }),
    createGain: vi.fn(() => {
      const gain: MockGain = {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      };
      gains.push(gain);
      return gain;
    }),
  };

  return { ctx, oscillators, gains };
}

describe("SoundEngine", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("unlocks and resumes a suspended AudioContext", () => {
    const { ctx } = createMockAudioContext("suspended");
    const AudioContextCtor = vi.fn(() => ctx);
    vi.stubGlobal("AudioContext", AudioContextCtor);

    const engine = new SoundEngine();
    engine.unlock();
    engine.unlock(); // Reuses existing context

    expect(AudioContextCtor).toHaveBeenCalledTimes(1);
    expect(ctx.resume).toHaveBeenCalled();

    engine.dispose();
    expect(ctx.close).toHaveBeenCalledTimes(1);
  });

  it("synthesizes oscillators for each audio cue type and respects mute", () => {
    const { ctx, oscillators } = createMockAudioContext("running");
    vi.stubGlobal(
      "AudioContext",
      vi.fn(() => ctx),
    );

    const engine = new SoundEngine();

    engine.playCue({ type: "countdown_beep", secondsLeft: 3 });
    expect(oscillators).toHaveLength(1);

    engine.playCue({ type: "start_workout" });
    expect(oscillators).toHaveLength(3); // +2 tones

    engine.playCue({ type: "segment_change", toPhase: "work" });
    engine.playCue({ type: "segment_change", toPhase: "recovery" });
    engine.playCue({ type: "segment_change", toPhase: "cooldown" });
    engine.playCue({ type: "segment_change", toPhase: "warmup" });
    expect(oscillators).toHaveLength(11); // +2 * 4 tones

    engine.playCue({ type: "workout_complete" });
    expect(oscillators).toHaveLength(15); // +4 fanfare tones

    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    engine.playCue({ type: "countdown_beep", secondsLeft: 1 });
    expect(oscillators).toHaveLength(15); // Muted: no new tones scheduled
  });

  it("degrades safely when Web Audio API is unavailable", () => {
    vi.stubGlobal("AudioContext", undefined);
    const engine = new SoundEngine();

    expect(() => {
      engine.unlock();
      engine.playCue({ type: "start_workout" });
      engine.dispose();
    }).not.toThrow();
  });
});
