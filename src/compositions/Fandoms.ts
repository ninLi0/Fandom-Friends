import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { concepts } from "../concepts.ts";
import { fromCookie, hasOnly, record, text, validator } from "./validators.ts";

const { FandomCataloging, Sessioning, Tagging } = concepts;

const titleInput = (field: "text" | "name") => validator(
  (value) => hasOnly(value, ["session", field]) && fromCookie(value) &&
    text(value[field], 200) && value[field].trim().length > 0,
  "enter a fandom name of up to 200 characters",
);

function wikidataId(id: unknown): id is string {
  return text(id, 24) && /^Q[1-9][0-9]*$/u.test(id);
}

const addInput = validator(
  (value) => hasOnly(value, ["session", "id"]) && fromCookie(value) && wikidataId(value.id),
  "select a fandom from the catalog",
);

const searchOutput = validator(
  (value) => hasOnly(value, ["candidates"]) && Array.isArray(value.candidates) &&
    value.candidates.every((candidate) => record(candidate) &&
      hasOnly(candidate, ["id", "name", "description"]) && wikidataId(candidate.id) &&
      typeof candidate.name === "string" && typeof candidate.description === "string"),
  "response must contain a list of fandom choices",
);

const addOutput = validator(
  (value) => hasOnly(value, ["tag"]) && record(value.tag) &&
    hasOnly(value.tag, ["tag", "name", "main", "mainName"]) &&
    typeof value.tag.tag === "string" && typeof value.tag.name === "string" &&
    value.tag.tag === value.tag.main && value.tag.name === value.tag.mainName,
  "response must contain the shared fandom tag",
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

const Add = endpoint(
  "/fandoms/add",
  ({ session, id, source, name, aliases, qualifier, tag, savedName }) =>
    receive({ session, id })
      .then(Sessioning.use({ session }).responds({}))
      .then(FandomCataloging.lookUp({ id }).responds({ source, name, aliases, qualifier }))
      .then(Tagging.defineSourced({ source, name, aliases, qualifier }).responds({ tag, name: savedName }))
      .then(respond({ tag: { tag, name: savedName, main: tag, mainName: savedName } })),
  { input: { required: ["session", "id"] }, validators: { input: addInput, output: addOutput } },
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

export const composition = { Catalog: { Search, Add, Request } };
