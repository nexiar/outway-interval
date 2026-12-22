import { useMemo, useState } from "react";
import { Info, Minus, Play, RefreshCw, X } from "lucide-react";

import type { ValidatedWorkoutSession } from "../engine/sessionStorage";
import { formatWorkPattern } from "../engine/speed";
import { formatClock } from "../engine/timer";
import { useI18n } from "../i18n";
import type { ScheduleSummary } from "../types/schedule";
import { DifficultyBadge } from "./DifficultyBadge";
import { LanguageToggle } from "./LanguageToggle";
import { PhaseBar } from "./PhaseBar";

interface WorkoutListProps {
  schedules: ScheduleSummary[];
  isLoading: boolean;
  error: string | null;
  resumableSession?: ValidatedWorkoutSession | null;
  onSelect: (scheduleId: string) => void;
  onResume?: () => void;
  onDismissResume?: () => void;
  onRefresh: () => void;
}

export function WorkoutList({
  schedules,
  isLoading,
  error,
  resumableSession = null,
  onSelect,
  onResume,
  onDismissResume,
  onRefresh,
}: WorkoutListProps) {
  const { lang, t, text } = useI18n();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const sortedSchedules = useMemo(() => {
    return [...schedules].sort((a, b) => {
      const diffA = a.difficulty ?? 99;
      const diffB = b.difficulty ?? 99;
      if (diffA !== diffB) {
        return diffA - diffB;
      }
      return a.id.localeCompare(b.id);
    });
  }, [schedules]);

  return (
    <div
      className="mx-auto flex h-dvh max-h-dvh w-full max-w-lg flex-col overflow-hidden bg-[#0A0B0D] text-[#F7F8FA]"
      style={{
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.25rem)",
      }}
    >
      <header
        className="shrink-0 flex items-center justify-between gap-2 border-b border-[#232832] pb-3.5"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#FF4D1A]"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF4D1A]" />
          </div>
          <h1 className="truncate text-xl font-bold tracking-tight text-[#F7F8FA]">
            Outway Interval
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <LanguageToggle />

          <button
            type="button"
            onClick={onRefresh}
            aria-label={t.list.refreshAria}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#232832] bg-[#13161B] text-[#9299A6] transition active:scale-95 hover:border-[#343B49] hover:text-[#F7F8FA]"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      <main
        className="flex-1 overflow-y-auto overscroll-contain pb-2"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
        }}
      >
        {isLoading && schedules.length === 0 && (
          <div className="divide-y divide-[#1D212A] pt-2" aria-live="polite">
            <div className="py-4">
              <div className="h-12 animate-pulse rounded-xl bg-[#13161B]" />
            </div>
            <div className="py-4">
              <div className="h-12 animate-pulse rounded-xl bg-[#13161B]/60" />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-rose-500/40 bg-rose-950/35 p-5 text-sm text-rose-100"
          >
            <p className="font-semibold">{t.list.errorTitle}</p>
            <p className="mt-1 text-rose-200/80">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-4 rounded-xl bg-[#FF4D1A] px-4 py-2.5 text-sm font-semibold text-white transition active:scale-95 hover:brightness-110"
            >
              {t.list.tryAgain}
            </button>
          </div>
        )}

        {!isLoading && !error && schedules.length === 0 && (
          <div className="mt-4 rounded-2xl border border-[#232832] bg-[#13161B] p-6 text-center">
            <p className="font-semibold text-[#F7F8FA]">{t.list.emptyTitle}</p>
            <p className="mt-1 text-sm text-[#9299A6]">
              {t.list.emptyBodyPrefix}
              <code className="text-[#F7F8FA]">data/schedules/</code>
              {t.list.emptyBodySuffix}
            </p>
          </div>
        )}

        {resumableSession && onResume && (
          <section
            aria-label={t.list.resumeButton}
            className="mt-3 flex overflow-hidden rounded-2xl border border-[#232832] bg-[#13161B]"
          >
            <div className="w-1.5 shrink-0 bg-[#FF4D1A]" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2.5 px-3.5 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-medium text-[#9299A6]">
                  <span className="text-[#FF8562] font-semibold">
                    {resumableSession.timerState.status === "paused"
                      ? t.list.resumePaused
                      : t.list.resumeInProgress}
                  </span>
                  <span className="tabular-nums">
                    {formatClock(Math.floor(resumableSession.currentElapsedMs / 1000))} /{" "}
                    {formatClock(resumableSession.totalDurationSeconds)}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-sm font-semibold text-[#F7F8FA]">
                  {text(resumableSession.scheduleName)}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D1A] px-3 py-2 text-xs font-bold text-white transition active:scale-95 hover:brightness-110"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {t.list.resumeButton}
                </button>
                {onDismissResume && (
                  <button
                    type="button"
                    onClick={onDismissResume}
                    aria-label={t.list.dismissResumeAria}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[#9299A6] transition active:scale-95 hover:bg-[#1D212A] hover:text-[#F7F8FA]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {sortedSchedules.length > 0 && (
          <>
            <div className="flex items-center justify-between pt-3 pb-1.5 text-xs text-[#6E7685]">
              <span>{t.list.sortedByEffort}</span>
              <span className="tabular-nums">{t.list.sessions(sortedSchedules.length)}</span>
            </div>

            <ul className="divide-y divide-[#1D212A]">
              {sortedSchedules.map((schedule) => {
                const name = text(schedule.name);
                const description = text(schedule.description);
                const mins = Math.round(schedule.total_duration_seconds / 60);
                const workPattern = formatWorkPattern(schedule.phase_slices, lang);
                const isExpanded = expandedId === schedule.id;

                return (
                  <li key={schedule.id} className="py-2.5">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelect(schedule.id)}
                        className="group flex min-w-0 flex-1 items-center gap-3.5 py-1 text-left transition active:opacity-75"
                      >
                        {schedule.difficulty != null && (
                          <DifficultyBadge difficulty={schedule.difficulty} variant="column" />
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h2 className="truncate text-[15px] font-semibold leading-snug text-[#F7F8FA] group-hover:text-white">
                              {name}
                            </h2>
                            <span className="shrink-0 text-xs font-semibold tabular-nums text-[#D1D5DF]">
                              {t.list.minutes(mins)}
                            </span>
                          </div>

                          <p className="mt-0.5 truncate text-xs tabular-nums text-[#9299A6]">
                            {workPattern ?? t.list.segments(schedule.segment_count)}
                          </p>

                          <div className="mt-2">
                            <PhaseBar slices={schedule.phase_slices} heightClass="h-1.5" />
                          </div>
                        </div>
                      </button>

                      {description && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : schedule.id)}
                          aria-expanded={isExpanded}
                          aria-label={t.list.toggleInfoAria(name)}
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
                            isExpanded
                              ? "bg-[#1D212A] text-[#F7F8FA]"
                              : "text-[#6E7685] hover:bg-[#13161B] hover:text-[#F7F8FA]"
                          }`}
                        >
                          {isExpanded ? (
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Info className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>

                    {isExpanded && description && (
                      <p className="mt-2 ml-10.5 pr-2 text-xs leading-relaxed text-[#B4BAC6]">
                        {description}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
