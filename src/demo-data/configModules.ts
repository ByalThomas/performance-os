import type { ConfigModule } from '../automation/safeguards';

/**
 * Synthetic configuration modules. The rule text is written for this demo and summarises the kind of
 * rules a sync follows; it is not taken from any production prompt.
 */
export const DEMO_MODULES: ConfigModule[] = [
  {
    id: 'M1',
    name: 'Exercise mappings',
    version: '2.0.0',
    rules: [
      'Resolve exercises by source template ID, never by fuzzy name matching.',
      'An alias resolves to exactly one canonical row; alias chains are rejected.',
      'An unknown template becomes an unverified row that never counts toward a goal.',
    ],
  },
  {
    id: 'M2',
    name: 'Progression rules',
    version: '2.0.0',
    rules: [
      'Double progression: add load only when every working set reaches the top of the rep range.',
      'Never raise a target from a session annotated as modified for symptoms.',
      'A first session on a new exercise establishes a baseline; it never sets a progression target.',
    ],
  },
  {
    id: 'M3',
    name: 'Goal standards',
    version: '2.0.0',
    rules: [
      'Only sets annotated Clean, unassisted and on qualifying equipment count toward a skill goal.',
      'A goal value is the best single set; values are never summed across sets, stages or equipment.',
      'Strength working-set goals count qualifying sets within one workout only.',
    ],
  },
];

/** Replaces one rule's text in a live module list (used by the Sync Lab to simulate an out-of-band edit). */
export function setModuleRule(modules: ConfigModule[], id: string, index: number, text: string): void {
  const m = modules.find((x) => x.id === id);
  if (m && index < m.rules.length) m.rules[index] = text;
}
