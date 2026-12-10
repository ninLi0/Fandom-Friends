import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { each, former, no, view, where } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";
import { Card } from "./Bios.ts";
import { ContactDetails } from "./Contacts.ts";
import { CountsAsHaving, ExactTag } from "./Discovery.ts";
import { FandomTag } from "./Fandoms.ts";
import { choiceInput, choiceOutput, recordedChoiceOutput, undoChoiceInput, matchScreenOutput, matchSeenInput, matchUpdatesOutput, sessionOnlyInput, undoPassInput } from "./validators.ts";

const { Matching, Publishing, Sessioning } = concepts;

const CanChoose = view(
  "(viewer) has a displayed bio open to new friends",
  ({ viewer }) => where(Publishing._published({ publisher: viewer }).is({ listed: true })),
).holds();

export const EligibleTarget = view(
  "the available match card at (handle) for (viewer) with (bio)",
  ({ viewer, handle, bio }, { other }) =>
    where(
      Publishing._byHandle({ handle }).is({ user: other }),
      Publishing._published({ publisher: other }).is({ item: bio, listed: true }),
      no(Publishing._publisherOf({ item: bio }).is({ publisher: viewer })),
    ),
).optional();

const ExactOverlap = view(
  "a canonical tag shared by (viewer)'s published bio and (bio)",
  ({ viewer, bio }, { main }, { source }) =>
    where(
      Publishing._published({ publisher: viewer }).is({ item: source }),
      ExactTag({ bio: source }).is({ main }),
      ExactTag({ bio }).is({ main }),
    ),
);

const SeriesOverlap = view(
  "an inferred series shared by (viewer)'s published bio and (bio)",
  ({ viewer, bio }, { main }, { source }) =>
    where(
      Publishing._published({ publisher: viewer }).is({ item: source }),
      CountsAsHaving({ bio: source }).is({ main }),
      FandomTag({ tag: main }),
      CountsAsHaving({ bio }).is({ main }),
      no(ExactOverlap({ viewer, bio }).is({ main })),
    ),
);

const Candidates = former(
  "the unreviewed cards for (viewer)",
  ({ viewer }, { other, bio, handle, exact, series }) =>
    each(Publishing._listed({}).is({ publisher: other, item: bio }))
      .where(
        no(Publishing._publisherOf({ item: bio }).is({ publisher: viewer })),
        no(Matching._reviewed({ user: viewer, other })),
        Publishing._handle({ user: other }).is({ handle }),
      )
      .form({
        handle,
        bio,
        card: Card({ bio }),
        exactTags: each(ExactOverlap({ viewer, bio }).is({ main: exact })).distinct(exact),
        inferredSeries: each(SeriesOverlap({ viewer, bio }).is({ main: series })).distinct(series),
      }),
);

const AvailableMatch = view(
  "a mutual match with a published bio for (viewer)",
  ({ viewer }, { other, bio, handle, seen, notice }) =>
    where(
      Matching._matches({ user: viewer }).is({ other, seen, notice }),
      Publishing._published({ publisher: other }).is({ item: bio }),
      Publishing._handle({ user: other }).is({ handle }),
    ),
);

const Matches = former(
  "the mutual matches with available cards for (viewer)",
  ({ viewer }, { other, bio, handle, seen, notice }) =>
    each(AvailableMatch({ viewer }).is({ other, bio, handle, seen, notice }))
      .form({ match: other, handle, seen, notice, card: Card({ bio }), contacts: ContactDetails({ owner: other }) }),
);

const Updates = former(
  "the available match notices for (viewer)",
  ({ viewer }, { other, handle, seen, notice }) =>
    each(AvailableMatch({ viewer }).is({ other, handle, seen, notice }))
      .form({ match: other, handle, seen, notice }),
);

const IncomingRequests = former(
  "the pending connection requests received by (viewer)",
  ({ viewer }, { request, other, handle }) =>
    each(Matching._incoming({ user: viewer }).is({ request, other }))
      .where(Publishing._published({ publisher: other }), Publishing._handle({ user: other }).is({ handle }))
      .form({ request, handle }),
);

const CheckUpdates = endpoint(
  "/match/updates",
  ({ session, viewer }) => receive({ session })
    .then(Sessioning.use({ session }).responds({ subject: viewer }))
    .then(respond({ matches: Updates({ viewer }), requests: IncomingRequests({ viewer }) })),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput, output: matchUpdatesOutput } },
);

const MarkSeen = endpoint(
  "/match/seen",
  ({ session, viewer, match, notice }) => receive({ session, match, notice })
    .then(Sessioning.use({ session }).responds({ subject: viewer }))
    .then(Matching.markSeen({ user: viewer, other: match, notice }).responds({}))
    .then(respond({ saved: true })),
  { input: { required: ["session", "match", "notice"] }, validators: { input: matchSeenInput, output: choiceOutput } },
);

const Screen = endpoint(
  "/match/screen",
  ({ session, viewer }) =>
    receive({ session })
      .then(Sessioning.use({ session }).responds({ subject: viewer }))
      .afterFlowSettles()
      .then(respond({ candidates: Candidates({ viewer }), matches: Matches({ viewer }) })),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput, output: matchScreenOutput } },
);

const Choose = endpoint(
  "/match/choose",
  ({ session, viewer, handle, bio, interested, other, choice }) =>
    receive({ session, handle, bio, interested })
      .then(Sessioning.use({ session }).responds({ subject: viewer }))
      .afterFlowSettles()
      .then(
        where(CanChoose({ viewer }), EligibleTarget({ viewer, handle, bio }).is({ other }))
          .then(Matching.choose({ user: viewer, other, interested }).responds({ choice }))
          .then(respond({ saved: true, choice }))
          .named("available"),
        where(CanChoose({ viewer }), no(EligibleTarget({ viewer, handle, bio })))
          .then(respond({ error: "MATCH_CARD_UNAVAILABLE" }))
          .named("unavailable"),
        where(no(CanChoose({ viewer })))
          .then(respond({ error: "MATCHING_CLOSED" }))
          .named("viewer-not-open"),
      ),
  { input: { required: ["session", "handle", "bio", "interested"] }, validators: { input: choiceInput, output: recordedChoiceOutput } },
);

const UndoPass = endpoint(
  "/match/undo",
  ({ session, viewer, handle, bio, other }) =>
    receive({ session, handle, bio })
      .then(Sessioning.use({ session }).responds({ subject: viewer }))
      .afterFlowSettles()
      .then(
        where(EligibleTarget({ viewer, handle, bio }).is({ other }))
          .then(Matching.undoPass({ user: viewer, other }).responds({}))
          .then(respond({ saved: true }))
          .named("available"),
        where(no(EligibleTarget({ viewer, handle, bio })))
          .then(respond({ error: "MATCH_CARD_UNAVAILABLE" }))
          .named("unavailable"),
      ),
  { input: { required: ["session", "handle", "bio"] }, validators: { input: undoPassInput, output: choiceOutput } },
);

const UndoChoice = endpoint(
  "/match/undo-choice",
  ({ session, viewer, choice }) => receive({ session, choice })
    .then(Sessioning.use({ session }).responds({ subject: viewer }))
    .then(Matching.undoChoice({ user: viewer, choice }).responds({}))
    .then(respond({ saved: true })),
  { input: { required: ["session", "choice"] }, validators: { input: undoChoiceInput, output: choiceOutput } },
);

export const composition = { UndoChoice, Screen, Choose, UndoPass, CheckUpdates, MarkSeen, Candidates, Matches, Updates, IncomingRequests, AvailableMatch, CanChoose, EligibleTarget, ExactOverlap, SeriesOverlap };
