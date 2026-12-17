import { useMemo, useState } from 'react';
import { blockWeek, weekAdherence, type ExerciseState, type SessionStatus } from '../blocks/adherence';
import { Badge, Stat, type Tone } from '../components/Stat';
import { DEMO_ANNOTATIONS, DEMO_BLOCK } from '../demo-data/block';
import { DEMO_TODAY } from '../demo-data/demoState';
import { EXERCISES } from '../demo-data/exercises';
import { WEEKDAYS } from '../utils/dates';
import { shortDate } from '../utils/format';
import type { PageProps } from './context';

const STATE_TONE: Record<ExerciseState, Tone> = { done: 'good', modified: 'info', partial: 'warn', deferred: 'neutral', missed: 'bad' };
const SESSION_TONE: Record<SessionStatus, Tone> = { completed: 'good', 'deferred (recovery)': 'neutral', 'not logged': 'bad', upcoming: 'info' };
const name = (id: string) => EXERCISES.find((e) => e.id === id)?.name ?? id;
const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);

export function Block({ state, version }: PageProps) {
  const lastWeek = Math.min(DEMO_BLOCK.weeks, blockWeek(DEMO_BLOCK, DEMO_TODAY));
  const [week, setWeek] = useState(2);
  const weeks = useMemo(() => {
    const workouts = [...state.store.workouts.values()];
    const sets = [...state.store.sets.values()];
    return Array.from({ length: DEMO_BLOCK.weeks }, (_, i) => weekAdherence(DEMO_BLOCK, i + 1, workouts, sets, DEMO_ANNOTATIONS, DEMO_TODAY));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, version]);
  const w = weeks[week - 1]!;
  const block = weeks.reduce(
    (a, x) => ({ num: a.num + x.totals.done + x.totals.modified + x.totals.partial, den: a.den + x.totals.prescribed - x.totals.deferred }),
    { num: 0, den: 0 },
  );

  return (
    <section aria-labelledby="block-h">
      <h1 id="block-h">Training block</h1>
      <p className="muted">
        {DEMO_BLOCK.name}: {DEMO_BLOCK.weeks} weeks from {shortDate(DEMO_BLOCK.start)}, {DEMO_BLOCK.sessions.length} sessions a week, at most{' '}
        {DEMO_BLOCK.maxMinutes} minutes each. Viewed on the morning of {shortDate(DEMO_TODAY)} (week {lastWeek}).
      </p>

      <div className="card callout">
        <h2>How adherence is scored</h2>
        <p className="small">
          Each prescribed exercise is <strong>done</strong>, <strong>modified</strong> (reduced or substituted), <strong>partial</strong>,{' '}
          <strong>deferred</strong> (skipped on purpose for symptoms or recovery) or <strong>missed</strong>. Modified work counts as done, and
          deferred work is removed from the target instead of counting as missed. Otherwise the score would push an athlete to train through
          pain.
        </p>
        <p className="small" style={{ margin: 0 }}>
          <code>set adherence = (done + modified + partial) ÷ (prescribed − deferred)</code>
          <br />
          <code>session adherence = completed ÷ (scheduled − sessions deferred for recovery)</code>
        </p>
      </div>

      <div className="controls" style={{ marginTop: 16 }}>
        <label>
          Block week
          <select value={week} onChange={(e) => setWeek(Number(e.target.value))}>
            {weeks.map((x) => (
              <option key={x.week} value={x.week}>
                Week {x.week} · from {shortDate(x.start)}
              </option>
            ))}
          </select>
        </label>
        <span className="small muted">Tip: week 2 shows a missed session, a recovery day and how each is scored.</span>
      </div>

      <div className="grid cols-4">
        <Stat label={`Set adherence · week ${week}`} value={fmtPct(w.setAdherence)} note={`${w.totals.done + w.totals.modified + w.totals.partial} of ${w.totals.prescribed - w.totals.deferred} target sets`} />
        <Stat label={`Session adherence · week ${week}`} value={fmtPct(w.sessionAdherence)} note={`${w.completed} of ${w.scheduledDue - w.deferredSessions} sessions`} />
        <Stat label="Modified / deferred sets" value={`${w.totals.modified} / ${w.totals.deferred}`} note="not counted as missed" />
        <Stat label="Whole block · set adherence" value={fmtPct(block.den ? Math.round((block.num / block.den) * 100) : null)} note={`${block.num} of ${block.den} target sets`} />
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        {w.sessions.map((s) => (
          <div className="card" key={s.session.id}>
            <div className="row-between">
              <h2 style={{ margin: 0 }}>{s.session.title}</h2>
              <Badge tone={SESSION_TONE[s.status]}>{s.status}</Badge>
            </div>
            <p className="small muted">
              {WEEKDAYS[s.session.weekday]} {shortDate(s.date)}
              {s.workout?.durationMin ? ` · ${s.workout.durationMin} min` : ''}
              {s.reason ? ` · ${s.reason}` : ''}
            </p>
            {s.exercises.length === 0 ? (
              <p className="small muted">Not due yet.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Exercise</th>
                    <th scope="col">Prescribed</th>
                    <th scope="col">Logged</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {s.exercises.map((e) => (
                    <tr key={e.exerciseId}>
                      <td>
                        {name(e.exerciseId)}
                        {e.reason && s.status === 'completed' && <div className="small muted">{e.reason}</div>}
                      </td>
                      <td>{e.prescribed} sets</td>
                      <td>{e.performed}</td>
                      <td>
                        <Badge tone={STATE_TONE[e.state]}>{e.state}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>

      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <h2>Week by week</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Week</th>
              <th scope="col">Sessions</th>
              <th scope="col">Done</th>
              <th scope="col">Modified</th>
              <th scope="col">Deferred</th>
              <th scope="col">Missed</th>
              <th scope="col">Set adherence</th>
              <th scope="col">Session adherence</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((x) => (
              <tr key={x.week} aria-current={x.week === week ? 'true' : undefined}>
                <td>
                  <button className="linklike" onClick={() => setWeek(x.week)}>
                    Week {x.week}
                  </button>
                </td>
                <td>
                  {x.completed}/{x.scheduledDue}
                  {x.deferredSessions ? ` (${x.deferredSessions} recovery)` : ''}
                </td>
                <td>{x.totals.done}</td>
                <td>{x.totals.modified}</td>
                <td>{x.totals.deferred}</td>
                <td>{x.totals.missed}</td>
                <td>{fmtPct(x.setAdherence)}</td>
                <td>{fmtPct(x.sessionAdherence)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted" style={{ marginTop: 8 }}>
          Adherence is computed from the synced workouts, so changes you make in the Sync Lab (for example deleting a workout at the source)
          show up here.
        </p>
      </div>
    </section>
  );
}
