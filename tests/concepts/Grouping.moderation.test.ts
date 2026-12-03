/**
 * What Grouping gained for moderators: moving an item under one new parent, moving everything under one item to
 * another, forgetting an item, and every placement in one read. The rest of Grouping is tested in Grouping.test.ts.
 */
import { describe, expect, test } from "bun:test";
import {
  GroupAlreadyPlaced,
  GroupCycle,
  GroupingConcept,
  GroupSameItem,
} from "../../src/concepts/Grouping/Grouping.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const grouping = () => new GroupingConcept<string>(database());

async function placeAll(concept: GroupingConcept<string>, ...pairs: Array<[item: string, parent: string]>) {
  for (const [item, parent] of pairs) await concept.place({ item, parent });
}

async function placements(concept: GroupingConcept<string>) {
  return (await concept._placements({})).placements.map(({ item, parent }) => `${item} < ${parent}`);
}

describe("Grouping move", () => {
  test("the new parent becomes the item's only parent; what lies under the item moves with it", async () => {
    const concept = grouping();
    await placeAll(concept, ["Fern", "Frieren anime"], ["Fern", "Frieren manga"], ["Fern/Stark", "Fern"]);
    expect(await concept.move({ item: "Fern", parent: "Frieren" })).toEqual({ item: "Fern", parent: "Frieren" });
    expect(await placements(concept)).toEqual(["Fern < Frieren", "Fern/Stark < Fern"]);
  });

  test("moving under one of its current parents keeps that one and drops the others", async () => {
    const concept = grouping();
    await placeAll(concept, ["Fern", "Frieren"], ["Fern", "Mistake"]);
    await concept.move({ item: "Fern", parent: "Frieren" });
    expect(await placements(concept)).toEqual(["Fern < Frieren"]);
  });

  test("an item with no parent can be moved under one", async () => {
    const concept = grouping();
    await concept.move({ item: "Fern", parent: "Frieren" });
    expect(await placements(concept)).toEqual(["Fern < Frieren"]);
  });

  test("moving under itself, under what lies under it, or under its only parent again is refused and changes nothing", async () => {
    const concept = grouping();
    await placeAll(concept, ["Fern", "Frieren"], ["Fern/Stark", "Fern"]);
    const before = await placements(concept);

    expect(await refusal(() => concept.move({ item: "Fern", parent: "Fern" }))).toBeInstanceOf(GroupSameItem);
    expect(await refusal(() => concept.move({ item: "Fern", parent: "Fern/Stark" }))).toBeInstanceOf(GroupCycle);
    const again = await refusal(() => concept.move({ item: "Fern", parent: "Frieren" }));
    expect(again).toBeInstanceOf(GroupAlreadyPlaced);
    expect(await placements(concept)).toEqual(before);
  });
});

describe("Grouping transfer", () => {
  test("what lay directly under one item lies directly under another; deeper items keep their places", async () => {
    const concept = grouping();
    await placeAll(concept,
      ["Fern", "Frieren anime"], ["Stark", "Frieren anime"], ["Fern/Stark", "Fern"], ["Himmel", "Frieren"]);
    expect(await concept.transfer({ from: "Frieren anime", to: "Frieren" })).toEqual({ from: "Frieren anime", to: "Frieren" });
    expect(await placements(concept)).toEqual(["Fern < Frieren", "Fern/Stark < Fern", "Himmel < Frieren", "Stark < Frieren"]);
  });

  test("an item already under both keeps one placement", async () => {
    const concept = grouping();
    await placeAll(concept, ["Fern", "Frieren anime"], ["Fern", "Frieren"]);
    await concept.transfer({ from: "Frieren anime", to: "Frieren" });
    expect(await placements(concept)).toEqual(["Fern < Frieren"]);
  });

  test("the target, and anything above it, stay where they are, so no cycle is made", async () => {
    const concept = grouping();
    // Frieren lies under the item it takes over from, and so does a tag above Frieren.
    await placeAll(concept, ["Frieren", "Old fandom"], ["Franchise", "Old fandom"], ["Frieren", "Franchise"], ["Fern", "Old fandom"]);
    await concept.transfer({ from: "Old fandom", to: "Frieren" });
    expect(await placements(concept)).toEqual([
      "Fern < Frieren", "Franchise < Old fandom", "Frieren < Franchise", "Frieren < Old fandom",
    ]);
  });

  test("transferring from an item to itself is refused", async () => {
    expect(await refusal(() => grouping().transfer({ from: "Frieren", to: "Frieren" }))).toBeInstanceOf(GroupSameItem);
  });
});

describe("Grouping forget", () => {
  test("every placement above and below the item goes; others stay", async () => {
    const concept = grouping();
    await placeAll(concept, ["Fern", "Frieren"], ["Fern/Stark", "Fern"], ["Himmel", "Frieren"]);
    expect(await concept.forget({ item: "Fern" })).toEqual({ item: "Fern" });
    expect(await placements(concept)).toEqual(["Himmel < Frieren"]);
    // Forgetting an item with no placements changes nothing and is not refused.
    expect(await concept.forget({ item: "Nobody" })).toEqual({ item: "Nobody" });
  });
});
