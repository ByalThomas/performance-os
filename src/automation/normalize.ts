import type { Exercise, RawSet, RawWorkout, SetRecord, ValidationIssue } from '../models/types';

export const LB_PER_KG = 2.2046226218;

/** Converts a weight to pounds rounded to 0.1. Unknown weights stay null: never 0. */
export function toPounds(weight: number | null | undefined, unit: 'kg' | 'lb' = 'lb'): number | null {
  if (weight === null || weight === undefined || Number.isNaN(weight)) return null;
  const lb = unit === 'kg' ? weight * LB_PER_KG : weight;
  return Math.round(lb * 10) / 10;
}

export const setKey = (workoutSourceId: string, exerciseIndex: number, setIndex: number) =>
  `${workoutSourceId}:${exerciseIndex}:${setIndex}`;

/**
 * Resolves a source exercise name to a registry entry by exact, case-insensitive
 * match on the canonical name or an alias. There is deliberately no fuzzy
 * matching: an unrecognised name is flagged for a human, not guessed.
 */
export function buildExerciseResolver(exercises: Exercise[]) {
  const index = new Map<string, string>();
  for (const ex of exercises) {
    for (const name of [ex.name, ...ex.aliases]) index.set(name.trim().toLowerCase(), ex.id);
  }
  return (name: string): string | null => index.get(name.trim().toLowerCase()) ?? null;
}

export const UNMAPPED_PREFIX = 'unmapped:';

/** Validates one raw set. Errors reject the set; warnings keep it with a flag. */
export function validateSet(raw: RawSet, workoutSourceId: string, resolvedId: string | null): ValidationIssue[] {
  const key = setKey(workoutSourceId, raw.exerciseIndex, raw.setIndex);
  const issues: ValidationIssue[] = [];
  const add = (severity: ValidationIssue['severity'], code: string, message: string) =>
    issues.push({ severity, code, message, workoutSourceId, setKey: key });

  if (raw.reps != null && raw.reps < 0) add('error', 'NEGATIVE_REPS', `Reps cannot be negative (${raw.reps}).`);
  if (raw.weight != null && raw.weight < 0) add('error', 'NEGATIVE_WEIGHT', `Weight cannot be negative (${raw.weight}).`);
  const lb = toPounds(raw.weight, raw.unit);
  if (lb != null && lb > 1500) add('error', 'IMPLAUSIBLE_WEIGHT', `Weight ${lb} lb is outside the plausible range.`);
  if (raw.reps == null) add('warning', 'MISSING_REPS', 'Reps were not recorded; set kept with reps unknown.');
  if (resolvedId === null)
    add('warning', 'UNKNOWN_EXERCISE', `"${raw.exerciseName}" is not in the exercise registry; kept and flagged for review.`);
  return issues;
}

/** Normalises a raw workout into set records, returning rejected-set issues alongside. */
export function normalizeWorkout(
  raw: RawWorkout,
  resolve: (name: string) => string | null,
): { sets: SetRecord[]; issues: ValidationIssue[]; durationMin: number | null } {
  const issues: ValidationIssue[] = [];
  const sets: SetRecord[] = [];
  const date = raw.startedAt.slice(0, 10);

  for (const s of raw.sets) {
    const resolvedId = resolve(s.exerciseName);
    const setIssues = validateSet(s, raw.sourceId, resolvedId);
    issues.push(...setIssues);
    if (setIssues.some((i) => i.severity === 'error')) continue;
    sets.push({
      key: setKey(raw.sourceId, s.exerciseIndex, s.setIndex),
      workoutSourceId: raw.sourceId,
      exerciseId: resolvedId ?? `${UNMAPPED_PREFIX}${s.exerciseName}`,
      date,
      role: s.type === 'warmup' ? 'warmup' : 'working',
      weightLb: toPounds(s.weight, s.unit),
      reps: s.reps ?? null,
    });
  }

  const durationMin = raw.endedAt ? Math.round((Date.parse(raw.endedAt) - Date.parse(raw.startedAt)) / 6000) / 10 : null;
  return { sets, issues, durationMin };
}
