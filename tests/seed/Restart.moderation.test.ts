/**
 * The starter list is loaded again on every start, after moderators may have changed the tags it made. A link or
 * placement the concepts now refuse is skipped and reported, so no moderator change can stop the server starting.
 * Each case below is one that stopped the next start before the loader skipped refusals.
 */
import { describe, expect, test } from "bun:test";
import { createInstances } from "../../src/assembly.ts";
import { seedVocabulary, type SeedSkip } from "../../src/seed/apply.ts";
import { testTags, testTemplates } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";
import { startModeratedApp } from "../support/moderation.ts";

const database = useTestDatabase();

type App = Awaited<ReturnType<typeof startModeratedApp>>;

/** The server starting again on the same database: new concept instances, then the loader. */
async function restart() {
  const skipped: SeedSkip[] = [];
  const report = await seedVocabulary(createInstances(database()), testTags, testTemplates, (skip) => skipped.push(skip));
  return { report, skipped };
}

/** A moderator request that must succeed. */
async function moderate(app: App, path: string, body: Record<string, unknown>) {
  const answer = await app.mika(path, body);
  expect({ path, status: answer.status }).toEqual({ path, status: 200 });
}

/** The moderators' row for a main tag. */
async function listed(app: App, name: string) {
  const { body } = await app.mika("/moderation/tags/list", { text: name, offset: 0 });
  return body.tags.find((tag: { name: string }) => tag.name === name);
}

describe("starting again after moderators changed the starter tags", () => {
  test("after a starter tag is merged, the next start succeeds and the moderators' list is unchanged", async () => {
    const app = await startModeratedApp(database());
    const [frieren, dungeon] = await Promise.all(["Frieren", "Dungeon Meshi"].map(app.tag));
    await moderate(app, "/moderation/tags/merge", { tag: frieren, into: dungeon });
    const before = await listed(app, "Dungeon Meshi");

    const { skipped } = await restart();
    expect(skipped).toEqual([]);
    // The loader places Fern and Stark under "Frieren" again, which is now another name of Dungeon Meshi,
    // so they still count as under Dungeon Meshi alone.
    expect(await listed(app, "Dungeon Meshi")).toEqual(before);
    expect((await listed(app, "Fern")).parents).toEqual([{ tag: dungeon, name: "Dungeon Meshi" }]);
  });

  test("after one of a starter tag's other names is removed and the tag is merged, the refused link is skipped", async () => {
    const app = await startModeratedApp(database());
    const [frieren, dungeon, sousou] = await Promise.all(["Frieren", "Dungeon Meshi", "Sousou no Frieren"].map(app.tag));
    await moderate(app, "/moderation/tags/names/remove", { tag: sousou });
    await moderate(app, "/moderation/tags/merge", { tag: frieren, into: dungeon });

    // This start used to fail: the list links "Sousou no Frieren" to "Frieren", which now has a main tag of its own.
    const first = await restart();
    expect(first.skipped).toEqual([{
      change: '"Sousou no Frieren" as another name of "Frieren"',
      reason: "The canonical item has a canonical item of its own.",
    }]);
    expect(first.report.namesLinked).toBe(0);
    // And the start after it skips the same link again instead of failing.
    expect((await restart()).skipped).toHaveLength(1);
    expect((await app.olive("/tags/suggest", { text: "Dungeon", limit: 5 })).status).toBe(200);
  });

  test("after a starter placement is turned around, the refused placement is skipped", async () => {
    const app = await startModeratedApp(database());
    const [frieren, fern] = await Promise.all(["Frieren", "Fern"].map(app.tag));
    await moderate(app, "/moderation/tags/parents/remove", { tag: fern, parent: frieren });
    await moderate(app, "/moderation/tags/move", { tag: frieren, parent: fern });

    // This start used to fail: placing Fern under Frieren again would make a loop.
    const { report, skipped } = await restart();
    expect(skipped).toEqual([{
      change: '"Fern" under "Frieren"',
      reason: "The item cannot be placed under a parent that already lies under it.",
    }]);
    expect(report.placementsMade).toBe(0);
    expect((await listed(app, "Frieren")).parents).toEqual([{ tag: fern, name: "Fern" }]);
    expect((await listed(app, "Fern")).parents).toEqual([]);
  });

  test("a failure that is not a refusal still stops the load", async () => {
    const app = await startModeratedApp(database());
    await moderate(app, "/moderation/tags/parents/remove", { tag: await app.tag("Fern"), parent: await app.tag("Frieren") });
    const instances = createInstances(database());
    instances.Grouping.place = async () => { throw new Error("The database went away."); };
    await expect(seedVocabulary(instances, testTags, testTemplates, () => {})).rejects.toThrow("The database went away.");
  });
});
