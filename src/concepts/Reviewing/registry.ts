import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Reviewing.md" with { type: "text" };
import type { Tag } from "../Tagging/Tagging.ts";
import { ReviewerNotConfigured, ReviewingConcept, ReviewNotWaiting, ReviewRunning, RunNotRunning } from "./Reviewing.ts";

/** Reviews of the shared tags by an outside reviewer, as `design/types.md` binds it. */
export class Reviewing extends ReviewingConcept<Tag> {}

export const reviewing = registerConcept({
  class: Reviewing,
  spec,
  refusals: {
    REVIEWER_NOT_CONFIGURED: ReviewerNotConfigured,
    REVIEW_RUNNING: ReviewRunning,
    RUN_NOT_RUNNING: RunNotRunning,
    REVIEW_NOT_WAITING: ReviewNotWaiting,
  },
});
