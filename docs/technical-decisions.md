# Technical decisions

| Decision | Alternatives | Why |
|---|---|---|
| Composite set key (`workout:exerciseIndex:setIndex`) | Content hash; auto-increment IDs | Stable across re-reads, readable, and makes upserts trivial |
| Checkpoint only on completed runs | Advance on every run | An interrupted run must never cause data to be skipped |
| Look-back window on incremental runs | Strict "since checkpoint" | Catches late edits at the source; safe because writes are idempotent |
| Soft delete | Hard delete | History is preserved; a removal at the source is reversible and auditable |
| Unknown weight = `null` | Default to 0 | 0 is a real value and would corrupt volume and strength metrics |
| Exact alias matching | Fuzzy matching | A wrong merge silently corrupts history; a flag costs one human review |
| Reject vs flag | Reject everything invalid | Impossible values are rejected; incomplete but plausible data is kept with a flag |
| Epley e1RM, capped at 12 reps | Other formulas | Simple and well known; high-rep estimates are unreliable |
| Static React + Vite, no backend | Server or hosted DB | Free to host, nothing to secure, works offline |
| Hand-written SVG charts | Charting library | Small bundle, full control over accessibility |
| Rule-based simulated review | Live AI calls | No API keys or costs for visitors; reproducible; clearly labelled |
