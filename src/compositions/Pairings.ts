import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, no, view, where, whether } from "@mit-sdg/sync-engine/language";
import { computations, concepts } from "../concepts.ts";
import { fromCookie, hasOnly, record, text, validator } from "./validators.ts";

const { Grouping, Sessioning, Tagging } = concepts;

function twoNames(value: unknown): value is [string, string] {
  return Array.isArray(value) && value.length === 2 && value.every((name) => text(name, 64));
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
    value.candidates.every((candidate) => record(candidate) && hasOnly(candidate, ["name", "characters"]) &&
      typeof candidate.name === "string" && twoNames(candidate.characters)),
  "response must contain the suggested pairings",
);

const addOutput = validator(
  (value) => hasOnly(value, ["tag"]) && record(value.tag) &&
    hasOnly(value.tag, ["tag", "name", "main", "mainName"]) &&
    typeof value.tag.tag === "string" && typeof value.tag.name === "string" &&
    value.tag.tag === value.tag.main && value.tag.name === value.tag.mainName,
  "response must contain the shared pairing tag",
);

/** Both parents are existing character tags under their recorded fandoms. */
const PairingParents = view(
  "the pairing and parents for (characters)",
  ({ characters }, { name, first, second, aliases }, { firstName, secondName, firstFandom, secondFandom, firstSeries, secondSeries }) =>
    where(
      compute(computations.pairingDetails, { characters }, {
        found: true, name, aliases, firstName, secondName, firstFandom, secondFandom,
      }),
      Tagging._withName({ name: firstFandom }).is({ tag: firstSeries }),
      Tagging._withName({ name: secondFandom }).is({ tag: secondSeries }),
      Tagging._withName({ name: firstName }).is({ tag: first }),
      Tagging._withName({ name: secondName }).is({ tag: second }),
      Grouping._above({ item: first }).is({ broader: firstSeries, direct: true }),
      Grouping._above({ item: second }).is({ broader: secondSeries, direct: true }),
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
  ({ session, text, candidates }) =>
    receive({ session, text })
      .then(Sessioning.use({ session }).responds({}))
      .afterFlowSettles()
      .where(compute(computations.pairingChoices, { text }, candidates))
      .then(respond({ candidates })),
  { input: { required: ["session", "text"] }, validators: { input: suggestInput, output: suggestOutput } },
);

const Add = endpoint(
  "/pairings/add",
  ({ session, characters, name, aliases, first, second, existing, source, proposed, parents, tag, savedName }) =>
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
          PairingParents({ characters }).is({ name, first, second }),
          StoredPairing({ name, first, second }).is({ tag: existing }),
        )
          .then(respond({ tag: { tag: existing, name, main: existing, mainName: name } }))
          .named("reuse-pairing"),
        where(
          PairingParents({ characters }).is({ name, aliases, first, second }),
          no(StoredPairing({ name, first, second })),
          compute(computations.pairingTagSource, { first, second, existing: null }, { source }),
        )
          .then(Tagging.defineSourced({ source, name, aliases, qualifier: "Pairing" }).responds({ tag, name: savedName }))
          .then(respond({ tag: { tag, name: savedName, main: tag, mainName: savedName } }))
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

export const composition = { Tags: { PairingParents, StoredPairing, Suggest, Add, UnknownPairing } };
