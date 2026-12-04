import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { isLocale, LOCALES, type Locale } from "@/locales";

export type Theme = "light" | "dark";

// Language and theme are remembered on this device only; storage may be unavailable.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows and blocked storage simply forget the choice.
  }
}

function initialTheme(): Theme {
  const stored = read("avvado.theme");
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function initialLocale(): Locale {
  const stored = read("avvado.locale");
  if (isLocale(stored)) {
    return stored;
  }
  return navigator.language.toLowerCase().startsWith("de") ? "de" : "en";
}

function usePreferencesState() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [locale, setLocale] = useState<Locale>(initialLocale);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    write("avvado.theme", theme);
  }, [theme]);

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    write("avvado.locale", locale);
  }, [locale]);

  return useMemo(
    () => ({
      theme,
      locale,
      copy: LOCALES[locale],
      toggleTheme: () => setTheme((current) => (current === "dark" ? "light" : "dark")),
      setLocale
    }),
    [theme, locale]
  );
}

const PreferencesContext = createContext<ReturnType<typeof usePreferencesState> | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  return <PreferencesContext.Provider value={usePreferencesState()}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) {
    throw new Error("PreferencesProvider is missing.");
  }
  return value;
}
