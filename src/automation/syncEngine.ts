/**
 * Simulated sync engine: source → normalise → validate → de-duplicate → idempotent upsert.
 *
 * Properties this demonstrates (and the tests check):
 * - Idempotent: running twice with no source changes writes nothing the second time.
 * - Duplicate-safe: a record returned twice in one run is processed once.
 * - Checkpointed: the checkpoint advances only when a run completes; a failed run leaves it alone.
 * - Non-destructive: workouts deleted at the source are soft-deleted (flagged), not erased.
 */
import type { Exercise, SyncRun, ValidationIssue, WorkoutRecord } from '../models/types';
import type { InMemoryStore, WorkoutSource } from '../integrations/mockSource';
import { buildExerciseResolver, normalizeWorkout } from './normalize';

export interface SyncOptions {
  mode: 'full' | 'incremental';
  /** Incremental runs re-read this many days before the checkpoint to catch late edits. */
  lookbackDays?: number;
  now?: () => Date;
}

const DAY_MS = 86_400_000;

export async function runSync(
  source: WorkoutSource,
  store: InMemoryStore,
  exercises: Exercise[],
  { mode, lookbackDays = 3, now = () => new Date() }: SyncOptions,
): Promise<SyncRun> {
  const resolve = buildExerciseResolver(exercises);
  const startedAt = now().toISOString();
  const run: SyncRun = {
    id: `RUN-${String(store.runs.length + 1).padStart(3, '0')}`,
    startedAt,
    mode,
    status: 'success',
    pagesRead: 0,
    workoutsAdded: 0,
    workoutsUpdated: 0,
    workoutsUnchanged: 0,
    workoutsRemoved: 0,
    setsWritten: 0,
    duplicatesSkipped: 0,
    issues: [],
    checkpointAdvanced: false,
    checkpoint: store.checkpoint,
  };

  const previous = store.checkpoint;
  const since =
    mode === 'incremental' && previous ? new Date(Date.parse(previous) - lookbackDays * DAY_MS).toISOString() : null;

  const seen = new Set<string>();
  let maxUpdatedAt = previous;
  let page: number | null = 1;

  try {
    while (page !== null) {
      const result = await source.fetchPage(page, since);
      run.pagesRead++;
      for (const raw of result.workouts) {
        if (seen.has(raw.sourceId)) {
          run.duplicatesSkipped++;
          continue;
        }
        seen.add(raw.sourceId);
        if (!maxUpdatedAt || raw.updatedAt > maxUpdatedAt) maxUpdatedAt = raw.updatedAt;

        const existing = store.workouts.get(raw.sourceId);

        if (raw.deleted) {
          if (existing && !existing.removedAtSource) {
            existing.removedAtSource = true;
            existing.sourceUpdatedAt = raw.updatedAt;
            run.workoutsRemoved++;
          } else {
            run.workoutsUnchanged++;
          }
          continue;
        }

        if (existing && existing.sourceUpdatedAt === raw.updatedAt && !existing.removedAtSource) {
          run.workoutsUnchanged++;
          continue;
        }

        const { sets, issues, durationMin } = normalizeWorkout(raw, resolve);
        run.issues.push(...issues);

        let written = 0;
        for (const s of sets) {
          const prior = store.sets.get(s.key);
          if (!prior || JSON.stringify(prior) !== JSON.stringify(s)) {
            store.sets.set(s.key, s);
            written++;
          }
        }
        // Sets that disappeared from an edited workout are removed from that workout only.
        const newKeys = new Set(sets.map((s) => s.key));
        for (const oldKey of existing?.setKeys ?? []) if (!newKeys.has(oldKey)) store.sets.delete(oldKey);

        const record: WorkoutRecord = {
          sourceId: raw.sourceId,
          title: raw.title,
          date: raw.startedAt.slice(0, 10),
          durationMin,
          sourceUpdatedAt: raw.updatedAt,
          removedAtSource: false,
          setKeys: [...newKeys],
        };
        store.workouts.set(raw.sourceId, record);
        run.setsWritten += written;
        if (existing) run.workoutsUpdated++;
        else run.workoutsAdded++;
      }
      page = result.nextPage;
    }
  } catch (err) {
    run.issues.push({ severity: 'error', code: 'SOURCE_ERROR', message: err instanceof Error ? err.message : String(err) });
    run.status = 'failed';
  }

  if (run.status !== 'failed') {
    run.status = run.issues.some((i: ValidationIssue) => i.severity === 'error') ? 'partial' : 'success';
    run.checkpointAdvanced = true;
    run.checkpoint = maxUpdatedAt;
  }
  store.runs.push(run);
  return run;
}
