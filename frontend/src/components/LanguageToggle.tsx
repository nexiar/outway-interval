import { useI18n } from "../i18n";

export function LanguageToggle() {
  const { lang, setLang, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.language.switcherLabel}
      className="flex h-10 shrink-0 items-center rounded-xl border border-[#232832] bg-[#13161B] p-1 text-xs font-bold"
    >
      <button
        type="button"
        onClick={() => setLang("sv")}
        aria-pressed={lang === "sv"}
        aria-label={t.language.switchToSv}
        className={`rounded-lg px-2.5 py-1 leading-none transition active:scale-95 ${
          lang === "sv"
            ? "bg-[#FF4D1A] text-white"
            : "text-[#9299A6] hover:text-[#F7F8FA]"
        }`}
      >
        SV
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        aria-label={t.language.switchToEn}
        className={`rounded-lg px-2.5 py-1 leading-none transition active:scale-95 ${
          lang === "en"
            ? "bg-[#FF4D1A] text-white"
            : "text-[#9299A6] hover:text-[#F7F8FA]"
        }`}
      >
        EN
      </button>
    </div>
  );
}
