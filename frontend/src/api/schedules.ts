import type { ScheduleDetail, ScheduleSummary } from "../types/schedule";

const USE_STATIC_API = import.meta.env.VITE_STATIC_API === "true";
const STATIC_BASE = `${import.meta.env.BASE_URL}static-api`;
const API_BASE = "/api/v1";

export async function fetchSchedules(): Promise<ScheduleSummary[]> {
  const url = USE_STATIC_API ? `${STATIC_BASE}/schedules.json` : `${API_BASE}/schedules`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load workouts (${response.status})`);
  }
  return response.json() as Promise<ScheduleSummary[]>;
}

export async function fetchSchedule(scheduleId: string): Promise<ScheduleDetail> {
  const encodedId = encodeURIComponent(scheduleId);
  const url = USE_STATIC_API
    ? `${STATIC_BASE}/schedules/${encodedId}.json`
    : `${API_BASE}/schedules/${encodedId}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load workout '${scheduleId}' (${response.status})`);
  }
  return response.json() as Promise<ScheduleDetail>;
}
