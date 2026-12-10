import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Matching.md" with { type: "text" };
import { Matching, NoChoice, NoConnectionRequest, NoMatch, NoPass, SelfMatch } from "./Matching.ts";

export const matching = registerConcept({
  class: Matching,
  spec,
  refusals: { SELF_MATCH: SelfMatch, NO_PASS: NoPass, NO_MATCH: NoMatch, NO_CHOICE: NoChoice, NO_CONNECTION_REQUEST: NoConnectionRequest },
});
