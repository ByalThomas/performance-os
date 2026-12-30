import type { Comparability, SetContext } from '../achievements/records';
import type { SetRecord } from '../models/types';
import { addDays } from '../utils/dates';
import { DEMO_START, DEMO_WEEKS } from './generator';
import { DEMO_PAIN_NOTES } from './wellbeing';

/**
 * Synthetic set context for the achievements demo. Invented; not health data of any person.
 * It reuses the demo's existing symptom notes so the pages tell one consistent story:
 * - sets of exercises named in a pain note on that date carry the note's pain level;
 * - the back squat on the day of the back-tightness note is flagged injury-affected (reduced depth), so it can
 *   neither set nor hold a record;
 * - one invented pain report (4/10) on the overhead press on 2026-08-28, a record day, shows how a painful but valid
 *   set still counts as a record, is labelled, and holds the next target's load.
 */
export function buildDemoContext(sets: SetRecord[]): Record<string, SetContext> {
  const ctx: Record<string, SetContext> = {};
  for (const s of sets) {
    if (s.role !== 'working') continue;
    const note = DEMO_PAIN_NOTES.find((p) => p.date === s.date && p.aggravatedBy.includes(s.exerciseId));
    if (note) ctx[s.key] = { pain: note.severity };
    if (s.date === '2026-08-24' && s.exerciseId === 'back-squat') ctx[s.key] = { ...ctx[s.key], injuryAffected: true };
    if (s.date === '2026-08-28' && s.exerciseId === 'overhead-press') ctx[s.key] = { ...ctx[s.key], pain: 4 };
  }
  return ctx;
}

/**
 * Equipment comparability per exercise. The carry was logged on two different setups and nobody has confirmed they
 * are comparable, so its records stay under review: visible in the Vault, never counted.
 */
export const DEMO_COMPARABILITY: Record<string, Comparability> = { 'farmer-carry': 'unknown' };

/** Mondays of the generator's planned deload weeks (every fourth week). */
export const DEMO_DELOAD_WEEKS: string[] = Array.from({ length: DEMO_WEEKS }, (_, w) => w)
  .filter((w) => (w + 1) % 4 === 0)
  .map((w) => addDays(DEMO_START, w * 7));
