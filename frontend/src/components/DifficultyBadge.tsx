import { Flame } from "lucide-react";

import { useI18n } from "../i18n";

interface DifficultyBadgeProps {
  difficulty: number;
}

function getDifficultyBadgeClasses(difficulty: number): string {
  if (difficulty <= 4) {
    return "border-emerald-400/35 bg-emerald-500/15 text-emerald-300";
  }
  if (difficulty <= 6) {
    return "border-amber-400/35 bg-amber-500/15 text-amber-200";
  }
  if (difficulty <= 8) {
    return "border-orange-400/40 bg-orange-500/20 text-orange-200";
  }
  return "border-rose-400/45 bg-rose-500/20 text-rose-200";
}

export function DifficultyBadge({ difficulty }: DifficultyBadgeProps) {
  const { t } = useI18n();

  return (
    <span
      aria-label={t.difficulty.ariaLabel(difficulty)}
      title={t.difficulty.title(difficulty)}
      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1 rounded-full border px-2 text-[11px] font-bold leading-none tabular-nums ${getDifficultyBadgeClasses(difficulty)}`}
    >
      <Flame className="h-3 w-3" aria-hidden="true" />
      {difficulty}
    </span>
  );
}
