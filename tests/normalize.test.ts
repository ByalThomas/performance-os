import { buildExerciseResolver, normalizeWorkout, toPounds, validateSet } from '../src/automation/normalize';
import { EXERCISES } from '../src/demo-data/exercises';
import type { RawWorkout } from '../src/models/types';

describe('toPounds', () => {
  it('converts kilograms to pounds rounded to 0.1', () => {
    expect(toPounds(100, 'kg')).toBe(220.5);
    expect(toPounds(135, 'lb')).toBe(135);
  });
  it('keeps unknown weight as null, never 0', () => {
    expect(toPounds(null)).toBeNull();
    expect(toPounds(undefined, 'kg')).toBeNull();
    expect(toPounds(Number.NaN)).toBeNull();
  });
});

describe('exercise resolver', () => {
  const resolve = buildExerciseResolver(EXERCISES);
  it('resolves canonical names and aliases case-insensitively', () => {
    expect(resolve('Back Squat')).toBe('back-squat');
    expect(resolve('  barbell squat ')).toBe('back-squat');
    expect(resolve('OHP')).toBe('overhead-press');
  });
  it('does not fuzzy-match near misses', () => {
    expect(resolve('Back Squats')).toBeNull();
    expect(resolve('Bench')).toBeNull();
  });
});

describe('validation', () => {
  it('rejects negative reps and implausible weights', () => {
    const neg = validateSet({ exerciseName: 'Deadlift', exerciseIndex: 0, setIndex: 0, weight: 100, reps: -1 }, 'w', 'deadlift');
    expect(neg.map((i) => i.code)).toContain('NEGATIVE_REPS');
    const big = validateSet({ exerciseName: 'Deadlift', exerciseIndex: 0, setIndex: 0, weight: 900, unit: 'kg', reps: 1 }, 'w', 'deadlift');
    expect(big.map((i) => i.code)).toContain('IMPLAUSIBLE_WEIGHT');
  });
  it('warns on unknown exercises without rejecting them', () => {
    const issues = validateSet({ exerciseName: 'Sled Push', exerciseIndex: 0, setIndex: 0, weight: 90, reps: 1 }, 'w', null);
    expect(issues).toEqual([expect.objectContaining({ severity: 'warning', code: 'UNKNOWN_EXERCISE' })]);
  });
});

describe('normalizeWorkout', () => {
  const raw: RawWorkout = {
    sourceId: 'w1',
    title: 'Test',
    startedAt: '2026-06-01T07:00:00Z',
    endedAt: '2026-06-01T08:00:00Z',
    updatedAt: '2026-06-01T08:00:00Z',
    sets: [
      { exerciseName: 'Chin Up', exerciseIndex: 0, setIndex: 0, type: 'normal', weight: null, reps: 8 },
      { exerciseName: 'Bench Press', exerciseIndex: 1, setIndex: 0, type: 'warmup', weight: 40, unit: 'kg', reps: 5 },
      { exerciseName: 'Bench Press', exerciseIndex: 1, setIndex: 1, type: 'normal', weight: 100, unit: 'lb', reps: -2 },
    ],
  };
  const { sets, issues, durationMin } = normalizeWorkout(raw, buildExerciseResolver(EXERCISES));
  it('keeps bodyweight sets with null weight and converts units', () => {
    expect(sets[0]).toMatchObject({ key: 'w1:0:0', exerciseId: 'chin-up', weightLb: null, role: 'working' });
    expect(sets[1]).toMatchObject({ key: 'w1:1:0', weightLb: 88.2, role: 'warmup' });
  });
  it('drops rejected sets and reports them', () => {
    expect(sets).toHaveLength(2);
    expect(issues.some((i) => i.code === 'NEGATIVE_REPS' && i.setKey === 'w1:1:1')).toBe(true);
    expect(durationMin).toBe(60);
  });
});
