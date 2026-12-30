import { t } from "./i18n.ts";

export const TELEGRAM = "https://t.me/LOLISUKI18";

/** Messages of failures that nobody expected, with what the author needs to know. */
const causes = new Map<string, { what: string; cause: string }>();

/** Marks a message as worth reporting and returns it. `what` replaces a message that names one of the user's files. */
export function explain(message: string, error: unknown, what = message): string {
  console.error(error);
  // A SyntaxError quotes the text it could not read, which can be the script.
  const cause = error instanceof SyntaxError ? error.name : String(error);
  causes.set(message, { what, cause });
  return message;
}

export const isUnexpected = (message: string) => causes.has(message);

/** Everything a report says. Never the script. */
export function reportOf(message: string): string {
  const { what, cause } = causes.get(message)!;
  const { deviceMemory } = navigator as { deviceMemory?: number };
  return [
    t("Báo lỗi ScriptAloud"),
    `${t("Lỗi")}: ${what}`,
    `${t("Chi tiết")}: ${cause}`,
    `${t("Trình duyệt")}: ${navigator.userAgent}`,
    `${t("Máy")}: ${navigator.hardwareConcurrency} CPU, ${deviceMemory ?? "?"} GB RAM, ${screen.width}×${screen.height}`,
    `${t("Phiên bản")}: ${process.env.NEXT_PUBLIC_BUILD}`,
  ].join("\n");
}
