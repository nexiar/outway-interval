/**
 * Convert a running speed in km/h to a M:SS pace string (without "/km" suffix).
 * Example: 12.5 -> "4:48", 6.0 -> "10:00".
 */
export function speedKmhToPace(kmh: number): string | null {
  if (!Number.isFinite(kmh) || kmh <= 0) {
    return null;
  }
  const totalSeconds = Math.round(3600 / kmh);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

const KMH_PREFIX_RE = /^(.*?)\bkm\/h\b/i;
const NUMBER_RE = /\d+(?:[.,]\d+)?/g;
const RANGE_SEP_RE = /\d+(?:[.,]\d+)?\s*[-–—]\s*\d+(?:[.,]\d+)?/;

export interface ParsedTargetSpeed {
  /** Primary speed portion, e.g. "12,5 km/h" or "6,0 eller 9,5 km/h". */
  speed: string;
  /** Trailing detail after "·", e.g. "1% lutning" or "3% incline", if present. */
  detail: string | null;
}

/**
 * Split a free-text target_speed string like "12,5 km/h · 1% lutning" into its
 * primary speed label and optional secondary detail (such as treadmill incline).
 */
export function splitTargetSpeed(targetSpeed: string): ParsedTargetSpeed {
  const trimmed = targetSpeed.trim();
  const separatorIndex = trimmed.indexOf("·");
  if (separatorIndex === -1) {
    return { speed: trimmed, detail: null };
  }

  const speed = trimmed.slice(0, separatorIndex).trim();
  const detail = trimmed.slice(separatorIndex + 1).trim();
  if (!speed) {
    return { speed: trimmed, detail: null };
  }
  return { speed, detail: detail || null };
}

/**
 * Parse km/h speed value(s) from a free-text target_speed string and return
 * the equivalent min/km pace string, ignoring trailing details like incline (%).
 *
 * Examples:
 *  - "12,5 km/h"                     -> "4:48 min/km"
 *  - "11,8 km/h · 3% lutning"        -> "5:05 min/km"
 *  - "6,0 eller 9,5 km/h"            -> "10:00 / 6:19 min/km"
 *  - "10,0–11,0 km/h"                -> "6:00–5:27 min/km"
 *  - "Easy effort"                   -> null
 */
export function formatPaceFromTargetSpeed(targetSpeed: string): string | null {
  const prefixMatch = KMH_PREFIX_RE.exec(targetSpeed);
  if (!prefixMatch) {
    return null;
  }

  const speedClause = prefixMatch[1];
  const rawNumbers = speedClause.match(NUMBER_RE);
  if (!rawNumbers || rawNumbers.length === 0) {
    return null;
  }

  const paces: string[] = [];
  for (const raw of rawNumbers) {
    const kmh = Number.parseFloat(raw.replace(",", "."));
    const pace = speedKmhToPace(kmh);
    if (pace) {
      paces.push(pace);
    }
  }

  if (paces.length === 0) {
    return null;
  }
  if (paces.length === 1) {
    return `${paces[0]} min/km`;
  }

  const separator = RANGE_SEP_RE.test(speedClause) ? "–" : " / ";
  return `${paces.join(separator)} min/km`;
}
