import { fromCookie, hasOnly, text, validator } from "./validators.ts";

export const bioTagStarInput = validator(
  value => hasOnly(value, ["session", "bio", "tag", "starred"]) && fromCookie(value) &&
    text(value.bio, 128) && text(value.tag, 128) && typeof value.starred === "boolean",
  "bio and tag must be identities, starred must be a boolean, and session must come from the cookie",
);

export const bioBoundariesInput = validator(
  value => hasOnly(value, ["session", "bio", "boundaries"]) && fromCookie(value) && text(value.bio, 128) &&
    Array.isArray(value.boundaries) && value.boundaries.length <= 50 &&
    value.boundaries.every(label => typeof label === "string" && label.length <= 1_000),
  "bio must be an identity, boundaries must be a bounded list of text, and session must come from the cookie",
);
