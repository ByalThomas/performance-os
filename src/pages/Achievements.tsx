import { useMemo, useState } from 'react';
import { demoAchievements } from '../achievements/demo';
import { formatImprovement, formatValue, isConfirmedRecord, TYPE_LABEL, type Achievement } from '../achievements/records';
import { Badge, Empty, Stat } from '../components/Stat';
import { EXERCISES } from '../demo-data/exercises';
import type { PageProps } from './context';

const VIEWS = [
  { id: 'records', label: 'Recent records', filter: (a: Achievement) => isConfirmedRecord(a) },
  { id: 'baselines', label: 'First-time baselines', filter: (a: Achievement) => a.kind === 'baseline' && a.review === 'confirmed' },
  { id: 'improvements', label: 'Meaningful improvements', filter: (a: Achievement) => a.kind === 'improvement' && a.review === 'confirmed' },
  { id: 'review', label: 'Review needed', filter: (a: Achievement) => a.review !== 'confirmed' },
  { id: 'all', label: 'All', filter: () => true },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];

const name = (id: string) => EXERCISES.find((e) => e.id === id)?.name ?? id;

export function Achievements({ state, version }: PageProps) {
  const [view, setView] = useState<ViewId>('records');
  const [exerciseId, setExerciseId] = useState('all');
  const { achievements } = useMemo(() => demoAchievements(state), [state, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = {
    records: achievements.filter(isConfirmedRecord).length,
    baselines: achievements.filter((a) => a.kind === 'baseline' && a.review === 'confirmed').length,
    improvements: achievements.filter((a) => a.kind === 'improvement' && a.review === 'confirmed').length,
    review: achievements.filter((a) => a.review !== 'confirmed').length,
    pain: achievements.filter((a) => a.painContext != null && a.review === 'confirmed').length,
  };
  const current = VIEWS.find((v) => v.id === view)!;
  const rows = achievements
    .filter(current.filter)
    .filter((a) => exerciseId === 'all' || a.exerciseId === exerciseId)
    .sort((a, b) => b.date.localeCompare(a.date) || a.exerciseId.localeCompare(b.exerciseId));

  return (
    <section aria-labelledby="ach-h">
      <h1 id="ach-h">Achievement Vault</h1>
      <p className="muted">
        Every personal record, first-time baseline and meaningful improvement in the synthetic history, with the previous value it beat. Each
        exercise is compared only with its own earlier working sets. Detection is simulated with deterministic rules (no AI call).
      </p>

      <div className="grid cols-4">
        <Stat label="Confirmed records" value={String(counts.records)} note={`${counts.pain} with pain context (counted, labelled)`} />
        <Stat label="First-time baselines" value={String(counts.baselines)} note="first logged performance; never a record" />
        <Stat label="Meaningful improvements" value={String(counts.improvements)} note="real progress that isn't a record" />
        <Stat label="Under review" value={String(counts.review)} note="equipment comparability unknown: not counted" />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="controls">
          <label>
            View
            <select value={view} onChange={(e) => setView(e.target.value as ViewId)}>
              {VIEWS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Exercise
            <select value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
              <option value="all">All exercises</option>
              {EXERCISES.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {rows.length === 0 ? (
          <Empty title="No rows in this view.">Try another view or exercise.</Empty>
        ) : (
          <ul className="plain small" aria-label={current.label}>
            {rows.slice(0, 60).map((a) => (
              <li key={a.key}>
                <div className="row-between">
                  <strong>
                    {name(a.exerciseId)} · {TYPE_LABEL[a.type]}
                  </strong>
                  <span className="muted">{a.date}</span>
                </div>
                <div>
                  {a.previous ? `${formatValue(a.previous)} (${a.previous.date}) → ` : ''}
                  {formatValue(a.value)}
                  {a.improvement != null && <span className="muted"> · {formatImprovement(a)}</span>}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  {a.review !== 'confirmed' && <Badge tone="warn">under review: equipment comparability unknown</Badge>}
                  {a.painContext != null && <Badge tone="info">pain {a.painContext}/10 reported · not a progression basis</Badge>}
                  {a.kind === 'improvement' && <Badge tone="neutral">meaningful improvement</Badge>}
                </div>
                {a.note && <div className="muted">{a.note}</div>}
              </li>
            ))}
          </ul>
        )}
        {rows.length > 60 && <p className="small muted">Showing the 60 most recent of {rows.length}.</p>}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>The rules</h2>
        <ul className="small">
          <li>Each set is compared with the record as it stood before that workout. One event per workout, exercise, record type and load.</li>
          <li>The first logged performance is a baseline, never a record.</li>
          <li>More reps at a load below 80% of the heaviest working weight is a meaningful improvement, not a record.</li>
          <li>Injury-affected sets never set or hold a record, and excluding them never lowers the bar.</li>
          <li>Pain is context, not invalidation: a valid set with pain still counts, is labelled, and is never used to justify more load.</li>
          <li>When equipment comparability is unknown, the row stays visible under review and is not counted until confirmed.</li>
          <li>Keys are deterministic: running detection again never creates a duplicate.</li>
        </ul>
      </div>
    </section>
  );
}
