import { runSync } from '../src/automation/syncEngine';
import { EXERCISES } from '../src/demo-data/exercises';
import { generateDemoWorkouts, withRealWorldNoise } from '../src/demo-data/generator';
import { InMemoryStore, MockWorkoutSource } from '../src/integrations/mockSource';
import { integrityChecks } from '../src/analytics/metrics';

const now = () => new Date('2026-09-21T05:00:00Z');

async function setup() {
  const clean = generateDemoWorkouts();
  const source = new MockWorkoutSource(withRealWorldNoise(clean), 10);
  const store = new InMemoryStore();
  const first = await runSync(source, store, EXERCISES, { mode: 'full', now });
  return { clean, source, store, first };
}

describe('sync engine', () => {
  it('imports every unique workout once and skips the duplicated record', async () => {
    const { clean, store, first } = await setup();
    expect(first.workoutsAdded).toBe(clean.length);
    expect(store.workouts.size).toBe(clean.length);
    expect(first.duplicatesSkipped).toBe(1);
  });

  it('reports a partial run when sets are rejected, and still advances the checkpoint', async () => {
    const { first } = await setup();
    expect(first.status).toBe('partial');
    expect(first.issues.filter((i) => i.severity === 'error').map((i) => i.code)).toEqual(['NEGATIVE_REPS']);
    expect(first.checkpointAdvanced).toBe(true);
  });

  it('is idempotent: a second full run writes nothing', async () => {
    const { store, source } = await setup();
    const before = store.snapshot();
    const second = await runSync(source, store, EXERCISES, { mode: 'full', now });
    expect(second.workoutsAdded + second.workoutsUpdated + second.setsWritten).toBe(0);
    expect(store.snapshot().sets).toBe(before.sets);
    expect(store.snapshot().workouts).toBe(before.workouts);
  });

  it('incremental run picks up an edit, a deletion and a new workout only', async () => {
    const { store, source, clean } = await setup();
    const data = withRealWorldNoise(clean);
    const last = data.at(-1)!;
    const edited = data.at(-2)!;
    const removed = data.at(-3)!;
    edited.sets[edited.sets.length - 1]!.reps = 99;
    edited.updatedAt = '2026-09-21T09:00:00Z';
    removed.deleted = true;
    removed.updatedAt = '2026-09-21T09:01:00Z';
    data.push({ ...structuredClone(last), sourceId: 'demo-new', updatedAt: '2026-09-21T09:02:00Z' });
    source.setWorkouts(data);

    const run = await runSync(source, store, EXERCISES, { mode: 'incremental', now });
    expect(run).toMatchObject({ workoutsAdded: 1, workoutsUpdated: 1, workoutsRemoved: 1 });
    expect(store.workouts.get(removed.sourceId)?.removedAtSource).toBe(true);
    expect(store.workouts.has(removed.sourceId)).toBe(true); // soft delete only
    expect(run.checkpoint).toBe('2026-09-21T09:02:00Z');
  });

  it('a failed run does not advance the checkpoint and a retry recovers', async () => {
    const { store, source, clean } = await setup();
    const checkpoint = store.checkpoint;
    const data = withRealWorldNoise(clean);
    data.push({ ...structuredClone(data.at(-1)!), sourceId: 'demo-late', updatedAt: '2026-09-22T09:00:00Z' });
    source.setWorkouts(data);
    source.simulateFailureOnPage(1);
    const failed = await runSync(source, store, EXERCISES, { mode: 'incremental', now });
    expect(failed.status).toBe('failed');
    expect(store.checkpoint).toBe(checkpoint);

    source.simulateFailureOnPage(null);
    const retry = await runSync(source, store, EXERCISES, { mode: 'incremental', now });
    expect(retry.workoutsAdded).toBe(1);
    expect(store.checkpoint).toBe('2026-09-22T09:00:00Z');
  });

  it('passes integrity checks except the flagged unmapped exercise', async () => {
    const { store } = await setup();
    const checks = integrityChecks(store.workouts, store.sets, EXERCISES);
    expect(checks.filter((c) => !c.passed).map((c) => c.name)).toEqual(['Unmapped exercises reviewed']);
  });
});
