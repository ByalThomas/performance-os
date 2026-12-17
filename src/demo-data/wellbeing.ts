import type { PainNote, RecoveryStatus } from '../automation/dailyBrief';

/** Synthetic symptom notes and recovery status for the brief demo. Invented; not health data of any person. */
export const DEMO_PAIN_NOTES: PainNote[] = [
  { date: '2026-08-04', area: 'Upper back', severity: 3, aggravatedBy: ['bench-press', 'overhead-press'] },
  { date: '2026-08-23', area: 'Lower back', severity: 5, aggravatedBy: ['back-squat', 'deadlift'] },
  { date: '2026-09-02', area: 'Forearm', severity: 2, aggravatedBy: ['chin-up'] },
];

export const DEMO_RECOVERY: RecoveryStatus = { status: 'modified', since: '2026-08-23', areas: ['lower back'] };

export const DEMO_PROGRESSION: Record<string, { range: [number, number]; inc: number }> = {
  'back-squat': { range: [4, 6], inc: 5 },
  deadlift: { range: [3, 5], inc: 5 },
  'bench-press': { range: [4, 6], inc: 2.5 },
  'overhead-press': { range: [5, 7], inc: 2.5 },
  'barbell-row': { range: [6, 8], inc: 2.5 },
};
