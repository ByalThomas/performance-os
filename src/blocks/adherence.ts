/**
 * Training blocks and adherence.
 *
 * A block is a fixed weekly structure (which session on which day, and how many working sets of each
 * exercise). Adherence compares what was logged with what was prescribed, with one deliberate rule:
 * work that was MODIFIED or DEFERRED for symptoms or recovery is not counted as missed. Otherwise an
 * athlete who sensibly backs off an aggravated joint would be scored as "non-compliant", which pushes
 * people to train through pain.
 *
 * Per prescribed exercise, each session records:
 *   done      prescribed sets completed as written
 *   modified  sets performed in a reduced or substituted form (annotated)
 *   partial   some, but not all, prescribed sets performed
 *   deferred  skipped on purpose for symptoms, recovery or a missing clearance (annotated)
 *   missed    prescribed sets not performed with no annotation
 *
 * Set adherence     = (done + modified + partial) ÷ (prescribed − deferred)
 * Session adherence = completed sessions ÷ (scheduled sessions − sessions deferred for recovery)
 */
import type { SetRecord, WorkoutRecord } from '../models/types';
import { addDays, daysBetween, weekday } from '../utils/dates';

export interface BlockSession {
  id: string;
  /** Matches the workout title logged in the source app. */
  title: string;
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  prescribed: { exerciseId: string; sets: number }[];
}

export interface TrainingBlock {
  id: string;
  name: string;
  start: string; // a Monday
  weeks: number;
  maxMinutes: number;
  sessions: BlockSession[];
}

export interface Annotation {
  date: string;
  sessionId: string;
  /** Omit for a whole-session annotation. */
  exerciseId?: string;
  state: 'modified' | 'deferred';
  reason: string;
}

export type ExerciseState = 'done' | 'modified' | 'partial' | 'deferred' | 'missed';

export interface ExerciseAdherence {
  exerciseId: string;
  state: ExerciseState;
  prescribed: number;
  performed: number;
  done: number;
  modified: number;
  partial: number;
  deferred: number;
  missed: number;
  reason?: string;
}

export type SessionStatus = 'completed' | 'deferred (recovery)' | 'not logged' | 'upcoming';

export interface SessionAdherence {
  session: BlockSession;
  date: string;
  status: SessionStatus;
  workout: WorkoutRecord | null;
  exercises: ExerciseAdherence[];
  reason?: string;
}

export interface Totals {
  prescribed: number;
  done: number;
  modified: number;
  partial: number;
  deferred: number;
  missed: number;
}

export interface WeekAdherence {
  week: number;
  start: string;
  sessions: SessionAdherence[];
  totals: Totals;
  /** Percent, or null when nothing was due yet. */
  setAdherence: number | null;
  sessionAdherence: number | null;
  completed: number;
  scheduledDue: number;
  deferredSessions: number;
}

/** Block week (1-based) for a date; 0 before the start, weeks + 1 after the end. */
export function blockWeek(block: TrainingBlock, date: string): number {
  const d = daysBetween(block.start, date);
  if (d < 0) return 0;
  return Math.min(block.weeks + 1, Math.floor(d / 7) + 1);
}

/** Scores one prescribed exercise from the number of working sets performed and any annotation. */
export function scoreExercise(
  exerciseId: string,
  prescribed: number,
  performed: number,
  annotation?: Pick<Annotation, 'state' | 'reason'>,
): ExerciseAdherence {
  const base = { exerciseId, prescribed, performed, done: 0, modified: 0, partial: 0, deferred: 0, missed: 0 };
  if (annotation?.state === 'deferred' && performed === 0) {
    return { ...base, state: 'deferred', deferred: prescribed, reason: annotation.reason };
  }
  if (annotation?.state === 'modified' || annotation?.state === 'deferred') {
    // Work was done in a reduced form; anything beyond what was performed is deferred, not missed.
    const modified = Math.min(performed, prescribed);
    return { ...base, state: 'modified', modified, deferred: prescribed - modified, reason: annotation.reason };
  }
  if (performed >= prescribed) return { ...base, state: 'done', done: prescribed };
  if (performed > 0) return { ...base, state: 'partial', partial: performed, missed: prescribed - performed };
  return { ...base, state: 'missed', missed: prescribed };
}

const sum = (list: ExerciseAdherence[], k: keyof Totals) => list.reduce((a, e) => a + e[k], 0);
export const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 100) : null);

export function weekAdherence(
  block: TrainingBlock,
  week: number,
  workouts: WorkoutRecord[],
  sets: SetRecord[],
  annotations: Annotation[],
  asOf: string,
): WeekAdherence {
  const start = addDays(block.start, (week - 1) * 7);
  // The view is "as of the morning of" a date: that day's and later workouts are not visible yet.
  const live = workouts.filter((w) => !w.removedAtSource && w.date < asOf);
  const sessions: SessionAdherence[] = block.sessions.map((session) => {
    const date = addDays(start, session.weekday);
    const notes = annotations.filter((a) => a.date === date && a.sessionId === session.id);
    const whole = notes.find((a) => !a.exerciseId);
    // A logged workout matches the session by title within that block week (athletes sometimes shift a day).
    const workout =
      live.find((w) => w.title === session.title && w.date === date) ??
      live.find((w) => w.title === session.title && daysBetween(start, w.date) >= 0 && daysBetween(start, w.date) < 7) ??
      null;
    if (!workout) {
      if (whole?.state === 'deferred') {
        const exercises = session.prescribed.map((p) => scoreExercise(p.exerciseId, p.sets, 0, whole));
        return { session, date, status: 'deferred (recovery)', workout: null, exercises, reason: whole.reason };
      }
      const status: SessionStatus = date >= asOf ? 'upcoming' : 'not logged';
      const exercises = status === 'upcoming' ? [] : session.prescribed.map((p) => scoreExercise(p.exerciseId, p.sets, 0));
      return { session, date, status, workout: null, exercises };
    }
    const keys = new Set(workout.setKeys);
    const working = sets.filter((s) => keys.has(s.key) && s.role === 'working');
    const exercises = session.prescribed.map((p) => {
      const performed = working.filter((s) => s.exerciseId === p.exerciseId).length;
      const note = notes.find((a) => a.exerciseId === p.exerciseId);
      return scoreExercise(p.exerciseId, p.sets, performed, note);
    });
    return { session, date: workout.date, status: 'completed', workout, exercises };
  });

  const scored = sessions.flatMap((s) => s.exercises);
  const totals: Totals = {
    prescribed: sum(scored, 'prescribed'),
    done: sum(scored, 'done'),
    modified: sum(scored, 'modified'),
    partial: sum(scored, 'partial'),
    deferred: sum(scored, 'deferred'),
    missed: sum(scored, 'missed'),
  };
  const due = sessions.filter((s) => s.status !== 'upcoming');
  const completed = due.filter((s) => s.status === 'completed').length;
  const deferredSessions = due.filter((s) => s.status === 'deferred (recovery)').length;
  return {
    week,
    start,
    sessions,
    totals,
    setAdherence: pct(totals.done + totals.modified + totals.partial, totals.prescribed - totals.deferred),
    sessionAdherence: pct(completed, due.length - deferredSessions),
    completed,
    scheduledDue: due.length,
    deferredSessions,
  };
}

/** The session scheduled on a date, if any (by weekday). */
export function sessionOn(block: TrainingBlock, date: string): BlockSession | null {
  return block.sessions.find((s) => s.weekday === weekday(date)) ?? null;
}
