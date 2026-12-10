import { epley, goalProgress, nextTarget, trendPerWeek, weekStart, weeklyBestE1rm } from '../src/analytics/metrics';
import { buildWeeklyReview } from '../src/automation/weeklyReview';
import { createDemoState } from '../src/demo-data/demoState';
import { EXERCISES, GOALS } from '../src/demo-data/exercises';
import { generateDemoWorkouts } from '../src/demo-data/generator';
import type { SetRecord } from '../src/models/types';

const set = (p: Partial<SetRecord>): SetRecord => ({
  key: 'k', workoutSourceId: 'w', exerciseId: 'bench-press', date: '2026-06-01', role: 'working', weightLb: 100, reps: 5, ...p,
});

describe('metrics', () => {
  it('computes Epley e1RM and refuses unknown inputs', () => {
    expect(epley(200, 5)).toBe(233.3);
    expect(epley(200, 1)).toBe(200);
    expect(epley(null, 5)).toBeNull();
    expect(epley(200, 20)).toBeNull();
  });
  it('finds the Monday of a week', () => {
    expect(weekStart('2026-06-03')).toBe('2026-06-01');
    expect(weekStart('2026-06-07')).toBe('2026-06-01');
  });
  it('computes a linear trend', () => {
    expect(trendPerWeek([{ week: '2026-06-01', value: 100 }, { week: '2026-06-08', value: 102 }, { week: '2026-06-15', value: 104 }])).toBe(2);
    expect(trendPerWeek([{ week: '2026-06-01', value: 100 }])).toBeNull();
  });
  it('applies double progression', () => {
    const done = [set({ reps: 6, key: 'a' }), set({ reps: 6, key: 'b' })];
    expect(nextTarget(done, 'bench-press', [4, 6], 2.5)?.nextWeightLb).toBe(102.5);
    const notYet = [set({ reps: 6, key: 'a' }), set({ reps: 5, key: 'b' })];
    expect(nextTarget(notYet, 'bench-press', [4, 6], 2.5)?.nextWeightLb).toBe(100);
  });
  it('ignores warm-ups when finding the weekly best', () => {
    const pts = weeklyBestE1rm([set({ role: 'warmup', weightLb: 500 }), set({})], 'bench-press');
    expect(pts).toEqual([{ week: '2026-06-01', value: 116.7 }]);
  });
});

describe('synthetic data and demo state', () => {
  it('is deterministic for a given seed', () => {
    expect(generateDemoWorkouts(1)).toEqual(generateDemoWorkouts(1));
    expect(generateDemoWorkouts(1)).not.toEqual(generateDemoWorkouts(2));
  });
  it('produces goal progress and a review with approval-gated recommendations', async () => {
    const { store } = await createDemoState();
    const sets = [...store.sets.values()];
    const asOf = [...store.workouts.values()].map((w) => w.date).sort().at(-1)!;
    const p = goalProgress(sets, GOALS[0]!, asOf);
    expect(p.currentLb).toBeGreaterThan(0);
    expect(p.trend).toBeGreaterThan(0);
    const review = buildWeeklyReview(sets, [...store.workouts.values()], EXERCISES, GOALS, asOf);
    expect(review.items.length).toBeGreaterThan(3);
    expect(review.items.filter((i) => i.kind === 'recommendation').length).toBe(4);
  });
});
