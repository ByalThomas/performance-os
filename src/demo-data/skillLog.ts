/**
 * Synthetic skill log: holds and skill reps with athlete-style quality notes.
 * Deterministic and invented; it represents no real person. It deliberately includes:
 * unannotated sets, an ambiguous note, partial and failed sets, a wall-assisted hold that is
 * longer than any freestanding hold, an equipment variant, and a different stage of the same skill.
 */
import type { SkillGoal, SkillSet } from '../skills/skills';
import { seededRandom } from './generator';
import { addDays } from '../utils/dates';

export const SKILL_GOALS: SkillGoal[] = [
  { id: 'sg-handstand', label: 'Freestanding handstand hold', templateId: 'TPL-201', unit: 's', target: 60, qualifyingEquipment: ['Floor'] },
  { id: 'sg-tuck-fl', label: 'Tuck front lever hold', templateId: 'TPL-203', unit: 's', target: 20, qualifyingEquipment: ['Bar'] },
  { id: 'sg-hspu', label: 'Freestanding handstand push-ups', templateId: 'TPL-207', unit: 'reps', target: 8, qualifyingEquipment: ['Floor'] },
];

const QUALITY_CYCLE = ['Clean', 'Partial', 'Clean', 'Failed', 'Clean', 'Partial'];

/** One skill session per week (Wednesdays) for 14 weeks, from 2026-06-03. */
export function generateSkillLog(seed = 4242): SkillSet[] {
  const rand = seededRandom(seed);
  const out: SkillSet[] = [];
  let id = 0;
  const push = (date: string, templateId: string, values: number[], note: string | null, warmupFirst = false) =>
    values.forEach((value, i) =>
      out.push({ id: `sk-${++id}`, date, templateId, setNumber: i + 1, warmup: warmupFirst && i === 0, value, note }),
    );

  for (let week = 0; week < 14; week++) {
    const date = addDays('2026-06-03', week * 7);
    const annotated = week >= 4; // the athlete started annotating quality in week 5
    const hs = [0, 1, 2].map((i) => Math.round(18 + week * 2.4 + rand() * 6 - i * 2));
    const fl = [0, 1, 2].map((i) => Math.round(7 + week * 0.6 + rand() * 3 - i));
    const hspu = [0, 1].map((i) => Math.max(1, Math.round(2 + week * 0.35 + rand() * 1.5 - i)));
    const q = (n: number) => QUALITY_CYCLE[(week + n) % QUALITY_CYCLE.length];
    const noteFor = (count: number, equipment: string) =>
      annotated ? Array.from({ length: count }, (_, i) => `Set ${i + 1} | Quality: ${q(i)} | Equipment: ${equipment}`).join('\n') : null;

    push(date, week === 2 ? 'TPL-902' : 'TPL-201', [12, ...hs], annotated ? `Set 1 | Quality: Unverified | warm-up\n${noteFor(3, 'Floor')!.replace(/Set (\d)/g, (_, n) => `Set ${Number(n) + 1}`)}` : null, true);
    push(date, 'TPL-203', fl, noteFor(3, 'Bar'));
    push(date, 'TPL-207', hspu, noteFor(2, 'Floor'));
  }
  // Wall-assisted hold: much longer, but assisted, so it can never count toward the freestanding goal.
  push('2026-08-19', 'TPL-202', [75], 'Set 1 | Quality: Clean | Equipment: Wall');
  // Ambiguous note: "pretty good" is not a recognised quality, so the set stays unverified.
  push('2026-08-26', 'TPL-201', [58], 'Set 1 | Quality: pretty good | Equipment: Floor');
  // Equipment variant: clean, but parallettes don't qualify for this goal's floor standard.
  push('2026-09-02', 'TPL-201', [55], 'Set 1 | Quality: Clean | Equipment: Parallettes');
  // A harder stage of the same family: tracked separately, never converted into tuck progress.
  push('2026-09-02', 'TPL-204', [6, 5], 'Set 1 | Quality: Clean | Equipment: Bar\nSet 2 | Quality: Partial | Equipment: Bar');
  return out;
}
