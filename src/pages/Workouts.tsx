import { useMemo, useState } from 'react';
import { EXERCISES } from '../demo-data/exercises';
import { formatNumber } from '../utils/format';
import type { PageProps } from './context';

export function Workouts({ state, version }: PageProps) {
  const [query, setQuery] = useState('');
  const [exerciseId, setExerciseId] = useState('');
  const [showRemoved, setShowRemoved] = useState(false);

  const rows = useMemo(() => {
    const sets = state.store.sets;
    return [...state.store.workouts.values()]
      .filter((w) => showRemoved || !w.removedAtSource)
      .filter((w) => !query || w.title.toLowerCase().includes(query.toLowerCase()))
      .map((w) => {
        const ws = w.setKeys.map((k) => sets.get(k)!).filter(Boolean);
        return {
          ...w,
          working: ws.filter((s) => s.role === 'working').length,
          volume: ws.reduce((a, s) => a + (s.role === 'working' && s.weightLb != null && s.reps != null ? s.weightLb * s.reps : 0), 0),
          hasExercise: !exerciseId || ws.some((s) => s.exerciseId === exerciseId),
          flagged: ws.some((s) => s.exerciseId.startsWith('unmapped:')),
        };
      })
      .filter((w) => w.hasExercise)
      .sort((a, b) => b.date.localeCompare(a.date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, version, query, exerciseId, showRemoved]);

  return (
    <section aria-labelledby="workouts-h">
      <h1 id="workouts-h">Workout history</h1>
      <div className="controls">
        <label>
          Search title
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Lower" />
        </label>
        <label>
          Includes exercise
          <select value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
            <option value="">Any</option>
            {EXERCISES.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} />
          Show workouts removed at source
        </label>
      </div>
      <div className="card table-wrap">
        <table>
          <caption className="sr-only">Workouts, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Session</th>
              <th scope="col">Working sets</th>
              <th scope="col">Volume (lb)</th>
              <th scope="col">Duration</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((w) => (
              <tr key={w.sourceId}>
                <td>{w.date}</td>
                <td>{w.title}</td>
                <td>{w.working}</td>
                <td>{formatNumber(Math.round(w.volume))}</td>
                <td>{w.durationMin != null ? `${Math.round(w.durationMin)} min` : '—'}</td>
                <td>
                  {w.removedAtSource ? (
                    <span className="badge bad">Removed at source</span>
                  ) : w.flagged ? (
                    <span className="badge warn">! Unmapped exercise</span>
                  ) : (
                    <span className="badge good">✓ Synced</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small" style={{ marginTop: 8 }}>
          {rows.length} workouts shown.
        </p>
      </div>
    </section>
  );
}
