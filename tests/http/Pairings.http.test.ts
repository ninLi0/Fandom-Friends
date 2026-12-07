import { expect, test } from "bun:test";
import type { FandomCandidate, FandomCatalog } from "../../src/catalog/wikidata.ts";
import { startApp, testTags } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const noPairings = testTags.filter(({ name }) => name !== "Fern/Stark");
const importedCharacters: FandomCandidate[] = [
  { id: "Q1001", name: "Falin Touden", aliases: ["ファリン"], description: "fictional character", kind: "character" },
  { id: "Q1002", name: "Marcille Donato", aliases: [], description: "fictional character", kind: "character" },
];
const fandomCatalog: FandomCatalog = {
  async search() { return importedCharacters; },
  async get(id) { return importedCharacters.find((character) => character.id === id); },
};

test("search leaves the vocabulary alone and concurrent picks create one discoverable pairing", async () => {
  const app = await startApp(database(), { tags: noPairings });
  const alice = await app.person("alice");
  const bob = await app.person("bob");

  const suggest = await alice("/pairings/suggest", { text: "Stark Fern" });
  expect(suggest.status).toBe(200);
  expect(suggest.body).toEqual({ candidates: [{ name: "Fern/Stark", zhName: "菲伦/休塔尔克", characters: ["Fern", "Stark"] }] });
  expect((await alice("/tags/suggest", { text: "Fern/Stark" })).body.tags).toEqual([]);

  const added = await Promise.all([
    alice("/pairings/add", { characters: ["Fern", "Stark"] }),
    bob("/pairings/add", { characters: ["Stark", "Fern"] }),
  ]);
  expect(added.map(({ status }) => status)).toEqual([200, 200]);
  const { tag } = added[0].body;
  expect(tag.name).toBe("Fern/Stark");
  expect(added[1].body.tag).toEqual(tag);
  for (const text of ["Fern Stark", "Stark/Fern", "フェルン × シュタルク", "休塔尔克/菲伦"]) {
    const match = await bob("/tags/suggest", { text, limit: 10 });
    expect(match.body.tags.map(({ main }: { main: string }) => main)).toEqual([tag.tag]);
  }

  const started = await alice("/bios/start", { name: "My bio" });
  expect(started.status).toBe(200);
  const { bio } = started.body;
  const saved = await alice("/bios/tags/add", { bio, tag: tag.tag });
  expect(saved.status).toBe(200);
  const cardTag = saved.body.card.tags[0];
  expect(cardTag.name).toBe("Fern/Stark");
  expect(cardTag.zhName).toBe("菲伦/休塔尔克");
  expect(cardTag.under.map(({ name, direct }: { name: string; direct: boolean }) => [name, direct]).sort()).toEqual([
    ["Fern", true], ["Frieren", false], ["Stark", true],
  ]);

  expect((await alice("/sharing/claim", { handle: "pairing-fan" })).status).toBe(200);
  expect((await alice("/sharing/display", { bio })).status).toBe(200);
  expect((await alice("/sharing/open")).status).toBe(200);
  for (const name of ["Fern", "Stark", "Frieren", "Fern/Stark"]) {
    const results = await bob("/search", { tags: [await app.tag(name)] });
    expect(results.status).toBe(200);
    expect(results.body.people.map(({ handle }: { handle: string }) => handle)).toEqual(["pairing-fan"]);
  }
});

test("choosing a pairing from an older database preserves its existing ID", async () => {
  const app = await startApp(database());
  const oldTag = await app.tag("Fern/Stark");
  const alice = await app.person("alice");

  const added = await alice("/pairings/add", { characters: ["Stark", "Fern"] });
  expect(added.status).toBe(200);
  expect(added.body.tag).toEqual({ tag: oldTag, main: oldTag, name: "Fern/Stark", mainName: "Fern/Stark", zhName: "菲伦/休塔尔克" });
  expect((await alice("/tags/suggest", { text: "Fern/Stark" })).body.tags).toHaveLength(1);
});

test("only signed-in users can choose two distinct available characters", async () => {
  const app = await startApp(database(), { tags: noPairings });
  expect((await app.visitor("/pairings/suggest", { text: "Fern Stark" })).status).toBe(401);
  expect((await app.visitor("/pairings/add", { characters: ["Fern", "Stark"] })).status).toBe(401);

  const alice = await app.person("alice");
  for (const characters of [["Fern", "Fern"], ["Fern", "Interests"], ["Fern", "Aura"]]) {
    const refused = await alice("/pairings/add", { characters });
    expect(refused.status).toBe(404);
    expect(refused.body.code).toBe("PAIRING_NOT_FOUND");
  }
  expect((await alice("/tags/suggest", { text: "Fern/" })).body.tags).toEqual([]);
});

test("imported characters can be paired by alias and keep their ancestry on a bio", async () => {
  const app = await startApp(database(), { fandomCatalog });
  const alice = await app.person("alice");
  const fandomTag = await app.tag("Dungeon Meshi");
  const text = "Marcille × ファリン";
  expect((await alice("/pairings/suggest", { text })).body).toEqual({ candidates: [] });
  for (const { id } of importedCharacters) {
    expect((await alice("/characters/add", { id, fandomTag })).status).toBe(200);
  }

  expect((await alice("/pairings/suggest", { text })).body).toEqual({ candidates: [
    { name: "Falin Touden/Marcille Donato", characters: ["Falin Touden", "Marcille Donato"] },
  ] });
  expect((await alice("/pairings/suggest", { text: "Falin Marcille" })).body).toEqual({ candidates: [
    { name: "Falin Touden/Marcille Donato", characters: ["Falin Touden", "Marcille Donato"] },
  ] });
  expect((await alice("/pairings/suggest", { text: "Fern Falin" })).body).toEqual({ candidates: [
    { name: "Fern/Falin Touden", zhName: "菲伦/Falin Touden", characters: ["Fern", "Falin Touden"] },
  ] });
  expect((await alice("/pairings/add", { characters: ["Falin", "Marcille"] })).status).toBe(404);

  const added = await alice("/pairings/add", { characters: ["Marcille Donato", "Falin Touden"] });
  expect(added.status).toBe(200);
  const { tag } = added.body;
  expect((await alice("/tags/suggest", { text, limit: 10 })).body.tags.map(({ main }: { main: string }) => main)).toEqual([tag.tag]);

  const started = await alice("/bios/start", { name: "Imported characters" });
  const saved = await alice("/bios/tags/add", { bio: started.body.bio, tag: tag.tag });
  expect(saved.status).toBe(200);
  expect(saved.body.card.tags[0].under.map(({ name, direct }: { name: string; direct: boolean }) => [name, direct]).sort()).toEqual([
    ["Dungeon Meshi", false], ["Falin Touden", true], ["Marcille Donato", true],
  ]);
});

test("two imported characters can be paired without a fandom", async () => {
  const app = await startApp(database(), { fandomCatalog });
  const alice = await app.person("alice");
  for (const { id } of importedCharacters) {
    const result = await alice("/characters/add", { id });
    expect(result.status).toBe(200);
    expect(result.body.fandomTag).toBeNull();
  }

  const characters = ["Falin Touden", "Marcille Donato"];
  const pairingName = characters.join("/");
  const found = await alice("/pairings/suggest", { text: "ファリン Marcille" });
  expect(found.status).toBe(200);
  expect(found.body).toEqual({ candidates: [{ name: pairingName, characters }] });

  const added = await alice("/pairings/add", { characters });
  expect(added.status).toBe(200);
  const started = await alice("/bios/start", { name: "Standalone pairing" });
  const saved = await alice("/bios/tags/add", { bio: started.body.bio, tag: added.body.tag.tag });
  expect(saved.status).toBe(200);
  expect(saved.body.card.tags[0].under.map(({ name, direct }: { name: string; direct: boolean }) => [name, direct]).sort()).toEqual([
    ["Falin Touden", true], ["Marcille Donato", true],
  ]);
});
