import type { ManualContent, RepairStep } from "@/lib/types";

export const emptyStep = (): RepairStep => ({
  title: "", objective: "", description: "", details: "", visual: null, extra_visuals: [], highlighted_components: [],
  tools: [], warnings: [], expected_result: "", verification: "", troubleshooting: [],
});

export const emptyContent = (): ManualContent => ({
  title: "", summary: "", kind: "repair", problem_description: "", objective: "", difficulty: "beginner",
  estimated_minutes: { min: 10, max: 30 }, skill_level: "", safety_level: "low",
  scope: { covers: [], excludes: [] },
  safety: { hazards: [], ppe: [], isolation: [], warnings: [], gates: [] },
  tools: [], parts: [], prerequisites: [], steps: [emptyStep()],
  completion: { final_checks: [], testing_procedure: [], expected_condition: "", verification_tests: [], post_repair_issues: [], maintenance: [] },
  specifications: [], references: [],
});

/** Fill any missing keys so the form never reads undefined, whatever shape the stored revision has. */
export function normalize(raw: Partial<ManualContent>): ManualContent {
  const e = emptyContent();
  return {
    ...e, ...raw,
    estimated_minutes: { ...e.estimated_minutes, ...raw.estimated_minutes },
    scope: { ...e.scope, ...raw.scope },
    safety: { ...e.safety, ...raw.safety },
    completion: { ...e.completion, ...raw.completion },
    steps: (raw.steps?.length ? raw.steps : e.steps).map((s) => ({ ...emptyStep(), ...s })),
  };
}

/** Drop empty strings from lists and blank optional fields before sending, so validation errors are about real gaps. */
export function clean(c: ManualContent): ManualContent {
  const list = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean);
  return {
    ...c,
    scope: { covers: list(c.scope.covers), excludes: list(c.scope.excludes) },
    safety: { ...c.safety, ppe: list(c.safety.ppe), isolation: list(c.safety.isolation), warnings: list(c.safety.warnings) },
    prerequisites: list(c.prerequisites),
    steps: c.steps.map((s) => ({
      ...s,
      troubleshooting: list(s.troubleshooting),
      visual: s.visual && s.visual.asset ? { ...s.visual, view: s.visual.view || null, sequence: s.visual.sequence || null } : null,
      extra_visuals: s.extra_visuals.filter((v) => v.asset),
    })),
    completion: {
      ...c.completion,
      final_checks: list(c.completion.final_checks), testing_procedure: list(c.completion.testing_procedure),
      verification_tests: list(c.completion.verification_tests), post_repair_issues: list(c.completion.post_repair_issues),
      maintenance: list(c.completion.maintenance),
    },
    references: c.references.map((r) => ({ ...r, url: r.url || null, accessed: r.accessed || null, note: r.note || null })),
    specifications: c.specifications.map((s) => ({ ...s, source: s.source || null })),
  };
}
