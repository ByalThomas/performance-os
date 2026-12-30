import { useMemo, useState } from 'react';
import { demoAchievements } from '../achievements/demo';
import { formatImprovement, formatValue, latestSummary, TYPE_LABEL, weekCounts } from '../achievements/records';
import { activeSets, goalProgress, weekStart, weeklyFrequency, weeklyVolume } from '../analytics/metrics';
import { buildDailyBrief } from '../automation/dailyBrief';
import { blockWeek, weekAdherence } from '../blocks/adherence';
import { BarChart } from '../components/Charts';
import { Badge, Meter, Stat } from '../components/Stat';
import { DEMO_ANNOTATIONS, DEMO_BLOCK } from '../demo-data/block';
import { DEMO_TODAY } from '../demo-data/demoState';
import { EXERCISES, GOALS } from '../demo-data/exercises';
import { SKILL_GOALS } from '../demo-data/skillLog';
import { DEMO_PAIN_NOTES, DEMO_PROGRESSION, DEMO_RECOVERY } from '../demo-data/wellbeing';
import { evaluateSkillGoal } from '../skills/skills';
import { addDays, WEEKDAYS, weekday } from '../utils/dates';
import { formatNumber } from '../utils/format';
import type { PageProps } from './context';

const PIPELINE = ['Workout app (mock)', 'Normalise', 'Validate', 'De-duplicate', 'Idempotent upsert', 'Integrity checks', 'Analytics + review'];

const BRIEF_DATES = ['2026-08-24', '2026-08-26', DEMO_TODAY];
const REC_TONE = { train: 'good', conditional: 'warn', rest: 'neutral' } as const;

export function Overview({ state, version, go }: PageProps) {
  const [briefDate, setBriefDate] = useState(DEMO_TODAY);
  const ach = useMemo(() => demoAchievements(state), [state, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const latest = useMemo(() => latestSummary(ach.workouts, ach.achievements, ach.sets), [ach]);
  const week = useMemo(() => {
    const from = weekStart(DEMO_TODAY);
    const to = addDays(from, 6);
    const sessions = ach.workouts.filter((w) => !w.removedAtSource && w.date >= from && w.date <= to && w.date <= DEMO_TODAY).length;
    const target = DEMO_BLOCK.sessions.length;
    return { from, to, sessions, target, pct: Math.round((sessions / target) * 100), ...weekCounts(ach.achievements, from, to) };
  }, [ach]);
  const brief = useMemo(() => {
    const lastRun = state.store.runs.at(-1);
    return buildDailyBrief({
      date: briefDate,
      block: DEMO_BLOCK,
      workouts: [...state.store.workouts.values()],
      sets: activeSets([...state.store.sets.values()], state.store.workouts),
      exercises: EXERCISES,
      painNotes: DEMO_PAIN_NOTES,
      recovery: briefDate >= (DEMO_RECOVERY.since ?? '') && briefDate <= addDays(DEMO_RECOVERY.since ?? briefDate, 7) ? DEMO_RECOVERY : { status: 'normal' },
      progression: DEMO_PROGRESSION,
      warnings: (lastRun?.issues ?? []).filter((i) => i.severity === 'warning').map((i) => i.message),
      achievements: ach.achievements.filter((a) => a.date < briefDate),
      setContext: ach.context,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, version, briefDate, ach]);
  const adherence = useMemo(() => {
    const workouts = [...state.store.workouts.values()];
    const sets = [...state.store.sets.values()];
    const weeks = Array.from({ length: DEMO_BLOCK.weeks }, (_, i) => weekAdherence(DEMO_BLOCK, i + 1, workouts, sets, DEMO_ANNOTATIONS, DEMO_TODAY));
    const num = weeks.reduce((a, w) => a + w.totals.done + w.totals.modified + w.totals.partial, 0);
    const den = weeks.reduce((a, w) => a + w.totals.prescribed - w.totals.deferred, 0);
    const done = weeks.reduce((a, w) => a + w.completed, 0);
    const due = weeks.reduce((a, w) => a + w.scheduledDue - w.deferredSessions, 0);
    return { set: den ? Math.round((num / den) * 100) : null, session: due ? Math.round((done / due) * 100) : null, done, due };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, version]);
  const skills = useMemo(() => SKILL_GOALS.map((g) => evaluateSkillGoal(g, state.skillLog, state.registry)), [state]);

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
      <h1 id="overview-h">Dashboard</h1>
      <p className="muted">
        A synthetic athlete&apos;s training, imported through the simulated sync pipeline. Last workout {data.asOf}; viewed on the morning of{' '}
        {DEMO_TODAY}.
      </p>

      <div className="card" aria-labelledby="latest-h" style={{ marginBottom: 16 }}>
        <div className="row-between">
          <h2 id="latest-h" style={{ margin: 0 }}>
            Latest achievements <span className="small muted">(simulated detection)</span>
          </h2>
          <a href="#achievements" className="small" onClick={(e) => (e.preventDefault(), go('achievements'))}>
            Achievement Vault →
          </a>
        </div>
        {latest ? (
          <>
            <p style={{ margin: '8px 0' }}>
              <span className="muted">
                Latest workout · {WEEKDAYS[weekday(latest.workout.date)]}, {latest.workout.date} · {latest.workout.title}
              </span>
              <br />
              <strong>
                {latest.records.length === 0
                  ? `No new personal records this time — ${latest.workingSets} working sets logged. Steady sessions build the next record.`
                  : `${latest.records.length} new personal record${latest.records.length === 1 ? '' : 's'} across ${latest.exercises} exercise${latest.exercises === 1 ? '' : 's'}`}
              </strong>
            </p>
            {latest.records.length > 0 && (
              <ul className="small">
                {latest.records.slice(0, 5).map((r) => (
                  <li key={r.key}>
                    {EXERCISES.find((e) => e.id === r.exerciseId)?.name} · {TYPE_LABEL[r.type]} · {r.previous ? `${formatValue(r.previous)} (${r.previous.date}) → ` : ''}
                    {formatValue(r.value)} · {formatImprovement(r)}
                    {r.painContext != null ? ' · pain reported' : ''}
                  </li>
                ))}
              </ul>
            )}
            {latest.underReview.length > 0 && (
              <p className="small muted" style={{ margin: 0 }}>
                {latest.underReview.length} under review (equipment comparability unknown): shown in the Vault, not counted.
              </p>
            )}
          </>
        ) : (
          <p className="small muted">No workouts processed yet.</p>
        )}
        <p className="small" style={{ margin: '8px 0 0' }}>
          This week ({week.from} – {week.to}): <strong>{week.sessions} / {week.target} sessions ({week.pct}%)</strong> · {week.records} confirmed
          records · {week.baselines} baselines{week.improvements ? ` · ${week.improvements} improvements` : ''}
          <span className="muted"> · viewed on the morning of {DEMO_TODAY}; the summary above stays until a newer workout is processed</span>
        </p>
      </div>

      <div className="card brief" aria-labelledby="brief-h">
        <div className="row-between">
          <h2 id="brief-h" style={{ margin: 0 }}>
            Daily brief <span className="small muted">(simulated: rule-generated, no AI call)</span>
          </h2>
          <label className="inline">
            Morning of{' '}
            <select value={briefDate} onChange={(e) => setBriefDate(e.target.value)}>
              {BRIEF_DATES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p style={{ margin: '8px 0' }}>
          <Badge tone={REC_TONE[brief.recommendation]}>{brief.recommendation}</Badge>{' '}
          <strong>{brief.session ? brief.session.title : 'No session scheduled'}</strong>
          {brief.sessionDate && brief.sessionDate !== brief.date ? <span className="muted"> · next on {brief.sessionDate}</span> : null}
          <span className="muted"> · {brief.dayName}, {brief.blockWeek}</span>
        </p>
        <p className="small">{brief.reason}</p>
        <div className="grid cols-2">
          <div>
            <h3>Targets</h3>
            <ul className="small">
              {brief.targets.map((t, i) => (
                <li key={t}>
                  {t}
                  {brief.records[i] ? <div className="muted">Record context (reference, not a target): {brief.records[i]}</div> : null}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Considerations</h3>
            {brief.considerations.length ? (
              <ul className="small">
                {brief.considerations.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ) : (
              <p className="small muted">None: no symptoms recorded in the last three days.</p>
            )}
          </div>
        </div>
        <pre className="log" style={{ margin: 0 }}>{brief.summaryLine}</pre>
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="row-between">
            <h2 style={{ margin: 0 }}>{DEMO_BLOCK.name}</h2>
            <span className="small muted">week {Math.min(DEMO_BLOCK.weeks, blockWeek(DEMO_BLOCK, DEMO_TODAY))} of {DEMO_BLOCK.weeks}</span>
          </div>
          <div className="kv">
            <span>Set adherence (modified counts, deferred excluded)</span>
            <b>{adherence.set ?? '—'}%</b>
          </div>
          <Meter label="Block set adherence" value={adherence.set ?? 0} />
          <div className="kv" style={{ marginTop: 8 }}>
            <span>Sessions completed</span>
            <b>
              {adherence.done} of {adherence.due}
            </b>
          </div>
          <p className="small" style={{ marginTop: 8, marginBottom: 0 }}>
            <a href="#block" onClick={(e) => (e.preventDefault(), go('block'))}>
              See every session →
            </a>
          </p>
        </div>
        <div className="card">
          <h2>Skill goals (strict values)</h2>
          <ul className="plain small">
            {skills.map((s) => (
              <li key={s.goal.id}>
                <div className="row-between">
                  <span>{s.goal.label}</span>
                  <span className="muted">
                    {s.strictBest ?? '—'} / {s.goal.target} {s.goal.unit} · observed {s.observedBest ?? '—'}
                  </span>
                </div>
                <Meter label={`${s.goal.label}: strict progress`} value={s.pct} />
              </li>
            ))}
          </ul>
          <p className="small" style={{ margin: 0 }}>
            <a href="#skills" onClick={(e) => (e.preventDefault(), go('skills'))}>
              Why strict and observed differ →
            </a>
          </p>
        </div>
      </div>
      <div className="card" style={{ margin: '16px 0' }}>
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
        <h2>Strength goals (estimated one-rep max)</h2>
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
