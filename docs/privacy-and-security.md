# Privacy and security

This showcase is built so that **nothing in it can expose or reach the private production system**.

## What is deliberately excluded

- Workspace links, database, page or task identifiers, and account details.
- API keys, tokens and credentials (the demo has none).
- Personal training history, health information and real goals or performance numbers.
- Production prompts and automation specifications, production schemas, and private business rules.
- Private paths, logs, and screenshots of the production workspace.

## How the demo is kept independent

- **Synthetic data** is generated from a fixed seed by `src/demo-data/generator.ts`. It is not derived from or anonymised from real records.
- **Mock adapters** replace every integration. The built app makes no network requests.
- **Synthetic identifiers:** registry template IDs use an obvious `TPL-` format, and configuration modules use invented rules. Neither resembles production.
- **Newly written examples:** the prompts and code here were written for the showcase. They are not production code with secrets removed.

## Automated checks

- `scripts/leak-scan.sh` scans tracked files, the build output and git history for identifier patterns (UUIDs, workspace-style IDs, task and session IDs, emails, credential assignments). Maintainers can add private patterns locally in a gitignored file.
- CI runs lint, typecheck, tests, build and the leak scan on every push and pull request. The Pages deploy repeats those checks before publishing. Neither workflow uses secrets or has access to any external account; the deploy uses only GitHub's built-in Pages permissions.

## Limits

Automated scanning reduces risk but cannot guarantee that nothing sensitive is ever committed. Every change is also reviewed by hand before it is published.
