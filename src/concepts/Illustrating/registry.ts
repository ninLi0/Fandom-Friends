import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Illustrating.md" with { type: "text" };
import { Illustrating, InvalidPicture, InvalidPictureCredit, TooManyPictures } from "./Illustrating.ts";

export const illustrating = registerConcept({
  class: Illustrating,
  spec,
  refusals: { INVALID_PICTURE: InvalidPicture, INVALID_PICTURE_CREDIT: InvalidPictureCredit, TOO_MANY_PICTURES: TooManyPictures },
});
