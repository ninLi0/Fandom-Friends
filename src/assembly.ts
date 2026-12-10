import { assemble, type ConceptImplementation } from "@mit-sdg/sync-engine/assembly";
import type { ExecutionLimits } from "@mit-sdg/sync-engine/boundary";
import type { Db } from "mongodb";
import { createWikidataCatalog, type FandomCatalog } from "./catalog/wikidata.ts";
import { composition as Accounts } from "./compositions/Accounts.ts";
import { composition as Bios } from "./compositions/Bios.ts";
import { composition as Contacts } from "./compositions/Contacts.ts";
import { composition as Connections } from "./compositions/Connections.ts";
import { composition as Discovery } from "./compositions/Discovery.ts";
import { composition as Fandoms } from "./compositions/Fandoms.ts";
import { composition as MatchingFlow } from "./compositions/Matching.ts";
import { composition as Pictures } from "./compositions/Pictures.ts";
import { composition as Moderation } from "./compositions/Moderation.ts";
import { composition as Pairings } from "./compositions/Pairings.ts";
import { composition as Sessions } from "./compositions/Sessions.ts";
import { composition as Sharing } from "./compositions/Sharing.ts";
import { composition as Vocabulary } from "./compositions/Vocabulary.ts";
import { applicationConceptSet } from "./concepts.ts";
import { AuthenticatingConcept, type PasswordHashing } from "./concepts/Authenticating/Authenticating.ts";
import { Drafting } from "./concepts/Drafting/registry.ts";
import { Describing } from "./concepts/Describing/registry.ts";
import { FandomCataloging } from "./concepts/FandomCataloging/FandomCataloging.ts";
import { Grouping } from "./concepts/Grouping/registry.ts";
import { Illustrating } from "./concepts/Illustrating/Illustrating.ts";
import { Matching } from "./concepts/Matching/Matching.ts";
import { Contacting } from "./concepts/Contacting/Contacting.ts";
import { Publishing } from "./concepts/Publishing/registry.ts";
import { Sessioning } from "./concepts/Sessioning/registry.ts";
import { Synonymizing } from "./concepts/Synonymizing/registry.ts";
import { Tagging } from "./concepts/Tagging/registry.ts";
import { Templating } from "./concepts/Templating/registry.ts";
import { Approving } from "./concepts/Approving/registry.ts";
import { Granting } from "./concepts/Granting/registry.ts";
import { Reviewing } from "./concepts/Reviewing/registry.ts";
import type { Reviewer } from "./moderation/reviewer.ts";

export const executionLimits: ExecutionLimits = {
  maxActiveRootFlows: 64,
  maxPendingRequests: 64,
  maxActionsPerFlow: 200,
  maxFiringsPerFlow: 400,
  maxRowsPerEvaluation: 20_000,
  maxRequestDurationMs: 10_000,
};

export interface Instances {
  Authenticating: ConceptImplementation<typeof AuthenticatingConcept>;
  Sessioning: ConceptImplementation<typeof Sessioning>;
  Drafting: ConceptImplementation<typeof Drafting>;
  Describing: ConceptImplementation<typeof Describing>;
  Tagging: ConceptImplementation<typeof Tagging>;
  FandomCataloging: ConceptImplementation<typeof FandomCataloging>;
  Synonymizing: ConceptImplementation<typeof Synonymizing>;
  Grouping: ConceptImplementation<typeof Grouping>;
  Templating: ConceptImplementation<typeof Templating>;
  Publishing: ConceptImplementation<typeof Publishing>;
  Illustrating: ConceptImplementation<typeof Illustrating>;
  Matching: ConceptImplementation<typeof Matching>;
  Contacting: ConceptImplementation<typeof Contacting>;
  Granting: ConceptImplementation<typeof Granting>;
  Approving: ConceptImplementation<typeof Approving>;
  Reviewing: ConceptImplementation<typeof Reviewing>;
}

/** Builds every concept on one database. Each concept keeps its own collections, named after the instance. */
export function createInstances(
  database: Db,
  clock: () => Date = () => new Date(),
  { passwordHashing, fandomCatalog = createWikidataCatalog(), tagReviewer = null }: {
    passwordHashing?: PasswordHashing;
    fandomCatalog?: FandomCatalog;
    /** Reads the tag list and proposes fixes. With none, starting a tag review is refused. */
    tagReviewer?: Reviewer | null;
  } = {},
) {
  return {
    Authenticating: new AuthenticatingConcept(database, "Authenticating", passwordHashing),
    Sessioning: new Sessioning(database, "Sessioning", clock),
    Drafting: new Drafting(database, "Drafting"),
    Describing: new Describing(database, "Describing"),
    Tagging: new Tagging(database, "Tagging"),
    FandomCataloging: new FandomCataloging(database, fandomCatalog, "FandomCataloging", clock),
    Synonymizing: new Synonymizing(database, "Synonymizing"),
    Grouping: new Grouping(database, "Grouping"),
    Templating: new Templating(database, "Templating"),
    Publishing: new Publishing(database, "Publishing", clock),
    Matching: new Matching(database),
    Illustrating: new Illustrating(database),
    Contacting: new Contacting(database),
    Granting: new Granting(database, "Granting"),
    Approving: new Approving(database, "Approving", clock),
    Reviewing: new Reviewing(database, tagReviewer, { name: "Reviewing", clock }),
  } satisfies Instances;
}

export function assembleApplication(instances: Instances, clock: () => Date = () => new Date()) {
  return assemble({
    conceptSet: applicationConceptSet,
    instances,
    composition: { Accounts, Sessions, Pictures, Bios, Contacts, Connections, Sharing, Vocabulary, Fandoms, Pairings, Discovery, Matching: MatchingFlow, Moderation },
    // One request reuses what it has already read; every new request starts from fresh reads.
    queryCache: "memoize",
    executionLimits,
    clock,
  });
}
