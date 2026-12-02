import type { ScheduleDetail, ScheduleSummary } from "../types/schedule";

const API_BASE = "/api/v1";

export async function fetchSchedules(): Promise<ScheduleSummary[]> {
  const response = await fetch(`${API_BASE}/schedules`);
  if (!response.ok) {
    throw new Error(`Failed to load workouts (${response.status})`);
  }
  return response.json() as Promise<ScheduleSummary[]>;
}

export async function fetchSchedule(scheduleId: string): Promise<ScheduleDetail> {
  const response = await fetch(`${API_BASE}/schedules/${encodeURIComponent(scheduleId)}`);
  if (!response.ok) {
    throw new Error(`Failed to load workout '${scheduleId}' (${response.status})`);
  }
  return response.json() as Promise<ScheduleDetail>;
}
