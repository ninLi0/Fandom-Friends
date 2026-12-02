import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { each, former, no, view, where } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";
import { Card } from "./Bios.ts";
import { CountsAsHaving, ExactTag } from "./Discovery.ts";
import { FandomTag } from "./Fandoms.ts";
import { choiceInput, choiceOutput, matchScreenOutput, sessionOnlyInput } from "./validators.ts";

const { Matching, Publishing, Sessioning } = concepts;

const EligibleTarget = view(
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

const Matches = former(
  "the mutual matches with available cards for (viewer)",
  ({ viewer }, { other, bio, handle }) =>
    each(Matching._matches({ user: viewer }).is({ other }))
      .where(
        Publishing._published({ publisher: other }).is({ item: bio, listed: true }),
        Publishing._handle({ user: other }).is({ handle }),
      )
      .form({ handle, card: Card({ bio }) }),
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
  ({ session, viewer, handle, bio, interested, other }) =>
    receive({ session, handle, bio, interested })
      .then(Sessioning.use({ session }).responds({ subject: viewer }))
      .afterFlowSettles()
      .then(
        where(EligibleTarget({ viewer, handle, bio }).is({ other }))
          .then(Matching.choose({ user: viewer, other, interested }).responds({}))
          .then(respond({ saved: true }))
          .named("available"),
        where(no(EligibleTarget({ viewer, handle, bio })))
          .then(respond({ error: "MATCH_CARD_UNAVAILABLE" }))
          .named("unavailable"),
      ),
  { input: { required: ["session", "handle", "bio", "interested"] }, validators: { input: choiceInput, output: choiceOutput } },
);

export const composition = { Screen, Choose, Candidates, Matches, EligibleTarget, ExactOverlap, SeriesOverlap };
