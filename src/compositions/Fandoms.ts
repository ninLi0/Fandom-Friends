import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { is, no, view, where } from "@mit-sdg/sync-engine/language";
import { isCommonsPicture, isPictureChoice, isPictureSource } from "../catalog/picture.ts";
import { concepts } from "../concepts.ts";
import { interestsGroup } from "../seed/offered.ts";
import { fromCookie, hasOnly, record, text, validator } from "./validators.ts";

const { FandomCataloging, Grouping, Sessioning, Synonymizing, Tagging } = concepts;

const titleInput = (field: "text" | "name") => validator(
  (value) => hasOnly(value, ["session", field]) && fromCookie(value) &&
    text(value[field], 200) && value[field].trim().length > 0,
  field === "text" ? "enter a fandom or character name of up to 200 characters" : "enter a fandom name of up to 200 characters",
);

function wikidataId(id: unknown): id is string {
  return text(id, 24) && /^Q[1-9][0-9]*$/u.test(id);
}

const addInput = validator(
  (value) => hasOnly(value, ["session", "id"]) && fromCookie(value) && wikidataId(value.id),
  "select a fandom from the catalog",
);

const characterInput = validator(
  (value) => hasOnly(value, ["session", "id", "fandomTag"]) && fromCookie(value) &&
    wikidataId(value.id) && (value.fandomTag === null || text(value.fandomTag, 128)),
  "select a catalog character and, optionally, a fandom tag",
);

const searchOutput = validator(
  (value) => hasOnly(value, ["candidates"]) && Array.isArray(value.candidates) &&
    value.candidates.every((candidate) => record(candidate) &&
      hasOnly(candidate, ["id", "name", "description", "kind", "picture", "fandomName"], ["zhName", "zhDescription"]) && wikidataId(candidate.id) &&
      typeof candidate.name === "string" && (candidate.zhName === undefined || text(candidate.zhName, 200)) && typeof candidate.description === "string" &&
      (candidate.zhDescription === undefined || text(candidate.zhDescription, 200)) &&
      (candidate.kind === "fandom" || candidate.kind === "character") &&
      (candidate.picture === null || isCommonsPicture(candidate.picture)) &&
      (candidate.fandomName === null || text(candidate.fandomName, 200))),
  "response must contain a list of fandom or character choices",
);

const pictureSearchInput = validator(
  (value) => hasOnly(value, ["session", "text", "source"]) && fromCookie(value) &&
    text(value.text, 200) && value.text.trim().length > 0 && isPictureSource(value.source),
  "enter an image search of up to 200 characters and a source of anilist or commons",
);

const pictureSearchOutput = validator(
  (value) => hasOnly(value, ["pictures"]) && Array.isArray(value.pictures) &&
    value.pictures.length <= 12 && value.pictures.every(isPictureChoice),
  "response must contain available AniList or Wikimedia Commons pictures and their credits",
);

function sharedTag(value: unknown): boolean {
  return record(value) && hasOnly(value, ["tag", "name", "zhName", "main", "mainName"]) &&
    typeof value.tag === "string" && typeof value.name === "string" &&
    (value.zhName === null || text(value.zhName, 200)) && value.tag === value.main && value.name === value.mainName;
}

const addOutput = validator(
  (value) => hasOnly(value, ["tag", "picture"]) && sharedTag(value.tag) &&
    (value.picture === null || isCommonsPicture(value.picture)),
  "response must contain the shared fandom tag and its picture if available",
);

const characterOutput = validator(
  (value) => hasOnly(value, ["tag", "fandomTag"]) && sharedTag(value.tag) &&
    (value.fandomTag === null || text(value.fandomTag, 128)),
  "response must contain the shared character tag and its fandom if present",
);

const requestOutput = validator(
  (value) => hasOnly(value, ["requested"]) && value.requested === true,
  "response must confirm the fandom request",
);

const Search = endpoint(
  "/fandoms/search",
  ({ session, text, candidates }) =>
    receive({ session, text })
      .then(Sessioning.use({ session }).responds({}))
      .then(FandomCataloging.search({ text }).responds({ candidates }))
      .then(respond({ candidates })),
  { input: { required: ["session", "text"] }, validators: { input: titleInput("text"), output: searchOutput } },
);

const SearchPictures = endpoint(
  "/fandoms/pictures/search",
  ({ session, text, source, pictures }) =>
    receive({ session, text, source })
      .then(Sessioning.use({ session }).responds({}))
      .then(FandomCataloging.searchPictures({ text, source }).responds({ pictures }))
      .then(respond({ pictures })),
  {
    input: { required: ["session", "text"], defaults: { source: "commons" } },
    validators: { input: pictureSearchInput, output: pictureSearchOutput },
  },
);

const Add = endpoint(
  "/fandoms/add",
  ({ session, id, source, name, zhName, aliases, qualifier, picture, tag, savedName, savedZhName, savedPicture }) =>
    receive({ session, id })
      .then(Sessioning.use({ session }).responds({}))
      .then(FandomCataloging.lookUp({ id }).responds({ source, name, zhName, aliases, qualifier, picture }))
      .then(Tagging.defineSourced({ source, name, zhName, aliases, qualifier, picture }).responds({ tag, name: savedName, zhName: savedZhName, picture: savedPicture }))
      .then(respond({ tag: { tag, name: savedName, zhName: savedZhName, main: tag, mainName: savedName }, picture: savedPicture })),
  { input: { required: ["session", "id"] }, validators: { input: addInput, output: addOutput } },
);

export const FandomTag = view(
  "(tag) is blank or a fandom tag",
  ({ tag }) => [
    where(is.among(tag, [null])),
    where(
      Tagging._get({ tag }),
      Synonymizing._canonical({ item: tag }).is({ canonical: tag }),
      no(Grouping._above({ item: tag })),
      no(Tagging._catalogCharacter({ tag })),
      no(Tagging._withName({ name: interestsGroup }).is({ tag })),
    ),
  ],
).holds();

const AddCharacter = endpoint(
  "/characters/add",
  ({ session, id, fandomTag, source, name, zhName, aliases, qualifier, tag, parents, chosenParent, savedName, savedZhName }) =>
    receive({ session, id, fandomTag })
      .then(Sessioning.use({ session }).responds({}))
      .then(
        where(FandomTag({ tag: fandomTag }))
          .then(FandomCataloging.lookUpCharacter({ id }).responds({ source, name, zhName, aliases, qualifier }))
          .then(Tagging.defineCharacter({ source, name, zhName, aliases, qualifier, parent: fandomTag }).responds({ tag, parents, parent: chosenParent }))
          .then(Grouping.ensureParents({ item: tag, parents }).responds({}))
          .then(Tagging.publishCharacter({ tag }).responds({ name: savedName, zhName: savedZhName }))
          .then(respond({ tag: { tag, name: savedName, zhName: savedZhName, main: tag, mainName: savedName }, fandomTag: chosenParent }))
          .named("catalog-character"),
        where(no(FandomTag({ tag: fandomTag })))
          .then(respond({ error: "CHARACTER_FANDOM_NOT_FOUND" }))
          .named("invalid-fandom"),
      ),
  { input: { required: ["session", "id"], defaults: { fandomTag: null } }, validators: { input: characterInput, output: characterOutput } },
);

const Request = endpoint(
  "/fandoms/request",
  ({ session, name, requested }) =>
    receive({ session, name })
      .then(Sessioning.use({ session }).responds({}))
      .then(FandomCataloging.request({ name }).responds({ requested }))
      .then(respond({ requested })),
  { input: { required: ["session", "name"] }, validators: { input: titleInput("name"), output: requestOutput } },
);

export const composition = { Catalog: { Search, Add, Request, SearchPictures }, Characters: { FandomTag, AddCharacter } };
