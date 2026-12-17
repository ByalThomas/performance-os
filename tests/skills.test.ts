import { evaluateSkillGoal, parseQualityNote, type SkillGoal, type SkillSet } from '../src/skills/skills';
import { indexRegistry } from '../src/registry/registry';
import { DEMO_REGISTRY } from '../src/demo-data/registry';
import { generateSkillLog, SKILL_GOALS } from '../src/demo-data/skillLog';

const reg = () => indexRegistry(DEMO_REGISTRY);
const goal: SkillGoal = { id: 'g', label: 'FS handstand', templateId: 'TPL-201', unit: 's', target: 60, qualifyingEquipment: ['Floor'] };
let n = 0;
const set = (templateId: string, value: number, note: string | null, setNumber = 1, warmup = false): SkillSet => ({
  id: `s${++n}`,
  date: `2026-08-${String(10 + (n % 15)).padStart(2, '0')}`,
  templateId,
  setNumber,
  warmup,
  value,
  note,
});

describe('quality notes', () => {
  it('reads the line for the requested set and its tags', () => {
    const note = 'Set 1 | Quality: Partial | fault: arch\nSet 2 | Quality: Clean | Equipment: Floor';
    expect(parseQualityNote(note, 2)).toEqual({ quality: 'clean', source: 'note', tags: { quality: 'Clean', equipment: 'Floor' } });
    expect(parseQualityNote(note, 1).quality).toBe('partial');
  });
  it('treats missing lines as not annotated and unknown words as ambiguous — never as clean', () => {
    expect(parseQualityNote(null, 1)).toMatchObject({ quality: 'unverified', source: 'not annotated' });
    expect(parseQualityNote('Set 1 | Quality: Clean', 2)).toMatchObject({ quality: 'unverified', source: 'not annotated' });
    expect(parseQualityNote('Set 1 | Quality: pretty good', 1)).toMatchObject({ quality: 'unverified', source: 'ambiguous' });
  });
});

describe('strict vs observed', () => {
  it('only a clean, unassisted set on qualifying equipment counts as strict', () => {
    const sets = [
      set('TPL-201', 30, 'Set 1 | Quality: Clean | Equipment: Floor'),
      set('TPL-201', 45, 'Set 1 | Quality: Partial | Equipment: Floor'),
      set('TPL-201', 50, null),
      set('TPL-201', 52, 'Set 1 | Quality: Clean | Equipment: Parallettes'),
      set('TPL-202', 90, 'Set 1 | Quality: Clean | Equipment: Wall'),
    ];
    const s = evaluateSkillGoal(goal, sets, reg());
    expect(s.strictBest).toBe(30);
    expect(s.observedBest).toBe(52); // observed ignores quality and equipment but never the assisted variant
    expect(s.pct).toBe(50);
    expect(s.attempts).toBe(4);
    const reasons = s.evaluated.map((e) => e.reason);
    expect(reasons).toEqual([null, 'quality partial', 'quality not annotated', 'equipment Parallettes does not qualify', 'different skill or stage (Wall Handstand Hold)']);
  });

  it('resolves aliases to the canonical goal template and excludes warm-ups', () => {
    const s = evaluateSkillGoal(goal, [set('TPL-902', 40, 'Set 1 | Quality: Clean'), set('TPL-201', 99, 'Set 1 | Quality: Clean', 1, true)], reg());
    expect(s.strictBest).toBe(40);
    expect(s.attempts).toBe(1);
  });

  it('never sums sets and never converts an easier or harder stage into progress', () => {
    const fl: SkillGoal = { ...goal, templateId: 'TPL-203', target: 20, qualifyingEquipment: ['Bar'] };
    const sets = [
      set('TPL-203', 8, 'Set 1 | Quality: Clean', 1),
      set('TPL-203', 8, 'Set 2 | Quality: Clean', 2),
      set('TPL-204', 15, 'Set 1 | Quality: Clean'),
    ];
    const s = evaluateSkillGoal(fl, sets, reg());
    expect(s.strictBest).toBe(8);
    expect(s.observedBest).toBe(8);
  });

  it('reports "no classified attempts" as null, not 0%', () => {
    const s = evaluateSkillGoal(goal, [set('TPL-201', 20, null)], reg());
    expect(s.cleanPct).toBeNull();
    expect(s.coverage).toBe(0);
    expect(evaluateSkillGoal(goal, [], reg()).coverage).toBeNull();
  });

  it('demo log: the long wall hold and the ambiguous note never become the strict best', () => {
    const log = generateSkillLog();
    const hs = evaluateSkillGoal(SKILL_GOALS[0]!, log, reg());
    expect(hs.strictBest).not.toBeNull();
    expect(hs.strictBest!).toBeLessThan(hs.observedBest!);
    expect(hs.strictBest!).toBeLessThan(75);
    expect(hs.evaluated.find((e) => e.set.value === 58 && e.set.date === '2026-08-26')?.quality.source).toBe('ambiguous');
    expect(generateSkillLog()).toEqual(log); // deterministic
  });
});
