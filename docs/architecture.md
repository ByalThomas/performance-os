# Architecture

## Production system (private; described at a high level only)

```mermaid
flowchart LR
  H["Workout-tracking app<br/>Hevy"] -->|read-only API| S["Nightly sync<br/>scheduled Claude run"]
  S --> DB[("Structured workspace<br/>Notion databases")]
  S --> L["Run log +<br/>integrity summary"]
  DB --> B["Morning brief<br/>scheduled AI run"]
  DB --> W["Weekly review<br/>scheduled AI run"]
  W -->|proposals| P[Athlete approval]
```

- **Sources:** one read-only connection to the tracking app. Historical workouts were migrated once from a previous app.
- **Store:** a small set of related Notion databases: workouts, sets, an exercise registry, goals and milestones, check-ins and run logs. The exact schema is private.
- **Automations:** three scheduled AI runs: a sync, a daily brief and a weekly review. Each run reads a written specification (prompt) and uses only the connectors it needs.
- **Safety rails:** source history is never modified. Unknown values are never invented. Programming changes require human approval.

## Public demo (this repository)

| Layer | Folder | Responsibility |
|---|---|---|
| Models | `src/models` | Domain types (raw source shapes and normalised records) |
| Synthetic data | `src/demo-data` | Seeded generator, plus a "real-world noise" step that adds duplicates, kg units, aliases, an unknown exercise and an invalid set |
| Integrations (mock) | `src/integrations` | Paginated mock source API with optional outage; in-memory store with a checkpoint |
| Automation | `src/automation` | Normalise → validate → de-duplicate → idempotent upsert; simulated weekly review and daily brief |
| Analytics | `src/analytics` | e1RM, weekly bests, volume, frequency, trend, double progression, goal projection, integrity checks |
| Registry | `src/registry` | Canonical, alias and unverified exercise identities; resolving unknown templates; consistency checks |
| Skills | `src/skills` | Parsing per-set quality notes; strict vs observed qualification against a skill goal |
| Blocks | `src/blocks` | Training block plan; per-exercise and per-week adherence (done, modified, partial, deferred, missed) |
| Safeguards | `src/automation/safeguards.ts` | Module fingerprints and manifest; guarded sync with safe mode; resumable, non-overwriting backfill |
| Daily brief | `src/automation/dailyBrief.ts` | Rule-based plan for a given morning: session, targets, symptom adjustments, record context, pain gating |
| Achievements | `src/achievements` | Record detection against comparable history; baselines, meaningful improvements, review states; latest-workout headline and weekly counts |
| Coaching | `src/coaching` | Four-state trend assessment (insufficient evidence, normal variability, potential stagnation, supported plateau) |
| UI | `src/components`, `src/pages` | Static React dashboard with hash navigation |

### Sync flow

1. Determine the read window: a **full** run reads everything. An **incremental** run reads from the last checkpoint minus a look-back window, to catch late edits.
2. Page through the source. A workout seen twice in one run is skipped and counted.
3. Deleted at the source → soft-delete (flag) the stored workout. It is never erased.
4. Unchanged (same source `updatedAt`) → skip.
5. Otherwise normalise and validate each set:
   - **Errors** (negative reps, implausible weight) reject the set and are logged.
   - **Warnings** (unknown exercise, missing reps) keep the set with a flag.
6. Upsert sets by composite key. Remove sets that disappeared from an edited workout.
7. Finish:
   - A run that completes advances the checkpoint, with status success, or partial if anything was rejected.
   - A run interrupted by a source error is marked failed and leaves the checkpoint where it was. Because writes are upserts, a retry is safe.

### Guarded run (safe mode)

Before any rule-dependent step, the run checks each configuration module against the manifest recorded at deploy time:
- missing module;
- version, rule-count or fingerprint mismatch;
- unexpected module.

If all match, the run proceeds normally.

If anything differs, the run goes into **safe mode**:
1. It still reads and imports raw data.
2. It skips the steps that depend on the rules: mapping, targets, goals.
3. It marks the run *partial* and logs a `SAFE_MODE` issue.
4. It does **not** advance the checkpoint.

Restoring the deployed module returns the next run to normal.

The fingerprint is FNV-1a (32-bit). It detects accidental drift; it is not a cryptographic signature.

### Resumable backfill

A new field is filled on historical sets in pages with a cursor (`page`, `through`, `done`):
- Records at or before `through` are skipped.
- Blanks are filled. A different existing value is logged as a conflict and **never overwritten**.
- A failed write is retried once. A second failure stops the page, keeps the cursor and reports the page to re-read. The next run resumes from there.

### Data model

```mermaid
erDiagram
  WORKOUT ||--o{ SET : contains
  EXERCISE ||--o{ SET : "performed as"
  EXERCISE ||--o{ EXERCISE : "alias of"
  EXERCISE ||--o{ GOAL : "measured by"
  GOAL ||--o{ MILESTONE : "broken into"
  BLOCK ||--o{ SESSION : schedules
  SESSION ||--o{ WORKOUT : "fulfilled by"
  SYNC_RUN ||--o{ ISSUE : logs
```

| Entity | Key fields |
|---|---|
| Workout | source ID, date, updatedAt, deleted flag, sync status |
| Set | composite key, exercise, weight (null if unknown), reps or duration, warm-up flag, quality note |
| Exercise (registry) | template ID, identity status (canonical, alias, unverified), canonical target, tracking type, family and stage, equipment, assistance, goal-eligible |
| Goal / milestone | exercise, target, standard (strict or observed), progress |
| Block / session | weeks, sessions per week, prescribed sets per exercise; annotations for modified or deferred work |
| Sync run | mode, status, counts, checkpoint, issues |

The demo models these in memory. Production uses related Notion databases with a similar shape; the exact schema is private.
