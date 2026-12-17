import { generateDemoWorkouts, withRealWorldNoise } from './generator';
import { EXERCISES } from './exercises';
import { InMemoryStore, MockWorkoutSource } from '../integrations/mockSource';
import { runSync } from '../automation/syncEngine';
import { buildManifest } from '../automation/safeguards';
import { indexRegistry } from '../registry/registry';
import { DEMO_MODULES } from './configModules';
import { DEMO_REGISTRY } from './registry';
import { generateSkillLog } from './skillLog';

/** Fixed clock so the demo is reproducible. */
export const DEMO_NOW = new Date('2026-09-21T05:00:00Z');
/** The day the dashboard is viewed "as of": the morning after the block's last session. */
export const DEMO_TODAY = '2026-09-07';

/** Builds the initial demo state: a noisy synthetic export, synced once in full mode, plus the v2 datasets. */
export async function createDemoState() {
  const raw = withRealWorldNoise(generateDemoWorkouts());
  const source = new MockWorkoutSource(raw, 10);
  const store = new InMemoryStore();
  await runSync(source, store, EXERCISES, { mode: 'full', now: () => DEMO_NOW });
  return {
    raw,
    source,
    store,
    registry: indexRegistry(structuredClone(DEMO_REGISTRY)),
    skillLog: generateSkillLog(),
    /** Manifest recorded at "deploy" time, and the live (editable) modules the Sync Lab can tamper with. */
    manifest: buildManifest(DEMO_MODULES),
    modules: structuredClone(DEMO_MODULES),
  };
}

export type DemoState = Awaited<ReturnType<typeof createDemoState>>;
