import type { PromptLanguage } from "./modes";

const NOTES: Record<PromptLanguage, string> = {
  en: "Good at / suited for: …\nCost or speed: …\nDo not give it: …",
  zh: "擅长 / 适合：…\n成本或速度：…\n不要交给它：…",
  "zh-Hant": "擅長 / 適合：…\n成本或速度：…\n不宜交辦：…",
  ru: "Сильные стороны и подходящие задачи: …\nСтоимость или скорость: …\nКакие задачи не поручать: …",
};

/** Content saved in a team file, using the team's agent language. */
export function candidateNotes(language: PromptLanguage): string {
  return NOTES[language];
}
