import { useLayoutEffect, useSyncExternalStore } from "react";
import { FORMAT_LOCALES, resolveInterfaceLanguage, translator, type InterfaceLanguage, type MessageKey } from "../shared/locale";
import { languageFromLocale } from "../shared/modes";
import { presentError } from "../shared/presentation";
import type { LanguageSettings } from "../worker/settings";
import { call } from "./orca";
import { STRINGS } from "./strings";
import { RU } from "./strings-ru";

const catalogues = { ...STRINGS, ru: RU };
const hostLocale = () => globalThis.window?.orca?.locale || globalThis.navigator?.language;
let settings: LanguageSettings = { interfaceLanguage: "ru", agentLanguage: languageFromLocale(hostLocale()) };
let revision = 0;
const listeners = new Set<() => void>();
let stop: (() => void) | undefined;

export type Key = MessageKey<typeof STRINGS.en>;
export const uiLanguage = () => resolveInterfaceLanguage(settings.interfaceLanguage, hostLocale());
export const formatLocale = () => FORMAT_LOCALES[uiLanguage()];
export const agentLanguage = () => settings.agentLanguage;

const messages = {
  en: translator(catalogues, "en"),
  ru: translator(catalogues, "ru"),
  zh: translator(catalogues, "zh"),
  "zh-Hant": translator(catalogues, "zh-Hant"),
};

export function t(key: Key, vars?: Readonly<Record<string, string | number>>): string {
  return messages[uiLanguage()](key, vars);
}

export function uiError(message: string): string {
  const diagnostic = message.replace(/^Error: /, "");
  const localized = presentError(diagnostic, uiLanguage());
  return localized === diagnostic ? message : localized;
}

function update(next: LanguageSettings) {
  if (next.interfaceLanguage === settings.interfaceLanguage && next.agentLanguage === settings.agentLanguage) return;
  settings = next;
  for (const listener of listeners) listener();
}

async function refresh() {
  const request = ++revision;
  const next = await call("languageSettings").catch(() => undefined);
  if (next && request === revision) update(next);
}

export async function saveInterfaceLanguage(value: InterfaceLanguage): Promise<void> {
  const next = await call("setInterfaceLanguage", { value });
  revision += 1;
  update(next);
  // A different frame may also have saved a setting while this request was in flight.
  void refresh();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1 && globalThis.window?.orca) {
    const subscription = window.orca.plugin.on("interfaceLanguage.changed", () => void refresh());
    // Changes made in Orca's own Settings do not emit a plugin event.
    const poll = setInterval(() => void refresh(), 5000);
    stop = () => {
      subscription.dispose();
      clearInterval(poll);
      revision += 1;
    };
    void refresh();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      stop?.();
      stop = undefined;
    }
  };
}

const snapshot = () => settings;

/** Mount once at the entry point of each frame. Leaves the frame's document and component state intact. */
export function useInterfaceLanguage(title: Key): InterfaceLanguage {
  const current = useSyncExternalStore(subscribe, snapshot);
  const language = uiLanguage();
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.title = t(title);
  }, [language, title]);
  return current.interfaceLanguage;
}
