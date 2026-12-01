import { expect, test } from "bun:test";
import { startApp, testTags } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const noPairings = testTags.filter(({ name }) => name !== "Fern/Stark");

test("search leaves the vocabulary alone and concurrent picks create one discoverable pairing", async () => {
  const app = await startApp(database(), { tags: noPairings });
  const alice = await app.person("alice");
  const bob = await app.person("bob");

  const suggest = await alice("/pairings/suggest", { text: "Stark Fern" });
  expect(suggest.status).toBe(200);
  expect(suggest.body).toEqual({ candidates: [{ name: "Fern/Stark", characters: ["Fern", "Stark"] }] });
  expect((await alice("/tags/suggest", { text: "Fern/Stark" })).body.tags).toEqual([]);

  const added = await Promise.all([
    alice("/pairings/add", { characters: ["Fern", "Stark"] }),
    bob("/pairings/add", { characters: ["Stark", "Fern"] }),
  ]);
  expect(added.map(({ status }) => status)).toEqual([200, 200]);
  const { tag } = added[0].body;
  expect(tag.name).toBe("Fern/Stark");
  expect(added[1].body.tag).toEqual(tag);
  for (const text of ["Fern Stark", "Stark/Fern", "フェルン × シュタルク"]) {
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
  expect(added.body.tag).toEqual({ tag: oldTag, main: oldTag, name: "Fern/Stark", mainName: "Fern/Stark" });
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
