import type { PageProps } from './context';

function Flow({ label, nodes }: { label: string; nodes: { title: string; sub: string; kind?: 'source' | 'store' | 'ai' | 'human' }[] }) {
  return (
    <ol className="flow" aria-label={label}>
      {nodes.map((n) => (
        <li key={n.title} className={`node ${n.kind ?? ''}`}>
          <strong>{n.title}</strong>
          <span className="small muted">{n.sub}</span>
        </li>
      ))}
    </ol>
  );
}

const ENTITIES: { name: string; key: string; fields: string[] }[] = [
  { name: 'Workout', key: 'source workout ID', fields: ['date, duration', 'source updated-at (change detection)', 'removed-at-source flag (soft delete)', 'session context in its block'] },
  { name: 'Set', key: 'workout · exercise position · set position', fields: ['weight (lb, null if unknown), reps or seconds', 'set type and role', 'technique quality + source', 'source template ID (audit)'] },
  { name: 'Exercise (registry)', key: 'source template ID', fields: ['canonical / alias / unverified', 'tracking type: weight × reps, reps, seconds', 'skill family and stage', 'equipment, assistance, goal-eligible'] },
  { name: 'Goal', key: 'goal ID', fields: ['exact canonical exercise and stage', 'target and qualifying equipment', 'strict value (official)', 'observed value (informational)'] },
  { name: 'Checkpoint', key: 'goal · date · kind', fields: ['plan, actual or estimate', 'quarterly standard'] },
  { name: 'Training block', key: 'block ID', fields: ['weekly structure and prescriptions', 'start, length, time limit', 'one active block at a time'] },
  { name: 'Sync run', key: 'run ID', fields: ['status, counts, issues', 'checkpoint (advances only when healthy)', 'integrity summary'] },
];

const RELATIONS = [
  'A workout has many sets; a set belongs to exactly one workout (no orphans).',
  'A set links to one registry row; an alias row points to exactly one canonical row.',
  'A goal is defined on one canonical exercise and stage; only that row’s sets can qualify.',
  'A goal has many checkpoints (plan, actual, estimate).',
  'A workout is matched to a block session by its routine and week; annotations mark modified or deferred work.',
  'Each sync run records what it changed and where the next run should resume.',
];

const DECISIONS: [string, string, string][] = [
  ['Stable composite keys and upserts instead of inserts', 'Re-running a sync can never duplicate data, so retries are always safe.', 'Keys depend on positions in the source; reordering a workout re-writes its sets.'],
  ['Soft delete instead of erase', 'A deletion at the source is reversible and auditable.', 'Readers must filter removed records.'],
  ['Checkpoint advances only after a healthy run', 'A failed or unsafe run is re-processed automatically next time.', 'A persistent fault re-reads the same window until fixed.'],
  ['Resolve exercises by template ID, never by name', 'No silent merges of different movements.', 'Unknown templates need a human to confirm them.'],
  ['Strict vs observed values', 'Goal progress is provable; nothing assisted or unverified inflates it.', 'Strict values stay blank until the athlete annotates sets.'],
  ['Modified/deferred work excluded from “missed”', 'Adherence never rewards training through pain.', 'Relies on honest annotations.'],
  ['Versioned rule modules with fingerprints and a safe mode', 'An edited or truncated configuration can’t corrupt derived data.', 'Every rule change needs a new manifest at deploy time.'],
  ['Deterministic rules for the demo’s brief and review', 'Reproducible, testable and free to run in a browser.', 'Not representative of the production AI’s wording.'],
  ['FNV-1a fingerprints in the demo', 'No dependencies; synchronous in the browser.', 'Not cryptographic; a deliberate attacker could collide it. Tamper detection against accidents only.'],
];

const TESTS: [string, string][] = [
  ['Sync engine', 'Idempotency, de-duplication, soft deletes, incremental windows, failed run holds the checkpoint, retry recovers'],
  ['Normalisation', 'kg → lb, alias resolution, unknown exercises flagged, invalid sets rejected, missing values stay null'],
  ['Analytics', 'e1RM, weekly bests, volume, trend, double progression, goal projection, integrity checks'],
  ['Registry', 'Alias and unknown-template resolution; eight injected structural faults are all detected'],
  ['Skills', 'Note parsing; strict requires clean + unassisted + qualifying equipment; no summing; stages separate'],
  ['Training blocks', 'All five exercise states, both adherence ratios, upcoming sessions, source deletions'],
  ['Safeguards', 'Edited, truncated, missing, swapped and unexpected modules; safe mode; backfill resume, retry, conflict'],
  ['Daily brief', 'Weekday scheduling, recovery days, no stacking of missed sessions, pain handling'],
  ['Pages', 'Every page renders with the synthetic-data banner; the guided tour navigates'],
];

export function Architecture({ go }: PageProps) {
  return (
    <section aria-labelledby="arch-h">
      <h1 id="arch-h">Architecture</h1>
      <p className="muted">How the production system is structured (at a high level; its details are private) and how this demo mirrors it.</p>

      <div className="card">
        <h2>Production data flow</h2>
        <Flow
          label="Production data flow"
          nodes={[
            { title: 'Workout app', sub: 'Hevy · read-only API', kind: 'source' },
            { title: 'Nightly sync', sub: 'scheduled Claude run', kind: 'ai' },
            { title: 'Validated records', sub: 'Notion databases', kind: 'store' },
            { title: 'Daily brief & weekly review', sub: 'scheduled Claude runs', kind: 'ai' },
            { title: 'Athlete', sub: 'approves any programme change', kind: 'human' },
          ]}
        />
        <p className="small muted">
          Three scheduled AI runs, each following a written, versioned specification and using only the connectors it needs. Source history is
          never modified, unknown values are never invented, and programme changes always need human approval.
        </p>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Sync pipeline (implemented in this demo)</h2>
        <Flow
          label="Sync pipeline"
          nodes={[
            { title: 'Verify configuration', sub: 'fingerprints vs manifest → safe mode on failure' },
            { title: 'Read pages', sub: 'full, or incremental from checkpoint minus look-back' },
            { title: 'Normalise', sub: 'units, aliases, registry identity' },
            { title: 'Validate', sub: 'reject impossible values, flag unknowns' },
            { title: 'De-duplicate & upsert', sub: 'composite keys, soft deletes' },
            { title: 'Integrity checks', sub: 'orphans, duplicate keys, broken links' },
            { title: 'Derive', sub: 'targets, goals, adherence, brief' },
            { title: 'Advance checkpoint', sub: 'only when healthy' },
          ]}
        />
        <p className="small">
          <a href="#sync" onClick={(e) => (e.preventDefault(), go('sync'))}>
            Run it in the Sync Lab →
          </a>
        </p>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Data model</h2>
        <p className="small muted">A simplified, representative model. The production schema is private and differs in detail.</p>
        <div className="erd">
          {ENTITIES.map((e) => (
            <div className="entity" key={e.name}>
              <strong>{e.name}</strong>
              <span className="small muted">key: {e.key}</span>
              <ul className="small">
                {e.fields.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <h3 style={{ marginTop: 12 }}>Relationships</h3>
        <ul className="small">
          {RELATIONS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>

      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <h2>Design decisions and trade-offs</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Decision</th>
              <th scope="col">Why</th>
              <th scope="col">Trade-off</th>
            </tr>
          </thead>
          <tbody>
            {DECISIONS.map(([d, why, cost]) => (
              <tr key={d}>
                <th scope="row">{d}</th>
                <td>{why}</td>
                <td>{cost}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card table-wrap">
          <h2>Automated tests</h2>
          <table>
            <tbody>
              {TESTS.map(([area, what]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td>{what}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: 8 }}>
            Every push runs lint, type checking, the tests, a production build and a leak scan for personal data and secrets.
          </p>
        </div>
        <div className="card">
          <h2>How AI was used</h2>
          <ul className="small">
            <li>I wrote the requirements, data model, business rules and acceptance criteria, and made every product decision.</li>
            <li>Claude (Anthropic) implemented the code, tests, prompts and documentation from those specifications.</li>
            <li>I reviewed changes, directed fixes and validated behaviour against real use before anything went live.</li>
            <li>In production, Claude also runs the scheduled automations; their specifications are versioned and changes are deployed only with my approval.</li>
          </ul>
          <p className="small muted">The same split applies to this showcase. The repository’s commit history credits Claude as co-author.</p>
        </div>
      </div>
    </section>
  );
}
