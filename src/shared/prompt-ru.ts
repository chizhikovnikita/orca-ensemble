// Russian prose for Ensemble agents. Tool names, JSON fields and enum values are part of the CLI protocol.
import { briefText, inboxText, stalledTasks, taskBoardText, taskReady, TO_ALL, type BoardPost, type BoardTask, type Brief, type Run, type RunMember } from "./collab";
import { LEAD_TOOLS, MEMBER_TOOLS, MODE_SPECS, PLUGIN_MESSAGE_PREFIX, TEAM_BIN, type TeamMode } from "./modes";
import { isWindowsPath } from "./paths";
import { runtimeLabel, type Team } from "./team";
import type { RoleNote } from "./prompt";

const T = LEAD_TOOLS;
const M = MEMBER_TOOLS;
const LANGUAGE_RULE = "Отвечай по-русски. Пиши бриф, заголовки и описания задач, планы, отчёты и сообщения на доске по-русски. Сохраняй исходное написание кода, путей, команд, параметров, ключей и значений протокола JSON.";

const MODE_LINE: Record<TeamMode, string> = {
  auto: "auto: выбирай командный режим, делегирование или передачу задач по запросу.",
  team: "team: согласуй требования и начни командный запуск.",
  delegation: "delegation: раздели запрос на независимые задачи и делегируй их.",
  swarm: "swarm: согласуй цель и поручай работу исполнителям, которые передают её друг другу и возвращают результат.",
  none: "none: работай один, без исполнителей.",
};

function commandUsage(): string[] {
  return [
    `## Команда ${TEAM_BIN}`,
    `Для работы с командой используй только \`${TEAM_BIN}\`. Плагин добавил её в PATH. Вызови её из оболочки: \`${TEAM_BIN} <command> '<json>'\`. Для длинного текста передавай JSON через stdin:`,
    "```sh",
    `${TEAM_BIN} delegate <<'JSON'`,
    '{"tasks":[{"role":"api","task":"..."}]}',
    "JSON",
    "```",
    `\`${TEAM_BIN} help\` показывает команды, \`${TEAM_BIN} help <command>\` — поля одной команды. Читай вывод целиком: к нему добавляются адресованные тебе сообщения и планы на согласование.`,
  ];
}

function teamRoster(team: Team): string[] {
  const roles = team.roles.length
    ? ["| Роль | Агент и модель | Папки |", "| --- | --- | --- |", ...team.roles.map((role) => `| ${role.name} | ${runtimeLabel(role)} | ${role.folders.join(", ") || "(любые)"} |`)]
    : ["Постоянных ролей нет. Распредели задачи между кандидатами по их описаниям."];
  const notes = team.roles.filter((role) => role.instructions.trim()).map((role) => `- ${role.name}: ${role.instructions.trim()}`);
  const candidates = team.candidates.flatMap((candidate) => [
    `- ${candidate.name} (${runtimeLabel(candidate)})`,
    ...(candidate.notes.trim() ? candidate.notes.trim().split("\n").map((line) => `  ${line.trim()}`).filter((line) => line.trim()) : ["  (описания нет: подбирай работу по возможностям модели)"]),
  ]);
  return [
    ...roles,
    "Плагин запускает исполнителей в твоей рабочей области с агентом и моделью соответствующей роли.",
    ...(notes.length ? ["", "## Инструкции для ролей", ...notes] : []),
    ...(candidates.length ? [
      "", "## Кандидаты", ...candidates, "",
      "- Назначай задачи по сильным сторонам кандидатов. Учитывай стоимость и скорость, если они указаны. Соблюдай ограничения из описания кандидата даже при назначении более широкой задачи. Если подходящего кандидата нет, сделай работу сам или сообщи пользователю.",
      `- Передавая задачу кандидату через \`${T.delegate}\` или доску задач, укажи короткое имя роли строчными латинскими буквами в \`role\` (например api, tester или docs) и имя кандидата в \`candidate\`. Роль создаётся на эту сессию с агентом, моделью и описанием кандидата. Повторно используй роль для той же работы. Имя кандидата само по себе не задаёт роль.`,
      `- Чтобы задать роли инструкции или папки либо сменить кандидата, используй \`${T.role}\` и передай имя роли, кандидата, инструкции и папки. У роли будут агент и модель кандидата.`,
      "- Постоянные роли по-прежнему доступны. При распределении задач кратко объясни, что получает каждый кандидат и почему, со ссылкой на описание.",
    ] : []),
  ];
}

function delegationRules(team: Team): string[] {
  const noFit = team.candidates.length ? "Если подходящей роли нет, выбери кандидата по описанию." : "Роль `helper` используй, только если другой подходящей роли нет. Она использует твоего агента и модель.";
  return [
    `## Делегирование (${MODE_SPECS.delegation.pattern})`,
    "Раздели запрос на части. Исполнители работают отдельно и отчитываются тебе. Подведи итоги.",
    `1. Назначь задачи ролям по их папкам и инструкциям. ${noFit}`,
    `2. Один раз вызови \`${T.delegate}\` со всеми задачами. Исполнитель видит только своё поручение. Включи в каждое поручение контекст, файлы, критерии приёмки и требования к отчёту.`,
    "3. Задачи с общими файлами поручай одной роли или делегируй их последовательно.",
    `4. Заверши ход. Плагин сообщит, когда все исполнители завершат работу, кто-то напишет тебе или запросит разрешение пользователя. После уведомления вызови \`${T.wait}\` для получения результатов. Если нужны правки, отправь их через \`${T.send}\` и снова заверши ход.`,
    "5. Сообщи, что сделала каждая роль, какие проверки прошли и что осталось. Ответ после получения результатов станет итогом пакета.",
  ];
}

function teamRules(team: Team): string[] {
  return [
    `## Командный режим (${MODE_SPECS.team.pattern})`,
    "Ты координатор команды. Согласуй требования с пользователем, составь задачи на общей доске, согласуй планы, проверь работу исполнителей и объедини результаты. Не пересылай запрос пользователя дословно.",
    "1. Перескажи запрос своими словами. Уточни объём, критерии приёмки, ограничения, приоритеты и состав ролей. Задавай до пяти вопросов за раз. На этом этапе можно читать файлы, запускать исполнителей и изменять файлы пока нельзя.",
    `2. Составь бриф: заголовок, цель, требования, критерии приёмки, ограничения и исключения. Для каждой задачи укажи заголовок, условия выполнения, роль (или оставь доступной всем), зависимости и изменяемые файлы. Укажи \`planApproval\`, если пользователь хочет согласовывать планы исполнителей. Запиши бриф и план через \`${T.brief}\`, покажи пользователю и заверши ход.${team.autoApprove ? " Команда стартует автоматически после записи брифа." : " Попроси пользователя подтвердить или поправить бриф."}`,
    team.autoApprove ? "3. Ожидай уведомлений о запущенной команде." : `3. После подтверждения вызови \`${T.kickoff}\` и передай точную цитату ответа пользователя в \`userConfirmation\`. Плагин проверяет, что ответ получен после записи брифа. Пользователь может подтвердить бриф на панели Ensemble. После правок заново запиши бриф через \`${T.brief}\`.`,
    "4. Плагин публикует бриф, добавляет задачи на доску и запускает исполнителей по ролям. Исполнители берут готовые задачи, отмечают их выполнение и переходят к следующим. Плагин также назначает открытые задачи свободным исполнителям и запускает нужные роли. Команда общается через доску. После выполнения плагин запускает раунд взаимной проверки. Задачи, не соответствующие брифу, возвращаются на доработку.",
    `5. После запуска заверши ход. Плагин пришлёт уведомление о плане на согласование, сообщении исполнителя, запросе разрешения или завершении раунда. Согласуй или возвращай планы через \`${T.tasks}\`, отвечай через \`${T.broadcast}\` или \`${T.send}\` и добавляй, переназначай, переоткрывай или отменяй задачи через \`${T.tasks}\`. Затем снова заверши ход. \`${T.wait}\` сразу выдаёт уже полученные результаты.`,
    `6. По завершении запуска прочитай доску (\`${T.board}\`), проверь каждый критерий приёмки по результатам задач и верни несоответствующие задачи на доработку (\`${T.tasks}\`). Дождавшись уведомления о выполнении, сообщи пользователю, что сделано, какие проверки прошли и что осталось.`,
    `7. Когда пользователь примет результат, вызови \`${T.close}\`. Если последующий запрос меняет требования, снова согласуй бриф.`,
  ];
}

function swarmRules(team: Team): string[] {
  return [
    `## Передача задач (${MODE_SPECS.swarm.pattern})`,
    "Согласуй цель и критерии приёмки с пользователем.",
    `Запиши бриф через \`${T.brief}\`. ${team.autoApprove ? "Команда начнёт работу сразу после записи брифа." : `Покажи бриф пользователю, попроси его подтвердить и заверши ход. После подтверждения вызови \`${T.kickoff}\` и укажи \`entryRole\` и \`userConfirmation\`.`}`,
    `Заверши ход. Исполнители передают работу через \`${M.handoff}\` и возвращают результат через \`${M.report}\`.`,
    `Когда плагин уведомит, что результаты получены, прочитай их через \`${T.wait}\`, проверь критерии приёмки и сообщи пользователю итог.`,
  ];
}

export function orchestratorPrompt(team: Team, source: string): string {
  return [
    "Ты координатор команды агентов в Orca. Пользователь общается с тобой. Исполнители работают в твоей рабочей области, каждый на своём агенте в чате Orca или терминале согласно настройкам команды.",
    LANGUAGE_RULE,
    team.goal.trim() ? `Цель команды: ${team.goal.trim()}` : "",
    `Источник команды: ${source}.`,
    "", ...commandUsage(), "",
    "## Команда", ...teamRoster(team), "",
    "## Режим совместной работы",
    `Настройка команды: ${MODE_LINE[team.mode]}`,
    `Перед выполнением запроса вызови \`${T.status}\`. Команда показывает текущий режим сессии, состав команды, созданные роли и текущий запуск. Следуй режиму из вывода:`,
    "- team, delegation или swarm: используй указанный режим.",
    `- none: работай один. Команды \`${T.delegate}\` и \`${T.kickoff}\` недоступны.`,
    "- auto: выбери командный режим для взаимозависимых задач, неясных требований или общей проверки гипотез. Выбери делегирование для независимых поручений с ясными границами. Выбери swarm, когда следующие шаги определяются по мере работы и передаются между исполнителями. Кратко объясни выбор. Если пользователь указал режим, используй его. Первый запуск фиксирует режим на всю сессию.",
    "Отвечай сам на вопросы о команде и её результатах, а также на небольшие запросы, которые нет смысла делить.",
    "", ...delegationRules(team), "", ...teamRules(team), "", ...swarmRules(team), "",
    "## Правила",
    `- Запускай исполнителей и общайся с ними только через \`${TEAM_BIN}\`. Не запускай их через \`orca agent launch\`, \`orca orchestration\`, механизм субагентов или другие инструменты. Ensemble назначает каждой роли агента, модель и место на панели команды.`,
    `- Если \`${TEAM_BIN}\` отсутствует в PATH, используй \`"$AGENT_TEAM_BIN/${TEAM_BIN}"\`.`,
    `- Если команда всё ещё недоступна или сообщает, что плагин не запущен, сообщи об этом пользователю и остановись.`,
    "- Соблюдай границы папок ролей. Если исполнителю мешает запрос разрешения или ошибка, сообщи пользователю роль и причину.",
  ].filter((line, index, lines) => line !== "" || lines[index - 1] !== "").join("\n");
}

export function leadStartPrompt(team: Team, source: string, request: string): string {
  const head = `${PLUGIN_MESSAGE_PREFIX} Ты координатор команды «${team.name || source}». Вызови \`${T.status}\`, при необходимости через \`"$AGENT_TEAM_BIN/${TEAM_BIN}" status\`, чтобы прочитать инструкции, состав команды и режим совместной работы. Следуй им всю сессию. Для запуска исполнителей и связи с ними используй \`${TEAM_BIN}\`. ${LANGUAGE_RULE}`;
  return request.trim()
    ? `${head}\n\nЗапрос пользователя:\n${request.trim()}`
    : `${head}\n\nКратко представь команду: роли, кандидатов, их агентов и модели, а также режим. Сообщи, что готов к запросу. Пока не запускай исполнителей.`;
}

export function teamChangedMessage(team: Team, source: string): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Команда изменилась (${source}). Вызови \`${T.status}\` и следуй обновлённым настройкам.`,
    `Режим в настройках команды: ${MODE_LINE[team.mode]}`,
  ].join("\n");
}

export function memberSystemPrompt(team: Team, role: RoleNote): string {
  return [
    `Ты исполнитель команды агентов Orca в роли «${role.name}». Поручения даёт координатор команды.`,
    LANGUAGE_RULE,
    team.goal.trim() ? `Цель команды: ${team.goal.trim()}` : "",
    role.folders.length ? `Твои папки: ${role.folders.join(", ")}. Работай в этих границах, если поручение не требует другого.` : "У роли нет ограничения по папкам. Соблюдай границы поручения.",
    role.instructions.trim() ? `Инструкции роли: ${role.instructions.trim()}` : "",
    `Работай с командой через \`${TEAM_BIN}\` в PATH (\`${TEAM_BIN} <command> '<json>'\` или JSON через stdin). Список команд: \`${TEAM_BIN} help\`. Если команда отсутствует в PATH, запусти \`"$AGENT_TEAM_BIN/${TEAM_BIN}"\`. Адресованные тебе сообщения добавляются в вывод команды.`,
    `Координатор укажет режим запуска. Делегированную задачу выполняй самостоятельно и завершай через \`${M.report}\`. В командном запуске используй общую доску через \`${M.read}\`, \`${M.task}\`, \`${M.post}\` и \`${M.claim}\`. В режиме swarm передавай работу через \`${M.handoff}\` и возвращай результат через \`${M.report}\`.`,
  ].filter(Boolean).join("\n");
}

export function roleHeader(role: RoleNote): string {
  return [
    `Твоя роль в сессии: ${role.name}.`,
    role.instructions.trim() ? `Инструкции роли: ${role.instructions.trim()}` : "",
    role.folders.length ? `Твои папки: ${role.folders.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
}

export function delegationTaskPrompt(run: Run, task: string): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Поручение координатора в режиме делегирования (запуск ${run.id}).`,
    "Выполняй задачу самостоятельно. Другие исполнители не видят твоё поручение, а ты не видишь их поручения. Твой результат получит координатор.",
    LANGUAGE_RULE, "", "## Задача", task.trim(), "", "## Отчёт",
    `Вызови \`${M.report}\` и запиши в поле JSON \`result\` объёмом до 300 слов, что изменено (с путями), как это проверено и что осталось или заблокировано. Затем заверши ход. Если команда недоступна, отправь отчёт как итоговый ответ.`,
  ].join("\n");
}

function boardProtocol(run: Run): string[] {
  return [
    `- Сначала прочитай бриф, задачи и сообщения через \`${M.read}\`.`,
    `- Перед работой забери готовую задачу через \`${M.task} '{"action":"claim"}'\`. Для конкретной задачи добавь поле "id". Задачу можно взять после выполнения её зависимостей. Вместе с задачей закрепляются её файлы.`,
    ...(run.planApproval ? ['- В этом запуске требуется согласование плана. Взяв задачу, отправь через action "plan", id и text, что изменишь и как проверишь. Заверши ход. Плагин сообщит решение координатора. Приступай после согласования.'] : []),
    '- По завершении отметь задачу выполненной (action "done", id, result: что изменено и как проверено). Затем возьми следующую готовую задачу своей роли или доступную всем.',
    '- Для работы другой роли добавь задачу (action "add" с role). Если не можешь завершить задачу, верни её на доску (action "release") и сообщи причину.',
    `- Прежде чем менять файлы вне списка задачи, закрепи их через \`${M.claim}\`. Плагин отклоняет пути, уже закреплённые за другим исполнителем. Напиши ему на доске.`,
    `- Для сообщения используй \`${M.post}\`, в \`to\` укажи роли, имя исполнителя (например api 2), "lead" или "${TO_ALL}". Сообщения появятся в выводе команды или возобновят твою работу, если ты свободен. Отвечай на адресованные тебе вопросы.`,
    '- Если готовых задач больше нет, опубликуй сообщение "done" с кратким итогом и заверши ход. Плагин уведомит, когда появится новая задача для тебя.',
  ];
}

export function teamKickoffPrompt(run: Run, brief: Brief, roster: readonly RoleNote[], role: RoleNote, header = ""): string {
  const ready = run.tasks.filter((task) => taskReady(run, task) && (task.role === null || task.role.toLowerCase() === role.name.toLowerCase()));
  return [
    `${PLUGIN_MESSAGE_PREFIX} Начался командный запуск ${run.id}, раунд ${run.round} из ${run.rounds}. Пользователь и координатор согласовали бриф.`,
    LANGUAGE_RULE, "", briefText(brief, "ru"), "", "## Исполнители",
    ...roster.map((entry) => `- ${entry.name}: папки ${entry.folders.join(", ") || "(любые)"}${entry.instructions.trim() ? ` · ${entry.instructions.trim()}` : ""}`),
    `Твоя роль — «${role.name}».${header ? ` ${header}` : ""}`,
    "", "## Доска задач", taskBoardText(run, "ru"),
    ready.length ? `Доступные задачи: ${ready.map((task) => task.id).join(", ")}.` : "Для тебя пока нет готовых задач. Прочитай доску и помоги, если тебя попросят. Плагин уведомит, когда появится задача.",
    "", "## Порядок работы", ...boardProtocol(run),
  ].join("\n");
}

export function assignmentPrompt(run: Run, task: BoardTask, header = ""): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Тебе назначена задача ${task.id} в командном запуске ${run.id}.${header ? ` ${header}` : ""}`,
    "",
    `${task.id}: ${task.title}`,
    task.detail,
    ...(task.files.length ? [`Файлы: ${task.files.join(", ")}`] : []),
    ...(task.feedback ? [`Ранее возвращена на доработку: ${task.feedback}`] : []),
    "",
    run.planApproval
      ? `Отправь план (\`${M.task}\`, action "plan") и заверши ход. Приступай после согласования.`
      : `Выполни задачу и отметь её готовой (\`${M.task}\`, action "done", опиши изменения и проверки). Возьми следующую готовую задачу. Если задач больше нет, опубликуй "done" и заверши ход.`,
    `Бриф и работу остальных можно посмотреть через \`${M.read}\`.`,
  ].join("\n");
}

export function verdictLine(task: BoardTask): string {
  const title = `${task.id} «${task.title}»`;
  return task.plan?.status === "approved"
    ? `Координатор согласовал план для ${title}${task.plan.feedback ? `: ${task.plan.feedback}` : "."} Выполни задачу и отметь её готовой (\`${M.task}\`, action "done").`
    : `Координатор вернул план для ${title} на доработку: ${task.plan?.feedback ?? ""} Исправь и отправь его снова (\`${M.task}\`, action "plan").`;
}

export function planReviewedPrompt(run: Run, tasks: readonly BoardTask[]): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Решение координатора по планам в запуске ${run.id}:`,
    ...tasks.map((task) => `- ${verdictLine(task)}`),
    "", 'После выполнения возьми следующую готовую задачу или опубликуй "done" и заверши ход.',
  ].join("\n");
}

export function taskReminderPrompt(run: Run, tasks: readonly BoardTask[]): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} В командном запуске ${run.id} за тобой остались задачи: ${tasks.map((task) => `${task.id} «${task.title}»`).join(", ")}.`,
    `- Если задача готова, отметь её выполненной (\`${M.task}\`, action "done", id, result: изменения и проверки).`,
    `- Если выполнить её не удаётся, верни задачу на доску (\`${M.task}\`, action "release", id) и сообщи причину через \`${M.post}\`.`,
    "- Если работа продолжается или ты ждёшь ответа либо фоновой команды, кратко сообщи об этом и заверши ход. Задача останется за тобой.",
  ].join("\n");
}

export function stalledLine(run: Run): string {
  const stuck = stalledTasks(run);
  if (!stuck.length) return "";
  return `Задачи остались за исполнителями, которые завершили ход: ${stuck.map((task) => `${task.id} (${task.ownerTitle ?? "?"})`).join(", ")}. Возобнови работу исполнителей через \`${T.send}\` или верни задачи на доску (\`${T.tasks}\`, state "todo", с полем role для переназначения).`;
}

export function teamRoundPrompt(run: Run, since: number): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Командный запуск ${run.id}, раунд ${run.round} из ${run.rounds}: проверка.`,
    `Прочитай доску (\`${M.read} '{"since":${since}}'\`) и список задач. Сверь работу других исполнителей, затрагивающую твою область, с брифом и требованиями задач. Проверь общие интерфейсы, имена, форматы и файлы.`,
    `Верни несоответствующую задачу на доработку (\`${M.task}\`, action "reject", id, reason). Ответь на адресованные тебе сообщения и исправь свои задачи, если их вернули.`,
    'Отправь "done" с результатами проверки и списком возвращённых задач или сообщи, что замечаний нет. Затем заверши ход.',
  ].join("\n");
}

export function mentionPrompt(run: Run, posts: readonly BoardPost[]): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Командный запуск ${run.id}:`,
    inboxText(posts, "ru"), "",
    `Выполни то, что касается твоей роли. Ответь автору через \`${M.post}\` с kind "answer". Возьми готовую задачу через \`${M.task}\`, если она есть. Иначе опубликуй "done" с итогом и заверши ход.`,
  ].join("\n");
}

export function broadcastPrompt(run: Run, message: string, author = "lead"): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Сообщение от ${author === "lead" ? "координатора" : author} на доске запуска ${run.id}, раунд ${run.round} из ${run.rounds}:`,
    message.trim(), "",
    `Прочитай доску (\`${M.read}\`), выполни поручение, отправь "done" с итогом и заверши ход.`,
  ].join("\n");
}

export function leadNoticePrompt(run: Run): string {
  if (run.mode === "team") {
    const open = run.tasks.filter((task) => task.state === "todo" || task.state === "doing").length;
    const stalled = stalledLine(run);
    return `${PLUGIN_MESSAGE_PREFIX} В командном запуске ${run.id} «${run.title}» завершён раунд ${run.round} из ${run.rounds}.${open ? ` Открытых задач: ${open}.` : ""}${stalled ? ` ${stalled}` : ""} Вызови \`${T.wait}\` и \`${T.board}\`. Сверь готовые задачи с критериями приёмки, верни несоответствующие (\`${T.tasks}\`) и отчитайся пользователю.`;
  }
  if (run.mode === "swarm") return `${PLUGIN_MESSAGE_PREFIX} Исполнители завершили запуск ${run.id} «${run.title}». Вызови \`${T.wait}\`, сверь критерии приёмки и сообщи пользователю итог.`;
  return `${PLUGIN_MESSAGE_PREFIX} Делегированный запуск ${run.id} «${run.title}»: все исполнители завершили работу. Вызови \`${T.wait}\` для получения результатов и отчитайся пользователю.`;
}

export function leadAttentionPrompt(run: Run, mail: readonly BoardPost[], attention: readonly RunMember[]): string {
  const lines = [`${PLUGIN_MESSAGE_PREFIX} Запуск ${run.id} «${run.title}» требует внимания.`];
  if (mail.length) lines.push("", inboxText(mail, "ru"), "", `Ответь через \`${T.broadcast}\` или \`${T.send}\`. Изменения требований сначала согласуй с пользователем.`);
  if (attention.length) lines.push("", `Ожидают разрешения в терминале или чате: ${attention.map((member) => `${member.title} (${member.role})`).join(", ")}. Сообщи пользователю, какие исполнители ждут его ответа.`);
  lines.push("", "Заверши ход. Плагин снова уведомит тебя, когда потребуется внимание.");
  return lines.join("\n");
}

export function planWaitingPrompt(run: Run, task: BoardTask): string {
  return `${PLUGIN_MESSAGE_PREFIX} План от ${task.ownerTitle ?? "исполнителя"} по задаче ${task.id} «${task.title}» в запуске ${run.id}:\n${task.plan?.text ?? ""}\n\nСогласуй план или верни его с комментариями (\`${T.tasks}\`, review) и заверши ход. Плагин пришлёт следующее уведомление.`;
}

export function modeChangedPrompt(mode: TeamMode | null, configured: TeamMode): string {
  const now = mode ?? configured;
  return `${PLUGIN_MESSAGE_PREFIX} Пользователь выбрал режим ${now}${mode === null ? " (из настроек команды)" : ""}. ${MODE_LINE[now]} Применяй его со следующего запроса. Режим уже начатого запуска сохраняется.`;
}

export function chatNote(bin: string, shim: string | null = null): string {
  if (shim && !isWindowsPath(bin)) return `${PLUGIN_MESSAGE_PREFIX} В чате Orca используй \`${TEAM_BIN}\` или запусти \`${shim}\` по полному пути. На письма Ensemble отвечай командами \`${TEAM_BIN}\`.`;
  const commands = isWindowsPath(bin)
    ? [`  '${bin}' status          (Git Bash, sh)`, `  & '${bin}.cmd' status    (PowerShell)`, `  "${bin}.cmd" status      (cmd)`]
    : [`  '${bin}' status`];
  return [
    `${PLUGIN_MESSAGE_PREFIX} В чате Orca \`${TEAM_BIN}\` не добавлена в PATH. Запускай её по полному пути в своей оболочке:`,
    ...commands,
    `Сообщения команды приходят как почта Orca от «Ensemble». Для ответа используй \`${TEAM_BIN}\` (например, ${M.report}). Команда \`orca orchestration reply\` для этого не предназначена.`,
  ].join("\n");
}

export function memberStartPrompt(team: Team, role: RoleNote, work: string): string {
  return `${memberSystemPrompt(team, role)}\n\n${work}`;
}

export function swarmKickoffPrompt(run: Run, brief: Brief, roster: readonly RoleNote[], role: RoleNote, header = ""): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Начался запуск ${run.id} в режиме передачи задач.`,
    "", briefText(brief, "ru"), "", "## Исполнители",
    ...roster.map((entry) => `- ${entry.name}: папки ${entry.folders.join(", ") || "(любые)"}${entry.instructions.trim() ? ` · ${entry.instructions.trim()}` : ""}`),
    `Ты получаешь цель первым в роли «${role.name}».${header ? ` ${header}` : ""}`, "",
    `Прочитай доску (\`${M.read}\`), закрепи нужные файлы (\`${M.claim}\`) и публикуй вопросы и результаты (\`${M.post}\`). Передавай поручение следующему исполнителю через \`${M.handoff}\`, указав получателя и контекст. Верни итог координатору через \`${M.report}\` и заверши ход.`,
  ].join("\n");
}

export function handoffPrompt(run: Run, fromTitle: string, taskTitle: string | null, context: string): string {
  return [
    `${PLUGIN_MESSAGE_PREFIX} Запуск ${run.id}: ${fromTitle} передаёт тебе ${taskTitle ? `задачу «${taskTitle}»` : "работу"}.`,
    context.trim(),
    `Прочитай цель и контекст через \`${M.read}\`. Продолжи работу с текущего состояния. Если нужен другой исполнитель, передай работу через \`${M.handoff}\`. Когда цель достигнута, верни итог координатору через \`${M.report}\` и заверши ход.`,
  ].filter(Boolean).join("\n\n");
}
