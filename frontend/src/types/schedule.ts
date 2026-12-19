export type Phase = "warmup" | "work" | "recovery" | "cooldown";

export interface PhaseSlice {
  phase: Phase;
  duration_seconds: number;
}

export interface ScheduleSummary {
  id: string;
  name: string;
  description: string;
  difficulty?: number | null;
  total_duration_seconds: number;
  segment_count: number;
  phase_slices: PhaseSlice[];
}

export interface SegmentDetail {
  index: number;
  name: string;
  duration_seconds: number;
  target_speed: string;
  phase: Phase;
  notes?: string | null;
  start_seconds: number;
  end_seconds: number;
}

export interface ScheduleDetail {
  id: string;
  name: string;
  description: string;
  difficulty?: number | null;
  total_duration_seconds: number;
  segment_count: number;
  segments: SegmentDetail[];
}
