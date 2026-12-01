import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/FandomCataloging.md" with { type: "text" };
import { FandomCataloging, FandomNotFound } from "./FandomCataloging.ts";

export const fandomCataloging = registerConcept({
  class: FandomCataloging,
  spec,
  refusals: { FANDOM_NOT_FOUND: FandomNotFound },
});
