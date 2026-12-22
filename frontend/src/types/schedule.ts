import type { LocalizedText } from "../i18n/en";

export type Phase = "warmup" | "work" | "recovery" | "cooldown";

export type ScaleRole =
  | "fixed"
  | "cooldown_jog"
  | "recovery_jog"
  | "easy_jog"
  | "warmup_build"
  | "work";

export interface PaceSliderConfig {
  min_kmh: number;
  max_kmh: number;
  step_kmh: number;
  default_kmh: number;
}

export interface PhaseSlice {
  phase: Phase;
  duration_seconds: number;
}

export interface ScheduleSummary {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  difficulty?: number | null;
  total_duration_seconds: number;
  segment_count: number;
  phase_slices: PhaseSlice[];
}

export interface SegmentDetail {
  index: number;
  name: LocalizedText;
  duration_seconds: number;
  target_speed: LocalizedText;
  phase: Phase;
  scale_role?: ScaleRole | null;
  notes?: LocalizedText | null;
  start_seconds: number;
  end_seconds: number;
}

export interface ScheduleDetail {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  difficulty?: number | null;
  pace_slider?: PaceSliderConfig | null;
  total_duration_seconds: number;
  segment_count: number;
  segments: SegmentDetail[];
}
