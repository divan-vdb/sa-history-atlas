// The level of a place story (docs/place-story-format.md), shared by the validator and the coverage report.
//   Bronze: how it got its name, plus at least one fact or dated step.
//   Silver: Bronze, at least three dated steps, and a likeness (a picture, or a 3D model).
//   Gold:   Silver, at least two "did you know" facts, visiting today, and people or links to cards.
export function storyLevel(s) {
  if (!s) return null;
  const steps = (s.periods ?? []).reduce((n, g) => n + (g.items?.length ?? 0), 0);
  const facts = s.facts?.length ?? 0;
  const bronze = !!s.name?.text && (facts >= 1 || steps >= 1);
  if (!bronze) return 'started';
  const silver = steps >= 3 && ((s.likeness?.length ?? 0) >= 1 || !!s.replica);
  if (!silver) return 'bronze';
  const linked = (s.people?.length ?? 0) > 0 || [s.name, ...(s.periods ?? []).flatMap(g => g.items), ...(s.facts ?? [])].some(x => x?.links?.length);
  return facts >= 2 && !!s.visit?.text && linked ? 'gold' : 'silver';
}
export const LEVELS = ['started', 'bronze', 'silver', 'gold'];
