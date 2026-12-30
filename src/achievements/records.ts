/**
 * Achievement detection: personal records, first-time baselines and meaningful improvements.
 *
 * In production this runs as a scheduled AI job that follows written rules. Here the same rules are
 * implemented as deterministic code over the synthetic data, so the results are reproducible and testable.
 *
 * Rules:
 * - Each exercise is compared only with its own earlier working sets. Different exercises (including
 *   distinct variants of one movement) are never merged.
 * - Every set in a workout is compared with the record as it stood BEFORE that workout. One event is kept per
 *   (workout, exercise, record type, load); the best qualifying set is the event.
 * - No history → one baseline row, never a record.
 * - A rep record at a load below 80% of the exercise's heaviest working weight is a "meaningful improvement",
 *   not a record.
 * - Sets flagged injury-affected never set or hold a record. Excluding them never lowers the bar: a new value must
 *   beat the excluded best too, otherwise it is a meaningful improvement.
 * - Pain is context, not invalidation: a valid set with pain still counts, but is labelled and is never a basis for
 *   progression.
 * - Equipment comparability has three states. "Unknown" puts the row under review: visible, but not counted.
 * - Keys are deterministic, so re-running detection never duplicates a row.
 */
import type { Exercise, SetRecord, WorkoutRecord } from '../models/types';

export type RecordKind = 'baseline' | 'record' | 'improvement';
export type RecordType = 'working-weight' | 'reps-at-weight' | 'reps' | 'baseline';
export type ReviewStatus = 'confirmed' | 'review-equipment';
export type Comparability = 'comparable' | 'different' | 'unknown';

/** Extra per-set context that a workout app does not export. Synthetic in this demo. */
export interface SetContext {
  /** Reported pain for the set, 0–10. Missing = not recorded (never "pain-free"). */
  pain?: number;
  /** The set was performed with an injury-related limitation and must not set or hold a record. */
  injuryAffected?: boolean;
}

export interface Achievement {
  /** `${workoutId}|${exerciseId}|${type}|${loadLb or -}`: stable across re-runs. */
  key: string;
  workoutId: string;
  exerciseId: string;
  date: string;
  kind: RecordKind;
  type: RecordType;
  previous: { weightLb: number | null; reps: number; date: string } | null;
  value: { weightLb: number | null; reps: number };
  /** Absolute improvement in the record's unit (lb for weight, reps otherwise). */
  improvement: number | null;
  /** Rounded to one decimal; null without a positive previous value. */
  improvementPct: number | null;
  review: ReviewStatus;
  /** Pain of 4/10 or more on the qualifying set: counted, labelled, never a progression basis. */
  painContext: number | null;
  setKeys: string[];
  note?: string;
}

export interface DetectOptions {
  context?: Record<string, SetContext>;
  /** Equipment comparability per exercise; anything not listed is "comparable". */
  comparability?: Record<string, Comparability>;
  /** Fraction of the heaviest working weight below which a rep record is only an improvement. Default 0.8. */
  lighterLoadFraction?: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

interface Best {
  weightLb: number | null;
  reps: number;
  date: string;
}

/** Detects achievements for every live workout, in chronological order. Pure and idempotent. */
export function detectAchievements(
  workouts: WorkoutRecord[],
  sets: SetRecord[],
  exercises: Exercise[],
  opts: DetectOptions = {},
): Achievement[] {
  const ctx = opts.context ?? {};
  const fraction = opts.lighterLoadFraction ?? 0.8;
  const known = new Set(exercises.map((e) => e.id));
  const live = workouts.filter((w) => !w.removedAtSource).sort((a, b) => a.date.localeCompare(b.date) || a.sourceId.localeCompare(b.sourceId));
  const liveIds = new Set(live.map((w) => w.sourceId));
  const working = sets.filter((s) => s.role === 'working' && s.reps != null && s.reps > 0 && liveIds.has(s.workoutSourceId) && known.has(s.exerciseId));

  /** Valid history per exercise, and the best value among excluded (injury-affected) sets. */
  const history = new Map<string, SetRecord[]>();
  const excluded = new Map<string, SetRecord[]>();
  const out: Achievement[] = [];

  for (const w of live) {
    const inWorkout = working.filter((s) => s.workoutSourceId === w.sourceId);
    const byExercise = new Map<string, SetRecord[]>();
    for (const s of inWorkout) byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s]);

    for (const [exerciseId, all] of byExercise) {
      const valid = all.filter((s) => !ctx[s.key]?.injuryAffected);
      const hist = history.get(exerciseId) ?? [];
      const excl = excluded.get(exerciseId) ?? [];
      const review: ReviewStatus = opts.comparability?.[exerciseId] === 'unknown' ? 'review-equipment' : 'confirmed';
      const pain = (s: SetRecord) => {
        const p = ctx[s.key]?.pain;
        return p != null && p >= 4 ? p : null;
      };

      if (valid.length > 0 && hist.length === 0) {
        const best = [...valid].sort((a, b) => (b.weightLb ?? 0) - (a.weightLb ?? 0) || b.reps! - a.reps!)[0]!;
        out.push({
          key: `${w.sourceId}|${exerciseId}|baseline|-`,
          workoutId: w.sourceId,
          exerciseId,
          date: w.date,
          kind: 'baseline',
          type: 'baseline',
          previous: null,
          value: { weightLb: best.weightLb, reps: best.reps! },
          improvement: null,
          improvementPct: null,
          review,
          painContext: pain(best),
          setKeys: valid.map((s) => s.key),
        });
      } else if (valid.length > 0) {
        const bodyweight = valid.every((s) => s.weightLb == null) && hist.every((s) => s.weightLb == null);
        if (bodyweight) {
          const prev = bestReps(hist);
          const exBest = bestReps(excl);
          const top = bestReps(valid)!;
          if (prev && top.reps > prev.reps) {
            const beatsExcluded = !exBest || top.reps > exBest.reps;
            out.push(event(w, exerciseId, 'reps', null, top, prev, beatsExcluded ? 'record' : 'improvement', review, valid, pain, exBest));
          }
        } else {
          const heaviestBefore = maxWeight(hist);
          const excludedHeaviest = maxWeight(excl);
          const topWeight = maxWeight(valid);
          // Working-weight record: heaviest load ever.
          if (heaviestBefore && topWeight && topWeight.weightLb! > heaviestBefore.weightLb!) {
            const beatsExcluded = !excludedHeaviest || topWeight.weightLb! > excludedHeaviest.weightLb!;
            out.push(event(w, exerciseId, 'working-weight', null, topWeight, heaviestBefore, beatsExcluded ? 'record' : 'improvement', review, valid, pain, excludedHeaviest));
          }
          // Rep records at loads that already exist in history.
          const loads = [...new Set(valid.map((s) => s.weightLb).filter((x): x is number => x != null))];
          for (const load of loads) {
            const prev = bestReps(hist.filter((s) => s.weightLb === load));
            if (!prev) continue;
            const top = bestReps(valid.filter((s) => s.weightLb === load))!;
            if (top.reps <= prev.reps) continue;
            const exBest = bestReps(excl.filter((s) => s.weightLb === load));
            const lighter = heaviestBefore ? load < heaviestBefore.weightLb! * fraction : false;
            const beatsExcluded = !exBest || top.reps > exBest.reps;
            const kind: RecordKind = lighter || !beatsExcluded ? 'improvement' : 'record';
            const a = event(w, exerciseId, 'reps-at-weight', load, top, prev, kind, review, valid.filter((s) => s.weightLb === load), pain, exBest);
            if (lighter) a.note = `Load is below ${Math.round(fraction * 100)}% of the ${heaviestBefore!.weightLb} lb working-weight best, so it is not counted as a record.`;
            out.push(a);
          }
        }
      }
      history.set(exerciseId, [...hist, ...valid]);
      excluded.set(exerciseId, [...excl, ...all.filter((s) => ctx[s.key]?.injuryAffected)]);
    }
  }
  return out;
}

function bestReps(sets: SetRecord[]): Best | null {
  if (sets.length === 0) return null;
  const s = [...sets].sort((a, b) => b.reps! - a.reps! || a.date.localeCompare(b.date))[0]!;
  return { weightLb: s.weightLb, reps: s.reps!, date: s.date };
}

/** Heaviest load; among sets at that load, the most reps. */
function maxWeight(sets: SetRecord[]): Best | null {
  const loaded = sets.filter((s) => s.weightLb != null);
  if (loaded.length === 0) return null;
  const s = [...loaded].sort((a, b) => b.weightLb! - a.weightLb! || b.reps! - a.reps! || a.date.localeCompare(b.date))[0]!;
  return { weightLb: s.weightLb, reps: s.reps!, date: s.date };
}

function event(
  w: WorkoutRecord,
  exerciseId: string,
  type: RecordType,
  load: number | null,
  top: Best,
  prev: Best,
  kind: RecordKind,
  review: ReviewStatus,
  qualifying: SetRecord[],
  pain: (s: SetRecord) => number | null,
  excludedBest: Best | null,
): Achievement {
  const byWeight = type === 'working-weight';
  const newV = byWeight ? top.weightLb! : top.reps;
  const oldV = byWeight ? prev.weightLb! : prev.reps;
  const best = qualifying.find((s) => (byWeight ? s.weightLb === top.weightLb : s.reps === top.reps && (load == null || s.weightLb === load)));
  const a: Achievement = {
    key: `${w.sourceId}|${exerciseId}|${type}|${load ?? '-'}`,
    workoutId: w.sourceId,
    exerciseId,
    date: w.date,
    kind,
    type,
    previous: prev,
    value: { weightLb: top.weightLb, reps: top.reps },
    improvement: r1(newV - oldV),
    improvementPct: oldV > 0 ? r1(((newV - oldV) / oldV) * 100) : null,
    review,
    painContext: best ? pain(best) : null,
    setKeys: qualifying.map((s) => s.key),
  };
  if (kind === 'improvement' && excludedBest && type !== 'reps-at-weight') {
    a.note = `Below an injury-affected earlier best (${excludedBest.weightLb != null ? `${excludedBest.weightLb} lb × ` : ''}${excludedBest.reps} reps, ${excludedBest.date}).`;
  }
  return a;
}

/** Confirmed personal record: a record that is not under review. */
export const isConfirmedRecord = (a: Achievement) => a.kind === 'record' && a.review === 'confirmed';

export interface LatestSummary {
  workout: WorkoutRecord;
  records: Achievement[];
  exercises: number;
  baselines: Achievement[];
  improvements: Achievement[];
  underReview: Achievement[];
  workingSets: number;
}

/** The headline for the most recent workout. It stays until a newer workout is processed. */
export function latestSummary(workouts: WorkoutRecord[], achievements: Achievement[], sets: SetRecord[]): LatestSummary | null {
  const latest = workouts.filter((w) => !w.removedAtSource).sort((a, b) => a.date.localeCompare(b.date) || a.sourceId.localeCompare(b.sourceId)).at(-1);
  if (!latest) return null;
  const mine = achievements.filter((a) => a.workoutId === latest.sourceId);
  const records = mine.filter(isConfirmedRecord).sort((a, b) => (b.improvementPct ?? 0) - (a.improvementPct ?? 0));
  return {
    workout: latest,
    records,
    exercises: new Set(records.map((r) => r.exerciseId)).size,
    baselines: mine.filter((a) => a.kind === 'baseline' && a.review === 'confirmed'),
    improvements: mine.filter((a) => a.kind === 'improvement' && a.review === 'confirmed'),
    underReview: mine.filter((a) => a.review !== 'confirmed'),
    workingSets: sets.filter((s) => s.workoutSourceId === latest.sourceId && s.role === 'working').length,
  };
}

/** Counts for one Monday–Sunday week, by workout date (catch-up rows count toward their workout's week). */
export function weekCounts(achievements: Achievement[], weekStartIso: string, weekEndIso: string) {
  const inWeek = achievements.filter((a) => a.date >= weekStartIso && a.date <= weekEndIso && a.review === 'confirmed');
  return {
    records: inWeek.filter((a) => a.kind === 'record').length,
    baselines: inWeek.filter((a) => a.kind === 'baseline').length,
    improvements: inWeek.filter((a) => a.kind === 'improvement').length,
  };
}

/** Readable improvement, e.g. "+20 lb (+10.8%)" or "+1 rep (+12.5%)". */
export function formatImprovement(a: Achievement): string {
  if (a.improvement == null) return '';
  const unit = a.type === 'working-weight' ? 'lb' : a.improvement === 1 ? 'rep' : 'reps';
  return `+${a.improvement} ${unit}${a.improvementPct != null ? ` (+${a.improvementPct}%)` : ''}`;
}

/** Readable value with units, e.g. "205 lb × 10 reps" or "12 reps". */
export function formatValue(v: { weightLb: number | null; reps: number }): string {
  return v.weightLb != null ? `${v.weightLb} lb × ${v.reps} reps` : `${v.reps} reps`;
}

export const TYPE_LABEL: Record<RecordType, string> = {
  'working-weight': 'Working-weight record',
  'reps-at-weight': 'Rep record at weight',
  reps: 'Rep record',
  baseline: 'First-time baseline',
};

/** The most relevant confirmed records for an exercise and planned load: the working-weight record and, if one exists, the rep record at that load. */
export function recordContext(achievements: Achievement[], exerciseId: string, plannedLb: number | null): Achievement[] {
  const confirmed = achievements.filter((a) => a.exerciseId === exerciseId && isConfirmedRecord(a));
  const latestOf = (pred: (a: Achievement) => boolean) => confirmed.filter(pred).sort((a, b) => b.date.localeCompare(a.date))[0];
  const picks = [
    latestOf((a) => a.type === 'working-weight' || a.type === 'reps'),
    plannedLb != null ? latestOf((a) => a.type === 'reps-at-weight' && a.value.weightLb === plannedLb) : undefined,
  ];
  return picks.filter((a): a is Achievement => a !== undefined);
}
