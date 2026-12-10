import { httpPolicy, type HttpPolicy, type HttpPublicErrorCategory } from "@mit-sdg/sync-engine-http/policy";
import { registrations } from "../concepts.ts";

/**
 * Each refusal a caller may see, with the public category (and so the HTTP status) it is reported under.
 * A refusal that is not listed here reaches the browser as INTERNAL_ERROR, so add every new code.
 * tests/http/Refusals.http.test.ts fails when a concept declares a code that is missing here.
 */
export const publicErrors: Readonly<Record<string, HttpPublicErrorCategory>> = Object.freeze({
  // Authenticating
  INVALID_USERNAME: "INVALID_REQUEST",
  WEAK_PASSWORD: "INVALID_REQUEST",
  USERNAME_TAKEN: "CONFLICT",
  INVALID_CREDENTIALS: "UNAUTHORIZED",
  // Sessioning
  NOT_SIGNED_IN: "UNAUTHORIZED",
  // Drafting
  INVALID_DRAFT_NAME: "INVALID_REQUEST",
  DRAFT_NAME_TAKEN: "CONFLICT",
  DRAFT_NOT_FOUND: "NOT_FOUND",
  // Describing
  INVALID_DESCRIPTION_NAME: "INVALID_REQUEST",
  INVALID_DESCRIPTION_TEXT: "INVALID_REQUEST",
  // Tagging
  INVALID_TAG_NAME: "INVALID_REQUEST",
  TAG_NOT_FOUND: "NOT_FOUND",
  TAG_ALREADY_ADDED: "CONFLICT",
  TAG_NOT_ADDED: "CONFLICT",
  ARTWORK_TAG_UNAVAILABLE: "NOT_FOUND",
  TAG_NAME_TAKEN: "CONFLICT",
  ALIAS_NOT_FOUND: "NOT_FOUND",
  // FandomCataloging
  FANDOM_NOT_FOUND: "NOT_FOUND",
  CHARACTER_NOT_FOUND: "NOT_FOUND",
  PICTURE_NOT_FOUND: "NOT_FOUND",
  REQUEST_NOT_FOUND: "NOT_FOUND",
  // Synonymizing
  SYNONYM_OF_ITSELF: "INVALID_REQUEST",
  SYNONYM_ALREADY_LINKED: "CONFLICT",
  SYNONYM_CANONICAL_LINKED: "CONFLICT",
  SYNONYM_IS_CANONICAL: "CONFLICT",
  SYNONYM_NOT_LINKED: "CONFLICT",
  // Grouping
  GROUP_SAME_ITEM: "INVALID_REQUEST",
  GROUP_ALREADY_PLACED: "CONFLICT",
  GROUP_CYCLE: "CONFLICT",
  GROUP_NOT_PLACED: "CONFLICT",
  // Templating
  INVALID_TEMPLATE_NAME: "INVALID_REQUEST",
  INVALID_LOOK_LAYOUT: "INVALID_REQUEST",
  INVALID_LOOK_FONT: "INVALID_REQUEST",
  INVALID_LOOK_PALETTE: "INVALID_REQUEST",
  TEMPLATE_NAME_TAKEN: "CONFLICT",
  TEMPLATE_NOT_FOUND: "NOT_FOUND",
  TEMPLATE_ALREADY_DEFAULT: "CONFLICT",
  TEMPLATE_IS_DEFAULT: "CONFLICT",
  TEMPLATE_IN_USE: "CONFLICT",
  TEMPLATE_ALREADY_APPLIED: "CONFLICT",
  LOOK_NOT_CUSTOMIZED: "CONFLICT",
  LOOK_NOT_SET: "CONFLICT",
  // Publishing
  HANDLE_ALREADY_CLAIMED: "CONFLICT",
  INVALID_HANDLE: "INVALID_REQUEST",
  HANDLE_TAKEN: "CONFLICT",
  HANDLE_REQUIRED: "CONFLICT",
  ALREADY_PUBLISHED: "CONFLICT",
  NOTHING_PUBLISHED: "CONFLICT",
  ALREADY_LISTED: "CONFLICT",
  NOT_LISTED: "CONFLICT",
  NO_HANDLE: "CONFLICT",
  STILL_PUBLISHED: "CONFLICT",
  SELF_MATCH: "INVALID_REQUEST",
  NO_PASS: "CONFLICT",
  NO_CHOICE: "CONFLICT",
  NO_CONNECTION_REQUEST: "NOT_FOUND",
  INVALID_BOUNDARIES: "INVALID_REQUEST",
  INVALID_PICTURE: "INVALID_REQUEST",
  INVALID_PICTURE_CREDIT: "INVALID_REQUEST",
  TOO_MANY_PICTURES: "CONFLICT",
  PICTURE_REQUIRES_STAR: "CONFLICT",
  NO_MATCH: "NOT_FOUND",
  INVALID_CONTACT_LINKS: "INVALID_REQUEST",
  INVALID_CONTACT_URL: "INVALID_REQUEST",
  INVALID_DISCORD: "INVALID_REQUEST",
  // Granting
  ROLE_ALREADY_HELD: "CONFLICT",
  ROLE_NOT_HELD: "CONFLICT",
  ROLE_REQUIRED: "FORBIDDEN",
  // Approving
  INVALID_PROPOSAL: "INVALID_REQUEST",
  PROPOSAL_NOT_FOUND: "NOT_FOUND",
  PROPOSAL_DECIDED: "CONFLICT",
  // Reviewing
  REVIEWER_NOT_CONFIGURED: "CONFLICT",
  REVIEW_RUNNING: "CONFLICT",
  RUN_NOT_RUNNING: "CONFLICT",
  REVIEW_NOT_WAITING: "CONFLICT",
  // Answered by an endpoint itself, not by a concept
  BIO_NOT_FOUND: "NOT_FOUND",
  CARD_NOT_FOUND: "NOT_FOUND",
  MATCH_CARD_UNAVAILABLE: "NOT_FOUND",
  MATCHING_CLOSED: "CONFLICT",
  CONNECTION_BIO_REQUIRED: "CONFLICT",
  PAIRING_NOT_FOUND: "NOT_FOUND",
  CHARACTER_FANDOM_NOT_FOUND: "NOT_FOUND",
  SUGGESTION_OUTDATED: "NOT_FOUND",
  TAG_HAS_MEMBERS: "CONFLICT",
});

/**
 * The application's own wording. A concept's sentence is written for any application ("The item already has
 * this tag."); these say the same thing in this application's words. A code that is not here keeps the
 * sentence from its concept's specification.
 */
const applicationSentences: Readonly<Record<string, string>> = Object.freeze({
  // Answered by an endpoint itself
  BIO_NOT_FOUND: "There is no such bio among your saved bios.",
  CARD_NOT_FOUND: "Nobody has published a bio at that handle.",
  MATCH_CARD_UNAVAILABLE: "This card is no longer available for matching.",
  PICTURE_REQUIRES_STAR: "Star this tag before adding a picture.",
  MATCHING_CLOSED: "Publish a bio and turn on Open to New Friends before choosing Interested or Pass.",
  CONNECTION_BIO_REQUIRED: "Publish a bio before sending a connection request.",
  PAIRING_NOT_FOUND: "Choose two different characters from the tag list.",
  CHARACTER_FANDOM_NOT_FOUND: "The selected tag must be a fandom.",
  // Drafting: a draft is a saved bio
  INVALID_DRAFT_NAME: "A bio name must not be blank and must be at most 80 characters.",
  DRAFT_NAME_TAKEN: "You already have a bio with this name.",
  DRAFT_NOT_FOUND: "There is no such bio among your saved bios.",
  // Tagging: the item is a bio
  TAG_ALREADY_ADDED: "This bio already has that tag.",
  TAG_NOT_ADDED: "This bio does not have that tag.",
  // Templating: the item is a bio
  TEMPLATE_ALREADY_APPLIED: "This bio already uses that template.",
  LOOK_NOT_CUSTOMIZED: "This bio has no font or color scheme of its own.",
  // Publishing: publishing makes a bio public at its link, and listing is being open to new friends
  HANDLE_REQUIRED: "Choose your link before you publish a bio.",
  ALREADY_PUBLISHED: "This bio is already published.",
  NOTHING_PUBLISHED: "You have no published bio.",
  ALREADY_LISTED: "You are already open to new friends.",
  NOT_LISTED: "You are not open to new friends.",
  STILL_PUBLISHED: "Unpublish your bio before you release your handle.",
  // Moderation: the user is a moderator, the items are tags, and proposals are suggestions
  ROLE_REQUIRED: "Only moderators can do this.",
  SYNONYM_ALREADY_LINKED: "That tag is already another name of a tag.",
  SYNONYM_CANONICAL_LINKED: "Choose the main tag, not one of its other names.",
  SYNONYM_NOT_LINKED: "That tag is not another name of a tag.",
  GROUP_SAME_ITEM: "A tag cannot be placed under itself.",
  GROUP_ALREADY_PLACED: "The tag is already under that tag.",
  GROUP_CYCLE: "That tag already lies under this one, so this one cannot go under it.",
  GROUP_NOT_PLACED: "The tag is not under that tag.",
  PROPOSAL_NOT_FOUND: "There is no such suggestion.",
  PROPOSAL_DECIDED: "This suggestion has already been accepted or dismissed.",
  REVIEWER_NOT_CONFIGURED: "Tag review with Claude is not set up on this server: it has no ANTHROPIC_API_KEY.",
  REVIEW_RUNNING: "A tag review is already running. Its suggestions will appear here when it finishes.",
  SUGGESTION_OUTDATED: "This suggestion no longer fits: a tag it names is gone or is no longer a main tag, or the tag's parents changed since it was made. Dismiss the suggestion.",
  TAG_HAS_MEMBERS: "This tag still has tags under it. Move those tags under another tag, or retire them, first.",
});

/** Every concept refusal's sentence, read from the specifications. */
const conceptSentences: Readonly<Record<string, string>> = Object.fromEntries(
  registrations.flatMap(({ specification }) =>
    specification.actions.flatMap(({ refusals }) => refusals.map(({ code, message }) => [code, message] as const)),
  ),
);

/** The sentence a page can show for a refusal code, or undefined for a code with no sentence. */
export function refusalSentence(code: string): string | undefined {
  if (Object.hasOwn(applicationSentences, code)) return applicationSentences[code];
  return Object.hasOwn(conceptSentences, code) ? conceptSentences[code] : undefined;
}

/** Every refusal code a concept declares. */
export const conceptRefusalCodes: readonly string[] = Object.keys(conceptSentences);

/** The browser policy: the API lives under /api, and HTTP owns the session cookie. */
export function fandomFriendsPolicy(publicOrigin: string, requestBodyBytes?: number): HttpPolicy {
  return httpPolicy({
    publicOrigin,
    basePath: "/api",
    publicErrors,
    ...(requestBodyBytes === undefined ? {} : { limits: { requestBodyBytes } }),
    cookies: {
      session: {
        name: "fandom-friends-session",
        input: "session",
        issue: [
          { path: "/auth/register", value: "session", expires: "expiresAt" },
          { path: "/auth/sign-in", value: "session", expires: "expiresAt" },
        ],
        clear: ["/auth/sign-out", "/account/delete"],
      },
    },
  });
}
