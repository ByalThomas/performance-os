/**
 * Domain model for the public showcase.
 *
 * These types are a simplified, representative model written for this demo.
 * They are intentionally not a copy of any production schema.
 */

export type WeightUnit = 'kg' | 'lb';

/** A set as a workout-tracking app might export it (untrusted, unnormalised). */
export interface RawSet {
  exerciseName: string;
  /** Position of the exercise within the workout (0-based). */
  exerciseIndex: number;
  /** Position of the set within the exercise (0-based). */
  setIndex: number;
  type?: 'warmup' | 'normal' | 'failure' | 'dropset';
  weight?: number | null;
  unit?: WeightUnit;
  reps?: number | null;
}

/** A workout as a source app might return it. */
export interface RawWorkout {
  sourceId: string;
  title: string;
  startedAt: string; // ISO timestamp
  endedAt?: string;
  updatedAt: string; // ISO timestamp, used for change detection
  deleted?: boolean;
  sets: RawSet[];
}

export type SetRole = 'warmup' | 'working';

/** A normalised set stored in the destination. Weight is always pounds, or null when unknown. */
export interface SetRecord {
  /** Stable composite key: `${workoutSourceId}:${exerciseIndex}:${setIndex}`. */
  key: string;
  workoutSourceId: string;
  exerciseId: string;
  date: string; // YYYY-MM-DD
  role: SetRole;
  weightLb: number | null;
  reps: number | null;
}

export interface WorkoutRecord {
  sourceId: string;
  title: string;
  date: string; // YYYY-MM-DD
  durationMin: number | null;
  sourceUpdatedAt: string;
  removedAtSource: boolean;
  setKeys: string[];
}

export type MovementPattern = 'squat' | 'hinge' | 'push' | 'pull' | 'carry' | 'core';

export interface Exercise {
  id: string;
  name: string;
  pattern: MovementPattern;
  /** Alternative names that resolve to this exercise by exact (case-insensitive) match. */
  aliases: string[];
}

export interface Goal {
  id: string;
  exerciseId: string;
  label: string;
  /** Target estimated one-rep max in pounds. */
  targetLb: number;
  targetDate: string;
  milestones: { label: string; lb: number }[];
}

export type IssueSeverity = 'error' | 'warning';

export interface ValidationIssue {
  severity: IssueSeverity;
  code: string;
  message: string;
  workoutSourceId?: string;
  setKey?: string;
}

export type SyncStatus = 'success' | 'partial' | 'failed';

export interface SyncRun {
  id: string;
  startedAt: string;
  mode: 'full' | 'incremental';
  status: SyncStatus;
  pagesRead: number;
  workoutsAdded: number;
  workoutsUpdated: number;
  workoutsUnchanged: number;
  workoutsRemoved: number;
  setsWritten: number;
  duplicatesSkipped: number;
  issues: ValidationIssue[];
  checkpointAdvanced: boolean;
  /** Checkpoint after this run: the latest source `updatedAt` processed successfully. */
  checkpoint: string | null;
}
