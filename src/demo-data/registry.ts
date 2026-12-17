import type { RegistryEntry } from '../registry/registry';

/**
 * Synthetic exercise registry (24 rows). Template IDs use an invented "TPL-" format;
 * they are not taken from any real app or account.
 */
const c = (e: Omit<RegistryEntry, 'status' | 'assistance'> & Partial<Pick<RegistryEntry, 'assistance'>>): RegistryEntry => ({
  status: 'canonical',
  assistance: 'none',
  ...e,
});

export const DEMO_REGISTRY: RegistryEntry[] = [
  // Strength (linked to the strength pipeline's exercise IDs)
  c({ templateId: 'TPL-101', name: 'Back Squat', exerciseId: 'back-squat', trackingType: 'weight_reps', category: 'strength', equipment: 'Barbell', goalEligible: true }),
  c({ templateId: 'TPL-102', name: 'Deadlift', exerciseId: 'deadlift', trackingType: 'weight_reps', category: 'strength', equipment: 'Barbell', goalEligible: true }),
  c({ templateId: 'TPL-103', name: 'Bench Press', exerciseId: 'bench-press', trackingType: 'weight_reps', category: 'strength', equipment: 'Barbell', goalEligible: true }),
  c({ templateId: 'TPL-104', name: 'Overhead Press', exerciseId: 'overhead-press', trackingType: 'weight_reps', category: 'strength', equipment: 'Barbell', goalEligible: false }),
  c({ templateId: 'TPL-105', name: 'Barbell Row', exerciseId: 'barbell-row', trackingType: 'weight_reps', category: 'hypertrophy', equipment: 'Barbell', goalEligible: false }),
  c({ templateId: 'TPL-106', name: 'Chin-up', exerciseId: 'chin-up', trackingType: 'bodyweight_reps', category: 'strength', equipment: 'Bar', goalEligible: false }),
  c({ templateId: 'TPL-107', name: 'Split Squat', exerciseId: 'split-squat', trackingType: 'weight_reps', category: 'hypertrophy', equipment: 'Dumbbell', goalEligible: false }),
  c({ templateId: 'TPL-108', name: "Farmer's Carry", exerciseId: 'farmer-carry', trackingType: 'weight_reps', category: 'strength', equipment: 'Dumbbell', goalEligible: false }),
  // Skills: every stage and every assisted variant is its own identity
  c({ templateId: 'TPL-201', name: 'Freestanding Handstand Hold', trackingType: 'duration', category: 'skill', family: 'Handstand', stage: 'Freestanding', equipment: 'Floor', goalEligible: true }),
  c({ templateId: 'TPL-202', name: 'Wall Handstand Hold', trackingType: 'duration', category: 'skill', family: 'Handstand', stage: 'Wall-assisted', equipment: 'Wall', assistance: 'wall', goalEligible: false }),
  c({ templateId: 'TPL-203', name: 'Tuck Front Lever Hold', trackingType: 'duration', category: 'skill', family: 'Front lever', stage: 'Tuck', equipment: 'Bar', goalEligible: true }),
  c({ templateId: 'TPL-204', name: 'Advanced Tuck Front Lever Hold', trackingType: 'duration', category: 'skill', family: 'Front lever', stage: 'Advanced tuck', equipment: 'Bar', goalEligible: true }),
  c({ templateId: 'TPL-205', name: 'Band-assisted Front Lever Hold', trackingType: 'duration', category: 'skill', family: 'Front lever', stage: 'Band-assisted', equipment: 'Bar', assistance: 'band', goalEligible: false }),
  c({ templateId: 'TPL-206', name: 'L-sit Hold', trackingType: 'duration', category: 'skill', family: 'L-sit', stage: 'Full', equipment: 'Parallettes', goalEligible: true }),
  c({ templateId: 'TPL-207', name: 'Freestanding Handstand Push-up', trackingType: 'bodyweight_reps', category: 'skill', family: 'Handstand push-up', stage: 'Freestanding', equipment: 'Floor', goalEligible: true }),
  c({ templateId: 'TPL-208', name: 'Wall Handstand Push-up', trackingType: 'bodyweight_reps', category: 'skill', family: 'Handstand push-up', stage: 'Wall-assisted', equipment: 'Wall', assistance: 'wall', goalEligible: false }),
  c({ templateId: 'TPL-209', name: 'Tuck Planche Hold', trackingType: 'duration', category: 'skill', family: 'Planche', stage: 'Tuck', equipment: 'Floor', goalEligible: true }),
  // Core
  c({ templateId: 'TPL-301', name: 'Hanging Knee Raise', trackingType: 'bodyweight_reps', category: 'core', equipment: 'Bar', goalEligible: false }),
  c({ templateId: 'TPL-302', name: 'Hollow Body Hold', trackingType: 'duration', category: 'core', equipment: 'Floor', goalEligible: false }),
  // Aliases: old or duplicate templates that resolve to one canonical row
  { templateId: 'TPL-901', name: 'Barbell Squat (old template)', status: 'alias', canonicalOf: 'TPL-101', trackingType: 'weight_reps', category: 'strength', equipment: 'Barbell', assistance: 'none', goalEligible: false },
  { templateId: 'TPL-902', name: 'Handstand Hold (imported)', status: 'alias', canonicalOf: 'TPL-201', trackingType: 'duration', category: 'skill', family: 'Handstand', stage: 'Freestanding', equipment: 'Floor', assistance: 'none', goalEligible: false },
  { templateId: 'TPL-903', name: 'Flat Bench (duplicate)', status: 'alias', canonicalOf: 'TPL-103', trackingType: 'weight_reps', category: 'strength', equipment: 'Barbell', assistance: 'none', goalEligible: false },
  // Unverified: seen in the source but not yet confirmed by the athlete
  { templateId: 'TPL-950', name: 'Ring Support Hold', status: 'unverified', trackingType: 'duration', category: 'skill', equipment: 'unknown', assistance: 'none', goalEligible: false },
  { templateId: 'TPL-951', name: 'Sled Push', status: 'unverified', trackingType: 'weight_reps', category: 'strength', equipment: 'unknown', assistance: 'none', goalEligible: false },
];
