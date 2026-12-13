# Orca Ensemble

The plugin runs a worker and three UI frames built from `src/`. Keep the committed outputs in `dist/` in sync with the sources using `npm run build`.

When changing visible strings, update the English, Russian and Chinese catalogues. Keep interface preferences in Orca's own settings. The agent language can be selected independently. Preserve CLI commands, JSON keys and enum values, identifiers, saved data and user text. See [localization](LOCALIZATION.en.md) for the catalogues and verification steps.

Use `npm ci --ignore-scripts --no-audit --no-fund` to install the locked dependencies. Run `npm run typecheck`, `npm test` and `npm run build` for source changes. The test suite uses local fixtures and mocks.

Review the [installation and integrity guidance](docs/security/SECURE_INSTALLATION.md) before publishing a revision.
