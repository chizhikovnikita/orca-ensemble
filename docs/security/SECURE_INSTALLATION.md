# Ensemble — установка проверенной копии

Для проверки в изолированной среде используйте [коммит с исправлениями](https://github.com/chizhikovnikita/orca-ensemble/commit/634772dfd8c7dc17bd50bcd1e0151fd476f449c7) `634772dfd8c7dc17bd50bcd1e0151fd476f449c7`. Исходный SHA из отчёта относится к коду **до исправлений**. Сверьте нужную ревизию с независимо сохранёнными данными. См. [результаты по всем шести форкам](ORCA_PLUGINS_SECURITY_AUDIT.md).

После получения независимого одобрения конкретного SHA откройте чистую копию в одноразовой ВМ. Без действующих учётных данных, общих папок, буфера обмена, настоящих проектов и SSH-агента. Отключите исходящую сеть по умолчанию. Получение доверенных пакетов и доступ к публичному Git отделите от запуска тестов.

## Получение проверенной ревизии

Выберите один из двух способов. Запускайте команды в каталоге, где ещё нет папки `reviewed-copy`. Параметр `--no-checkout` откладывает извлечение файлов до выбора проверенного коммита. Не инициализируйте подмодули.

### С GitHub

Исправления включены в `main`. Временная ветка аудита удалена с GitHub.

```sh
git clone --no-checkout --branch main --single-branch -c core.autocrlf=false https://github.com/chizhikovnikita/orca-ensemble.git reviewed-copy
```

### Из архива аудита

Сначала сверьте SHA-256 файла `orca-ensemble.bundle` с независимо сохранённой контрольной суммой. В архиве сохранено исходное имя ветки `audit/hardening`. Выполните команду из каталога с файлом архива.

```sh
git clone --no-checkout --branch audit/hardening --single-branch -c core.autocrlf=false ./orca-ensemble.bundle reviewed-copy
```

### Проверка для обоих способов

Оставьте эту инструкцию открытой. После переключения на проверенный SHA в папке `reviewed-copy` будет более ранняя версия документации.

```sh
git -C reviewed-copy switch --detach 634772dfd8c7dc17bd50bcd1e0151fd476f449c7
git -C reviewed-copy rev-parse HEAD
git -C reviewed-copy status --porcelain
```

Сравните все 40 символов SHA с независимо сохранённым значением. Команда `status --porcelain` должна завершиться без вывода. При ошибке или расхождении остановитесь. Проверьте происхождение коммита и подпись, если она есть. Номер версии в манифесте у форка и оригинала может совпадать.

Дальнейшие команды выполняйте из `reviewed-copy`. Проверьте код `.github/security/check.py` до запуска. На чистом дереве выполните `python -I -S .github/security/check.py` с Python 3.11+. В Linux можно дополнительно выполнить `sha256sum -c docs/security/SHA256SUMS`. При расхождении остановитесь. Не создавайте новые суммы для обхода ошибки.

## Сборка и тестирование в ВМ

`npm ci --ignore-scripts --no-audit --no-fund`, `npm run typecheck`, `npm test`, `npm run build`, `git diff --exit-code -- dist`. Для установки готовые dist уже входят в Git.

## Подключение к Orca 1.4.308

- В отдельной тестовой Orca используйте `orca plugin install .` в проверенной чистой копии. Для нового локального источника ожидается `local.ensemble`. Не нажимайте Update из изменяющейся папки.
- Для установки по Git выберите **Settings → Plugins → Add plugin → From a Git URL**. Введите `https://github.com/chizhikovnikita/orca-ensemble.git#634772dfd8c7dc17bd50bcd1e0151fd476f449c7`. Проверьте владельца `chizhikovnikita` и ключ `chizhikovnikita.ensemble`. Не одобряйте другую ревизию или запрос новых прав.
- В **Settings → Plugins** отключите **Update plugins automatically**. Для проверки происхождения локально сверьте только соответствующую запись `plugins.lock.json` профиля — `source.kind` равен `git`, `source.url` указывает на форк, `source.ref` и `resolvedCommit` совпадают с SHA. Для папки источником будет `local-path`. Не копируйте весь профиль в отчёты.
- Убедитесь, что исходная версия, разработческая копия и сторонний каталог не активированы параллельно. Поле repository само не закрепляет источник. URL без SHA может выбрать старый тег даже после обновления main. Полный SHA обрабатывается как pinned. [Код разрешения Git](https://github.com/stablyai/orca/blob/793dd75aa78902f328be633ec0dff17550b74cb3/src/main/plugins/installation/plugin-git-ref-resolution.ts#L162-L195) и [код обновления](https://github.com/stablyai/orca/blob/793dd75aa78902f328be633ec0dff17550b74cb3/src/main/plugins/cli/plugin-cli-update.ts#L49-L76).

## Условие допуска

Подставить CLI, который только записывает вид флагов без значений. Проверить отказ в модели, подтверждения хоста, планировщик, отмену, роль pi с полным provider/id, работу двух рабочих деревьев и ограничение делегирования.

Записать обращения к сети, файловой системе и процессам без содержимого команд, сессий и секретов. Сопоставить результат с [границами доступа](PERMISSIONS.md). Если исходные хеши изменились или остаются неразрешённые существенные риски, отложить допуск.
