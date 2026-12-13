import { interfaceLanguageSetting, INTERFACE_LANGUAGES, type InterfaceLanguage } from "../shared/locale";
import { isPromptLanguage, languageFromLocale, type PromptLanguage } from "../shared/modes";
import type { OrcaWorker } from "./adapter";

export interface LanguageSettings {
  interfaceLanguage: InterfaceLanguage;
  agentLanguage: PromptLanguage;
}

/** All Ensemble language preferences come from the plugin's own host settings. */
export function ensembleSettings(host: OrcaWorker["host"], locale: () => string) {
  async function read() {
    const values = await host.call<{ settings: Record<string, unknown> }>("settings.get", {}).catch(() => null);
    const settings = values?.settings ?? {};
    return {
      interfaceLanguage: interfaceLanguageSetting(settings.interfaceLanguage),
      language: isPromptLanguage(settings.language) ? settings.language : "auto" as const,
      directive: settings.nativeDirective !== false,
      defaultTeam: typeof settings.defaultTeam === "string" ? settings.defaultTeam : "",
    };
  }

  async function languages(): Promise<LanguageSettings> {
    const settings = await read();
    return {
      interfaceLanguage: settings.interfaceLanguage,
      agentLanguage: settings.language === "auto" ? languageFromLocale(locale()) : settings.language,
    };
  }

  let writes = Promise.resolve();
  function setInterfaceLanguage(value: InterfaceLanguage): Promise<void> {
    if (!INTERFACE_LANGUAGES.includes(value)) return Promise.reject(new Error("Invalid interface language."));
    const write = writes.then(async () => {
      const result = await host.call<{ ok: boolean }>("settings.set", { key: "interfaceLanguage", value });
      if (!result?.ok) throw new Error("Orca did not save the setting.");
    });
    writes = write.catch(() => undefined);
    return write;
  }

  return { read, languages, setInterfaceLanguage };
}
