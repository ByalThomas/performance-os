import { indexRegistry, registryCounts, resolveTemplate, validateRegistry, type RegistryEntry } from '../src/registry/registry';
import { DEMO_REGISTRY } from '../src/demo-data/registry';
import { EXERCISES } from '../src/demo-data/exercises';

describe('exercise registry', () => {
  it('the demo registry is internally consistent and links every strength exercise', () => {
    expect(validateRegistry(DEMO_REGISTRY)).toEqual([]);
    for (const ex of EXERCISES) expect(DEMO_REGISTRY.some((e) => e.exerciseId === ex.id && e.status === 'canonical')).toBe(true);
    expect(registryCounts(DEMO_REGISTRY)).toMatchObject({ total: 24, canonical: 19, alias: 3, unverified: 2 });
  });

  it('resolves a canonical template to itself and an alias to its canonical row', () => {
    const reg = indexRegistry(DEMO_REGISTRY);
    expect(resolveTemplate(reg, 'TPL-101', '').canonical.name).toBe('Back Squat');
    const alias = resolveTemplate(reg, 'TPL-902', '');
    expect(alias.canonical.templateId).toBe('TPL-201');
    expect(alias.path).toEqual(['TPL-902', 'TPL-201']);
  });

  it('never guesses an unknown template: it becomes one unverified, non-goal row, reused on the next run', () => {
    const reg = indexRegistry(DEMO_REGISTRY);
    const first = resolveTemplate(reg, 'TPL-777', 'Squat (Barbell)', 'weight_reps');
    expect(first.created).toBe(true);
    expect(first.canonical).toMatchObject({ status: 'unverified', goalEligible: false });
    // Same name as an existing exercise, but a different template: still not merged.
    expect(first.canonical.templateId).not.toBe('TPL-101');
    const second = resolveTemplate(reg, 'TPL-777', 'Squat (Barbell)');
    expect(second.created).toBe(false);
    expect(reg.size).toBe(DEMO_REGISTRY.length + 1);
  });

  it('flags structural problems: duplicates, chains, dangling aliases, tracking mismatches and ineligible goals', () => {
    const base = DEMO_REGISTRY.filter((e) => ['TPL-101', 'TPL-201', 'TPL-202', 'TPL-950'].includes(e.templateId));
    const bad: RegistryEntry[] = [
      ...base,
      { ...base[0]! }, // duplicate template
      { ...base[0]!, templateId: 'X1', status: 'alias', canonicalOf: 'X2' }, // dangling
      { ...base[0]!, templateId: 'X3', status: 'alias', canonicalOf: 'TPL-901' }, // target missing in this set
      { ...base[0]!, templateId: 'X4', status: 'alias', canonicalOf: 'X5' },
      { ...base[0]!, templateId: 'X5', status: 'alias', canonicalOf: 'TPL-101' }, // X4 → X5 → … is a chain
      { ...base[0]!, templateId: 'X6', status: 'alias', canonicalOf: 'TPL-950' }, // alias to unverified
      { ...base[0]!, templateId: 'X7', status: 'alias', canonicalOf: 'TPL-201' }, // weight_reps alias to a duration row
      { ...base[3]!, templateId: 'X8', goalEligible: true }, // unverified but eligible
      { ...base[2]!, templateId: 'X9', goalEligible: true }, // assisted but eligible
    ];
    const codes = validateRegistry(bad).map((i) => `${i.templateId}:${i.code}`);
    expect(codes).toEqual(
      expect.arrayContaining([
        'TPL-101:DUPLICATE_TEMPLATE',
        'X1:ALIAS_WITHOUT_TARGET',
        'X3:ALIAS_WITHOUT_TARGET',
        'X4:ALIAS_CHAIN',
        'X6:ALIAS_TO_UNVERIFIED',
        'X7:TRACKING_MISMATCH',
        'X8:UNVERIFIED_GOAL_ELIGIBLE',
        'X9:ASSISTED_GOAL_ELIGIBLE',
      ]),
    );
    expect(codes.some((c) => c.startsWith('X5:'))).toBe(false); // a direct alias to a canonical row is fine
  });
});
