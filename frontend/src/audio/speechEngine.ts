import { speedKmhToPace } from "../engine/pace";
import { parseTargetSpeed } from "../engine/speed";
import type { TimerSnapshot } from "../engine/timer";
import type { Language, LocalizedText } from "../i18n/en";

function getSynth(): SpeechSynthesis | null {
  if (typeof window === "undefined") return null;
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    return null;
  }
  return window.speechSynthesis;
}

/**
 * Strip trailing ".0" / ",0" so TTS reads "14" instead of "14 point zero" / "14 komma noll",
 * while keeping real decimals like "9,2" / "11.5".
 */
function cleanSpokenNumber(token: string, lang: Language): string {
  const normalized = token.replace(",", ".");
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed)) {
    return token;
  }
  if (Number.isInteger(parsed)) {
    return String(parsed);
  }
  const fixed = parsed.toFixed(1).replace(/\.0$/, "");
  return lang === "sv" ? fixed.replace(".", ",") : fixed;
}

const KMH_PREFIX_RE = /^(.*?)\bkm\/h\b/i;
const NUMBER_RE = /\d+(?:[.,]\d+)?/g;
const RANGE_SEP_RE = /\d+(?:[.,]\d+)?\s*[-–—]\s*\d+(?:[.,]\d+)?/;

function formatSingleSpokenPace(paceMss: string, lang: Language): string {
  const [minStr, secStr] = paceMss.split(":");
  const mins = Number.parseInt(minStr, 10);
  const secs = Number.parseInt(secStr, 10);
  const minWord =
    lang === "sv"
      ? mins === 1
        ? "minut"
        : "minuter"
      : mins === 1
        ? "minute"
        : "minutes";

  if (!secs) {
    return `${mins} ${minWord}`;
  }
  const secWord =
    lang === "sv"
      ? secs === 1
        ? "sekund"
        : "sekunder"
      : secs === 1
        ? "second"
        : "seconds";
  return `${mins} ${minWord} ${secs} ${secWord}`;
}

/**
 * Convert km/h speed(s) in a target_speed string into a natural spoken min/km phrase
 * (avoiding colon notation like "4:17" which TTS engines often misread as clock time).
 */
export function formatSpokenPace(rawSpeed: string, lang: Language): string | null {
  const prefixMatch = KMH_PREFIX_RE.exec(rawSpeed);
  if (!prefixMatch) return null;

  const speedClause = prefixMatch[1];
  const rawNumbers = speedClause.match(NUMBER_RE);
  if (!rawNumbers || rawNumbers.length === 0) return null;

  const parts: string[] = [];
  for (const token of rawNumbers) {
    const kmh = Number.parseFloat(token.replace(",", "."));
    const pace = speedKmhToPace(kmh);
    if (pace) {
      parts.push(formatSingleSpokenPace(pace, lang));
    }
  }
  if (parts.length === 0) return null;

  const joiner = RANGE_SEP_RE.test(speedClause)
    ? lang === "sv"
      ? " till "
      : " to "
    : lang === "sv"
      ? " eller "
      : " or ";

  return `${parts.join(joiner)} per kilometer`;
}

/**
 * Format a segment's target_speed into a concise, natural spoken phrase.
 * Includes min/km pace when `showPace` is enabled.
 * Only mentions incline when it is a climb (>= 2%) to avoid repeating "1% incline" every block.
 */
export function formatSpokenTargetSpeed(
  rawSpeed: string,
  lang: Language,
  showPace = false,
): string {
  const parsed = parseTargetSpeed(rawSpeed);

  const speedText = parsed.speedValue
    .replace(/\s*\/\s*/g, lang === "sv" ? " eller " : " or ")
    .replace(/\d+(?:[.,]\d+)?/g, (num) => cleanSpokenNumber(num, lang));

  const unit = parsed.speedUnit ? ` ${parsed.speedUnit}` : "";
  const parts: string[] = [`${speedText}${unit}`.trim()];

  if (showPace) {
    const spokenPace = formatSpokenPace(rawSpeed, lang);
    if (spokenPace) {
      parts.push(spokenPace);
    }
  }

  if (parsed.inclineValue !== null && parsed.inclineNumeric !== null && parsed.inclineNumeric >= 2) {
    const inclineSpoken = cleanSpokenNumber(parsed.inclineValue, lang);
    const inclinePhrase =
      lang === "sv" ? `${inclineSpoken} procent lutning` : `${inclineSpoken} percent incline`;
    parts.push(inclinePhrase);
  }

  return parts.join(", ");
}

/**
 * Detect whether transitioning from `prev` to `next` should trigger a spoken coaching cue.
 * Fires on:
 *  - 10-second pre-transition warning (upcoming speed or final 10s)
 *  - Workout start (first segment + speed)
 *  - Segment change (new segment + speed)
 *  - Workout completion
 */
export function detectSpeechAnnouncement(
  prev: TimerSnapshot | null,
  next: TimerSnapshot,
  lang: Language,
  resolveText: (val: LocalizedText | null | undefined) => string,
  showPace = false,
): string | null {
  if (!prev) {
    return null;
  }

  if (prev.status !== "completed" && next.status === "completed") {
    return lang === "sv" ? "Passet klart! Grymt jobbat!" : "Workout complete! Great job!";
  }

  if (prev.status === "ready_countdown" && next.status === "running") {
    const name = resolveText(next.currentSegment.name);
    const speed = formatSpokenTargetSpeed(
      resolveText(next.currentSegment.target_speed),
      lang,
      showPace,
    );
    return speed ? `${name}. ${speed}` : name;
  }

  if (prev.status === "running" && next.status === "running") {
    if (next.currentSegmentIndex !== prev.currentSegmentIndex) {
      const name = resolveText(next.currentSegment.name);
      const speed = formatSpokenTargetSpeed(
        resolveText(next.currentSegment.target_speed),
        lang,
        showPace,
      );
      return speed ? `${name}. ${speed}` : name;
    }

    // 10-second heads-up right as the UpNextSpotlight rises
    if (!prev.isPreTransitionWarning && next.isPreTransitionWarning) {
      if (next.nextSegment) {
        const nextSpeed = formatSpokenTargetSpeed(
          resolveText(next.nextSegment.target_speed),
          lang,
          showPace,
        );
        if (!nextSpeed) return null;
        return lang === "sv" ? `Om 10 sekunder: ${nextSpeed}` : `In 10 seconds: ${nextSpeed}`;
      }
      return lang === "sv" ? "10 sekunder kvar" : "10 seconds left";
    }
  }

  return null;
}

/**
 * Lightweight Web Speech API wrapper for optional voice coaching cues.
 * Degrades cleanly when `window.speechSynthesis` is unsupported or unavailable.
 */
export class SpeechEngine {
  private unlocked = false;

  isSupported(): boolean {
    return getSynth() !== null;
  }

  /**
   * Unlock iOS Safari speechSynthesis synchronously inside a user tap handler
   * (e.g. Start workout or enabling Voice mode).
   */
  unlock(): void {
    const synth = getSynth();
    if (!synth || this.unlocked) return;
    this.unlocked = true;
    try {
      const primer = new SpeechSynthesisUtterance("");
      primer.volume = 0;
      synth.speak(primer);
    } catch {
      // Ignore browser restrictions
    }
  }

  cancel(): void {
    const synth = getSynth();
    if (!synth) return;
    try {
      synth.cancel();
    } catch {
      // Ignore errors
    }
  }

  speak(phrase: string, lang: Language): void {
    const synth = getSynth();
    if (!synth || !phrase.trim()) return;

    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(phrase);
      const targetLocale = lang === "sv" ? "sv-SE" : "en-US";
      utterance.lang = targetLocale;
      utterance.rate = 1.02;

      const voice = this.pickVoice(synth, lang);
      if (voice) {
        utterance.voice = voice;
      }

      synth.speak(utterance);
    } catch {
      // Ignore synthesis errors so workout timer is never disrupted
    }
  }

  private pickVoice(synth: SpeechSynthesis, lang: Language): SpeechSynthesisVoice | null {
    let voices: SpeechSynthesisVoice[] = [];
    try {
      voices = synth.getVoices();
    } catch {
      return null;
    }
    if (!voices || voices.length === 0) return null;

    const prefix = lang === "sv" ? "sv" : "en";
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matching.length === 0) return null;

    // Prefer enhanced/premium local voices when available (common on iOS/macOS)
    const enhanced = matching.find((v) => /enhanced|premium/i.test(v.name));
    if (enhanced) return enhanced;

    const localDefault = matching.find((v) => v.localService && v.default);
    if (localDefault) return localDefault;

    const local = matching.find((v) => v.localService);
    return local ?? matching[0];
  }
}

export const speechEngine = new SpeechEngine();
