/**
 * Moderation: moderators look after the shared tag list, by hand and through suggestions from a tag review.
 *
 * Every endpoint except the status check resolves the session to a person and confirms they hold the moderator
 * role before it reads or changes anything, so a person who is not a moderator learns nothing from these paths.
 *
 * An endpoint whose change sets off reactions (a merge, a retirement) answers only after the flow settles, so
 * the page reads the finished result. Where a check must come first, an endpoint is declared twice at one path:
 * one declaration for the case that proceeds and one that answers every other case.
 */
import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, each, former, is, no, reaction, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { computations, concepts } from "../concepts.ts";
import {
  acceptInput,
  addedNameOutput,
  listTagsInput,
  mergeInput,
  mergeOutput,
  requestInput,
  requestOutput,
  requestsOutput,
  reviewOutput,
  statusOutput,
  suggestionInput,
  suggestionOutput,
  suggestionsOutput,
  tagInput,
  tagListOutput,
  tagNameInput,
  tagOutput,
  tagParentInput,
} from "./moderation-validators.ts";
import { sessionOnlyInput } from "./validators.ts";

const { Approving, FandomCataloging, Granting, Grouping, Reviewing, Sessioning, Synonymizing, Tagging } = concepts;

const moderator = "moderator" as const;

// ---- Who is a moderator ----

const Status = endpoint(
  "/moderation/status",
  ({ session, user, held }) =>
    receive({ session })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(
        where(Granting._holds({ user, role: moderator }).is({ held }))
          .then(respond({ moderator: held }))
          .named("answer"),
      ),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput, output: statusOutput } },
);

// ---- Which tags a change may name ----

/** Holds when the tag is in the list and is a main tag, not another name of one. */
export const MainTag = view("(tag) is a main tag", ({ tag }) =>
  where(Tagging._get({ tag }), Synonymizing._canonical({ item: tag }).is({ canonical: tag })),
).holds();

/** Holds when both tags are main tags. */
export const MainTags = view("(tag) and (other) are main tags", ({ tag, other }) =>
  where(MainTag({ tag }), MainTag({ tag: other })),
).holds();

/** Holds when both tags are in the list. */
export const KnownTags = view("(tag) and (other) are tags", ({ tag, other }) =>
  where(Tagging._get({ tag }), Tagging._get({ tag: other })),
).holds();

/** Holds when the tag is in the list as another name of a main tag. */
export const OtherName = view("(tag) is another name", ({ tag }) =>
  where(Tagging._get({ tag }), Synonymizing._canonical({ item: tag }).is.not({ canonical: tag })),
).holds();

/**
 * Holds when a main tag in the list lies directly under the tag or under one of its other names: the tags the
 * page counts as under it. Retiring such a tag would leave them with no parent, so it is refused.
 */
export const HasMembers = view("(tag) has tags under it", ({ tag }, _outputs, { name, member }) =>
  where(
    MainTag({ tag }),
    Synonymizing._same({ item: tag }).is({ other: name }),
    Synonymizing._canonical({ item: name }).is({ canonical: tag }),
    Grouping._under({ item: name }).is({ member, direct: true }),
    MainTag({ tag: member }),
  ),
).holds();

// ---- Tags by hand ----

const ListTags = endpoint(
  "/moderation/tags/list",
  ({ session, text, offset, user, catalog, placements, links, listed, total, more }) =>
    receive({ session, text, offset })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(
        where(
          Tagging._catalog({}).is({ tags: catalog }),
          Grouping._placements({}).is({ placements }),
          Synonymizing._links({}).is({ links }),
          compute(computations.tagReviewList, { tags: catalog, placements, links, text, offset }, { tags: listed, total, offset, more }),
        )
          .then(respond({ tags: listed, total, offset, more }))
          .named("page"),
      ),
  { input: { required: ["session"], defaults: { text: "", offset: 0 } }, validators: { input: listTagsInput, output: tagListOutput } },
);

const Rename = endpoint(
  "/moderation/tags/rename",
  ({ session, tag, name, user }) =>
    receive({ session, tag, name })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.rename({ tag, name }).responds({}))
      .then(respond({ tag })),
  { input: { required: ["session", "tag", "name"] }, validators: { input: tagNameInput, output: tagOutput } },
);

/** Another name is a tag of its own, linked to the main tag, as the starter list keeps "Sousou no Frieren". */
const AddName = endpoint(
  "/moderation/tags/names/add",
  ({ session, tag, name, user, added }) =>
    receive({ session, tag, name })
      .where(MainTag({ tag }), no(Tagging._taken({ name })))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.define({ name }).responds({ tag: added }))
      .then(Synonymizing.link({ item: added, canonical: tag }).responds({}))
      .then(respond({ tag, added })),
  { input: { required: ["session", "tag", "name"] }, validators: { input: tagNameInput, output: addedNameOutput } },
);

/**
 * The cases AddName leaves out. Like every refusal declaration here, its conditions are read when the request
 * arrives, before AddName's own actions could change what they see.
 */
const AddNameRefused = endpoint(
  "/moderation/tags/names/add",
  ({ session, tag, name, user }) =>
    receive({ session, tag, name }).then(
      where(Tagging._taken({ name }))
        .then(Sessioning.use({ session }).responds({ subject: user }))
        .then(Granting.confirm({ user, role: moderator }).responds({}))
        .then(respond({ error: "TAG_NAME_TAKEN" }))
        .named("name-taken"),
      where(no(MainTag({ tag })))
        .then(Sessioning.use({ session }).responds({ subject: user }))
        .then(Granting.confirm({ user, role: moderator }).responds({}))
        .then(respond({ error: "TAG_NOT_FOUND" }))
        .named("not-main"),
    ),
);

/** Removing another name retires its tag. Bios hold only main tags, so no bio loses a tag. */
const RemoveName = endpoint(
  "/moderation/tags/names/remove",
  ({ session, tag, user }) =>
    receive({ session, tag })
      .where(OtherName({ tag }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.retire({ tag }).responds({}))
      .afterFlowSettles()
      .then(respond({ tag })),
  { input: { required: ["session", "tag"] }, validators: { input: tagInput, output: tagOutput } },
);

const RemoveNameRefused = endpoint(
  "/moderation/tags/names/remove",
  ({ session, tag, user }) =>
    receive({ session, tag })
      .where(no(OtherName({ tag })))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ error: "SYNONYM_NOT_LINKED" })),
);

/** An imported tag keeps the catalog's other names on itself. */
const RemoveAlias = endpoint(
  "/moderation/tags/aliases/remove",
  ({ session, tag, name, user }) =>
    receive({ session, tag, name })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.removeAlias({ tag, name }).responds({}))
      .then(respond({ tag })),
  { input: { required: ["session", "tag", "name"] }, validators: { input: tagNameInput, output: tagOutput } },
);

const AddParent = endpoint(
  "/moderation/tags/parents/add",
  ({ session, tag, parent, user }) =>
    receive({ session, tag, parent })
      .where(MainTags({ tag, other: parent }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Grouping.place({ item: tag, parent }).responds({}))
      .then(respond({ tag })),
  { input: { required: ["session", "tag", "parent"] }, validators: { input: tagParentInput, output: tagOutput } },
);

const AddParentRefused = endpoint(
  "/moderation/tags/parents/add",
  ({ session, tag, parent, user }) =>
    receive({ session, tag, parent })
      .where(no(MainTags({ tag, other: parent })))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ error: "TAG_NOT_FOUND" })),
);

const RemoveParent = endpoint(
  "/moderation/tags/parents/remove",
  ({ session, tag, parent, user }) =>
    receive({ session, tag, parent })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Grouping.remove({ item: tag, parent }).responds({}))
      .then(respond({ tag })),
  { input: { required: ["session", "tag", "parent"] }, validators: { input: tagParentInput, output: tagOutput } },
);

/** Moving a tag makes the new parent its only one. */
const Move = endpoint(
  "/moderation/tags/move",
  ({ session, tag, parent, user }) =>
    receive({ session, tag, parent })
      .where(MainTags({ tag, other: parent }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Grouping.move({ item: tag, parent }).responds({}))
      .then(respond({ tag })),
  { input: { required: ["session", "tag", "parent"] }, validators: { input: tagParentInput, output: tagOutput } },
);

const MoveRefused = endpoint(
  "/moderation/tags/move",
  ({ session, tag, parent, user }) =>
    receive({ session, tag, parent })
      .where(no(MainTags({ tag, other: parent })))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ error: "TAG_NOT_FOUND" })),
);

/**
 * Merging makes `tag` another name of `into`. Its own other names follow it, and the reactions below move its
 * bios and the tags under it. The answer waits for them.
 */
const Merge = endpoint(
  "/moderation/tags/merge",
  ({ session, tag, into, user }) =>
    receive({ session, tag, into })
      .where(KnownTags({ tag, other: into }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Synonymizing.merge({ item: tag, canonical: into }).responds({}))
      .afterFlowSettles()
      .then(respond({ tag, into })),
  { input: { required: ["session", "tag", "into"] }, validators: { input: mergeInput, output: mergeOutput } },
);

const MergeRefused = endpoint(
  "/moderation/tags/merge",
  ({ session, tag, into, user }) =>
    receive({ session, tag, into })
      .where(no(KnownTags({ tag, other: into })))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ error: "TAG_NOT_FOUND" })),
);

/**
 * Retiring removes the tag from every bio. The reactions below take its other names, placements, and bio
 * pictures with it. A tag with tags under it is not retired: those are moved or retired first.
 */
const Retire = endpoint(
  "/moderation/tags/retire",
  ({ session, tag, user }) =>
    receive({ session, tag })
      .where(no(HasMembers({ tag })))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.retire({ tag }).responds({}))
      .afterFlowSettles()
      .then(respond({ tag })),
  { input: { required: ["session", "tag"] }, validators: { input: tagInput, output: tagOutput } },
);

const RetireRefused = endpoint(
  "/moderation/tags/retire",
  ({ session, tag, user }) =>
    receive({ session, tag })
      .where(HasMembers({ tag }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ error: "TAG_HAS_MEMBERS" })),
);

// ---- What a change sets off ----

/** Bios holding the merged tag hold the tag it was merged into instead. */
const MergedTagMovesItsBios = reaction(({ item, canonical }) =>
  when(Synonymizing.merge({ item, canonical }).responds({}))
    .where(Tagging._get({ tag: canonical }))
    .then(Tagging.retag({ from: item, to: canonical })),
);

/** Tags under the merged tag lie under the tag it was merged into instead. */
const MergedTagMovesItsMembers = reaction(({ item, canonical }) =>
  when(Synonymizing.merge({ item, canonical }).responds({}))
    .then(Grouping.transfer({ from: item, to: canonical })),
);

/** A retired main tag takes its other names with it. */
const RetiredTagTakesItsOtherNames = reaction(({ tag, other }) =>
  when(Tagging.retire({ tag }).responds({}))
    .where(
      Synonymizing._same({ item: tag }).is({ other }),
      Synonymizing._canonical({ item: other }).is({ canonical: tag }),
      Tagging._get({ tag: other }),
    )
    .then(Tagging.retire({ tag: other })),
);

/** A retired other name no longer points at its main tag. */
const RetiredTagLosesItsLink = reaction(({ tag }) =>
  when(Tagging.retire({ tag }).responds({}))
    .where(Synonymizing._canonical({ item: tag }).is.not({ canonical: tag }))
    .then(Synonymizing.unlink({ item: tag })),
);

/** A retired tag lies under nothing, and nothing lies under it. */
const RetiredTagLeavesItsPlacements = reaction(({ tag }) =>
  when(Tagging.retire({ tag }).responds({}))
    .then(Grouping.forget({ item: tag })),
);

// ---- Fandom requests ----

const PendingRequests = former("the pending fandom requests", (_input, { request, name, requestedAt }) =>
  each(FandomCataloging._pending({}).is({ request, name, requestedAt })).form({ request, name, requestedAt }),
);

const ListRequests = endpoint(
  "/moderation/requests/list",
  ({ session, user }) =>
    receive({ session })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ requests: PendingRequests({}) })),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput, output: requestsOutput } },
);

const HandleRequest = endpoint(
  "/moderation/requests/handle",
  ({ session, request, user }) =>
    receive({ session, request })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(FandomCataloging.handle({ request }).responds({}))
      .then(respond({ request })),
  { input: { required: ["session", "request"] }, validators: { input: requestInput, output: requestOutput } },
);

// ---- Suggestions ----

/** Each pending suggestion, with the names of the tags it is about. A name is null once its tag is gone. */
const PendingSuggestions = former(
  "the pending suggestions",
  (_input, { suggestion, kind, subject, subjectName, other, otherName, value, reason, proposedAt }) =>
    each(Approving._pending({}).is({ proposal: suggestion, kind, subject, other, value, reason, proposedAt }))
      .where(
        whether(Tagging._get({ tag: subject }).is({ name: subjectName })),
        whether(Tagging._get({ tag: other }).is({ name: otherName })),
      )
      .form({ suggestion, kind, subject, subjectName, other, otherName, value, reason, proposedAt }),
);

/** The most recent tag review, or null before the first. */
const LatestReview = former(
  "the latest tag review",
  (_input, { status, startedAt, finishedAt, problem, reviewed, found }) =>
    where(Reviewing._latest({}).is({ status, startedAt, finishedAt, problem, reviewed, found }))
      .form({ status, startedAt, finishedAt, problem, reviewed, found }),
).optional();

const ListSuggestions = endpoint(
  "/moderation/suggestions/list",
  ({ session, user }) =>
    receive({ session })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ suggestions: PendingSuggestions({}), review: LatestReview({}) })),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput, output: suggestionsOutput } },
);

/** Holds when the suggestion is pending and proposes exactly the change the page showed. */
export const PendingSuggestion = view(
  "(suggestion) is pending and proposes (kind) of (subject) with (other) and (value)",
  ({ suggestion, kind, subject, other, value }) =>
    where(Approving._get({ proposal: suggestion }).is({ kind, subject, other, value, status: "PENDING" })),
).holds();

/**
 * Holds when the change still passes the checks the review's finding passed (proposalCheck), on the tag list as it
 * is now. It does not compare with the tag list when the suggestion was made. For a move, it keeps a stale accept
 * from taking away a second parent the tag gained since.
 */
export const StillFits = view(
  "(kind) of (subject) with (other) and (value) still fits the tag list",
  ({ kind, subject, other, value, reason }, _outputs, { tags, placements, links }) =>
    where(
      Tagging._catalog({}).is({ tags }),
      Grouping._placements({}).is({ placements }),
      Synonymizing._links({}).is({ links }),
      compute(computations.proposalCheck, { kind, subject, other, value, reason, tags, placements, links }, { valid: true }),
    ),
).holds();

/**
 * Accepting a suggestion makes its change through the same actions as the hand-made change, then records who
 * accepted it. The page sends the change it showed, and the suggestion must still propose exactly that. If the
 * change is refused, the suggestion stays pending and the refusal is the answer.
 *
 * Each kind of change has its own declaration, so the decision can wait for the change's reactions to settle.
 * Only a stage that waits for the flow to settle can still read the moderator from the session step: an ordinary
 * later stage sees only what the action before it carries.
 */
const AcceptMerge = endpoint(
  "/moderation/suggestions/accept",
  ({ session, suggestion, subject, other, value, user }) =>
    receive({ session, suggestion, kind: "merge", subject, other, value })
      .where(PendingSuggestion({ suggestion, kind: "merge", subject, other, value }), KnownTags({ tag: subject, other }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Synonymizing.merge({ item: subject, canonical: other }).responds({}))
      .afterFlowSettles()
      .then(Approving.accept({ proposal: suggestion, by: user }).responds({}))
      .then(respond({ suggestion })),
  { input: { required: ["session", "suggestion", "kind", "subject", "other", "value"] }, validators: { input: acceptInput, output: suggestionOutput } },
);

const AcceptName = endpoint(
  "/moderation/suggestions/accept",
  ({ session, suggestion, subject, other, value, user, added }) =>
    receive({ session, suggestion, kind: "name", subject, other, value })
      .where(
        PendingSuggestion({ suggestion, kind: "name", subject, other, value }),
        MainTag({ tag: subject }),
        no(Tagging._taken({ name: value })),
      )
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.define({ name: value }).responds({ tag: added }))
      .then(Synonymizing.link({ item: added, canonical: subject }).responds({}))
      .afterFlowSettles()
      .then(Approving.accept({ proposal: suggestion, by: user }).responds({}))
      .then(respond({ suggestion })),
);

/**
 * A move replaces every parent, so it is accepted only while the move check still passes on the tag list as it
 * is now: the tag has at most one parent, that parent is not the target, and the target does not lie under it.
 * A tag moved by hand from one parent to another since the suggestion still passes, and is moved again.
 */
const AcceptMove = endpoint(
  "/moderation/suggestions/accept",
  ({ session, suggestion, subject, other, value, user, reason }) =>
    receive({ session, suggestion, kind: "move", subject, other, value })
      .where(
        PendingSuggestion({ suggestion, kind: "move", subject, other, value }),
        MainTags({ tag: subject, other }),
        Approving._get({ proposal: suggestion }).is({ reason }),
        StillFits({ kind: "move", subject, other, value, reason }),
      )
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Grouping.move({ item: subject, parent: other }).responds({}))
      .afterFlowSettles()
      .then(Approving.accept({ proposal: suggestion, by: user }).responds({}))
      .then(respond({ suggestion })),
);

/** A character that belongs to two works gains the second parent and keeps the one it has. */
const AcceptPlace = endpoint(
  "/moderation/suggestions/accept",
  ({ session, suggestion, subject, other, value, user }) =>
    receive({ session, suggestion, kind: "place", subject, other, value })
      .where(PendingSuggestion({ suggestion, kind: "place", subject, other, value }), MainTags({ tag: subject, other }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Grouping.place({ item: subject, parent: other }).responds({}))
      .afterFlowSettles()
      .then(Approving.accept({ proposal: suggestion, by: user }).responds({}))
      .then(respond({ suggestion })),
);

const AcceptRename = endpoint(
  "/moderation/suggestions/accept",
  ({ session, suggestion, subject, other, value, user }) =>
    receive({ session, suggestion, kind: "rename", subject, other, value })
      .where(PendingSuggestion({ suggestion, kind: "rename", subject, other, value }))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.rename({ tag: subject, name: value }).responds({}))
      .afterFlowSettles()
      .then(Approving.accept({ proposal: suggestion, by: user }).responds({}))
      .then(respond({ suggestion })),
);

const AcceptRetire = endpoint(
  "/moderation/suggestions/accept",
  ({ session, suggestion, subject, other, value, user }) =>
    receive({ session, suggestion, kind: "retire", subject, other, value })
      .where(PendingSuggestion({ suggestion, kind: "retire", subject, other, value }), no(HasMembers({ tag: subject })))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Tagging.retire({ tag: subject }).responds({}))
      .afterFlowSettles()
      .then(Approving.accept({ proposal: suggestion, by: user }).responds({}))
      .then(respond({ suggestion })),
);

/**
 * Every case the declarations above leave out. Its conditions are read when the request arrives, like theirs,
 * so a change one of them is making cannot make this one answer too. Each case answers after the moderator check.
 */
const AcceptRefused = endpoint(
  "/moderation/suggestions/accept",
  ({ session, suggestion, kind, subject, other, value, user, reason }) => {
    const pending = PendingSuggestion({ suggestion, kind, subject, other, value });
    const refuse = (condition: ReturnType<typeof where>, error: string, label: string) =>
      condition
        .then(Sessioning.use({ session }).responds({ subject: user }))
        .then(Granting.confirm({ user, role: moderator }).responds({}))
        .then(respond({ error }))
        .named(label);
    return receive({ session, suggestion, kind, subject, other, value }).then(
      refuse(where(no(Approving._get({ proposal: suggestion }))), "PROPOSAL_NOT_FOUND", "unknown"),
      refuse(where(Approving._get({ proposal: suggestion }).is.not({ status: "PENDING" })), "PROPOSAL_DECIDED", "decided"),
      refuse(where(Approving._get({ proposal: suggestion }).is({ status: "PENDING" }), no(pending)), "PROPOSAL_NOT_FOUND", "changed"),
      refuse(where(is.among(kind, ["merge"]), pending, no(KnownTags({ tag: subject, other }))), "SUGGESTION_OUTDATED", "merge-tag-gone"),
      refuse(where(is.among(kind, ["move", "place"]), pending, no(MainTags({ tag: subject, other }))), "SUGGESTION_OUTDATED", "move-tag-gone"),
      refuse(
        where(
          is.among(kind, ["move"]), pending, MainTags({ tag: subject, other }),
          Approving._get({ proposal: suggestion }).is({ reason }), no(StillFits({ kind, subject, other, value, reason })),
        ),
        "SUGGESTION_OUTDATED", "move-parents-changed",
      ),
      refuse(where(is.among(kind, ["name"]), pending, no(MainTag({ tag: subject }))), "SUGGESTION_OUTDATED", "name-tag-gone"),
      refuse(where(is.among(kind, ["name"]), pending, Tagging._taken({ name: value })), "TAG_NAME_TAKEN", "name-taken"),
      refuse(where(is.among(kind, ["retire"]), pending, HasMembers({ tag: subject })), "TAG_HAS_MEMBERS", "retire-has-members"),
    );
  },
);

const Dismiss = endpoint(
  "/moderation/suggestions/dismiss",
  ({ session, suggestion, user }) =>
    receive({ session, suggestion })
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Approving.dismiss({ proposal: suggestion, by: user }).responds({}))
      .then(respond({ suggestion })),
  { input: { required: ["session", "suggestion"] }, validators: { input: suggestionInput, output: suggestionOutput } },
);

// ---- Tag review ----

/**
 * Starting a review answers at once. The server then begins the run as a flow of its own (see
 * src/moderation/review-runner.ts): an answered request still waits for its own flow to finish, up to its
 * deadline, and a review can take minutes.
 */
const StartReview = endpoint(
  "/moderation/review",
  ({ session, user, run }) =>
    receive({ session })
      .where(no(Reviewing._running({})))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(Reviewing.start({}).responds({ run }))
      .then(respond({ run })),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput, output: reviewOutput } },
);

/**
 * A review is already running. This is answered from a read, not by Reviewing.start, because a concept runs one
 * action at a time: start would wait behind the running review until the request's deadline.
 */
const StartReviewRefused = endpoint(
  "/moderation/review",
  ({ session, user }) =>
    receive({ session })
      .where(Reviewing._running({}))
      .then(Sessioning.use({ session }).responds({ subject: user }))
      .then(Granting.confirm({ user, role: moderator }).responds({}))
      .then(respond({ error: "REVIEW_RUNNING" })),
);

/** A review that begins reads the next part of the tag list, after where the last review stopped. */
const StartedReviewReadsTheTags = reaction(({ run, tags, placements, links, after, entries, references }) =>
  when(Reviewing.begin({ run }).responds({}))
    .where(
      Tagging._catalog({}).is({ tags }),
      Grouping._placements({}).is({ placements }),
      Synonymizing._links({}).is({ links }),
      Reviewing._resume({}).is({ after }),
      compute(computations.reviewVocabulary, { tags, placements, links, after }, { entries, references }),
    )
    .then(Reviewing.review({ run, entries, references })),
);

/**
 * Each finding that still fits the tag list, and was never suggested before (pending, accepted, or dismissed),
 * becomes a pending suggestion. A dismissed suggestion is not suggested again.
 */
const FindingsBecomeSuggestions = reaction(({ run, kind, subject, other, value, reason, tags, placements, links }) =>
  when(Reviewing.review({ run }).responds({}))
    .where(
      Reviewing._findings({ run }).is({ kind, subject, other, value, reason }),
      Tagging._catalog({}).is({ tags }),
      Grouping._placements({}).is({ placements }),
      Synonymizing._links({}).is({ links }),
      compute(computations.proposalCheck, { kind, subject, other, value, reason, tags, placements, links }, { valid: true }),
      no(Approving._alike({ kind, subject, other, value })),
    )
    .then(Approving.propose({ kind, subject, other, value, reason })),
);

export const composition = {
  Moderators: { Status },
  Tags: {
    MainTag, MainTags, KnownTags, OtherName, HasMembers,
    ListTags, Rename, AddName, AddNameRefused, RemoveName, RemoveNameRefused, RemoveAlias,
    AddParent, AddParentRefused, RemoveParent, Move, MoveRefused, Merge, MergeRefused, Retire, RetireRefused,
  },
  Cascades: {
    MergedTagMovesItsBios, MergedTagMovesItsMembers,
    RetiredTagTakesItsOtherNames, RetiredTagLosesItsLink, RetiredTagLeavesItsPlacements,
  },
  Requests: { PendingRequests, ListRequests, HandleRequest },
  Suggestions: {
    PendingSuggestions, LatestReview, ListSuggestions, PendingSuggestion, StillFits,
    AcceptMerge, AcceptName, AcceptMove, AcceptPlace, AcceptRename, AcceptRetire, AcceptRefused, Dismiss,
  },
  Review: { StartReview, StartReviewRefused, StartedReviewReadsTheTags, FindingsBecomeSuggestions },
};
