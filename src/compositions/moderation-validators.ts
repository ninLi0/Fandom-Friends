/**
 * Runtime validators for the moderation endpoints. They follow the helpers in ./validators.ts; this module holds
 * no declarations, so assembly never walks it.
 */
import type { EndpointValidator } from "@mit-sdg/sync-engine/boundary";
import { changeKinds } from "../moderation/vocabulary.ts";
import { fromCookie, hasOnly, record, text, validator } from "./validators.ts";

/** An identity the application handed out earlier: a tag, a suggestion, or a review. */
function identity(value: unknown): value is string {
  return text(value, 128);
}

/** Text a concept will judge. The bound only keeps a request small; the concept gives the real reason. */
function words(value: unknown, max = 200): value is string {
  return typeof value === "string" && value.length <= max;
}

function nullable(value: unknown, accepts: (value: unknown) => boolean): boolean {
  return value === null || accepts(value);
}

function rows(value: unknown, accepts: (row: Record<string, unknown>) => boolean): boolean {
  return Array.isArray(value) && value.every((row) => record(row) && accepts(row));
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** A request with a session from the cookie and these fields, each accepted by its rule. */
function withSession(fields: Record<string, (value: unknown) => boolean>, detail: string): EndpointValidator {
  return validator(
    (value) => hasOnly(value, ["session", ...Object.keys(fields)]) && fromCookie(value) &&
      Object.entries(fields).every(([field, accepts]) => accepts(value[field])),
    detail,
  );
}

export const listTagsInput = withSession(
  { text: (value) => words(value), offset: (value) => count(value) && value <= 1_000_000 },
  "text must be at most 200 characters and offset a whole number",
);
export const tagInput = withSession({ tag: identity }, "tag must be a tag identity");
export const tagNameInput = withSession({ tag: identity, name: (value) => words(value) }, "send a tag and a name of at most 200 characters");
export const tagParentInput = withSession({ tag: identity, parent: identity }, "send a tag and a parent tag");
export const mergeInput = withSession({ tag: identity, into: identity }, "send the tag to merge and the tag to merge it into");
export const requestInput = withSession({ request: (value) => text(value, 300) }, "send a fandom request");
export const suggestionInput = withSession({ suggestion: identity }, "send a suggestion");
export const acceptInput = withSession(
  {
    suggestion: identity,
    kind: (value) => (changeKinds as readonly unknown[]).includes(value),
    subject: identity,
    other: (value) => nullable(value, identity),
    value: (value) => nullable(value, (text) => words(text)),
  },
  "send the suggestion with the change it shows",
);

const kinds = ["fandom", "character", "pairing", "interest"];

function listedTag(row: Record<string, unknown>): boolean {
  return hasOnly(row, ["tag", "name", "kind", "otherNames", "parents", "members", "source", "qualifier", "bios"], ["zhName"]) &&
    identity(row.tag) && typeof row.name === "string" && (row.zhName === undefined || words(row.zhName)) && kinds.includes(row.kind as string) &&
    rows(row.otherNames, (name) => hasOnly(name, ["tag", "name"]) && nullable(name.tag, identity) && typeof name.name === "string") &&
    rows(row.parents, (parent) => hasOnly(parent, ["tag", "name"], ["zhName"]) && identity(parent.tag) && typeof parent.name === "string" && (parent.zhName === undefined || words(parent.zhName))) &&
    count(row.members) && count(row.bios) &&
    nullable(row.source, (value) => typeof value === "string") && nullable(row.qualifier, (value) => typeof value === "string");
}

export const statusOutput = validator(
  (value) => hasOnly(value, ["moderator"]) && typeof value.moderator === "boolean",
  "response must say whether the person is a moderator",
);
export const tagListOutput = validator(
  (value) => hasOnly(value, ["tags", "total", "offset", "more"]) && rows(value.tags, listedTag) &&
    count(value.total) && count(value.offset) && typeof value.more === "boolean",
  "response must contain a page of tags",
);
export const tagOutput = validator((value) => hasOnly(value, ["tag"]) && identity(value.tag), "response must name the tag");
export const addedNameOutput = validator(
  (value) => hasOnly(value, ["tag", "added"]) && identity(value.tag) && identity(value.added),
  "response must name the tag and its new other name",
);
export const mergeOutput = validator(
  (value) => hasOnly(value, ["tag", "into"]) && identity(value.tag) && identity(value.into),
  "response must name both tags",
);
export const requestsOutput = validator(
  (value) => hasOnly(value, ["requests"]) &&
    rows(value.requests, (row) => hasOnly(row, ["request", "name", "requestedAt"]) && text(row.request, 300) &&
      typeof row.name === "string" && row.requestedAt instanceof Date),
  "response must list the pending fandom requests",
);
export const requestOutput = validator((value) => hasOnly(value, ["request"]) && text(value.request, 300), "response must name the request");
export const suggestionsOutput = validator(
  (value) => hasOnly(value, ["suggestions", "review"]) &&
    rows(value.suggestions, (row) =>
      hasOnly(row, ["suggestion", "kind", "subject", "subjectName", "other", "otherName", "value", "reason", "proposedAt"]) &&
      identity(row.suggestion) && typeof row.kind === "string" && identity(row.subject) &&
      nullable(row.subjectName, (name) => typeof name === "string") && nullable(row.other, identity) &&
      nullable(row.otherName, (name) => typeof name === "string") && nullable(row.value, (name) => typeof name === "string") &&
      typeof row.reason === "string" && row.proposedAt instanceof Date) &&
    nullable(value.review, (review) => record(review) &&
      hasOnly(review, ["status", "startedAt", "finishedAt", "problem", "reviewed", "found"]) &&
      ["RUNNING", "FINISHED", "FAILED"].includes(review.status as string) && review.startedAt instanceof Date &&
      nullable(review.finishedAt, (date) => date instanceof Date) && nullable(review.problem, (problem) => typeof problem === "string") &&
      count(review.reviewed) && count(review.found)),
  "response must list the pending suggestions and the latest review",
);
export const suggestionOutput = validator(
  (value) => hasOnly(value, ["suggestion"]) && identity(value.suggestion),
  "response must name the suggestion",
);
export const reviewOutput = validator((value) => hasOnly(value, ["run"]) && identity(value.run), "response must name the review");
