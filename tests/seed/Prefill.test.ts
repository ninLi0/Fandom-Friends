/**
 * The prefilled fandoms and characters: the loader in src/seed/prefill.ts, on a small fixture and never the network,
 * and the committed data file src/seed/prefilled-fandoms.json, checked as plain data.
 */
import { describe, expect, test } from "bun:test";
import type { FandomCandidate, FandomCatalog } from "../../src/catalog/wikidata.ts";
import { sourcedTagId } from "../../src/concepts/Tagging/Tagging.ts";
import { applyPrefill, prefillVersion, readPrefill, type PrefillData } from "../../src/seed/prefill.ts";
import { startApp } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const quiet = { log: () => {}, warn: () => {} };

function fixture(extra: Partial<Pick<PrefillData, "fandoms" | "characters">> = {}): PrefillData {
  const fandoms = [
    { title: "Haikyu!!", source: "wikidata:Q1", name: "Haikyu!!", aliases: ["ハイキュー!!"], qualifier: "Manga series, 2012", picture: null },
    { title: "Blue Lock", source: "wikidata:Q2", name: "Blue Lock", aliases: ["ブルーロック"], qualifier: "Manga series, 2018", picture: null },
    ...(extra.fandoms ?? []),
  ];
  const characters = [
    { fandom: "wikidata:Q1", source: "wikidata-character:Q11", name: "Shoyo Hinata", aliases: ["日向翔陽"], qualifier: "character" },
    { fandom: "wikidata:Q1", source: "wikidata-character:Q12", name: "Tobio Kageyama", aliases: ["影山飛雄"], qualifier: "character" },
    { fandom: "wikidata:Q2", source: "wikidata-character:Q21", name: "Yoichi Isagi", aliases: ["潔世一"], qualifier: "character" },
    ...(extra.characters ?? []),
  ];
  return { version: prefillVersion({ fandoms, characters }), fandoms, characters };
}

async function suggested(app: Awaited<ReturnType<typeof startApp>>, text: string) {
  return (await app.visitor("/tags/suggest", { text, limit: 10 })).body.tags as { tag: string; name: string; main: string; mainName: string }[];
}

describe("the loader", () => {
  test("adds the fandoms and characters, under their fandoms, and a second run adds nothing", async () => {
    const app = await startApp(database());
    const data = fixture();
    const first = await applyPrefill(database(), app.runtime.instances, data, quiet);
    expect(first).toEqual({ alreadyLoaded: false, fandomsAdded: 2, charactersAdded: 3, placementsAdded: 0, skipped: 0 });

    expect(await suggested(app, "Hinata")).toEqual([{ tag: sourcedTagId("wikidata-character:Q11"), name: "Shoyo Hinata", main: sourcedTagId("wikidata-character:Q11"), mainName: "Shoyo Hinata" }]);
    expect((await suggested(app, "ハイキュー")).map(({ mainName }) => mainName)).toEqual(["Haikyu!!"]);
    const details = await app.visitor("/tags/details", { tag: sourcedTagId("wikidata-character:Q12") });
    expect(details.body.parents).toEqual([{ tag: sourcedTagId("wikidata:Q1"), name: "Haikyu!!" }]);

    // Clearing the marker makes the next run walk the whole file again: it still adds nothing.
    await database().collection("host.seed").deleteMany({});
    expect(await applyPrefill(database(), app.runtime.instances, data, quiet)).toEqual({ alreadyLoaded: false, fandomsAdded: 0, charactersAdded: 0, placementsAdded: 0, skipped: 0 });
    expect(await database().collection("tagging.tags").countDocuments({ _id: { $regex: "^source:" } } as never)).toBe(5);
    expect(await database().collection("grouping.placed").countDocuments({ item: { $regex: "^source:" } })).toBe(3);
  });

  test("logs and skips an entry a concept refuses, and goes on with the rest", async () => {
    const app = await startApp(database());
    const warnings: string[] = [];
    // A character whose source is a fandom's: Tagging refuses it, as it would refuse that import by hand.
    const data = fixture({
      characters: [
        { fandom: "wikidata:Q2", source: "wikidata:Q1", name: "Not a character", aliases: [], qualifier: "character" },
        { fandom: "wikidata:Q9", source: "wikidata-character:Q91", name: "Orphan", aliases: [], qualifier: "character" },
        { fandom: "wikidata:Q2", source: "wikidata-character:Q22", name: "Meguru Bachira", aliases: [], qualifier: "character" },
      ],
    });
    const report = await applyPrefill(database(), app.runtime.instances, data, { log: () => {}, warn: (line: string) => warnings.push(line) });
    expect(report).toEqual({ alreadyLoaded: false, fandomsAdded: 2, charactersAdded: 4, placementsAdded: 0, skipped: 2 });
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain("Not a character");
    expect(warnings[1]).toContain("Orphan");
    expect((await suggested(app, "Bachira")).map(({ name }) => name)).toEqual(["Meguru Bachira"]);
    // A refusal is not worth retrying at every start, so the version still counts as loaded.
    expect((await applyPrefill(database(), app.runtime.instances, data, quiet)).alreadyLoaded).toBe(true);
  });

  test("is applied once per version of the data file", async () => {
    const app = await startApp(database());
    const data = fixture();
    await applyPrefill(database(), app.runtime.instances, data, quiet);
    await app.runtime.instances.Tagging.retire({ tag: sourcedTagId("wikidata-character:Q21") });

    // The same version is not walked again, so the retired tag stays retired.
    expect(await applyPrefill(database(), app.runtime.instances, data, quiet)).toEqual({ alreadyLoaded: true, fandomsAdded: 0, charactersAdded: 0, placementsAdded: 0, skipped: 0 });
    expect(await suggested(app, "Isagi")).toEqual([]);

    // A new version is walked, and adds only what is missing.
    const next = fixture({ characters: [{ fandom: "wikidata:Q2", source: "wikidata-character:Q23", name: "Rin Itoshi", aliases: [], qualifier: "character" }] });
    expect(next.version).not.toBe(data.version);
    expect(await applyPrefill(database(), app.runtime.instances, next, quiet)).toEqual({ alreadyLoaded: false, fandomsAdded: 0, charactersAdded: 2, placementsAdded: 0, skipped: 0 });
    expect((await suggested(app, "Isagi")).map(({ name }) => name)).toEqual(["Yoichi Isagi"]);
  });

  test("a character listed under two fandoms is one tag under both, and a new version adds a fandom to an existing character", async () => {
    const app = await startApp(database());
    const shared = { source: "wikidata-character:Q11", name: "Shoyo Hinata", aliases: ["日向翔陽"], qualifier: "character" };
    const data = fixture({ characters: [{ ...shared, fandom: "wikidata:Q2" }] });
    expect(await applyPrefill(database(), app.runtime.instances, data, quiet)).toEqual({ alreadyLoaded: false, fandomsAdded: 2, charactersAdded: 3, placementsAdded: 1, skipped: 0 });
    const parents = async (source: string) => ((await app.visitor("/tags/details", { tag: sourcedTagId(source) })).body.parents as { tag: string }[]).map(({ tag }) => tag).sort();
    expect(await parents(shared.source)).toEqual([sourcedTagId("wikidata:Q1"), sourcedTagId("wikidata:Q2")]);
    expect((await suggested(app, "Hinata")).map(({ main }) => main)).toEqual([sourcedTagId(shared.source)]);

    // A later version lists Kageyama under the second fandom too: he is placed there, and nothing else is added.
    const next = fixture({ characters: [{ ...shared, fandom: "wikidata:Q2" }, { fandom: "wikidata:Q2", source: "wikidata-character:Q12", name: "Tobio Kageyama", aliases: ["影山飛雄"], qualifier: "character" }] });
    expect(await applyPrefill(database(), app.runtime.instances, next, quiet)).toEqual({ alreadyLoaded: false, fandomsAdded: 0, charactersAdded: 0, placementsAdded: 1, skipped: 0 });
    expect(await parents("wikidata-character:Q12")).toEqual([sourcedTagId("wikidata:Q1"), sourcedTagId("wikidata:Q2")]);
    await database().collection("host.seed").deleteMany({});
    expect(await applyPrefill(database(), app.runtime.instances, next, quiet)).toEqual({ alreadyLoaded: false, fandomsAdded: 0, charactersAdded: 0, placementsAdded: 0, skipped: 0 });
  });

  test("a second character with a taken name gets its fandom as the suffix, and one named like its fandom gets \"character\"", async () => {
    const app = await startApp(database());
    const data = fixture({
      fandoms: [
        { title: "Death Note", source: "wikidata:Q3", name: "Death Note", aliases: [], qualifier: "Manga series, 2003", picture: null },
        { title: "Re:Zero", source: "wikidata:Q4", name: "Re:Zero", aliases: [], qualifier: "Light novel series", picture: null },
        { title: "Inuyasha", source: "wikidata:Q5", name: "Inuyasha", aliases: [], qualifier: "Manga series, 1996", picture: null },
      ],
      characters: [
        { fandom: "wikidata:Q3", source: "wikidata-character:Q31", name: "Rem", aliases: [], qualifier: "character" },
        { fandom: "wikidata:Q4", source: "wikidata-character:Q41", name: "Rem", aliases: ["レム"], qualifier: "character" },
        { fandom: "wikidata:Q5", source: "wikidata-character:Q51", name: "Inuyasha", aliases: [], qualifier: "character" },
      ],
    });
    await applyPrefill(database(), app.runtime.instances, data, quiet);
    const named = async (source: string) => (await app.runtime.instances.Tagging._get({ tag: sourcedTagId(source) }))[0]?.name;
    expect(await named("wikidata-character:Q31")).toBe("Rem");
    expect(await named("wikidata-character:Q41")).toBe("Rem (Re:Zero)");
    expect(await named("wikidata-character:Q51")).toBe("Inuyasha (character)");
    expect((await suggested(app, "レム")).map(({ mainName }) => mainName)).toEqual(["Rem (Re:Zero)"]);
  });

  test("a prefilled fandom and character are the tags a later import of the same entries reuses", async () => {
    const fandom: FandomCandidate = { id: "Q1", name: "Haikyu!!", description: "Japanese manga series", aliases: ["ハイキュー!!"], qualifier: "Manga series, 2012", kind: "fandom" };
    const hinata: FandomCandidate = { id: "Q11", name: "Shoyo Hinata", description: "character from Haikyu!!", aliases: ["日向翔陽"], kind: "character" };
    const fandomCatalog: FandomCatalog = {
      async search() { return [fandom, hinata]; },
      async get(id) { return [fandom, hinata].find((entry) => entry.id === id); },
    };
    const app = await startApp(database(), { fandomCatalog });
    await applyPrefill(database(), app.runtime.instances, fixture(), quiet);
    const tags = () => database().collection("tagging.tags").countDocuments();
    const before = await tags();

    const alice = await app.person("alice");
    const added = await alice("/fandoms/add", { id: "Q1" });
    expect(added.status).toBe(200);
    expect(added.body.tag).toEqual({ tag: sourcedTagId("wikidata:Q1"), name: "Haikyu!!", main: sourcedTagId("wikidata:Q1"), mainName: "Haikyu!!" });
    const character = await alice("/characters/add", { id: "Q11", fandomTag: sourcedTagId("wikidata:Q1") });
    expect(character.status).toBe(200);
    expect(character.body).toEqual({
      tag: { tag: sourcedTagId("wikidata-character:Q11"), name: "Shoyo Hinata", main: sourcedTagId("wikidata-character:Q11"), mainName: "Shoyo Hinata" },
      fandomTag: sourcedTagId("wikidata:Q1"),
    });
    expect(await tags()).toBe(before);
  });
});

describe("the committed data file", () => {
  test("is well formed: required fields, unique fandoms and character-fandom pairs, one set of names per character, every character under a fandom in the file", async () => {
    const data = await readPrefill();
    expect(data.version).toBe(prefillVersion(data));
    expect(data.fandoms.length).toBeGreaterThan(0);
    const named = (entry: { name: unknown; aliases: unknown; qualifier: unknown }) =>
      typeof entry.name === "string" && entry.name.trim().length > 0 && entry.name.length <= 200 &&
      Array.isArray(entry.aliases) && entry.aliases.every((alias) => typeof alias === "string" && alias.trim().length > 0) &&
      typeof entry.qualifier === "string" && entry.qualifier.length > 0;

    for (const fandom of data.fandoms) {
      expect(fandom.source).toMatch(/^wikidata:Q[1-9][0-9]*$/u);
      expect(typeof fandom.title).toBe("string");
      expect(named(fandom)).toBe(true);
      if (fandom.picture !== null) expect(fandom.picture.url).toStartWith("https://");
    }
    const fandomSources = new Set(data.fandoms.map(({ source }) => source));
    for (const character of data.characters) {
      expect(character.source).toMatch(/^wikidata-character:Q[1-9][0-9]*$/u);
      expect(character.qualifier).toBe("character");
      expect(named(character)).toBe(true);
      expect(fandomSources.has(character.fandom)).toBe(true);
    }
    expect(fandomSources.size).toBe(data.fandoms.length);
    const pairs = data.characters.map(({ fandom, source }) => `${fandom} ${source}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    const namesOf = new Map<string, string>();
    for (const { source, name, aliases, qualifier } of data.characters) {
      const names = JSON.stringify([name, aliases, qualifier]);
      expect(namesOf.get(source) ?? names).toBe(names);
      namesOf.set(source, names);
      expect(fandomSources.has(source)).toBe(false);
    }
  });
});
