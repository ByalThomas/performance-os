import { blockWeek, scoreExercise, sessionOn, weekAdherence } from '../src/blocks/adherence';
import { DEMO_ANNOTATIONS, DEMO_BLOCK } from '../src/demo-data/block';
import { createDemoState } from '../src/demo-data/demoState';

describe('exercise scoring', () => {
  it('classifies done, partial, missed, modified and deferred', () => {
    expect(scoreExercise('x', 3, 4)).toMatchObject({ state: 'done', done: 3 }); // extra sets are not over-credited
    expect(scoreExercise('x', 3, 2)).toMatchObject({ state: 'partial', partial: 2, missed: 1 });
    expect(scoreExercise('x', 3, 0)).toMatchObject({ state: 'missed', missed: 3 });
    expect(scoreExercise('x', 3, 2, { state: 'modified', reason: 'r' })).toMatchObject({ state: 'modified', modified: 2, deferred: 1, missed: 0 });
    expect(scoreExercise('x', 3, 0, { state: 'deferred', reason: 'r' })).toMatchObject({ state: 'deferred', deferred: 3, missed: 0 });
  });
});

describe('block weeks', () => {
  it('counts weeks from the block start and handles before/after', () => {
    expect(blockWeek(DEMO_BLOCK, '2026-08-02')).toBe(0);
    expect(blockWeek(DEMO_BLOCK, '2026-08-03')).toBe(1);
    expect(blockWeek(DEMO_BLOCK, '2026-08-09')).toBe(1);
    expect(blockWeek(DEMO_BLOCK, '2026-09-13')).toBe(6);
    expect(blockWeek(DEMO_BLOCK, '2026-09-14')).toBe(7);
    expect(sessionOn(DEMO_BLOCK, '2026-08-05')).toBeNull(); // Wednesday: recovery day
    expect(sessionOn(DEMO_BLOCK, '2026-08-06')?.id).toBe('lower-b');
  });
});

describe('weekly adherence on the demo data', () => {
  it('excludes deferred work from the denominator and never counts it as missed', async () => {
    const { store } = await createDemoState();
    const recoveryWeek = weekAdherence(DEMO_BLOCK, 2, [...store.workouts.values()], [...store.sets.values()], DEMO_ANNOTATIONS, '2026-09-21');
    expect(recoveryWeek.sessions.map((s) => s.status)).toEqual(['not logged', 'completed', 'completed', 'deferred (recovery)']);
    expect(recoveryWeek.totals).toEqual({ prescribed: 31, done: 14, modified: 0, partial: 0, deferred: 8, missed: 9 });
    expect(recoveryWeek.setAdherence).toBe(61); // 14 / (31 − 8)
    expect(recoveryWeek.sessionAdherence).toBe(67); // 2 / (4 − 1)
  });

  it('counts modified work as adherent', async () => {
    const { store } = await createDemoState();
    const firstWeek = weekAdherence(DEMO_BLOCK, 1, [...store.workouts.values()], [...store.sets.values()], DEMO_ANNOTATIONS, '2026-09-21');
    expect(firstWeek.totals.modified).toBe(6);
    expect(firstWeek.setAdherence).toBe(100);
  });

  it('marks future sessions as upcoming and leaves them out of both ratios', async () => {
    const { store } = await createDemoState();
    const w = weekAdherence(DEMO_BLOCK, 5, [...store.workouts.values()], [...store.sets.values()], [], '2026-09-03');
    expect(w.sessions.map((s) => s.status)).toEqual(['completed', 'completed', 'upcoming', 'upcoming']);
    expect(w.scheduledDue).toBe(2);
    expect(w.sessionAdherence).toBe(100);
  });

  it('a workout removed at the source no longer counts as completed', async () => {
    const { store } = await createDemoState();
    const workouts = [...store.workouts.values()].map((w) => (w.date === '2026-09-04' ? { ...w, removedAtSource: true } : w));
    const w = weekAdherence(DEMO_BLOCK, 5, workouts, [...store.sets.values()], [], '2026-09-21');
    expect(w.sessions.at(-1)?.status).toBe('not logged');
  });
});
