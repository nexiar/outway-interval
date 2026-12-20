import { ChevronRight, Clock, Layers, RefreshCw, Timer } from "lucide-react";

import { useI18n } from "../i18n";
import type { ScheduleSummary } from "../types/schedule";
import { DifficultyBadge } from "./DifficultyBadge";
import { LanguageToggle } from "./LanguageToggle";
import { PhaseBar } from "./PhaseBar";

interface WorkoutListProps {
  schedules: ScheduleSummary[];
  isLoading: boolean;
  error: string | null;
  onSelect: (scheduleId: string) => void;
  onRefresh: () => void;
}

export function WorkoutList({
  schedules,
  isLoading,
  error,
  onSelect,
  onRefresh,
}: WorkoutListProps) {
  const { t, text } = useI18n();

  return (
    <div
      className="mx-auto flex h-dvh max-h-dvh w-full max-w-lg flex-col overflow-hidden"
      style={{
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 1.25rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)",
      }}
    >
      <header
        className="mb-4 shrink-0 flex items-center justify-between gap-2"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-600 shadow-lg shadow-rose-950/50">
            <Timer className="h-6 w-6 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-white">Outway Interval</h1>
            <p className="truncate text-xs text-slate-400">{t.list.subtitle}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <LanguageToggle />

          <button
            type="button"
            onClick={onRefresh}
            aria-label={t.list.refreshAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition active:scale-95 hover:border-slate-700 hover:text-white"
          >
            <RefreshCw
              className={`h-5 w-5 ${isLoading ? "animate-spin" : ""}`}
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
          <div className="space-y-2.5" aria-live="polite">
            <div className="h-24 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70" />
            <div className="h-24 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/40" />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-5 text-sm text-rose-100"
          >
            <p className="font-semibold">{t.list.errorTitle}</p>
            <p className="mt-1 text-rose-200/80">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-4 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white transition active:scale-95 hover:bg-rose-400"
            >
              {t.list.tryAgain}
            </button>
          </div>
        )}

        {!isLoading && !error && schedules.length === 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center">
            <p className="font-semibold text-slate-200">{t.list.emptyTitle}</p>
            <p className="mt-1 text-sm text-slate-400">
              {t.list.emptyBodyPrefix}
              <code className="text-slate-200">data/schedules/</code>
              {t.list.emptyBodySuffix}
            </p>
          </div>
        )}

        {schedules.length > 0 && (
          <ul className="space-y-2.5">
            {schedules.map((schedule) => {
              const name = text(schedule.name);
              const description = text(schedule.description);
              const mins = Math.round(schedule.total_duration_seconds / 60);
              return (
                <li
                  key={schedule.id}
                  className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 transition hover:border-slate-700"
                >
                  <button
                    type="button"
                    onClick={() => onSelect(schedule.id)}
                    className="group flex w-full flex-col gap-2.5 px-4 pt-3.5 pb-3 text-left transition active:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold leading-snug text-white">
                            {name}
                          </h2>
                          {schedule.difficulty != null && (
                            <DifficultyBadge difficulty={schedule.difficulty} />
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-300">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
                            {t.list.minutes(mins)}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums text-slate-400">
                            <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                            {t.list.segments(schedule.segment_count)}
                          </span>
                        </div>
                      </div>

                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-200"
                        aria-hidden="true"
                      />
                    </div>

                    <PhaseBar slices={schedule.phase_slices} heightClass="h-2" />
                  </button>

                  {description && (
                    <details className="workout-details border-t border-slate-800/75 bg-slate-950/35">
                      <summary className="workout-summary flex min-h-10 items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-400 select-none hover:text-slate-200">
                        <ChevronRight
                          className="workout-summary-chevron h-3.5 w-3.5 shrink-0 text-slate-500"
                          aria-hidden="true"
                        />
                        <span>{t.list.info}</span>
                      </summary>
                      <p className="px-4 pb-3.5 text-xs leading-relaxed text-slate-300">
                        {description}
                      </p>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
