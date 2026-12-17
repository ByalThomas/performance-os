import { useMemo, useState } from 'react';
import { activeSets, applyFilters, nextTarget, trendPerWeek, weeklyBestE1rm } from '../analytics/metrics';
import { LineChart } from '../components/Charts';
import { Stat } from '../components/Stat';
import { EXERCISES, GOALS } from '../demo-data/exercises';
import type { PageProps } from './context';

const LOADED = EXERCISES.filter((e) => !['chin-up', 'farmer-carry'].includes(e.id));
const RANGES: Record<string, [number, number]> = { deadlift: [3, 5], 'overhead-press': [5, 7], 'barbell-row': [6, 10], 'split-squat': [8, 10] };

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
    </section>
  );
}
