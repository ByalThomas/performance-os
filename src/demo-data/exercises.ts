import type { Exercise, Goal } from '../models/types';

/** Synthetic exercise catalogue. Generic movements only. */
export const EXERCISES: Exercise[] = [
  { id: 'back-squat', name: 'Back Squat', pattern: 'squat', aliases: ['Barbell Squat', 'Squat (Barbell)'] },
  { id: 'deadlift', name: 'Deadlift', pattern: 'hinge', aliases: ['Conventional Deadlift', 'Deadlift (Barbell)'] },
  { id: 'bench-press', name: 'Bench Press', pattern: 'push', aliases: ['Bench Press (Barbell)', 'Flat Bench'] },
  { id: 'overhead-press', name: 'Overhead Press', pattern: 'push', aliases: ['OHP', 'Overhead Press (Barbell)'] },
  { id: 'barbell-row', name: 'Barbell Row', pattern: 'pull', aliases: ['Bent Over Row (Barbell)'] },
  { id: 'chin-up', name: 'Chin-up', pattern: 'pull', aliases: ['Chin Up'] },
  { id: 'split-squat', name: 'Split Squat', pattern: 'squat', aliases: ['Split Squat (Dumbbell)'] },
  { id: 'farmer-carry', name: "Farmer's Carry", pattern: 'carry', aliases: ['Farmers Walk'] },
];

/** Synthetic goals. Numbers are invented for the demo and represent no real person. */
export const GOALS: Goal[] = [
  {
    id: 'goal-squat',
    exerciseId: 'back-squat',
    label: 'Back Squat e1RM',
    targetLb: 355,
    targetDate: '2026-12-31',
    milestones: [
      { label: 'M1', lb: 280 },
      { label: 'M2', lb: 305 },
      { label: 'M3', lb: 330 },
      { label: 'Goal', lb: 355 },
    ],
  },
  {
    id: 'goal-bench',
    exerciseId: 'bench-press',
    label: 'Bench Press e1RM',
    targetLb: 285,
    targetDate: '2026-12-31',
    milestones: [
      { label: 'M1', lb: 215 },
      { label: 'M2', lb: 240 },
      { label: 'M3', lb: 260 },
      { label: 'Goal', lb: 285 },
    ],
  },
  {
    id: 'goal-deadlift',
    exerciseId: 'deadlift',
    label: 'Deadlift e1RM',
    targetLb: 475,
    targetDate: '2026-12-31',
    milestones: [
      { label: 'M1', lb: 370 },
      { label: 'M2', lb: 400 },
      { label: 'M3', lb: 435 },
      { label: 'Goal', lb: 475 },
    ],
  },
];
