/**
 * The pure calculations over the tag list: the moderators' page, what a review reads, and which findings can
 * become suggestions. Each takes the three bulk reads as plain data, so no database is needed.
 */
import { describe, expect, test } from "bun:test";
import type { Tag } from "../../src/concepts/Tagging/Tagging.ts";
import {
  type CatalogTag,
  entriesPerRun,
  type Link,
  type Placement,
  proposalCheck,
  reviewVocabulary,
  tagPageSize,
  tagReviewList,
} from "../../src/moderation/vocabulary.ts";

const t = (id: string) => id as Tag;

function tag(id: string, name: string, more: Partial<CatalogTag> = {}): CatalogTag {
  return { tag: t(id), name, aliases: [], source: null, qualifier: null, uses: 0, ...more };
}
const under = (item: string, parent: string): Placement => ({ item: t(item), parent: t(parent) });
const linked = (item: string, canonical: string): Link => ({ item: t(item), canonical: t(canonical) });

/** A small list with one tag of every kind. */
const tags: CatalogTag[] = [
  tag("frieren", "Frieren", { aliases: ["Frieren: Beyond Journey's End"], uses: 3 }),
  tag("sousou", "Sousou no Frieren", { uses: 2 }),
  tag("fern", "Fern", { uses: 1 }),
  tag("stark", "Stark"),
  tag("fern-stark", "Fern × Stark"),
  tag("interests", "Interests"),
  tag("cooking", "Cooking"),
  tag("baking", "baking"),
  tag("source:wikidata:Q1", "Dungeon Meshi", { source: "wikidata:Q1", qualifier: "2024 anime", aliases: ["Delicious in Dungeon"] }),
  tag("source:wikidata-character:Q2", "Marcille", { source: "wikidata-character:Q2", qualifier: "character" }),
  tag("source:pairing:Q2+Q3", "Marcille × Laios", { source: "pairing:Q2+Q3" }),
];
// Fern is placed under Frieren's other name, which counts as Frieren.
const placements: Placement[] = [
  under("fern", "sousou"), under("stark", "frieren"), under("fern-stark", "fern"), under("fern-stark", "stark"),
  under("cooking", "interests"), under("baking", "cooking"), under("source:wikidata-character:Q2", "source:wikidata:Q1"),
  under("fern", "gone"), under("gone", "frieren"),
];
const links: Link[] = [linked("sousou", "frieren"), linked("gone-alias", "frieren")];

function listAll(text = "", offset = 0) {
  return tagReviewList({ tags, placements, links, text, offset });
}
const listed = (name: string) => listAll().tags.find((entry) => entry.name === name)!;

describe("the moderators' tag list", () => {
  test("lists main tags in name order, each with its kind", () => {
    const { tags: page, total, more } = listAll();
    expect(page.map(({ name, kind }) => [name, kind])).toEqual([
      ["baking", "interest"],
      ["Cooking", "interest"],
      ["Dungeon Meshi", "fandom"],
      ["Fern", "character"],
      ["Fern × Stark", "pairing"],
      ["Frieren", "fandom"],
      ["Interests", "interest"],
      ["Marcille", "character"],
      ["Marcille × Laios", "pairing"],
      ["Stark", "character"],
    ]);
    expect(total).toBe(10);
    expect(more).toBe(false);
  });

  test("a hand-built tag under two fandoms is a character in both works; under two characters it is a pairing", () => {
    const works = [tag("lol", "League of Legends"), tag("arcane", "Arcane"), tag("jinx", "Jinx"), tag("vi", "Vi"), tag("jinx-vi", "Jinx/Vi")];
    const kinds = tagReviewList({
      tags: works,
      placements: [under("jinx", "lol"), under("jinx", "arcane"), under("vi", "arcane"), under("jinx-vi", "jinx"), under("jinx-vi", "vi")],
      links: [],
      text: "",
      offset: 0,
    }).tags.map(({ name, kind }) => [name, kind]);
    expect(kinds).toEqual([["Arcane", "fandom"], ["Jinx", "character"], ["Jinx/Vi", "pairing"], ["League of Legends", "fandom"], ["Vi", "character"]]);
  });

  test("a tag shows its other names, parents as main tags, members, origin, and the bios under all its names", () => {
    expect(listed("Frieren")).toEqual({
      tag: t("frieren"),
      name: "Frieren",
      kind: "fandom",
      otherNames: [{ tag: t("sousou"), name: "Sousou no Frieren" }, { tag: null, name: "Frieren: Beyond Journey's End" }],
      parents: [],
      members: 2,
      source: null,
      qualifier: null,
      bios: 5,
    });
    // Placed under an other name, Fern lies under its main tag. A placement naming a tag that is gone is left out.
    expect(listed("Fern").parents).toEqual([{ tag: t("frieren"), name: "Frieren" }]);
    expect(listed("Fern × Stark").parents).toEqual([{ tag: t("fern"), name: "Fern" }, { tag: t("stark"), name: "Stark" }]);
    expect(listed("Dungeon Meshi")).toMatchObject({ source: "wikidata:Q1", qualifier: "2024 anime", members: 1 });
  });

  test("search matches name, other names, source, or qualifier, ignoring case and width", () => {
    const names = (text: string) => listAll(text).tags.map(({ name }) => name);
    expect(names("sousou")).toEqual(["Frieren"]);
    expect(names("ＦＥＲＮ")).toEqual(["Fern", "Fern × Stark"]);
    expect(names("delicious")).toEqual(["Dungeon Meshi"]);
    expect(names("wikidata:q1")).toEqual(["Dungeon Meshi"]);
    expect(names("2024 ANIME")).toEqual(["Dungeon Meshi"]);
    expect(names("no such tag")).toEqual([]);
  });

  test("pages hold 25 tags and say whether more follow", () => {
    const many = Array.from({ length: 30 }, (_, index) => tag(`tag-${index}`, `Tag ${String(index).padStart(2, "0")}`));
    const first = tagReviewList({ tags: many, placements: [], links: [], text: "", offset: 0 });
    expect(first.tags).toHaveLength(tagPageSize);
    expect(first).toMatchObject({ total: 30, offset: 0, more: true });
    const second = tagReviewList({ tags: many, placements: [], links: [], text: "", offset: 25 });
    expect(second.tags.map(({ name }) => name)).toEqual(["Tag 25", "Tag 26", "Tag 27", "Tag 28", "Tag 29"]);
    expect(second).toMatchObject({ total: 30, offset: 25, more: false });
  });
});

describe("what a review reads", () => {
  test("each entry has only its names, kind, parents, source, and qualifier; references are fandoms and parents", () => {
    const { entries, references } = reviewVocabulary({ tags, placements, links, after: null });
    expect(entries.map(({ name }) => name)).toEqual(listAll().tags.map(({ name }) => name));
    expect(entries.find(({ name }) => name === "Frieren")).toEqual({
      subject: t("frieren"),
      key: "frieren\u0000frieren",
      name: "Frieren",
      kind: "fandom",
      otherNames: ["Sousou no Frieren", "Frieren: Beyond Journey's End"],
      parents: [],
      source: null,
      qualifier: null,
    });
    // Fandoms, the top-level interest, and parents are listed even though this run reviews them too:
    // the reviewer gets the run in batches and sees only one batch's entries at a time.
    expect(references.map(({ name, kind }) => [name, kind])).toEqual([
      ["Cooking", "interest"], ["Dungeon Meshi", "fandom"], ["Fern", "character"], ["Frieren", "fandom"],
      ["Interests", "interest"], ["Stark", "character"],
    ]);
  });

  test("a run reads at most 600 tags after where the last one stopped, then starts over", () => {
    const many = Array.from({ length: entriesPerRun + 5 }, (_, index) => tag(`tag-${index}`, `Tag ${String(index).padStart(3, "0")}`));
    const first = reviewVocabulary({ tags: many, placements: [], links: [], after: null });
    expect(first.entries).toHaveLength(entriesPerRun);
    const next = reviewVocabulary({ tags: many, placements: [], links: [], after: first.entries.at(-1)!.key });
    expect(next.entries.map(({ name }) => name)).toEqual(["Tag 600", "Tag 601", "Tag 602", "Tag 603", "Tag 604"]);
    // Every fandom is a reference a finding may point to, in this run or not.
    expect(next.references).toHaveLength(many.length);
    const again = reviewVocabulary({ tags: many, placements: [], links: [], after: next.entries.at(-1)!.key });
    expect(again.entries[0]!.name).toBe("Tag 000");
  });

  test("references are the fandoms, top-level interests, and parents, in the run or not, and nothing else", () => {
    const list = [
      tag("zelda", "Zelda"), tag("link", "Link"), tag("hyrule", "Hyrule"),
      tag("interests", "Interests"), tag("cooking", "Cooking"), tag("aang", "Aang"),
    ];
    const { entries, references } = reviewVocabulary({
      tags: list,
      placements: [under("link", "hyrule"), under("cooking", "interests"), under("aang", "avatar-gone")],
      links: [],
      after: "interests\u0000interests",
    });
    expect(entries.map(({ name }) => name)).toEqual(["Link", "Zelda"]);
    // Hyrule is Link's parent, and a fandom; Interests is a top-level interest. Cooking lies under Interests and
    // Aang is a fandom here only because its parent is gone, so it is listed as one. Zelda is a fandom this run
    // reviews, and is listed as well. Link and Cooking lie under something and are nobody's parent.
    expect(references.map(({ name, kind }) => [name, kind])).toEqual([
      ["Aang", "fandom"], ["Hyrule", "fandom"], ["Interests", "interest"], ["Zelda", "fandom"],
    ]);
  });
});

describe("which findings can become suggestions", () => {
  const check = (kind: string, subject: string, other: string | null = null, value: string | null = null, reason = "A reason.") =>
    proposalCheck({ kind, subject: t(subject), other: other === null ? null : t(other), value, reason, tags, placements, links }).valid;

  test("a merge needs two different main tags of one kind", () => {
    expect(check("merge", "stark", "fern")).toBe(true);
    expect(check("merge", "fern", "fern")).toBe(false);
    expect(check("merge", "sousou", "frieren")).toBe(false); // already another name
    expect(check("merge", "fern", "frieren")).toBe(false); // a character and a fandom
    expect(check("merge", "fern", null)).toBe(false);
    expect(check("merge", "stark", "fern", "text")).toBe(false);
  });

  test("another name must be new to every tag", () => {
    expect(check("name", "frieren", null, "Frieren Anime")).toBe(true);
    expect(check("name", "frieren", null, "sousou no frieren")).toBe(false); // a linked tag's name
    expect(check("name", "frieren", null, "FRIEREN: BEYOND JOURNEY'S END")).toBe(false); // already stored on it
    expect(check("name", "fern", null, "Stark")).toBe(false); // another tag's name
    expect(check("name", "sousou", null, "Frieren Anime")).toBe(false); // not a main tag
    expect(check("name", "frieren", null, " ")).toBe(false);
    expect(check("name", "frieren", null, "n".repeat(65))).toBe(false);
  });

  test("a move gives a tag that is not a pairing a different only parent, which does not lie under it", () => {
    expect(check("move", "fern", "source:wikidata:Q1")).toBe(true);
    expect(check("move", "source:wikidata:Q1", "frieren")).toBe(true); // a tag with no parent
    expect(check("move", "fern", "frieren")).toBe(false); // already its only parent
    expect(check("move", "fern-stark", "frieren")).toBe(false); // a pairing
    expect(check("move", "frieren", "fern")).toBe(false); // Fern lies under Frieren
    expect(check("move", "fern", "sousou")).toBe(false); // not a main tag
    expect(check("move", "fern", "fern")).toBe(false);
  });

  test("a place gives a tag that is not a pairing one more parent, which it is not under yet and which is not under it", () => {
    expect(check("place", "fern", "source:wikidata:Q1")).toBe(true); // Fern keeps Frieren and also goes under Dungeon Meshi
    expect(check("place", "source:wikidata-character:Q2", "frieren")).toBe(true); // an imported character
    expect(check("place", "fern", "frieren")).toBe(false); // already under it
    expect(check("place", "baking", "interests")).toBe(false); // already under it, through Cooking
    expect(check("place", "fern-stark", "frieren")).toBe(false); // a pairing
    expect(check("place", "frieren", "fern")).toBe(false); // Fern lies under Frieren: a loop
    expect(check("place", "fern", "sousou")).toBe(false); // not a main tag
    expect(check("place", "sousou", "source:wikidata:Q1")).toBe(false); // another name is placed through its main tag
    expect(check("place", "fern", "fern")).toBe(false);
    expect(check("place", "fern", null)).toBe(false);
    expect(check("place", "fern", "source:wikidata:Q1", "text")).toBe(false);
  });

  test("a rename gives a different acceptable name that no other tag has", () => {
    expect(check("rename", "baking", null, "Baking")).toBe(true); // capitalization fixed
    expect(check("rename", "baking", null, "baking")).toBe(false); // no change
    expect(check("rename", "baking", null, "COOKING")).toBe(false); // another tag's name
    expect(check("rename", "baking", null, "")).toBe(false);
    expect(check("rename", "baking", "cooking", "Baking")).toBe(false);
  });

  test("a retirement needs a known tag with no main tag under it, and nothing else", () => {
    expect(check("retire", "sousou")).toBe(true);
    expect(check("retire", "fern-stark")).toBe(true);
    // Fern/Stark lies under Fern, and Stark under Frieren: the server refuses to retire either.
    expect(check("retire", "fern")).toBe(false);
    expect(check("retire", "frieren")).toBe(false);
    expect(check("retire", "unknown")).toBe(false);
    expect(check("retire", "fern", "frieren")).toBe(false);
  });

  test("an unknown kind, or a reason that is blank or too long, is never valid", () => {
    expect(check("delete", "fern")).toBe(false);
    expect(check("retire", "fern", null, null, "  ")).toBe(false);
    expect(check("retire", "fern", null, null, "r".repeat(301))).toBe(false);
  });
});
