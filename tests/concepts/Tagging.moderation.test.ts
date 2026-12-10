/**
 * What Tagging gained for moderators: names no two tags share, removing a catalog name, moving items from one
 * tag to another, and the whole list in one read. The rest of Tagging is tested in Tagging.test.ts.
 */
import { describe, expect, test } from "bun:test";
import {
  AliasNotFound,
  type Tag,
  TagNameTaken,
  TagNotFound,
  TaggingConcept,
} from "../../src/concepts/Tagging/Tagging.ts";
import { normalizeCharacterName } from "../../src/pairings.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const tagging = () => new TaggingConcept<string>(database());
const unknown = "missing" as Tag;

async function nameOf(concept: TaggingConcept<string>, tag: Tag) {
  return (await concept._get({ tag }))[0]?.name;
}

describe("Tagging names are unique when a tag is renamed", () => {
  test("renaming to a name another tag has, in any case, is refused and changes nothing", async () => {
    const concept = tagging();
    const { tag: frieren } = await concept.define({ name: "Frieren" });
    const { tag: fern } = await concept.define({ name: "Fern" });

    for (const name of ["Frieren", "FRIEREN", "frieren"]) {
      const error = await refusal(() => concept.rename({ tag: fern, name }));
      expect(error).toBeInstanceOf(TagNameTaken);
      expect(error.message).toBe("Another tag already has this name.");
    }
    expect(await nameOf(concept, fern)).toBe("Fern");
  });

  test("a tag can be renamed to its own name in another case", async () => {
    const concept = tagging();
    const { tag } = await concept.define({ name: "bocchi the rock" });
    expect(await concept.rename({ tag, name: "Bocchi the Rock!" })).toEqual({ tag });
    expect(await concept.rename({ tag, name: "BOCCHI THE ROCK!" })).toEqual({ tag });
    expect(await nameOf(concept, tag)).toBe("BOCCHI THE ROCK!");
  });

  test("a retired tag's name is free again", async () => {
    const concept = tagging();
    const { tag: old } = await concept.define({ name: "Frieren" });
    const { tag } = await concept.define({ name: "Sousou no Frieren" });
    await concept.retire({ tag: old });
    expect(await concept.rename({ tag, name: "Frieren" })).toEqual({ tag });
  });

  test("_taken finds the tag that holds a name, ignoring case, and nothing for a free name", async () => {
    const concept = tagging();
    const { tag } = await concept.define({ name: "Dungeon Meshi" });
    expect(await concept._taken({ name: "dungeon meshi" })).toEqual([{ tag }]);
    expect(await concept._taken({ name: "Dungeon Meshi" })).toEqual([{ tag }]);
    // Only the whole name counts.
    expect(await concept._taken({ name: "Dungeon" })).toEqual([]);
    expect(await concept._taken({ name: "Delicious in Dungeon" })).toEqual([]);
  });
});

describe("Tagging removes one catalog name", () => {
  test("an imported tag loses one of its other names and keeps the rest", async () => {
    const concept = tagging();
    const { tag } = await concept.defineSourced({
      source: "wikidata:Q1", name: "Frieren", aliases: ["Sousou no Frieren", "Frieren: Beyond Journey's End"], qualifier: "manga",
    });
    expect(await concept.removeAlias({ tag, name: "Sousou no Frieren" })).toEqual({ tag });
    const [entry] = (await concept._catalog({})).tags;
    expect(entry?.aliases).toEqual(["Frieren: Beyond Journey's End"]);
    // A name that is not one of its other names is refused.
    const error = await refusal(() => concept.removeAlias({ tag, name: "Sousou no Frieren" }));
    expect(error).toBeInstanceOf(AliasNotFound);
    expect(error.message).toBe("The tag has no such alternate name.");
  });

  test("a character no longer matches the name removed from it", async () => {
    const concept = tagging();
    const { tag } = await concept.defineCharacter({
      source: "wikidata-character:Q2", name: "Stark", aliases: ["Shtark"], qualifier: "character",
    });
    await concept.publishCharacter({ tag });
    const matching = async (name: string) =>
      (await concept._characters({ names: [normalizeCharacterName(name)], curatedNames: [] })).matches.map(({ tag }) => tag);
    expect(await matching("Shtark")).toEqual([tag]);

    await concept.removeAlias({ tag, name: "Shtark" });
    expect(await matching("Shtark")).toEqual([]);
    expect(await matching("Stark")).toEqual([tag]);
  });

  test("removing a name from an unknown tag is refused", async () => {
    const error = await refusal(() => tagging().removeAlias({ tag: unknown, name: "Frieren" }));
    expect(error).toBeInstanceOf(TagNotFound);
  });
});

describe("Tagging moves items from one tag to another", () => {
  test("every item with the first tag has the second instead, and an item with both keeps one", async () => {
    const concept = tagging();
    const { tag: from } = await concept.define({ name: "Frieren anime" });
    const { tag: to } = await concept.define({ name: "Frieren" });
    await concept.add({ item: "alice-bio", tag: from });
    await concept.add({ item: "bob-bio", tag: from });
    await concept.add({ item: "bob-bio", tag: to });
    await concept.add({ item: "cleo-bio", tag: to });

    expect(await concept.retag({ from, to })).toEqual({ from, to });
    expect(await concept._itemsWith({ tag: to })).toEqual([{ item: "alice-bio" }, { item: "bob-bio" }, { item: "cleo-bio" }]);
    expect(await concept._itemsWith({ tag: from })).toEqual([]);
    expect(await concept._tagsOf({ item: "bob-bio" })).toEqual([{ tag: to, name: "Frieren" }]);
  });

  test("a favorite stays a favorite on the tag it moves to", async () => {
    const concept = tagging();
    const { tag: from } = await concept.define({ name: "Frieren anime" });
    const { tag: to } = await concept.define({ name: "Frieren" });
    await concept.add({ item: "alice-bio", tag: from });
    await concept.setFavorite({ item: "alice-bio", tag: from, favorite: true });
    // Bob has both tags, and only the one that moves is a favorite.
    await concept.add({ item: "bob-bio", tag: from });
    await concept.add({ item: "bob-bio", tag: to });
    await concept.setFavorite({ item: "bob-bio", tag: from, favorite: true });

    await concept.retag({ from, to });
    expect(await concept._cardTagsOf({ item: "alice-bio" })).toEqual([{ tag: to, name: "Frieren", zhName: null, picture: null, favorite: true, artwork: null }]);
    expect(await concept._cardTagsOf({ item: "bob-bio" })).toEqual([{ tag: to, name: "Frieren", zhName: null, picture: null, favorite: true, artwork: null }]);
  });

  test("a chosen artwork moves with the tag, to a sourced or hand-made tag, and never replaces one already chosen", async () => {
    const concept = tagging();
    const artwork = (title: string) => ({
      title: `File:${title}.jpg`,
      picture: { url: `https://upload.wikimedia.org/${title}.jpg`, sourceUrl: `https://commons.wikimedia.org/wiki/File:${title}.jpg`, credit: "Someone" },
    });
    const { tag: from } = await concept.defineSourced({ source: "wikidata:Q11", name: "Sousou no Frieren", aliases: [], qualifier: "" });
    const { tag: to } = await concept.defineSourced({ source: "wikidata:Q12", name: "Frieren", aliases: [], qualifier: "" });
    // Alice chose artwork only on the tag that moves; Bob chose artwork on both.
    await concept.add({ item: "alice-bio", tag: from });
    await concept.setArtwork({ item: "alice-bio", tag: from, artwork: artwork("alice") });
    await concept.add({ item: "bob-bio", tag: from });
    await concept.setArtwork({ item: "bob-bio", tag: from, artwork: artwork("bob-old") });
    await concept.add({ item: "bob-bio", tag: to });
    await concept.setArtwork({ item: "bob-bio", tag: to, artwork: artwork("bob-kept") });

    await concept.retag({ from, to });
    expect((await concept._cardTagsOf({ item: "alice-bio" })).map(row => row.artwork)).toEqual([artwork("alice")]);
    expect((await concept._cardTagsOf({ item: "bob-bio" })).map(row => row.artwork)).toEqual([artwork("bob-kept")]);

    // A hand-made tag, such as a built-in one, carries artwork too, so a merge into one keeps each item's choice.
    const { tag: made } = await concept.define({ name: "Frieren (hand-made)" });
    await concept.retag({ from: to, to: made });
    expect(await concept._cardTagsOf({ item: "alice-bio" })).toEqual([{ tag: made, name: "Frieren (hand-made)", zhName: null, picture: null, favorite: false, artwork: artwork("alice") }]);
    expect(await concept._cardTagsOf({ item: "bob-bio" })).toEqual([{ tag: made, name: "Frieren (hand-made)", zhName: null, picture: null, favorite: false, artwork: artwork("bob-kept") }]);
    // Artwork still needs the tag on the item.
    await expect(concept.setArtwork({ item: "carol-bio", tag: made, artwork: artwork("carol") })).rejects.toThrow("Choose a tag attached to this bio.");
  });

  test("moving to a tag that does not exist is refused and moves nothing; moving to itself changes nothing", async () => {
    const concept = tagging();
    const { tag } = await concept.define({ name: "Frieren" });
    await concept.add({ item: "alice-bio", tag });
    expect(await refusal(() => concept.retag({ from: tag, to: unknown }))).toBeInstanceOf(TagNotFound);
    expect(await concept.retag({ from: tag, to: tag })).toEqual({ from: tag, to: tag });
    expect(await concept._itemsWith({ tag })).toEqual([{ item: "alice-bio" }]);
  });
});

describe("Tagging lists every tag for moderators", () => {
  test("each visible tag comes with its other names, source, qualifier, and how many items have it", async () => {
    const concept = new TaggingConcept<string>(database(), "Tagging", () => "hand-made");
    const { tag: made } = await concept.define({ name: "Sketch swaps" });
    const { tag: imported } = await concept.defineSourced({
      source: "wikidata:Q3", name: "Dungeon Meshi", aliases: ["Delicious in Dungeon"], qualifier: "  2024 anime  ",
    });
    const { tag: pending } = await concept.defineCharacter({
      source: "wikidata-character:Q4", name: "Marcille", aliases: [], qualifier: "character",
    });
    await concept.add({ item: "alice-bio", tag: imported });
    await concept.add({ item: "bob-bio", tag: imported });
    await concept.add({ item: "bob-bio", tag: made });

    expect(await concept._catalog({})).toEqual({
      tags: [
        { tag: made, name: "Sketch swaps", aliases: [], source: null, qualifier: null, uses: 1 },
        { tag: imported, name: "Dungeon Meshi", aliases: ["Delicious in Dungeon"], source: "wikidata:Q3", qualifier: "2024 anime", uses: 2 },
      ],
    });
    // A character waiting to be published is not listed until it is. The list is in identity order.
    await concept.publishCharacter({ tag: pending });
    expect((await concept._catalog({})).tags.map(({ tag }) => tag)).toEqual([made, pending, imported]);
  });
});
