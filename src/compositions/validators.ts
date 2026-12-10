import { isBioPicture } from "../pictures.ts";
/**
 * Runtime endpoint validators shared by the composition modules.
 *
 * Generated TypeScript types constrain callers that compile against the wire. These functions reject the
 * untyped values a real request can carry. This module holds no declarations, so assembly never walks it.
 *
 * The helpers and the sign-in validators are adapted from the message-board example in @mit-sdg/sync-engine
 * 1.2.0 (Apache-2.0). See THIRD_PARTY_NOTICES.md.
 */
import type { EndpointValidator } from "@mit-sdg/sync-engine/boundary";
import { isCatalogArtwork, isCatalogPicture, isCatalogPictureTitle } from "../catalog/picture.ts";
import { mostSearchedTags } from "../computations.ts";
import { palettes } from "../seed/offered.ts";

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function hasOnly(value: Record<string, unknown>, keys: readonly string[], optional: readonly string[] = []): boolean {
  const actual = Object.keys(value).filter((key) => !optional.includes(key));
  return actual.length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

export function validator(accepts: (value: Record<string, unknown>) => boolean, detail: string): EndpointValidator {
  return (value) => (record(value) && accepts(value) ? { ok: true } : { ok: false, detail });
}

/** A nonempty string no longer than `max` characters. */
export function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= max;
}

/** A session input always arrives from the cookie binding, or not at all. */
export function fromCookie(value: Record<string, unknown>): boolean {
  return typeof value.session === "string" || value.session === null;
}

export const credentialsInput = validator(
  (value) =>
    hasOnly(value, ["username", "password"]) &&
    typeof value.username === "string" &&
    typeof value.password === "string" &&
    value.username.length <= 32 &&
    value.password.length <= 128,
  "username and password must be bounded strings",
);

export const sessionOnlyInput = validator(
  (value) => hasOnly(value, ["session"]) && fromCookie(value),
  "session must come from the cookie",
);

export const issuedSessionOutput = validator(
  (value) =>
    hasOnly(value, ["username", "session", "expiresAt"]) &&
    typeof value.username === "string" &&
    typeof value.session === "string" &&
    value.expiresAt instanceof Date,
  "response must contain username, session, and Date expiry",
);

export const usernameOutput = validator(
  (value) => hasOnly(value, ["username"]) && typeof value.username === "string",
  "response must contain a username",
);

export const signedOutOutput = validator(
  (value) => hasOnly(value, ["signedOut"]) && value.signedOut === true,
  "response must confirm sign-out",
);

/** An identity the application handed out earlier: a bio, a tag, or a template. */
function identity(value: unknown): value is string {
  return text(value, 128);
}

/** Text a concept will judge. The bound only keeps a request small; the concept gives the real reason. */
function words(value: unknown): value is string {
  return typeof value === "string" && value.length <= 200;
}

function nullable(value: unknown, accepts: (value: unknown) => boolean): boolean {
  return value === null || accepts(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function rows(value: unknown, accepts: (row: Record<string, unknown>) => boolean): boolean {
  return Array.isArray(value) && value.every((row) => record(row) && accepts(row));
}

/** A card: public details, tags with what each lies under, and the look in effect. */
export function validCard(value: unknown): boolean {
  if (!record(value) || !hasOnly(value, ["displayName", "note", "boundaries", "pictures", "tags", "look"])) return false;
  const tagsValid = rows(
    value.tags,
    (tag) =>
      hasOnly(tag, ["tag", "name", "zhName", "picture", "favorite", "artwork", "under"]) &&
      isString(tag.tag) &&
      isString(tag.name) && nullable(tag.zhName, isString) &&
      nullable(tag.picture, isCatalogPicture) &&
      typeof tag.favorite === "boolean" &&
      nullable(tag.artwork, isCatalogArtwork) &&
      rows(
        tag.under,
        (broader) =>
          hasOnly(broader, ["tag", "name", "zhName", "direct"]) &&
          isString(broader.tag) &&
          isString(broader.name) && nullable(broader.zhName, isString) &&
          typeof broader.direct === "boolean",
      ),
  );
  const look = value.look;
  return (
    typeof value.displayName === "string" && value.displayName.length <= 60 &&
    typeof value.note === "string" && value.note.length <= 280 &&
    Array.isArray(value.boundaries) && value.boundaries.length <= 10 && value.boundaries.every(label => typeof label === "string" && label.trim().length > 0 && label.length <= 64) &&
    Array.isArray(value.pictures) && value.pictures.length <= 5 && value.pictures.every(isBioPicture) &&
    tagsValid &&
    record(look) &&
    hasOnly(look, ["template", "layout", "font", "palette"]) &&
    nullable(look.template, isString) &&
    nullable(look.layout, isString) &&
    nullable(look.font, isString) &&
    nullable(look.palette, isString)
  );
}

export const noInput = validator((value) => hasOnly(value, []), "this request takes no input");

export const bioNameInput = validator(
  (value) => hasOnly(value, ["session", "name"]) && fromCookie(value) && words(value.name),
  "name must be text and session must come from the cookie",
);

export const bioOnlyInput = validator(
  (value) => hasOnly(value, ["session", "bio"]) && fromCookie(value) && identity(value.bio),
  "bio must be a bio identity and session must come from the cookie",
);

export const bioRenameInput = validator(
  (value) =>
    hasOnly(value, ["session", "bio", "name"]) && fromCookie(value) && identity(value.bio) && words(value.name),
  "bio must be a bio identity, name must be text, and session must come from the cookie",
);

/** The concept checks the public text limits; this bound keeps malformed requests small. */
export const bioDetailsInput = validator(
  (value) => hasOnly(value, ["session", "bio", "displayName", "note"]) && fromCookie(value) && identity(value.bio) &&
    typeof value.displayName === "string" && value.displayName.length <= 1_000 &&
    typeof value.note === "string" && value.note.length <= 1_000,
  "bio must be an identity, public details must be text, and session must come from the cookie",
);

export const bioTagInput = validator(
  (value) =>
    hasOnly(value, ["session", "bio", "tag"]) && fromCookie(value) && identity(value.bio) && identity(value.tag),
  "bio and tag must be identities and session must come from the cookie",
);

export const bioFavoriteInput = validator(
  (value) =>
    hasOnly(value, ["session", "bio", "tag", "favorite"]) && fromCookie(value) && identity(value.bio) && identity(value.tag) &&
    typeof value.favorite === "boolean",
  "bio and tag must be identities, favorite must be true or false, and session must come from the cookie",
);

export const bioPictureInput = validator(
  (value) => hasOnly(value, ["session", "bio", "tag", "title"]) && fromCookie(value) &&
    identity(value.bio) && identity(value.tag) && isCatalogPictureTitle(value.title),
  "select an AniList or Wikimedia Commons picture for an attached tag on your bio",
);

export const bioTemplateInput = validator(
  (value) =>
    hasOnly(value, ["session", "bio", "template"]) &&
    fromCookie(value) &&
    identity(value.bio) &&
    identity(value.template),
  "bio and template must be identities and session must come from the cookie",
);

/** A bio with one choice from a fixed list. */
export function bioChoiceInput(field: string, offered: readonly string[]) {
  return validator(
    (value) =>
      hasOnly(value, ["session", "bio", field]) &&
      fromCookie(value) &&
      identity(value.bio) &&
      offered.includes(value[field] as string),
    `${field} must be one of ${offered.join(", ")}`,
  );
}

export const bioPaletteInput = validator(
  (value) =>
    hasOnly(value, ["session", "bio", "palette"]) &&
    fromCookie(value) &&
    identity(value.bio) &&
    (palettes.some((palette) => value.palette === palette) ||
      (text(value.palette, 7) && /^#[0-9a-f]{6}$/u.test(value.palette))),
  `palette must be a six-digit lowercase hex color or one of ${palettes.join(", ")}`,
);

export const claimInput = validator(
  (value) => hasOnly(value, ["session", "handle"]) && fromCookie(value) && words(value.handle),
  "handle must be text and session must come from the cookie",
);

export const handleInput = validator(
  (value) => hasOnly(value, ["handle"]) && words(value.handle),
  "handle must be text",
);

export const suggestInput: EndpointValidator = (value) => {
  if (!record(value) || !hasOnly(value, ["text", "limit"])) {
    return { ok: false, detail: "only text and an optional limit are accepted" };
  }
  const { limit, text } = value;
  if (limit !== null && (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50)) {
    return { ok: false, detail: "limit must be an integer from 1 to 50" };
  }
  const max = limit === null ? 64 : 200;
  return typeof text === "string" && text.length <= max
    ? { ok: true }
    : { ok: false, detail: `text must be at most ${max} characters` };
};

export const searchInput = validator(
  (value) =>
    hasOnly(value, ["session", "tags"]) &&
    fromCookie(value) &&
    Array.isArray(value.tags) &&
    value.tags.length <= mostSearchedTags &&
    value.tags.every(identity),
  `tags must be at most ${mostSearchedTags} tag identities and session must come from the cookie`,
);

export const savedBiosOutput = validator(
  (value) =>
    hasOnly(value, ["bios"]) &&
    rows(value.bios, (bio) => hasOnly(bio, ["bio", "name"]) && isString(bio.bio) && isString(bio.name)),
  "response must list bios with their names",
);

export const bioOutput = validator(
  (value) => hasOnly(value, ["bio"]) && isString(value.bio),
  "response must contain a bio identity",
);

export const ownBioOutput = validator(
  (value) => {
    const overrides = value.overrides;
    return hasOnly(value, ["bio", "name", "card", "overrides"]) && isString(value.bio) && isString(value.name) && validCard(value.card) &&
      record(overrides) && hasOnly(overrides, ["font", "palette"]) &&
      nullable(overrides.font, isString) && nullable(overrides.palette, isString);
  },
  "response must contain a bio, its name, its card, and its font and palette overrides",
);

export const bioCardOutput = validator(
  (value) => hasOnly(value, ["bio", "card"]) && isString(value.bio) && validCard(value.card),
  "response must contain a bio and its card",
);

export const sharingOutput = validator(
  (value) => {
    const sharing = value.sharing;
    return (
      hasOnly(value, ["sharing"]) &&
      record(sharing) &&
      hasOnly(sharing, ["handle", "displayed", "open"]) &&
      nullable(sharing.handle, isString) &&
      nullable(sharing.displayed, isString) &&
      nullable(sharing.open, (open) => typeof open === "boolean")
    );
  },
  "response must contain the handle, the displayed bio, and whether it is open, each possibly blank",
);

export const handleOutput = validator(
  (value) => hasOnly(value, ["handle"]) && isString(value.handle),
  "response must contain a handle",
);

export const releasedOutput = validator(
  (value) => hasOnly(value, ["released"]) && value.released === true,
  "response must confirm the release",
);

export const openOutput = validator(
  (value) => hasOnly(value, ["open"]) && typeof value.open === "boolean",
  "response must say whether the bio is open to new friends",
);

export const publicCardOutput = validator(
  (value) => hasOnly(value, ["handle", "card"]) && isString(value.handle) && validCard(value.card),
  "response must contain a handle and its card",
);

export const tagsOutput = validator(
  (value) =>
    hasOnly(value, ["tags"]) &&
    rows(
      value.tags,
      (tag) =>
        hasOnly(tag, ["tag", "name", "zhName", "main", "mainName"]) &&
        isString(tag.tag) &&
        isString(tag.name) && nullable(tag.zhName, isString) &&
        isString(tag.main) &&
        isString(tag.mainName),
    ),
  "response must list tags with their names and main tags",
);

export const tagDetailsInput = validator(
  (value) => hasOnly(value, ["tag"]) && identity(value.tag),
  "tag must be a tag identity",
);

export const tagDetailsOutput = validator(
  (value) => hasOnly(value, ["picture", "parents"]) && nullable(value.picture, isCatalogPicture) &&
    rows(value.parents, (row) => hasOnly(row, ["tag", "name", "zhName"]) && identity(row.tag) && isString(row.name) && nullable(row.zhName, isString)),
  "response must include the tag's picture and direct parents",
);

export const templatesOutput = validator(
  (value) =>
    hasOnly(value, ["templates"]) &&
    rows(
      value.templates,
      (template) =>
        hasOnly(template, ["template", "name", "layout", "font", "palette", "default"]) &&
        isString(template.template) &&
        isString(template.name) &&
        isString(template.layout) &&
        isString(template.font) &&
        isString(template.palette) &&
        typeof template.default === "boolean",
    ),
  "response must list templates with their look",
);

export const searchOutput = validator(
  (value) =>
    hasOnly(value, ["people"]) &&
    rows(
      value.people,
      (person) =>
        hasOnly(person, ["handle", "listedOn", "card"]) &&
        isString(person.handle) &&
        person.listedOn instanceof Date &&
        validCard(person.card),
    ),
  "response must list people with their handle, listing time, and card",
);

export const choiceInput = validator(
  (value) => hasOnly(value, ["session", "handle", "bio", "interested"]) && fromCookie(value) &&
    text(value.handle, 128) && identity(value.bio) && typeof value.interested === "boolean",
  "send the card's handle and bio identity and an interested choice",
);

export const choiceOutput = validator(
  (value) => hasOnly(value, ["saved"]) && value.saved === true,
  "response must confirm the choice",
);

export const recordedChoiceOutput = validator(
  (value) => hasOnly(value, ["saved", "choice"]) && value.saved === true && identity(value.choice),
  "response must confirm the choice and supply its undo receipt",
);

export const undoChoiceInput = validator(
  (value) => hasOnly(value, ["session", "choice"]) && fromCookie(value) && identity(value.choice),
  "send the receipt for your last choice",
);

export const undoPassInput = validator(
  (value) => hasOnly(value, ["session", "handle", "bio"]) && fromCookie(value) &&
    text(value.handle, 128) && identity(value.bio),
  "send the passed card's handle and bio identity",
);

export const matchSeenInput = validator(
  (value) => hasOnly(value, ["session", "match", "notice"]) && fromCookie(value) && identity(value.match) && text(value.notice, 512),
  "send the match and notification identities",
);

export const matchUpdatesOutput = validator(
  (value) => hasOnly(value, ["matches", "requests"]) && rows(value.matches, (row) =>
    hasOnly(row, ["match", "handle", "seen", "notice"]) && identity(row.match) && isString(row.handle) && typeof row.seen === "boolean" && text(row.notice, 512)) &&
    rows(value.requests, row => hasOnly(row, ["request", "handle"]) && identity(row.request) && isString(row.handle)),
  "response must list available mutual matches and incoming connection requests",
);

export const matchScreenOutput = validator(
  (value) => hasOnly(value, ["candidates", "matches"]) &&
    rows(value.candidates, (row) =>
      hasOnly(row, ["handle", "bio", "card", "exactTags", "inferredSeries"]) &&
      isString(row.handle) && identity(row.bio) && validCard(row.card) &&
      Array.isArray(row.exactTags) && row.exactTags.every(identity) &&
      Array.isArray(row.inferredSeries) && row.inferredSeries.every(identity)) &&
    rows(value.matches, (row) =>
      hasOnly(row, ["match", "handle", "seen", "notice", "card", "contacts"]) && identity(row.match) && text(row.notice, 512) &&
      isString(row.handle) && typeof row.seen === "boolean" && validCard(row.card) && validContacts(row.contacts)),
  "response must list candidate and matched cards",
);

function contactShape(value: Record<string, unknown>) {
  return Array.isArray(value.links) && value.links.length <= 10 && value.links.every((link) =>
    record(link) && hasOnly(link, ["label", "url"]) && typeof link.label === "string" && link.label.length <= 200 &&
    typeof link.url === "string" && link.url.length <= 4096,
  ) && typeof value.discord === "string" && value.discord.length <= 200;
}

function validContacts(value: unknown) {
  return record(value) && hasOnly(value, ["links", "discord"]) && contactShape(value);
}

export const contactsInput = validator(
  (value) => hasOnly(value, ["session", "links", "discord"]) && fromCookie(value) && contactShape(value),
  "send labeled contact links and a Discord username or an empty string",
);

export const contactsOutput = validator(
  (value) => hasOnly(value, ["contacts"]) && validContacts(value.contacts),
  "response must contain the owner's contact details",
);
