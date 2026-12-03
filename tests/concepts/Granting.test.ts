import { describe, expect, test } from "bun:test";
import { GrantingConcept, RoleAlreadyHeld, RoleNotHeld, RoleRequired } from "../../src/concepts/Granting/Granting.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const granting = () => new GrantingConcept<string, string>(database());

describe("Granting principle", () => {
  test("a user granted a role holds it and passes the check; once revoked, they are refused", async () => {
    const concept = granting();
    expect(await concept._holds({ user: "mika", role: "moderator" })).toEqual({ held: false });

    expect(await concept.grant({ user: "mika", role: "moderator" })).toEqual({ user: "mika", role: "moderator" });
    expect(await concept._holds({ user: "mika", role: "moderator" })).toEqual({ held: true });
    expect(await concept.confirm({ user: "mika", role: "moderator" })).toEqual({ user: "mika", role: "moderator" });

    expect(await concept.revoke({ user: "mika", role: "moderator" })).toEqual({ user: "mika", role: "moderator" });
    expect(await concept._holds({ user: "mika", role: "moderator" })).toEqual({ held: false });
    const error = await refusal(() => concept.confirm({ user: "mika", role: "moderator" }));
    expect(error).toBeInstanceOf(RoleRequired);
    expect(error.message).toBe("This needs a role the user does not hold.");
  });

  test("forgetting a user removes every role they hold, leaves others alone, and is not refused when they hold none", async () => {
    const concept = granting();
    await concept.grant({ user: "mika", role: "moderator" });
    await concept.grant({ user: "mika", role: "editor" });
    await concept.grant({ user: "zoe", role: "moderator" });

    expect(await concept.forget({ user: "mika" })).toEqual({ user: "mika" });
    expect(await concept._holds({ user: "mika", role: "moderator" })).toEqual({ held: false });
    expect(await concept._holds({ user: "mika", role: "editor" })).toEqual({ held: false });
    expect(await concept._holders({ role: "moderator" })).toEqual([{ user: "zoe" }]);
    expect(await concept.forget({ user: "mika" })).toEqual({ user: "mika" });
  });

  test("roles are separate, and the holders of a role are listed by name", async () => {
    const concept = granting();
    await concept.grant({ user: "zoe", role: "moderator" });
    await concept.grant({ user: "mika", role: "moderator" });
    await concept.grant({ user: "olive", role: "editor" });

    expect(await concept._holders({ role: "moderator" })).toEqual([{ user: "mika" }, { user: "zoe" }]);
    expect(await concept._holders({ role: "editor" })).toEqual([{ user: "olive" }]);
    expect(await concept._holds({ user: "olive", role: "moderator" })).toEqual({ held: false });
    expect(await refusal(() => concept.confirm({ user: "olive", role: "moderator" }))).toBeInstanceOf(RoleRequired);
  });

  test("a role can be granted to a user who does not exist yet", async () => {
    // Granting knows nothing about accounts: the grant is kept for whoever later has that identity.
    const concept = granting();
    await concept.grant({ user: "not-registered-yet", role: "moderator" });
    expect(await concept._holds({ user: "not-registered-yet", role: "moderator" })).toEqual({ held: true });
  });
});

describe("Granting refusals", () => {
  test("granting a role the user already holds is refused, and they still hold it once", async () => {
    const concept = granting();
    await concept.grant({ user: "mika", role: "moderator" });
    const error = await refusal(() => concept.grant({ user: "mika", role: "moderator" }));
    expect(error).toBeInstanceOf(RoleAlreadyHeld);
    expect(error.message).toBe("The user already holds this role.");
    expect(await concept._holders({ role: "moderator" })).toEqual([{ user: "mika" }]);
  });

  test("revoking a role the user does not hold is refused", async () => {
    const concept = granting();
    await concept.grant({ user: "mika", role: "editor" });
    const error = await refusal(() => concept.revoke({ user: "mika", role: "moderator" }));
    expect(error).toBeInstanceOf(RoleNotHeld);
    expect(error.message).toBe("The user does not hold this role.");
    expect(await concept._holds({ user: "mika", role: "editor" })).toEqual({ held: true });
  });
});
