# Performance OS

**A production automation system I designed and built with AI. It syncs my training data between platforms every night, checks its own integrity, and generates coaching reviews. This repository is its public, interactive showcase.**

> **Live demo:** _not deployed yet._ Run it locally in about a minute; see [Getting started](#getting-started).
>
> Everything in the demo is **synthetic** and every integration is **simulated**. No accounts, API keys or personal data are involved.

## At a glance

| | |
|---|---|
| **What it is** | A daily-running system that integrates **Hevy** (workout tracking), **Notion** (structured data) and **Claude** (scheduled AI automations) |
| **My role** | Problem owner, system designer and AI director. I defined the requirements, designed the data model and workflows, directed Claude to build them, and validated every change |
| **AI's role** | Claude wrote most of the code, prompts and docs under my direction, and ran the audits and tests I specified |
| **Status** | In daily production use since late 2026; now in maintenance mode |
| **This repo** | A standalone demo: a simplified re-implementation of the core ideas on synthetic data, with tests and documentation |

### What this project demonstrates

| Capability | Where to see it |
|---|---|
| Designing and architecting a system | [Architecture](docs/architecture.md) · [Technical decisions](docs/technical-decisions.md) |
| Using AI to build a working application | [AI-assisted development](docs/ai-assisted-development.md) · this repo |
| Integrating multiple platforms | Hevy → Claude → Notion pipeline ([architecture](docs/architecture.md)) |
| Automating recurring workflows | Three scheduled AI workflows ([workflows](docs/automation-workflows.md)) |
| Analysing and visualising data | Demo: Overview, Progression and Goals pages |
| Identifying and troubleshooting problems | [Case study](docs/case-study.md): what went wrong and what changed |
| Validating reliability | Demo: **Sync Lab** · 29 automated tests · nightly integrity checks |
| Managing a project from concept to production | [Case study](docs/case-study.md) |

---

## The problem

Workout apps are good at logging and poor at analysis. My training history was split across an old app and a new one, with different units and exercise names. I had no reliable way to see long-term progress toward my goals. Generic AI chats forgot context and sometimes made numbers up.

This is the same problem many businesses have. Data is split across tools, there's no trusted single record, and reports take manual work. The difference was that I needed a system I could rely on every day.

## The solution

```mermaid
flowchart LR
  H["Hevy<br/>workout app"] -->|nightly, read-only| S["Sync automation<br/>scheduled Claude run"]
  S --> N[("Notion<br/>structured database")]
  S --> L["Run log +<br/>integrity summary"]
  N --> B["Morning brief<br/>scheduled Claude run"]
  N --> W["Weekly review<br/>scheduled Claude run"]
  W -->|proposals| A["Athlete approval"]
```

1. **Nightly sync.** New and changed workouts move from Hevy into Notion. Every write is *idempotent*: running the sync twice never creates duplicates.
2. **Self-checking data.** Every run ends with integrity checks and a one-line health summary. Problems are flagged for review, never silently "fixed".
3. **Analytics.** The system computes estimated strength (e1RM), trends, next-session targets and progress toward long-term goals.
4. **AI coaching with guardrails.** A daily brief and a weekly review are written from the data. Each recommendation must cite evidence. Programming changes are proposals until I approve them.

**Design principles:** never invent a number, never modify source history, checkpoint only on success, a human approves decisions, and AI usage stays cost-aware.

## Try the demo

| Page | What to look for |
|---|---|
| **Overview** | Training volume, frequency and goal progress for a synthetic athlete |
| **Progression** | Estimated-1RM trend per lift against a goal line, with a next-session recommendation |
| **Goals** | Milestones and whether each goal is on pace |
| **Workouts** | Filterable history with each workout's sync status |
| **Weekly review** | A coaching review in the production format (rule-generated here; no AI is called) |
| **Sync Lab** ⭐ | **The core of the project.** Run the sync pipeline yourself: re-run it to see idempotency, inject new, edited and deleted workouts, and simulate an outage to watch the checkpoint hold |

| Overview | Sync Lab |
|---|---|
| ![Overview dashboard with weekly volume and goal progress](docs/screenshots/overview.png) | ![Sync Lab showing idempotent runs, a failed run and integrity checks](docs/screenshots/sync-lab.png) |

The first sync in the demo imports a deliberately messy synthetic export to show how the pipeline handles real-world data. The export includes:
- a duplicated workout;
- a session logged in kilograms;
- alias exercise names;
- an unknown exercise;
- an invalid set.

## Architecture (demo)

```mermaid
flowchart LR
  G["Seeded synthetic<br/>data generator"] --> S["Mock workout API<br/>(paginated)"]
  S --> N["Normalise<br/>units, aliases"]
  N --> V["Validate<br/>reject or flag"]
  V --> D["De-duplicate<br/>stable keys"]
  D --> U["Idempotent upsert<br/>in-memory store"]
  U --> I["Integrity checks"]
  U --> A["Analytics"]
  A --> R["Simulated review"]
  I --> UI["React dashboard"]
  A --> UI
  R --> UI
```

The demo mirrors the production *pattern*, not its implementation. The production prompts, Notion schema and business rules are private. More in [docs/architecture.md](docs/architecture.md).

## Capabilities

**Production system (private, verified in daily use)**

- Scheduled nightly Hevy → Notion sync with checkpoints and a look-back window.
- Idempotent upserts keyed by source IDs; one-time migration of history from a previous app, with unit handling.
- Exercise registry with exact-match aliases; soft delete when a workout is removed in Hevy.
- e1RM, trend, next-target, milestone and goal tracking.
- Nightly integrity checks with a summary line.
- Scheduled AI morning brief and weekly review with approval-gated recommendations.

**Public demo (this repository)**

- An interactive dashboard with seven pages and accessible charts (keyboard focus, data tables, dark mode).
- A simulated sync pipeline you can operate yourself (Sync Lab).
- A rule-generated weekly review, clearly labelled as simulated.
- 29 automated tests covering normalisation, validation, de-duplication, idempotency, failure recovery, the analytics and page rendering.

## Challenges and how I solved them

| Challenge | What I did |
|---|---|
| Re-running a sync must never duplicate data | Required stable keys and upserts; verified by running twice and comparing counts |
| An AI run stopped part-way when it hit a usage limit | Checkpoints only advance on completed runs, so the next run recovers safely; heavy full recalculations reserved for when they're justified |
| Legacy data had different units and names | Normalise once at the boundary; an unknown weight stays empty, never 0; hand-recovered records are protected |
| Similar exercises were merged or split inconsistently | Ran an audit, then moved to an exact-match alias registry; unknown names are flagged for a human |
| AI coaching could over-reach | Evidence-first rules; changes are proposals until approved |
| Some scheduled tasks couldn't be edited programmatically | Versioned specifications pasted in by hand, then verified against the stored version |

## Tech stack

| Layer | Production | Demo |
|---|---|---|
| Data source | Hevy API | Mock adapter |
| Store | Notion databases | In-memory store |
| Automation | Claude scheduled tasks | TypeScript sync engine |
| UI | Notion dashboards | React 19 + TypeScript + Vite |
| Quality | Nightly integrity checks | Vitest, ESLint, strict TypeScript, leak scan, GitHub Actions |
| Hosting | — | GitHub Pages (static, free) |

The demo has two runtime dependencies (React and React DOM). Charts are hand-written SVG, and there's no tracking or analytics.

## How I worked with AI

I'm not a traditional software engineer, and I don't claim to have hand-written this code. What I bring is the ability to turn an operational problem into a well-specified system and get it built with AI:

- **Direct:** I set the goals, constraints and acceptance criteria.
- **Design:** I made the architecture and data-model decisions from the options Claude presented.
- **Validate:** I checked results against real data and required tests and audits before accepting changes.
- **Improve:** I ran audit-and-fix cycles and decided what to change, defer or reject.

Full breakdown: [docs/ai-assisted-development.md](docs/ai-assisted-development.md).

## Security and privacy

- No production code, prompts, schemas, identifiers, credentials or personal data are in this repository.
- The demo makes no network requests. Its data is generated from a fixed seed; it is not anonymised from real records.
- The example prompts in [`prompts/`](prompts/) were newly written for this showcase.
- Every push runs a leak scan in CI. See [SECURITY.md](SECURITY.md) and [docs/privacy-and-security.md](docs/privacy-and-security.md).

## Getting started

Requires Node.js 20 or later.

```bash
npm ci
```

```bash
npm run dev
```

Other scripts: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run leak-scan`, and `npm run check` (all of them).

```text
src/
  models/        domain types
  demo-data/     seeded synthetic generator, exercises, goals, Sync Lab scenarios
  integrations/  mock workout API and in-memory store
  automation/    normalise, validate, sync engine, simulated weekly review
  analytics/     e1RM, volume, frequency, trend, progression, goals, integrity checks
  components/    charts and UI pieces
  pages/         the seven demo pages
tests/           automated tests
prompts/         newly written example prompts (not production)
docs/            architecture, case study, workflows, decisions, privacy, roadmap
```

## Roadmap

See [docs/roadmap.md](docs/roadmap.md).

## About the builder

I'm **Byal Thomas**. I come from digital marketing, real estate investing and acquisitions, and business operations. My work has always been about finding where a process breaks and building something better. I now use AI tools to design and ship working systems. Performance OS is the first project in my AI portfolio.

I'm interested in roles in AI and automation, business operations and analysis, marketing operations, product and project management, and technical solutions consulting.

## License

No license is granted. © Byal Thomas. All rights reserved. You may view this repository on GitHub. Please ask before reusing any part of it.
