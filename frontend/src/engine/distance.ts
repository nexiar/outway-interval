import type { Language, LocalizedText } from "../i18n/en";
import type { ScheduleDetail, SegmentDetail } from "../types/schedule";

export interface DistanceEstimate {
  /** Minimum estimated distance in km (e.g. choosing walk/stand on optional recovery segments). */
  minKm: number;
  /** Maximum estimated distance in km (e.g. choosing jog/walk on optional recovery segments). */
  maxKm: number;
  /** Midpoint estimate in km (equals minKm and maxKm when all segments have a single speed). */
  midKm: number;
  /** True when the schedule contains optional-speed segments that widen the total by >= 0.1 km. */
  isRange: boolean;
}

const KMH_PREFIX_RE = /^(.*?)\bkm\/h\b/i;
const NUMBER_RE = /\d+(?:[.,]\d+)?/g;
const STAND_WORD_RE = /(?:^|[\s/·-])(?:stand|stå)(?=$|[\s/·-])/i;

function pickSpeedText(value: LocalizedText): string {
  return typeof value === "string" ? value : value.en || value.sv;
}

/**
 * Extract the (min, max) km/h speed range from a segment's target_speed string.
 * Supports single speeds ("14.0 km/h · 1% incline"), dual choices ("6.0 or 9.5 km/h"),
 * standing choices ("Stand or 5.5 km/h"), and ranges ("10.0–11.0 km/h").
 */
export function extractSegmentSpeedRangeKmh(
  targetSpeed: LocalizedText,
): { minKmh: number; maxKmh: number } | null {
  const raw = pickSpeedText(targetSpeed).trim();
  const prefixMatch = KMH_PREFIX_RE.exec(raw);
  if (!prefixMatch) {
    return null;
  }

  const speedClause = prefixMatch[1];
  const rawNumbers = speedClause.match(NUMBER_RE);
  if (!rawNumbers || rawNumbers.length === 0) {
    return null;
  }

  const speeds: number[] = [];
  for (const token of rawNumbers) {
    const parsed = Number.parseFloat(token.replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) {
      speeds.push(parsed);
    }
  }
  if (speeds.length === 0) {
    return null;
  }

  if (STAND_WORD_RE.test(speedClause)) {
    speeds.push(0);
  }

  return {
    minKmh: Math.min(...speeds),
    maxKmh: Math.max(...speeds),
  };
}

/**
 * Estimate total treadmill distance across all segments of a schedule.
 * Returns null if no segment has a parseable km/h target speed.
 */
export function estimateScheduleDistance(
  segments: readonly SegmentDetail[],
): DistanceEstimate | null {
  let minKm = 0;
  let maxKm = 0;
  let parsedCount = 0;

  for (const seg of segments) {
    const range = extractSegmentSpeedRangeKmh(seg.target_speed);
    if (!range) continue;
    parsedCount += 1;
    const hours = seg.duration_seconds / 3600;
    minKm += range.minKmh * hours;
    maxKm += range.maxKmh * hours;
  }

  if (parsedCount === 0) {
    return null;
  }

  const midKm = (minKm + maxKm) / 2;
  const roundedMin = Math.round(minKm * 10) / 10;
  const roundedMax = Math.round(maxKm * 10) / 10;

  return {
    minKm,
    maxKm,
    midKm,
    isRange: roundedMax - roundedMin >= 0.099,
  };
}

/**
 * Estimate cumulative distance covered so far at `elapsedMs` (using midpoint speed
 * on optional-speed segments so the live readout stays smooth and compact).
 */
export function estimateElapsedDistanceKm(
  schedule: ScheduleDetail,
  elapsedMs: number,
): number | null {
  if (elapsedMs <= 0) {
    const total = estimateScheduleDistance(schedule.segments);
    return total ? 0 : null;
  }

  const elapsedSec = Math.min(schedule.total_duration_seconds, elapsedMs / 1000);
  let distanceKm = 0;
  let parsedCount = 0;

  for (const seg of schedule.segments) {
    const range = extractSegmentSpeedRangeKmh(seg.target_speed);
    if (!range) continue;
    parsedCount += 1;

    const coveredSec = Math.min(seg.duration_seconds, Math.max(0, elapsedSec - seg.start_seconds));
    if (coveredSec <= 0) continue;

    const avgKmh = (range.minKmh + range.maxKmh) / 2;
    distanceKm += avgKmh * (coveredSec / 3600);
  }

  return parsedCount > 0 ? distanceKm : null;
}

function formatOneDecimal(km: number, lang: Language): string {
  const fixed = km.toFixed(1);
  return lang === "sv" ? fixed.replace(".", ",") : fixed;
}

/**
 * Format a schedule distance estimate value without unit suffix,
 * e.g. "~8,0" (sv) / "~8.0" (en) or "4,6–5,6" (sv) / "4.6–5.6" (en).
 */
export function formatDistanceValue(estimate: DistanceEstimate, lang: Language): string {
  if (estimate.isRange) {
    return `${formatOneDecimal(estimate.minKm, lang)}–${formatOneDecimal(estimate.maxKm, lang)}`;
  }
  return `~${formatOneDecimal(estimate.midKm, lang)}`;
}

/** Format a live rolling distance value with unit (e.g. "~2,4 km" in sv, "~2.4 km" in en). */
export function formatLiveDistance(km: number, lang: Language): string {
  return `~${formatOneDecimal(Math.max(0, km), lang)} km`;
}
