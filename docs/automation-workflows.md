# Automation workflows

Production runs three scheduled AI workflows. Below is what each one does, at a level that is safe to publish. The production specifications are private.

| Workflow | Schedule | Reads | Writes | Human in the loop |
|---|---|---|---|---|
| Sync | Daily, overnight | Tracking-app API (read-only), workspace | Workouts, sets, exercise stats, milestones, run log | Reviews flagged issues |
| Daily brief | Daily, early morning | Workspace | Today's session in the training block, targets, and any adjustments for recent symptoms | Decides whether to follow it |
| Weekly review | Weekly | Workspace | Weekly summary, adherence, skill and strength progress, proposed changes | Approves or rejects proposals |

## Shared principles

- **Least privilege:** each workflow uses only the connectors it needs.
- **No fabrication:** missing data is reported as missing.
- **Idempotent writes:** a repeat run converges to the same state.
- **Visible health:** every sync logs counts and an integrity summary.
- **Approval gates:** programming changes are proposals until approved.
- **Cost awareness:** incremental by default; full recomputes only when justified.
- **Verified vs observed:** goal progress counts only results that meet the goal's standard; everything else is reported as observed.
- **Safe failure:** a run that can't trust its own configuration imports raw data and holds the checkpoint instead of guessing (in the modular sync version, built and awaiting deployment).

## In this demo

- The sync is `src/automation/syncEngine.ts`, driven from the **Sync Lab** page.
- Safe mode and the resumable backfill are `src/automation/safeguards.ts`, also driven from the Sync Lab.
- The daily brief is `src/automation/dailyBrief.ts`, shown on the Dashboard. The weekly review is `src/automation/weeklyReview.ts`. Both are rule-based and call no AI.
- Example prompt templates showing the *style* of specification are in [`prompts/`](../prompts/).
