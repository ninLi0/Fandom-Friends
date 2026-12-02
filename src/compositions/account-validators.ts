import { hasOnly, validator } from "./validators.ts";

export const accountDeletedOutput = validator(
  value => hasOnly(value, ["deleted", "signedOut"]) && value.deleted === true && value.signedOut === true,
  "response must confirm account deletion and sign-out",
);
