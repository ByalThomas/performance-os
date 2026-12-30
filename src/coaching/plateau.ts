/**
 * Evidence-based plateau assessment.
 *
 * Every statement about an exercise's progress trend names one of four states:
 * - insufficient evidence: fewer than 4 comparable sessions, or fewer than 21 days between the first and the last;
 * - normal variability: the window shows progress, or small changes that don't amount to a flat trend;
 * - potential stagnation: flat, but explained or uncertain (pain, recovery status, deload, missed rep range);
 * - supported plateau: flat with no explanation. Only this state may justify suggesting a programme change,
 *   and that suggestion always needs the athlete's approval.
 *
 * Not setting a recent record is never, on its own, evidence of a plateau. Metrics that were not recorded
 * are reported as "not recorded", never invented.
 */
import type { SetRecord } from '../models/types';
import { daysBetween } from '../utils/dates';

export type TrendState = 'insufficient' | 'variability' | 'stagnation' | 'plateau';

export interface SessionSummary {
  date: string;
  /** Heaviest working load (null for bodyweight work). */
  topLb: number | null;
  /** Most reps in one set at the top load. */
  topReps: number;
  /** Total reps across all working sets. */
  totalReps: number;
  /** Did every working set at the top load reach the bottom of the programmed range? */
  inRange: boolean;
}

export interface TrendContext {
  /** Programmed rep range. */
  range?: [number, number];
  /** Dates with pain notes that involve this exercise. */
  painDates?: string[];
  /** Periods of modified training (recovery status not normal). */
  modifiedPeriods?: { from: string; to: string }[];
  /** Planned deload weeks: Monday dates. */
  deloadWeeks?: string[];
}

export interface TrendAssessment {
  exerciseId: string;
  state: TrendState;
  sessions: SessionSummary[];
  reasons: string[];
  /** Only true for a supported plateau. Even then, any change needs approval. */
  mayProposeChange: boolean;
}

export const STATE_LABEL: Record<TrendState, string> = {
  insufficient: 'Insufficient evidence',
  variability: 'Normal variability',
  stagnation: 'Potential stagnation',
  plateau: 'Supported plateau',
};

const MIN_SESSIONS = 4;
const MIN_DAYS = 21;

const mondayOf = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

export function summariseSessions(sets: SetRecord[], exerciseId: string, range?: [number, number]): SessionSummary[] {
  const byDate = new Map<string, SetRecord[]>();
  for (const s of sets) {
    if (s.exerciseId !== exerciseId || s.role !== 'working' || s.reps == null || s.reps <= 0) continue;
    byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);
  }
  return [...byDate]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, ss]) => {
      const loaded = ss.filter((s) => s.weightLb != null);
      const topLb = loaded.length ? Math.max(...loaded.map((s) => s.weightLb!)) : null;
      const atTop = topLb == null ? ss : ss.filter((s) => s.weightLb === topLb);
      return {
        date,
        topLb,
        topReps: Math.max(...atTop.map((s) => s.reps!)),
        totalReps: ss.reduce((a, s) => a + s.reps!, 0),
        inRange: range ? atTop.every((s) => s.reps! >= range[0]) : true,
      };
    });
}

/** Assesses the most recent `window` comparable sessions up to and including `asOf`. */
export function assessTrend(sets: SetRecord[], exerciseId: string, asOf: string, ctx: TrendContext = {}, window = 4): TrendAssessment {
  const all = summariseSessions(sets.filter((s) => s.date <= asOf), exerciseId, ctx.range);
  const sessions = all.slice(-Math.max(window, MIN_SESSIONS));
  const reasons: string[] = [];
  const base = { exerciseId, sessions, mayProposeChange: false };

  if (sessions.length < MIN_SESSIONS) {
    return { ...base, state: 'insufficient', reasons: [`${sessions.length} comparable sessions; at least ${MIN_SESSIONS} are needed.`] };
  }
  const first = sessions[0]!;
  const last = sessions.at(-1)!;
  const span = daysBetween(first.date, last.date);
  if (span < MIN_DAYS) {
    return { ...base, state: 'insufficient', reasons: [`${span} days between the first and last comparable session; at least ${MIN_DAYS} are needed.`] };
  }

  // Progress: a heavier top load, or more reps at an equal-or-heavier load, or more total reps for bodyweight work.
  const earlierBest = sessions.slice(0, -1);
  const loadUp = last.topLb != null && earlierBest.some((s) => s.topLb != null) && last.topLb > Math.max(...earlierBest.map((s) => s.topLb ?? 0));
  const repsUp = earlierBest.some((s) => s.topLb === last.topLb && last.topReps > s.topReps) || (last.topLb == null && last.totalReps > first.totalReps);
  const anyRise = sessions.some((s, i) => i > 0 && ((s.topLb ?? 0) > (sessions[i - 1]!.topLb ?? 0) || (s.topLb === sessions[i - 1]!.topLb && s.topReps > sessions[i - 1]!.topReps)));
  if (loadUp || repsUp) {
    return { ...base, state: 'variability', reasons: ['Progress in the window: ' + (loadUp ? 'heavier top load.' : 'more reps at an equivalent load.')] };
  }
  if (anyRise && last.topLb != null && first.topLb != null && last.topLb >= first.topLb) {
    return { ...base, state: 'variability', reasons: ['Small session-to-session changes; no flat trend across the window.'] };
  }

  // Flat across the window: look for explanations before calling it a plateau.
  const inWindow = (d: string) => d >= first.date && d <= last.date;
  const pain = (ctx.painDates ?? []).filter(inWindow);
  if (pain.length) reasons.push(`Pain noted on ${pain.join(', ')}.`);
  const modified = (ctx.modifiedPeriods ?? []).filter((p) => p.from <= last.date && p.to >= first.date);
  if (modified.length) reasons.push(`Modified training from ${modified.map((p) => `${p.from} to ${p.to}`).join(', ')}.`);
  const deload = (ctx.deloadWeeks ?? []).filter((w) => sessions.some((s) => mondayOf(s.date) === w));
  if (deload.length) reasons.push(`Planned deload in the window (week of ${deload.join(', ')}).`);
  const missedRange = sessions.filter((s) => !s.inRange);
  if (missedRange.length) reasons.push(`${missedRange.length} session(s) below the programmed rep range.`);

  if (reasons.length) return { ...base, state: 'stagnation', reasons };
  return {
    ...base,
    state: 'plateau',
    mayProposeChange: true,
    reasons: [`No change in top load or reps at load across ${sessions.length} sessions over ${span} days, with no pain, recovery, deload or rep-range explanation.`],
  };
}
