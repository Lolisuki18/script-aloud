import { EN } from "./en.ts";

export type UiLang = "vi" | "en";

// Each language has its own page, so this never changes while the page is open.
let lang: UiLang = typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "vi";
/** For the worker, which has no page to read the language from. */
export const setLang = (next: UiLang) => void (lang = next);
export const uiLang = () => lang;

/** The Vietnamese text is the key. `{name}` is replaced by a value. */
export function t(text: string, values: Record<string, string | number> = {}): string {
  const found = lang === "en" ? (EN[text] ?? text) : text;
  return found.replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all));
}

/** An error whose message is written for the user. */
export class UserError extends Error {}
