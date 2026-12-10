# AI-assisted development

Performance OS was built through a collaboration between me (Byal Thomas) and Claude, Anthropic's AI model, used through Claude Code and scheduled Claude tasks.

## Division of work

| Area | Me | Claude |
|---|---|---|
| Problem definition and goals | Defined | — |
| Requirements and data rules | Wrote and approved | Asked clarifying questions; flagged gaps |
| System and data design | Made the decisions | Proposed options and trade-offs |
| Code, prompts, documentation | Reviewed and directed | Wrote most of it |
| Testing and validation | Defined pass conditions; checked against real data | Ran audits and tests; reported results |
| Troubleshooting | Prioritised and decided | Diagnosed and proposed fixes |
| Production changes | Approved every one | Implemented after approval |

## How I worked with the AI

- **Written specifications, versioned.** Each automation runs from a specification I can read, diff and approve.
- **Audit loops.** I asked for structured audits against my requirements, then chose which findings to act on.
- **Explicit authorisation.** Production changes, publication and spending require my approval. This repository follows the same rule.
- **Verify, don't trust.** Results were checked against source data before being accepted.

## This repository

The public showcase was also built with Claude: an architecture plan, the implementation, tests, a security review and documentation, all under my direction and approval. Its commits are co-authored accordingly.
