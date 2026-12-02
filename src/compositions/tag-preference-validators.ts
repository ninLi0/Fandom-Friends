import { fromCookie, hasOnly, text, validator } from "./validators.ts";

export const bioBoundariesInput = validator(
  value => hasOnly(value, ["session", "bio", "boundaries"]) && fromCookie(value) && text(value.bio, 128) &&
    Array.isArray(value.boundaries) && value.boundaries.length <= 50 &&
    value.boundaries.every(label => typeof label === "string" && label.length <= 1_000),
  "bio must be an identity, boundaries must be a bounded list of text, and session must come from the cookie",
);
