import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/FandomCataloging.md" with { type: "text" };
import { CharacterNotFound, FandomCataloging, FandomNotFound, PictureNotFound, RequestNotFound } from "./FandomCataloging.ts";

export const fandomCataloging = registerConcept({
  class: FandomCataloging,
  spec,
  refusals: {
    FANDOM_NOT_FOUND: FandomNotFound,
    CHARACTER_NOT_FOUND: CharacterNotFound,
    PICTURE_NOT_FOUND: PictureNotFound,
    REQUEST_NOT_FOUND: RequestNotFound,
  },
});
