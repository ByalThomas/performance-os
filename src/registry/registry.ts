/**
 * Exercise registry: one row per source-app exercise template.
 *
 * Why it exists: a workout app identifies exercises by template, and over years the same movement
 * ends up under several templates (renamed, duplicated, imported from another app). Analytics and
 * goals need one stable identity per movement, and they must never silently merge different
 * movements (an assisted hold is not a freestanding hold; a machine is not a barbell).
 *
 * Rules demonstrated here (simplified from the production design):
 * - Resolution is by template ID, never by fuzzy name matching.
 * - An alias points to exactly one canonical row; alias chains are not allowed.
 * - An unknown template is never guessed: it becomes an "unverified" row, kept out of goals until reviewed.
 * - Each row declares how it is measured (weight × reps, bodyweight reps, or seconds held).
 */

export type TrackingType = 'weight_reps' | 'bodyweight_reps' | 'duration';
export type IdentityStatus = 'canonical' | 'alias' | 'unverified';
export type Category = 'strength' | 'skill' | 'hypertrophy' | 'core';
export type Assistance = 'none' | 'wall' | 'band';

export interface RegistryEntry {
  /** Source-app template ID (synthetic in this demo). */
  templateId: string;
  name: string;
  status: IdentityStatus;
  /** For aliases: the canonical template this one resolves to. */
  canonicalOf?: string;
  /** Link to the analytics exercise ID used by the strength pipeline, where one exists. */
  exerciseId?: string;
  trackingType: TrackingType;
  category: Category;
  /** Skill family and stage, e.g. "Front lever" / "Tuck". Stages are separate identities. */
  family?: string;
  stage?: string;
  equipment: string;
  assistance: Assistance;
  /** Whether sets on this row can ever count toward a goal. */
  goalEligible: boolean;
}

export interface Resolution {
  entry: RegistryEntry;
  /** The canonical row the template resolves to (the entry itself unless it is an alias). */
  canonical: RegistryEntry;
  path: string[];
  /** True when the template was unknown and a new unverified row was created. */
  created: boolean;
}

export function indexRegistry(entries: RegistryEntry[]): Map<string, RegistryEntry> {
  return new Map(entries.map((e) => [e.templateId, e]));
}

/**
 * Resolves a template ID. Unknown templates are added to `registry` as unverified rows
 * (the input map is mutated on purpose: the next run sees the same row instead of creating a duplicate).
 */
export function resolveTemplate(
  registry: Map<string, RegistryEntry>,
  templateId: string,
  titleIfNew: string,
  trackingIfNew: TrackingType = 'weight_reps',
): Resolution {
  let entry = registry.get(templateId);
  let created = false;
  if (!entry) {
    entry = {
      templateId,
      name: titleIfNew,
      status: 'unverified',
      trackingType: trackingIfNew,
      category: 'strength',
      equipment: 'unknown',
      assistance: 'none',
      goalEligible: false,
    };
    registry.set(templateId, entry);
    created = true;
  }
  const path = [entry.templateId];
  let canonical = entry;
  if (entry.status === 'alias' && entry.canonicalOf) {
    const target = registry.get(entry.canonicalOf);
    if (target) {
      canonical = target;
      path.push(target.templateId);
    }
  }
  return { entry, canonical, path, created };
}

export interface RegistryIssue {
  templateId: string;
  code:
    | 'DUPLICATE_TEMPLATE'
    | 'ALIAS_WITHOUT_TARGET'
    | 'ALIAS_CHAIN'
    | 'ALIAS_TO_UNVERIFIED'
    | 'UNVERIFIED_GOAL_ELIGIBLE'
    | 'ASSISTED_GOAL_ELIGIBLE'
    | 'TRACKING_MISMATCH';
  message: string;
}

/** Structural checks run after every registry change. An empty result means the registry is consistent. */
export function validateRegistry(entries: RegistryEntry[]): RegistryIssue[] {
  const issues: RegistryIssue[] = [];
  const seen = new Set<string>();
  const byId = new Map<string, RegistryEntry>();
  for (const e of entries) {
    if (seen.has(e.templateId)) {
      issues.push({ templateId: e.templateId, code: 'DUPLICATE_TEMPLATE', message: `Template ${e.templateId} appears more than once.` });
    }
    seen.add(e.templateId);
    byId.set(e.templateId, e);
  }
  for (const e of entries) {
    if (e.status === 'alias') {
      const target = e.canonicalOf ? byId.get(e.canonicalOf) : undefined;
      if (!target) {
        issues.push({ templateId: e.templateId, code: 'ALIAS_WITHOUT_TARGET', message: `Alias "${e.name}" has no valid canonical row.` });
      } else if (target.status === 'alias') {
        issues.push({ templateId: e.templateId, code: 'ALIAS_CHAIN', message: `Alias "${e.name}" points to another alias.` });
      } else if (target.status === 'unverified') {
        issues.push({ templateId: e.templateId, code: 'ALIAS_TO_UNVERIFIED', message: `Alias "${e.name}" points to an unverified row.` });
      } else if (target.trackingType !== e.trackingType) {
        issues.push({
          templateId: e.templateId,
          code: 'TRACKING_MISMATCH',
          message: `Alias "${e.name}" is measured as ${e.trackingType} but its canonical row uses ${target.trackingType}.`,
        });
      }
    }
    if (e.status === 'unverified' && e.goalEligible) {
      issues.push({ templateId: e.templateId, code: 'UNVERIFIED_GOAL_ELIGIBLE', message: `Unverified "${e.name}" must not be goal-eligible.` });
    }
    if (e.assistance !== 'none' && e.goalEligible) {
      issues.push({ templateId: e.templateId, code: 'ASSISTED_GOAL_ELIGIBLE', message: `Assisted "${e.name}" must not be goal-eligible.` });
    }
  }
  return issues;
}

export function registryCounts(entries: RegistryEntry[]) {
  const count = (f: (e: RegistryEntry) => boolean) => entries.filter(f).length;
  return {
    total: entries.length,
    canonical: count((e) => e.status === 'canonical'),
    alias: count((e) => e.status === 'alias'),
    unverified: count((e) => e.status === 'unverified'),
    duration: count((e) => e.trackingType === 'duration'),
    reps: count((e) => e.trackingType !== 'duration'),
    goalEligible: count((e) => e.goalEligible),
  };
}
