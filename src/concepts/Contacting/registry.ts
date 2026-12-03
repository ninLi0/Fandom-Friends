import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Contacting.md" with { type: "text" };
import { Contacting, InvalidContactLinks, InvalidContactUrl, InvalidDiscord } from "./Contacting.ts";

export const contacting = registerConcept({
  class: Contacting,
  spec,
  refusals: { INVALID_CONTACT_LINKS: InvalidContactLinks, INVALID_CONTACT_URL: InvalidContactUrl, INVALID_DISCORD: InvalidDiscord },
});
