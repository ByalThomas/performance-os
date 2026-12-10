/**
 * Simulated weekly review.
 *
 * In a production setup this step is a scheduled AI (LLM) run that reads the week's data
 * and writes a review. In this public demo there is no live AI: the review is produced
 * by deterministic rules from the synthetic data, so it is reproducible and needs no API key.
 * The UI labels it as simulated.
 */
import type { Exercise, Goal, SetRecord, WorkoutRecord } from '../models/types';
import { goalProgress, nextTarget, weekStart, weeklyFrequency, weeklyVolume } from '../analytics/metrics';

export interface ReviewItem {
  kind: 'insight' | 'recommendation' | 'flag';
  title: string;
  body: string;
  /** Recommendations that change programming are proposals until a human approves them. */
  requiresApproval?: boolean;
}

export interface WeeklyReview {
  week: string;
  sessions: number;
  volumeLb: number;
  volumeChangePct: number | null;
  items: ReviewItem[];
}

const PROGRESSION: Record<string, { range: [number, number]; inc: number }> = {
  'back-squat': { range: [4, 6], inc: 5 },
  deadlift: { range: [3, 5], inc: 5 },
  'bench-press': { range: [4, 6], inc: 2.5 },
  'overhead-press': { range: [5, 7], inc: 2.5 },
};

export function buildWeeklyReview(
  sets: SetRecord[],
  workouts: WorkoutRecord[],
  exercises: Exercise[],
  goals: Goal[],
  asOf: string,
): WeeklyReview {
  const week = weekStart(asOf);
  const vol = weeklyVolume(sets);
  const freq = weeklyFrequency(workouts);
  const thisVol = vol.find((p) => p.week === week)?.value ?? 0;
  const prevVol = vol.filter((p) => p.week < week).at(-1)?.value ?? null;
  const sessions = freq.find((p) => p.week === week)?.value ?? 0;
  const volumeChangePct = prevVol ? Math.round(((thisVol - prevVol) / prevVol) * 100) : null;
  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? id;
  const items: ReviewItem[] = [];

  if (volumeChangePct !== null && volumeChangePct <= -10) {
    items.push({
      kind: 'insight',
      title: 'Lighter week detected',
      body: `Volume fell ${Math.abs(volumeChangePct)}% from last week, consistent with a planned deload. Expect a rebound next week.`,
    });
  } else if (volumeChangePct !== null && volumeChangePct >= 15) {
    items.push({
      kind: 'flag',
      title: 'Sharp volume increase',
      body: `Volume rose ${volumeChangePct}% week over week. Watch recovery markers before adding more.`,
    });
  } else if (volumeChangePct !== null) {
    items.push({
      kind: 'insight',
      title: 'Steady training load',
      body: `Volume changed ${volumeChangePct >= 0 ? '+' : ''}${volumeChangePct}% week over week across ${sessions} sessions.`,
    });
  }

  for (const goal of goals) {
    const p = goalProgress(sets, goal, asOf);
    if (p.currentLb == null) continue;
    const status = p.onPace === null ? 'not enough data for a projection' : p.onPace ? 'on pace' : 'behind pace';
    items.push({
      kind: p.onPace === false ? 'flag' : 'insight',
      title: `${goal.label}: ${p.pct}% of target`,
      body: `Best recent estimate ${p.currentLb} lb against a ${goal.targetLb} lb target (${status}${
        p.trend != null ? `, trend ${p.trend >= 0 ? '+' : ''}${p.trend} lb/week` : ''
      }).`,
    });
  }

  for (const [id, cfg] of Object.entries(PROGRESSION)) {
    const t = nextTarget(sets, id, cfg.range, cfg.inc);
    if (!t) continue;
    items.push({
      kind: 'recommendation',
      title: `${name(id)}: next session ${t.nextWeightLb} lb`,
      body: `Last session ${t.lastWeightLb} lb × ${t.lastReps.join('/')}. ${t.suggestion}`,
      requiresApproval: t.nextWeightLb !== t.lastWeightLb,
    });
  }

  return { week, sessions, volumeLb: thisVol, volumeChangePct, items };
}
