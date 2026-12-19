// Launches Orca refuses and the agents a host has, for suggestions.
import { describe, expect, it, vi } from "vitest";
import { plannerPrompt } from "../src/shared/planner";
import { onAgentPrompt, type HookDeps } from "../src/worker/hooks";
import { OrcaAdapter, launchRefusal, UnsupportedOpenCodeProfile, type OrcaWorker } from "../src/worker/adapter";

const worker: OrcaWorker = {
  api: { major: 1, minor: 9 },
  host: { call: async <T,>() => ({}) as T, has: () => true },
  commands: { register: () => ({ dispose() {} }) },
  events: { on: () => ({ dispose() {} }) },
  hooks: { on: () => ({ dispose() {} }) },
  panels: { handle: () => ({ dispose() {} }), post() {} },
  storage: { get: async () => null, set: async () => undefined },
  settings: { get: async () => null },
  log() {},
};

const dshRefusal = "Agent dsh only supports --model and --effort in Chat mode. Switch dsh to Chat mode (or pass --surface chat), or omit --model.";
const zcodeRefusal = "Agent zcode does not support launch-time model selection. Omit --model to run the model from its own config.";
const chatRefusal = "This agent can't open as a chat here.";

/** A launch that answers like Orca: refusals are errors, anything else starts a chat or a terminal. */
function launchOrca(refuse: (args: string[]) => string | null) {
  const adapter = new OrcaAdapter(worker);
  const calls: string[][] = [];
  vi.spyOn(adapter, "runCli").mockImplementation((async (args: string[]) => {
    calls.push(args);
    const message = refuse(args);
    if (message) throw new Error(message);
    const chat = args.includes("chat");
    return { outcome: { kind: chat ? "structured" : "terminal", handle: chat ? "structured-agent-session-1" : "term_1" } };
  }) as never);
  return { adapter, calls };
}

describe("launch refusals", () => {
  it("knows the three refusals: as a chat, a model it can't pass, and dsh's model only in chat", () => {
    expect(launchRefusal(chatRefusal)).toBe("chat");
    expect(launchRefusal(zcodeRefusal)).toBe("model");
    expect(launchRefusal(dshRefusal)).toBe("model-chat");
    expect(launchRefusal("something else")).toBeNull();
  });

  it("starts dsh as a chat when that is the only surface that takes its model", async () => {
    const { adapter, calls } = launchOrca((args) => (args.includes("--model") && args.includes("terminal") ? dshRefusal : null));
    const started = await adapter.launch({ path: "/repo", agent: "dsh", model: "deepseek-v4-flash", prompt: "[ensemble:L00000001]\nthe task", chatPrompt: "the chat task", surface: "terminal" });
    expect(calls[0]).toContain("terminal");
    expect(calls[1]).toContain("chat");
    expect(calls[1]).toContain("--model");
    // The chat gets the chat's prompt: the launch marker means nothing there.
    expect(calls[1]).toContain("the chat task");
    expect(calls[1]).not.toContain("[ensemble:L00000001]\nthe task");
    expect(started.surface).toBe("chat");
    expect(started.note).toBe("chat");
  });

  it("reports dsh's refusal when no chat prompt is available", async () => {
    const { adapter, calls } = launchOrca(() => dshRefusal);
    await expect(adapter.launch({ path: "/repo", agent: "dsh", model: "deepseek-v4-flash", prompt: "the task" })).rejects.toMatchObject({ reason: "model-chat" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("deepseek-v4-flash");
  });

  it("reports zcode's refusal without trying its default", async () => {
    const { adapter, calls } = launchOrca((args) => (args.includes("--model") ? zcodeRefusal : null));
    await expect(adapter.launch({ path: "/repo", agent: "zcode", model: "glm-5.4", effort: "high", prompt: "the task" })).rejects.toMatchObject({ reason: "model" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("glm-5.4");
  });

  it("reports the chat refusal for dsh instead of trying an unselected model", async () => {
    const { adapter, calls } = launchOrca((args) => args.includes("terminal") ? dshRefusal : chatRefusal);
    await expect(adapter.launch({ path: "/repo", agent: "dsh", model: "deepseek-v4-flash", prompt: "the task", chatPrompt: "chat task" })).rejects.toMatchObject({ reason: "chat" });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("deepseek-v4-flash");
  });

  it("keeps a chat refusal for the caller, which retries in a terminal", async () => {
    const { adapter } = launchOrca((args) => (args.includes("chat") ? chatRefusal : null));
    await expect(adapter.launch({ path: "/repo", agent: "claude", prompt: "x", surface: "chat" })).rejects.toMatchObject({ reason: "chat" });
  });

  it("recognizes opencode2 and empty-catalog model refusals", () => {
    expect(launchRefusal("Agent opencode2 does not support --model at launch.")).toBe("model");
    expect(launchRefusal("Model protei/qwen is not available: model catalog is empty.")).toBe("model");
    expect(launchRefusal("Unknown model protei/qwen for agent opencode.", "model_not_found")).toBe("model");
  });

  it("retries opencode with the same model without effort when effort is refused", async () => {
    const { adapter, calls } = launchOrca((args) => (args.includes("--effort") ? "Agent opencode model protei/qwen does not support effort xhigh." : null));
    const started = await adapter.launch({ path: "/repo", agent: "opencode", model: "protei/qwen", effort: "xhigh", prompt: "the task" });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("--model");
    expect(calls[1]).toContain("protei/qwen");
    expect(calls[1]).not.toContain("--effort");
    expect(started.note).toBe("effort");
  });

  it("reports an unavailable model without switching providers", async () => {
    const { adapter, calls } = launchOrca((args) => (args.includes("--model") ? "Model protei/qwen is not available: model catalog is empty." : null));
    await expect(adapter.launch({ path: "/repo", agent: "opencode", model: "protei/qwen", effort: "high", prompt: "the task" })).rejects.toMatchObject({ reason: "model" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("protei/qwen");
  });

  it("passes the explicitly selected OpenCode 2 model to Orca", async () => {
    const refusal = "Agent opencode2 does not support --model at launch.";
    const { adapter, calls } = launchOrca((args) => (args.includes("--model") ? refusal : null));
    await expect(adapter.launch({ path: "/repo", agent: "opencode2", model: "protei/qwen", effort: "high", prompt: "[ensemble:L0000ABCD]\nthe task", surface: "terminal" })).rejects.toMatchObject({ reason: "model" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("protei/qwen");
  });

  it("preserves the explicit model when creating a worktree", async () => {
    const { adapter, calls } = launchOrca((args) => (args.includes("--model") ? zcodeRefusal : null));
    await expect(adapter.createWorkspace({ projectPath: "/repo", name: "work", agent: "zcode", model: "glm-5.4", prompt: "the task" })).rejects.toMatchObject({ reason: "model" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("glm-5.4");
  });

  it("uses the host default when the model is omitted", async () => {
    const { adapter, calls } = launchOrca(() => null);
    await expect(adapter.launch({ path: "/repo", agent: "zcode", prompt: "the task" })).resolves.toMatchObject({ note: null });
    expect(calls).toHaveLength(1);
    expect(calls[0]).not.toContain("--model");
  });
  it("refuses a named OpenCode profile before calling Orca or sending a prompt", async () => {
    const { adapter, calls } = launchOrca(() => null);
    const input = { agent: "opencode2", openCodeAgent: "review", prompt: "the task" };
    await expect(adapter.launch({ ...input, path: "/repo" })).rejects.toBeInstanceOf(UnsupportedOpenCodeProfile);
    await expect(adapter.createWorkspace({ ...input, projectPath: "/repo", name: "work" })).rejects.toBeInstanceOf(UnsupportedOpenCodeProfile);
    expect(calls).toHaveLength(0);
  });

  it("recovers a pending assignment through an Orca prompt hook only once", async () => {
    const marker = "[ensemble:L0000ABCD]";
    const pending = { id: "L0000ABCD", kind: "member", prompt: "the task", systemPrompt: "standing instructions", createdAt: new Date().toISOString() };
    let unclaimed = true;
    const store = { takeLaunch: () => { if (!unclaimed) return undefined; unclaimed = false; return pending; }, lead: () => null, member: () => null };
    const deps = { orca: worker, store: store as unknown as HookDeps["store"], pluginRoot: "/ensemble", socket: "/socket", nodeBin: "node", settings: async () => ({ directive: false, defaultTeam: "", language: "en" as const }), locale: () => "en" };
    const event = { agent: "codex", terminalId: "term_1", prompt: marker, inputKind: "launch" };
    await expect(onAgentPrompt(deps, event, async () => null)).resolves.toMatchObject({ prompt: "standing instructions\n\nthe task" });
    await expect(onAgentPrompt(deps, event, async () => null)).resolves.toBeNull();
  });

  it.runIf(process.platform !== "win32")("sends a fallback prompt only once when delivery cannot be confirmed", async () => {
    const adapter = new OrcaAdapter(worker);
    adapter.pendingLaunch = () => true;
    adapter.consumePendingLaunch = () => ({ prompt: "the task" });
    const call = vi.spyOn(adapter, "runCli").mockImplementation((async (args: string[]) => {
      if (args[0] === "agent") return { outcome: { kind: "terminal", handle: "term_1" } };
      if (args[1] === "wait") return { wait: { satisfied: true } };
      throw new Error("transport response lost");
    }) as never);

    await expect(adapter.launch({ path: "/repo", agent: "codex", prompt: "[ensemble:L0000ABCD]\nthe task" }))
      .resolves.toMatchObject({ note: "prompt-undelivered" });
    const submissions = call.mock.calls.filter(([args]) => args[0] === "terminal" && args[1] === "send");
    expect(submissions).toHaveLength(1);
    expect(submissions[0]![0]).toContain("the task");
  });

});

describe("the agents a host has", () => {
  it("reads `orca agent installed`, keeping its ids, and caches them", async () => {
    const adapter = new OrcaAdapter(worker);
    const run = vi.spyOn(adapter, "runCli").mockResolvedValue({ agents: [{ id: "claude" }, { id: "dsh" }, { id: "zcode" }] } as never);
    expect(await adapter.installedAgents()).toEqual(["claude", "dsh", "zcode"]);
    expect(await adapter.installedAgents()).toEqual(["claude", "dsh", "zcode"]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0]![0]).toEqual(["agent", "installed"]);
  });

  it("answers null when the CLI can't list them, so suggestions fall back to the built-in list", async () => {
    const adapter = new OrcaAdapter(worker);
    vi.spyOn(adapter, "runCli").mockRejectedValue(new Error("no CLI"));
    expect(await adapter.installedAgents()).toBeNull();
  });

  it("gives the planner the host's agents when it has them", () => {
    expect(plannerPrompt("goal", "team.json", "en", ["claude", "antigravity", "dsh"])).toContain("for a in claude antigravity dsh;");
    expect(plannerPrompt("goal", "team.json", "en")).toContain("for a in claude claude-agent-teams codex");
  });
});
