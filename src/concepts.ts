import { conceptSet } from "@mit-sdg/sync-engine/assembly";
import { connectionCardStatus, pairingChoices, pairingDetails, pairingLookupNames, pairingTagSource, searchedTagAt, searchedTags } from "./computations.ts";
import { authenticating } from "./concepts/Authenticating/registry.ts";
import { contacting } from "./concepts/Contacting/registry.ts";
import { drafting } from "./concepts/Drafting/registry.ts";
import { describing } from "./concepts/Describing/registry.ts";
import { fandomCataloging } from "./concepts/FandomCataloging/registry.ts";
import { grouping } from "./concepts/Grouping/registry.ts";
import { illustrating } from "./concepts/Illustrating/registry.ts";
import { matching } from "./concepts/Matching/registry.ts";
import { publishing } from "./concepts/Publishing/registry.ts";
import { sessioning } from "./concepts/Sessioning/registry.ts";
import { synonymizing } from "./concepts/Synonymizing/registry.ts";
import { tagging } from "./concepts/Tagging/registry.ts";
import { templating } from "./concepts/Templating/registry.ts";
import { approving } from "./concepts/Approving/registry.ts";
import { granting } from "./concepts/Granting/registry.ts";
import { reviewing } from "./concepts/Reviewing/registry.ts";
import { mayNameCharacterAndFandom, proposalCheck, qualifiedCharacterTags, reviewVocabulary, tagReviewList } from "./moderation/vocabulary.ts";

/**
 * Every concept the application uses, by instance name. To add a concept: write its specification under
 * design/concepts/, its class and registry under src/concepts/, list it here (twice), declare it in
 * design/types.md, construct it in src/assembly.ts, and give its refusals a category in src/host/http-policy.ts.
 */
export const applicationConceptSet = conceptSet({
  Authenticating: authenticating,
  Sessioning: sessioning,
  Drafting: drafting,
  Describing: describing,
  Tagging: tagging,
  FandomCataloging: fandomCataloging,
  Synonymizing: synonymizing,
  Grouping: grouping,
  Templating: templating,
  Publishing: publishing,
  Matching: matching,
  Illustrating: illustrating,
  Contacting: contacting,
  Granting: granting,
  Approving: approving,
  Reviewing: reviewing,
}, {
  connectionCardStatus, searchedTagAt, searchedTags, pairingChoices, pairingDetails, pairingLookupNames, pairingTagSource,
  tagReviewList, reviewVocabulary, proposalCheck, mayNameCharacterAndFandom, qualifiedCharacterTags,
});

export const { concepts, computations } = applicationConceptSet;

/** The same concepts as a list, for code that reads every specification (the refusal sentences, for one). */
export const registrations = [
  authenticating,
  sessioning,
  drafting,
  describing,
  tagging,
  fandomCataloging,
  synonymizing,
  grouping,
  templating,
  publishing,
  matching,
  illustrating,
  contacting,
  granting,
  approving,
  reviewing,
] as const;
