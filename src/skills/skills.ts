/**
 * Skill tracking with strict vs observed values.
 *
 * A bodyweight skill (a handstand, a front lever) is only meaningful at a given standard: correct form,
 * no assistance, on the right equipment. A long hold logged against a wall, or a hold with poor form,
 * is useful training information but is not proof that a goal was reached.
 *
 * - OBSERVED best: the best single set on the exact skill stage, whatever its quality. Informational.
 * - STRICT best: the best single set that is annotated Clean, unassisted, goal-eligible and on
 *   qualifying equipment. Only strict values count toward goals.
 * - Values are never summed across sets, stages, equipment or assisted variants.
 */
import { resolveTemplate, type RegistryEntry } from '../registry/registry';

export type Quality = 'clean' | 'partial' | 'failed' | 'unverified';
export const QUALITIES: Quality[] = ['clean', 'partial', 'failed', 'unverified'];

export interface SkillSet {
  id: string;
  date: string;
  templateId: string;
  /** Position of the set within its exercise, 1-based (matches "Set N" in notes). */
  setNumber: number;
  warmup: boolean;
  /** Seconds for holds, reps for dynamic skills. */
  value: number;
  /** Free-text exercise note as the athlete typed it in the workout app. */
  note: string | null;
}

export interface ParsedQuality {
  quality: Quality;
  source: 'note' | 'not annotated' | 'ambiguous';
  tags: Record<string, string>;
}

/**
 * Reads the line for one set from an exercise note in the format
 * `Set N | Quality: Clean|Partial|Failed|Unverified | key: value | …`.
 * Missing lines are "not annotated"; unrecognised quality words are "ambiguous". Neither is ever treated as Clean.
 */
export function parseQualityNote(note: string | null, setNumber: number): ParsedQuality {
  if (!note) return { quality: 'unverified', source: 'not annotated', tags: {} };
  const line = note
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => new RegExp(`^set\\s*${setNumber}\\s*\\|`, 'i').test(l));
  if (!line) return { quality: 'unverified', source: 'not annotated', tags: {} };
  const tags: Record<string, string> = {};
  for (const part of line.split('|').slice(1)) {
    const [k, ...rest] = part.split(':');
    if (k && rest.length) tags[k.trim().toLowerCase()] = rest.join(':').trim();
  }
  const word = (tags.quality ?? '').toLowerCase();
  const quality = QUALITIES.find((q) => q === word);
  if (!quality) return { quality: 'unverified', source: 'ambiguous', tags };
  return { quality, source: 'note', tags };
}

export interface SkillGoal {
  id: string;
  label: string;
  /** Canonical template the goal is defined on (exact stage). */
  templateId: string;
  unit: 's' | 'reps';
  target: number;
  qualifyingEquipment: string[];
}

export interface EvaluatedSet {
  set: SkillSet;
  canonical: RegistryEntry;
  quality: ParsedQuality;
  equipment: string;
  strict: boolean;
  /** Why the set is not strict, when it isn't. */
  reason: string | null;
}

export function evaluateSet(set: SkillSet, registry: Map<string, RegistryEntry>, goal: SkillGoal): EvaluatedSet {
  const { canonical } = resolveTemplate(registry, set.templateId, set.templateId, 'duration');
  const quality = parseQualityNote(set.note, set.setNumber);
  const equipment = quality.tags.equipment ?? canonical.equipment;
  let reason: string | null = null;
  if (set.warmup) reason = 'warm-up';
  else if (canonical.templateId !== goal.templateId) reason = `different skill or stage (${canonical.name})`;
  else if (canonical.assistance !== 'none') reason = `${canonical.assistance}-assisted`;
  else if (!canonical.goalEligible) reason = 'template not goal-eligible';
  else if (quality.quality !== 'clean')
    reason = quality.source === 'note' ? `quality ${quality.quality}` : `quality ${quality.source}`;
  else if (!goal.qualifyingEquipment.some((q) => q.toLowerCase() === equipment.toLowerCase())) reason = `equipment ${equipment} does not qualify`;
  return { set, canonical, quality, equipment, strict: reason === null, reason };
}

export interface SkillGoalStatus {
  goal: SkillGoal;
  strictBest: number | null;
  strictDate: string | null;
  observedBest: number | null;
  observedDate: string | null;
  /** Progress toward the target from the strict value only. */
  pct: number;
  attempts: number;
  counts: Record<Quality, number>;
  /** Clean ÷ (clean + partial + failed); null when nothing was classified. */
  cleanPct: number | null;
  /** Share of attempts with an explicit quality annotation. */
  coverage: number | null;
  evaluated: EvaluatedSet[];
}

export function evaluateSkillGoal(goal: SkillGoal, sets: SkillSet[], registry: Map<string, RegistryEntry>): SkillGoalStatus {
  const evaluated = sets.map((s) => evaluateSet(s, registry, goal));
  // Attempts: non-warm-up sets on the goal's exact canonical identity (assisted variants are other identities).
  const attempts = evaluated.filter((e) => !e.set.warmup && e.canonical.templateId === goal.templateId);
  const best = (list: EvaluatedSet[]) =>
    list.reduce<EvaluatedSet | null>((b, e) => (b === null || e.set.value > b.set.value ? e : b), null);
  const strict = best(attempts.filter((e) => e.strict));
  const observed = best(attempts);
  const counts: Record<Quality, number> = { clean: 0, partial: 0, failed: 0, unverified: 0 };
  for (const e of attempts) counts[e.quality.quality]++;
  const classified = counts.clean + counts.partial + counts.failed;
  return {
    goal,
    strictBest: strict?.set.value ?? null,
    strictDate: strict?.set.date ?? null,
    observedBest: observed?.set.value ?? null,
    observedDate: observed?.set.date ?? null,
    pct: strict ? Math.min(100, Math.round((strict.set.value / goal.target) * 100)) : 0,
    attempts: attempts.length,
    counts,
    cleanPct: classified ? Math.round((counts.clean / classified) * 100) : null,
    coverage: attempts.length ? Math.round(((attempts.length - counts.unverified) / attempts.length) * 100) : null,
    evaluated,
  };
}
