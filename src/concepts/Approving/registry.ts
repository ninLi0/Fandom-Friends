import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Approving.md" with { type: "text" };
import type { Account } from "../Authenticating/Authenticating.ts";
import type { Tag } from "../Tagging/Tagging.ts";
import { ApprovingConcept, InvalidProposal, ProposalDecided, ProposalNotFound } from "./Approving.ts";

/** Proposed tag changes that a moderator accepts or dismisses, as `design/types.md` binds it. */
export class Approving extends ApprovingConcept<Account, Tag> {}

export const approving = registerConcept({
  class: Approving,
  spec,
  refusals: {
    INVALID_PROPOSAL: InvalidProposal,
    PROPOSAL_NOT_FOUND: ProposalNotFound,
    PROPOSAL_DECIDED: ProposalDecided,
  },
});
