import type { Phase } from "../types/schedule";
import type { AudioCue } from "../engine/timer";

interface ToneStep {
  frequencyHz: number;
  startOffsetSec: number;
  durationSec: number;
  gain: number;
  waveform?: OscillatorType;
}

/**
 * Synthesizes clean, zero-asset workout cues via the Web Audio API.
 * Must call `unlock()` inside a direct user tap handler (e.g., Start Workout)
 * so iOS Safari and Android Chrome allow audio playback.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  playCue(cue: AudioCue): void {
    if (this.muted) return;

    switch (cue.type) {
      case "countdown_beep":
        this.playCountdownBeep();
        break;
      case "start_workout":
        this.playStartChime();
        break;
      case "segment_change":
        this.playTransitionChime(cue.toPhase);
        break;
      case "workout_complete":
        this.playCompleteFanfare();
        break;
    }
  }

  playCountdownBeep(): void {
    this.scheduleTones([
      { frequencyHz: 880, startOffsetSec: 0, durationSec: 0.11, gain: 0.25, waveform: "sine" },
    ]);
  }

  playStartChime(): void {
    this.scheduleTones([
      { frequencyHz: 659.25, startOffsetSec: 0, durationSec: 0.12, gain: 0.28, waveform: "triangle" },
      { frequencyHz: 1046.5, startOffsetSec: 0.12, durationSec: 0.28, gain: 0.32, waveform: "triangle" },
    ]);
  }

  playTransitionChime(toPhase: Phase): void {
    if (toPhase === "work") {
      // Energetic ascending chime: push intensity up
      this.scheduleTones([
        { frequencyHz: 880, startOffsetSec: 0, durationSec: 0.12, gain: 0.3, waveform: "triangle" },
        { frequencyHz: 1174.66, startOffsetSec: 0.13, durationSec: 0.28, gain: 0.34, waveform: "triangle" },
      ]);
      return;
    }

    if (toPhase === "recovery" || toPhase === "cooldown") {
      // Calmer descending chime: ease off intensity
      this.scheduleTones([
        { frequencyHz: 783.99, startOffsetSec: 0, durationSec: 0.14, gain: 0.26, waveform: "sine" },
        { frequencyHz: 587.33, startOffsetSec: 0.15, durationSec: 0.28, gain: 0.26, waveform: "sine" },
      ]);
      return;
    }

    // Warmup transition
    this.scheduleTones([
      { frequencyHz: 659.25, startOffsetSec: 0, durationSec: 0.12, gain: 0.25, waveform: "sine" },
      { frequencyHz: 880, startOffsetSec: 0.13, durationSec: 0.22, gain: 0.26, waveform: "sine" },
    ]);
  }

  playCompleteFanfare(): void {
    // Ascending C major triad -> octave
    this.scheduleTones([
      { frequencyHz: 523.25, startOffsetSec: 0, durationSec: 0.13, gain: 0.28, waveform: "triangle" },
      { frequencyHz: 659.25, startOffsetSec: 0.13, durationSec: 0.13, gain: 0.28, waveform: "triangle" },
      { frequencyHz: 783.99, startOffsetSec: 0.26, durationSec: 0.13, gain: 0.28, waveform: "triangle" },
      { frequencyHz: 1046.5, startOffsetSec: 0.39, durationSec: 0.4, gain: 0.32, waveform: "triangle" },
    ]);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private scheduleTones(tones: ToneStep[]): void {
    if (this.muted) return;
    if (!this.ctx) {
      this.unlock();
    }
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const baseTime = ctx.currentTime;
    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = baseTime + tone.startOffsetSec;
      const end = start + tone.durationSec;

      osc.type = tone.waveform ?? "sine";
      osc.frequency.setValueAtTime(tone.frequencyHz, start);

      // Gentle 10ms attack and exponential release to avoid audible clicks
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(tone.gain, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  }
}

export const soundEngine = new SoundEngine();

