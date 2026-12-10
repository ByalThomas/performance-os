import { useMemo } from 'react';
import { activeSets, goalProgress } from '../analytics/metrics';
import { GOALS } from '../demo-data/exercises';
import type { PageProps } from './context';

export function Goals({ state, version }: PageProps) {
  const rows = useMemo(() => {
    const sets = activeSets([...state.store.sets.values()], state.store.workouts);
    const asOf = [...state.store.workouts.values()].map((w) => w.date).sort().at(-1) ?? '';
    return GOALS.map((g) => goalProgress(sets, g, asOf));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, version]);

  return (
    <section aria-labelledby="goals-h">
      <h1 id="goals-h">Goals &amp; milestones</h1>
      <p className="muted">Synthetic goals for a synthetic athlete. &ldquo;Current&rdquo; is the best estimated 1RM in the last 28 days.</p>
      <div className="grid cols-2">
        {rows.map((p) => (
          <article className="card" key={p.goal.id}>
            <h2>{p.goal.label}</h2>
            <p className="small">
              Current <strong>{p.currentLb ?? '—'} lb</strong> · Target <strong>{p.goal.targetLb} lb</strong> by {p.goal.targetDate}
            </p>
            <div className="progress" role="progressbar" aria-label={`${p.goal.label} progress`} aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${p.pct}%` }} />
            </div>
            <p className="small" style={{ marginTop: 8 }}>
              {p.onPace === null ? (
                <span className="badge warn">! Not enough data</span>
              ) : p.onPace ? (
                <span className="badge good">✓ On pace</span>
              ) : (
                <span className="badge bad">✕ Behind pace</span>
              )}{' '}
              <span className="muted">
                Trend {p.trend ?? '—'} lb/wk · projected {p.projectedLb ?? '—'} lb at target date
              </span>
            </p>
            <table>
              <caption className="sr-only">Milestones for {p.goal.label}</caption>
              <thead>
                <tr>
                  <th scope="col">Milestone</th>
                  <th scope="col">e1RM (lb)</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {p.goal.milestones.map((m) => (
                  <tr key={m.label}>
                    <td>{m.label}</td>
                    <td>{m.lb}</td>
                    <td>{p.currentLb != null && p.currentLb >= m.lb ? '✓ Reached' : m === p.nextMilestone ? 'Next' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        ))}
      </div>
      <p className="muted small" style={{ marginTop: 12 }}>
        Projections are a straight-line extension of the current trend and are illustrative only.
      </p>
    </section>
  );
}
