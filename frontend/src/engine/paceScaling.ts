import type { LocalizedText } from "../i18n/en";
import type { PaceSliderConfig, ScaleRole, ScheduleDetail } from "../types/schedule";

export const PACE_SLIDER_STORAGE_PREFIX = "outway.paceSlider.";

/**
 * Asymmetric scaling weights per segment role:
 * - Going faster than default: non-work jogs scale gently so recovery/cooldown
 *   stays truly easy even at high interval speeds (e.g. 16–20 km/h).
 * - Going slower than default: non-work jogs scale naturally downward so slower
 *   runners still get genuinely easy jog recoveries below their interval pace.
 */
export const SCALE_WEIGHTS: Record<ScaleRole, { up: number; down: number }> = {
  fixed: { up: 0, down: 0 },
  cooldown_jog: { up: 0.25, down: 0.8 },
  recovery_jog: { up: 0.3, down: 0.8 },
  easy_jog: { up: 0.35, down: 0.8 },
  warmup_build: { up: 0.55, down: 0.9 },
  work: { up: 1, down: 1 },
};

const KMH_SPLIT_RE = /^(.*?)(\s*\bkm\/h\b.*)$/i;
const NUMBER_RE = /\d+(?:[.,]\d+)?/g;

export function roundTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

export function clampSliderSpeed(kmh: number, config: PaceSliderConfig): number {
  if (!Number.isFinite(kmh)) {
    return config.default_kmh;
  }
  const clamped = Math.min(config.max_kmh, Math.max(config.min_kmh, kmh));
  const steps = Math.round((clamped - config.min_kmh) / config.step_kmh);
  const snapped = config.min_kmh + steps * config.step_kmh;
  return roundTenth(Math.min(config.max_kmh, Math.max(config.min_kmh, snapped)));
}

export function scaleSpeedKmh(
  baseKmh: number,
  targetKmh: number,
  defaultKmh: number,
  role: ScaleRole,
): number {
  if (!Number.isFinite(baseKmh) || baseKmh <= 0 || defaultKmh <= 0) {
    return roundTenth(baseKmh);
  }
  if (role === "fixed" || Math.abs(targetKmh - defaultKmh) < 1e-6) {
    return roundTenth(baseKmh);
  }
  if (role === "work" && Math.abs(baseKmh - defaultKmh) < 1e-6) {
    return roundTenth(targetKmh);
  }

  const ratio = targetKmh / defaultKmh;
  const weights = SCALE_WEIGHTS[role];
  const weight = ratio >= 1 ? weights.up : weights.down;
  const effectiveScale = 1 + (ratio - 1) * weight;
  return roundTenth(Math.max(1, baseKmh * effectiveScale));
}

function scaleTargetSpeedString(
  raw: string,
  targetKmh: number,
  defaultKmh: number,
  role: ScaleRole,
  preferredDecimal: "." | "," | null,
): string {
  if (role === "fixed" || Math.abs(targetKmh - defaultKmh) < 1e-6) {
    return raw;
  }

  const match = KMH_SPLIT_RE.exec(raw);
  if (!match) {
    return raw;
  }

  const speedClause = match[1];
  const suffix = match[2];

  const scaledClause = speedClause.replace(NUMBER_RE, (token) => {
    const base = Number.parseFloat(token.replace(",", "."));
    if (!Number.isFinite(base) || base <= 0) {
      return token;
    }
    const scaled = scaleSpeedKmh(base, targetKmh, defaultKmh, role);
    const decimal = preferredDecimal ?? (token.includes(",") ? "," : ".");
    const formatted = scaled.toFixed(1);
    return decimal === "," ? formatted.replace(".", ",") : formatted;
  });

  return `${scaledClause}${suffix}`;
}

export function scaleTargetSpeedText(
  raw: LocalizedText,
  targetKmh: number,
  defaultKmh: number,
  role: ScaleRole,
): LocalizedText {
  if (role === "fixed" || Math.abs(targetKmh - defaultKmh) < 1e-6) {
    return raw;
  }
  if (typeof raw === "string") {
    return scaleTargetSpeedString(raw, targetKmh, defaultKmh, role, null);
  }
  return {
    en: scaleTargetSpeedString(raw.en, targetKmh, defaultKmh, role, "."),
    sv: scaleTargetSpeedString(raw.sv, targetKmh, defaultKmh, role, ","),
  };
}

export function scaleScheduleDetail(
  schedule: ScheduleDetail,
  targetKmh: number | null | undefined,
): ScheduleDetail {
  const slider = schedule.pace_slider;
  if (!slider || targetKmh == null || !Number.isFinite(targetKmh)) {
    return schedule;
  }

  const clamped = clampSliderSpeed(targetKmh, slider);
  if (Math.abs(clamped - slider.default_kmh) < 1e-6) {
    return schedule;
  }

  return {
    ...schedule,
    segments: schedule.segments.map((seg) => {
      const role: ScaleRole = seg.scale_role ?? (seg.phase === "work" ? "work" : "fixed");
      return {
        ...seg,
        target_speed: scaleTargetSpeedText(seg.target_speed, clamped, slider.default_kmh, role),
      };
    }),
  };
}

export function getPaceSliderStorageKey(scheduleId: string): string {
  return `${PACE_SLIDER_STORAGE_PREFIX}${scheduleId}`;
}

export function loadSavedPaceSlider(scheduleId: string, config: PaceSliderConfig): number {
  try {
    const raw = window.localStorage.getItem(getPaceSliderStorageKey(scheduleId));
    if (raw === null) {
      return config.default_kmh;
    }
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed)) {
      return config.default_kmh;
    }
    return clampSliderSpeed(parsed, config);
  } catch {
    return config.default_kmh;
  }
}

export function savePaceSlider(
  scheduleId: string,
  kmh: number,
  config: PaceSliderConfig,
): number {
  const clamped = clampSliderSpeed(kmh, config);
  try {
    if (Math.abs(clamped - config.default_kmh) < 1e-6) {
      window.localStorage.removeItem(getPaceSliderStorageKey(scheduleId));
    } else {
      window.localStorage.setItem(getPaceSliderStorageKey(scheduleId), clamped.toFixed(1));
    }
  } catch {
    // Ignore storage quota / private-browsing errors
  }
  return clamped;
}

export function clearSavedPaceSlider(scheduleId: string): void {
  try {
    window.localStorage.removeItem(getPaceSliderStorageKey(scheduleId));
  } catch {
    // Ignore storage errors
  }
}
