# Performance OS

**A training-data system I designed and built with AI. It syncs workouts from a tracking app into a structured database, checks its own integrity, separates verified results from unverified ones, and writes a daily plan and a weekly review. This repository is its public, interactive showcase.**

> **Live demo:** https://byalthomas.github.io/performance-os/. You can also run it locally in about a minute; see [Getting started](#getting-started).
>
> Everything in the demo is **synthetic** and every integration is **simulated**. No accounts, API keys or personal data are involved.

## In 60 seconds

| | |
|---|---|
| **The problem** | Workout apps record what you did. They don't tell you whether the record is right, whether you're on plan, or what to do next. Exercises end up under several names, units get mixed, and an assisted rep looks the same as a clean one |
| **What I built** | An automated pipeline between **Hevy** (workout tracking), **Notion** (structured data) and **Claude** (scheduled AI runs). It imports and validates every set, keeps one identity per exercise, separates strict results from observed ones, and produces a daily brief and a weekly review |
| **My role** | Problem owner, system designer and AI director. I defined the requirements and data rules, designed the data model and workflows, made the product decisions, and validated every change |
| **AI's role** | Claude wrote most of the code, prompts, tests and documentation under my direction, and ran the audits and checks I specified |
| **Status** | Private production system in daily use since late 2026. This repo is a standalone re-implementation of its core ideas on synthetic data |

**Start here:** open the demo and press **Take the 60-second tour**. It visits six pages and tells you what to try on each.

## What this project demonstrates

| Capability | Where to see it |
|---|---|
| Turning a messy real-world problem into explicit, testable rules | [Case study](docs/case-study.md) |
| Designing a data model and automation workflows | [Architecture](docs/architecture.md) · demo **Architecture** page |
| Integrating several platforms | Hevy → Claude → Notion ([workflows](docs/automation-workflows.md)) |
| Building for reliability: idempotency, integrity checks, safe failure | Demo **Sync Lab**: four failure-and-recovery scenarios |
| Data quality and identity management | Demo **Registry**: aliases, unverified exercises, consistency checks |
| Analysis that refuses to overstate | Demo **Skills** (strict vs observed), **Block** (fair adherence scoring) and **Achievements** (records only against comparable history) |
| Directing AI and checking its work | [AI-assisted development](docs/ai-assisted-development.md) |
| Testing | 94 automated tests (`npm test`); see [Testing](#testing-and-reliability) |

---

## Try the demo

| Page | What to look for |
|---|---|
| **Start** | What the project is, what's real and what's simulated, and who did what |
| **Dashboard** | Latest achievements and this week's sessions, today's rule-generated brief with record context, block adherence, skill goals and strength trends |
| **Achievements** | Every personal record with the value it beat, first-time baselines, meaningful improvements and rows held for review |
| **Block** | A six-week plan compared with what was done. Modified work counts; work skipped for recovery isn't scored as missed |
| **Skills** | Why a 75-second hold against a wall doesn't count toward a 60-second freestanding goal |
| **Sync Lab** ⭐ | Break the pipeline on purpose: messy import, source outage, tampered configuration (safe mode), interrupted backfill |
| **Registry** | How one movement logged under several names becomes one record; resolve an unknown template ID |
| **Architecture** | Data flow, entities and relationships, design decisions and trade-offs, test coverage |
| Progression · Goals · Workouts · Review | Strength trends with a four-state trend assessment, milestones, the synced history and a rule-generated weekly review |

| Start | Dashboard |
|---|---|
| ![Start page explaining the problem, the solution and what is simulated](docs/screenshots/start.png) | ![Dashboard with latest achievements, the daily brief with record context, and block adherence](docs/screenshots/dashboard.png) |

| Sync Lab | Training block |
|---|---|
| ![Sync Lab with four failure-and-recovery scenarios](docs/screenshots/sync-lab.png) | ![Training block week with a missed session and a recovery day](docs/screenshots/block.png) |

| Skills | Mobile |
|---|---|
| ![Skills page comparing strict and observed values](docs/screenshots/skills.png) | ![The Start page on a phone](docs/screenshots/mobile-start.png) |

**Achievement Vault**

![Achievement Vault listing records with the previous values they beat](docs/screenshots/achievements.png)

## The ideas the demo shows

1. **Exercise registry with tracking types.** Each movement has one canonical record, and its aliases point to it. It also has a tracking type (weighted reps, body-weight reps or duration). An unknown template is added as *unverified* and can't count toward a goal until a person confirms it.
2. **Strict vs observed skill values.** A set counts toward a skill goal only when it is the exact skill and stage, unassisted, on qualifying equipment, and annotated "clean". Everything else is still shown as *observed*, so progress is visible without being overstated. Values are never summed across sets.
3. **Training blocks and adherence.** Each session is compared with the plan:
   - modified work (reduced or substituted) counts as done;
   - work deferred for symptoms or recovery comes off the target instead of counting as missed.
4. **Sync safeguards.**
   - Configuration lives in versioned modules with fingerprints recorded at deploy time.
   - If a module changes outside a deployment, the run goes into *safe mode*. It still imports raw data, skips everything that depends on the rules, and holds the checkpoint.
   - A long backfill runs in pages with a cursor. It fills blanks only, never overwrites, and stops cleanly and resumes when a write fails.
5. **Rule-based daily brief.** It reports today's session, the targets and anything that changes the plan, such as recent symptoms. It is computed from data; no AI is called in the demo.
6. **Honest labelling.** Every simulated element is labelled as simulated, and production and demo capabilities are listed separately (below).
7. **Achievements that hold up** (new in 0.3.0). Records are detected against each exercise's own earlier working sets, as they stood before the workout:
   - a first logged performance is a baseline, never a record;
   - more reps at a load below 80% of the heaviest working weight is a *meaningful improvement*, not a record;
   - injury-affected sets never set or hold a record, and excluding them never lowers the bar;
   - pain is context, not invalidation: the record counts, is labelled, and is never used to justify more load;
   - unknown equipment comparability keeps a row visible *under review* but uncounted;
   - stable keys make detection idempotent.
8. **Evidence-based coaching** (new in 0.3.0). A trend is described by one of four states: insufficient evidence, normal variability, potential stagnation (flat but explained) or supported plateau (flat with no explanation). Only a supported plateau can justify suggesting a change, and missing a record is never on its own a plateau. The daily brief shows the most relevant record for each target as context, never as the target, and holds the load after a painful session.

## Architecture

**Production (private):**

```mermaid
flowchart LR
  H["Hevy<br/>workout app"] -->|scheduled, read-only| S["Sync<br/>scheduled Claude run"]
  S --> N[("Notion<br/>related databases")]
  S --> L["Run log +<br/>integrity summary"]
  N --> B["Daily brief<br/>scheduled Claude run"]
  N --> W["Weekly review<br/>scheduled Claude run"]
  W -->|proposals| A["Athlete approval"]
```

**Demo (this repository):**

```mermaid
flowchart LR
  G["Seeded synthetic<br/>generator"] --> S["Mock workout API<br/>(paginated)"]
  S --> IC["Config integrity<br/>check"]
  IC --> N["Normalise<br/>units, aliases"]
  N --> V["Validate<br/>reject or flag"]
  V --> D["De-duplicate<br/>stable keys"]
  D --> U["Idempotent upsert<br/>in-memory store"]
  U --> I["Integrity checks"]
  U --> A["Analytics: adherence,<br/>skills, e1RM, goals"]
  A --> R["Rule-based brief<br/>and review"]
  I --> UI["React dashboard"]
  R --> UI
```

The demo mirrors the production *pattern*, not its implementation. The production prompts, schema and business rules are private. Details: [docs/architecture.md](docs/architecture.md).

## Capabilities

**Production system (private).** Verified in daily use:

- Scheduled Hevy → Notion sync with checkpoints, a look-back window and idempotent upserts keyed by source IDs.
- Exercise registry with tracking types, exact-match aliases and identity status. Unverified exercises are flagged for review.
- Skill tracking that keeps strict and observed values apart, based on per-set technique annotations.
- e1RM, trend, next-target, milestone and goal tracking.
- Integrity checks on every run, with a one-line summary.
- Scheduled AI daily brief and weekly review, with approval-gated recommendations.
- A nightly achievements digest (since December 2026): personal records, baselines and improvements against comparable history, with review states and a dashboard headline. In December 2026 the daily brief gained record context, pain-aware progression gating and the four-state trend assessment.

**Production: built and tested, not yet deployed.** A modular sync version that adds:
- block-aware session classification and set adherence;
- configuration integrity checks with safe mode;
- a resumable historical backfill.

It awaits my deployment approval. The demo shows these ideas working; it is not evidence that they run in production.

**Public demo (this repository):**

- Thirteen pages, including a guided tour, with responsive layout, dark mode, keyboard support, labelled controls and data tables behind every chart.
- A simulated sync pipeline you can operate and break (Sync Lab).
- Simulated registry, skill qualification, block adherence, safeguards, achievements, trend-assessment and daily brief engines, all unit-tested.
- A rule-generated weekly review and daily brief, clearly labelled as simulated.

## Challenges and how I solved them

| Challenge | What I did |
|---|---|
| Re-running a sync must never duplicate data | Stable keys and upserts; verified by running twice and comparing counts |
| A run stopped part-way when it hit a usage limit | Checkpoints only advance on completed runs, so the next run recovers safely |
| Legacy data had different units and names | Normalise once at the boundary; an unknown weight stays empty, never 0 |
| The same movement was logged under several names | An exact-match registry with aliases; unknown names are flagged for a person |
| Assisted or unannotated sets could inflate skill progress | Strict and observed values kept apart; only annotated clean, unassisted sets qualify |
| A naive adherence score would punish sensible recovery decisions | Modified counts as done; deferred work leaves the target |
| A configuration file could drift from what was tested | Versioned modules with fingerprints; a mismatch triggers safe mode instead of guessing |
| The sync specification approached the size limit of a scheduled task | Designed a core plus versioned modules (built and tested; awaiting deployment) |
| AI coaching could over-reach | Evidence-first rules; programming changes are proposals until approved |
| Record announcements could reward the wrong things | Records count only against comparable history; pain is labelled and never drives progression; unknown equipment is held for review |
| "No new record" could be misread as a plateau | Four explicit trend states; only an unexplained flat trend counts as a plateau |

## Testing and reliability

- **94 automated tests** (Vitest), covering:
  - normalisation, validation, de-duplication, idempotency, outage recovery and soft deletes;
  - analytics;
  - the registry, skill qualification, adherence, safeguards (safe mode and backfill) and the daily brief;
  - achievement detection (baselines, records, the 80% rule, injury exclusion, pain context, review states, idempotency) and the four trend states;
  - every page rendering.
- **Static checks:** strict TypeScript and ESLint (including React hooks rules).
- **Leak scan:** checks tracked files, the build output and git history for identifier patterns.
- **CI:** `npm run check` runs all of the above locally. GitHub Actions runs the same steps on every push, and again before each Pages deploy.

## Tech stack

| Layer | Production | Demo |
|---|---|---|
| Data source | Hevy API | Mock adapter |
| Store | Notion databases | In-memory store |
| Automation | Claude scheduled tasks | TypeScript engines |
| UI | Notion dashboards | React 19 + TypeScript + Vite |
| Quality | Integrity checks on every run; test harnesses for prompt changes | Vitest, ESLint, strict TypeScript, leak scan, GitHub Actions |
| Hosting | — | GitHub Pages (static, free) |

The demo has two runtime dependencies (React and React DOM). Charts are hand-written SVG, and there's no tracking or analytics.

## How I worked with AI

I'm not a traditional software engineer, and I don't claim to have hand-written this code. What I bring is the ability to turn an operational problem into a well-specified system and get it built with AI:

- **Direct:** I set the goals, constraints and acceptance criteria.
- **Design:** I made the architecture and data-model decisions from the options Claude presented.
- **Validate:** I checked results against source data and required tests and audits before accepting changes.
- **Improve:** I ran audit-and-fix cycles and decided what to change, defer or reject.

Full breakdown: [docs/ai-assisted-development.md](docs/ai-assisted-development.md). The full story: [docs/case-study.md](docs/case-study.md).

## Security and privacy

- No production code, prompts, schemas, identifiers, credentials or personal data are in this repository.
- The demo makes no network requests. Its data is generated from a fixed seed; it is not anonymised from real records.
- The example prompts in [`prompts/`](prompts/) were newly written for this showcase.
- CI runs a leak scan on every push. See [SECURITY.md](SECURITY.md) and [docs/privacy-and-security.md](docs/privacy-and-security.md).

## Getting started

Requires Node.js 20 or later.

```bash
npm ci
```

```bash
npm run dev
```

Other scripts:

| Script | What it runs |
|---|---|
| `npm test` | Unit and page tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run build` | Production build |
| `npm run leak-scan` | Leak scan |
| `npm run check` | All of the above |

```text
src/
  models/        domain types
  demo-data/     seeded synthetic data: workouts, block, registry, skill log, config modules
  integrations/  mock workout API and in-memory store
  automation/    sync engine, safeguards (safe mode, backfill), daily brief, weekly review
  registry/      exercise identity: resolve, validate
  skills/        strict vs observed qualification
  blocks/        block and adherence scoring
  analytics/     e1RM, volume, trend, progression, goals, integrity checks
  components/    charts and UI pieces
  pages/         the twelve demo pages
tests/           automated tests
prompts/         newly written example prompts (not production)
docs/            architecture, case study, workflows, decisions, privacy, roadmap
```

## Roadmap

See [docs/roadmap.md](docs/roadmap.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## About the builder

I'm **Byal Thomas**. I come from digital marketing, real estate investing and acquisitions, and business operations. My work has always been about finding where a process breaks and building something better. I now use AI tools to design and ship working systems. Performance OS is the first project in my AI portfolio.

I'm interested in roles in AI and automation, business operations and analysis, marketing operations, product and project management, and technical solutions consulting.

## License

No license is granted. © Byal Thomas. All rights reserved. You may view this repository on GitHub. Please ask before reusing any part of it.
