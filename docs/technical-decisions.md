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
| Strict and observed skill values kept separate | One "best" value | One number either overstates progress (counting assisted work) or hides it. Two numbers are honest and still motivating |
| Best single set, never summed | Summing holds | A goal like "60 s hold" means one continuous hold |
| Unannotated or ambiguous quality = not strict | Assume clean | Missing evidence must not become a qualifying result |
| Unknown templates auto-added as unverified, not goal-eligible | Reject or auto-map | Nothing is lost, nothing is guessed; a person confirms identity once |
| Modified counts as done; deferred leaves the target | Planned vs logged only | Adherence should reward sensible adjustments, not training through pain |
| Adherence viewed "as of the morning" | As of now | Today's planned session isn't missed until the day is over |
| Versioned config modules + fingerprints | One large specification | Smaller pieces fit platform limits and can be verified independently |
| Safe mode instead of failing | Abort the run | Raw data still arrives; only rule-dependent steps wait for a verified configuration |
| FNV-1a fingerprint | SHA-256 | Detects accidental drift, with no dependency or async crypto in the browser. It is not a security control; the production design uses SHA-256 |
| Paged backfill with cursor, fill-blanks-only | One big update | Bounded work per run, safe to stop and resume, never destroys existing values |
| Hash routing + guided tour | Router library | No dependency; works on static hosting; a first-time visitor gets a path through the demo |
