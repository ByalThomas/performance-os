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
- **Store:** a small set of related Notion databases (training records, an exercise registry, goals and run logs). The exact schema is private.
- **Automations:** three scheduled AI runs: a nightly sync, a daily brief and a weekly review. Each run reads a written specification (prompt) and uses only the connectors it needs.
- **Safety rails:** source history is never modified. Unknown values are never invented. Programming changes require human approval.

## Public demo (this repository)

| Layer | Folder | Responsibility |
|---|---|---|
| Models | `src/models` | Domain types (raw source shapes and normalised records) |
| Synthetic data | `src/demo-data` | Seeded generator, plus a "real-world noise" step that adds duplicates, kg units, aliases, an unknown exercise and an invalid set |
| Integrations (mock) | `src/integrations` | Paginated mock source API with optional outage; in-memory store with a checkpoint |
| Automation | `src/automation` | Normalise → validate → de-duplicate → idempotent upsert; simulated weekly review |
| Analytics | `src/analytics` | e1RM, weekly bests, volume, frequency, trend, double progression, goal projection, integrity checks |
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
