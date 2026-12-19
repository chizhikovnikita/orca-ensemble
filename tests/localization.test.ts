import { describe, expect, it } from "vitest";
import { addTasks, briefText, createRun, taskBoardText, type Brief } from "../src/shared/collab";
import { resolveInterfaceLanguage, translator } from "../src/shared/locale";
import { languageFromLocale } from "../src/shared/modes";
import { plannerPrompt } from "../src/shared/planner";
import { promptsFor } from "../src/shared/prompts";
import { checkTeam } from "../src/shared/team";
import { toolsFor } from "../src/worker/collab";

describe("Ensemble localization", () => {
  it("resolves interface language independently of agent language", () => {
    expect(resolveInterfaceLanguage(undefined, "en-US")).toBe("ru");
    expect(resolveInterfaceLanguage("en", "ru_RU")).toBe("en");
    expect(resolveInterfaceLanguage("auto", "zh-CN")).toBe("zh");
    expect(languageFromLocale("ru_RU")).toBe("ru");
    expect(resolveInterfaceLanguage("auto", "zh-TW")).toBe("zh-Hant");
    expect(resolveInterfaceLanguage("ru", "zh-TW")).toBe("ru");
    expect(languageFromLocale("de-DE")).toBe("en");
  });

  it("uses Russian plural forms and keeps sequence numbers literal", () => {
    const t = translator({
      en: { count_other: "{{count}} messages, #{{seq}}" },
      ru: { count_one: "{{count}} сообщение, #{{seq}}", count_few: "{{count}} сообщения, #{{seq}}", count_many: "{{count}} сообщений, #{{seq}}" },
      zh: {},
    }, "ru");
    expect(t("count", { count: 21, seq: 1000 })).toBe("21 сообщение, #1000");
    expect(t("count", { count: 24, seq: 1000 })).toBe("24 сообщения, #1000");
    expect(t("count", { count: 25, seq: 1000 })).toBe("25 сообщений, #1000");
  });

  it("uses Russian instructions and board text with literal machine fields", () => {
    const parsed = checkTeam({ version: 1, name: "web", mode: "team", language: "ru", lead: { agent: "claude" }, roles: [{ name: "api", agent: "codex" }] });
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    const path = ".agents/teams/web.team.json";
    const prompt = promptsFor(parsed.team.language).orchestratorPrompt(parsed.team, path);
    expect(prompt).toContain("по-русски");
    expect(prompt).toContain("agent-team kickoff");
    expect(prompt).toContain("userConfirmation");
    expect(prompt).toContain(path);
    expect(plannerPrompt("Цель проекта", path, "ru")).toContain('"language": "ru"');
    expect(toolsFor("ru").lead.map((tool) => tool.name)).toEqual(toolsFor("en").lead.map((tool) => tool.name));
    expect(promptsFor("ru").handoffPrompt({ id: "R1234" } as Parameters<ReturnType<typeof promptsFor>["handoffPrompt"]>[0], "writer", "T1", "Контекст")).toContain("agent-team handoff");

    const brief: Brief = { title: "Задача", goal: "Проверить API", requirements: ["POST /login"], acceptance: [], constraints: [], outOfScope: [], userConfirmation: "Да" };
    const now = "2026-01-01T00:00:00.000Z";
    const run = createRun({ id: "R1234", leadAgentId: "lead", workspaceId: "workspace", mode: "team", title: brief.title, brief, language: "ru", now });
    const withTask = addTasks(run, [{ title: "Задача API", role: "api", files: ["src/api.ts"] }], "lead", now).run;
    expect(briefText(brief, "ru")).toContain("Требования:\n- POST /login");
    expect(taskBoardText(withTask)).toContain("T1 [к выполнению] (api) Задача API");
    expect(taskBoardText(withTask)).toContain("src/api.ts");
  });
});
