/** Who runs this installation: build-time settings, so no operator data lives in the code. */
const clean = (value: string | undefined) => value?.trim() ?? "";

export const operator = {
  name: clean(import.meta.env.VITE_LEGAL_NAME),
  /** Address lines, written as `Street 1; 12345 City; Country`. */
  address: clean(import.meta.env.VITE_LEGAL_ADDRESS)
    .split(";")
    .map((line) => line.trim())
    .filter(Boolean),
  email: clean(import.meta.env.VITE_LEGAL_EMAIL)
};

export const operatorConfigured = Boolean(operator.name && operator.address.length > 0 && operator.email);

export const LEGAL_PAGES = ["privacy", "terms", "imprint"] as const;
export type LegalPageName = (typeof LEGAL_PAGES)[number];

export const FAMILY = ["ellma", "assma", "llmon"] as const;
