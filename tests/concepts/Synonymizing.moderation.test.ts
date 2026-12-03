/**
 * What Synonymizing gained for moderators: merging an item that others already mean, and every link in one read.
 * The rest of Synonymizing is tested in Synonymizing.test.ts.
 */
import { describe, expect, test } from "bun:test";
import {
  SynonymAlreadyLinked,
  SynonymCanonicalLinked,
  SynonymizingConcept,
  SynonymOfItself,
} from "../../src/concepts/Synonymizing/Synonymizing.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const synonymizing = () => new SynonymizingConcept<string>(database());

describe("Synonymizing merge", () => {
  test("a merged item and the items that meant it all mean the new canonical item", async () => {
    const concept = synonymizing();
    await concept.link({ item: "sousou-no-frieren", canonical: "frieren-anime" });
    await concept.link({ item: "frieren-tv", canonical: "frieren-anime" });
    await concept.link({ item: "furiiren", canonical: "frieren" });

    expect(await concept.merge({ item: "frieren-anime", canonical: "frieren" })).toEqual({ item: "frieren-anime", canonical: "frieren" });
    for (const item of ["frieren-anime", "sousou-no-frieren", "frieren-tv", "furiiren"]) {
      expect(await concept._canonical({ item })).toEqual({ canonical: "frieren" });
    }
    expect((await concept._same({ item: "frieren" })).map(({ other }) => other)).toEqual([
      "frieren", "frieren-anime", "frieren-tv", "furiiren", "sousou-no-frieren",
    ]);
  });

  test("an item no other item means merges like a link", async () => {
    const concept = synonymizing();
    await concept.merge({ item: "bocchi", canonical: "bocchi-the-rock" });
    expect(await concept._links({})).toEqual({ links: [{ item: "bocchi", canonical: "bocchi-the-rock" }] });
  });

  test("an item cannot merge into itself, twice, or into an item that has a canonical item; nothing changes", async () => {
    const concept = synonymizing();
    await concept.link({ item: "alias", canonical: "main" });
    await concept.link({ item: "other-alias", canonical: "other" });
    const before = await concept._links({});

    const itself = await refusal(() => concept.merge({ item: "main", canonical: "main" }));
    expect(itself).toBeInstanceOf(SynonymOfItself);
    const twice = await refusal(() => concept.merge({ item: "alias", canonical: "other" }));
    expect(twice).toBeInstanceOf(SynonymAlreadyLinked);
    expect(twice.message).toBe("The item already has a canonical item.");
    const intoAlias = await refusal(() => concept.merge({ item: "other", canonical: "alias" }));
    expect(intoAlias).toBeInstanceOf(SynonymCanonicalLinked);
    expect(intoAlias.message).toBe("The canonical item has a canonical item of its own.");

    expect(await concept._links({})).toEqual(before);
  });
});

describe("Synonymizing lists its links", () => {
  test("every link comes back, ordered by item", async () => {
    const concept = synonymizing();
    expect(await concept._links({})).toEqual({ links: [] });
    await concept.link({ item: "zz", canonical: "main" });
    await concept.link({ item: "aa", canonical: "main" });
    expect(await concept._links({})).toEqual({ links: [{ item: "aa", canonical: "main" }, { item: "zz", canonical: "main" }] });
  });
});
