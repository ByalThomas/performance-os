/**
 * Mock integration adapters.
 *
 * `MockWorkoutSource` stands in for a workout-tracking app's paginated API and
 * `InMemoryStore` stands in for a database workspace. Neither makes a network
 * call; there are no credentials anywhere in this project.
 */
import type { RawWorkout, SetRecord, SyncRun, WorkoutRecord } from '../models/types';

export interface WorkoutSource {
  /** Returns one page of workouts ordered by `updatedAt`, plus the next page number (or null). */
  fetchPage(page: number, since: string | null): Promise<{ workouts: RawWorkout[]; nextPage: number | null }>;
}

export class MockWorkoutSource implements WorkoutSource {
  private failOnPage: number | null = null;

  constructor(
    private workouts: RawWorkout[],
    private pageSize = 10,
  ) {}

  /** Replace the source data, as if workouts were logged, edited or deleted in the app. */
  setWorkouts(workouts: RawWorkout[]) {
    this.workouts = workouts;
  }

  /** Simulate an outage on a given page, to demonstrate error handling. */
  simulateFailureOnPage(page: number | null) {
    this.failOnPage = page;
  }

  async fetchPage(page: number, since: string | null) {
    if (this.failOnPage === page) throw new Error(`Simulated source error on page ${page}`);
    const filtered = this.workouts
      .filter((w) => since === null || w.updatedAt > since)
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    const start = (page - 1) * this.pageSize;
    const workouts = filtered.slice(start, start + this.pageSize);
    const nextPage = start + this.pageSize < filtered.length ? page + 1 : null;
    return { workouts: structuredClone(workouts), nextPage };
  }
}

/** Destination store keyed by stable IDs, so writes are upserts rather than appends. */
export class InMemoryStore {
  workouts = new Map<string, WorkoutRecord>();
  sets = new Map<string, SetRecord>();
  runs: SyncRun[] = [];

  /** The checkpoint only comes from runs that finished successfully. */
  get checkpoint(): string | null {
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const run = this.runs[i]!;
      if (run.checkpointAdvanced) return run.checkpoint;
    }
    return null;
  }

  snapshot() {
    return { workouts: this.workouts.size, sets: this.sets.size, runs: this.runs.length };
  }
}
