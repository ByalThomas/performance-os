import type { Annotation, TrainingBlock } from '../blocks/adherence';
import { SESSIONS } from './generator';
import { EXERCISES } from './exercises';

const idOf = (name: string) => EXERCISES.find((e) => e.name === name)!.id;
const slug = (title: string) => title.split(' — ')[0]!.toLowerCase().replace(/\s+/g, '-');

/**
 * Synthetic training block: the last six weeks of the demo history (the dashboard views it on the morning of week 6, day 1), using the generator's
 * four-session weekly structure. Prescribed sets are the generator's working sets.
 */
export const DEMO_BLOCK: TrainingBlock = {
  id: 'block-3',
  name: 'Block 3 — Strength & Skill',
  start: '2026-08-03',
  weeks: 6,
  maxMinutes: 75,
  sessions: SESSIONS.map((s) => ({
    id: slug(s.title),
    title: s.title,
    weekday: s.dayOffset,
    prescribed: s.lifts.map((l) => ({ exerciseId: idOf(l.name), sets: l.sets })),
  })),
};

/** Synthetic annotations: reduced or skipped work for (invented) symptoms and recovery. */
export const DEMO_ANNOTATIONS: Annotation[] = [
  { date: '2026-08-04', sessionId: 'upper-a', exerciseId: 'bench-press', state: 'modified', reason: 'Lighter load: upper-back stiffness (synthetic note)' },
  { date: '2026-08-07', sessionId: 'upper-b', exerciseId: 'overhead-press', state: 'modified', reason: 'Landmine press instead of overhead press: upper-back stiffness (synthetic note)' },
  { date: '2026-08-14', sessionId: 'upper-b', state: 'deferred', reason: 'Recovery day: poor sleep and soreness (synthetic note)' },
  { date: '2026-08-24', sessionId: 'lower-a', exerciseId: 'back-squat', state: 'modified', reason: 'Back tightness: reduced depth and load (synthetic note)' },
];
