import type { PromptLanguage } from "./modes";
import * as en from "./prompt";
import * as zh from "./prompt-zh";
import * as ru from "./prompt-ru";
import * as zhHant from "./prompt-zh-hant";

export type Prompts = typeof en;
const SETS: Record<PromptLanguage, Prompts> = { en, zh, ru, "zh-Hant": zhHant };

/** The prompt set of a language; English when unset. */
export function promptsFor(language: PromptLanguage | null | undefined): Prompts {
  return SETS[language ?? "en"] ?? en;
}
