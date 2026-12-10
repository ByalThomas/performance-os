import { generateDemoWorkouts, withRealWorldNoise } from './generator';
import { EXERCISES } from './exercises';
import { InMemoryStore, MockWorkoutSource } from '../integrations/mockSource';
import { runSync } from '../automation/syncEngine';

/** Fixed clock so the demo is reproducible. */
export const DEMO_NOW = new Date('2026-09-21T05:00:00Z');

/** Builds the initial demo state: a noisy synthetic export, synced once in full mode. */
export async function createDemoState() {
  const raw = withRealWorldNoise(generateDemoWorkouts());
  const source = new MockWorkoutSource(raw, 10);
  const store = new InMemoryStore();
  await runSync(source, store, EXERCISES, { mode: 'full', now: () => DEMO_NOW });
  return { raw, source, store };
}

export type DemoState = Awaited<ReturnType<typeof createDemoState>>;
