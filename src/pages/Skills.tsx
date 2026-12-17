import { useMemo, useState } from 'react';
import { Badge, Empty, Meter, type Tone } from '../components/Stat';
import { SKILL_GOALS } from '../demo-data/skillLog';
import { evaluateSkillGoal, type Quality } from '../skills/skills';
import { shortDate } from '../utils/format';
import type { PageProps } from './context';

const QUALITY_TONE: Record<Quality, Tone> = { clean: 'good', partial: 'warn', failed: 'bad', unverified: 'neutral' };
type Filter = 'all' | 'strict' | 'excluded';

export function Skills({ state }: PageProps) {
  const statuses = useMemo(() => SKILL_GOALS.map((g) => evaluateSkillGoal(g, state.skillLog, state.registry)), [state]);
  const [selected, setSelected] = useState(SKILL_GOALS[0]!.id);
  const [filter, setFilter] = useState<Filter>('all');
  const current = statuses.find((s) => s.goal.id === selected)!;
  const unit = current.goal.unit;
  // Show every attempt in the goal's skill family, including other stages and assisted variants, so the reader sees why they don't count.
  const family = state.registry.get(current.goal.templateId)?.family;
  const rows = current.evaluated
    .filter((e) => !e.set.warmup && e.canonical.family === family)
    .filter((e) => (filter === 'strict' ? e.strict : filter === 'excluded' ? !e.strict : true))
    .sort((a, b) => b.set.date.localeCompare(a.set.date) || b.set.value - a.set.value);

  return (
    <section aria-labelledby="skills-h">
      <h1 id="skills-h">Skills</h1>
      <p className="muted">
        Bodyweight skills (handstands, levers) only count toward a goal at a defined standard. The system keeps two values per goal and never
        mixes them up.
      </p>

      <div className="grid cols-2">
        <div className="card callout">
          <h2>Strict value (official)</h2>
          <p className="small" style={{ margin: 0 }}>
            The best <strong>single</strong> set that the athlete annotated <strong>Clean</strong>, with <strong>no assistance</strong>, on{' '}
            <strong>qualifying equipment</strong>, on the goal’s exact stage. Only this moves goal progress.
          </p>
        </div>
        <div className="card callout neutral">
          <h2>Observed value (informational)</h2>
          <p className="small" style={{ margin: 0 }}>
            The best set on the same stage whatever its quality. Useful for coaching, labelled “observed”, never counted. Assisted variants
            (wall, band) and other stages are separate exercises and appear in neither value.
          </p>
        </div>
      </div>

      <div className="grid cols-3" style={{ marginTop: 16 }}>
        {statuses.map((s) => (
          <button
            key={s.goal.id}
            className={`card goal-card${s.goal.id === selected ? ' selected' : ''}`}
            aria-pressed={s.goal.id === selected}
            onClick={() => setSelected(s.goal.id)}
          >
            <strong>{s.goal.label}</strong>
            <span className="small muted">
              Target {s.goal.target} {s.goal.unit}
            </span>
            <span className="kv">
              <span>Strict</span>
              <b>{s.strictBest === null ? 'none yet' : `${s.strictBest} ${s.goal.unit}`}</b>
            </span>
            <span className="kv">
              <span>Observed</span>
              <span className="muted">{s.observedBest === null ? '—' : `${s.observedBest} ${s.goal.unit}`}</span>
            </span>
            <Meter label={`${s.goal.label}: strict progress`} value={s.pct} />
            <span className="small muted">{s.pct}% of target from strict sets</span>
          </button>
        ))}
      </div>

      <div className="grid cols-4" style={{ marginTop: 16 }}>
        {(['clean', 'partial', 'failed', 'unverified'] as Quality[]).map((q) => (
          <div className="card stat" key={q}>
            <div className="label">{q[0]!.toUpperCase() + q.slice(1)} attempts</div>
            <div className="value">{current.counts[q]}</div>
          </div>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 8 }}>
        {current.goal.label}: {current.attempts} attempts · clean rate {current.cleanPct === null ? 'no classified attempts' : `${current.cleanPct}%`}{' '}
        (unverified excluded) · annotation coverage {current.coverage === null ? '—' : `${current.coverage}%`}. The athlete started annotating
        quality in week 5, so earlier sets are unverified by design.
      </p>

      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <div className="row-between">
          <h2 style={{ margin: 0 }}>Every attempt and how it was judged</h2>
          <label className="inline">
            Show{' '}
            <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
              <option value="all">all attempts</option>
              <option value="strict">strict only</option>
              <option value="excluded">not counted</option>
            </select>
          </label>
        </div>
        {rows.length === 0 ? (
          <Empty title="No attempts match this filter.">Try “all attempts”.</Empty>
        ) : (
          <table style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Exercise as logged</th>
                <th scope="col">Set</th>
                <th scope="col">Value</th>
                <th scope="col">Quality</th>
                <th scope="col">Counts?</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.set.id}>
                  <td>{shortDate(e.set.date)}</td>
                  <td>
                    {state.registry.get(e.set.templateId)?.name ?? e.set.templateId}
                    {e.set.templateId !== e.canonical.templateId && <div className="small muted">alias of {e.canonical.name}</div>}
                  </td>
                  <td>{e.set.setNumber}</td>
                  <td>
                    {e.set.value} {unit}
                  </td>
                  <td>
                    <Badge tone={QUALITY_TONE[e.quality.quality]}>
                      {e.quality.quality}
                      {e.quality.source !== 'note' ? ` (${e.quality.source})` : ''}
                    </Badge>
                  </td>
                  <td>{e.strict ? <Badge tone="good">strict</Badge> : <span className="small">No: {e.reason}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>How quality gets recorded</h2>
        <p className="small">
          The athlete adds one line per set to the exercise note in the workout app. The sync parses it; anything missing or unrecognised stays
          unverified and never defaults to clean.
        </p>
        <pre className="log">Set 2 | Quality: Clean | Equipment: Floor{'\n'}Set 3 | Quality: Partial | fault: arched back</pre>
      </div>
    </section>
  );
}
