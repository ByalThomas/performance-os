import { activeSets } from '../analytics/metrics';
import type { DemoState } from '../demo-data/demoState';
import { buildDemoContext, DEMO_COMPARABILITY } from '../demo-data/achievementContext';
import { EXERCISES } from '../demo-data/exercises';
import { detectAchievements } from './records';

/** Runs achievement detection over the current demo store (recomputed after every simulated sync). */
export function demoAchievements(state: DemoState) {
  const workouts = [...state.store.workouts.values()];
  const sets = activeSets([...state.store.sets.values()], state.store.workouts);
  const context = buildDemoContext(sets);
  const achievements = detectAchievements(workouts, sets, EXERCISES, { context, comparability: DEMO_COMPARABILITY });
  return { workouts, sets, context, achievements };
}
