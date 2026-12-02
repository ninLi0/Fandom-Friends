interface CandidateOverlap {
  exactTags: readonly string[];
  inferredSeries: readonly string[];
}

/** The API returns distinct overlaps and already excludes exact matches from series bonuses. */
export function rankCandidates<Candidate extends CandidateOverlap>(candidates: readonly Candidate[]) {
  return candidates
    .map((candidate) => ({ candidate, score: 3 * candidate.exactTags.length + candidate.inferredSeries.length }))
    .sort((left, right) => right.score - left.score)
    .map(({ candidate }) => candidate);
}
