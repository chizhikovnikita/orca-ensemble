import { translator, type CatalogueShape, type UiLanguage } from "./locale";

const en = {
  status: {
    team: "Teams",
    active: "Teams {{count}}",
    working: "{{count}} working",
    confirm: "{{count}} to confirm",
    tooltip: "Ensemble: open the panel",
  },
  command: {
    noRun: "No team run yet.",
    installed: "Installed {{path}}. Other agents and shells can run `orca-ensemble help` to drive teams (with ~/.local/bin on the PATH, or by its full path).",
    installFailed: "Could not install the command: {{error}}",
    startHere: "Pick a team in the Ensemble panel on the right and start. You can also begin a new agent's first prompt with @team.",
  },
  error: {
    noCli: "The orca CLI was not found (it is neither beside Orca nor named by ORCA_CLI_COMMAND, ORCA_CLI_BIN_DIR or PATH), so members can't be started or messaged in the background.",
    wsl: "Agent teams can't run in a WSL workspace yet: its agents can't reach the plugin. Pick a Windows workspace.",
    noWorkspace: "Pick a workspace or a project.",
    teamFile: "The team file {{file}} could not be read.",
    preset: "The preset was not found.",
    gone: "That session is gone.",
    locked: "This session is locked to {{mode}} mode.",
    noRun: "The run was not found.",
    openReport: "Orca could not open the run report.",
    checkout: "That checkout is not a workspace in Orca.",
    planner: "Choose a planner agent first.",
    workspaceWithoutLead: "Orca created the workspace but did not start the lead.",
    noAgent: "Orca did not start {{agent}}.",
    profileUnsupported: 'This Orca launch cannot safely select the OpenCode 2 profile "{{profile}}".',
  },
  launch: {
    undelivered: "Orca could not confirm delivery to {{agent}}. Check the terminal before resending.",
    chat: "{{agent}}: this agent takes a model only as a chat; it was started as one.",
    effort: "{{agent}}: this agent doesn't take that effort at launch; it runs its own default effort.",
  },
  mode: { team: "team", delegation: "delegation", swarm: "swarm" },
} as const;

const zh = {
  status: { team: "团队", active: "团队 {{count}}", working: "{{count}} 工作中", confirm: "{{count}} 待确认", tooltip: "智能体团队：打开面板" },
  command: {
    noRun: "还没有团队运行。",
    installed: "已安装 {{path}}。其他 agent 或终端可以运行 `orca-ensemble help` 来驱动团队（需要 ~/.local/bin 在 PATH 上，否则用完整路径）。",
    installFailed: "安装失败：{{error}}",
    startHere: "在右侧「智能体团队」面板里选择团队并开始。也可以在新 agent 的第一条消息开头写 @team。",
  },
  error: {
    noCli: "找不到 orca CLI（Orca 所在目录以及 ORCA_CLI_COMMAND、ORCA_CLI_BIN_DIR 和 PATH 均未找到），无法在后台启动成员或发送消息。",
    wsl: "智能体团队暂时无法在 WSL 工作区运行，因为智能体无法连接插件。请选择 Windows 工作区。",
    noWorkspace: "请选择工作区或项目。",
    teamFile: "无法读取团队文件 {{file}}。",
    preset: "找不到预设。",
    gone: "该会话已不存在。",
    locked: "本会话已锁定为{{mode}}模式。",
    noRun: "找不到该运行。",
    openReport: "Orca 无法打开运行报告。",
    checkout: "此检出目录不是 Orca 的工作区。",
    planner: "请先选择规划智能体。",
    workspaceWithoutLead: "Orca 创建了工作区，但没有启动协调器。",
    noAgent: "Orca 没有启动 {{agent}}。",
    profileUnsupported: "Orca 无法在此次启动中安全选择 OpenCode 2 配置「{{profile}}」。",
  },
  launch: {
    undelivered: "Orca 无法确认任务已送达 {{agent}}。重新发送前请检查终端。",
    chat: "{{agent}}：这个智能体只有以聊天方式运行才接收模型，已按聊天启动。",
    effort: "{{agent}}：这个智能体不接受所指定的推理强度，改用它自己的默认强度。",
  },
  mode: { team: "团队", delegation: "委派", swarm: "蜂群" },
} satisfies CatalogueShape<typeof en>;

const ru = {
  status: {
    team: "Команды", active: "Команды: {{count}}", working: "в работе: {{count}}",
    confirm: "ждут подтверждения: {{count}}", tooltip: "Открыть панель Ensemble",
  },
  command: {
    noRun: "Запусков команды пока нет.",
    installed: "Команда установлена в {{path}}. В терминале или другом агенте используйте `orca-ensemble help`. Добавьте ~/.local/bin в PATH или укажите полный путь.",
    installFailed: "Не удалось установить команду: {{error}}",
    startHere: "Выберите команду на правой панели Ensemble и запустите её. Для запуска также можно начать первое сообщение новому агенту с @team.",
  },
  error: {
    noCli: "Не удалось найти orca CLI рядом с Orca, через ORCA_CLI_COMMAND, ORCA_CLI_BIN_DIR или PATH. Фоновый запуск исполнителей и отправка сообщений недоступны.",
    wsl: "Агенты в рабочей области WSL не могут подключиться к плагину. Выберите рабочую область Windows.",
    noWorkspace: "Выберите рабочую область или проект.",
    teamFile: "Не удалось прочитать файл команды {{file}}.",
    preset: "Шаблон не найден.",
    gone: "Сессия больше недоступна.",
    locked: "Для этой сессии зафиксирован режим «{{mode}}».",
    noRun: "Запуск не найден.",
    openReport: "Orca не удалось открыть отчёт о запуске.",
    checkout: "Этот каталог не открыт в Orca как рабочая область.",
    planner: "Сначала выберите агента для проектирования команды.",
    workspaceWithoutLead: "Orca создала рабочую область, но координатор не запущен.",
    noAgent: "Orca не удалось запустить {{agent}}.",
    profileUnsupported: "При этом запуске Orca не может безопасно выбрать профиль OpenCode 2 «{{profile}}».",
  },
  launch: {
    undelivered: "Orca не подтвердила доставку поручения агенту {{agent}}. Проверьте терминал перед повторной отправкой.",
    chat: "{{agent}} принимает модель только в режиме чата. Агент запущен в чате.",
    effort: "{{agent}} не поддерживает заданный уровень рассуждений при запуске. Используется уровень по умолчанию.",
  },
  mode: { team: "команда", delegation: "делегирование", swarm: "передача задач" },
} satisfies CatalogueShape<typeof en>;

const zhHant = {
  status: { team: "團隊", active: "團隊 {{count}}", working: "{{count}} 工作中", confirm: "{{count}} 待確認", tooltip: "代理團隊：開啟面板" },
  command: {
    noRun: "還沒有團隊執行。",
    installed: "已安裝 {{path}}。其他代理或終端可執行 `orca-ensemble help`。若 ~/.local/bin 不在 PATH，請使用完整路徑。",
    installFailed: "安裝失敗：{{error}}",
    startHere: "在右側 Ensemble 面板選擇團隊並開始，或在新代理的第一則訊息開頭輸入 @team。",
  },
  error: {
    noCli: "找不到 Orca CLI，無法在背景啟動成員或傳送訊息。",
    wsl: "代理團隊無法在 WSL 工作區執行。請選擇 Windows 工作區。",
    noWorkspace: "請選擇工作區或專案。",
    teamFile: "無法讀取團隊檔案 {{file}}。",
    preset: "找不到預設組態。",
    gone: "該工作階段已結束。",
    locked: "本工作階段已鎖定為 {{mode}} 模式。",
    noRun: "找不到該次執行。",
    openReport: "Orca 無法開啟執行報告。",
    checkout: "該目錄不是 Orca 的工作區。",
    planner: "請先選擇規劃代理。",
    workspaceWithoutLead: "Orca 已建立工作區，但未啟動協調者。",
    noAgent: "Orca 未啟動 {{agent}}。",
    profileUnsupported: "Orca 無法在這次啟動中安全選擇 OpenCode 2 設定檔「{{profile}}」。",
  },
  launch: {
    undelivered: "Orca 無法確認任務已送達 {{agent}}。重新傳送前請檢查終端機。",
    chat: "{{agent}}：這個代理只有以聊天方式執行才接收模型，已按聊天啟動。",
    effort: "{{agent}}：這個代理不接受所指定的推理強度，改用它自己的預設強度。",
  },
  mode: { team: "團隊", delegation: "委派", swarm: "蜂群" },
} satisfies CatalogueShape<typeof en>;

const catalogues = { en, ru, zh, "zh-Hant": zhHant };
export const presentation = (language: UiLanguage) => translator(catalogues, language);
export const englishPresentation = presentation("en");

const fixedErrors = Object.entries(en.error).filter(([, text]) => !text.includes("{{"));

/** Translate Ensemble diagnostics at the presentation boundary, retaining host/OS diagnostics and API literals. */
export function presentError(message: string, language: UiLanguage): string {
  const local = presentation(language);
  const known = fixedErrors.find(([, text]) => text === message);
  if (known) return local(`error.${known[0] as keyof typeof en.error}`);
  const file = /^The team file (.+) could not be read\.$/s.exec(message)?.[1];
  if (file) return local("error.teamFile", { file });
  const agent = /^Orca did not start (.+)\.$/s.exec(message)?.[1];
  if (agent) return local("error.noAgent", { agent });
  const profile = /^This Orca launch cannot safely select the OpenCode 2 profile "(.+)"\.$/s.exec(message)?.[1];
  if (profile) return local("error.profileUnsupported", { profile });
  const locked = /^This session is locked to (team|delegation|swarm) mode\.$/.exec(message)?.[1]
    ?? ({ "本会话已锁定为团队模式。": "team", "本会话已锁定为委派模式。": "delegation" } as const)[message as "本会话已锁定为团队模式。" | "本会话已锁定为委派模式。"];
  if (locked === "team" || locked === "delegation" || locked === "swarm") return local("error.locked", { mode: local(`mode.${locked}`) });
  return message;
}

export function statusText(language: UiLanguage, active: number, working: number, briefs: number): string {
  const local = presentation(language);
  return [
    active ? local("status.active", { count: active }) : local("status.team"),
    active ? local("status.working", { count: working }) : null,
    briefs ? local("status.confirm", { count: briefs }) : null,
  ].filter(Boolean).join(" · ");
}
