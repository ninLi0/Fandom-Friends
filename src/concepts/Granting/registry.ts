import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Granting.md" with { type: "text" };
import type { Account } from "../Authenticating/Authenticating.ts";
import { GrantingConcept, RoleAlreadyHeld, RoleNotHeld, RoleRequired } from "./Granting.ts";

/** The roles a person can hold here, as `design/types.md` binds them. There is one: looking after the shared tags. */
export type StaffRole = "moderator";

/** Accounts holding staff roles, as `design/types.md` binds it. */
export class Granting extends GrantingConcept<Account, StaffRole> {}

export const granting = registerConcept({
  class: Granting,
  spec,
  refusals: {
    ROLE_ALREADY_HELD: RoleAlreadyHeld,
    ROLE_NOT_HELD: RoleNotHeld,
    ROLE_REQUIRED: RoleRequired,
  },
});
