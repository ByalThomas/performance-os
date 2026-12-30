import { buildDailyBrief, type BriefInput } from '../src/automation/dailyBrief';
import { DEMO_BLOCK } from '../src/demo-data/block';
import { createDemoState } from '../src/demo-data/demoState';
import { EXERCISES } from '../src/demo-data/exercises';
import { DEMO_PROGRESSION } from '../src/demo-data/wellbeing';

async function input(date: string, over: Partial<BriefInput> = {}): Promise<BriefInput> {
  const { store } = await createDemoState();
  return {
    date,
    block: DEMO_BLOCK,
    workouts: [...store.workouts.values()],
    sets: [...store.sets.values()],
    exercises: EXERCISES,
    painNotes: [],
    recovery: { status: 'normal' },
    progression: DEMO_PROGRESSION,
    warnings: [],
    ...over,
  };
}

describe('daily brief', () => {
  it('names the session scheduled for the weekday and gives targets from logged data', async () => {
    const b = buildDailyBrief(await input('2026-09-07'));
    expect(b.blockWeek).toBe('week 6 of 6');
    expect(b.session?.title).toBe('Lower A — Squat Focus');
    expect(b.recommendation).toBe('train');
    expect(b.targets[0]).toMatch(/^Back Squat: 3 × 4–6 @ \d+(\.5)? lb$/);
    expect(b.targets.some((t) => t.includes('no data'))).toBe(false);
  });

  it('treats an unscheduled day as recovery and names the next session — it never stacks a missed one', async () => {
    const b = buildDailyBrief(await input('2026-08-12')); // Wednesday, after a missed Monday
    expect(b.recommendation).toBe('rest');
    expect(b.reason).toMatch(/recovery day/);
    expect(b.session?.id).toBe('lower-b');
    expect(b.sessionDate).toBe('2026-08-13');
  });

  it('in the evening, recognises a session already logged today and points to the next one', async () => {
    const b = buildDailyBrief(await input('2026-09-01', { timeOfDay: 'evening' }));
    expect(b.alreadyLogged).toBe(true);
    expect(b.recommendation).toBe('rest');
    expect(b.session?.id).toBe('lower-b');
  });

  it('recent pain on today\'s exercises makes it conditional, holds the load and suggests assessment at ≥ 5/10', async () => {
    const b = buildDailyBrief(
      await input('2026-08-24', {
        painNotes: [{ date: '2026-08-23', area: 'Lower back', severity: 5, aggravatedBy: ['back-squat'] }],
        recovery: { status: 'modified', since: '2026-08-23', areas: ['lower back'] },
      }),
    );
    expect(b.recommendation).toBe('conditional');
    expect(b.targets[0]).toMatch(/hold load: symptoms/);
    expect(b.considerations.join(' ')).toMatch(/professional assessment/);
    expect(b.considerations.join(' ')).not.toMatch(/diagnos/i);
  });

  it('pain older than three days no longer affects the recommendation', async () => {
    const b = buildDailyBrief(await input('2026-08-31', { painNotes: [{ date: '2026-08-23', area: 'Lower back', severity: 5, aggravatedBy: ['back-squat'] }] }));
    expect(b.recommendation).toBe('train');
  });
});

describe('daily brief record context and gating', () => {
  it('adds record context per target without changing the target, and holds load after a painful last session', async () => {
    const { demoAchievements } = await import('../src/achievements/demo');
    const state = await createDemoState();
    const { achievements, context, sets } = demoAchievements(state);
    const base = await input('2026-09-07');
    const plain = buildDailyBrief(base);
    const withCtx = buildDailyBrief({ ...base, achievements, setContext: context });
    expect(withCtx.targets).toEqual(plain.targets);
    expect(withCtx.records).toHaveLength(withCtx.targets.length);
    expect(withCtx.records[0]).toMatch(/^Working-weight record: \d+(\.5)? lb × \d+ reps \(2026-/);

    // Find a session whose plain target increases the load, then report pain on that exercise's last session.
    const { nextTarget } = await import('../src/analytics/metrics');
    const { addDays } = await import('../src/utils/dates');
    let found: { date: string; exerciseId: string; idx: number } | null = null;
    for (let d = '2026-08-03'; d <= '2026-09-07' && !found; d = addDays(d, 1)) {
      const b = buildDailyBrief(await input(d));
      if (!b.session || b.sessionDate !== d) continue;
      const visible = sets.filter((s) => s.date < d);
      b.session.prescribed.forEach((p, idx) => {
        const rule = DEMO_PROGRESSION[p.exerciseId];
        const t = rule && nextTarget(visible, p.exerciseId, rule.range, rule.inc);
        if (!found && t && t.nextWeightLb > t.lastWeightLb && !b.targets[idx]!.includes('hold')) found = { date: d, exerciseId: p.exerciseId, idx };
      });
    }
    expect(found).not.toBeNull();
    const f = found!;
    const visible = sets.filter((s) => s.date < f.date);
    const rule = DEMO_PROGRESSION[f.exerciseId]!;
    const t = nextTarget(visible, f.exerciseId, rule.range, rule.inc)!;
    const painful = Object.fromEntries(visible.filter((s) => s.exerciseId === f.exerciseId && s.date === t.lastDate).map((s) => [s.key, { pain: 4 }]));
    const dayInput = await input(f.date);
    expect(buildDailyBrief(dayInput).targets[f.idx]).toContain(`@ ${t.nextWeightLb} lb`);
    expect(buildDailyBrief({ ...dayInput, setContext: painful }).targets[f.idx]).toContain(`@ ${t.lastWeightLb} lb (hold load: pain 4/10 last session)`);
  });
});
