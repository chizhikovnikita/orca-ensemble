# Orca Ensemble localization

[Русский](LOCALIZATION.md) · [README](README.en.md)

| Setting | Scope | Values |
| --- | --- | --- |
| `interfaceLanguage` | Ensemble panel, team editor, run reports, status bar and plugin messages | `ru` by default, `en`, `zh`, `zh-Hant`, `auto` |
| `language` | Instructions for the lead and members and the language of new briefs, plans and replies | `auto` by default, `ru`, `en`, `zh`, `zh-Hant` |

Both settings are under **Settings → Plugins → Ensemble**. `auto` follows Orca's locale. Chinese locales zh-Hant, zh-TW, zh-HK and zh-MO use Traditional Chinese. Other Chinese locales use Simplified Chinese. Russian locales use Russian, and other locales use English. A team file's `language` can override the default agent language. A language selected at launch takes precedence over the team language. Saved team data and content from earlier runs keep their original wording.

## String sources

- `src/ui/strings.ts` and `src/ui/strings-ru.ts` hold panel and editor strings. Keep keys and placeholder names intact. Russian numeric phrases use the `one`, `few`, `many` and `other` forms.
- `src/shared/presentation.ts` holds status bar and worker messages. Orca displays static contribution titles from `orca-plugin.json`.
- `src/shared/prompt.ts`, `prompt-ru.ts`, `prompt-zh.ts`, `prompt-zh-hant.ts` and `planner.ts` hold the agent instructions. `src/shared/collab.ts` formats briefs, task boards and summaries.
- Keep commands, flags, JSON keys, enum values, identifiers, paths and user text literal. Diagnostics from external tools may appear in their source language.

## Verification

Run `npm run typecheck`, `npm test` and `npm run build`. Check the three built pages in Russian and English, then switch between Simplified and Traditional Chinese. Open the panel, editor and report and verify that the interface language persists in Orca. Start a session with an independently selected agent language and check the commands and JSON keys in the instructions.
