import type { Language } from "../i18n/en";
import type { PhaseSlice } from "../types/schedule";

export interface ParsedTargetSpeed {
  /** Primary display speed (e.g. "14,0", "6,0 / 9,5", "Stå / 5,5", or raw text fallback). */
  speedValue: string;
  /** Speed unit when detected (e.g. "km/h"), otherwise null. */
  speedUnit: string | null;
  /** Formatted incline number without "%" (e.g. "1", "4,5", "7"), or null if unspecified. */
  inclineValue: string | null;
  /** Numeric incline value (e.g. 1, 4.5, 7) for highlighting steeper climbs. */
  inclineNumeric: number | null;
  /** Highest numeric speed in km/h extracted from this segment, or null. */
  maxSpeedKmh: number | null;
  /** Original raw text. */
  raw: string;
}

const KMH_RE = /^(.*?)\s*\b(km\/h)\b/i;
const INCLINE_RE = /(\d+(?:[.,]\d+)?)\s*%/;
const ALT_WORD_RE = /\s+(?:eller|or)\s+/gi;
const NUMBER_RE = /\d+(?:[.,]\d+)?/g;

/**
 * Parse a localized target_speed string (e.g. "14,0 km/h · 1% lutning" or
 * "6.0 or 9.5 km/h · 1% incline") into separate speed and incline fields so
 * the Active Timer and Preview can render huge speed numerals alongside a
 * cleanly aligned incline readout.
 */
export function parseTargetSpeed(raw: string): ParsedTargetSpeed {
  const trimmed = raw.trim();
  const kmhMatch = KMH_RE.exec(trimmed);

  let speedValue = trimmed;
  let speedUnit: string | null = null;
  let maxSpeedKmh: number | null = null;
  let remainder = trimmed;

  if (kmhMatch) {
    const rawSpeedPart = kmhMatch[1].trim();
    speedValue = rawSpeedPart.replace(ALT_WORD_RE, " / ");
    speedUnit = kmhMatch[2];
    remainder = trimmed.slice(kmhMatch[0].length);

    const nums = rawSpeedPart.match(NUMBER_RE);
    if (nums) {
      for (const n of nums) {
        const parsed = Number.parseFloat(n.replace(",", "."));
        if (Number.isFinite(parsed) && parsed > 0) {
          maxSpeedKmh = maxSpeedKmh === null ? parsed : Math.max(maxSpeedKmh, parsed);
        }
      }
    }
  }

  const inclineMatch = INCLINE_RE.exec(remainder);
  let inclineValue: string | null = null;
  let inclineNumeric: number | null = null;

  if (inclineMatch) {
    inclineValue = inclineMatch[1];
    const parsed = Number.parseFloat(inclineValue.replace(",", "."));
    if (Number.isFinite(parsed)) {
      inclineNumeric = parsed;
    }
  }

  return {
    speedValue,
    speedUnit,
    inclineValue,
    inclineNumeric,
    maxSpeedKmh,
    raw: trimmed,
  };
}

/** Format a numeric speed (e.g. 14 -> "14,0" in sv, "14.0" in en). */
export function formatSpeedNumber(kmh: number, lang: Language): string {
  const fixed = kmh.toFixed(1);
  return lang === "sv" ? fixed.replace(".", ",") : fixed;
}

/**
 * Build a concise work-pattern summary directly from phase slices so the home
 * screen tells runners the session structure at a glance (e.g. "4×4 min",
 * "10×1 min", "4–3–2–2 min", or "5 blocks · 10 min").
 */
export function formatWorkPattern(slices: PhaseSlice[], lang: Language): string | null {
  const workSlices = slices.filter((s) => s.phase === "work");
  if (workSlices.length === 0) {
    return null;
  }

  const formatMin = (seconds: number): string => {
    const mins = seconds / 60;
    if (Number.isInteger(mins)) {
      return String(mins);
    }
    const fixed = mins.toFixed(1).replace(/\.0$/, "");
    return lang === "sv" ? fixed.replace(".", ",") : fixed;
  };

  const durations = workSlices.map((s) => s.duration_seconds);
  const allEqual = durations.every((d) => d === durations[0]);

  if (allEqual) {
    return `${workSlices.length}×${formatMin(durations[0])} min`;
  }

  if (workSlices.length <= 4 && durations.every((d) => d % 60 === 0)) {
    return `${durations.map(formatMin).join("–")} min`;
  }

  const totalWorkMin = formatMin(durations.reduce((sum, d) => sum + d, 0));
  return lang === "sv"
    ? `${workSlices.length} block · ${totalWorkMin} min arbete`
    : `${workSlices.length} blocks · ${totalWorkMin} min work`;
}
