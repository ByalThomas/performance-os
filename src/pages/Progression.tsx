import { useMemo, useState } from 'react';
import { activeSets, applyFilters, nextTarget, trendPerWeek, weeklyBestE1rm } from '../analytics/metrics';
import { LineChart } from '../components/Charts';
import { assessTrend, STATE_LABEL, type TrendState } from '../coaching/plateau';
import { Badge, Stat, type Tone } from '../components/Stat';
import { DEMO_DELOAD_WEEKS } from '../demo-data/achievementContext';
import { DEMO_PAIN_NOTES, DEMO_RECOVERY } from '../demo-data/wellbeing';
import { addDays } from '../utils/dates';
import { EXERCISES, GOALS } from '../demo-data/exercises';
import type { PageProps } from './context';

const LOADED = EXERCISES.filter((e) => !['chin-up', 'farmer-carry'].includes(e.id));
const RANGES: Record<string, [number, number]> = { deadlift: [3, 5], 'overhead-press': [5, 7], 'barbell-row': [6, 10], 'split-squat': [8, 10] };
const STATE_TONE: Record<TrendState, Tone> = { insufficient: 'neutral', variability: 'good', stagnation: 'warn', plateau: 'bad' };

export function Progression({ state, version }: PageProps) {
  const [exerciseId, setExerciseId] = useState('back-squat');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const d = useMemo(() => {
    const sets = applyFilters(activeSets([...state.store.sets.values()], state.store.workouts), { from, to });
    const points = weeklyBestE1rm(sets, exerciseId);
    const lower = ['back-squat', 'deadlift', 'split-squat'].includes(exerciseId);
    return {
      points,
      trend: trendPerWeek(points),
      best: points.length ? Math.max(...points.map((p) => p.value)) : null,
      target: nextTarget(sets, exerciseId, RANGES[exerciseId] ?? [4, 6], lower ? 5 : 2.5),
      goal: GOALS.find((g) => g.exerciseId === exerciseId),
      trendState: assessTrend(sets, exerciseId, to || '9999-12-31', {
        range: RANGES[exerciseId] ?? [4, 6],
        painDates: DEMO_PAIN_NOTES.filter((n) => n.aggravatedBy.includes(exerciseId)).map((n) => n.date),
        modifiedPeriods: DEMO_RECOVERY.since ? [{ from: DEMO_RECOVERY.since, to: addDays(DEMO_RECOVERY.since, 7) }] : [],
        deloadWeeks: DEMO_DELOAD_WEEKS,
      }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, version, exerciseId, from, to]);

  const name = EXERCISES.find((e) => e.id === exerciseId)?.name ?? exerciseId;

  return (
    <section aria-labelledby="prog-h">
      <h1 id="prog-h">Progression</h1>
      <div className="controls">
        <label>
          Exercise
          <select value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
            {LOADED.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <div className="grid cols-4">
        <Stat label="Best estimated 1RM" value={d.best != null ? `${d.best} lb` : '—'} note="Epley formula, working sets ≤ 12 reps" />
        <Stat label="Trend" value={d.trend != null ? `${d.trend >= 0 ? '+' : ''}${d.trend} lb/wk` : '—'} note="least-squares over weekly bests" />
        <Stat label="Next session" value={d.target ? `${d.target.nextWeightLb} lb` : '—'} note="double progression" />
      </div>
      <h2 className="sr-only">Trend chart</h2>
      <div className="card" style={{ marginTop: 16 }}>
        <LineChart
          title={`${name}: weekly best estimated 1RM (lb)`}
          points={d.points}
          unit="lb"
          wide
          reference={d.goal ? { value: d.goal.targetLb, label: `Goal ${d.goal.targetLb} lb` } : undefined}
        />
        {d.target && <p className="small" style={{ marginTop: 12 }}>{d.target.suggestion}</p>}
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h2>
          Trend assessment <span className="small muted">(simulated: rule-based, no AI call)</span>
        </h2>
        <p style={{ margin: '4px 0 8px' }}>
          <Badge tone={STATE_TONE[d.trendState.state]}>{STATE_LABEL[d.trendState.state]}</Badge>{' '}
          <span className="small muted">last {d.trendState.sessions.length} comparable sessions</span>
        </p>
        <ul className="small">
          {d.trendState.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Four states: insufficient evidence (fewer than 4 comparable sessions or under 3 weeks), normal variability, potential stagnation
          (flat but explained by pain, recovery, a deload or a missed rep range) and supported plateau (flat with no explanation). Only a
          supported plateau can justify suggesting a programme change, and that always needs the athlete&apos;s approval. Not setting a recent
          record is never, on its own, a plateau.
        </p>
      </div>
    </section>
  );
}
