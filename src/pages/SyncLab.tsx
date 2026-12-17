import { useMemo, useState } from 'react';
import { integrityChecks } from '../analytics/metrics';
import {
  backfillPage,
  newCursor,
  RUN_STEPS,
  runGuardedSync,
  verifyModules,
  type BackfillCursor,
  type BackfillTarget,
  type GuardedRun,
} from '../automation/safeguards';
import { Badge, Meter, StatusBadge } from '../components/Stat';
import { DEMO_MODULES, setModuleRule } from '../demo-data/configModules';
import { DEMO_NOW } from '../demo-data/demoState';
import { EXERCISES } from '../demo-data/exercises';
import { applyNewActivity } from '../demo-data/scenarios';
import type { RawWorkout } from '../models/types';
import type { PageProps } from './context';

const TAMPERED_RULE = 'Any set counts toward a goal, assisted or not.';
const PAGE_SIZE = 150;
type FailureMode = 'none' | 'transient' | 'persistent';

export function SyncLab({ state, version, refresh }: PageProps) {
  const [busy, setBusy] = useState(false);
  const [outage, setOutage] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [step, setStep] = useState(1);
  const [sourceData, setSourceData] = useState<RawWorkout[]>(state.raw);
  const [lastGuarded, setLastGuarded] = useState<GuardedRun | null>(null);

  const checks = useMemo(
    () => integrityChecks(state.store.workouts, state.store.sets, EXERCISES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, version],
  );
  const integrity = verifyModules(state.manifest, state.modules);
  const runs = [...state.store.runs].reverse();
  const firstRun = state.store.runs[0];
  const lastIssues = state.store.runs.at(-1)?.issues ?? [];

  async function sync(mode: 'full' | 'incremental') {
    setBusy(true);
    state.source.simulateFailureOnPage(outage ? 1 : null);
    const g = await runGuardedSync(state.source, state.store, EXERCISES, state.manifest, state.modules, { mode, now: () => DEMO_NOW });
    const run = g.run;
    setLastGuarded(g);
    setLog((l) => [
      `${run.id} ${mode}${g.mode === 'safe' ? ' [SAFE MODE]' : ''}: ${run.status.toUpperCase()} · pages ${run.pagesRead} · +${run.workoutsAdded} added · ${run.workoutsUpdated} updated · ${run.workoutsRemoved} removed · ${run.workoutsUnchanged} unchanged · ${run.setsWritten} sets written · ${run.duplicatesSkipped} duplicates skipped · checkpoint ${run.checkpointAdvanced ? 'advanced' : 'NOT advanced'}`,
      ...l,
    ]);
    setBusy(false);
    refresh();
  }

  function newActivity() {
    const { data, description } = applyNewActivity(sourceData, step);
    setSourceData(data);
    state.source.setWorkouts(data);
    setStep((s) => s + 1);
    setLog((l) => [`SOURCE: ${description}`, ...l]);
  }

  function tamper(on: boolean) {
    setModuleRule(state.modules, 'M3', 0, on ? TAMPERED_RULE : DEMO_MODULES[2]!.rules[0]!);
    setLog((l) => [on ? 'CONFIG: rule M3.01 edited outside a deployment (fingerprint no longer matches the manifest).' : 'CONFIG: M3 restored from the deployed version.', ...l]);
    refresh();
  }

  // --- Backfill scenario: fill a "source template" field on every historical set, a page at a time.
  const expectedFor = useMemo(() => {
    const byExercise = new Map([...state.registry.values()].filter((e) => e.exerciseId && e.status === 'canonical').map((e) => [e.exerciseId!, e.templateId]));
    return (key: string) => {
      const s = state.store.sets.get(key);
      return s ? (byExercise.get(s.exerciseId) ?? null) : null;
    };
  }, [state]);
  const items = useMemo(
    () => [...state.store.sets.values()].map((s) => ({ order: `${s.date}|${s.key}`, key: s.key })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, version],
  );
  // The backfilled field lives in its own map. A few values exist already: two filled correctly by hand,
  // one entered differently (a conflict the backfill must preserve).
  const [field] = useState(() => {
    const sorted = [...items].sort((x, y) => x.order.localeCompare(y.order));
    return new Map<string, string>([
      [sorted[3]!.key, expectedFor(sorted[3]!.key) ?? 'TPL-101'],
      [sorted[40]!.key, expectedFor(sorted[40]!.key) ?? 'TPL-101'],
      [sorted[205]!.key, 'MANUAL-ENTRY'],
    ]);
  });
  const [filled, setFilled] = useState(field.size);
  const [cursor, setCursor] = useState<BackfillCursor>(newCursor);
  const [failure, setFailure] = useState<FailureMode>('none');
  const [bfLog, setBfLog] = useState<string[]>([]);
  const fillable = items.filter((i) => expectedFor(i.key) !== null).length;

  function backfillNext() {
    let failures = 0;
    const sorted = [...items].sort((a, b) => a.order.localeCompare(b.order));
    const victim = sorted[Math.min(sorted.length - 1, (cursor.page - 1) * PAGE_SIZE + 60)]!.key;
    const target: BackfillTarget = {
      get: (k) => field.get(k) ?? null,
      set: (k, v) => {
        const limit = failure === 'transient' ? 1 : failure === 'persistent' ? Infinity : 0;
        if (k === victim && failures < limit) {
          failures++;
          throw new Error('simulated write timeout');
        }
        field.set(k, v);
      },
    };
    const r = backfillPage(items, cursor, target, expectedFor, PAGE_SIZE);
    setCursor(r.cursor);
    setFilled(field.size);
    setBfLog((l) => [
      r.error
        ? `page ${cursor.page}: STOPPED after ${r.written} writes (${r.retries} retry). ${r.error}`
        : r.cursor.done && r.written === 0 && r.alreadyFilled === 0 && r.conflicts.length === 0
          ? 'Backfill complete: nothing left to read.'
          : `page ${cursor.page}: ${r.written} written · ${r.alreadyFilled} already filled · ${r.conflicts.length} conflicts kept${r.conflicts.length ? ` (${r.conflicts.join(', ')})` : ''}${r.retries ? ` · ${r.retries} retry succeeded` : ''}${r.cursor.done ? ' · DONE' : ''}`,
      ...l,
    ]);
  }

  function backfillRestart() {
    setCursor(newCursor());
    setBfLog((l) => ['Cursor reset to page 1: re-running is safe — existing values are skipped, never re-written.', ...l]);
  }

  return (
    <section aria-labelledby="sync-h">
      <h1 id="sync-h">Sync Lab</h1>
      <p className="muted">
        A simulated pipeline: a mock workout-app API → integrity check → normalise → validate → de-duplicate → idempotent upsert into an
        in-memory store. No network calls, accounts or credentials are involved. Cause failures on purpose and watch how the system protects the
        data.
      </p>

      <div className="card">
        <h2>Run the sync</h2>
        <div className="controls" style={{ marginBottom: 0 }}>
          <button className="btn primary" disabled={busy} onClick={() => sync('incremental')}>
            Run incremental sync
          </button>
          <button className="btn" disabled={busy} onClick={() => sync('full')}>
            Run full reconcile
          </button>
          <button className="btn" disabled={busy} onClick={newActivity}>
            Simulate new activity at source
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Checkpoint: <code>{state.store.checkpoint ?? 'none'}</code> · configuration{' '}
          {integrity.ok ? <Badge tone="good">verified</Badge> : <Badge tone="bad">fingerprint mismatch</Badge>}
        </p>
        {lastGuarded && (
          <ol className="steps" aria-label="Steps of the last run">
            {RUN_STEPS.map((s) => {
              const ran = lastGuarded.executed.includes(s.id);
              return (
                <li key={s.id} className={ran ? 'ran' : 'skipped'}>
                  <span aria-hidden="true">{ran ? '✓' : '⏸'}</span> {s.label}
                  <span className="sr-only">{ran ? ' (ran)' : ' (skipped)'}</span>
                </li>
              );
            })}
          </ol>
        )}
        <div aria-live="polite">{log.length > 0 && <pre className="log">{log.join('\n')}</pre>}</div>
      </div>

      <h2 style={{ marginTop: 24 }}>Failure and recovery scenarios</h2>
      <div className="grid cols-2">
        <div className="card scenario">
          <h3>1 · Messy data on import</h3>
          <p className="small">
            The first run imported a deliberately messy export. Nothing was guessed and nothing was duplicated:
          </p>
          <ul className="small">
            <li>{firstRun?.duplicatesSkipped ?? 0} workout returned twice → processed once</li>
            <li>a session logged in kilograms → converted to pounds</li>
            <li>an old exercise name → resolved through its alias</li>
            <li>an unknown exercise → kept and flagged for review</li>
            <li>{firstRun?.issues.filter((i) => i.severity === 'error').length ?? 0} impossible set (negative reps) → rejected, logged</li>
          </ul>
          <p className="small muted" style={{ margin: 0 }}>
            Try: run a full reconcile now. Nothing is written a second time.
          </p>
        </div>

        <div className="card scenario">
          <h3>2 · Source outage</h3>
          <p className="small">The workout app fails mid-sync. The run is marked failed, the checkpoint does not move, and a retry picks up exactly where it should.</p>
          <label className="inline">
            <input type="checkbox" checked={outage} onChange={(e) => setOutage(e.target.checked)} /> Simulate source outage
          </label>
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            Try: turn it on, run a sync (fails), turn it off, run again (recovers).
          </p>
        </div>

        <div className="card scenario">
          <h3>3 · Tampered configuration → safe mode</h3>
          <p className="small">
            The sync’s rules live in versioned modules with fingerprints recorded at deploy time. If one is edited outside a deployment, the run
            still imports raw data but skips everything that depends on the rules and holds the checkpoint.
          </p>
          <ul className="plain small">
            {state.manifest.map((m) => {
              const f = integrity.failures.find((x) => x.id === m.id);
              return (
                <li key={m.id} className="row-between">
                  <span>
                    {m.id} · {DEMO_MODULES.find((d) => d.id === m.id)?.name} · v{m.version} · <code>{m.fingerprint}</code>
                  </span>
                  {f ? <Badge tone="bad">{f.reason}</Badge> : <Badge tone="good">match</Badge>}
                </li>
              );
            })}
          </ul>
          <div className="controls" style={{ margin: '8px 0 0' }}>
            <button className="btn" onClick={() => tamper(true)} disabled={!integrity.ok}>
              Edit a goal rule
            </button>
            <button className="btn" onClick={() => tamper(false)} disabled={integrity.ok}>
              Restore deployed version
            </button>
          </div>
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            Try: edit the rule, run a sync (safe mode), restore, run again (normal).
          </p>
        </div>

        <div className="card scenario">
          <h3>4 · Interrupted backfill</h3>
          <p className="small">
            A new field is filled on {fillable.toLocaleString('en-US')} historical sets, {PAGE_SIZE} at a time. It only fills blanks, never overwrites
            a different value, retries a failed write once, and keeps a cursor so it can stop and resume.
          </p>
          <div className="kv">
            <span>Filled</span>
            <b>
              {filled.toLocaleString('en-US')} / {fillable.toLocaleString('en-US')}
            </b>
          </div>
          <Meter label="Backfill progress" value={fillable ? Math.round((filled / fillable) * 100) : 0} />
          <p className="small muted" style={{ margin: '6px 0' }}>
            Cursor: page {cursor.page}, through <code>{cursor.through ?? 'start'}</code>
            {cursor.done ? ' · done' : ''}
          </p>
          <div className="controls" style={{ margin: 0 }}>
            <label>
              Write failure
              <select value={failure} onChange={(e) => setFailure(e.target.value as FailureMode)}>
                <option value="none">none</option>
                <option value="transient">transient (fails once)</option>
                <option value="persistent">persistent (fails every time)</option>
              </select>
            </label>
            <button className="btn primary" onClick={backfillNext} disabled={cursor.done}>
              Process next page
            </button>
            <button className="btn" onClick={backfillRestart}>
              Restart from page 1
            </button>
          </div>
          <div aria-live="polite">{bfLog.length > 0 && <pre className="log">{bfLog.join('\n')}</pre>}</div>
        </div>
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2>Integrity checks</h2>
          <ul className="plain">
            {checks.map((c) => (
              <li key={c.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span>
                  {c.name}
                  <br />
                  <span className="muted small">{c.detail}</span>
                </span>
                <StatusBadge ok={c.passed} />
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2>Issues from the last run</h2>
          {lastIssues.length === 0 ? (
            <p className="muted small">No issues.</p>
          ) : (
            <ul className="plain small">
              {lastIssues.map((i, n) => (
                <li key={n}>
                  <span className={`badge ${i.severity === 'error' ? 'bad' : 'warn'}`}>{i.severity === 'error' ? '✕ Rejected' : '! Flagged'}</span>{' '}
                  <code>{i.code}</code> {i.message} {i.setKey && <span className="muted">({i.setKey})</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <h2>Run history</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Run</th>
              <th scope="col">Mode</th>
              <th scope="col">Status</th>
              <th scope="col">Added</th>
              <th scope="col">Updated</th>
              <th scope="col">Removed</th>
              <th scope="col">Sets written</th>
              <th scope="col">Duplicates skipped</th>
              <th scope="col">Checkpoint</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.mode}</td>
                <td>
                  <span className={`badge ${r.status === 'success' ? 'good' : r.status === 'failed' ? 'bad' : 'warn'}`}>
                    {r.status === 'success' ? '✓' : r.status === 'failed' ? '✕' : '!'} {r.status}
                  </span>
                </td>
                <td>{r.workoutsAdded}</td>
                <td>{r.workoutsUpdated}</td>
                <td>{r.workoutsRemoved}</td>
                <td>{r.setsWritten}</td>
                <td>{r.duplicatesSkipped}</td>
                <td>{r.checkpointAdvanced ? 'advanced' : 'held'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small" style={{ marginTop: 8 }}>
          The first run imports a deliberately messy synthetic export: a duplicated workout, a kilogram session, alias names, an unknown exercise
          and one invalid set.
        </p>
      </div>
    </section>
  );
}
