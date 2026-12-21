import { useI18n } from "../i18n";

interface DifficultyBadgeProps {
  difficulty: number;
  variant?: "column" | "inline";
}

function getDifficultyTextClass(difficulty: number): string {
  if (difficulty <= 4) {
    return "text-emerald-400";
  }
  if (difficulty <= 6) {
    return "text-amber-300";
  }
  if (difficulty <= 8) {
    return "text-orange-400";
  }
  return "text-rose-400";
}

function getDifficultyPillClasses(difficulty: number): string {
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

export function DifficultyBadge({ difficulty, variant = "inline" }: DifficultyBadgeProps) {
  const { t } = useI18n();

  if (variant === "column") {
    return (
      <span
        aria-label={t.difficulty.ariaLabel(difficulty)}
        title={t.difficulty.title(difficulty)}
        className={`font-display-num inline-block w-7 shrink-0 text-center text-3xl font-bold leading-none ${getDifficultyTextClass(difficulty)}`}
      >
        {difficulty}
      </span>
    );
  }

  return (
    <span
      aria-label={t.difficulty.ariaLabel(difficulty)}
      title={t.difficulty.title(difficulty)}
      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border px-1.5 text-xs font-bold leading-none tabular-nums ${getDifficultyPillClasses(difficulty)}`}
    >
      {difficulty}
    </span>
  );
}
