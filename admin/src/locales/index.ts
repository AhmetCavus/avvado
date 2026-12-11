import { de } from "./de";
import { en } from "./en";

export const LOCALES = { en, de };
export type Locale = keyof typeof LOCALES;
export const isLocale = (value: string | null): value is Locale => value !== null && value in LOCALES;
