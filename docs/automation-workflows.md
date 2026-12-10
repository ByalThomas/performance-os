# Automation workflows

Production runs three scheduled AI workflows. Below is what each one does, at a level that is safe to publish. The production specifications are private.

| Workflow | Schedule | Reads | Writes | Human in the loop |
|---|---|---|---|---|
| Nightly sync | Daily, evening | Tracking-app API (read-only), workspace | Workouts, sets, exercise stats, milestones, run log | Reviews flagged issues |
| Morning brief | Daily, early morning | Workspace | A short brief: train or rest, today's focus, targets | Decides whether to follow it |
| Weekly review | Weekly | Workspace | Weekly summary, insights, proposed changes | Approves or rejects proposals |

## Shared principles

- **Least privilege:** each workflow uses only the connectors it needs.
- **No fabrication:** missing data is reported as missing.
- **Idempotent writes:** a repeat run converges to the same state.
- **Visible health:** every sync logs counts and an integrity summary.
- **Approval gates:** programming changes are proposals until approved.
- **Cost awareness:** incremental by default; full recomputes only when justified.

## In this demo

- The sync is `src/automation/syncEngine.ts`, driven from the **Sync Lab** page.
- The weekly review is `src/automation/weeklyReview.ts`. It is rule-based and calls no AI.
- Example prompt templates showing the *style* of specification are in [`prompts/`](../prompts/).
