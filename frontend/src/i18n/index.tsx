import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { en, type Language, type LocalizedText, type Translations } from "./en";
import { sv } from "./sv";

export type { Language, LocalizedText, Translations };

const STORAGE_KEY = "outway.language";

const TRANSLATIONS: Record<Language, Translations> = {
  en,
  sv,
};

export function resolveText(value: LocalizedText | null | undefined, lang: Language): string {
  if (value == null) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  return value[lang] || value.en || value.sv;
}

function detectInitialLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "sv" || stored === "en") {
      return stored;
    }
  } catch {
    // Ignore storage errors (private mode / blocked storage)
  }

  if (typeof navigator !== "undefined" && typeof navigator.language === "string") {
    if (navigator.language.toLowerCase().startsWith("sv")) {
      return "sv";
    }
  }

  return "en";
}

interface I18nContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  t: Translations;
  text: (value: LocalizedText | null | undefined) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(detectInitialLanguage);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: TRANSLATIONS[lang],
      text: (val) => resolveText(val, lang),
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Safe fallback if a component is rendered standalone in a unit test
    return {
      lang: "en",
      setLang: () => {},
      t: en,
      text: (val) => resolveText(val, "en"),
    };
  }
  return ctx;
}
