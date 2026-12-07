/**
 * The prefilled fandoms and characters: the loader in src/seed/prefill.ts, on a small fixture and never the network,
 * and the committed data file src/seed/prefilled-fandoms.json, checked as plain data.
 */
import { describe, expect, test } from "bun:test";
import { backfillChineseLabels, backfillPairingLabels } from "../../src/seed/chinese-labels.ts";
import type { FandomCandidate, FandomCatalog } from "../../src/catalog/wikidata.ts";
import { sourcedTagId } from "../../src/concepts/Tagging/Tagging.ts";
import { applyPrefill, prefillInBackground, prefillVersion, readPrefill, type PrefillData } from "../../src/seed/prefill.ts";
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
  return (await app.visitor("/tags/suggest", { text, limit: 10 })).body.tags as { tag: string; name: string; main: string; mainName: string; zhName: string | null }[];
}

describe("the loader", () => {
  test("adds the fandoms and characters, under their fandoms, and a second run adds nothing", async () => {
    const app = await startApp(database());
    const data = fixture();
    const first = await applyPrefill(database(), app.runtime.instances, data, quiet);
    expect(first).toEqual({ alreadyLoaded: false, fandomsAdded: 2, charactersAdded: 3, placementsAdded: 0, skipped: 0 });

    expect(await suggested(app, "Hinata")).toEqual([{ tag: sourcedTagId("wikidata-character:Q11"), name: "Shoyo Hinata", main: sourcedTagId("wikidata-character:Q11"), mainName: "Shoyo Hinata", zhName: null }]);
    expect((await suggested(app, "ハイキュー")).map(({ mainName }) => mainName)).toEqual(["Haikyu!!"]);
    const details = await app.visitor("/tags/details", { tag: sourcedTagId("wikidata-character:Q12") });
    expect(details.body.parents).toEqual([{ tag: sourcedTagId("wikidata:Q1"), name: "Haikyu!!", zhName: null }]);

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

  test("a fresh installation fills bundled tags without requesting any Wikidata labels", async () => {
    const app = await startApp(database());
    let requests = 0;
    await prefillInBackground(database(), app.runtime.instances, quiet, {
      load: async () => fixture(),
      lookup: async () => { requests++; return new Map(); },
    });
    expect(requests).toBe(0);
    expect(await database().collection<{ _id: string }>("host.seed").findOne({ _id: "chinese-labels-v1" })).not.toBeNull();
    expect(await app.runtime.instances.Tagging._get({ tag: sourcedTagId("wikidata-character:Q11") })).toHaveLength(1);
  });

  test("the startup upgrade retries failed out-of-bundle lookups and labels existing pairings", async () => {
    const db = database();
    const app = await startApp(db);
    const data = fixture();
    await applyPrefill(db, app.runtime.instances, data, quiet);
    const { Tagging, Grouping } = app.runtime.instances;
    await Tagging.defineCharacter({ source: "wikidata-character:Q98", name: "No Chinese label", aliases: [], qualifier: "" });
    const guest = await Tagging.defineCharacter({ source: "wikidata-character:Q99", name: "Guest", aliases: [], qualifier: "" });
    await Tagging.publishCharacter(guest);
    const pairing = await Tagging.define({ name: "Guest/Shoyo Hinata" });
    await Grouping.ensureParents({ item: pairing.tag, parents: [guest.tag, sourcedTagId("wikidata-character:Q11")] });

    const requests: string[][] = [];
    const options = {
      load: async () => data,
      lookup: async (ids: string[]) => {
        requests.push(ids);
        if (requests.length === 1) throw new Error("Temporary network failure");
        return new Map([["Q99", "嘉宾"]]);
      },
    };
    await prefillInBackground(db, app.runtime.instances, quiet, options);
    expect(await Tagging._get(guest)).toEqual([{ name: "Guest", zhName: null }]);
    await prefillInBackground(db, app.runtime.instances, quiet, options);
    expect(await Tagging._get(guest)).toEqual([{ name: "Guest", zhName: "嘉宾" }]);
    expect(await Tagging._get(pairing)).toEqual([{ name: "Guest/Shoyo Hinata", zhName: "嘉宾/Shoyo Hinata" }]);
    await prefillInBackground(db, app.runtime.instances, quiet, options);
    expect(requests).toEqual([["Q98", "Q99"], ["Q98", "Q99"]]);
  });

  test("the backfill uses import IDs and preserves a label added while Wikidata responds", async () => {
    const app = await startApp(database());
    const { Tagging } = app.runtime.instances;
    const first = await Tagging.defineSourced({ source: "wikidata:Q1", name: "First", aliases: [], qualifier: "" });
    const second = await Tagging.defineSourced({ source: "wikidata:Q2", name: "Second", aliases: ["漢字"], qualifier: "" });
    await Tagging.defineSourced({ source: "wikidata:Q3", name: "Third", aliases: [], qualifier: "" });
    const result = await backfillChineseLabels(database(), async (ids) => {
      expect(ids).toEqual(["Q1", "Q2", "Q3"]);
      await Tagging.setChineseLabel({ tag: second.tag, zhName: "已有的译名" });
      return new Map([["Q1", "第一部"], ["Q2", "第二部"]]);
    });
    expect(result).toEqual({ checked: 3, updated: 1 });
    expect(await Tagging._get({ tag: first.tag })).toEqual([{ name: "First", zhName: "第一部" }]);
    expect(await Tagging._get({ tag: second.tag })).toEqual([{ name: "Second", zhName: "已有的译名" }]);
    const retry = await backfillChineseLabels(database(), async (ids) => {
      expect(ids).toEqual(["Q3"]);
      return new Map();
    });
    expect(retry).toEqual({ checked: 1, updated: 0 });
  });

  test("legacy pairing labels follow their own parent IDs and stored order", async () => {
    const app = await startApp(database());
    const { Tagging, Grouping } = app.runtime.instances;
    const first = await Tagging.defineCharacter({ source: "wikidata-character:Q1", name: "First", aliases: [], qualifier: "", zhName: "甲" });
    const second = await Tagging.defineCharacter({ source: "wikidata-character:Q2", name: "Second", aliases: [], qualifier: "" });
    await Tagging.publishCharacter(first);
    await Tagging.publishCharacter(second);
    const pair = await Tagging.define({ name: "Second/First" });
    await Grouping.ensureParents({ item: pair.tag, parents: [first.tag, second.tag] });
    const unrelated = await Tagging.define({ name: "Second/First" });
    const wrong = await Tagging.defineCharacter({ source: "wikidata-character:Q3", name: "Third", aliases: [], qualifier: "", zhName: "丙" });
    await Tagging.publishCharacter(wrong);
    await Grouping.ensureParents({ item: unrelated.tag, parents: [wrong.tag, first.tag] });

    expect(await backfillPairingLabels(database())).toBe(1);
    expect(await Tagging._get(pair)).toEqual([{ name: "Second/First", zhName: "Second/甲" }]);
    expect(await Tagging._get(unrelated)).toEqual([{ name: "Second/First", zhName: null }]);
    expect((await suggested(app, "Second/甲"))[0]?.main).toBe(pair.tag);
    expect(await backfillPairingLabels(database())).toBe(0);
    await Tagging.setChineseLabel({ tag: second.tag, zhName: "乙" });
    expect(await backfillPairingLabels(database())).toBe(1);
    expect(await Tagging._get(pair)).toEqual([{ name: "Second/First", zhName: "乙/甲" }]);
  });

  test("a new snapshot adds Chinese names to existing tags and parent labels", async () => {
    const app = await startApp(database());
    const old = fixture();
    await applyPrefill(database(), app.runtime.instances, old, quiet);
    const fandoms = old.fandoms.map((tag) => tag.source === "wikidata:Q1" ? { ...tag, zhName: "排球少年" } : tag);
    const characters = old.characters.map((tag) => tag.source === "wikidata-character:Q11" ? { ...tag, zhName: "日向翔阳" } : tag);
    const version = prefillVersion({ fandoms, characters });
    const update = await applyPrefill(database(), app.runtime.instances, { version, fandoms, characters }, quiet);
    expect(update).toMatchObject({ fandomsAdded: 0, charactersAdded: 0, skipped: 0 });
    const character = sourcedTagId("wikidata-character:Q11");
    expect((await suggested(app, "日向翔阳"))[0]).toMatchObject({ main: character, zhName: "日向翔阳" });
    const { body } = await app.visitor("/tags/details", { tag: character });
    expect(body.parents).toEqual([{ tag: sourcedTagId("wikidata:Q1"), name: "Haikyu!!", zhName: "排球少年" }]);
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
    expect(added.body.tag).toEqual({ tag: sourcedTagId("wikidata:Q1"), name: "Haikyu!!", main: sourcedTagId("wikidata:Q1"), mainName: "Haikyu!!", zhName: null });
    const character = await alice("/characters/add", { id: "Q11", fandomTag: sourcedTagId("wikidata:Q1") });
    expect(character.status).toBe(200);
    expect(character.body).toEqual({
      tag: { tag: sourcedTagId("wikidata-character:Q11"), name: "Shoyo Hinata", main: sourcedTagId("wikidata-character:Q11"), mainName: "Shoyo Hinata", zhName: null },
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
    const named = (entry: { name: unknown; zhName?: string; aliases: unknown; qualifier: unknown }) =>
      typeof entry.name === "string" && entry.name.trim().length > 0 && entry.name.length <= 200 &&
      (entry.zhName === undefined || (entry.zhName.trim().length > 0 && entry.zhName.length <= 200)) &&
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
    for (const { source, name, zhName, aliases, qualifier } of data.characters) {
      const names = JSON.stringify([name, zhName, aliases, qualifier]);
      expect(namesOf.get(source) ?? names).toBe(names);
      namesOf.set(source, names);
      expect(fandomSources.has(source)).toBe(false);
    }
  });
});
