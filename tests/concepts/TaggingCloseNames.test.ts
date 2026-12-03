import { describe, expect, test } from "bun:test";
import { TaggingConcept, type Tag } from "../../src/concepts/Tagging/Tagging.ts";
import { tags as starterTags } from "../../src/seed/vocabulary.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

/** Tag identities come out in the order given, so a test can name them. */
function tagging(...identities: string[]) {
  const fresh = identities.length === 0 ? undefined : () => {
    const next = identities.shift();
    if (next === undefined) throw new Error("No identity remains.");
    return next;
  };
  return new TaggingConcept<string>(database(), "Tagging", fresh);
}

/** A concept holding every name of the starter list, each as its own tag, as the loader saves them. */
async function starterList() {
  const concept = tagging();
  for (const { name, alsoCalled = [] } of starterTags) {
    for (const each of [name, ...alsoCalled]) await concept.define({ name: each });
  }
  return concept;
}

/** The names suggested for this text with the editor's limit, in the order answered. */
async function suggested(concept: TaggingConcept<string>, text: string, limit = 24): Promise<string[]> {
  return (await concept._suggest({ text, limit })).map(({ name }) => name);
}

describe("close matches in tag suggestions", () => {
  test("a typo, two swapped letters, a missing accent, or other spacing still finds a starter tag", async () => {
    const concept = await starterList();
    const frieren = ["Frieren", "Frieren (character)", "Frieren: Beyond Journey's End", "Sousou no Frieren"];

    expect(await suggested(concept, "freiren")).toEqual(frieren);
    expect(await suggested(concept, "frieran")).toEqual(frieren);
    // "Ubel" is Übel's other name and contains the text; Übel itself follows as a close match.
    expect(await suggested(concept, "ubel")).toEqual(["Ubel", "Übel"]);
    expect(await suggested(concept, "himel")).toEqual(["Himmel"]);
    expect(await suggested(concept, "sketchswaps")).toEqual(["Sketch swaps"]);
    expect(await suggested(concept, "sketch swap")).toEqual(["Sketch swaps"]);
    expect(await suggested(concept, "Sketch-Swaps!")).toEqual(["Sketch swaps"]);
    expect(await suggested(concept, "sousou no freiren")).toEqual(["Sousou no Frieren"]);
  });

  test("other names still match as before: romanized, native, and a short other name", async () => {
    const concept = await starterList();

    expect(await suggested(concept, "fanfic")).toEqual(["Fanfic", "Fanfiction"]);
    expect(await suggested(concept, "ユーベル")).toEqual(["ユーベル"]);
    expect(await suggested(concept, "葬送")).toEqual(["葬送のフリーレン"]);
    expect(await suggested(concept, "Übel")).toEqual(["Übel", "Ubel"]);
  });

  test("an imported tag is found by a close spelling of its other name, answered with that name", async () => {
    const concept = tagging();
    const { tag } = await concept.defineSourced({
      source: "wikidata:Q177499", name: "Gandalf", aliases: ["Mithrandir", "ガンダルフ"], qualifier: "character",
    });

    expect(await concept._suggest({ text: "mithrandr", limit: 10 })).toEqual([{ tag, name: "Mithrandir" }]);
    expect(await concept._suggest({ text: "gandlaf", limit: 10 })).toEqual([{ tag, name: "Gandalf" }]);
    expect(await concept._suggest({ text: "ガンダルフ", limit: 10 })).toEqual([{ tag, name: "ガンダルフ" }]);
  });

  test("a tag's own name answers when it is as close as its closest other name", async () => {
    const concept = tagging();
    const { tag } = await concept.defineSourced({
      source: "wikidata:Q2387583", name: "Monkey D. Luffy", aliases: ["Lucy", "Luffy"], qualifier: "character",
    });

    expect(await concept._suggest({ text: "lufy", limit: 10 })).toEqual([{ tag, name: "Monkey D. Luffy" }]);
    // An other name that is strictly closer still answers.
    expect(await concept._suggest({ text: "lucyy", limit: 10 })).toEqual([{ tag, name: "Lucy" }]);
  });

  test("exact, prefix, and contains matches keep their places, and close matches only fill what is left", async () => {
    const concept = tagging("zine", "club", "fern", "fren", "ferm");
    await concept.define({ name: "A Fern zine" });
    await concept.define({ name: "Fern club" });
    await concept.define({ name: "Fern" });
    await concept.define({ name: "Fren" });
    await concept.define({ name: "Ferm" });

    expect(await concept._suggest({ text: "fern", limit: 10 })).toEqual([
      { tag: "fern" as Tag, name: "Fern" },
      { tag: "club" as Tag, name: "Fern club" },
      { tag: "zine" as Tag, name: "A Fern zine" },
      { tag: "ferm" as Tag, name: "Ferm" },
      { tag: "fren" as Tag, name: "Fren" },
    ]);
    // With no place left, nothing close is added.
    expect(await suggested(concept, "fern", 3)).toEqual(["Fern", "Fern club", "A Fern zine"]);
    expect(await suggested(concept, "fern", 4)).toEqual(["Fern", "Fern club", "A Fern zine", "Ferm"]);
    // Without a limit, the answer is the contains matches by name, as before.
    expect((await concept._suggest({ text: "fern" })).map(({ name }) => name)).toEqual(["A Fern zine", "Fern", "Fern club"]);
    expect(await concept._suggest({ text: "freiren" })).toEqual([]);
  });

  test("closer names come first: fewer edits, then a whole word, then the start of the name", async () => {
    const concept = tagging();
    for (const name of ["Himmelbaum", "Himmelblau", "Frierenhaus", "Sousou no Frieren", "Frieren"]) await concept.define({ name });

    // No edit (only the space differs) before two edits.
    expect(await suggested(concept, "himmel blau")).toEqual(["Himmelblau", "Himmelbaum"]);
    // One edit each: whole words first, the one starting the name first among them, then partway into a word.
    expect(await suggested(concept, "frieran")).toEqual(["Frieren", "Sousou no Frieren", "Frierenhaus"]);
  });

  test("one or two letters find only what contains them, and three letters allow no typo", async () => {
    const concept = tagging();
    for (const name of ["Übel", "Himmel", "Fern"]) await concept.define({ name });

    expect(await suggested(concept, "ub")).toEqual([]);
    expect(await suggested(concept, "u b e")).toEqual(["Übel"]);
    expect(await suggested(concept, "ube")).toEqual(["Übel"]);
    expect(await suggested(concept, "hm")).toEqual([]);
    expect(await suggested(concept, "him")).toEqual(["Himmel"]);
    expect(await suggested(concept, "hmi")).toEqual([]);
    expect(await suggested(concept, "fen")).toEqual([]);
    expect(await suggested(concept, "f.r")).toEqual([]);
  });

  test("a short word does not drag in unrelated tags", async () => {
    const concept = await starterList();
    for (const name of ["Animal Crossing", "Himeko", "Fernando", "Edits and AMVs"]) {
      if ((await concept._suggest({ text: name, limit: 1 })).length === 0) await concept.define({ name });
    }

    expect(await suggested(concept, "anime")).toEqual([]);
    expect(await suggested(concept, "land")).toEqual(["Land"]);
    expect(await suggested(concept, "himel")).toEqual(["Himmel"]);
    expect(await suggested(concept, "fren")).toEqual(["Fern"]);
    expect(await suggested(concept, "sien")).toEqual(["Sein"]);
    expect(await suggested(concept, "zzz")).toEqual([]);
    expect(await suggested(concept, "abcd")).toEqual([]);
    expect(await suggested(concept, "canne")).toEqual([]);
  });
});
