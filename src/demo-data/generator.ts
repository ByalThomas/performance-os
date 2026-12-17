/**
 * Deterministic synthetic training-data generator.
 *
 * Every value here comes from a seeded pseudo-random generator and simple
 * progression rules. It is not derived from, sampled from or anonymised from
 * any real person's training history.
 */
import type { RawSet, RawWorkout } from '../models/types';

/** Small seeded PRNG (mulberry32) so every visitor sees identical data. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Prescription {
  name: string;
  /** Starting working weight in lb; null = bodyweight movement. */
  startLb: number | null;
  /** Weekly increase in lb for the working weight. */
  weeklyLb: number;
  reps: [number, number];
  sets: number;
  warmups: number;
}

export const SESSIONS: { title: string; dayOffset: number; lifts: Prescription[] }[] = [
  {
    title: 'Lower A — Squat Focus',
    dayOffset: 0,
    lifts: [
      { name: 'Back Squat', startLb: 205, weeklyLb: 5, reps: [4, 6], sets: 3, warmups: 2 },
      { name: 'Split Squat', startLb: 50, weeklyLb: 2.5, reps: [8, 10], sets: 3, warmups: 0 },
      { name: "Farmer's Carry", startLb: 70, weeklyLb: 2.5, reps: [1, 1], sets: 3, warmups: 0 },
    ],
  },
  {
    title: 'Upper A — Bench Focus',
    dayOffset: 1,
    lifts: [
      { name: 'Bench Press', startLb: 160, weeklyLb: 2.5, reps: [4, 6], sets: 3, warmups: 2 },
      { name: 'Barbell Row', startLb: 135, weeklyLb: 2.5, reps: [6, 8], sets: 3, warmups: 1 },
      { name: 'Chin-up', startLb: null, weeklyLb: 0, reps: [6, 10], sets: 3, warmups: 0 },
    ],
  },
  {
    title: 'Lower B — Hinge Focus',
    dayOffset: 3,
    lifts: [
      { name: 'Deadlift', startLb: 275, weeklyLb: 5, reps: [3, 5], sets: 3, warmups: 2 },
      { name: 'Split Squat', startLb: 50, weeklyLb: 2.5, reps: [8, 10], sets: 2, warmups: 0 },
    ],
  },
  {
    title: 'Upper B — Press Focus',
    dayOffset: 4,
    lifts: [
      { name: 'Overhead Press', startLb: 95, weeklyLb: 2.5, reps: [5, 7], sets: 3, warmups: 1 },
      { name: 'Chin-up', startLb: null, weeklyLb: 0, reps: [6, 10], sets: 3, warmups: 0 },
      { name: 'Barbell Row', startLb: 135, weeklyLb: 2.5, reps: [8, 10], sets: 2, warmups: 0 },
    ],
  },
];

export const DEMO_START = '2026-06-01';
export const DEMO_WEEKS = 14;
/** Every fourth week is a lighter deload week. */
const isDeload = (week: number) => (week + 1) % 4 === 0;

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Generates a clean synthetic history in the shape a source app would export. */
export function generateDemoWorkouts(seed = 2027, weeks = DEMO_WEEKS): RawWorkout[] {
  const rand = seededRandom(seed);
  const workouts: RawWorkout[] = [];
  let n = 0;

  for (let week = 0; week < weeks; week++) {
    for (const session of SESSIONS) {
      // Roughly 1 in 12 sessions is skipped, to make frequency charts realistic.
      if (rand() < 0.08) continue;
      n++;
      const date = addDays(DEMO_START, week * 7 + session.dayOffset);
      const startHour = 6 + Math.floor(rand() * 3);
      const startedAt = `${date}T${String(startHour).padStart(2, '0')}:${String(Math.floor(rand() * 60)).padStart(2, '0')}:00Z`;
      const durationMin = 50 + Math.floor(rand() * 30);
      const endedAt = new Date(Date.parse(startedAt) + durationMin * 60_000).toISOString();

      const sets: RawSet[] = [];
      session.lifts.forEach((lift, exerciseIndex) => {
        let setIndex = 0;
        const deload = isDeload(week);
        const working =
          lift.startLb === null ? null : roundTo((lift.startLb + lift.weeklyLb * week) * (deload ? 0.85 : 1), 2.5);
        for (let w = 0; w < lift.warmups; w++) {
          sets.push({
            exerciseName: lift.name,
            exerciseIndex,
            setIndex: setIndex++,
            type: 'warmup',
            weight: working === null ? null : roundTo(working * (0.5 + 0.2 * w), 5),
            unit: 'lb',
            reps: 5,
          });
        }
        for (let s = 0; s < lift.sets; s++) {
          const [lo, hi] = lift.reps;
          const reps = lo + Math.floor(rand() * (hi - lo + 1)) - (s === lift.sets - 1 && rand() < 0.3 ? 1 : 0);
          sets.push({
            exerciseName: lift.name,
            exerciseIndex,
            setIndex: setIndex++,
            type: 'normal',
            weight: working,
            unit: 'lb',
            reps: Math.max(1, reps),
          });
        }
      });

      workouts.push({
        sourceId: `demo-w${String(n).padStart(3, '0')}`,
        title: session.title,
        startedAt,
        endedAt,
        updatedAt: endedAt,
        sets,
      });
    }
  }
  return workouts;
}

/**
 * Adds the kind of mess real exports contain, so the pipeline has something to handle:
 * a duplicated record, a kilogram-logged session, alias names, an unknown exercise and an invalid set.
 * Each injection is documented so the demo can explain what the pipeline did with it.
 */
export function withRealWorldNoise(clean: RawWorkout[]): RawWorkout[] {
  const out: RawWorkout[] = structuredClone(clean);
  if (out.length < 12) return out;

  // 1. A session logged on a device set to kilograms.
  const kg = out[5]!;
  kg.sets = kg.sets.map((s) => (s.weight == null ? s : { ...s, weight: Math.round((s.weight / 2.2046226218) * 10) / 10, unit: 'kg' }));

  // 2. Alias names that must resolve to a canonical exercise by exact match.
  const alias = out[9]!;
  alias.sets = alias.sets.map((s) => (s.exerciseName === 'Back Squat' ? { ...s, exerciseName: 'Barbell Squat' } : s));

  // 3. An exercise that is not in the registry: kept, flagged, never guessed.
  const unknown = out[10]!;
  unknown.sets.push({ exerciseName: 'Sled Push', exerciseIndex: 9, setIndex: 0, type: 'normal', weight: 180, unit: 'lb', reps: 1 });

  // 4. An invalid set (negative reps) that must be rejected, not silently fixed.
  const invalid = out[11]!;
  invalid.sets.push({ exerciseName: 'Barbell Row', exerciseIndex: 8, setIndex: 0, type: 'normal', weight: 135, unit: 'lb', reps: -3 });

  // 5. The same workout returned twice (for example across a page boundary).
  out.splice(8, 0, structuredClone(out[7]!));

  return out;
}
