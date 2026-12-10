import { useMemo, useState } from 'react';
import { integrityChecks } from '../analytics/metrics';
import { runSync } from '../automation/syncEngine';
import { StatusBadge } from '../components/Stat';
import { DEMO_NOW } from '../demo-data/demoState';
import { EXERCISES } from '../demo-data/exercises';
import { applyNewActivity } from '../demo-data/scenarios';
import type { RawWorkout } from '../models/types';
import type { PageProps } from './context';

export function SyncLab({ state, version, refresh }: PageProps) {
  const [busy, setBusy] = useState(false);
  const [outage, setOutage] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [step, setStep] = useState(1);
  const [sourceData, setSourceData] = useState<RawWorkout[]>(state.raw);

  const checks = useMemo(
    () => integrityChecks(state.store.workouts, state.store.sets, EXERCISES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, version],
  );
  const runs = [...state.store.runs].reverse();
  const lastIssues = state.store.runs.at(-1)?.issues ?? [];

  async function sync(mode: 'full' | 'incremental') {
    setBusy(true);
    state.source.simulateFailureOnPage(outage ? 1 : null);
    const run = await runSync(state.source, state.store, EXERCISES, { mode, now: () => DEMO_NOW });
    setLog((l) => [
      `${run.id} ${mode}: ${run.status.toUpperCase()} · pages ${run.pagesRead} · +${run.workoutsAdded} added · ${run.workoutsUpdated} updated · ${run.workoutsRemoved} removed · ${run.workoutsUnchanged} unchanged · ${run.setsWritten} sets written · ${run.duplicatesSkipped} duplicates skipped · checkpoint ${run.checkpointAdvanced ? 'advanced' : 'NOT advanced'}`,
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

  return (
    <section aria-labelledby="sync-h">
      <h1 id="sync-h">Sync Lab</h1>
      <p className="muted">
        A simulated pipeline: a mock workout-app API → normalise → validate → de-duplicate → idempotent upsert into an in-memory store.
        No network calls, accounts or credentials are involved.
      </p>
      <div className="card">
        <h2>Try it</h2>
        <ol className="small">
          <li>Run an incremental sync with no source changes. Nothing is written: the pipeline is idempotent.</li>
          <li>Simulate new activity (one new, one edited, one deleted workout), then sync again.</li>
          <li>Turn on the source outage and sync. The run fails and the checkpoint does not move. Turn it off and retry to recover.</li>
        </ol>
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
          <label style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={outage} onChange={(e) => setOutage(e.target.checked)} />
            Simulate source outage
          </label>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Checkpoint: <code>{state.store.checkpoint ?? 'none'}</code>
        </p>
        <div aria-live="polite">{log.length > 0 && <pre className="log">{log.join('\n')}</pre>}</div>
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
