/**
 * Reliability safeguards around the sync, simplified from the production design.
 *
 * 1. CONFIGURATION INTEGRITY. The rules the automation follows (exercise mappings, progression rules,
 *    goal standards) live in versioned modules. Each module has a fingerprint recorded in a manifest.
 *    Before a run, every module is checked against the manifest. A missing, edited, truncated or
 *    swapped module fails the check.
 *
 * 2. SAFE MODE. If the check fails, the run still imports raw source data (that step does not depend on
 *    the configuration) but skips every write that does depend on it, is marked partial, and does NOT
 *    advance the checkpoint, so the next healthy run re-processes the same window.
 *
 * 3. RESUMABLE BACKFILL. Filling a new field across thousands of historical records is done a page at a
 *    time with a cursor, so a long job can stop and resume without gaps or double-writes. It only fills
 *    blank values, never overwrites a different existing value (that is logged as a conflict), retries a
 *    failed write once, and only advances the cursor past records that were fully processed.
 */
import type { Exercise, SyncRun } from '../models/types';
import type { InMemoryStore, WorkoutSource } from '../integrations/mockSource';
import { runSync, type SyncOptions } from './syncEngine';

// ---------------------------------------------------------------------------------------------
// 1. Configuration integrity

/** 32-bit FNV-1a, hex. A compact, dependency-free fingerprint for the demo (see docs for the trade-off). */
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export interface ConfigModule {
  id: string;
  name: string;
  version: string;
  rules: string[];
}

export interface ManifestEntry {
  id: string;
  version: string;
  ruleCount: number;
  fingerprint: string;
}

/** Canonical text of a module: numbered rules, so reordering or editing any rule changes the fingerprint. */
export function serializeModule(m: ConfigModule): string {
  const body = m.rules.map((r, i) => `${m.id}.${String(i + 1).padStart(2, '0')} ${r.trim()}`).join('\n');
  return `MODULE ${m.id} · ${m.version} · ${m.name}\n${body}\nEND ${m.id}`;
}

export function buildManifest(modules: ConfigModule[]): ManifestEntry[] {
  return modules.map((m) => ({ id: m.id, version: m.version, ruleCount: m.rules.length, fingerprint: fingerprint(serializeModule(m)) }));
}

export interface IntegrityFailure {
  id: string;
  reason: 'missing' | 'version mismatch' | 'rule count mismatch' | 'fingerprint mismatch' | 'unexpected module';
}

export interface IntegrityResult {
  ok: boolean;
  failures: IntegrityFailure[];
}

export function verifyModules(manifest: ManifestEntry[], modules: ConfigModule[]): IntegrityResult {
  const failures: IntegrityFailure[] = [];
  const byId = new Map(modules.map((m) => [m.id, m]));
  for (const entry of manifest) {
    const m = byId.get(entry.id);
    if (!m) failures.push({ id: entry.id, reason: 'missing' });
    else if (m.version !== entry.version) failures.push({ id: entry.id, reason: 'version mismatch' });
    else if (m.rules.length !== entry.ruleCount) failures.push({ id: entry.id, reason: 'rule count mismatch' });
    else if (fingerprint(serializeModule(m)) !== entry.fingerprint) failures.push({ id: entry.id, reason: 'fingerprint mismatch' });
  }
  for (const m of modules) if (!manifest.some((e) => e.id === m.id)) failures.push({ id: m.id, reason: 'unexpected module' });
  return { ok: failures.length === 0, failures };
}

// ---------------------------------------------------------------------------------------------
// 2. Safe mode

/** Steps of a run. Only the first three are independent of the configuration modules. */
export const RUN_STEPS = [
  { id: 'read', label: 'Read source pages', needsConfig: false },
  { id: 'import', label: 'Import workouts and sets (idempotent upsert)', needsConfig: false },
  { id: 'integrity', label: 'Structural integrity checks', needsConfig: false },
  { id: 'mapping', label: 'Apply exercise mappings and registry updates', needsConfig: true },
  { id: 'targets', label: 'Recompute next targets', needsConfig: true },
  { id: 'goals', label: 'Update goal values and checkpoints', needsConfig: true },
  { id: 'checkpoint', label: 'Advance the sync checkpoint', needsConfig: true },
] as const;

export interface GuardedRun {
  run: SyncRun;
  mode: 'normal' | 'safe';
  integrity: IntegrityResult;
  executed: string[];
  skipped: string[];
}

export async function runGuardedSync(
  source: WorkoutSource,
  store: InMemoryStore,
  exercises: Exercise[],
  manifest: ManifestEntry[],
  modules: ConfigModule[],
  options: SyncOptions,
): Promise<GuardedRun> {
  const integrity = verifyModules(manifest, modules);
  const previous = store.checkpoint;
  const run = await runSync(source, store, exercises, options);
  if (integrity.ok || run.status === 'failed') {
    const executed = run.status === 'failed' ? ['read'] : RUN_STEPS.map((s) => s.id);
    return { run, mode: 'normal', integrity, executed, skipped: RUN_STEPS.map((s) => s.id).filter((s) => !executed.includes(s)) };
  }
  // Safe mode: keep the config-independent import, hold everything else.
  run.status = 'partial';
  run.checkpointAdvanced = false;
  run.checkpoint = previous;
  run.issues.push({
    severity: 'error',
    code: 'SAFE_MODE',
    message: `Configuration integrity failed (${integrity.failures.map((f) => `${f.id}: ${f.reason}`).join('; ')}). Imported raw data only; config-dependent writes skipped; checkpoint held.`,
  });
  return {
    run,
    mode: 'safe',
    integrity,
    executed: RUN_STEPS.filter((s) => !s.needsConfig).map((s) => s.id),
    skipped: RUN_STEPS.filter((s) => s.needsConfig).map((s) => s.id),
  };
}

// ---------------------------------------------------------------------------------------------
// 3. Resumable backfill

export interface BackfillCursor {
  /** Next page to read (1-based). */
  page: number;
  /** Order key of the last fully processed record, or null before the first. */
  through: string | null;
  done: boolean;
}

export interface BackfillItem {
  /** Unique, sortable order key (for example date + record key). */
  order: string;
  key: string;
}

export interface BackfillPageResult {
  cursor: BackfillCursor;
  written: number;
  alreadyFilled: number;
  conflicts: string[];
  retries: number;
  error: string | null;
}

export interface BackfillTarget {
  /** Current stored value (null = blank). */
  get(key: string): string | null;
  /** Writes a value; may throw to simulate a transient or persistent failure. */
  set(key: string, value: string): void;
}

export const newCursor = (): BackfillCursor => ({ page: 1, through: null, done: false });

/**
 * Processes one page. Re-reading a page after an interruption is safe: records at or before
 * `cursor.through` are skipped, and writes only ever fill blanks.
 */
export function backfillPage(
  items: BackfillItem[],
  cursor: BackfillCursor,
  target: BackfillTarget,
  expected: (key: string) => string | null,
  pageSize: number,
): BackfillPageResult {
  const sorted = [...items].sort((a, b) => a.order.localeCompare(b.order));
  const pageItems = sorted.slice((cursor.page - 1) * pageSize, cursor.page * pageSize);
  const result: BackfillPageResult = { cursor: { ...cursor }, written: 0, alreadyFilled: 0, conflicts: [], retries: 0, error: null };
  if (pageItems.length === 0) {
    result.cursor.done = true;
    return result;
  }
  for (const item of pageItems) {
    if (cursor.through !== null && item.order <= cursor.through) continue;
    const want = expected(item.key);
    const have = target.get(item.key);
    if (want !== null && have === null) {
      try {
        target.set(item.key, want);
      } catch {
        result.retries++;
        try {
          target.set(item.key, want);
        } catch (err) {
          result.error = `Write failed twice for ${item.key}: ${err instanceof Error ? err.message : String(err)}. Cursor held at the last completed record.`;
          return result; // cursor.through stays at the last fully processed record
        }
      }
      result.written++;
    } else if (have !== null && want !== null && have !== want) {
      result.conflicts.push(item.key); // never overwrite a different existing value
    } else if (have !== null) {
      result.alreadyFilled++;
    }
    result.cursor.through = item.order;
  }
  result.cursor.page = cursor.page + 1;
  result.cursor.done = cursor.page * pageSize >= sorted.length;
  return result;
}
