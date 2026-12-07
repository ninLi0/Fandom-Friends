import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, is, no, view, where, whether } from "@mit-sdg/sync-engine/language";
import { computations, concepts } from "../concepts.ts";
import { fromCookie, hasOnly, record, text, validator } from "./validators.ts";

const { Grouping, Sessioning, Tagging } = concepts;

function twoNames(value: unknown): value is [string, string] {
  return Array.isArray(value) && value.length === 2 && value.every((name) => text(name, 200));
}

const suggestInput = validator(
  (value) => hasOnly(value, ["session", "text"]) && fromCookie(value) && text(value.text, 200),
  "enter two character names",
);

const addInput = validator(
  (value) => hasOnly(value, ["session", "characters"]) && fromCookie(value) && twoNames(value.characters),
  "select two different characters",
);

const suggestOutput = validator(
  (value) => hasOnly(value, ["candidates"]) && Array.isArray(value.candidates) &&
    value.candidates.every((candidate) => record(candidate) && hasOnly(candidate, ["name", "characters"], ["zhName"]) &&
      (candidate.zhName === undefined || typeof candidate.zhName === "string") &&
      typeof candidate.name === "string" && twoNames(candidate.characters)),
  "response must contain the suggested pairings",
);

const addOutput = validator(
  (value) => hasOnly(value, ["tag"]) && record(value.tag) &&
    hasOnly(value.tag, ["tag", "name", "main", "mainName", "zhName"]) &&
    (value.tag.zhName === null || typeof value.tag.zhName === "string") &&
    typeof value.tag.tag === "string" && typeof value.tag.name === "string" &&
    value.tag.tag === value.tag.main && value.tag.name === value.tag.mainName,
  "response must contain the shared pairing tag",
);

/** Curated characters must still belong to their expected fandom. */
const MatchesCharacterFandom = view(
  "the character (tag) satisfies its expected fandom (expected)",
  ({ tag, expected }, _outputs, { fandom }) => [
    where(is.among(expected, [null])),
    where(
      Grouping._above({ item: tag }).is({ broader: fandom, direct: true }),
      Tagging._get({ tag: fandom }).is({ name: expected }),
    ),
  ],
).holds();

/** Both parents are existing character tags, with the recorded placement for curated characters. */
const PairingParents = view(
  "the pairing and parents for (characters)",
  ({ characters }, { name, zhName, first, second, aliases }, { names, curatedNames, matches, firstFandom, secondFandom }) =>
    where(
      compute(computations.pairingLookupNames, { characters }, { names, curatedNames }),
      Tagging._characters({ names, curatedNames }).is({ matches }),
      compute(computations.pairingDetails, { characters, matches }, {
        found: true, name, zhName, aliases, first, second, firstFandom, secondFandom,
      }),
      MatchesCharacterFandom({ tag: first, expected: firstFandom }),
      MatchesCharacterFandom({ tag: second, expected: secondFandom }),
    ),
).optional();

/** Old generated pairings used ordinary tag identities and can already be saved on bios. */
const StoredPairing = view(
  "the tag called (name) directly under (first) and (second)",
  ({ name, first, second }, { tag }) =>
    where(
      Tagging._withName({ name }).is({ tag }),
      Grouping._above({ item: tag }).is({ broader: first, direct: true }),
      Grouping._above({ item: tag }).is({ broader: second, direct: true }),
    ),
).optional();

const Suggest = endpoint(
  "/pairings/suggest",
  ({ session, text, candidates, names, curatedNames, matches }) =>
    receive({ session, text })
      .then(Sessioning.use({ session }).responds({}))
      .afterFlowSettles()
      .where(
        compute(computations.pairingLookupNames, { text }, { names, curatedNames }),
        Tagging._characters({ names, curatedNames }).is({ matches }),
        compute(computations.pairingChoices, { text, matches }, candidates),
      )
      .then(respond({ candidates })),
  { input: { required: ["session", "text"] }, validators: { input: suggestInput, output: suggestOutput } },
);

const Add = endpoint(
  "/pairings/add",
  ({ session, characters, name, zhName, aliases, first, second, existing, source, proposed, parents, tag, savedName }) =>
    receive({ session, characters })
      .where(PairingParents({ characters }))
      .then(Sessioning.use({ session }).responds({}))
      .afterFlowSettles()
      .where(
        PairingParents({ characters }).is({ name, first, second }),
        whether(StoredPairing({ name, first, second }).is({ tag: existing })),
        compute(computations.pairingTagSource, { first, second, existing }, { tag: proposed, parents }),
      )
      .then(Grouping.ensureParents({ item: proposed, parents }).responds({}))
      .then(
        where(
          PairingParents({ characters }).is({ name, zhName, first, second }),
          StoredPairing({ name, first, second }).is({ tag: existing }),
        )
          .then(Tagging.setChineseLabel({ tag: existing, zhName }).responds({ tag, name: savedName, zhName }))
          .then(respond({ tag: { tag, name: savedName, zhName, main: tag, mainName: savedName } }))
          .named("reuse-pairing"),
        where(
          PairingParents({ characters }).is({ name, zhName, aliases, first, second }),
          no(StoredPairing({ name, first, second })),
          compute(computations.pairingTagSource, { first, second, existing: null }, { source }),
        )
          .then(Tagging.defineSourced({ source, name, zhName, aliases, qualifier: "Pairing" }).responds({ tag, name: savedName, zhName }))
          .then(respond({ tag: { tag, name: savedName, zhName, main: tag, mainName: savedName } }))
          .named("create-pairing"),
      ),
  { input: { required: ["session", "characters"] }, validators: { input: addInput, output: addOutput } },
);

const UnknownPairing = endpoint(
  "/pairings/add",
  ({ session, characters }) =>
    receive({ session, characters })
      .where(no(PairingParents({ characters })))
      .then(Sessioning.use({ session }).responds({}))
      .then(respond({ error: "PAIRING_NOT_FOUND" })),
);

export const composition = { Tags: { MatchesCharacterFandom, PairingParents, StoredPairing, Suggest, Add, UnknownPairing } };
