/**
 * Training analytics computed from normalised set records.
 * Formulas are standard, publicly documented methods (Epley e1RM, least-squares trend, double progression).
 */
import type { Exercise, Goal, SetRecord, WorkoutRecord } from '../models/types';
import { UNMAPPED_PREFIX } from '../automation/normalize';

/** Epley estimated one-rep max. Returns null when weight or reps are unknown, or reps exceed 12 (too unreliable). */
export function epley(weightLb: number | null, reps: number | null): number | null {
  if (weightLb == null || reps == null || reps < 1 || weightLb <= 0) return null;
  if (reps > 12) return null;
  return reps === 1 ? weightLb : Math.round(weightLb * (1 + reps / 30) * 10) / 10;
}

/** Monday (UTC) of the week containing the date, as YYYY-MM-DD. */
export function weekStart(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

const activeSets = (sets: SetRecord[], workouts: Map<string, WorkoutRecord>) =>
  sets.filter((s) => !workouts.get(s.workoutSourceId)?.removedAtSource);

export interface Filters {
  from?: string;
  to?: string;
  exerciseId?: string;
}

export function applyFilters(sets: SetRecord[], f: Filters): SetRecord[] {
  return sets.filter(
    (s) => (!f.from || s.date >= f.from) && (!f.to || s.date <= f.to) && (!f.exerciseId || s.exerciseId === f.exerciseId),
  );
}

export interface WeeklyPoint {
  week: string;
  value: number;
}

/** Best e1RM per week for one exercise (working sets only). */
export function weeklyBestE1rm(sets: SetRecord[], exerciseId: string): WeeklyPoint[] {
  const best = new Map<string, number>();
  for (const s of sets) {
    if (s.exerciseId !== exerciseId || s.role !== 'working') continue;
    const e = epley(s.weightLb, s.reps);
    if (e == null) continue;
    const w = weekStart(s.date);
    best.set(w, Math.max(best.get(w) ?? 0, e));
  }
  return [...best].sort(([a], [b]) => a.localeCompare(b)).map(([week, value]) => ({ week, value }));
}

/** Weekly tonnage (weight × reps) of working sets with known weight. */
export function weeklyVolume(sets: SetRecord[]): WeeklyPoint[] {
  const vol = new Map<string, number>();
  for (const s of sets) {
    if (s.role !== 'working' || s.weightLb == null || s.reps == null) continue;
    const w = weekStart(s.date);
    vol.set(w, (vol.get(w) ?? 0) + s.weightLb * s.reps);
  }
  return [...vol].sort(([a], [b]) => a.localeCompare(b)).map(([week, value]) => ({ week, value: Math.round(value) }));
}

/** Sessions per week. */
export function weeklyFrequency(workouts: WorkoutRecord[]): WeeklyPoint[] {
  const freq = new Map<string, number>();
  for (const w of workouts) {
    if (w.removedAtSource) continue;
    const k = weekStart(w.date);
    freq.set(k, (freq.get(k) ?? 0) + 1);
  }
  return [...freq].sort(([a], [b]) => a.localeCompare(b)).map(([week, value]) => ({ week, value }));
}

/** Least-squares slope in units per week. Needs at least 3 points. */
export function trendPerWeek(points: WeeklyPoint[]): number | null {
  if (points.length < 3) return null;
  const xs = points.map((p) => Date.parse(p.week) / (7 * 86_400_000));
  const ys = points.map((p) => p.value);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (ys[i]! - my);
    den += (x - mx) ** 2;
  });
  return den === 0 ? null : Math.round((num / den) * 10) / 10;
}

export interface NextTarget {
  exerciseId: string;
  lastDate: string;
  lastWeightLb: number;
  lastReps: number[];
  suggestion: string;
  nextWeightLb: number;
}

/**
 * Double progression: when every working set in the last session reached the top of
 * the rep range, add load; otherwise keep the load and add reps.
 */
export function nextTarget(
  sets: SetRecord[],
  exerciseId: string,
  repRange: [number, number],
  incrementLb: number,
): NextTarget | null {
  const working = sets.filter((s) => s.exerciseId === exerciseId && s.role === 'working' && s.weightLb != null);
  if (working.length === 0) return null;
  const lastDate = working.reduce((d, s) => (s.date > d ? s.date : d), '');
  const last = working.filter((s) => s.date === lastDate);
  const top = Math.max(...last.map((s) => s.weightLb!));
  const topSets = last.filter((s) => s.weightLb === top);
  const reps = topSets.map((s) => s.reps ?? 0);
  const hitTop = reps.every((r) => r >= repRange[1]);
  return {
    exerciseId,
    lastDate,
    lastWeightLb: top,
    lastReps: reps,
    nextWeightLb: hitTop ? top + incrementLb : top,
    suggestion: hitTop
      ? `All sets reached ${repRange[1]} reps: add ${incrementLb} lb and restart at ${repRange[0]} reps.`
      : `Keep ${top} lb and add a rep to the lowest set (target ${repRange[1]} on every set).`,
  };
}

export interface GoalProgress {
  goal: Goal;
  currentLb: number | null;
  pct: number;
  trend: number | null;
  projectedLb: number | null;
  onPace: boolean | null;
  nextMilestone: { label: string; lb: number } | null;
}

/** Current = best e1RM in the 28 days up to `asOf`. Projection extends the weekly trend to the target date. */
export function goalProgress(sets: SetRecord[], goal: Goal, asOf: string): GoalProgress {
  const from = new Date(Date.parse(asOf) - 27 * 86_400_000).toISOString().slice(0, 10);
  const recent = weeklyBestE1rm(applyFilters(sets, { from, to: asOf }), goal.exerciseId);
  const currentLb = recent.length ? Math.max(...recent.map((p) => p.value)) : null;
  const all = weeklyBestE1rm(applyFilters(sets, { to: asOf }), goal.exerciseId);
  const trend = trendPerWeek(all);
  const weeksLeft = (Date.parse(goal.targetDate) - Date.parse(asOf)) / (7 * 86_400_000);
  const projectedLb = currentLb != null && trend != null ? Math.round(currentLb + trend * weeksLeft) : null;
  return {
    goal,
    currentLb,
    pct: currentLb ? Math.min(100, Math.round((currentLb / goal.targetLb) * 100)) : 0,
    trend,
    projectedLb,
    onPace: projectedLb == null ? null : projectedLb >= goal.targetLb,
    nextMilestone: goal.milestones.find((m) => currentLb == null || m.lb > currentLb) ?? null,
  };
}

export interface IntegrityCheck {
  name: string;
  passed: boolean;
  detail: string;
}

/** A handful of generic integrity checks, run after every sync. */
export function integrityChecks(
  workouts: Map<string, WorkoutRecord>,
  sets: Map<string, SetRecord>,
  exercises: Exercise[],
): IntegrityCheck[] {
  const allSets = [...sets.values()];
  const orphans = allSets.filter((s) => !workouts.has(s.workoutSourceId)).length;
  const listed = [...workouts.values()].flatMap((w) => w.setKeys);
  const duplicateKeys = listed.length - new Set(listed).size;
  const missing = listed.filter((k) => !sets.has(k)).length;
  const unmapped = allSets.filter((s) => s.exerciseId.startsWith(UNMAPPED_PREFIX));
  const known = new Set(exercises.map((e) => e.id));
  const badRefs = allSets.filter((s) => !s.exerciseId.startsWith(UNMAPPED_PREFIX) && !known.has(s.exerciseId)).length;
  const zeroWeights = allSets.filter((s) => s.weightLb === 0).length;
  return [
    { name: 'Unique set keys', passed: duplicateKeys === 0, detail: `${duplicateKeys} duplicate keys` },
    { name: 'No orphan sets', passed: orphans === 0, detail: `${orphans} sets without a workout` },
    { name: 'Workout ↔ set links complete', passed: missing === 0, detail: `${missing} missing set references` },
    { name: 'Exercise references valid', passed: badRefs === 0, detail: `${badRefs} unknown exercise IDs` },
    { name: 'Unknown weights stored as null, not 0', passed: zeroWeights === 0, detail: `${zeroWeights} zero weights` },
    {
      name: 'Unmapped exercises reviewed',
      passed: unmapped.length === 0,
      detail: unmapped.length
        ? `${unmapped.length} sets awaiting review: ${[...new Set(unmapped.map((s) => s.exerciseId.slice(UNMAPPED_PREFIX.length)))].join(', ')}`
        : 'none',
    },
  ];
}

export { activeSets };
