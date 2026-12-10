import type { DemoState } from '../demo-data/demoState';

export interface PageProps {
  state: DemoState;
  /** Increments whenever the store changes, so pages recompute. */
  version: number;
  refresh: () => void;
}
