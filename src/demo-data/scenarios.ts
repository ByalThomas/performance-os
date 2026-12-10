import type { RawWorkout } from '../models/types';

/**
 * Scripted source-side changes for the Sync Lab, applied to a copy of the source data.
 * Each returns the new source data and a description of what changed.
 */
export function applyNewActivity(data: RawWorkout[], step: number): { data: RawWorkout[]; description: string } {
  const out = structuredClone(data).filter((w) => !w.sourceId.startsWith('demo-dup'));
  const live = out.filter((w) => !w.deleted);
  const last = live.at(-1)!;
  const stamp = (minutes: number) => new Date(Date.parse(last.updatedAt) + (step * 60 + minutes) * 60_000).toISOString();

  // 1. A new session is logged.
  const fresh = structuredClone(last);
  fresh.sourceId = `demo-new-${step}`;
  fresh.title = `${last.title} (new)`;
  fresh.startedAt = stamp(1);
  fresh.endedAt = stamp(60);
  fresh.updatedAt = stamp(60);
  out.push(fresh);

  // 2. An earlier session is edited: the last set gets one more rep.
  const edited = live.at(-2)!;
  const target = out.find((w) => w.sourceId === edited.sourceId)!;
  const lastSet = target.sets.at(-1)!;
  lastSet.reps = (lastSet.reps ?? 0) + 1;
  target.updatedAt = stamp(61);

  // 3. A session is deleted in the source app.
  const removed = live.at(-3)!;
  const del = out.find((w) => w.sourceId === removed.sourceId)!;
  del.deleted = true;
  del.updatedAt = stamp(62);

  return {
    data: out,
    description: `Logged ${fresh.sourceId}, edited ${edited.sourceId} (+1 rep), deleted ${removed.sourceId} at the source.`,
  };
}
