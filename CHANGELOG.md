# Changelog

## 0.3.0 — unreleased

### Added
- **Achievement detection** (`src/achievements`, new **Achievements** page, the Achievement Vault):
  - personal records against each exercise's own earlier working sets, compared with the record as it stood before the workout;
  - working-weight records, rep records at an existing load, and rep records for bodyweight work;
  - first-time baselines (never records) and meaningful improvements (more reps at a load below 80% of the heaviest working weight);
  - injury-affected sets never set or hold a record, and excluding them never lowers the bar;
  - pain is context: a painful but valid set still counts, is labelled, and is never a basis for progression;
  - a structured review state: unknown equipment comparability keeps a row visible but uncounted;
  - deterministic keys, so detection is idempotent;
  - views for recent records, baselines, improvements, rows needing review and all rows, with an exercise filter.
- **Latest achievements** on the Dashboard: the latest workout with its weekday, "N new personal records across M exercises", up to five record lines (previous → new, absolute and % change), rows under review, and this week's sessions out of the block's weekly target with a percentage.
- **Trend assessment** (`src/coaching/plateau.ts`, on the Progression page): four states (insufficient evidence, normal variability, potential stagnation, supported plateau), with stated reasons. Only a supported plateau may justify suggesting a change.
- **Daily brief:** record context for each target (the working-weight record, plus the rep record at the planned load when one exists), shown as reference and never as the target. Pain of 4/10 or more on the last session holds the load.
- **Tests:** 22 new tests (achievements, trend states, brief record context and gating, the new page), for a total of 94.

### Changed
- Start page: an Achievement Vault card and a real-vs-simulated row for achievements, trend states and record context.
- README, architecture, roadmap and case study updated.

### Decisions
- No new runtime or dev dependencies.
- Review status is a structured field, not a text prefix in notes.
- All new data is synthetic; set context reuses the demo's existing invented symptom notes.

## 0.2.0 — 2026-12-17

Published to https://byalthomas.github.io/performance-os/.

### Added
- **Start page and guided tour.** A 60-second, six-stop tour explains the project and what is real versus simulated, and says who did what.
- **Exercise registry** (`src/registry`, Registry page):
  - canonical, alias and unverified identities, with tracking types;
  - an unknown template resolves to a new unverified row that isn't goal-eligible;
  - seven consistency checks;
  - 24 synthetic rows.
- **Skill qualification** (`src/skills`, Skills page):
  - per-set quality notes are parsed;
  - strict and observed values are kept separate, using the best single set (never summed);
  - each rejected set gets a stated reason.
  - Three synthetic skill goals over 14 weeks.
- **Training block and adherence** (`src/blocks`, Block page):
  - a six-week block;
  - done, modified, partial, deferred and missed scoring;
  - set and session adherence with recovery deferrals excluded;
  - an "as of the morning" view.
- **Sync safeguards** (`src/automation/safeguards.ts`):
  - module fingerprints and a manifest;
  - a guarded sync with safe mode that holds the checkpoint;
  - a resumable, fill-blanks-only backfill with retry and cursor.
- **Daily brief** (`src/automation/dailyBrief.ts`, on the Dashboard): today's session, targets and symptom-based adjustments. Rule-based; no AI call.
- **Architecture page:** data flow, sync pipeline, entities and relationships, decisions and trade-offs, tests, and how AI was used.
- **Sync Lab:** rebuilt around four scenarios (messy import, source outage, tampered configuration, interrupted backfill). It shows the steps each run took.
- **UI:**
  - grouped navigation (Product and Engineering), with a select menu on phones;
  - loading skeleton and an error state with retry;
  - badges, empty states and meters.
- **Tests:** 43 new tests across registry, skills, adherence, safeguards, the daily brief and the pages, for a total of 72.

### Changed
- The Overview page is renamed Dashboard. It adds the daily brief, block adherence and skill goals; the existing charts and goals are kept.
- README, case study, architecture, decisions, workflows, AI-assisted development, roadmap and privacy docs are updated.
- Screenshots are replaced with new synthetic ones (desktop and mobile).
- `SESSIONS` in the demo generator is exported so the block can reuse it. There is no behaviour change.

### Fixed
- The skip link no longer changes the route; it moves focus to the main content.
- Primary button colours now meet WCAG AA contrast (white text at 5.2:1).
- Heading order on the Progression page.
- The Start page's real-vs-simulated table no longer implies that safe mode runs in production. It is listed as built and tested, awaiting deployment.

### Decisions
- No new runtime or dev dependencies.
- The demo's fingerprint is FNV-1a: synchronous, with no dependency. It is documented as drift detection, not security.
- Commits keep the existing convention: the owner's GitHub no-reply address as author, with a `Co-Authored-By` trailer for Claude.

## 0.1.0 — unreleased

- First public showcase: a static React dashboard on synthetic data.
- Simulated sync pipeline with normalisation, validation, de-duplication, idempotent upserts, checkpoints and soft deletes.
- Analytics: e1RM, weekly bests, volume, frequency, trend, double progression, goal projection and integrity checks.
- Simulated weekly review (rule-based; no AI calls).
- Unit tests, a leak-scan script and a CI workflow.
- Documentation: architecture, case study, workflows, AI-assisted development, decisions, privacy and roadmap.
