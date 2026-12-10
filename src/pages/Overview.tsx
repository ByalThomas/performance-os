import { useMemo } from 'react';
import { activeSets, goalProgress, weeklyFrequency, weeklyVolume } from '../analytics/metrics';
import { BarChart } from '../components/Charts';
import { Stat } from '../components/Stat';
import { GOALS } from '../demo-data/exercises';
import { formatNumber } from '../utils/format';
import type { PageProps } from './context';

const PIPELINE = ['Workout app (mock)', 'Normalise', 'Validate', 'De-duplicate', 'Idempotent upsert', 'Integrity checks', 'Analytics + review'];

export function Overview({ state, version }: PageProps) {
  const data = useMemo(() => {
    const workouts = [...state.store.workouts.values()].filter((w) => !w.removedAtSource);
    const sets = activeSets([...state.store.sets.values()], state.store.workouts);
    const asOf = workouts.map((w) => w.date).sort().at(-1) ?? '';
    return {
      workouts,
      sets,
      asOf,
      volume: weeklyVolume(sets),
      frequency: weeklyFrequency(workouts),
      goals: GOALS.map((g) => goalProgress(sets, g, asOf)),
      lastRun: state.store.runs.at(-1),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, version]);

  const working = data.sets.filter((s) => s.role === 'working').length;
  const totalVolume = data.volume.reduce((a, p) => a + p.value, 0);

  return (
    <section aria-labelledby="overview-h">
      <h1 id="overview-h">Overview</h1>
      <p className="muted">
        A synthetic athlete&apos;s training block, imported through the simulated sync pipeline. Data as of {data.asOf}.
      </p>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>How this system works</h2>
        <p className="small">
          Every number on this page passed through a sync pipeline that mirrors the production pattern behind Performance OS: data is pulled
          from a workout app, cleaned, checked and stored so that a re-run never duplicates anything. Then it is analysed and reviewed.
        </p>
        <ol className="pipeline" aria-label="Pipeline steps">
          {PIPELINE.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="small" style={{ margin: 0 }}>
          <a href="#sync">Open the Sync Lab</a> to run the pipeline yourself.
        </p>
      </div>
      <div className="grid cols-4">
        <Stat label="Sessions" value={String(data.workouts.length)} note={`${data.frequency.length} weeks`} />
        <Stat label="Working sets" value={formatNumber(working)} />
        <Stat label="Total volume" value={`${formatNumber(Math.round(totalVolume / 1000))}k lb`} note="working sets, weight × reps" />
        <Stat
          label="Last sync"
          value={data.lastRun ? data.lastRun.status : '—'}
          note={data.lastRun ? `${data.lastRun.id} · ${data.lastRun.issues.length} issues logged` : undefined}
        />
      </div>
      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <BarChart title="Weekly volume (lb)" points={data.volume} unit="lb" />
        </div>
        <div className="card">
          <BarChart title="Sessions per week" points={data.frequency} unit="sessions" />
        </div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h2>Goal snapshot</h2>
        <ul className="plain">
          {data.goals.map((g) => (
            <li key={g.goal.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span>{g.goal.label}</span>
                <span className="muted small">
                  {g.currentLb ?? '—'} / {g.goal.targetLb} lb ({g.pct}%)
                </span>
              </div>
              <div className="progress" role="progressbar" aria-label={g.goal.label} aria-valuenow={g.pct} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${g.pct}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
