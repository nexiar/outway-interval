import type { LocalizedText } from "../i18n/en";

export type Phase = "warmup" | "work" | "recovery" | "cooldown";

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
  notes?: LocalizedText | null;
  start_seconds: number;
  end_seconds: number;
}

export interface ScheduleDetail {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  difficulty?: number | null;
  total_duration_seconds: number;
  segment_count: number;
  segments: SegmentDetail[];
}
