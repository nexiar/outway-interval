import { useI18n } from "../i18n";

export function LanguageToggle() {
  const { lang, setLang, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.language.switcherLabel}
      className="flex h-11 shrink-0 items-center rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs font-bold"
    >
      <button
        type="button"
        onClick={() => setLang("sv")}
        aria-pressed={lang === "sv"}
        aria-label={t.language.switchToSv}
        className={`rounded-lg px-2 py-1.5 leading-none transition active:scale-95 ${
          lang === "sv"
            ? "bg-orange-500/25 text-orange-200"
            : "text-slate-400 hover:text-slate-200"
        }`}
      >
        SV
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        aria-label={t.language.switchToEn}
        className={`rounded-lg px-2 py-1.5 leading-none transition active:scale-95 ${
          lang === "en"
            ? "bg-orange-500/25 text-orange-200"
            : "text-slate-400 hover:text-slate-200"
        }`}
      >
        EN
      </button>
    </div>
  );
}
