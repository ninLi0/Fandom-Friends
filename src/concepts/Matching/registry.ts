import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Matching.md" with { type: "text" };
import { Matching, SelfMatch } from "./Matching.ts";

export const matching = registerConcept({
  class: Matching,
  spec,
  refusals: { SELF_MATCH: SelfMatch },
});
