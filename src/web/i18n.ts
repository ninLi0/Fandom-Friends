import { characters, tags } from "../seed/vocabulary.ts";
import { zhUi } from "./zh-ui.ts";
import { zhShell } from "./zh-shell.ts";

export type Language = "en" | "zh-Hans";
const preferenceKey = "fandom-friends.language";

function savedLanguage(): Language {
  try {
    return globalThis.localStorage?.getItem(preferenceKey) === "zh-Hans" ? "zh-Hans" : "en";
  } catch {
    return "en";
  }
}

const chineseCopy = new Map(Object.entries({ ...zhShell, ...zhUi }));
let language = savedLanguage();
export const getLanguage = (): Language => language;
export const listSeparator = (): string => language === "zh-Hans" ? "、" : ", ";

export function setLanguage(next: Language): void {
  language = next;
  if (typeof document !== "undefined") document.documentElement.lang = next;
  try { globalThis.localStorage?.setItem(preferenceKey, next); }
  catch { /* The preference still applies in this tab when storage is unavailable. */ }
}

/** Only application-owned copy is passed here. Interpolated names and messages stay verbatim. */
export function t(english: string, values?: Record<string, string | number>): string {
  const translated = language === "zh-Hans" ? chineseCopy.get(english) ?? english : english;
  return values ? translated.replace(/\{(\w+)\}/gu, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder) : translated;
}

export function tagLabel(name: string, zhName?: string | null): string {
  return language === "zh-Hans" && zhName ? zhName : name;
}

const starterNames = new Map(tags.map(tag => [tag.name, tag.zhName]));
const pairingNames = new Map(characters.map(tag => [tag.pairingName ?? tag.name, tag.zhName]));

/** For built-in examples that have not been resolved to database records yet. */
export function starterTagLabel(name: string): string {
  if (language === "en") return name;
  const parts = name.split("/");
  if (parts.length === 2) return parts.map(part => pairingNames.get(part) ?? part).join("/");
  return starterNames.get(name) ?? name;
}
