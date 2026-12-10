# CLAUDE.md

Guidance for AI coding assistants working in this public repository.

- This is a **public showcase**. Use only synthetic data. Never add real training data, health information, credentials, workspace links or identifiers, or text from private production prompts.
- The app must stay static: no network requests, no API keys, no backend.
- Label anything simulated (data, integrations, AI output) as simulated in the UI and docs.
- Do not overstate claims. Keep production capabilities and demo capabilities separate, and don't invent metrics or outcomes.
- Before finishing a change, run `npm run check` (lint, typecheck, tests, build, leak scan).
- Do not add a license, change the deployment configuration or change repository settings without the owner's approval.
- Public updates are curated by hand. Never sync, copy or script content from the private production system into this repository.
