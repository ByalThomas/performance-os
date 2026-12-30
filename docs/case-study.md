# Case study: building Performance OS with AI

> Built by Byal Thomas with Claude (Anthropic). Specifics of the private production system (prompts, schema, identifiers and real training data) are deliberately left out. Everything here is described at a level that is safe to publish.

## 1. The original problem

I train for long-term strength and body-weight skill goals, and I log every session in a workout-tracking app (Hevy). I had plenty of data, but I couldn't answer simple questions with confidence:

- **Is my history even right?** Training was split across an old app and a new one. They used different units and different names for the same exercise.
- **Am I actually progressing toward my goals?** An assisted hold and a freestanding one can look similar in a log, but only one of them counts toward the goal.
- **Am I following my plan?** When I swap an exercise because something is sore, is that a "miss"?
- **What should I do today?** That depends on the plan, my recent sessions and any symptoms.

## 2. Why existing tools weren't enough

| Tool | What it did well | What was missing |
|---|---|---|
| The workout app | Fast logging, routines, basic charts | No idea of a training block or of verified versus unverified skill results. Exercise identity is whatever you typed that day |
| Spreadsheets | Flexible | Manual and error-prone; nothing keeps them in sync |
| General AI chats | Good explanations | They forget context between conversations and can produce numbers that aren't in the data |

What I needed was a system that holds a trustworthy record and applies my rules consistently every day. It also needed to tell me when it wasn't sure.

## 3. How I designed it with AI

I treated it as an operations problem first and a software problem second.

1. **I wrote down what "correct" means before any automation existed.**
   - No duplicates.
   - Never invent a number; unknown means empty, not 0.
   - Never modify source history.
   - Every recommendation must cite evidence.
   - Programming changes need my approval.
2. **I designed the data model.** It is a small set of related databases: workouts, sets, an exercise registry, goals and milestones, check-ins and run logs. Both people and AI can read them.
3. **Claude built it, and I validated it.** Claude proposed options and wrote the specifications, code and tests. I chose between the options, set the acceptance criteria and checked results against the source data. I approved every production change. See [AI-assisted development](ai-assisted-development.md) for the division of work.

## 4. How the integrations and automations work

Three scheduled Claude runs connect two platforms:

| Workflow | What it does |
|---|---|
| **Sync** | Reads new and changed workouts from Hevy (read-only) and upserts them into Notion. It resolves each exercise through the registry, validates every set, updates goals and milestones, and ends with integrity checks and a one-line summary. The checkpoint only advances when a run completes |
| **Daily brief** | Reads the clean data and the block plan, then writes the day's session, targets and anything that changes the plan |
| **Weekly review** | Summarises the week, checks adherence and progress, and writes recommendations as proposals I approve or reject |

Each run follows a written, versioned specification. It uses only the connectors it needs. More in [Automation workflows](automation-workflows.md) and [Architecture](architecture.md).

## 5. Challenges and how they were resolved

These are described generically. Each one is reproduced in the demo where possible.

| Challenge | Resolution | In the demo |
|---|---|---|
| **Messy legacy data.** Different units, alias names, duplicates | Normalise at the boundary, keep an explicit alias registry, reject impossible values, flag incomplete ones | Sync Lab, scenario 1 |
| **Exercise identity drift.** The same movement under several names, and look-alikes wrongly merged | An exact-match registry: one canonical record, aliases point to it, and unknown templates are added as *unverified* and kept out of goals until confirmed | Registry page |
| **Skill progress was easy to overstate.** Assisted holds, partial reps and unannotated sets looked like progress | Two numbers per skill goal. *Strict* counts only the exact skill and stage, unassisted, on qualifying equipment, annotated "clean". *Observed* shows everything else. Values are never summed | Skills page |
| **Fair adherence.** A plain "planned vs done" score punishes sensible recovery decisions | Modified work counts as done. Deferred work comes off the target. Missed means not done and not explained | Block page |
| **Runs stopping part-way.** A long run hit an account usage limit | Checkpoints only advance on completed runs, and writes are idempotent, so the next run recovers safely | Sync Lab, scenario 2 |
| **Specification size and drift.** The sync specification approached the size limit of a scheduled task, and a large single prompt is hard to verify | A core plus versioned modules, each with a recorded fingerprint. A mismatch puts the run into safe mode: import raw data, skip rule-dependent steps, hold the checkpoint. *Built and tested; awaiting my deployment approval* | Sync Lab, scenario 3 |
| **A large historical backfill.** Older sets needed a new field, more than one run can safely write | Bounded pages with a cursor, filling blanks only, never overwriting, retrying once, then stopping cleanly. *Built and tested; awaiting deployment* | Sync Lab, scenario 4 |
| **Platform constraints.** Some scheduled tasks could only be edited by hand | Versioned specifications I paste in, then verification of the stored version against the file | — |

## 6. Data integrity, privacy and reliability

- **Data checks:** every run ends with checks (unique keys, no orphan sets, complete links, valid references, nulls instead of zeros) and a health line. Problems are flagged, never silently "fixed".
- **Validation before deployment:** changes to the sync are tested against a harness before deployment. After deployment, I check the first live runs against the source data. For example, before approving the next sync version, I checked the first workout of a new training block set by set against the app.
- **Reversibility:** soft deletes, no edits to source history, and a stored copy of the previous specification for rollback.
- **Privacy:** this public repository contains no production data, prompts, schema or identifiers. The demo data is generated from a fixed seed. A leak scan runs on every push. See [Privacy and security](privacy-and-security.md).

## 7. Results

I'm deliberately not quoting time savings, performance numbers or business outcomes, because I haven't measured them rigorously. What I can say:

- The system has run daily in production since late 2026.
- It gives me one record of my training that I trust, because the rules forbid guessing and every number traces back to a logged set.
- It is now feature-frozen while I complete a six-week training block.

## 8. Lessons learned

- **Write the rules down first.** Most of the hard problems were about what counts, not about code.
- **Separate "verified" from "observed".** Showing both builds more trust than a single optimistic number.
- **Design for the failure you'll actually hit.** Interrupted runs really happened. Drifted configuration and half-finished backfills are risks I planned for. Each now has an explicit safe behaviour.
- **AI is a strong builder and a weak judge of what matters.** The most valuable things I did were setting acceptance criteria, saying no, and checking results against the source.
- **Slow down at the boundary.** Validating the first live run of every change caught things tests didn't.

## 9. Future work

- In production, achievements, record context and trend states went live in December 2026 and are now frozen for the season. Next come proposals for goal-qualification accuracy, skill tracking and muscle coverage.

- Deploy the modular sync version once I approve it, and validate its first live runs.
- In the showcase: a CSV import so visitors can run the pipeline on their own export, entirely in the browser. Also an end-to-end smoke test of the built site.
- Apply the same approach to other operational problems: a trusted record, explicit rules, automated checks and a human approval gate.
