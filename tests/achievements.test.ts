import { detectAchievements, isConfirmedRecord, latestSummary, recordContext, weekCounts } from '../src/achievements/records';
import { demoAchievements } from '../src/achievements/demo';
import { createDemoState } from '../src/demo-data/demoState';
import type { Exercise, SetRecord, WorkoutRecord } from '../src/models/types';

const EX: Exercise[] = [
  { id: 'squat', name: 'Squat', pattern: 'squat', aliases: [] },
  { id: 'squat-machine', name: 'Machine Squat', pattern: 'squat', aliases: [] },
  { id: 'pull', name: 'Pull-up', pattern: 'pull', aliases: [] },
];

let n = 0;
function workout(date: string, sets: [string, number | null, number, ('warmup' | 'working')?][]): { w: WorkoutRecord; s: SetRecord[] } {
  const id = `w${++n}`;
  const s = sets.map(([exerciseId, weightLb, reps, role], i) => ({
    key: `${id}:0:${i}`,
    workoutSourceId: id,
    exerciseId,
    date,
    role: role ?? 'working',
    weightLb,
    reps,
  }));
  return { w: { sourceId: id, title: 'T', date, durationMin: 60, sourceUpdatedAt: date, removedAtSource: false, setKeys: s.map((x) => x.key) }, s };
}
function build(...ws: ReturnType<typeof workout>[]) {
  return { workouts: ws.map((x) => x.w), sets: ws.flatMap((x) => x.s) };
}

describe('achievement detection', () => {
  it('a first logged performance is a baseline, never a record', () => {
    const { workouts, sets } = build(workout('2026-01-01', [['squat', 185, 6]]));
    const a = detectAchievements(workouts, sets, EX);
    expect(a).toHaveLength(1);
    expect(a[0]!.kind).toBe('baseline');
    expect(a.filter(isConfirmedRecord)).toHaveLength(0);
  });

  it('a heavier load is a working-weight record against the record before that workout, with % improvement', () => {
    const { workouts, sets } = build(
      workout('2026-01-01', [['squat', 185, 6], ['squat', 185, 7]]),
      workout('2026-01-08', [['squat', 205, 10], ['squat', 205, 8]]),
    );
    const rec = detectAchievements(workouts, sets, EX).find((x) => x.type === 'working-weight')!;
    expect(rec.kind).toBe('record');
    expect(rec.previous).toMatchObject({ weightLb: 185, reps: 7, date: '2026-01-01' });
    expect(rec.value).toEqual({ weightLb: 205, reps: 10 });
    expect(rec.improvement).toBe(20);
    expect(rec.improvementPct).toBe(10.8);
    expect(rec.setKeys).toHaveLength(2);
  });

  it('keeps one event per workout, exercise, record type and load, using the best set', () => {
    const { workouts, sets } = build(workout('2026-01-01', [['squat', 185, 6]]), workout('2026-01-08', [['squat', 185, 8], ['squat', 185, 9], ['squat', 185, 7]]));
    const reps = detectAchievements(workouts, sets, EX).filter((x) => x.type === 'reps-at-weight');
    expect(reps).toHaveLength(1);
    expect(reps[0]!.value.reps).toBe(9);
  });

  it('more reps at a load below 80% of the heaviest working weight is a meaningful improvement, not a record', () => {
    const { workouts, sets } = build(
      workout('2026-01-01', [['squat', 225, 5], ['squat', 135, 8]]),
      workout('2026-01-08', [['squat', 135, 12]]),
    );
    const a = detectAchievements(workouts, sets, EX).find((x) => x.type === 'reps-at-weight')!;
    expect(a.kind).toBe('improvement');
    expect(a.note).toMatch(/below 80%/);
  });

  it('never merges distinct exercises, even for the same movement pattern', () => {
    const { workouts, sets } = build(workout('2026-01-01', [['squat', 300, 5]]), workout('2026-01-08', [['squat-machine', 200, 10]]));
    const a = detectAchievements(workouts, sets, EX);
    expect(a.map((x) => `${x.exerciseId}:${x.kind}`)).toEqual(['squat:baseline', 'squat-machine:baseline']);
  });

  it('injury-affected sets never set a record, and excluding them never lowers the bar', () => {
    const w1 = workout('2026-01-01', [['squat', 185, 5]]);
    const w2 = workout('2026-01-08', [['squat', 225, 3]]); // injury-affected
    const w3 = workout('2026-01-15', [['squat', 205, 5]]);
    const { workouts, sets } = build(w1, w2, w3);
    const context = { [w2.s[0]!.key]: { injuryAffected: true } };
    const a = detectAchievements(workouts, sets, EX, { context });
    expect(a.some((x) => x.workoutId === w2.w.sourceId)).toBe(false);
    const third = a.find((x) => x.workoutId === w3.w.sourceId && x.type === 'working-weight')!;
    expect(third.kind).toBe('improvement');
    expect(third.note).toMatch(/injury-affected earlier best/);
  });

  it('pain is context: a valid painful set still counts as a record, labelled', () => {
    const w1 = workout('2026-01-01', [['squat', 185, 5]]);
    const w2 = workout('2026-01-08', [['squat', 195, 5]]);
    const { workouts, sets } = build(w1, w2);
    const a = detectAchievements(workouts, sets, EX, { context: { [w2.s[0]!.key]: { pain: 4 } } }).find((x) => x.kind === 'record')!;
    expect(isConfirmedRecord(a)).toBe(true);
    expect(a.painContext).toBe(4);
  });

  it('unknown equipment comparability keeps the record visible but under review and uncounted', () => {
    const { workouts, sets } = build(workout('2026-01-01', [['squat', 185, 5]]), workout('2026-01-08', [['squat', 195, 5]]));
    const a = detectAchievements(workouts, sets, EX, { comparability: { squat: 'unknown' } }).find((x) => x.type === 'working-weight')!;
    expect(a.kind).toBe('record');
    expect(a.review).toBe('review-equipment');
    expect(isConfirmedRecord(a)).toBe(false);
  });

  it('bodyweight work uses rep records; warm-ups never count', () => {
    const { workouts, sets } = build(workout('2026-01-01', [['pull', null, 8]]), workout('2026-01-08', [['pull', null, 20, 'warmup'], ['pull', null, 10]]));
    const a = detectAchievements(workouts, sets, EX).find((x) => x.type === 'reps')!;
    expect(a.value.reps).toBe(10);
    expect(a.improvementPct).toBe(25);
  });

  it('is idempotent: re-running gives identical, unique keys', () => {
    const { workouts, sets } = build(workout('2026-01-01', [['squat', 185, 5]]), workout('2026-01-08', [['squat', 195, 6]]));
    const a = detectAchievements(workouts, sets, EX).map((x) => x.key);
    const b = detectAchievements(workouts, sets, EX).map((x) => x.key);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(a.length);
  });

  it('the headline reports the latest workout; zero records is stated plainly, never as failure', () => {
    const { workouts, sets } = build(workout('2026-01-01', [['squat', 185, 5]]), workout('2026-01-08', [['squat', 185, 4]]));
    const s = latestSummary(workouts, detectAchievements(workouts, sets, EX), sets)!;
    expect(s.workout.date).toBe('2026-01-08');
    expect(s.records).toHaveLength(0);
    expect(s.workingSets).toBe(1);
  });

  it('record context picks by record type, not recency', () => {
    const { workouts, sets } = build(
      workout('2026-01-01', [['squat', 185, 5]]),
      workout('2026-01-08', [['squat', 205, 3]]),
      workout('2026-01-15', [['squat', 185, 8]]),
    );
    const a = detectAchievements(workouts, sets, EX);
    const ctx = recordContext(a, 'squat', 185);
    expect(ctx.map((x) => x.type)).toEqual(['working-weight', 'reps-at-weight']);
    expect(ctx[0]!.value.weightLb).toBe(205);
    expect(weekCounts(a, '2026-01-12', '2026-01-18').records).toBe(1);
  });
});

describe('achievements on the demo data', () => {
  it('produces records, baselines and review rows with unique keys', async () => {
    const { achievements } = demoAchievements(await createDemoState());
    expect(achievements.filter(isConfirmedRecord).length).toBeGreaterThan(10);
    expect(achievements.filter((a) => a.kind === 'baseline')).toHaveLength(8);
    expect(achievements.some((a) => a.review === 'review-equipment')).toBe(true);
    expect(new Set(achievements.map((a) => a.key)).size).toBe(achievements.length);
  });
});

describe('demo context', () => {
  it('labels the synthetic painful record and excludes the injury-affected squat day', async () => {
    const { achievements } = demoAchievements(await createDemoState());
    const ohp = achievements.find((a) => a.date === '2026-08-28' && a.exerciseId === 'overhead-press' && a.kind === 'record')!;
    expect(ohp.painContext).toBe(4);
    expect(isConfirmedRecord(ohp)).toBe(true);
    expect(achievements.some((a) => a.date === '2026-08-24' && a.exerciseId === 'back-squat')).toBe(false);
  });
});
