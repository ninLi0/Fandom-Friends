import { describe, expect, test } from "bun:test";
import { Granting } from "../../src/concepts/Granting/registry.ts";
import { applyModerators, moderatorNames } from "../../src/moderation/moderators.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

describe("reading MODERATORS", () => {
  test("names are separated by commas, trimmed, and listed once", () => {
    expect(moderatorNames(" mod-mika, zoe_q ,,mod-mika ")).toEqual({ names: ["mod-mika", "zoe_q"], skipped: [] });
  });

  test("an unset or empty setting names nobody", () => {
    expect(moderatorNames(undefined)).toEqual({ names: [], skipped: [] });
    expect(moderatorNames("  ")).toEqual({ names: [], skipped: [] });
  });

  test("entries that cannot be usernames are skipped and reported", () => {
    expect(moderatorNames("mika, @olive, mo, a b, ok-name, " + "x".repeat(33))).toEqual({
      names: ["mika", "ok-name"],
      skipped: ["@olive", "mo", "a b", "x".repeat(33)],
    });
  });
});

describe("applying MODERATORS", () => {
  const holders = async (granting: Granting) => (await granting._holders({ role: "moderator" })).map(({ user }) => user);

  test("listed names gain the role, others lose it, and applying the same list again changes nothing", async () => {
    const granting = new Granting(database());
    expect(await applyModerators({ Granting: granting }, ["mod-mika", "zoe"])).toEqual({ granted: ["mod-mika", "zoe"], revoked: [] });
    expect(await holders(granting)).toEqual(["mod-mika", "zoe"]);

    expect(await applyModerators({ Granting: granting }, ["zoe", "olive"])).toEqual({ granted: ["olive"], revoked: ["mod-mika"] });
    expect(await holders(granting)).toEqual(["olive", "zoe"]);

    expect(await applyModerators({ Granting: granting }, ["zoe", "olive"])).toEqual({ granted: [], revoked: [] });
  });

  test("an empty list removes every moderator", async () => {
    const granting = new Granting(database());
    await applyModerators({ Granting: granting }, ["mod-mika"]);
    expect(await applyModerators({ Granting: granting }, [])).toEqual({ granted: [], revoked: ["mod-mika"] });
    expect(await holders(granting)).toEqual([]);
  });
});
