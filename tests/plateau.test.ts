import { assessTrend } from '../src/coaching/plateau';
import type { SetRecord } from '../src/models/types';

const sess = (date: string, weightLb: number | null, reps: number[]): SetRecord[] =>
  reps.map((r, i) => ({ key: `${date}:${i}`, workoutSourceId: date, exerciseId: 'x', date, role: 'working', weightLb, reps: r }));

const flat = [...sess('2026-01-05', 185, [6, 6, 6]), ...sess('2026-01-12', 185, [6, 6, 6]), ...sess('2026-01-19', 185, [6, 6, 6]), ...sess('2026-01-26', 185, [6, 6, 6])];

describe('plateau assessment', () => {
  it('fewer than 4 comparable sessions is insufficient evidence', () => {
    expect(assessTrend(flat.slice(0, 9), 'x', '2026-02-01').state).toBe('insufficient');
  });

  it('4 sessions within less than 3 weeks is still insufficient evidence', () => {
    const tight = [...sess('2026-01-05', 185, [6]), ...sess('2026-01-08', 185, [6]), ...sess('2026-01-12', 185, [6]), ...sess('2026-01-15', 185, [6])];
    expect(assessTrend(tight, 'x', '2026-02-01').state).toBe('insufficient');
  });

  it('progress in load or reps at an equivalent load is normal variability, not a plateau', () => {
    const up = [...flat.slice(0, 9), ...sess('2026-01-26', 185, [7, 6, 6])];
    expect(assessTrend(up, 'x', '2026-02-01').state).toBe('variability');
  });

  it('flat but explained (pain in the window) is potential stagnation, and no change may be proposed', () => {
    const a = assessTrend(flat, 'x', '2026-02-01', { painDates: ['2026-01-19'] });
    expect(a.state).toBe('stagnation');
    expect(a.mayProposeChange).toBe(false);
    expect(a.reasons.join(' ')).toMatch(/Pain noted/);
  });

  it('a missed programmed rep range or a deload also explains a flat trend', () => {
    expect(assessTrend(flat, 'x', '2026-02-01', { range: [8, 10] }).state).toBe('stagnation');
    expect(assessTrend(flat, 'x', '2026-02-01', { deloadWeeks: ['2026-01-19'] }).state).toBe('stagnation');
  });

  it('flat with no explanation is a supported plateau: the only state that may justify a suggested change', () => {
    const a = assessTrend(flat, 'x', '2026-02-01', { range: [5, 7] });
    expect(a.state).toBe('plateau');
    expect(a.mayProposeChange).toBe(true);
  });
});
