import {
  backfillPage,
  buildManifest,
  fingerprint,
  newCursor,
  runGuardedSync,
  verifyModules,
  type BackfillItem,
  type BackfillTarget,
} from '../src/automation/safeguards';
import { DEMO_MODULES } from '../src/demo-data/configModules';
import { EXERCISES } from '../src/demo-data/exercises';
import { generateDemoWorkouts } from '../src/demo-data/generator';
import { InMemoryStore, MockWorkoutSource } from '../src/integrations/mockSource';

const now = () => new Date('2026-09-21T05:00:00Z');
const clone = () => structuredClone(DEMO_MODULES);

describe('configuration integrity', () => {
  it('fingerprints are stable and sensitive to any change', () => {
    expect(fingerprint('abc')).toBe(fingerprint('abc'));
    expect(fingerprint('abc')).not.toBe(fingerprint('abd'));
    expect(verifyModules(buildManifest(DEMO_MODULES), clone())).toEqual({ ok: true, failures: [] });
  });

  it('detects an edited rule, a truncated module, a missing module, a version swap and an unexpected module', () => {
    const manifest = buildManifest(DEMO_MODULES);
    const edited = clone();
    edited[0]!.rules[1] = 'Aliases may point anywhere.';
    expect(verifyModules(manifest, edited).failures).toEqual([{ id: 'M1', reason: 'fingerprint mismatch' }]);
    const truncated = clone();
    truncated[1]!.rules.pop();
    expect(verifyModules(manifest, truncated).failures).toEqual([{ id: 'M2', reason: 'rule count mismatch' }]);
    expect(verifyModules(manifest, clone().slice(0, 2)).failures).toEqual([{ id: 'M3', reason: 'missing' }]);
    const swapped = clone();
    swapped[2]!.version = '1.0.0';
    expect(verifyModules(manifest, swapped).failures).toEqual([{ id: 'M3', reason: 'version mismatch' }]);
    const reordered = clone();
    reordered[2]!.rules.reverse();
    expect(verifyModules(manifest, reordered).failures[0]?.reason).toBe('fingerprint mismatch');
    expect(verifyModules(manifest, [...clone(), { id: 'M9', name: 'x', version: '1', rules: [] }]).failures).toEqual([{ id: 'M9', reason: 'unexpected module' }]);
  });
});

describe('safe mode', () => {
  it('a failed integrity check imports raw data but holds the checkpoint and skips config-dependent steps', async () => {
    const source = new MockWorkoutSource(generateDemoWorkouts(), 10);
    const store = new InMemoryStore();
    const manifest = buildManifest(DEMO_MODULES);
    const tampered = clone();
    tampered[2]!.rules[0] = 'Any set counts toward a goal.';
    const safe = await runGuardedSync(source, store, EXERCISES, manifest, tampered, { mode: 'full', now });
    expect(safe.mode).toBe('safe');
    expect(safe.run.status).toBe('partial');
    expect(safe.run.checkpointAdvanced).toBe(false);
    expect(store.checkpoint).toBeNull();
    expect(store.workouts.size).toBeGreaterThan(0); // raw import still happened
    expect(safe.skipped).toEqual(['mapping', 'targets', 'goals', 'checkpoint']);
    expect(safe.run.issues.at(-1)?.code).toBe('SAFE_MODE');

    // Repairing the configuration lets the next run finish normally and advance the checkpoint, with no duplicates.
    const before = store.snapshot();
    const healthy = await runGuardedSync(source, store, EXERCISES, manifest, clone(), { mode: 'full', now });
    expect(healthy.mode).toBe('normal');
    expect(healthy.run.status).toBe('success');
    expect(store.checkpoint).not.toBeNull();
    expect(store.snapshot().sets).toBe(before.sets);
  });
});

describe('resumable backfill', () => {
  const items: BackfillItem[] = Array.from({ length: 25 }, (_, i) => ({ order: `2026-01-${String(i + 1).padStart(2, '0')}|k${i}`, key: `k${i}` }));
  const expected = (k: string) => `T-${k}`;
  function target(initial: Record<string, string> = {}, failOn?: { key: string; times: number }) {
    const data = new Map<string, string>(Object.entries(initial));
    let failures = 0;
    const t: BackfillTarget = {
      get: (k) => data.get(k) ?? null,
      set: (k, v) => {
        if (failOn && k === failOn.key && failures < failOn.times) {
          failures++;
          throw new Error('simulated write error');
        }
        data.set(k, v);
      },
    };
    return { t, data };
  }
  const runAll = (t: BackfillTarget, cursor = newCursor()) => {
    let total = 0;
    while (!cursor.done) {
      const r = backfillPage(items, cursor, t, expected, 10);
      total += r.written;
      if (r.error) return { cursor: r.cursor, total, error: r.error };
      cursor = r.cursor;
    }
    return { cursor, total, error: null };
  };

  it('fills every blank across pages, then is idempotent', () => {
    const { t, data } = target();
    expect(runAll(t).total).toBe(25);
    expect(data.size).toBe(25);
    expect(runAll(t).total).toBe(0);
  });

  it('never overwrites an existing different value: it logs a conflict', () => {
    const { t, data } = target({ k3: 'MANUAL', k4: 'T-k4' });
    const r = backfillPage(items, newCursor(), t, expected, 10);
    expect(r.conflicts).toEqual(['k3']);
    expect(r.alreadyFilled).toBe(1);
    expect(data.get('k3')).toBe('MANUAL');
  });

  it('retries a transient failure once and continues', () => {
    const { t } = target({}, { key: 'k12', times: 1 });
    const r = runAll(t);
    expect(r.error).toBeNull();
    expect(r.total).toBe(25);
  });

  it('stops on a persistent failure with the cursor at the last completed record, then resumes without gaps or repeats', () => {
    const { t, data } = target({}, { key: 'k12', times: 2 });
    const first = runAll(t);
    expect(first.error).toMatch(/failed twice/);
    expect(first.cursor.through).toBe(items[11]!.order);
    expect(first.cursor.page).toBe(2); // the interrupted page is read again
    expect(data.size).toBe(12);
    const resumed = runAll(t, first.cursor);
    expect(resumed.error).toBeNull();
    expect(resumed.total).toBe(13);
    expect(data.size).toBe(25);
  });
});
